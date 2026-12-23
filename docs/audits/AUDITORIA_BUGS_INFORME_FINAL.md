# Informe Maestro Final — Auditoría Integral de Bugs (post `v2.1.00`)

- **Fecha de cierre:** 2026-12-13
- **Commit base auditado:** `0ec67b0` (`v2.1.00`)
- **Coordinación, síntesis y contra-prueba:** Carbon (Alto) — `@orchestrator` + `egm-synthesizer` + Revisor Limpio Carbon
- **Alcance:** Auditoría **100 % de solo lectura** sobre los **25 archivos de producción** (`api/*.php`, `js/*.js`, `index.html`, `sw.js`, `.htaccess`) tras las 4 entregas de `v2.1.00`.

> [!IMPORTANT]
> **Cero archivos de producción modificados.** Todo hallazgo confirmado queda documentado con evidencia `archivo:línea`, cubierto en la red de blindaje `tests/` y volcado en la **Tanda 8** (`8A`, `8B`, `8C`) de [BUGS_Y_MEJORAS_PENDIENTES.md](../BUGS_Y_MEJORAS_PENDIENTES.md) para planificarse por sub-bloques mediante la **Metodología en Dos Tiempos**.

---

## 1. Ficha Ejecutiva y Cumplimiento de Criterios de Cierre (§10)

| Criterio de cierre (§10) | Estado | Evidencia |
|---|---|---|
| Las 21 zonas auditadas (`S1`–`S8`, `A1`–`A5`, `D1`–`D5` + 4 cazadores) | ✅ 100 % | [sesion1_hallazgos.md](sesion1_hallazgos.md), [sesion2_hallazgos.md](sesion2_hallazgos.md), [sesion3_hallazgos.md](sesion3_hallazgos.md) |
| Cada `CRÍTICO` / `ALTO` contra-probado por un revisor limpio | ✅ 100 % | 3 rondas de contra-prueba hostil Carbon (Alto) en S1, S2 y S3 |
| Dudas de negocio presentadas al usuario (sin suposiciones) | ✅ 100 % | 9/9 resueltas (`[S1-DUDA-01..03]`, `[S2-DUDA-01..02]`, `[S3-DUDA-01..04]`) |
| Tanda 8 (`8A`, `8B`, `8C`) registrada y `npm run test:all` en verde | ✅ 100 % | [BUGS_Y_MEJORAS_PENDIENTES.md](../BUGS_Y_MEJORAS_PENDIENTES.md) + `tests/unit/tanda1..3*.test.mjs` |
| Informe final entregado sin cambios en código de producción | ✅ 100 % | Verificado con `git status --short` |

### Resumen Global de Hallazgos Únicos Confirmados

| Sesión / Sub-tanda | Alcance | 🔴 Críticos | 🟠 Altos | 🟡 Medios | ⚪ Bajos | Total | Dudas de Negocio |
|---|---|---:|---:|---:|---:|---:|---|
| **Sesión 1** (`8A`) | Servidor (`api/*.php`) y Estado (`js/state.js`, `js/auth.js`) | 5 | 14 | 13 | 6 | **38** | 3 resueltas (`[S1-DUDA-01..03]`) |
| **Sesión 2** (`8B`) | Vistas de Alumnos (`A1`–`A5`) y Paridad | 1 | 5 | 16 | 7 | **29** | 2 resueltas (`[S2-DUDA-01..02]`) |
| **Sesión 3** (`8C`) | Docentes, Coordinación, Fase V, *Órbita.*, `sw.js`, `.htaccess` | 2 | 8 | 17 | 4 | **31** | 4 resueltas (`[S3-DUDA-01..04]`) |
| **TOTAL CONSOLIDADO** | **25 archivos de producción (`0ec67b0`)** | **8** | **27** | **46** | **17** | **98** | **9 resueltas ✅ (0 abiertas)** |

---

## 2. Semáforo Consolidado por Archivo (25 Archivos de Producción)

> **Leyenda:** 🔴 Con hallazgos `CRÍTICO` (propios o compartidos) · 🟠 Sin críticos, con hallazgos `ALTO` · 🟡 Sin críticos ni altos, con hallazgos `MEDIO` · 🟢 Limpio o solo hallazgos `BAJO` / sin incidencias.
> *(Los hallazgos transversales cliente ⇄ servidor se contabilizan en su archivo raíz y se indican como `comp.` en los archivos secundarios para no duplicar el total global de `98`.)*

| Archivo | Zonas | Líneas | Semáforo | 🔴 Crít. | 🟠 Altos | 🟡 Med. | ⚪ Bajos | Focos principales |
|---|---|---:|:---:|---:|---:|---:|---:|---|
| `api/index.php` | `S1`–`S6` (+`S2`/`S3`) | 13.932 | 🔴 | 4 (+2 comp.) | 10 (+8 comp.) | 10 (+6 comp.) | 3 (+2 comp.) | `S1-CRIT-01..04`, `S1-ALTO-01..14`; comp. `S2-CRIT-01`, `S3-CRIT-01/02`, `S3-ALTO-01/03..07` |
| `api/gamification.php` | `S7` (+`S2`/`S3`) | 2.054 | 🟠 | 0 | 0 (+1 comp.) | 2 (+3 comp.) | 1 (+1 comp.) | Comp. `S2-ALTO-02` (suelo BOM vivo), `S2-MED-02/08`, `S3-MED-09` |
| `api/contracts.php` | `S7` (+`S2`/`S3`) | 526 | 🟠 | 0 | 1 (+1 comp.) | 0 (+1 comp.) | 1 (+1 comp.) | `S1-ALTO-09` (`deadline`), comp. `S3-ALTO-01` (`F2-C01..03`), `S2-BAJO-05` |
| `api/db.php` | `S7` (+`S2`/`S3`) | 605 | 🟡 | 0 | 0 | 1 (+1 comp.) | 0 (+1 comp.) | WAL/PDO sólido; `S2-MED-16` (`seedInitialState`), comp. `S1-MED-10`, `S3-BAJO-03` |
| `js/state.js` | `S8` (+`S2`/`S3`) | 6.782 | 🔴 | 1 | 3 (+3 comp.) | 3 (+4 comp.) | 1 | `S1-CRIT-05`, `S1-ALTO-07/12/13`; comp. `S3-ALTO-02/07`, `S3-MED-01/05/07` |
| `js/auth.js` | `S8` (+`S2`) | 815 | 🟠 | 0 | 0 (+1 comp.) | 0 (+2 comp.) | 1 (+1 comp.) | Comp. `S1-ALTO-12` (colas al cerrar sesión), `S1-MED-10/13`, `S2-BAJO-04` |
| `js/lexicon-data.js` | `A5` | 24 | 🟢 | 0 | 0 | 0 | 0 | Diccionarios estáticos LOPD/homóglifos verificados sin incidencias |
| `js/config.js` | `A5` | 4.571 | 🟢 | 0 | 0 | 0 (+1 comp.) | 1 | Ponderaciones LOMLOE, tarifas y plantillas 100 % en paridad; `S2-BAJO-07` |
| `js/gamification.js` | `A5` | 769 | 🟡 | 0 | 0 | 2 | 2 | `S2-MED-03` (visor contratos), `S2-MED-06` (Brent DST); `S2-BAJO-02/05` |
| `js/ui-core.js` | `A5` (+`S3`) | 6.487 | 🔴 | 1 (+1 comp.) | 0 | 5 | 2 | `S2-CRIT-01` (`&#39;` en `onclick`) + comp. `S3-CRIT-01` (`escapeAttr`); `S2-MED-04/06/09/11/14` |
| `js/ui-empresa-core.js` | `A1` | 4.541 | 🟠 | 0 | 1 | 4 (+4 comp.) | 2 | `S2-ALTO-01` (`const co` en `viewDossier`); `S2-MED-05/08/09/10` |
| `js/ui-empresa-tech.js` | `A2` | 2.109 | 🔴 | 0 (+1 comp.) | 3 | 2 (+1 comp.) | 2 | Comp. `S2-CRIT-01`; `S2-ALTO-02/03/04` (BOM congelado, B2B, vuelos sin `await`) |
| `js/ui-empresa-ops.js` | `A2` (+`S3`) | 1.274 | 🟡 | 0 | 0 | 3 | 1 | `S2-MED-11/12/13`, `S2-BAJO-07` + `[S3-DUDA-02]` |
| `js/ui-empresa-finance.js` | `A3` (+`S3`) | 2.266 | 🔴 | 0 (+1 comp.) | 0 (+1 comp.) | 5 (+1 comp.) | 3 | Comp. `S2-CRIT-01`, `S2-ALTO-05`, `S3-MED-02` (`realEur` a docentes no-COORD) |
| `js/ui-empresa-market.js` | `A3` | 755 | 🔴 | 0 (+1 comp.) | 1 | 3 | 2 | Comp. `S2-CRIT-01` (XSS B2B inter-empresa); `S2-ALTO-05` (colisión ID `"003"`) |
| `js/ui-empresa-gov-brand.js` | `A4` | 2.669 | 🔴 | 0 (+1 comp.) | 0 (+2 comp.) | 4 | 1 | Comp. `S2-CRIT-01`, `S2-ALTO-04` (`voteMotion`), `S1-ALTO-06` (`DOC_1`); `S2-MED-01` |
| `js/ui-docente-core.js` | `D1` | 1.825 | 🟠 | 0 | 1 | 3 | 2 | `S3-ALTO-08` (`approveMktActionByCoordinator`); `S3-MED-08/12/15`; `S3-BAJO-02/04` |
| `js/ui-docente-contest.js` | `D1` | 1.611 | 🟠 | 0 | 1 | 2 | 0 | `S3-ALTO-04` (`persistContestState` Fase V); `S3-MED-03/06/12` + `[S3-DUDA-01]` |
| `js/ui-docente-management.js` | `D2`–`D3` | 7.181 | 🔴 | 0 (+1 comp.) | 3 | 7 | 1 | Comp. `S2-CRIT-01`; `S3-ALTO-02/03/07`; `S3-MED-04/07/12/13/14/15/17`; `S3-BAJO-02` |
| `js/ui-docente-eval.js` | `D4` | 5.224 | 🔴 | 1 (+1 comp.) | 2 (+1 comp.) | 5 | 1 | `S3-CRIT-02` (`saveGrade`), comp. `S2-CRIT-01`; `S3-ALTO-01/05`; `S3-MED-05/08/13/14/17` |
| `js/ui-orbita.js` | `D5a` | 3.190 | 🔴 | 1 | 0 (+1 comp.) | 5 | 1 | `S3-CRIT-01` (`sourceUrl`), comp. `S2-ALTO-02`; `S3-MED-01/04/09/10/12`; `S3-BAJO-01` |
| `js/ui-print-newspaper.js` | `D5b` | 3.538 | 🟠 | 0 | 1 | 5 | 2 | `S3-ALTO-06` (`_persistPrintStudio` 350 ms); `S3-MED-11/12/14/15/17`; `S3-BAJO-01/04` |
| `index.html` | `A5` | 851 | 🟡 | 0 | 0 | 1 | 1 | `S2-MED-15` (guardia SW login); `S2-BAJO-04` (`#marsket-logo` duplicado) |
| `sw.js` | `D5a` | 101 | 🟡 | 0 | 0 | 1 | 0 | `S3-MED-16` (fallback `index.html` en no-`navigate` y falta `Orbitron`) |
| `.htaccess` | `D5a` (+`S2`) | 107 | 🟡 | 0 | 0 | 0 | 1 | `S3-BAJO-03` (directorios ocultos / `api/*.php` auxiliares) + CSP `'unsafe-inline'` |

---

## 3. Catálogo Maestro de Hallazgos Confirmados por Gravedad

### 🔴 Los 8 Hallazgos CRÍTICOS

| ID | Sesión | Área / Evidencia principal | Impacto directo en aula |
|---|---|---|---|
| `[S1-CRIT-01]` | S1 | `api/index.php:5988-6155` | Bloque docente en `POST /api/state` sin guarda `$isTeacher` revierte 5 flujos de alumnos devolviendo `200 OK` y permite reventa B2B fantasma. |
| `[S1-CRIT-02]` | S1 | `api/index.php:7263, 7384, 12993` | Colisión entre empresas por `sourceOrderKey` (`"001-0"`) corrompe contratos, ofertas y reembolsos B2B de terceros. |
| `[S1-CRIT-03]` | S1 | `api/index.php:7827-7860` | Acción legada `ADD_LEDGER_TX` permite débitos ilimitados y texto libre a cualquier alumno o docente no-COORD. |
| `[S1-CRIT-04]` | S1 | `api/index.php:4839-5523, 6149` | Escalada de privilegios de alumnos en `POST /api/state` (auto-aprobación B2B/MKT/I+D, `SEC_01` y vectores latentes en `ledger`/`deliverables`). |
| `[S1-CRIT-05]` | S1 | `js/state.js:4407-4446, 5017-5078` | Falso éxito (`✅`) sin esperar confirmación ni rollback en `submitDeliverable` y `returnDeliverableByTeacher`. |
| `[S2-CRIT-01]` | S2 | `.htaccess:97`, `js/ui-core.js:253-273`, `api/index.php:4828-5524` | XSS almacenado inter-empresa y alumno ➔ docente por decodificación de `&#39;` dentro de `onclick="ui.fn('${escapeHTML/escapeAttr(id)}')"` sin filtro de `id`. |
| `[S3-CRIT-01]` | S3 | `js/ui-orbita.js:2203`, `js/ui-core.js:267`, `api/index.php:199-212, 8735` | Bypass de `stripDangerousUrlsRecursive` con `\u200B` y recomposición de `javascript:` en `escapeAttr` sobre `sourceUrl` sin `safeHref`. |
| `[S3-CRIT-02]` | S3 | `js/ui-docente-eval.js:1762-1895`, `api/index.php:10066-10187` | `saveGrade` omite sanciones `gradePenalty < 0` (sin descuento en servidor `SAVE_GRADE`), desincroniza `rubricBreakdowns` y borra `[🔄 Subsanado]` de entregables no evaluados. |

### 🟠 Los 27 Hallazgos ALTOS

| ID | Sesión | Evidencia principal | Resumen técnico |
|---|---|---|---|
| `[S1-ALTO-01]` | S1 | `api/index.php:6094-6467, 8165-11184` | Escalada horizontal entre docentes de materia sobre vuelos, AESA, IA, MKT y pedidos físicos. |
| `[S1-ALTO-02]` | S1 | `api/index.php:2695, 8051-11275` | Validación Zero-Text incompleta en servidor (buzón, motivos, herramientas IA, comercios). |
| `[S1-ALTO-03]` | S1 | `api/index.php:242-285, 13275-13667` | `/api/news/wire` sin auth y bypass SSRF por IPv6 literal + fallback `@file_get_contents`. |
| `[S1-ALTO-04]` | S1 | `api/index.php:2166, 2384-2449` | `POST /api/orbita/save` sobrescribe `company_state` sin reconciliar previamente. |
| `[S1-ALTO-05]` | S1 | `api/index.php:11093-11160` | `REQUEST_LAUNCH_LICENSE` (`DOC_14`) permite re-solicitar tras `APROBADA` con doble cobro de `50 €v`. |
| `[S1-ALTO-06]` | S1 | `api/index.php:11289-11301`, `gov-brand.js:775` | `REQUEST_NAME_CHANGE` (`DOC_1`, `50 €v`) no descuenta el saldo comprometido en pedidos B2C. |
| `[S1-ALTO-07]` | S1 | `api/index.php:5272, 8923-9195`, `state.js:2747` | Pérdida de `wasTeacherReturned` al devolver CEO al departamento y falta de guardas de estado/reloj en entregables. |
| `[S1-ALTO-08]` | S1 | `api/index.php:7326-7361`, `gamification.php:519` | Redondeo unitario `round(price / qty, 2)` en Aduana B2B deforma el coste del `BOM` hasta `0,00 €v`. |
| `[S1-ALTO-09]` | S1 | `api/contracts.php:11-21` | Autoliquidación de contratos ignora `deliverableSchedule[dk].deadline` y `config.deadlines`. |
| `[S1-ALTO-10]` | S1 | `api/index.php:4473-4531, 6732-6770` | Restauración de backups desalinea `bitacora_ia_urls` y `restore_server_backup` pisa PINs y `authVault`. |
| `[S1-ALTO-11]` | S1 | `api/index.php:12389-13175`, `state.js:2517` | Residuos en `admin/reset` (`vip_access_log` aborta `moderation_alerts`) y `admin/reset-test-company`. |
| `[S1-ALTO-12]` | S1 | `js/auth.js:101-788`, `js/state.js:1149-5414` | Contaminación de colas entre sesiones en navegador compartido, sesión zombi ante `401` y Storage sin `try/catch`. |
| `[S1-ALTO-13]` | S1 | `js/state.js:2223-3653` | `state.mergeData` borra borradores `DRAFT` a `LEN`, resucita `b2bMarket` y mezcla campos en vuelos verificados. |
| `[S1-ALTO-14]` | S1 | `api/index.php:2045-13930` | `TypeError` (`HTTP 500`) en PHP 8+ ante JSON escalar/no-array y fuga de `$e->getMessage()` al cliente. |
| `[S2-ALTO-01]` | S2 | `js/ui-empresa-core.js:334, 357-361` | Crash (`Assignment to constant variable`) en `viewDossier` docente en el primer clic (`sandbox_master`) y al cambiar de clase. |
| `[S2-ALTO-02]` | S2 | `api/gamification.php:954, 1557`, `api/index.php:3679`, `ui-docente-eval.js:3243`, `ui-orbita.js:2504` | Descongelación retroactiva del suelo BOM en vuelos verificados fuera del Banco I+D. |
| `[S2-ALTO-03]` | S2 | `js/ui-empresa-tech.js:1159-1484`, `api/index.php:5153, 5514` | Bloqueo de excedentes B2B tras `RECHAZADO_FINANZAS`, unidades atrapadas y pérdida de partición en `B2B_BUY_REQUEST`. |
| `[S2-ALTO-04]` | S2 | `js/ui-empresa-tech.js:1639-1890`, `gov-brand.js:1139` | Falsos éxitos (`✅`/`🗑️`) sin `await`/rollback en vuelos y voto fantasma ante `409` en `voteMotion`. |
| `[S2-ALTO-05]` | S2 | `js/ui-empresa-market.js:714-753`, `api/index.php:5083, 8021` | Colisión de `id` secuencial (`"003"`) entre `confirmBuyB2B` y `CREATE_B2C_ORDER` corrompiendo la orden B2C. |
| `[S3-ALTO-01]` | S3 | `js/ui-docente-eval.js:471-498, 2365, 3351`, `api/index.php:9861, 10217` | `SETTLE_CONTRACT` y `VERIFY_FLIGHT` en evidencias abiertos a cualquier docente; `Acta General` bloqueada a los 6 docentes (`[S1-DUDA-03]`). |
| `[S3-ALTO-02]` | S3 | `js/ui-docente-management.js:2790-2888`, `js/state.js:3299-3435` | Falsos éxitos (`✅`) y PINs inoperativos en `resolveAuxRoleRequest` y `promptRegenerateAllStartupsPins`. |
| `[S3-ALTO-03]` | S3 | `js/ui-docente-management.js:4354-4509`, `api/index.php:5965, 12098` | `createStartup` crea empresa «esqueleto» (`0 €v`) con falso `✅`; `deleteStartup` bloquea en `'EN_ADUANA'` ofertas B2B de terceros. |
| `[S3-ALTO-04]` | S3 | `js/ui-docente-contest.js:56-79, 254-577`, `api/index.php:3336-3348` | 7 falsos éxitos sin `await`/lock/rollback en `persistContestState` (Fase V) y sobreescritura total en `/api/contest/save`. |
| `[S3-ALTO-05]` | S3 | `js/ui-docente-eval.js:2015-2104`, `api/index.php:566-618, 9161` | Falso éxito sin `await` en `confirmTeacherReturnPressRelease` y reversión silenciosa de `returnByTeacher` en servidor. |
| `[S3-ALTO-06]` | S3 | `js/ui-print-newspaper.js:26-99, 541-2652, 3409` | 10 falsos éxitos previos a red y pérdida silenciosa de cambios entre ediciones en el debounce de 350 ms de `_persistPrintStudio`. |
| `[S3-ALTO-07]` | S3 | `js/ui-docente-management.js:3882-4352`, `api/index.php:4720, 5612` | Borrado silencioso de `CUST-${pid}` al aprobar I+D (sin `recreatedAt`), 4 falsos `✅` en Catálogo/I+D y carrera `onchange`/`onclick`. |
| `[S3-ALTO-08]` | S3 | `js/ui-docente-core.js:981-1001` | `approveMktActionByCoordinator` aplica mutación local tras fallo de `GRADE_MKT_ACTION` y muestra falso éxito verde. |

### 🟡 Resumen Agrupado de los 46 Medios y ⚪ 17 Bajos
El detalle línea a línea de cada hallazgo `MEDIO` y `BAJO` figura en [sesion1_hallazgos.md](sesion1_hallazgos.md) (`13M + 6B`), [sesion2_hallazgos.md](sesion2_hallazgos.md) (`16M + 7B`) y [sesion3_hallazgos.md](sesion3_hallazgos.md) (`17M + 4B`). Por familia raíz se agrupan en:
1. **Paridad cliente ⇄ servidor (IGE, Contratos, Taller `DOC_10`, *Órbita.*):** `[S1-MED-02/03/06/11]`, `[S2-MED-01/02/03/05/08/10/16]`, `[S3-MED-01/06/07/09/10]`, `[S1-BAJO-01/02/05]`, `[S2-BAJO-02]`.
2. **Zona horaria `Europe/Madrid` y plazos (`:59.999` / DST / UTC):** `[S1-MED-04]`, `[S2-MED-06]`, `[S3-MED-12]`, `[S1-BAJO-03]`.
3. **Locks anti-doble clic, colas atómicas y rollbacks UI:** `[S1-MED-12/13]`, `[S2-MED-07/09/15]`, `[S3-MED-03/04/05/11/14/16/17]`, `[S2-BAJO-03/05]`.
4. **Defensa en profundidad (URLs, CSV Formula Injection, `realCosts`, SW y `.htaccess`):** `[S1-MED-01/05/08/09/10]`, `[S2-MED-13]`, `[S3-MED-02/13/15]`, `[S2-BAJO-01]`, `[S3-BAJO-01/03]`.
5. **Contadores docentes, estados intermedios y exportación PDF:** `[S1-MED-07]`, `[S2-MED-04/11/12/14]`, `[S3-MED-08]`, `[S3-BAJO-02]`.
6. **Limpieza de residuos y código muerto:** `[S1-BAJO-04/06]`, `[S2-BAJO-04/06/07]`, `[S3-BAJO-04]`.

---

## 4. Falsos Positivos Descartados y Rebajas de Contra-Prueba Limpia (Carbon)

| Candidato | Veredicto final | Motivo verificado en código |
|---|---|---|
| `CAND-S3-09(b)` (`savePrintSlot` cambiando `pageMode = 'news'` en Estudio A3) | **Descartado (Falso Positivo)** | `modalEditPrintSlot` (`js/ui-print-newspaper.js:971`) avisa expresamente del cambio, existe `togglePrintPageMode` (`1942`) en 1 clic, `addPrintEditionSheet` (`529`) respeta penúltima/contraportada y `normalizePrintEditionPages` (`508-518`) limpia enlaces huérfanos. |
| `CAND-S3-01(b)` (`<img src="data:image/svg+xml">` en `getNewsImageSrc`) | **Rebajado a `BAJO`** (`[S3-BAJO-01]`) | Los navegadores modernos bloquean la ejecución de `<script>` y eventos inline dentro de `<img src="data:image/svg+xml">`; no es XSS explotable. |
| `DEFAULT_LEAGUE_WEIGHTS` (`js/config.js:26`) | **Descartado como código muerto** | Usado activamente por la suite de blindaje (`tests/unit/tanda1-blindaje.test.mjs:418`). |
| `CAND-S3-04` (`doc15Phase` en `state.normalizeNewsItem`) | **Rebajado a `MEDIO`** (`[S3-MED-01]`) | `api/gamification.php:1598, 1687` contabiliza noticias por `news[*].coId` (sí preservado), sin alterar IGE ni medallas; el impacto real es el contador docente `pendingPressReleases`. |
| `CAND-S3-11(b,c,d)` (`setFeatureFlag`, `submitEditOfficialNews`, `fetchFromCloud` al perder foco) | **Rebajados a `MEDIO`** (`[S3-MED-04/05]`) | `saveFeatureFlags` y `_persistOrbitaDigital` sí esperan red y notifican `⚠️`/`❌`; `fetchFromCloud` (`state.js:5446`) respeta el foco activo y existe alternativa en `✏️ Rúbrica`. |
| `CAND-06`, `CAND-08`, `CAND-09`, `CAND-10` (Sesión 2) | **Rebajados a `MEDIO`** | Tienen alternativa operativa, la liquidación oficial es autoritativa en PHP o `stripDangerousUrlsRecursive` ya mitiga el vector en servidor. |

---

## 5. Registro Consolidado de Dudas de Negocio (`9` totales)

### ✅ Todas las Decisiones Resueltas por el Usuario (9/9)
- **`[S1-DUDA-01]`:** `REVOKE_CONTRACT_PENALTY` no condona deuda manteniendo `NO_CUMPLIDO`; pasa el contrato a `CUMPLIDO` eliminando su penalización en IGE/Carta.
- **`[S1-DUDA-02]`:** El `AUXILIAR` vinculado oficialmente a `CEO` **sí** puede firmar contratos y tramitar tasas `50 €v` (`DOC_1`/`DOC_14`); voto de calidad, resoluciones/mociones ejecutivas y `REQUEST_AUX_ROLE` son exclusivos del CEO titular.
- **`[S1-DUDA-03]`:** Solo `COORD_*` liquida manualmente contratos (`SETTLE_CONTRACT`); `realCosts` es exclusivo de Coordinación; los 6 docentes de materia mantienen **solo lectura** de notas de otras asignaturas en el Acta General.
- **`[S2-DUDA-01]`:** `F4-C05` queda como **media aritmética simple `> 8,5`** filtrando únicamente acciones `APROBADO_DOCENTE` (retirando «ponderada» del texto en `config.js` y `api/index.php`).
- **`[S2-DUDA-02]`:** En el reverso `VITRINA` de la Carta, cuando `cards` esté activo y `medals` en `'off'`, mostrar aviso claro con **«Próximamente»**.
- **`[S3-DUDA-01]`:** En Fase V (`ui-docente-contest.js`), mantener el **coste 100 % libre** para Coordinación en el Marcador en Directo de la Gala (sin suelo automático BOM).
- **`[S3-DUDA-02]`:** `INVALIDATE_AI_PROMPT` (`api/index.php:10476`, `ui-docente-eval.js:3389`, `ui-empresa-ops.js:1094`) restringido exclusivamente a **`LYE` y Coordinación (`COORD_*`)**.
- **`[S3-DUDA-03]`:** En el Visor de Rúbrica Estructurada (`ui-docente-eval.js`), permitir dejar subcriterios/criterio **sin evaluar**, hacer que borrar un `0` (o nota) vuelva a **«sin evaluar»**, y pedir **confirmación** al guardar si quedan subcriterios vacíos.
- **`[S3-DUDA-04]`:** **Lengua (`LEN`) sí puede ver y editar sus propios borradores (`DRAFT`) en *Órbita.*** (`ui-orbita.js:2860-2863` + `state.js:3093`) hasta su publicación por Coordinación.

---

## 6. Red de Blindaje (`tests/`) y Propuesta de Micro-Bloques para Tanda 8

La suite automática (`npm run test:all` + `node tools/audit-integrity.mjs`) queda integrada por **13 archivos de test** en `tests/`, incluyendo los 4 bloques creados para la auditoría (`tanda1-blindaje.test.mjs`, `tanda2-servidor-seguridad.test.mjs`, `tanda3-alumnos-paridad.test.mjs`, `tanda3-docentes-orbita.test.mjs`), dejando cubiertos en `test.todo(...)` los bugs abiertos para ir activándolos al corregir cada micro-bloque en Tanda 8.

### Hoja de Ruta Optimizada en 6 Micro-Bloques (Ahorro de Tokens + Metodología en Dos Tiempos)
1. **Bloque 8.1 — Blindaje XSS, URLs y núcleo `POST /api/state` (Carbon · Alto):** `S2-CRIT-01` (delegación `data-*`/regex `id`), `S3-CRIT-01` (`safeHref` + Unicode invisibles en PHP), `S1-CRIT-01/03/04`, `S1-ALTO-02/03/14`.
2. **Bloque 8.2 — Motor Económico B2B/B2C, Licencias, Suelos BOM y Contratos (Carbon · Alto):** `S1-CRIT-02`, `S1-ALTO-05/06/08/09`, `S2-ALTO-02/03/05`, `S3-ALTO-01/03`, `S2-MED-01/02/03/08`.
3. **Bloque 8.3 — Evaluación Docente, Subsanaciones, Rúbrica sin evaluar y Permisos Claustro (Neon · Alto):** `S1-CRIT-05`, `S3-CRIT-02`, `S1-ALTO-01/07`, `S3-ALTO-05/08`, `S3-MED-02/05/08` + `[S3-DUDA-02/03]`.
4. **Bloque 8.4 — Sesiones, Colas, Backups, Resets, Credenciales y Catálogo/I+D (Neon · Alto):** `S1-ALTO-10/11/12/13`, `S2-ALTO-01/04`, `S3-ALTO-02/07`, `S2-MED-07/09/15/16`, `S3-MED-04/07/14`.
5. **Bloque 8.5 — *Órbita.* (`LEN` borradores), Estudio A3, Fase V y `Europe/Madrid` (Neon · Medio):** `S1-ALTO-04`, `S3-ALTO-04/06`, `S2-MED-04/05/06/10/11/12/14`, `S3-MED-01/03/06/09/10/11/12` + `[S3-DUDA-04]`.
6. **Bloque 8.6 — Pulido UI, CSV, `sw.js`, `.htaccess`, «Próximamente» en Carta y Bajos (Neon · Medio o Hydrogen · Medio):** `S2-MED-13`, `S3-MED-13/15/16/17`, `[S2-DUDA-02]` y limpieza de Bajos (`8A`–`8C`).
