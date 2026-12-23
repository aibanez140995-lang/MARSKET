# Plan General — Auditoría Integral de Bugs (post `v2.1.00`)

- **Autor del boceto:** `@orchestrator` · 2026-12-12
- **Ejecutor previsto:** Carbon (coordinador) + subagentes
- **Estado:** ✅ Aprobado por el usuario — Listo para ejecutar por Carbon
- **Commit base:** `0ec67b0` (`v2.1.00`)
- **Antecedente:** [Fase 0 completada](AUDITORIA_BUGS_FASE0_2026-12-12.md) (sintaxis JS, integridad, 50/50 tests, versiones y despliegue en verde) + **Tanda T1 de tests** implementada y en verde (`66/66` en `npm run test:all`, `tests/unit/tanda1-blindaje.test.mjs`)

> [!IMPORTANT]
> **Auditoría de solo lectura sobre código de producción.** Ningún agente modifica archivos de la app (`api/`, `js/`, `index.html`, `sw.js`, `.htaccess`) durante la auditoría. Al cierre de cada sesión solo se actualizan: el informe de sesión en `docs/audits/`, los hallazgos en **Tanda 8** de `docs/BUGS_Y_MEJORAS_PENDIENTES.md` y los tests correspondientes en `tests/` (manteniendo `npm run test:all` siempre en verde). Las correcciones de código se planifican después en Tanda 8 (Metodología en Dos Tiempos).

---

## 0. Requisitos previos (bloqueantes)

1. [x] `v2.1.00` aprobada por el **Tribunal Goldfish** (`Pre-Push Gate`) y subida a `origin/main` → desplegada en CDMON (`0ec67b0`).
2. [x] Anotar el **commit base** de la auditoría (`0ec67b0`), que queda como referencia de todo el informe.
3. Verificar al inicio de cada sesión que `api/` y `js/` no tienen cambios locales sin commitear (`git status --short`), para que el código de producción auditado sea idéntico al desplegado.
4. Revisar la cuota disponible en **Ajustes → Modelos** antes de cada sesión.

## 1. Alcance

| Incluido | Excluido (va a la Auditoría de Flujos) |
|---|---|
| Todo `api/*.php`, `js/*.js`, `sw.js`, `.htaccess`, `index.html` | Optimización de recorridos y atascos pedagógicos |
| Vistas de alumnos, docentes y Coordinación | Simulaciones de aula (`@classroom-personas`, `@student-actor`) |
| Código anterior a `v2.1.00` **y** los residuos que dejó | Rediseño visual y textos (`@ui-ux-designer`, `@guide-simplifier`) |

> [!NOTE]
> Los *diffs* de `v2.1.00` ya habrán pasado por el Tribunal Goldfish. La auditoría no los vuelve a revisar en profundidad: solo los cruza con el resto del código, buscando sus efectos colaterales.

## 2. Reglas comunes para todos los agentes

1. **Evidencia obligatoria:** `archivo:línea` + escenario de reproducción (quién, qué pulsa y qué ocurre). Sin evidencia, el hallazgo se descarta.
2. **Prohibido inventar:** si un agente duda de una regla de negocio, la marca como `❓ DUDA PARA EL USUARIO` y no la clasifica como bug.
3. **Las reglas del proyecto mandan:** las decisiones registradas en `GEMINI.md` (Zero-Text, Números Rojos, Brent 72 h, Buzón HR confidencial, `TEST` excluido en `ALL`, etc.) son comportamiento esperado, no bugs.
4. **Buscar antes de leer:** localizar los patrones (`innerHTML`, `fetch`, `case '...'`, `Date`) y leer solo el contexto necesario, sin leer archivos completos si no hace falta.
5. **Formato de salida único** (ver §7).

## 3. Escala de gravedad

| Nivel | Criterio |
|---|---|
| 🔴 **CRÍTICO** | Pérdida o corrupción de datos, dinero (`€v`) o notas · fuga de datos de menores · un alumno puede saltarse permisos desde la consola o la red |
| 🟠 **ALTO** | Bloquea a un rol o a una clase entera sin alternativa · falso "guardado ✅" · resurrección de datos borrados · cálculo distinto en cliente y servidor que afecta a IGE, medallas o saldo |
| 🟡 **MEDIO** | Error visible con alternativa · pantalla que falla en casos raros · contador docente incorrecto |
| ⚪ **BAJO** | Cosmético · código muerto · mejora de robustez sin impacto actual |

## 4. Agentes

| Agente | Papel | Modelo sugerido |
|---|---|---|
| **Lectores por zona** (`research`, aislados) | Revisan un trozo de código con la lista común (§6) | Ligero |
| **`@legal-privacy-auditor`** | Cazador: XSS, fugas entre empresas, `sanitizeStateForClient`/`ETag`, Buzón HR, campos de texto libre para alumnos | Neon (Alto) |
| **`@user-tester`** | Cazador: concurrencia, dobles clics, LWW, recargas a mitad, entradas caóticas | Neon (Alto) |
| **`@qa-validator`** | Cazador: datos que pueden faltar, handlers inexistentes, código muerto, falsos éxitos, residuos de funciones retiradas | Neon (Alto) |
| **`@domain-auditor`** | Cazador: paridad cliente ⇄ servidor (IGE, Brent, BOM, contratos), fórmulas, fechas `Europe/Madrid` | Neon (Alto) |
| **`egm-synthesizer`** | Junta hallazgos, elimina duplicados y clasifica | Neon (Medio) |
| **Revisor limpio** (`research` nuevo) | Contra-prueba: intenta desmentir cada CRÍTICO/ALTO | Carbon (Alto) |

## 5. Sesiones (una por ventana de cuota de 5 h)

Cada sesión **guarda su resultado parcial** antes de terminar. Si la cuota se agota a mitad, la siguiente sesión retoma desde el último archivo guardado (§8).

### Sesión 1 — Servidor y estado
**Zonas para los lectores** (`api/index.php` tiene 13.882 líneas; los cortes siguen sus secciones reales):

| Zona | Rango aproximado | Contenido |
|---|---|---|
| S1 | `index.php` L1–1992 | Arranque, autenticación, sesiones, utilidades |
| S2 | `index.php` L1993–3500 | Endpoints de configuración (rúbricas, fases, flags) |
| S3 | `index.php` L3501–6816 | `/api/state` (lectura/escritura, saneado, fusión LWW) |
| S4 | `index.php` L6817–9300 | Sondeo `version` + acciones atómicas (1.ª mitad) |
| S5 | `index.php` L9300–11656 | Acciones atómicas (2.ª mitad) |
| S6 | `index.php` L11657–13882 | Moderación, catálogo, credenciales, reset y purga `TEST`, telemetría VIP, *Órbita.* |
| S7 | `gamification.php` + `contracts.php` + `db.php` | Motor IGE/medallas, contratos automáticos, SQLite y migraciones |
| S8 | `js/state.js` + `js/auth.js` | Sincronización, colas, tombstones, sesión |

**Cazadores:** `@legal-privacy-auditor` + `@user-tester` (sobre servidor y estado).
**Cierre obligatorio de Sesión 1:**
1. Guardar el informe completo en `docs/audits/sesion1_hallazgos.md`.
2. Volcar los hallazgos confirmados en **Tanda 8A (Servidor y estado)** dentro de `docs/BUGS_Y_MEJORAS_PENDIENTES.md`.
3. Preparar y añadir los tests de **Tanda T2** (§11) y tests de regresión de S1–S8 en `tests/` (usando `test.todo(...)` para los que expongan bugs aún abiertos; nota: la ejecución real del código PHP requiere PHP CLI en GitHub Actions).

### Sesión 2 — Vistas de alumnos y núcleo de interfaz
| Zona | Archivos |
|---|---|
| A1 | `ui-empresa-core.js` |
| A2 | `ui-empresa-tech.js` + `ui-empresa-ops.js` |
| A3 | `ui-empresa-finance.js` + `ui-empresa-market.js` |
| A4 | `ui-empresa-gov-brand.js` |
| A5 | `ui-core.js` + `gamification.js` + `config.js` |

**Cazadores:** `@qa-validator` + `@domain-auditor` (sobre toda la app, incluido el servidor, para la paridad).
**Cierre obligatorio de Sesión 2:**
1. Guardar el informe completo en `docs/audits/sesion2_hallazgos.md`.
2. Volcar los hallazgos confirmados en **Tanda 8B (Vistas de alumnos y paridad)** dentro de `docs/BUGS_Y_MEJORAS_PENDIENTES.md` (incluyendo el bug ya localizado de `0,1 pt` en Bloque Marca, `js/ui-empresa-gov-brand.js:1724`).
3. Añadir los tests de **Tanda T3** aplicables (§11) y tests de regresión de A1–A5 en `tests/` (con `test.todo(...)` si dependen de un bug abierto, manteniendo `npm run test:all` en verde).

### Sesión 3 — Vistas docentes, *Órbita.* y cierre
| Zona | Archivos |
|---|---|
| D1 | `ui-docente-core.js` + `ui-docente-contest.js` |
| D2 | `ui-docente-management.js` (1.ª mitad) |
| D3 | `ui-docente-management.js` (2.ª mitad) |
| D4 | `ui-docente-eval.js` |
| D5 | `ui-orbita.js` + `ui-print-newspaper.js` + `sw.js` + `.htaccess` |

**Después:** `egm-synthesizer` junta las 3 sesiones → el revisor limpio contra-prueba cada CRÍTICO/ALTO.
**Cierre obligatorio de Sesión 3:**
1. Guardar el informe de sesión en `docs/audits/sesion3_hallazgos.md`.
2. Volcar los hallazgos confirmados en **Tanda 8C (Docentes, Coordinación y *Órbita.*)** dentro de `docs/BUGS_Y_MEJORAS_PENDIENTES.md`.
3. Añadir los tests de **Tanda T3** restantes (§11) y tests de regresión de D1–D5 en `tests/` (manteniendo `npm run test:all` en verde).
4. Generar el informe maestro `docs/audits/AUDITORIA_BUGS_INFORME_FINAL.md` (§9).

## 6. Lista común para los lectores por zona

- [ ] 🕳️ ¿Accesos a datos que pueden no existir (`co.deliverables`, `state.user`, arrays vacíos)?
- [ ] 🔒 ¿Cada acción del servidor comprueba rol, empresa y estado previo?
- [ ] 🔁 ¿Hay estados de los que no se puede salir?
- [ ] 👻 ¿Lo borrado se registra en su lista negra (tombstone)?
- [ ] ⚡ ¿Un doble clic o dos dispositivos pueden duplicar o pisar datos?
- [ ] ✅ ¿Se muestra éxito antes de que el servidor confirme?
- [ ] 💰 ¿Se respetan Números Rojos, reembolsos y suelos de coste?
- [ ] 🧼 ¿Se escapa todo el texto que se pinta en HTML?
- [ ] 🧹 ¿Hay funciones llamadas que no existen o código que ya no se usa?
- [ ] 📅 ¿Las fechas usan `Europe/Madrid` de forma coherente?

## 7. Plantilla de hallazgo

```markdown
### [ZONA-##] Título breve
- **Gravedad:** CRÍTICO | ALTO | MEDIO | BAJO
- **Tipo:** Bug | Seguridad | Residuo | Paridad | ❓ Duda
- **Evidencia:** `archivo.js:123` (+ líneas relacionadas)
- **Reproducción:** Rol → acción → resultado observado vs esperado
- **Impacto en aula:** a quién afecta y cuánto
- **Corrección sugerida (sin código):** una frase
```

## 8. Protocolo de guardado y reanudación

1. Cada agente escribe su resultado en cuanto termina; no se espera al final de la sesión.
2. Al empezar una sesión, Carbon lee `docs/audits/sesion*_hallazgos.md` y salta las zonas ya completadas.
3. Si la cuota baja de ~20 %, se cierra la sesión ordenadamente y se anota la zona pendiente.

## 9. Entregables finales

1. **`docs/audits/AUDITORIA_BUGS_INFORME_FINAL.md`**: semáforo por archivo (🟢🟡🔴), hallazgos confirmados por gravedad, falsos positivos descartados y dudas para el usuario.
2. **Tanda 8 en `docs/BUGS_Y_MEJORAS_PENDIENTES.md`**: construida de sesión en sesión en tres sub-bloques (`8A` servidor y estado · `8B` vistas de alumnos y paridad · `8C` docentes, Coordinación y *Órbita.*).
3. **Tests de blindaje en `tests/`**: Tanda T2, Tanda T3 y tests de regresión añadidos tras cada sesión, usando `test.todo(...)` para los que expongan bugs aún abiertos hasta su corrección en Tanda 8.

## 10. Criterios de cierre

- [ ] Las 21 zonas auditadas (S1–S8, A1–A5, D1–D5 + 4 cazadores).
- [ ] Cada CRÍTICO/ALTO contra-probado por un revisor limpio.
- [ ] Dudas de negocio presentadas al usuario, no resueltas por suposición.
- [ ] Tanda 8 (`8A`, `8B`, `8C`) registrada en `docs/BUGS_Y_MEJORAS_PENDIENTES.md` y tests añadidos con `npm run test:all` en verde.
- [ ] Informe final entregado **sin ningún cambio en el código de producción (`api/`, `js/`, `index.html`, `sw.js`, `.htaccess`)**.

## 11. Mapa de Tests de Blindaje (T1–T3, 25 tests)

> [!TIP]
> **Regla de oro:** nunca dejar `npm run test:all` en rojo durante la auditoría. Si un test nuevo expone un bug todavía sin corregir, se registra con `test.todo(...)` (o dentro del bloque pendiente de Tanda 8) y se activa al implementar el arreglo en Tanda 8.

### Tanda T1 — Blindaje base y regresión (`tests/unit/tanda1-blindaje.test.mjs`, ✅ 8 bloques / 16 tests en verde, `66/66 PASS`)
1. **T1-01:** Smoke de las 19 vistas de alumno + `viewDossier` (`docs` y `cronograma`) en 6 roles, y paneles docentes + `viewAdmin` en 7 roles (`MIN_HTML = 400`).
2. **T1-02:** Política Zero-Text estático (`ui-empresa-*`, `ui-orbita`, `ui-core`), dinámico, campos URL Drive y guardas.
3. **T1-03:** Blindaje XSS con cargas de etiqueta, atributo y cadena JS en manejadores `on*` (incluye Carta y *Quién es quién*).
4. **T1-04:** Ponderaciones suman `100 %` y paridad de las 3 copias (`config.js`, `api/gamification.php`, `api/index.php`).
5. **T1-05:** Contadores docentes consistentes.
6. **T1-06:** Filtro de clase `A–F` / `TEST` sincronizado (excepción `renderAdminContest` en Fase V solo `A–F`).
7. **T1-07:** Falso éxito offline (`isCloudOnline === false` no muestra éxito falso).
8. **T1-08:** Paridad JS ⇄ PHP del Bloque Marca.

### Tanda T2 — Servidor y seguridad (10 tests · ligados a Sesión 1; ejecución real con PHP CLI en GitHub Actions)
9. **T2-01:** Doble cobro en `APPROVE_B2C_ORDER` (peticiones simultáneas / doble clic).
10. **T2-02:** Reembolso íntegro en Ledger al rechazar pedido o cancelar oferta competidora.
11. **T2-03:** Anti-doble venta B2B en Aduana y bloqueo de oferta única.
12. **T2-04:** Venta parcial B2B (`xN`) conservando unidades restantes en taller y `BOM` con precio unitario `price / qty`.
13. **T2-05:** Idempotencia de `PAY_PHASE_DIVIDENDS` y congelación de `phase2FinalIge`.
14. **T2-06:** Bloqueo estricto de «Números Rojos» (`saldo <= 0 €v`) en servidor.
15. **T2-07:** Permisos cruzados entre departamentos y entre empresas distintas.
16. **T2-08:** Confidencialidad del Buzón HR (`DOC_2`) en `sanitizeStateForClient` + `ETag` diferenciado (nunca visible a CEO/alumnos).
17. **T2-09:** Bloqueo de `GENERIC_PATCH` sobre vuelos ya verificados (`VERIFY_FLIGHT`) o notas ya calificadas.
18. **T2-10:** Reset atómico de `TEST-0000` y `TEST-1111` (estado JSON + tablas SQLite sin residuos).

### Tanda T3 — Casos límite y reglas de negocio (7 tests · ligados a Sesiones 2–3)
19. **T3-01:** Corte Brent `72 h` (L/X/V `08:00` `Europe/Madrid`) incluyendo transición de cambio de hora (DST).
20. **T3-02:** Ventanas de contratos (`config.contractWindows`) y prórroga individual atómica (`SET_CONTRACT_WINDOW_OVERRIDE`).
21. **T3-03:** Cierre de plazo a medianoche `Europe/Madrid` sin desfase UTC.
22. **T3-04:** Medalla `SEC_02` (`>= 8` vuelos verificados F2+F3) rechazando URLs de vídeo Drive repetidas.
23. **T3-05:** Suelo de coste `max(costEurV, bomCost)` en Banco de Pruebas y congelación tras `VERIFY_FLIGHT`.
24. **T3-06:** Privacidad Opción A en Cartas (propia startup/docentes ven exacto; rivales/`VIP-0000` ven redondeado de 5 en 5 y bloque académico solo con `>= 2` materias).
25. **T3-07:** Futuro auto-escalado `⚡ Elevado por plazo` (`< 24 h` para fecha límite en `PENDIENTE_CEO`) — queda en `test.todo(...)` hasta su implementación tras la auditoría.

---

## Anexo — Prompt de arranque para Carbon

> Actúa como `@orchestrator` de MARS-KET OS. Lee `docs/audits/PLAN_AUDITORIA_BUGS_v2.1.00.md` y `docs/audits/AUDITORIA_BUGS_FASE0_2026-12-12.md`. Comprueba los requisitos previos (§0) y, si se cumplen, ejecuta **solo la Sesión [N]** siguiendo el plan al pie de la letra: auditoría de solo lectura sobre código de producción (`api/`, `js/`, `index.html`, `sw.js`, `.htaccess`), subagentes aislados, evidencia `archivo:línea` y plantilla §7. Al cerrar la sesión: (1) guarda `docs/audits/sesion[N]_hallazgos.md`, (2) vuelca los hallazgos confirmados en la sub-tanda correspondiente (`8A`/`8B`/`8C`) de `docs/BUGS_Y_MEJORAS_PENDIENTES.md`, y (3) añade los tests de esta sesión según §11 en `tests/` (usando `test.todo(...)` si exponen un bug aún abierto, manteniendo `npm run test:all` en verde). No modifiques código de producción ni inventes reglas de negocio: ante cualquier duda, pregúntame. Al terminar, resúmeme los hallazgos CRÍTICO/ALTO, los tests añadidos y la cuota restante.
