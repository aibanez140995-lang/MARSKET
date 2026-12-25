# Revisión Externa a Ciegas #2 — MARS-KET OS (`v2.1.71` pre-release)

- **Fecha:** `2026-12-25`
- **Versión evaluada:** `v2.1.71` *(workspace pre-release tras implementar los Bloques 1–5 + Auditoría Cross-Block `[PASS]`)*
- **Metodología:** Panel reutilizable [`external-review-panel`](../../.agents/skills/external-review-panel/SKILL.md) — **Fase A** (exploración factual y capturas/renderizado en escritorio `1280×800` y móvil `360×780`, cero secretos) + **Fase B** (7 evaluadores externos independientes en paralelo, sin acceso a `GEMINI*.md`, `docs/BUGS*`, `docs/reviews/*`, `docs/designs/*` ni `APP_CHANGELOG`).
- **Comparativa:** Evolución directa (`Δ`) frente a la línea base de la [Revisión Externa #1 (`v2.1.69`)](external_review_2026-12-25.md).

---

## 1. Boletín de Notas Global y Evolución (`Δ`)

**Nota Global Ponderada: `7,95 / 10`** *(Notable Alto · exacto `7,945` · `Δ = +0,58` vs. `7,37 / 10` · Media simple sin pesos: `7,90 / 10`, `Δ = +0,55`)*

> **Veredicto en 3 líneas:** Los 7 evaluadores subieron nota de forma unánime (`+0,10` a `+1,10`), reconociendo el salto cualitativo en coevaluación formativa Zero-Text con detectores TRIZ, privacidad *pull-only* HR, equidad del baremo híbrido `90 % P90 + 10 % Máx`, el clímax táctico de Fase V (Wildcards + Seguro 2.º lanzamiento) y la ergonomía móvil/docente. Las mayores palancas restantes para superar el `8,5` son la portada de login/acceso docente y *Órbita.*, desburocratizar el registro diario de IA (`1` Doc vivo), completar las `24` rúbricas restantes y la red de rescate en Números Rojos.

| # | Evaluador Externo | Subcriterios (0–10) | Rev. #1 | Rev. #2 | `Δ` | Peso | Aport. |
|:-:|:---|:---|:-:|:-:|:-:|:-:|:-:|
| 1 | Director Pedagógico *(ABP / LOMLOE)* | Interdisc. `7.8` · Activo `7.2` · Fases `8.4` · Rigor `8.2` | 7.33 | **7.90** | `+0.57` | 20 % | `1.580` |
| 2 | Diseñador de Producto y UX *(1.ª Impresión)* | 30 s `7.8` · Carga `8.0` · Móvil `8.6` · Errores `8.8` | 7.75 | **8.30** | `+0.55` | 15 % | `1.245` |
| 3 | Alumno Externo de 15 años *(4º ESO)* | ¿Me entero? `8.8` · ¿Engancha? `8.6` · Móvil `7.8` · Justicia `8.4` | 7.70 | **8.40** | `+0.70` | 15 % | `1.260` |
| 4 | Game Designer Educativo *(Motivación)* | Oct–May `8.2` · Coop/comp `8.9` · Rescate `7.4` · Recomp. `8.3` | 7.85 | **8.20** | `+0.35` | 15 % | `1.230` |
| 5 | Jefe de Estudios / Claustro *(Adopción)* | Curva `7.8` · Corrección `8.8` · Coord. `8.4` · Otros centros `5.4` | 6.50 | **7.60** | `+1.10` | 15 % | `1.140` |
| 6 | Inspector Privacidad, Inclusión y Familias | RGPD `8.3` · Accesib. `7.6` · Familias `7.5` · Bienestar `8.6` | 7.50 | **8.00** | `+0.50` | 10 % | `0.800` |
| 7 | CTO Externo *(Arquitectura)* | Claridad `6.2` · Wi-Fi `8.0` · Seg/CI `7.6` · Deuda `5.8` | 6.80 | **6.90** | `+0.10` | 10 % | `0.690` |
| | **TOTAL PONDERADO** | | **7.37** | **7.95** | **`+0.58`** | **100 %** | **`7.945`** |

---

## 2. Consensos del Jurado

### Fortalezas consensuadas (señaladas independientemente por ≥ 2 evaluadores)
1. **Privacidad psicológica y Zero-Text real de aula** *(5/7: Pedag., UX, Alumno, Claustro, Privacidad)*: Buzón HR *pull-only* en doble `<details>` (`js/ui-empresa-gov-brand.js:530-569`), Coevaluación por semáforo de 25 s que se borra de pantalla tras enviar + 3 detectores TRIZ sin castigos automáticos (`api/peer_eval.php:350-518`), y redacción en servidor de `driveUrl`/`videoUrl` rivales (`api/index.php:6025-6137`).
2. **Claridad operativa y prevención de errores** *(5/7: UX, Alumno, Claustro, Privacidad, Game Designer)*: *«⚡ Tu Turno Hoy»* (`js/ui-empresa-core.js:5946-5978`), *Poka-Yoke* en Google Drive (detección de `/copy`, verificación de permisos, auto-elevación CEO), Visor Split-Screen docente con `👉 Corregir siguiente (N)`, dianas táctiles `≥ 44×44 px` y Modo Calma precargado sin parpadeo.
3. **Economía diegética y rigor científico «Cero Spoilers»** *(4/7: Pedag., Alumno, Game Designer, Privacidad)*: `E = Altura / Coste` con suelo BOM verificado, exportaciones contables sin fórmulas regaladas, baremo híbrido `90 % P90 + 10 % Máx`, Duelos por mejora relativa (`ΔIGE`) y Seguro de 2.º Lanzamiento en Fase V neutralizado en el IGE (`api/gamification.php:1985-1991, 2005-2015`).
4. **Resiliencia de red escolar y escudo estático** *(2/7: CTO, Claustro)*: Cero CDNs externos, `sw.js` con comprobación `</html>` anti-HTML truncado, SQLite WAL + reintentos `BEGIN IMMEDIATE`, `audit-integrity.mjs` (`0 BOM`, paridad de versiones/IDs/handlers) y pipeline CI con `php -l`.

### Fricciones / debilidades consensuadas (señaladas independientemente por ≥ 2 evaluadores)
1. **Puerta de entrada fría sin acceso visible a *Órbita.* ni Claustro + tecla `5` resaltada** *(5/7: UX, Alumno, Claustro, Privacidad, Pedag.)*: Paso 1 del login carece de subtítulo de misión y de botones visibles hacia *Órbita.* y Acceso Docente (oculto tras doble clic rápido sobre el logo, `js/auth.js:211-226`); en Paso 2 falta foco inicial en `#login-role`.
2. **Controles `🌙 Calma` y `🔠 100%` ocultos en móvil `< 640px` dentro de *Órbita.* Invitado (`isVip`)** *(3/7: UX, Alumno, Privacidad)*: `js/ui-core.js:5738-5757` oculta `#hud-btn-gear`/`#hud-btn-mobile-more` mientras `css/input.css:79-87` aplica `display: none !important` a `#hud-btn-calm`/`#hud-btn-zoom` bajo `640 px`.
3. **Fricción Drive en la Bitácora IA (1 Google Doc nuevo por prompt) y burocracia de micro-trámites** *(3/7: Pedag., Alumno, Privacidad)*: `modalReportAI`/`submitReportAI` (`js/ui-empresa-ops.js:972-1150`) bloquea reutilizar el enlace Drive, obligando a clonar y compartir un documento distinto por cada prompt.
4. **Manual Docente desactualizado y solo `5/29` rúbricas estructuradas precargadas** *(2/7: Pedag., Claustro)*: `js/ui-core.js:3154-3295` muestra pesos antiguos y pestañas desconectadas, y `STRUCTURED_RUBRICS_PRESETS` (`js/config.js:1301-1401`) solo cubre 5 criterios de 29.
5. **Red de rescate insuficiente en Números Rojos + valle de no finalistas en mayo** *(2/7: Game Designer, Alumno)*: `balance <= 0 €v` sin vía autónoma de recuperación ni contratos accesibles en Fase IV (`≥ 8,5/10`), además de `GLB_12`/`GLB_13` (`requiresFeature: 'final'`) sin disparador activo y Premios de Rol restringidos a finalistas.
6. **Acoplamiento al centro (*white-label*) y megaficheros monolíticos** *(2/7: Claustro, CTO)*: Referencias fijas al centro y coordinadores nominales, más `api/index.php` (18.991 líneas) y doble fuente de verdad `state` + `company_state` *(ya planificados en backlog de fin de curso)*.

---

## 3. Tensiones Creativas

1. **Alumno de 15 años vs. Privacidad / RGPD:** Demanda agilidad de 10 segundos en el registro de IA, sugerencias y «pings» de equipo, frente al mandato innegociable Zero-Text (sin texto libre ni chat). *Síntesis ganadora:* selectores tipificados cerrados en 1 único Doc maestro por trimestre y pings predefinidos de 1 toque.
2. **Alumno de 15 años vs. Transparencia / Convivencia:** Pide ver el desglose exacto (`barsBreakdown`) de su propia barra departamental cuando bloquea la Carta Oro para evitar reproches injustos, frente al cuidado de no convertir el IGE en obsesión ni dar pistas automáticas científicas. *Síntesis ganadora:* mostrar solo los pesos/estado de cumplimiento de la propia barra sin desvelar fórmulas de laboratorio.
3. **Pedagogía LOMLOE vs. Zero-PII:** El profesorado necesita calificar competencias individuales, pero la BD no puede almacenar nombres reales de menores. *Síntesis ganadora:* desglose por rol (`Startup · Puesto`) cruzado localmente en RAM del navegador docente con su CSV de lista de clase.
4. **Game Designer vs. Privacidad / Bienestar Digital:** Las medallas nocturnas/fin de semana (`SEC_05`/`SEC_06`) y las mociones abiertas de `[CESE/RELEVO]` premian implicación o autonomía, pero chocan con el descanso digital y el riesgo de «juicios públicos» entre adolescentes. *Síntesis ganadora:* visado docente previo en mociones sensibles y revisar incentivos fuera de horario escolar.

---

## 4. Banco de Ideas «Fuera de la Caja»

### Quick Wins *(alto impacto, bajo esfuerzo)*
- **Portada acogedora + arreglo móvil en *Órbita.* Invitado (`isVip`):** Subtítulo de 1 línea en Login Paso 1, botones `[ 📰 Leer diario Órbita. ]` y `[ 🎓 Acceso Claustro ]` junto a Privacidad, foco inicial en `#login-role` en Paso 2 y exclusión de `[data-hud-mode="vip"]` en `css/input.css:79-87` para recuperar `Calma`/`100%` en `360px`.
- **Cierre de Fase V redondo (`GLB_12`/`GLB_13` + Premios de Rol):** Activar automáticamente `GLB_12` al designar finalistas/wildcards y `GLB_13` al publicar podio; abrir los 5 Premios de Excelencia por Rol a cualquier startup `A–F` sugiriendo el Top 5 por barra departamental.
- **Manual Docente vivo + 24 rúbricas estructuradas restantes:** Generar la matriz curricular del Manual Docente leyendo `RUBRIC_CONFIG`/`GLOBAL_WEIGHTS`/`CONTRACTS_PHASE_WINDOWS` e incorporar de fábrica las 24 rúbricas faltantes en `STRUCTURED_RUBRICS_PRESETS`.
- **Barras clicables en la propia Carta:** Mostrar al equipo el desglose de su barra departamental (`barsBreakdown`) al tocarla para que sepan exactamente cómo subir de nivel sin reproches a ciegas.
- **Higiene de sesión, RGPD y despliegue seguro:** Auto-logout tras 12–15 min de inactividad en PC compartido, purga de `securityIncidents`/`videoUrl` en `sanitizeForLocalStorage`, mención explícita a Google Workspace for Education en el modal RGPD Art. 13, `FTP_TLS` en `'1'` por defecto y ajuste anti-NAT en `validate_company_code`.

### Apuestas Estratégicas *(impacto profundo en el curso)*
- **Cuaderno Vivo Único de IA por equipo/trimestre:** Enlazar un solo Google Doc maestro y registrar cada prompt diario en 10 segundos con desplegables Zero-Text (herramienta, propósito, método de verificación humana).
- **Protocolo «Capítulo 11 AEE» + Contratos «Remontada»:** Línea de rescate (`+100 €v`, penalización `0 €v`) para equipos en `balance <= 0 €v` ligada a tarea reparadora, condonación parcial (50 %) al subsanar sanciones y 2 contratos de dificultad accesible en Fase IV basados en mejora propia.
- **Visado docente previo en mociones sensibles + Modo «📖 Lectura Clara»:** Pasar `[CESE/RELEVO]` y `[CONVIVENCIA]` por estado `PENDIENTE_TUTORIA` antes de votarse, y añadir opción sin `UPPERCASE` en frases largas/desplegables para dislexia y astigmatismo.
- **Vista docente «Del Equipo al Alumno» por Rol + Cuaderno de Tutoría + Perfil de Centro (`white-label`):** Desglose por puesto + puente CSV local Zero-PII, registro de mediaciones entre los 6 departamentos y extracción de `config.schoolProfile` (fin de curso).
- **Culminar migración fuera de `state.companies` + `VACUUM INTO`:** Separar definitivamente `company_state` del blob global `state` y pasar backups diarios a `VACUUM INTO` consistente con SQLite WAL (fin de curso).

### Ideas Disruptivas *(propuestas valientes)*
- **«Sindicato de Inversores Fase V»:** El ~75 % de equipos no finalistas actúa como fondos de capital riesgo en las semanas previas a la Gala, votando (Zero-Text) a 2 finalistas tras auditar sus Dossiers; activa `MKT_03`, inyecta micro-liquidez para el Seguro de 2.º Lanzamiento y añade el diploma *«Mejor Fondo Inversor AEE»*.
- **«Modo Patio / Cabina Solar»:** Conmutador de altísimo contraste blanco/negro y teclado numérico gigante en `3. 🧪 Banco de Vuelos` y Marcador Fase V para operar móviles/tablets bajo pleno sol en el patio de lanzamientos.
- **«Pings de Equipo de 1 Toque» + «Pasaporte Familiar de Misión»:** Avisos cerrados de relevo (*sin chat*) dentro de `📡 Estado del equipo` y postal trimestral Zero-PII descargable con logros, ahorro reciclado y pregunta de sobremesa científica para las familias.
- **«Telemetría de Emergencia ESA» + «Caja Negra de Misión»:** Misión síncrona bilingüe de 30 min (Fases III/IV) sin enlaces Drive para evaluar transferencia competencial real en vivo, y registro `command_journal` *append-only* en SQLite para rebobinado quirúrgico por startup y pruebas de regresión (*chaos replay*).
