# Auditoría Integral de Bugs (post `v2.1.00`) — Sesión 2: Vistas de Alumnos, Núcleo de Interfaz y Paridad

- **Fecha:** 2026-12-13
- **Commit base:** `0ec67b0` (`v2.1.00`)
- **Coordinador y contra-prueba:** Carbon (Alto) — `@orchestrator`
- **Zonas cubiertas:** `A1`–`A5` + `@qa-validator` + `@domain-auditor` + Revisor Limpio Carbon (**8/8 completadas**)
- **Alcance:** Auditoría de solo lectura sobre `js/ui-empresa-core.js`, `js/ui-empresa-tech.js`, `js/ui-empresa-ops.js`, `js/ui-empresa-finance.js`, `js/ui-empresa-market.js`, `js/ui-empresa-gov-brand.js`, `js/ui-core.js`, `js/gamification.js`, `js/config.js` e `index.html` (cruzados en paridad contra `api/gamification.php`, `api/contracts.php`, `api/index.php` y `api/db.php`).

> [!IMPORTANT]
> Ningún archivo de código de producción (`api/`, `js/`, `index.html`, `sw.js`, `.htaccess`) ha sido modificado durante esta sesión. Los hallazgos confirmados y contra-probados quedan volcados en la **Sub-tanda 8B** de [BUGS_Y_MEJORAS_PENDIENTES.md](../BUGS_Y_MEJORAS_PENDIENTES.md) y cubiertos en [tanda3-alumnos-paridad.test.mjs](../../tests/unit/tanda3-alumnos-paridad.test.mjs).

---

## Semáforo por Archivo / Zona

| Archivo | Zonas | Líneas | Semáforo | Resumen de hallazgos confirmados |
|---|---|---:|:---:|---|
| `js/ui-empresa-core.js` | `A1` | 4.541 | 🟠 | 0 críticos, 1 alto, 4 medios, 2 bajos |
| `js/ui-empresa-tech.js` | `A2` | 2.109 | 🔴 | 1 crítico compartido (`onclick`), 3 altos, 2 medios, 2 bajos |
| `js/ui-empresa-ops.js` | `A2` | 1.274 | 🟡 | 0 críticos, 0 altos, 3 medios, 1 bajo |
| `js/ui-empresa-finance.js` | `A3` | 2.266 | 🔴 | 1 crítico compartido (`onclick`), 1 alto compartido, 5 medios, 3 bajos |
| `js/ui-empresa-market.js` | `A3` | 755 | 🔴 | 1 crítico (`onclick` B2B inter-empresa), 1 alto, 3 medios, 2 bajos |
| `js/ui-empresa-gov-brand.js` | `A4` | 2.669 | 🔴 | 1 crítico compartido (`onclick`), 1 alto compartido (`voteMotion`), 4 medios (incl. `0,1 pt` Marca), 1 bajo |
| `js/ui-core.js` | `A5` | 6.487 | 🔴 | 1 crítico (`escapeHTML`/`escapeAttr` en `onclick`), 0 altos, 5 medios, 2 bajos |
| `js/gamification.js` | `A5` | 769 | 🟡 | 0 críticos, 0 altos, 2 medios, 2 bajos |
| `js/config.js` | `A5` | 4.571 | 🟢 | Ponderaciones LOMLOE, tarifas y plantillas en verde; 1 medio (`seedInitialState` vs `DELIVERABLES_DEF`), 1 bajo (residuos) + 1 duda (`F4-C05`) |
| `index.html` | `A5` | 851 | 🟡 | 0 críticos, 0 altos, 1 medio (guardia SW login), 1 bajo (`#marsket-logo` duplicado) |

---

## 🔴 Hallazgos CRÍTICOS (1)

### [S2-CRIT-01] XSS almacenado inter-empresa y alumno ➔ docente por decodificación de `&#39;` en manejadores `onclick="ui.fn('${escapeHTML/escapeAttr(id)}')"`
- **Gravedad:** CRÍTICO
- **Tipo:** Seguridad
- **Evidencia:** `.htaccess:97`, `js/ui-core.js:253-273`, `api/index.php:4828-4846, 5027-5064, 5393-5463, 5503-5524`, `js/ui-empresa-market.js:302, 322, 672`, `js/ui-empresa-finance.js:605, 606, 611, 1724, 1727`, `js/ui-empresa-tech.js:155, 162, 163, 238, 245, 246, 573, 1856`, `js/ui-empresa-gov-brand.js:453-455, 462, 464, 1229-1230`, `js/ui-docente-management.js:194-195, 3746-3747`, `js/ui-docente-eval.js:852, 3272`
- **Reproducción:** Alumno con sesión válida → envía vía `POST /api/state` un `id` manipulado con comilla simple (p. ej. `LST-1');fetch('/api/...');//`) en `pendingCustom` (`4828-4846`), `b2bMarket` (`5503-5524`), `flightTests` (`5027-5064`), `specialItemRequests` (`5393-5407`) o `votingMotions` (`5416-5463`) → `api/index.php` no filtra `id` (solo limpia claves `/(url|href|link)$/i` en `204`) → `escapeHTML`/`escapeAttr` (`ui-core.js:261, 270`) convierte `'` en `&#39;`, que el parser HTML decodifica de vuelta a `'` dentro del atributo `onclick="..."` antes de compilar el JavaScript, y `.htaccess:97` incluye `script-src 'self' 'unsafe-inline'` → al pulsar el botón otro socio, una startup rival en B2B o el docente/Coordinación, se ejecuta JS arbitrario con sus privilegios.
- **Impacto en aula:** Permite ejecución de código arbitrario inter-empresa y escalada de privilegios alumno ➔ docente/Coordinación al interactuar con botones de catálogo B2B, material I+D, vuelos o votaciones.
- **Corrección sugerida (sin código):** Sustituir las interpolaciones de IDs en `onclick="..."` por atributos `data-*` con delegación de eventos (o escapar `\` y `'` para literal JS) y validar en servidor un formato estricto `[A-Za-z0-9_-]+` para todo `id`.

---

## 🟠 Hallazgos ALTOS (5)

### [S2-ALTO-01] Crash (`TypeError: Assignment to constant variable`) en `viewDossier` docente en el primer clic (`sandbox_master`) y al cambiar de clase
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `js/ui-empresa-core.js:334, 357-361`, `api/index.php:1785-1805`, `js/ui-core.js:5081-5084`
- **Reproducción:** Docente o Coordinación (`state.user.admin = true`) → entra en `📁 Inspeccionar Dossiers` con `dossierSelectedCo` vacío cuando la primera clave de `state.data.companies` es `sandbox_master` (`TEST-0000`, insertada primero por `ensureTestCompaniesInState` en `api/index.php:1786`), o cambia el selector `#dossier-class-select` a otra clase → se cumple `dossierCids.length > 0 && !dossierCids.includes(coId)` (`357`) y la línea `360` ejecuta `co = state.data.companies[coId]` sobre `const co` declarada en `334` → `TypeError: Assignment to constant variable`, mostrando `⚠️ Error al renderizar esta vista. Recarga o cambia de pestaña.` (y si el docente pulsa `F5` entra en bucle en el primer clic).
- **Impacto en aula:** Bloquea la pestaña principal `Dossier` para los 8 perfiles docentes en el primer acceso y en cada cambio de filtro de clase.
- **Corrección sugerida (sin código):** Cambiar `const co` por `let co` en `js/ui-empresa-core.js:334`.

### [S2-ALTO-02] Descongelación retroactiva del suelo BOM en vuelos ya verificados (`VERIFY_FLIGHT`) en IGE/Liga, Medallas, VIP, Docente y *Órbita.* frente al Banco I+D
- **Gravedad:** ALTO
- **Tipo:** Paridad
- **Evidencia:** `js/ui-empresa-tech.js:118-121` vs `api/gamification.php:943, 953-955, 1547, 1557-1558`, `api/index.php:3679-3680, 10292-10316`, `js/ui-docente-eval.js:3243, 3330`, `js/ui-orbita.js:2501, 2504`
- **Reproducción:** Técnico registra y docente de FyQ verifica un vuelo de Fase II con BOM = `60 €v` y `9.000 mm` (`VERIFY_FLIGHT` sella `costVerifiedEurV = 60`, `E = 150,00`) → en Fase III la startup amplía su cohete subiendo el BOM vivo a `110 €v` → Banco I+D del alumno (`ui-empresa-tech.js:118-121`) y Radar (`api/gamification.php:689`) mantienen `60 €v` (`E = 150,00`), pero Liga/Cartas/`phase2FinalIge` (`api/gamification.php:1557`), Medallas como `GLB_06` (`api/gamification.php:954`), `vipStartups` (`api/index.php:3679`), vistas docentes (`ui-docente-eval.js:3243, 3330`) y *Órbita.* (`ui-orbita.js:2504`) recalculan `max(costVerifiedEurV, currentBomFloor)` (`110 €v`, bajando `E` a `81,82`).
- **Impacto en aula:** Altera retroactivamente la eficiencia `E`, el IGE, el nivel de Carta, las medallas y el dividendo de Fase II de cualquier startup que mejore su cohete tras vuelos verificados.
- **Corrección sugerida (sin código):** Respetar `costVerifiedEurV` congelado tras `VERIFY_FLIGHT` sin volver a aplicar el BOM actual en IGE, Medallas, VIP, Docente y *Órbita.*, y unificar en `ui-orbita.js` el requisito de vídeo.

### [S2-ALTO-03] Bloqueo de excedentes B2B tras `RECHAZADO_FINANZAS`, unidades atrapadas en re-edición parcial y pérdida de partición en `confirmSplitOrderItem` / `B2B_BUY_REQUEST`
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `js/ui-empresa-tech.js:1159-1197, 1331-1366, 1388-1428, 1458-1484` ⇄ `api/index.php:5153-5162, 5511-5517`
- **Reproducción:** (1) Técnico reenvía a Finanzas o devuelve a stock un excedente en `RECHAZADO_FINANZAS` (`confirmSellB2B` ➔ `'PENDIENTE_FINANZAS'`, `cancelRejectedB2BSell` ➔ `'RETIRADO'`) → `api/index.php:5514-5515` (`$lockedClosed`) rechaza en `b2bMarket` toda transición desde `RECHAZADO_FINANZAS` distinta de `'EN_VENTA'` devolviendo `200 OK`, desincronizando `b2bMarket` e inventario (y bloqueando la pieza en `PENDIENTE_FINANZAS` cuando `[S1-CRIT-01]` se resuelva); (2) al re-editar parcialmente un lote `RECHAZADO_FINANZAS` (`sellQty < totalQty` en `tech.js:1340-1366`), `origItem` conserva `b2bStatus: 'RECHAZADO_FINANZAS'` quedando excluido del BOM y `b2bMarket` duplica la oferta; (3) `confirmSplitOrderItem` (`1193-1195`) hace `pushToCloud(false)` sin `await` ni rollback, y `api/index.php:5156-5161` sobrescribe `items` en toda orden `B2B_BUY_REQUEST` ejecutada (sin `$allowItemSplit`), destruyendo cualquier división o venta parcial de piezas compradas en B2B.
- **Impacto en aula:** Inmoviliza stock/BOM tras un rechazo financiero B2B e impide fraccionar o revender parcialmente lotes adquiridos en el mercado secundario.
- **Corrección sugerida (sin código):** Permitir en `api/index.php` transiciones del vendedor propietario desde `RECHAZADO_FINANZAS` a `PENDIENTE_FINANZAS`/`RETIRADO` y habilitar `$allowItemSplit` en `B2B_BUY_REQUEST` ejecutadas; limpiar `origItem` al re-editar parcial en `confirmSellB2B` y esperar confirmación/rollback en `confirmSplitOrderItem`.

### [S2-ALTO-04] Falsos éxitos (`✅`/`🗑️`) sin `await` ni rollback en el Banco de Pruebas de Vuelo y voto fantasma en `voteMotion`
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `js/ui-empresa-tech.js:1639-1656, 1667-1674, 1808-1813, 1881-1890`, `js/state.js:6019-6033, 6742-6760`, `js/ui-empresa-gov-brand.js:1139-1164` ⇄ `api/index.php:5020-5035, 9506-9520`
- **Reproducción:** (1) Técnico crea (`submitFlightTest`), edita (`saveEditedFlightTest`), adjunta vídeo (`saveFlightVideo`) o borra (`deleteFlightTest`) un ensayo durante un microcorte Wi-Fi (antes de los 3 fallos del overlay offline) o tras verificarlo el docente en otro equipo → los 4 flujos llaman a `pushToCloud(false)` sin `await` ni rollback y muestran `✅`/`🗑️` de inmediato (`catch` de `state.js:6019` tampoco notifica error). (2) En `voteMotion` (`gov-brand.js:1139-1164`), se muta `m.votes[role]` y se re-renderiza antes de `executeAction('VOTE_MOTION')`; si el servidor devuelve `409 MOTION_CLOSED`/`ALREADY_VOTED`, llama a `pushToCloud(true)` sin revertir ni avisar, dejando un voto fantasma local con `☁️ Guardado`.
- **Impacto en aula:** Pérdida silenciosa de vuelos/vídeos clave para Liga y `SEC_02`, y votos de Asamblea ficticios en pantalla tras cierre por el CEO.
- **Corrección sugerida (sin código):** Esperar confirmación real del servidor con snapshot de rollback en los 4 métodos de vuelo y en `voteMotion`, avisando en error y sin relanzar `pushToCloud(true)` ante rechazo `409`.

### [S2-ALTO-05] Colisión de `id` secuencial (`"003"`) entre `confirmBuyB2B` (`B2B_BUY_REQUEST`) y `CREATE_B2C_ORDER` (`B2C_ORDER`) que corrompe la orden B2C
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `js/ui-empresa-market.js:714-753`, `js/ui-empresa-core.js:18-31`, `js/ui-empresa-finance.js:1024`, `api/index.php:5083-5150, 7947-7954, 8021`
- **Reproducción:** Técnico solicita compra B2B (`confirmBuyB2B` genera `orderNum = "003"` vía `getNextOrderNumber`) mientras en otra pestaña otro socio crea un pedido B2C (`CREATE_B2C_ORDER` asigna el mismo `maxOrdNum + 1 = "003"`) → al subir `confirmBuyB2B` por `POST /api/state` (activo al corregir `[S1-CRIT-01]`), `api/index.php:5083` empareja por `id === "003"` sobre la `B2C_ORDER` del servidor sin restaurar `$iOrd['type'] = 'B2C_ORDER'`, borrando la solicitud B2B tras mostrar `✅ Orden #003 enviada` y corrompiendo la orden B2C a `type: 'B2B_BUY_REQUEST'` (que luego falla en `APPROVE_B2C_ORDER:8021` con `400 INVALID_ORDER_TYPE`). Además, `confirmBuyB2B` no valida `co.balance < offer.price` antes de enviar.
- **Impacto en aula:** Pérdida de solicitud B2B y bloqueo de orden B2C en startups con varios alumnos operando en paralelo.
- **Corrección sugerida (sin código):** Usar prefijo `B2B-` (o acción atómica dedicada) para `B2B_BUY_REQUEST`, proteger `type` en `api/index.php:5085` y validar `co.balance < offer.price` en `confirmBuyB2B`.

---

## 🟡 Hallazgos MEDIOS (16)

### [S2-MED-01] Desajuste de `0,1–0,2 pt` y fallback desincronizado en `⭐ Bloque Marca del IGE`
- **Gravedad:** MEDIO
- **Tipo:** Paridad
- **Evidencia:** `js/ui-empresa-gov-brand.js:1706-1745` (`1725-1731`) vs `api/gamification.php:1594-1600, 1686-1697, 1916-1925`
- **Reproducción:** Con `srvBs` (`co.cardMetrics.brandSummary`) presente, `gov-brand.js:1731` suma las 4 sub-partidas ya redondeadas a 1 decimal (`actPts + pressPts + readsPts + idPts`) en lugar de mostrar `srvBs.totalPts` (`api/gamification.php:1921`), provocando un desajuste de `+0,1` a `+0,2 pt` respecto al Desglose IGE oficial (p. ej. 1 nota `1.75 → 1.8` + 5 lecturas `1.25 → 1.3` = `3.1` vs `3.0`). Además, sin `srvBs` (`1725-1729`), `prCnt` ignora `state.data.news` publicados y `co.slogan` no aplica `.trim()`.
- **Impacto en aula:** Discrepancia visible entre la puntuación de Marca mostrada a Marketing y la oficial de Coordinación.
- **Corrección sugerida (sin código):** Mostrar `Number(srvBs.totalPts)` cuando exista `srvBs` y alinear la rama `else` con `state.data.news` y `.trim()`.

### [S2-MED-02] Nivel (`tier`) público de Cartas distorsionado al calcularse sobre barras ya redondeadas de 5 en 5
- **Gravedad:** MEDIO
- **Tipo:** Paridad
- **Evidencia:** `api/gamification.php:1864-1870, 1456-1479`, `api/index.php:3947-3970`, `js/ui-empresa-core.js:4008, 4064`, `js/ui-core.js:6224`
- **Reproducción:** `computeAllCardMetricsServer` llama a `computeTierFromIgeAndBarsServer($igePublic, $barsPublic)` usando las barras ya redondeadas a múltiplos de 5 (`round($valPubRaw / 5.0) * 5` en `1866`). Cerca de los umbrales `45/58/72`, una barra en `43` redondea a `45` (promoviendo a `CIAN` en vista pública) y una barra en `72` redondea a `70` (degradando `ÉLITE` a `ORO`). Asimismo, las tablas de Liga (`ui-empresa-core.js:4008`, `ui-docente-management.js:1617`) pintan `igePublic` aunque el usuario/docente tenga acceso a `ige` en Carta/Desglose.
- **Impacto en aula:** Saltos o degradaciones irreales de nivel en rivales/*Órbita.* y diferencia de IGE entre tabla de Liga y Carta cuando hay `< 2` materias evaluadas.
- **Corrección sugerida (sin código):** Calcular `$tierPub` sobre `$valPubRaw` sin redondear a múltiplos de 5 y mostrar `ige` privado en vista docente/propia o indicar explícitamente cuando se muestra `igePublic`.

### [S2-MED-03] Divergencias del visor cliente de Contratos `AUTO` (`js/gamification.js` vs `api/contracts.php`)
- **Gravedad:** MEDIO
- **Tipo:** Paridad
- **Evidencia:** `js/gamification.js:375-402, 512, 562, 628, 723`, `js/ui-empresa-core.js:4324`, `api/contracts.php:17-20, 127, 192, 273, 385`
- **Reproducción:** En `evaluateContractProgress` (progreso visual en `🚀 MI STARTUP` mientras `EN_CURSO`): (1) `_getContractDeadlineMs` ignora `sched.deadline` y `config.deadlines[dk]` (espejo cliente de `[S1-ALTO-09]`); (2) `_normalizeDriveUrl` desecha la query y colapsa distintos `https://drive.google.com/open?id=...` en `F1-C04` y `F2-C03` (mientras `gamification.normalizeDriveUrl` y PHP sí extraen `id=`); (3) `_isValidDriveUrl` acepta `slides.google.com` y `sheets.google.com` que el servidor rechaza; (4) `F4-C05` convierte `teacherScore: ""` en `0`; (5) `F3-C05` busca `phase3Close` inexistente; (6) en supervisión docente (`state.user.coId === null`), `ui-empresa-core.js:4324` pasa `null` a `F3-C03` mostrando `0,00 €v`.
- **Impacto en aula:** Barra de progreso de contratos inexacta para alumnos (sin afectar a la liquidación real en servidor, que usa `api/contracts.php`).
- **Corrección sugerida (sin código):** Unificar `_normalizeDriveUrl` con `normalizeDriveUrl`, validar con `GOOGLE_DRIVE_REGEX`, filtrar `teacherScore !== ''`, alinear claves de fecha límite y pasar `co.id` en `ui-empresa-core.js:4324`.

### [S2-MED-04] `renderDocBadge`, `inspectDeliverableDrawer` y `renderCronogramaSection` pintan «ENTREGADO» en estados intermedios de Taller o devueltos
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `js/ui-core.js:5197-5225, 5325-5345, 5853-5862`, `js/ui-docente-eval.js:833`
- **Reproducción:** Con `hoja_taller_fyq` en `DRAFT_TECNICO`, `EN_TALLER_OPERARIO` o `DEVUELTO_A_TECNICO` (o cualquier entrega con `driveUrl` devuelta), `ui-docente-eval.js:833` llama a `renderDocBadge` que cae en `else` mostrando `[✓ ENTREGADO A DOCENTE]` y el botón `[↩ Subsanar]`; `inspectDeliverableDrawer` (`5853`) repite la misma caída en `DRAFT_TECNICO`/`EN_TALLER_OPERARIO`, y `renderCronogramaSection` (`5197`) marca `isDelivered = isDeliveredToTeacher || (!!item && !!item.driveUrl)`.
- **Impacto en aula:** Profesor de FyQ y alumnado ven como «entregado al docente» un documento que aún está iterando entre Técnico y Operaciones o en subsanación.
- **Corrección sugerida (sin código):** Añadir ramas explícitas para `DRAFT_TECNICO`, `EN_TALLER_OPERARIO` y `DEVUELTO_A_TECNICO`, ocultar `[↩ Subsanar]` hasta `DELIVERED_TO_TEACHER` y definir `isDelivered` solo por entrega oficial al docente.

### [S2-MED-05] Paridad rota en `hoja_taller_fyq` (`DOC_10`) y banner `Tu Misión Fase X`
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `js/ui-empresa-core.js:1781-1788, 2170-2179, 2459-2461, 2639-2709, 3568-3590`, `js/ui-empresa-tech.js:886-911`
- **Reproducción:** (1) En `viewRoleDeliverables` (`MY_ROLE`), Técnico no ve `hoja_taller_fyq` porque `myRolePhaseDefs` filtra `d.role === 'TECNICO'` (y es `'OPERACIONES_IA'`); (2) en Fases I–II, `modalSubmitRoleDeliverable`/`submitRoleDeliverable` bloquean `hoja_taller_fyq` con `isDeliverableLocked` aunque la iteración en taller está permitida antes de Fase III; (3) si ya está en `SUBMITTED_TO_CEO`, `submitRoleDeliverable` permite enviarla y la devuelve a `EN_TALLER_OPERARIO`; (4) `renderRoleActivePhaseDeliverableBanner` (`3568-3590`) muestra `d.defaultDate` ignorando `deliverableSchedule` y pinta `👉 Tu turno · PENDIENTE` en `EN_TALLER_OPERARIO`; (5) en `ui-empresa-tech.js:886-911`, `CEO_REVISION` de `hoja_taller_fyq` atribuye devoluciones de FyQ al CEO y oculta `returnDriveUrl`.
- **Impacto en aula:** Confusión de turnos y plazos en la Hoja de Taller entre Técnico, Operaciones y CEO.
- **Corrección sugerida (sin código):** Incluir `hoja_taller_fyq` en `MY_ROLE` de Técnico, habilitar su flujo iterativo pre-Fase III protegiendo `SUBMITTED_TO_CEO`, leer fechas de `deliverableSchedule`/`deadlines` en el banner y mostrar `returnByTeacher` + `returnDriveUrl` en `tech.js`.

### [S2-MED-06] Desfase UTC / `Europe/Madrid` en plazos `'YYYY-MM-DD'`, ventanas de contratos, próximo corte Brent y onboarding
- **Gravedad:** MEDIO
- **Tipo:** Paridad
- **Evidencia:** `js/ui-core.js:1355-1359, 1386-1392, 1401-1413, 1552, 1618-1620, 2809, 2995, 5144, 5161`, `js/state.js:4306, 4317, 6347, 6361-6362`, `js/gamification.js:235-247`
- **Reproducción:** En dispositivos fuera del huso `Europe/Madrid` o ante fechas `'YYYY-MM-DD'` sin hora, `new Date('YYYY-MM-DD')` se interpreta como `00:00 UTC` (marcando `⚠️ PLAZO EXPIRADO` casi 24 h antes en badges visuales, aunque `isDeliverableLocked` no bloquea por deadline); `getNextBrentSessionLabel` (`gamification.js:235-247`) usa `getDay()`/`getHours()` locales y sumas de `86400000 ms` sobre DST; y `showOnboarding`/`closeOnboarding` usan `toISOString().split('T')[0]` (fecha UTC de ayer entre 00:00 y 01:00/02:00 CET/CEST).
- **Impacto en aula:** Etiquetas de plazo y próximo corte Brent desfasadas respecto al servidor (`Europe/Madrid`) y reaparición del onboarding tras medianoche.
- **Corrección sugerida (sin código):** Reutilizar un parser/formateador único `Europe/Madrid` (como `gamification._getContractDeadlineMs`) para plazos, fases, Brent y onboarding.

### [S2-MED-07] Bloqueo de `>= 2` pedidos B2C en `modalCheckout` con Brent apagado/caducado, alerta `#market-cart-over-budget` oculta con `freeBal <= 0` y orden B2B no autolimpiada
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `js/ui-empresa-finance.js:963-964, 998-1000, 2226-2230`, `js/ui-empresa-market.js:69, 436, 504, 580` (vs `api/index.php:7887-7902`)
- **Reproducción:** (1) `modalCheckout` bloquea `#btn-transmit-cart` si hay 2 `B2C_ORDER` en `PENDIENTE_FINANZAS` aunque `brent` esté `'off'` o sus `priceLockUntil` hayan caducado (el servidor sí permite crear más); (2) `#market-cart-over-budget` exige `fb > 0 && cartTotal > fb`, ocultando el aviso si `freeBal <= 0` con `balance > 0`; (3) `approveB2BBuyByFinanzas` (`2226`) retorna sin limpiar cuando la oferta ya no está `EN_VENTA`, obligando a Finanzas a pulsar manualmente `Denegar Compra B2B` (`1692`).
- **Impacto en aula:** Fricción evitable para Técnico y Finanzas cuando se acumulan órdenes pendientes o ofertas B2B ya vendidas.
- **Corrección sugerida (sin código):** Aplicar en `modalCheckout` la condición exacta del servidor (`brentInfo.active` y `priceLockUntil > Date.now()`), quitar `fb > 0` de `#market-cart-over-budget` y auto-cerrar en servidor/cliente las solicitudes sobre ofertas no disponibles.

### [S2-MED-08] Modales cliente de `DOC_1` y `DOC_14` validan `co.balance` bruto en vez de `getFreeVirtualBalance`, y doble cómputo B2B en `liquidityRatio`
- **Gravedad:** MEDIO
- **Tipo:** Paridad
- **Evidencia:** `js/ui-empresa-gov-brand.js:700, 745, 775`, `js/ui-empresa-core.js:2929-2932, 2977-2983, 3020`, `api/gamification.php:1650-1667`
- **Reproducción:** (1) `modalStatutoryNameChange`/`executeStatutoryNameChange` (`DOC_1`) y `modalLaunchLicense`/`submitLaunchLicense` (`DOC_14`) muestran y validan `co.balance` en vez de `state.getFreeVirtualBalance(co)` (cuando existen compras B2C `APROBADO_FINANZAS`, `DOC_14` choca con el servidor en `api/index.php:11126` y `DOC_1` replica `[S1-ALTO-06]`); (2) en `api/gamification.php:1650-1667`, las compras `B2B_BUY_REQUEST` ya recepcionadas (`EJECUTADO`) suman tanto en `$b2bBuyerCountByCo`/`$b2bBuyerSpendByCo` como en el bucle de `$co['orders']`, duplicando el factor de actividad temprana de liquidez (ampliación de `[S1-BAJO-02]`).
- **Impacto en aula:** Avisos de saldo engañosos en tasas `50 €v` del CEO e inflación del pilar de liquidez (`5/20` pts IGE) tras compras B2B ejecutadas.
- **Corrección sugerida (sin código):** Validar `getFreeVirtualBalance(co)` en los modales de `DOC_1` y `DOC_14`, y excluir `B2B_BUY_REQUEST` del bucle de órdenes en `liquidityRatio`.

### [S2-MED-09] Botón `#btn-submit-role-deliverable` congelado tras error, cierre prematuro en CEO, orden Drawer/Modal, locks faltantes y rollback B2B tras `409`
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `js/ui-empresa-core.js:2440-2441, 2642-2758, 2821-2898`, `js/ui-core.js:5886-5887`, `js/ui-empresa-gov-brand.js:70-147, 2308-2321, 2364-2374`, `js/ui-empresa-finance.js:1101, 1268-1281, 1386-1398, 1472-1485`
- **Reproducción:** (1) `#btn-submit-role-deliverable` queda `disabled` como `⏳ Enviando...` si falla el envío en `submitRoleDeliverable` (requiere reabrir modal); (2) `confirmCeoResubmitDeliverable` cierra el modal antes del `await` perdiendo la URL si falla; (3) `inspectDeliverableDrawer` abre modales de CEO antes de `ui.closeDrawer()`, rompiendo foco/historial; (4) `rejectSpecialItemByCEO`, `decideMktAction`, `confirmRejectMktAction` y `submitAuxRole` carecen de `acquireActionLock`/`await`; (5) en `approveSpecialItemByCEO`/`rejectSpecialItemByCEO` el rollback deja `dirty` el HUD, y en `finance.js` (`1268, 1386, 1472`) tras un `409` de `pushToCloud` (`fetchFromCloud(true)`) el rollback muta referencias previas desvinculadas de `state.data`.
- **Impacto en aula:** Fricción al reintentar tras errores de red, pérdida de foco en móvil y notificaciones duplicadas ante dobles clics.
- **Corrección sugerida (sin código):** Usar `try/finally` en botones/locks, cerrar modales tras confirmar el servidor, cerrar drawer antes de abrir modal y reobtener referencias de `state.data` en rollbacks.

### [S2-MED-10] Guía desplegable de Liga y Carta en `viewContracts` muestra pesos IGE y niveles obsoletos
- **Gravedad:** MEDIO
- **Tipo:** Paridad
- **Evidencia:** `js/ui-empresa-core.js:4079-4080` vs `js/config.js:26-33`, `api/gamification.php:1464-1493, 1604-1608`
- **Reproducción:** Alumno abre `🚀 MI STARTUP` → `Liga` y despliega `📈 ¿Cómo subir nuestro IGE y el nivel de nuestra Carta?` → lee `Académico (40%), Técnico/Vuelos (25%), Marca y Órbita. (15%), Económico (10%) y Gobernanza (10%)` y `Bronce (≥ 45), Plata (≥ 58) y Oro (≥ 72)` en lugar de los pesos reales (`25% Técnico, 20% Económico, 20% Académico, 15% Marca, 20% Cultura/Gobernanza`) y los 4 niveles reales (`Acero, Cian ≥ 55/45, Oro ≥ 72/58, Élite ≥ 86/72`).
- **Impacto en aula:** Desorienta al alumnado sobre cómo mejorar su puntuación real en la Liga Aeroespacial.
- **Corrección sugerida (sin código):** Actualizar los porcentajes y nombres/umbrales de niveles en `js/ui-empresa-core.js:4079-4080`.

### [S2-MED-11] Modo Supervisión Docente (`state.user.admin`) y Socio `AUXILIAR`: botones inoperantes/con `coId` nulo, `403` en BOM y voto en brújula
- **Gravedad:** MEDIO
- **Tipo:** Paridad
- **Evidencia:** `js/ui-empresa-tech.js:617, 731-739, 1041, 1097`, `js/ui-empresa-ops.js:664, 793, 833`, `js/ui-core.js:3923-3929`, `js/ui-empresa-core.js:4104`, `api/index.php:9634`
- **Reproducción:** (1) En supervisión docente (`state.user.admin === true`, `coId === null`), `viewTechWorkshop` y `viewAILog` muestran botones de alumno que retornan en silencio o llaman a `invalidateAIPromptTeacher(state.user.coId, ...)` con `null`, y `toggleBomItem` permite editar a docentes de asignatura pero `UPDATE_BOM` (`9634`) devuelve `403` si `!$isCoord`; (2) en `ui-core.js:3923`, un `AUXILIAR` vinculado a `CEO` recibe aviso de votación pendiente en la brújula comprobando `m.votes['CEO']` en vez de `m.votes['AUXILIAR']`.
- **Impacto en aula:** Confusión del profesorado al pulsar botones visibles sin efecto o con `403`, y avisos erróneos de voto al 6.º socio (`AUXILIAR (CEO)`).
- **Corrección sugerida (sin código):** Ocultar acciones exclusivas de alumno/COORD cuando no apliquen, usar `co.id` en `invalidateAIPromptTeacher` y comprobar `m.votes[state.user?.role || 'CEO']` en `ui-core.js:3923`.

### [S2-MED-12] Órdenes `CANCELADO_DOCENTE`/`PARCIAL_EJECUTADO` ocultas en `viewOrders`, `virtualSpend` sin `getCleanLedger` y punteros nulos / `===` numérico
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `js/ui-empresa-finance.js:322, 354-366, 506, 902-923, 1506, 1676, 1805`, `js/ui-empresa-market.js:617, 622`, `js/ui-empresa-ops.js:1201, 1228, 1255`, `js/ui-empresa-tech.js:2013, 2068`
- **Reproducción:** (1) Órdenes B2B marcadas `CANCELADO_DOCENTE` desaparecen de las 3 pestañas de `viewOrders` (igual que `PARCIAL_EJECUTADO`); (2) `viewFinance:1506` calcula `virtualSpend` sobre `co.ledger` sin `getCleanLedger(co)` sumando asientos en `deletedLedgerTxIds`; (3) `finance.js:1676` (`order.items[0]?.name`), `506` (`it.executed`), `322`/`1805` (`co.balance.toFixed(2)`) y `market.js:617, 622` carecen de guardas ante nulos; (4) `ops.js:1201, 1228, 1255` y `tech.js:2013, 2068` comparan IDs con `===` estricto tras pasar strings desde `onclick`.
- **Impacto en aula:** Pérdida de trazabilidad en órdenes canceladas, KPI contable desalineado con tombstones y fallos puntuales ante datos legados o nulos.
- **Corrección sugerida (sin código):** Incluir `CANCELADO_DOCENTE`/`PARCIAL_EJECUTADO` en `viewOrders`, usar `cleanLedger` en `virtualSpend`, añadir guardas `?.` y normalizar IDs con `String(...) === String(...)`.

### [S2-MED-13] Defensa en profundidad en `<a href>` sin `sanitizeDriveUrl` e interpolación de `windowLabel` sin `escapeHTML`
- **Gravedad:** MEDIO
- **Tipo:** Seguridad
- **Evidencia:** `js/ui-empresa-ops.js:310, 359, 384, 415, 432`, `js/ui-empresa-market.js:645`, `js/ui-empresa-finance.js:756, 808, 1682, 1720`, `js/ui-empresa-gov-brand.js:251, 384, 561, 1335, 1407, 1611, 1795, 2393`, `js/ui-empresa-core.js:786, 4264`
- **Reproducción:** Aunque `stripDangerousUrlsRecursive` (`api/index.php:199-212`) ya neutraliza `javascript:`/`vbscript:`/`data:` en servidor para claves `/(url|href|link)$/i`, esos ~24 enlaces usan `encodeURI(...)` o `escapeHTML(c.url)` sin `sanitizeDriveUrl` ni guarda de vacío (pudiendo renderizar `<a href="">` o un enlace `https://` externo no-Drive manipulado en `b2bMarket`). Además, `ui-empresa-core.js:4264` interpola `win?.windowLabel` sin `escapeHTML`.
- **Impacto en aula:** Enlaces rotos ante URLs vacías o posible redirección a enlaces externos `https://` no-Drive en ofertas B2B.
- **Corrección sugerida (sin código):** Filtrar todo enlace documental con `this.sanitizeDriveUrl(...)` (o `safeHref` en `c.url`) y envolver `win?.windowLabel` con `this.escapeHTML(...)`.

### [S2-MED-14] Desajuste `'action'` vs `'target'` en notificaciones B2C del servidor y llamadas muertas `pushNotification('ADMIN', ...)`
- **Gravedad:** MEDIO
- **Tipo:** Paridad
- **Evidencia:** `api/index.php:8150, 8159, 8361, 8373`, `js/ui-core.js:2004, 2038, 2154-2158`, `js/ui-empresa-core.js:2831, 3234`
- **Reproducción:** `APPROVE_B2C_ORDER` y `EXECUTE_PHYSICAL_ORDER` en `api/index.php` emiten notificaciones con clave `'action'` en vez de `'target'`, pero `resolveNotificationTarget` (`ui-core.js:2038`) solo lee `notif.target`; en recepción parcial de taller (`8373`), el fallback léxico (`2154-2158`) desvía a Finanzas a `orders` (`TECNICO`) en vez de `finance`. Además, `ui.pushNotification('ADMIN', ...)` (`2831, 3234`) es no-op por `ui-core.js:2004`.
- **Impacto en aula:** Al pulsar la notificación de recepción parcial, Finanzas aterriza en una vista distinta a su bandeja.
- **Corrección sugerida (sin código):** Leer `notif.target || notif.action` en `resolveNotificationTarget` (y unificar `'target'` en `api/index.php`), y retirar llamadas muertas a `'ADMIN'`.

### [S2-MED-15] Guardia anti-recarga del Service Worker en `index.html` comprueba IDs de login inexistentes
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `index.html:831-834` frente a `js/ui-empresa-core.js:81, 132` y `js/auth.js:227, 289, 416`
- **Reproducción:** Al activarse una nueva versión del Service Worker (`controllerchange`) mientras un alumno/docente está en el Paso 2 del login pulsando el teclado táctil (`state.pin.length > 0`, sin foco en un `<input>`), `hasTypedLogin` busca `#login-code`, `#login-pin` y `#teacher-pin` (IDs inexistentes), devuelve `false` y recarga la página en mitad del inicio de sesión.
- **Impacto en aula:** Durante despliegues en horario lectivo, reinicia el acceso a quien esté tecleando el PIN.
- **Corrección sugerida (sin código):** Actualizar los IDs en `index.html:831` a `login-company-code`, `login-role` y `teacher-master-code-input`, comprobando también `(state?.pin?.length || 0) > 0`.

### [S2-MED-16] `seedInitialState()` en `api/db.php` conserva plazos obsoletos de noviembre 2026 y omite 7 entregables frente a `DELIVERABLES_DEF`
- **Gravedad:** MEDIO
- **Tipo:** Paridad
- **Evidencia:** `api/db.php:363-383` frente a `js/config.js:1183-1506, 4568-4571` y `js/state.js:1326-1342`
- **Reproducción:** Al inicializar una base de datos virgen con `seedInitialState()`, `config.deadlines` arranca con claves retiradas (`oralPresentation`, `writtenEssays`), omite 7 entregables (`hoja_taller_fyq`, `flightDiary_f2/f3`, `lenPressRelease/Ad/Reportage/News`) y fija fechas vencidas de noviembre 2026 (`businessModelCanvas: '2026-11-25T23:59'`, `businessModelDoc: '2026-11-20T23:59'`), que `state.migrate()` preserva si ya existen.
- **Impacto en aula:** En instalaciones nuevas desde cero, aparecen plazos ya vencidos en Fases II–IV hasta que Coordinación los regrabe manualmente.
- **Corrección sugerida (sin código):** Sincronizar `deadlines` de `seedInitialState()` en `api/db.php` con los 24 entregables y fechas por defecto de `DELIVERABLES_DEF`.

---

## ⚪ Hallazgos BAJOS (7)

### [S2-BAJO-01] Escape de fórmulas (`^[=+\-@\t]`) y comillas simples en TSV/CSV y catálogo
- **Gravedad:** BAJO
- **Tipo:** Seguridad
- **Evidencia:** `js/ui-empresa-tech.js:1053-1054` (`copyBomForSheets`), `js/ui-empresa-finance.js:215-217, 253` (`copyShoppingListForSheets`/`exportShoppingListCSV`), `js/ui-empresa-market.js:142, 165, 172-178, 204`
- **Reproducción:** Las exportaciones TSV/CSV de BOM y lista de compra no anteponen `'` cuando un nombre empieza por `=`, `+`, `-`, `@` o `\t` (a diferencia de `ui.escapeCSVCell`), y `viewMarket` interpola `cat`/`item.name` en `onclick` fallando si un docente usa apóstrofos (`Material d'assaig`).
- **Impacto en aula:** Riesgo mínimo (nombres fijados por docentes), inconsistencia menor en categorías con apóstrofo.
- **Corrección sugerida (sin código):** Usar `ui.escapeCSVCell` / prefijo `'` en exportaciones y `data-*` en filtros/tarjetas del catálogo.

### [S2-BAJO-02] Precisión a 6 decimales del multiplicador Brent, bordes en `renderBrentChartSvg` y texto de `FIN_01`
- **Gravedad:** BAJO
- **Tipo:** Paridad
- **Evidencia:** `js/gamification.js:189-207, 217, 232, 256` vs `api/gamification.php:213, 232` y `api/gamification.php:91` vs `1258`
- **Reproducción:** JS no redondea `multiplier` a 6 decimales (posible diferencia de `±0,01 €v` en casos exactos `.005`); `renderBrentChartSvg:256` lanza `RangeError` ante `updatedAt` inválido y `getBrentInfo` no filtra `Infinity`; y `FIN_01` describe `>= 15 %` cuando `capped15` la concede desde `>= 10 %`.
- **Impacto en aula:** Despreciable en uso normal.
- **Corrección sugerida (sin código):** Redondear `multiplier` a 6 decimales, validar `Number.isFinite` / `Date` válido en Brent y aclarar el umbral `10 % / 15 %` de `FIN_01`.

### [S2-BAJO-03] Fricciones menores en `gov-brand.js` (`pendingLogo`, `c.cost`, PIN ausente en Aux, `sortedMotions` y `totalRoles`)
- **Gravedad:** BAJO
- **Tipo:** Bug
- **Evidencia:** `js/ui-empresa-gov-brand.js:27, 185, 396-398, 1021, 1177, 1432, 1826-1836, 2534-2561`
- **Reproducción:** En `DOC_11`, vaciar el input de logo no borra un `pendingLogo` Drive previo; `viewCampaigns:1432` muestra `NaN €v` si una campaña antigua trae `c.cost`; `modalCreateAuxRole:27` imprime `"con el PIN propuesto ."` tras recargar; `viewResolutions:185` deja abrir `DOC_1` con solicitud pendiente y `396` no filtra nulos en `sortedMotions`; `resolveMotion:1177` omite `auxRoleRequest?.status === 'APROBADO'`; y `submitInactivityReport:1021` no bloquea en cliente el auto-reporte del `AUXILIAR` a su departamento vinculado.
- **Impacto en aula:** Fricciones cosméticas o mensajes incompletos puntuales.
- **Corrección sugerida (sin código):** Limpiar explícitamente `pendingLogo` al vaciar input, usar `c.price || c.cost || 0`, ocultar texto de PIN si no existe, filtrar nulos y alinear validaciones con servidor.

### [S2-BAJO-04] `#marsket-logo` duplicado en DOM, doble escape en brújula, `onclick` muertos en PDF y `PLAZO EXPIRADO` en `renderDossierContent`
- **Gravedad:** BAJO
- **Tipo:** Bug
- **Evidencia:** `index.html:585, 595`, `js/ui-core.js:4838-4839, 4244, 6269, 6383-6414`, `js/auth.js:758-761`, `js/ui-empresa-core.js:711, 766, 786`
- **Reproducción:** `updateHUD` renombra `#hud-marsket-logo` a `#marsket-logo` duplicando el ID oculto de `#login-screen`; `renderNextStepCompass` re-escapa `step.missionValue` en `title`; `exportCompanyCardPDF` incluye botones `ui.openMedalDetailModal` que no existen en la ventana emergente; y `renderDossierContent:711` llama a `getDeadlineStatus(dlDate)` sin `isDelivered` pintando `⚠️ PLAZO EXPIRADO` junto a entregas completadas.
- **Impacto en aula:** Cosmético o errores silenciosos en consola sin bloqueo de flujo.
- **Corrección sugerida (sin código):** Conservar `#hud-marsket-logo`, separar `missionTitleRaw`, omitir `onclick` en modo impresión PDF y pasar el estado de entrega en `renderDossierContent`.

### [S2-BAJO-05] Race visual en `removeFromCart` (250 ms) y estado `'DENEGADO'` / `firstDeliveredAt === ""` en contratos
- **Gravedad:** BAJO
- **Tipo:** Bug
- **Evidencia:** `js/ui-empresa-market.js:442-460, 526-545`, `js/gamification.js:459, 638, 716`, `api/contracts.php:63, 283, 376`
- **Reproducción:** Pulsar `+` antes de 250 ms tras bajar un ítem del carrito a 0 hace que el `setTimeout` borre la fila DOM recién reactivada; y `F3-C05`/`F4-C05` no incluyen `'DENEGADO'` en campañas excluidas ni `contracts.php:63` hace fallback si `firstDeliveredAt === ""`.
- **Impacto en aula:** Desajuste visual momentáneo en carrito o caso borde inusual en contratos.
- **Corrección sugerida (sin código):** Comprobar `co.cart` dentro del `setTimeout` de `removeFromCart` (o borrar la fila al instante), incluir `'DENEGADO'` y filtrar cadenas vacías en `contracts.php:63`.

### [S2-BAJO-06] Clave obsoleta `'budget_init'` en banner Finanzas y texto `"18 hitos"` en guía docente
- **Gravedad:** BAJO
- **Tipo:** Residuo
- **Evidencia:** `js/ui-empresa-finance.js:1586` (vs `js/config.js:1455` `'budgetInitial'`), `js/ui-core.js:2531` (`"18 hitos"` vs `"22 entregables"`)
- **Reproducción:** En `viewFinance:1586`, al esperar visado CEO de `budgetInitial`, la comparación `=== 'budget_init'` siempre da `false` omitiendo la mención al desbloqueo de Contratos de Fase I; la guía TIC docente en `ui-core.js:2531` menciona `"18 hitos"`.
- **Impacto en aula:** Texto ligeramente menos específico en un banner y en la guía docente.
- **Corrección sugerida (sin código):** Cambiar `'budget_init'` por `'budgetInitial'` y `"18 hitos"` por `"22 entregables"`.

### [S2-BAJO-07] Código muerto y residuos sin llamadores en vistas de alumno, `config.js` y `ui-core.js`
- **Gravedad:** BAJO
- **Tipo:** Residuo
- **Evidencia:** `js/ui-empresa-tech.js:5-33, 1088-1091, 2097-2108`, `js/ui-empresa-ops.js:31-33, 500-503, 532, 947`, `js/ui-empresa-market.js:453, 510, 586, 1000, 1005`, `js/ui-core.js:3641-3769, 5545, 5780, 5807`, `js/config.js:35-40, 392, 482-488, 865-918, 969-976`
- **Reproducción:** Métodos y constantes sin uso activo (`renderTechOpsFlowMap`, `setTechOrdersFilter`, `modalCustom`, `submitCustom`, `setTechDocTab`, `modalLogAI`, `setOpsOrdersTab`, `modalCoordinatorInbox`, `renderDriveLinkBox`, `DOC_17_BALANCE_FASE`, `TACTICAL_HINTS_F2_DEF`, `ROLES_EXTRA`, `FINANCIAL_PHASE_BALANCES_DEF`, `FINANCIAL_AUDIT_VERDICTS_DEF`, `BRAND_CONCEPTS_DEF`, parámetro `total` en `confirmCart`). *(Nota: `DEFAULT_LEAGUE_WEIGHTS` en `config.js:26` SÍ se usa en `tanda1-blindaje.test.mjs:418`).*
- **Impacto en aula:** Nulo en ejecución; ruido de mantenimiento.
- **Corrección sugerida (sin código):** Retirar el código muerto cuando se aborde la limpieza modular preservando lo cubierto por tests.

---

## ❓ Dudas de Negocio para el Usuario (2)

1. **`[S2-DUDA-01]` [Resuelta ✅] Cálculo de `F4-C05` (*Campaña Publicitaria de Calidad Máxima*, `js/config.js:846`, `api/contracts.php:368-401`, `js/gamification.js:709-738`):** El catálogo textual dice *"media ponderada superior a 8,5 en todas las campañas"*, pero el código actual en PHP y JS calcula la **media aritmética simple** de `teacherScore` (incluyendo acciones aún no en `APROBADO_DOCENTE`) y exige al menos una campaña completa.
   - **Decisión del usuario:** Mantener **media aritmética simple `> 8,5`** filtrando únicamente acciones en estado `APROBADO_DOCENTE` (con al menos una campaña completada) y actualizar el texto del catálogo (`js/config.js:846` y `api/index.php:776`) para retirar «ponderada».
2. **`[S2-DUDA-02]` [Resuelta ✅] Reverso `VITRINA` de la Carta cuando `cards` está activo y `medals` en `'off'` (`js/ui-core.js:6251-6255`):** Si Coordinación activa las Cartas antes de activar las Medallas, `getActiveAchievementsDef()` devuelve `[]` y la `VITRINA` del reverso se pinta totalmente en blanco con `🏅 0/32`.
   - **Decisión del usuario:** Mostrar en la `VITRINA` del reverso un aviso claro con **«Próximamente»** (sin cuadrícula vacía ni `🏅 0/32` engañoso).

---

## ✅ Mecanismos Verificados en Verde en Sesión 2

- **Política Zero-Text y Base64:** Ningún campo `<input type="text">` abierto ni `<textarea>` para alumnos en las 19 vistas ni en modales (`#sugg-text` restringido a docentes; `#catalog-search-input` solo filtra localmente sin persistir ni enviarse); subidas Base64 a `/api/media/upload` restringidas a `state.user.admin`.
- **Ponderaciones LOMLOE, Tarifas y Plantillas IA (`js/config.js`):** Coincidencia 100 % con servidor (`FYQ 25%`, `LYE 40%`, `LEN 15%`, `ECO 10%`, `MAT 5%`, `ING 5%` sin `BIO`, `MK-HYB = 375 €v`, `MK-SUP = 550 €v`, `40` medallas y `24` contratos, plantillas IA `Regla #20` y sin residuos de `DOC_9` en el flujo B2C).
- **Ciencia, Exportaciones sin Fórmulas y Privacidad de Cartas (`VIP-0000`):** Estequiometría (`min(molNa, molAcid)`), trigonometría (`(h1+h2)/2`), exportaciones TSV/CSV de Libro Mayor, Compras y BOM sin fórmulas y con `TOTAL`/justificación en blanco (`Regla #16`), y ocultación del Reverso/Radar/`blockedByDept` e `igePublic` en Cartas de rivales y `VIP-0000`.
- **Flujos transaccionales sin falso éxito en cliente:** `executePhysicalOrder`, `confirmBuyB2B`, `confirmReviewOrderFinanzas`, `confirmRejectOrderWithDoc`, `executeStatutoryNameChange` y `submitSuggestion` esperan confirmación del servidor o revierten correctamente en fallo.

---

## Tabla Resumen de Contra-Prueba Limpia (Revisor Carbon)

| Candidato | Veredicto Final | Motivo de confirmación o rebaja según escala §3 |
|---|---|---|
| **CAND-01** ➔ `[S2-CRIT-01]` | 🔴 `CONFIRMADO CRÍTICO` | `.htaccess:97` permite `'unsafe-inline'`, `&#39;` decodifica a `'` en `onclick="..."` y `api/index.php` no filtra `id` en `pendingCustom`, `b2bMarket` ni `flightTests`. |
| **CAND-02** ➔ `[S2-ALTO-01]` | 🟠 `CONFIRMADO ALTO` | No corrompe datos (`try/catch` en `ui-core.js:5081`), pero rompe `viewDossier` para los 8 perfiles docentes en el 1.er clic (`sandbox_master`) y al cambiar de clase. |
| **CAND-03** ➔ `[S2-ALTO-02]` | 🟠 `CONFIRMADO ALTO` | Descongela `costVerifiedEurV` con el BOM vivo en IGE, Cartas, `phase2FinalIge`, Medallas, VIP, Docente y *Órbita.*, divergiendo del Banco I+D (`150,00` vs `81,82`). |
| **CAND-04** ➔ `[S2-ALTO-03]` | 🟠 `CONFIRMADO ALTO` | Los 3 sub-casos subsisten tras `[S1-CRIT-01]` y `$lockedClosed` agrava a bloqueo permanente el reenvío de `RECHAZADO_FINANZAS`. |
| **CAND-05** ➔ `[S2-ALTO-04]` | 🟠 `CONFIRMADO ALTO` | Overlay offline no bloquea antes de 3 fallos (~45 s); falsos `✅`/`🗑️` sin `await`/rollback en vuelos y voto fantasma ante `409` en `voteMotion`. |
| **CAND-06** ➔ `[S2-MED-04]` | 🟡 `RECLASIFICADO A MEDIO` | Defecto real en `ui-docente-eval.js:833` + `ui-core.js`, pero no bloquea roles ni altera IGE/medallas/saldo en servidor (`api/contracts.php:61`). |
| **CAND-07 (c)** ➔ `[S2-ALTO-05]` | 🟠 `CONFIRMADO ALTO` | Colisión `"003"` corrompe `B2C_ORDER.type` a `B2B_BUY_REQUEST` bloqueando `APPROVE_B2C_ORDER:8021`. *(Sub-casos (a) y (b) rebajados a `[S2-MED-07]` por tener alternativa en 1 clic).* |
| **CAND-08** ➔ `[S2-MED-03]` | 🟡 `RECLASIFICADO A MEDIO` | `evaluateContractProgress` es solo indicador visual `EN_CURSO`; la liquidación real (`€v`/IGE) es autoritativa en PHP (`[S1-ALTO-09]`). |
| **CAND-09** ➔ `[S2-MED-13]` | 🟡 `RECLASIFICADO A MEDIO` | `stripDangerousUrlsRecursive` ya limpia esquemas peligrosos en todas las escrituras PHP; queda solo defensa en profundidad / `https://` externo en B2B. |
| **CAND-10** ➔ `[S2-MED-06/08/09]` | 🟡 `RECLASIFICADO A MEDIO` | Botón congelado se recupera reabriendo modal; `new Date('YYYY-MM-DD')` es solo badge visual; `DOC_14` ya valida saldo libre en PHP y `DOC_1` servidor es `[S1-ALTO-06]`. |
