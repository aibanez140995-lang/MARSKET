# Auditoría Integral de Bugs (post `v2.1.00`) — Sesión 1: Servidor y Estado

- **Fecha:** 2026-12-13
- **Commit base:** `0ec67b0` (`v2.1.00`)
- **Coordinador y contra-prueba:** Carbon (Alto) — `@orchestrator`
- **Zonas cubiertas:** `S1`–`S8` + `@legal-privacy-auditor` + `@user-tester` (**10/10 completadas**)
- **Alcance:** Auditoría de solo lectura sobre código de producción (`api/index.php`, `api/gamification.php`, `api/contracts.php`, `api/db.php`, `js/state.js`, `js/auth.js`).

> [!IMPORTANT]
> Ningún archivo de código de producción ha sido modificado durante esta sesión. Los hallazgos confirmados y contra-probados quedan volcados en la **Sub-tanda 8A** de [BUGS_Y_MEJORAS_PENDIENTES.md](../BUGS_Y_MEJORAS_PENDIENTES.md) y cubiertos en [tanda2-servidor-seguridad.test.mjs](../../tests/unit/tanda2-servidor-seguridad.test.mjs).

---

## Semáforo por Archivo / Zona

| Archivo | Zonas | Líneas | Semáforo | Resumen de hallazgos confirmados |
|---|---|---:|:---:|---|
| `api/index.php` | `S1`–`S6` | 13.932 | 🔴 | 4 críticos, 10 altos, 10 medios, 3 bajos |
| `api/gamification.php` | `S7` | 2.054 | 🟡 | 0 críticos, 0 altos, 2 medios, 1 bajo |
| `api/contracts.php` | `S7` | 526 | 🟠 | 0 críticos, 1 alto, 0 medios, 1 bajo |
| `api/db.php` | `S7` | 605 | 🟢 | Esquema WAL/transacciones sólido; 1 medio compartido por secretos estáticos |
| `js/state.js` | `S8` | 6.782 | 🔴 | 1 crítico, 3 altos, 3 medios, 1 bajo |
| `js/auth.js` | `S8` | 815 | 🟠 | 0 críticos, 1 alto compartido con `state.js`, 2 medios compartidos, 1 bajo |

---

## 🔴 Hallazgos CRÍTICOS (5)

### [S1-CRIT-01] Bloque docente en `POST /api/state` sobrescribe cambios de alumnos (`HTTP 200` con pérdida silenciosa y reventa B2B fantasma)
- **Gravedad:** CRÍTICO
- **Tipo:** Bug
- **Evidencia:** `api/index.php:5988-6155` (frente a `api/index.php:4736-5527`), `js/ui-empresa-market.js:736-754`, `js/ui-empresa-tech.js:1179-1196, 1340-1404`, `js/ui-empresa-gov-brand.js:898-911, 1120-1136`, `js/ui-empresa-core.js:3179`
- **Reproducción:** Alumno → envía `POST /api/state` al solicitar compra B2B (`B2B_BUY_REQUEST`), dividir/poner en venta un lote B2B (`confirmSellB2B` / `confirmSplitOrderItem`), crear una moción (`votingMotions`), registrar un acta (`meetingMinutes`), pedir I+D (`specialItemRequests`, `DOC_13`) o enviar nota de prensa CEO (`pressReleases`, `DOC_15`) → la rama alumno (`4736-5527`) valida el cambio, pero la ejecución cae al bloque `5988` (sin guarda `if ($isTeacher)`), donde `if (!$isCoord)` (`6018-6155`) restaura `$sCo` devolviendo `200 OK`. Además, en `confirmSellB2B` sí se guarda la oferta en `b2bMarket` (`5518`) pero se revierte `co.orders` (`b2bStatus` y `splitItem`), permitiendo cobrar la venta en Aduana (`7294`) conservando intacto el stock en Taller/BOM.
- **Impacto en aula:** Pérdida silenciosa tras cartel verde `✅` en 5 flujos de alumnos y generación de `€v` sin descontar piezas en B2B.
- **Corrección sugerida (sin código):** Acotar las restricciones docentes de `5988-6499` exclusivamente a `if ($isTeacher)` (dejando común solo la limpieza de tombstones `6500-6585`), endurecer simultáneamente `[S1-CRIT-04]` y migrar a acciones atómicas dedicadas las operaciones B2B/mociones/I+D/actas.

### [S1-CRIT-02] Colisión entre empresas por `sourceOrderKey` (`"001-0"`) en Aduana B2B y reset `TEST`
- **Gravedad:** CRÍTICO
- **Tipo:** Bug
- **Evidencia:** `api/index.php:7263, 7384, 7475, 7502, 12993, 13034`
- **Reproducción:** Dos startups distintas publican su primer ítem de taller (`sourceOrderKey = "001-0"`) → Coordinación aprueba o rechaza el contrato de la Startup A en `RESOLVE_B2B_CUSTOMS` (o ejecuta `admin/reset-test-company`) → las comparaciones `|| ($cSourceKey !== '' && ... === $cSourceKey)` no verifican `sellerCoId === $sellerCoId`, marcando `VENDIDO`/`CANCELADO` la oferta de la Startup B o cancelando y reembolsando su contrato legítimo como `RECHAZADO_DUPLICADO`.
- **Impacto en aula:** Corrupción cruzada de inventario, ofertas y reembolsos B2B entre startups distintas.
- **Corrección sugerida (sin código):** Emparejar ofertas y contratos competidores por `offerId` y exigir siempre coincidencia de `sellerCoId` cuando se use `sourceOrderKey` como respaldo.

### [S1-CRIT-03] Acción legada `ADD_LEDGER_TX` permite vaciar el saldo e inyectar texto libre a cualquier alumno
- **Gravedad:** CRÍTICO
- **Tipo:** Seguridad
- **Evidencia:** `api/index.php:7827-7860` (puerta `api/index.php:7595-7604`)
- **Reproducción:** Cualquier rol alumno de la startup (o docente no-COORD) → `POST /api/company/{id}/action` con `{"action":"ADD_LEDGER_TX","payload":{"delta":-9999,"concept":"texto libre"}}` → con saldo `> 0`, solo bloquea `$delta > 0` (`7830`) y `$curBal <= 0` previo (`7838`), hundiendo el saldo en negativo sin comprobar rol, `is_finite` ni saldo comprometido, y guardando texto libre en `ledger`.
- **Impacto en aula:** Sabotaje económico instantáneo de la empresa desde consola y bypass Zero-Text (`0` usos legítimos actuales en `js/`).
- **Corrección sugerida (sin código):** Eliminar `ADD_LEDGER_TX` para alumnos/docentes o restringirlo exclusivamente a `$isCoord` con validación numérica finita y motivo tipificado.

### [S1-CRIT-04] Escalada de privilegios de alumnos en `POST /api/state` (auto-aprobación B2B/MKT/I+D, `SEC_01` y vectores latentes tras `[S1-CRIT-01]`)
- **Gravedad:** CRÍTICO
- **Tipo:** Seguridad
- **Evidencia:** `api/index.php:4839-4845, 4865-4873, 4955-4992, 5103-5148, 5195-5239, 5258-5286, 5502-5523, 6149` y `api/gamification.php:1357-1362`
- **Reproducción:** Cualquier alumno → `POST /api/state` con: (a) oferta propia en `b2bMarket` pasando de `PENDIENTE_FINANZAS`/`RECHAZADO_FINANZAS` a `status: "EN_VENTA"` y nuevo `price`/`qty` (`5515`); (b) acción MKT nueva con `status: "VALIDADO_CEO"` (`4985` solo frena `APROBADO_DOCENTE`) o campaña sin validar saldo libre; (c) `pendingCustom` en `PENDIENTE_DOCENTE` saltándose al CEO (`4839`); (d) `loginStats.roles` falsificado para desbloquear `SEC_01` (`4865`); (e) borrado de `b2bStatus` en orden propia cuya oferta ya está `EN_ADUANA` (`5103, 5121` + `js/ui-empresa-finance.js:1443`); (f) cargo negativo `dept: "DOCENTE_AEE"` (`6149`). Además, al corregir `[S1-CRIT-01]`, quedarían expuestos en la rama alumno débitos arbitrarios en `ledger` (`5195-5213`), `launchLicense` con débito ficticio `-0.01 €v` `"AESA"` (`5226-5239`), entregables con `status: "GRADED"`/`"APPROVED"` (`5258-5286`) y edición de `realCosts` (`4865`).
- **Impacto en aula:** Permite a un alumno saltarse Finanzas, CEO y tasas oficiales desde la consola del navegador.
- **Corrección sugerida (sin código):** Convertir `ledger`, `balance`, `launchLicense`, `loginStats`, `realCosts`, `b2bMarket` y `marketingCampaigns` en solo lectura dentro de `POST /api/state` para alumnos (canalizados solo por acciones atómicas) y validar lista cerrada de estados en `deliverables`, `orders` y `pendingCustom`.

### [S1-CRIT-05] Falso éxito (`✅`) sin confirmación del servidor ni rollback en `submitDeliverable` y `returnDeliverableByTeacher`
- **Gravedad:** CRÍTICO
- **Tipo:** Bug
- **Evidencia:** `js/state.js:4407-4446`, `js/state.js:5017-5078`
- **Reproducción:** Alumno/CEO entrega un documento (`submitDeliverable`) o docente lo devuelve (`returnDeliverableByTeacher`) cuando el servidor responde `400`/`403`/`500` o falla la red → el código muta `co.deliverables[docType]`, guarda en local, re-renderiza y lanza `ui.notify("✅ ...")` **antes** de `await this.executeAction(...)`, ignorando `res.ok` sin revertir el estado local.
- **Impacto en aula:** Equipos y profesores creen entregado o devuelto un trabajo curricular que nunca se guardó en CDMON.
- **Corrección sugerida (sin código):** Esperar el resultado `ok` de `executeAction` antes de mutar/notificar éxito y restaurar el snapshot previo si el servidor rechaza la operación.

---

## 🟠 Hallazgos ALTOS (14)

### [S1-ALTO-01] Escalada horizontal entre docentes de distintas asignaturas sobre vuelos, AESA, IA, MKT y pedidos físicos
- **Gravedad:** ALTO
- **Tipo:** Seguridad
- **Evidencia:** `api/index.php:6094-6155, 6351-6467, 8165, 8264, 8642, 8728, 8743, 8820, 8862, 8991, 10217, 10476, 11184`
- **Reproducción:** Docente no-COORD (p. ej. `ING` o `LEN`) → invoca `VERIFY_FLIGHT` (`10217`), `RESOLVE_LAUNCH_LICENSE` (`11184`), `INVALIDATE_AI_PROMPT` (`10476`), `EXECUTE_PHYSICAL_ORDER` con `skipLedger: true` (`8165, 8264`), `UPDATE_MARKETING` con `teacherScore` (`8642, 8743`), `SUBMIT_DELIVERABLE`/`CEO_REVIEW_DELIVERABLE` (`8862, 8991`) o `POST /api/state` mutando `flightTests`/`aiPrompts`/`marketingCampaigns`/`sanctions` (`6094-6467`) → el servidor lo acepta en lugar de devolver `403`.
- **Impacto en aula:** Rompe el aislamiento curricular por departamentos LOMLOE si se usa o compromete un PIN docente de materia.
- **Corrección sugerida (sin código):** Alinear el servidor con la matriz de permisos de la UI (`VERIFY_FLIGHT` solo `FYQ`/`MAT`/`COORD`, AESA solo `FYQ`/`COORD`, IA solo `LYE`/`COORD`, MKT solo `LEN`/`LYE`/`COORD`, recepción física sin `skipLedger` fuera de `COORD`, y bloqueo en `POST /api/state`).

### [S1-ALTO-02] Validación Zero-Text incompleta en servidor en buzón, motivos de trámite, IA y comercios
- **Gravedad:** ALTO
- **Tipo:** Seguridad
- **Evidencia:** `api/index.php:2695-2704, 8051, 8228, 8416, 9453, 9697-9710, 10402, 10987, 11275`
- **Reproducción:** Alumno con token válido → envía por API texto libre arbitrario en `SUBMIT_SUGGESTION` (`text <= 240`, visible a sus compañeros), `RETURN_BRAND_PROPOSAL` (`feedback`), `SUBMIT_HR_REPORT` (`reason`), `REQUEST_NAME_CHANGE` (`reason`), `REGISTER_AI_PROMPT` (`tool`), `EXECUTE_PHYSICAL_ORDER` (`valShop`), `APPROVE_B2C_ORDER`/`REJECT_B2C_ORDER` (`partialReason`/`reason`) o `GENERIC_PATCH` (`executiveResolutions`) → el servidor lo almacena sin validar contra los catálogos cerrados de `config.js`.
- **Impacto en aula:** Elusión por consola de la política Zero-Text RGPD de protección de menores (14–16 años).
- **Corrección sugerida (sin código):** Validar en PHP todos los campos de alumnos contra listas cerradas oficiales de motivos, herramientas IA y comercios autorizados.

### [S1-ALTO-03] Endpoints `/api/news/image` y `/api/news/wire` sin autenticación y bypass SSRF por IPv6 literal
- **Gravedad:** ALTO
- **Tipo:** Seguridad
- **Evidencia:** `api/index.php:242-256, 266-285, 13275-13347, 13403-13448, 13602-13667`
- **Reproducción:** Cliente anónimo → pide `GET /api/news/image?url=http://[::1]:80/` (o `[::ffff:127.0.0.1]`) → `parse_url` conserva corchetes en `host`, `gethostbyname` no resuelve IPv6 y `$isAllowedNewsHttpUrl` (igual que `isAllowedRemoteMediaUrl` en `248`) devuelve `true`, además de caer a `@file_get_contents` (`13343`) tras `break` en cURL y escribir caché en disco. En `GET /api/news/wire?q=aleatorio` sin `force=1`, omite `verifySession($pdo)` permitiendo llenar `news_cache` y agotar APIs externas.
- **Impacto en aula:** Riesgo SSRF contra red local del hosting CDMON y llenado de disco/cuota de noticias de *Órbita.*.
- **Corrección sugerida (sin código):** Exigir sesión válida en `news/wire` (restringiendo `q` libre a docentes), normalizar corchetes IPv6, validar registros `A`/`AAAA` con `dns_get_record` + `CURLOPT_RESOLVE` sin fallback a `file_get_contents`, y limitar/firmar URLs del proxy de imágenes.

### [S1-ALTO-04] `POST /api/orbita/save` sobrescribe `company_state` sin reconciliación previa
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `api/index.php:2166, 2384-2449`
- **Reproducción:** Coordinación → publica en *Órbita.* una noticia vinculada a startup (`coId` con `DOC_15`, acción MKT o medalla `PUBLISH_ORBITA`) cuando `company_state` contiene mutaciones más recientes que `state.data` → `orbita/save` muta `$currentState['companies'][$nCid]` leído solo de `state` y ejecuta `INSERT OR REPLACE INTO company_state` (`2438`) sin llamar antes a `reconcileCompanyFromStateToCompanyState()`.
- **Impacto en aula:** Puede revertir pedidos, entregas o votos recientes de la startup protagonista al publicar una noticia.
- **Corrección sugerida (sin código):** Cargar `company_state` y ejecutar `reconcileCompanyFromStateToCompanyState()` antes de mutar startups y evaluar medallas en `orbita/save`.

### [S1-ALTO-05] `REQUEST_LAUNCH_LICENSE` (`DOC_14`) permite re-solicitar tras `APROBADA` con doble cobro de `50 €v`
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `api/index.php:11093-11160`
- **Reproducción:** CEO con `launchLicense.status === 'APROBADA'` (pestaña desactualizada o consola) → llama `REQUEST_LAUNCH_LICENSE` → la guarda `11093` solo rechaza `PENDIENTE_DOCENTE`, cobra otros `50 €v` (`11122-11154`) y pisa la licencia aprobada y su `licenseNumber` devolviéndola a `PENDIENTE_DOCENTE`.
- **Impacto en aula:** Pérdida indebida de `50 €v` y anulación accidental de la licencia de vuelo ya concedida por FyQ/Coordinación.
- **Corrección sugerida (sin código):** Devolver `409` en `REQUEST_LAUNCH_LICENSE` también cuando `launchLicense.status` sea `APROBADA` (o `APROBADO`).

### [S1-ALTO-06] `REQUEST_NAME_CHANGE` (`DOC_1`, `50 €v`) no descuenta el saldo comprometido en pedidos B2C
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `api/index.php:11289-11301`, `js/ui-empresa-gov-brand.js:775`
- **Reproducción:** Empresa con `60 €v` en caja y un pedido B2C `APROBADO_FINANZAS` de `50 €v` (`10 €v` de saldo libre) → CEO solicita cambio de nombre (`DOC_1`) → solo se comprueba `$curBalStat < 50.0` sin restar `computeCommittedB2CServer($co)`, dejando `10 €v` en caja y bloqueando a Operaciones con `INSUFFICIENT_FUNDS` al recepcionar el pedido ya aprobado.
- **Impacto en aula:** Descuadre de liquidez libre y bloqueo en Taller de órdenes B2C previamente autorizadas por Finanzas.
- **Corrección sugerida (sin código):** Exigir `$freeBal >= 50.0` usando `computeCommittedB2CServer($co)` en `REQUEST_NAME_CHANGE` y en el cliente.

### [S1-ALTO-07] Pérdida de etiqueta `[🔄 Subsanado]` al devolver CEO al departamento y falta de guardas de estado en entregables
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `api/index.php:5272, 8923-8986, 9095-9118, 9162-9195`, `js/state.js:2747-2749, 2884-2886`
- **Reproducción:** (1) Docente pulsa `↩ Subsanar` (`returnByTeacher = true`) → CEO pulsa `RETURN` en `CEO_REVIEW_DELIVERABLE` para que el departamento corrija el Doc y la línea `9116` ejecuta `unset($currentDoc['wasTeacherReturned'])`, perdiendo el estado `[🔄 Subsanado (Revisar)]` cuando se reenvíe al docente; (2) `SUBMIT_DELIVERABLE` no bloquea documentos ya `DELIVERED_TO_TEACHER` o calificados, degradándolos a `SUBMITTED_TO_CEO`; (3) cliente con reloj adelantado pisa `returnByTeacher = true` en `mergeData` (`js/state.js:2747`) y `POST /api/state` (`api/index.php:5272`).
- **Impacto en aula:** Rompe el circuito cerrado de subsanación docente (`Regla #19`) y permite degradar entregas ya elevadas al claustro.
- **Corrección sugerida (sin código):** Conservar `wasTeacherReturned = true` y `returnByTeacherRole` cuando el CEO devuelva al departamento un doc devuelto por docente, validar `returnDriveUrl`, bloquear `SUBMIT_DELIVERABLE` sobre entregas ya elevadas/calificadas y blindar `returnByTeacher === true` frente a LWW.

### [S1-ALTO-08] Redondeo unitario `round(price / qty, 2)` en Aduana B2B deforma el coste del `BOM` hasta `0,00 €v`
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `api/index.php:7326, 7337, 7361`, `api/gamification.php:519`, `js/state.js:959`, `js/ui-empresa-tech.js:1299`
- **Reproducción:** Startup vende B2B un lote de `25` uds por `0.10 €v` (o `3` uds por `10.00 €v`) → `RESOLVE_B2B_CUSTOMS` cobra el total exacto en `ledger`, pero graba en la orden del comprador `price = round(price / qty, 2)` (`0.00 €v/ud` o `3.33 €v/ud`) → `calculateBomCostServer` calcula `0.00 €v` (o `9.99 €v`) en el suelo del cohete.
- **Impacto en aula:** Distorsión del suelo de coste BOM y de la eficiencia `E = Altura / Coste` en el Banco de Pruebas y Liga.
- **Corrección sugerida (sin código):** Exigir precio mínimo B2B `>= 0.01 * qty` y guardar `lineTotal` exacto (o precio unitario a 4 decimales con redondeo final) para `calculateBomCost`.

### [S1-ALTO-09] Autoliquidación de contratos (`api/contracts.php`) ignora `deliverableSchedule[dk].deadline` y `config.deadlines`
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `api/contracts.php:11-21` (frente a `api/index.php:2991, 3058` y `api/db.php:363-383`)
- **Reproducción:** Coordinación o docente modifica la fecha límite de `brandIdentity_dec` (`F1-C03`), `budgetPostProto` (`F2-C04`) o `businessModelCanvas` (`F4-C04`), guardándose en `deliverableSchedule[dk].deadline` y `config.deadlines[dk]` → `getContractDeliverableDeadlineMsServer` solo busca `dueDate` o `date`, cayendo siempre en `$defaults` fijos (donde además `budgetPostProto` tiene `2027-01-09` en vez de `2027-02-15`).
- **Impacto en aula:** Los contratos automáticos ligados a puntualidad se evalúan con fechas fijas antiguas aunque el claustro cambie el cronograma.
- **Corrección sugerida (sin código):** Priorizar `$sched['deadline']` y `$config['deadlines'][$delivKey]` (y `phaseDeadlines.III.closeDate` para `phase3Close`) en `getContractDeliverableDeadlineMsServer` (y revisar paridad en `js/gamification.js` en Sesión 2).

### [S1-ALTO-10] Restauración de backups desalinea `bitacora_ia_urls` y `restore_server_backup` pisa PINs y `authVault`
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `api/index.php:4473-4531, 6732-6770`
- **Reproducción:** Coordinación → ejecuta `restore_server_backup` o `restore_backup` → SQLite conserva en `bitacora_ia_urls` URLs registradas después del backup, devolviendo `409 DUPLICATE_DRIVE_URL` cuando el alumno intenta volver a subirlas; además `restore_server_backup` (`4473-4531`) no preserva `config.teachers[*].pin` ni `authVault` actuales (a diferencia de `restore_backup` en `4604-4614`).
- **Impacto en aula:** Bloqueo de entregas en Bitácora IA y pérdida de PINs/códigos actualizados tras restaurar copia nativa del servidor.
- **Corrección sugerida (sin código):** Reconstruir `bitacora_ia_urls` desde los `aiPrompts` del estado restaurado en ambas rutas y preservar credenciales actuales en `restore_server_backup`.

### [S1-ALTO-11] Residuos en `admin/reset` y `admin/reset-test-company` (`moderation_alerts`, `news`, sesiones y `mergeData`)
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `api/index.php:12389-12394, 12886-13175`, `js/state.js:2517-2526`
- **Reproducción:** (1) En `admin/reset`, `DELETE FROM vip_access_log` (`12392`) lanza excepción si la tabla aún no existe y aborta `DELETE FROM moderation_alerts` (`12393`); (2) `admin/reset-test-company` no borra noticias de `TEST` en `state['news']`/`news_views` ni `b2bContracts` cerrados (reactivando medallas/IGE del sandbox tras el reset), no rota `authUpdatedAt` (manteniendo vivos tokens `MKT2` previos) y en cliente `isTestCompanyReset` (`js/state.js:2525`) da `false` si `lGlobalTime > sCo.resetAt`, mezclando `localStorage` viejo.
- **Impacto en aula:** Resurrección de alertas, noticias, medallas y datos viejos en empresas `TEST` o tras un reset de curso.
- **Corrección sugerida (sin código):** Aislar cada `DELETE` opcional en su propio `try/catch`, purgar `state['news']`/`news_views`/`b2bContracts` de `TEST`, rotar `authUpdatedAt` y priorizar siempre `sCo.resetAt > lCo.resetAt` en `isTestCompanyReset`.

### [S1-ALTO-12] Contaminación de colas entre sesiones en navegador compartido, sesión zombi ante `401` y Storage sin `try/catch`
- **Gravedad:** ALTO
- **Tipo:** Seguridad
- **Evidencia:** `js/auth.js:101-117, 689-788`, `js/state.js:1149, 3255-3284, 3665, 4028-4083, 5343, 5407-5414`
- **Reproducción:** (1) En un Chromebook compartido, Empresa A cierra sesión con `_atomicSyncQueues` o `_activePushPromise` en vuelo y entra Empresa B → la cola pendiente lee el nuevo token o, si falla con `401`, expulsa a Empresa B (`revokeSession` tampoco limpia `marsket_unsynced_dirty`); (2) si Coordinación rota un PIN, `fetchFromCloud` recibe `401` y marca `isCloudOnline = false` (`5407`) sin cerrar sesión; (3) en iOS/Safari con Storage restringido, `1149`, `3665` y `5343` lanzan excepción no capturada.
- **Impacto en aula:** Peticiones cruzadas o expulsiones inesperadas en ordenadores de aula, sesiones atascadas tras cambio de PIN y fallos de arranque en iPad/Safari privado.
- **Corrección sugerida (sin código):** Cancelar colas/timers y sellar `coId`+`token` al encolar, revocar sesión ante `401`/`403` en `fetchFromCloud` y proteger todo acceso a Storage con `try/catch`.

### [S1-ALTO-13] `state.mergeData` borra borradores `DRAFT` a Lengua (`LEN`), resucita `b2bMarket` y mezcla campos de vuelos verificados
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `js/state.js:2223-2231, 2950-3007, 3093-3096, 3653`
- **Reproducción:** (1) Docente `LEN` sincroniza con servidor (`mergeData`) o recarga (`init` corre `migrate` antes de restaurar `this.user`) → `isCoordMerge` (`3093`) omite `role === 'LEN'` y filtra todos sus artículos `DRAFT`; (2) `mergeArraysGlobal` (`3005`) reinyecta desde caché local ofertas `b2bMarket` ya eliminadas en servidor; (3) en `flightTests` (`2223`), si `lTs > sTs` sobre un vuelo `sItem.verified === true`, conserva `verified` pero deja `heightMm`/`costEurV`/`efficiency` locales del alumno.
- **Impacto en aula:** Pérdida de borradores de *Órbita.* para Lengua, reaparición de ofertas B2B retiradas y datos incoherentes en vuelos verificados.
- **Corrección sugerida (sin código):** Incluir `LEN` en `isCoordMerge` (y restaurar `user` antes de filtrar `DRAFT`), no reinyectar `missing` locales en `b2bMarket` sin respaldo de servidor y tomar `sItem` íntegro cuando `sItem.verified` sea `true`.

### [S1-ALTO-14] `TypeError` (`HTTP 500`) en PHP 8+ ante JSON escalar/no-array y fuga de `$e->getMessage()` al cliente
- **Gravedad:** ALTO
- **Tipo:** Bug
- **Evidencia:** `api/index.php:2045, 3388, 5674, 5999, 6584, 11716, 11792, 11826, 11852, 12059, 12126, 12242, 12427, 12553, 12877, 13394, 13462, 13930`
- **Reproducción:** Cliente → envía JSON escalar válido (`"x"`, `123`) o campos no-array en `config.teachers`/`companies`/`changes` a esos endpoints bajo `declare(strict_types=1)` → dispara `TypeError` no controlado (`HTTP 500`), y el `catch` global (`13930`) devuelve `$e->getMessage()` crudo con rutas/detalles SQLite.
- **Impacto en aula:** Errores 500 ante payloads corruptos y exposición de trazas internas del servidor.
- **Corrección sugerida (sin código):** Normalizar `json_decode` con `is_array($dec) ? $dec : []`, validar `is_array` al iterar diccionarios y devolver un mensaje genérico registrando el detalle solo en `error_log`.

---

## 🟡 Hallazgos MEDIOS (13)

### [S1-MED-01] Exposición de `co.realCosts` e `items[*].realEur` en JSON de la propia startup a alumnos
- **Gravedad:** MEDIO
- **Tipo:** Seguridad
- **Evidencia:** `api/index.php:1410-1441`, `js/state.js:5547-5617`
- **Reproducción:** Cualquier alumno → `GET /api/state` o lectura de `localStorage` → recibe `companies[propia].realCosts` e `items[*].realEur` completos aunque la UI solo los pinta con `state.user.admin` (`js/ui-empresa-finance.js:527, 534`).
- **Impacto en aula:** Todos los socios de la startup pueden consultar el gasto real en euros (`€`) de las compras familiares de sus compañeros.
- **Corrección sugerida (sin código):** Purgar `realCosts` y `realEur` en `sanitizeStateForClient` cuando `!$includeTeacherPrivate` (y en `sanitizeForLocalStorage`), conservando `realShop`.

### [S1-MED-02] `REVIEW_AI_PROMPT` (`VALIDATE`) reactiva fichas `ARCHIVADO_SUBSANADO` permitiendo *farmear* `OPS_03` e IGE con una sola URL
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `api/index.php:10892-10905`, `api/gamification.php:1077-1084, 1728-1731`
- **Reproducción:** Operaciones rechaza un prompt y el compañero re-registra la misma URL 6 veces (archivando las anteriores como `ARCHIVADO_SUBSANADO`) → Operaciones llama `REVIEW_AI_PROMPT` (`VALIDATE`) sobre las copias archivadas → `10893` solo comprueba `!== 'APROBADO'`, reactivando 7 registros `APROBADO` con la misma URL que cuentan en `OPS_03` y en el IGE.
- **Impacto en aula:** Inflado artificial de la barra de Cultura/IA del IGE y obtención de `OPS_03` con un solo documento Drive.
- **Corrección sugerida (sin código):** Rechazar `VALIDATE` sobre registros `ARCHIVADO_SUBSANADO` o `ANULADO_DOCENTE` y deduplicar por `normalizedUrl` en medallas e IGE.

### [S1-MED-03] Pérdida o sobreescritura de `firstDeliveredAt` en reconciliación y en entregables `LEN`
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `api/index.php:96-101, 593, 611-615, 1215-1219`
- **Reproducción:** `reconcileCompanyFromStateToCompanyState` no preserva el `firstDeliveredAt` menor si reside en `company_state` cuando gana `$sDel`, y `syncCompanyLenDeliverablesServer` usa `isoMsNow($tsUse)` (sellando la hora actual) y `(int)$pr['publishedAt']` sobre strings ISO.
- **Impacto en aula:** Desfase en marcas de puntualidad para `F1-C03`, `CEO_01` y entregables de Lengua (`DOC_15`).
- **Corrección sugerida (sin código):** Conservar simétricamente el menor `firstDeliveredAt` válido en reconciliación, crear un formateador ISO puro sin `microtime()` y parsear fechas con `parseMsTimestamp()`.

### [S1-MED-04] Desfase de zona horaria `Europe/Madrid` y segundos `:59.999` en plazos, `date()` y `contractWindows`
- **Gravedad:** MEDIO
- **Tipo:** Paridad
- **Evidencia:** `api/gamification.php:1309, 1718`, `api/index.php:85, 3089, 9568+`, `js/state.js:4306-4344, 6314`
- **Reproducción:** Sin `date_default_timezone_set('Europe/Madrid')` en PHP, `strtotime()` y `date()` usan la zona del servidor (UTC en hosting) y los plazos `...T23:59` de `CEO_01`/IGE se evalúan en `:00` segundos en lugar de `:59.999`; en cliente, `state.js` usa `new Date(...)` en hora local o UTC según formato.
- **Impacto en aula:** Posible desfase de 1–2 horas en plazos, ventanas de contratos o fechas mostradas en Ledger/notificaciones.
- **Corrección sugerida (sin código):** Fijar `date_default_timezone_set('Europe/Madrid')` en PHP, parsear plazos de `CEO_01`/IGE con `:59.999` en `Europe/Madrid` y unificar un parser Madrid en cliente.

### [S1-MED-05] Docente de materia puede modificar `config.teachers` en `POST /api/state` y revocar sesión de Coordinación
- **Gravedad:** MEDIO
- **Tipo:** Seguridad
- **Evidencia:** `api/index.php:5672-5685, 5916`
- **Reproducción:** Docente no-COORD → `POST /api/state` enviando `config.teachers.COORD_ALEX.pinUpdatedAt` futuro → `5683` guarda `max()` y `5916` conserva `teachers` en `$teacherCfgAllowed`, invalidando el token activo de Coordinación en `verifySession`.
- **Impacto en aula:** Cualquier docente de materia puede expulsar de su sesión a Coordinación o alterar datos del claustro.
- **Corrección sugerida (sin código):** Excluir `teachers` de `$teacherCfgAllowed` cuando `!$isCoord` y proteger `pinUpdatedAt` frente a escritura masiva.

### [S1-MED-06] `POST /api/state` de docente no-COORD sobrescribe `notifications` recientes y no recalcula `grades[*].final` ni contratos `AUTO`
- **Gravedad:** MEDIO
- **Tipo:** Paridad
- **Evidencia:** `api/index.php:6019, 6290-6321`
- **Reproducción:** Docente de materia sincroniza vía `POST /api/state` tras ocurrir acciones atómicas de alumnos o Coordinación → `$coordProtectedField` (`6019`) omite `notifications`, borrando avisos recientes, y tampoco ejecuta `recalculateSubjectFinalGradeServer` ni `autoSettleEligibleContractsServer`.
- **Impacto en aula:** Pérdida temporal de avisos de pedidos/licencias en alumnos y notas/contratos pendientes de recálculo hasta usar endpoint atómico.
- **Corrección sugerida (sin código):** Unir `notifications` con LWW en `!$isCoord` e invocar recálculo de nota final y contratos `AUTO` en `POST /api/state`.

### [S1-MED-07] Validaciones de borde en órdenes y catálogo (`orderId` vacío/duplicado, `approvedIndices: []`, `qty <= 0`, precio negativo en catálogo)
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `api/index.php:7931, 7953, 8030, 8172-8179, 9616, 11826-11833`
- **Reproducción:** `CREATE_B2C_ORDER`/`UPDATE_CART` convierten `qty <= 0` en `1` y `CREATE_B2C_ORDER` no comprueba unicidad de `orderId`; `APPROVE_B2C_ORDER` aprueba todas las partidas si recibe `approvedIndices: []`; `EXECUTE_PHYSICAL_ORDER` permite insertar `realCosts` arbitrarios si `orderId === ''`; `PATCH /api/catalog/:id` acepta precios negativos y sobrescritura de `id`.
- **Impacto en aula:** Anomalías ante peticiones malformadas, colisiones de orden o errores al editar el catálogo.
- **Corrección sugerida (sin código):** Exigir `qty` entero `1..100`, generar `orderId` único en servidor, rechazar `approvedIndices: []`, eliminar la rama `orderId === ''` y validar `price >= 0`/`stock >= 0` sin tocar `id` en catálogo.

### [S1-MED-08] `GENERIC_PATCH` permite a `AUXILIAR(CEO)` escribir `executiveResolutions` no-array y `VOTE_MOTION` acepta sesión docente
- **Gravedad:** MEDIO
- **Tipo:** Seguridad
- **Evidencia:** `api/index.php:9495-9522, 9697-9706`
- **Reproducción:** `AUXILIAR` vinculado a `CEO` escribe `"executiveResolutions": "texto"` en `GENERIC_PATCH` rompiendo la vista de Gobernanza en JS; por otro lado `VOTE_MOTION` no comprueba `$isStudentOfCompany` y acepta votos de cuentas docentes.
- **Impacto en aula:** Rotura de la pestaña de Resoluciones/Gobernanza y posible contaminación de escrutinio interno.
- **Corrección sugerida (sin código):** Restringir `executiveResolutions` en `GENERIC_PATCH` a `$rawRole === 'CEO'` validando array tipificado y limitar `VOTE_MOTION` a alumnos de la startup.

### [S1-MED-09] `verifySession()` acepta tokens `MKT2` de empresas eliminadas y silencia fallos SQLite
- **Gravedad:** MEDIO
- **Tipo:** Seguridad
- **Evidencia:** `api/index.php:435-443, 472-496`
- **Reproducción:** Alumno de empresa purgada conserva token `MKT2` vigente → `json_extract` devuelve `NULL` (`$srvAuthStamp = 0`) y `verifySession` autoriza el token; además un fallo SQLite en el `try/catch` vacío aprueba igualmente la sesión.
- **Impacto en aula:** Acceso residual hasta 12 h tras borrar una empresa y anulación silenciosa de revocación por error SQLite.
- **Corrección sugerida (sin código):** Comprobar que `companies[coId]` exista y no esté en `deletedCompanyIds`, y denegar sesión si falla la consulta de sello.

### [S1-MED-10] IP en claro sin purga en `login_attempts`, `CORS: *` y sales/claves legadas en fuente
- **Gravedad:** MEDIO
- **Tipo:** Seguridad
- **Evidencia:** `api/index.php:14, 379-406, 4014-4016, 4191`, `api/db.php:7-8, 90`, `js/auth.js:5-8`
- **Reproducción:** `recordLoginAttempt` guarda `REMOTE_ADDR` en claro vinculada a `coId` y `role` sin purga periódica; `api/index.php:14` emite `Access-Control-Allow-Origin: *`; `api/db.php:7-8`, `api/index.php:4014` y `js/auth.js:5-8` mantienen claves maestras/sales estáticas en el repositorio.
- **Impacto en aula:** Incumplimiento de minimización RGPD sobre IPs de menores y exposición de claves si el repo fuese público.
- **Corrección sugerida (sin código):** Hashear la clave de `login_attempts` con sal rotativa diaria y purgar caducados, restringir CORS al origen propio y sacar claves maestras del código fuente.

### [S1-MED-11] Recálculo sin tombstones en `ensureMarketingTariffsInState`, `initialBalance` con ledger vacío, `stripDangerousUrlsRecursive` en claves `logo`/`image` y límite en `news/translate`
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `api/index.php:204, 993-1011, 1704-1714, 13353, 13395`
- **Reproducción:** `ensureMarketingTariffsInState` recalcula `balance` sin filtrar `deletedLedgerTxIds`; `reconcileCompanyFromStateToCompanyState` no actualiza `balance` si cambia `initialBalance` con ledger vacío; `stripDangerousUrlsRecursive` omite claves `logo`/`image`/`imageUrl2`/`src`; `news/translate` no limita el número de párrafos.
- **Impacto en aula:** Descuadres puntuales de saldo, posible vector `svg+xml` en claves de imagen y bloqueo de worker PHP en traducciones enormes.
- **Corrección sugerida (sin código):** Usar `recalculateCompanyBalanceServer($co)` en ambos sitios, ampliar el regex de URLs peligrosas a claves de imagen/logo y acotar bloques en `news/translate`.

### [S1-MED-12] Carreras en `syncCartAtomic`/`syncBomAtomic` y `POST /api/state` redundante tras `executeAction`
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `js/state.js:4005, 4034-4120, 4425, 4822, 5141`
- **Reproducción:** `syncCartAtomic`/`syncBomAtomic` devuelven `true` inmediato si hay cola corriendo y no notifican fallos de red; además varias acciones que ya usan `executeAction` llaman justo antes/después a `this.save(coId)` disparando un `POST /api/state` innecesario con el resto del snapshot.
- **Impacto en aula:** Reversión momentánea de carrito/BOM en ediciones rápidas y conflictos `409` innecesarios en sesiones simultáneas.
- **Corrección sugerida (sin código):** Sellar `cartUpdatedAt`/`bomUpdatedAt` al mutar en cliente, avisar si falla la cola atómica y sustituir `this.save(coId)` por `this.saveLocalOnly()` tras acciones atómicas.

### [S1-MED-13] Cambio de credenciales sin rollback (`ReferenceError` latente `teacherKey`), timeout 5 s en login y `resetEpoch` borrando `marsket_seen_medals_*`
- **Gravedad:** MEDIO
- **Tipo:** Bug
- **Evidencia:** `js/state.js:3351, 3413, 3541, 5343`, `js/auth.js:110-116`
- **Reproducción:** Los cambios de PIN/código mutan `this.data` sin rollback si `PATCH /api/admin/credentials` falla (y contienen bloques `teacherKey` no declarados); en Wi-Fi lento (>5 s) el login resetea `state.data` a `DEFAULT_STATE` antes de completar `fetchFromCloud`; en `resetEpoch`, `localStorage.clear()` borra `marsket_seen_medals_*`.
- **Impacto en aula:** Confusión con credenciales no guardadas, aterrizaje vacío con red lenta y repetición de popups de medallas tras reset de época.
- **Corrección sugerida (sin código):** Hacer snapshot/rollback en cambios de credenciales, retirar bloques `teacherKey`, esperar al servidor en login lento y preservar `marsket_seen_medals_*` en `resetEpoch`.

---

## ⚪ Hallazgos BAJOS (6)

### [S1-BAJO-01] `VERIFY_FLIGHT` descongela `costVerifiedEurV` al corregir la altura de un vuelo ya verificado
- **Gravedad:** BAJO
- **Tipo:** Bug
- **Evidencia:** `api/index.php:10292-10298`
- **Reproducción:** Docente corrige `heightVerifiedMm` de un vuelo que ya tenía `verified: true` → al ser `$hasExplicitHVer === true`, salta la preservación (`10292`) y recalcula `costVerifiedEurV` con el BOM actual.
- **Impacto en aula:** Altera retroactivamente el coste congelado del vuelo si la startup cambió su BOM después de verificarlo.
- **Corrección sugerida (sin código):** Preservar `costVerifiedEurV` y `bomCostAtVerifyEurV` siempre que `$wasAlreadyVerified && $verifyFlag`.

### [S1-BAJO-02] Doble cómputo de compras B2B ejecutadas en `purchaseActivityFactor` y `tsMs === 0` aceptado en `F4-C04`
- **Gravedad:** BAJO
- **Tipo:** Bug
- **Evidencia:** `api/gamification.php:1588, 1652-1666`, `api/contracts.php:355`
- **Reproducción:** Una compra B2B `EJECUTADO` suma en `$b2bBuyerCountByCo` y vuelve a sumar en el bucle de `orders` de `computeAllCardMetricsServer`; en `F4-C04`, `tsMs === 0` se da por «en plazo».
- **Impacto en aula:** Acelera al doble el factor de actividad temprana `FIN` en compras B2B y tolera entregas legacy sin fecha en `F4-C04`.
- **Corrección sugerida (sin código):** Excluir `B2B_BUY_REQUEST` del bucle de órdenes en `liquidityRatio` y exigir `$sub['tsMs'] > 0` en `F4-C04`.

### [S1-BAJO-03] Falta `is_array()` en `GRADE_MKT_ACTION`, validación de fechas en `deliverableSchedule` y residuo `ORBITA_CONFLICT` en rúbricas
- **Gravedad:** BAJO
- **Tipo:** Bug
- **Evidencia:** `api/index.php:2084-2091, 2986-2998, 3054-3065, 10349-10353`
- **Reproducción:** Elementos no-array en `marketingCampaigns`/`executedActions` lanzan `TypeError` en `GRADE_MKT_ACTION`; `deliverableSchedule` guarda fechas mal escritas sin validar; `config/structured-rubric` conserva el chequeo `expectedOrbitaUpdatedAt`.
- **Impacto en aula:** Errores menores de configuración o ante registros corruptos.
- **Corrección sugerida (sin código):** Añadir `is_array()` en `GRADE_MKT_ACTION`, validar `parseMadridDateMsServer() > 0` en fechas no vacías y retirar `ORBITA_CONFLICT` de rúbricas.

### [S1-BAJO-04] Limpieza de tablas auxiliares al borrar empresa en `POST /api/state`, `ETag` tras auto-refresh Brent, `news/view` multi-empresa y tramo `0 €v` en dividendos
- **Gravedad:** BAJO
- **Tipo:** Bug
- **Evidencia:** `api/index.php:3650-3652, 5952-5985, 12682-12684, 13545-13560`
- **Reproducción:** Borrar empresa en `POST /api/state` deja filas en `pendingCustom`/`bitacora_ia_urls`/`orbita_reads`; auto-refresh Brent no copia `sharedUpdatedAt` antes del `ETag`; `news/view` solo guarda `$rCid`; `distribute-dividends` omite `dividendHistory.phase2` si el tramo es `0 €v`.
- **Impacto en aula:** Residuos menores en BD o un miss de caché `304`.
- **Corrección sugerida (sin código):** Purgar tablas auxiliares al borrar empresa, propagar `sharedUpdatedAt` tras refresco Brent, guardar todas las `modifiedCompanyIds` en `news/view` y registrar `dividendHistory.phase2` también en tramos `0 €v`.

### [S1-BAJO-05] Cast `(int)` en `$getPrTs`, crecimiento de `readBy` sin `array_unique` y objetos vacíos `{}` en rivales tras `normalizeCompanyDictsForJson`
- **Gravedad:** BAJO
- **Tipo:** Paridad
- **Evidencia:** `api/index.php:911-915, 1226, 1441`
- **Reproducción:** `$getPrTs` trunca strings ISO con `(int)`; `mergeCompanyArraysLWWServer` concatena `readBy` sin deduplicar; `normalizeCompanyDictsForJson` reinyecta `achievements: {}` y `grades: {}` vacíos después de `unset()` en rivales.
- **Impacto en aula:** Sin impacto funcional visible (solo ruido menor en payload y desempates ISO).
- **Corrección sugerida (sin código):** Usar `parseMsTimestamp()` en `$getPrTs`, deduplicar `readBy` y no reañadir claves redactadas en rivales.

### [S1-BAJO-06] Símbolos muertos y `DD/MM/YYYY` en `_parseSafeTs`
- **Gravedad:** BAJO
- **Tipo:** Residuo
- **Evidencia:** `api/index.php:7751, 8163`, `js/auth.js:595, 798`, `js/state.js:135, 1915, 4187`
- **Reproducción:** `EXECUTE_PURCHASE`, `RECORD_REAL_SPEND`, `completeLogin`, `dev.handleTrigger`, `_fetchingCredentials` y `lastVersion` no tienen uso activo; `_parseSafeTs` pasa strings `DD/MM/YYYY` a `Date.parse` interpretándolos como `MM/DD/YYYY`.
- **Impacto en aula:** Código muerto y desempate impreciso en timestamps antiguos `es-ES`.
- **Corrección sugerida (sin código):** Retirar símbolos muertos y parsear `DD/MM/YYYY` antes de `Date.parse` en `_parseSafeTs`.

---

## ❓ Dudas de Negocio para el Usuario (3)

1. **`[S1-DUDA-01]` [Resuelta ✅] Condonación de contrato (`REVOKE_CONTRACT_PENALTY`) e impacto en IGE (`api/gamification.php:1639, 1759`, `api/index.php:10801`):** Coordinación no condona deuda manteniendo `NO_CUMPLIDO`; si revoca una penalización es por error y debe pasar el contrato a `CUMPLIDO` (lo que elimina automáticamente la penalización en IGE/Carta).
2. **`[S1-DUDA-02]` [Resuelta ✅ — comportamiento esperado] Alcance de `AUXILIAR` vinculado a `CEO` (`api/index.php:7747, 8441, 11087, 11263`):** El `AUXILIAR` asignado oficialmente a `CEO` **SÍ puede** firmar contratos (`SIGN_CONTRACT`) y tramitar tasas de `50 €v` (`DOC_1` y `DOC_14`); solo voto de calidad, resoluciones/mociones ejecutivas y `REQUEST_AUX_ROLE` son exclusivos del CEO titular.
3. **`[S1-DUDA-03]` [Resuelta ✅] Visibilidad y liquidación transversal en el claustro (`api/index.php:1410, 3782, 9861`):** Solo **Coordinación (`COORD_*`)** podrá liquidar manualmente contratos (`SETTLE_CONTRACT`), `realCosts` queda exclusivo para Coordinación, y los 6 docentes de materia **SÍ mantienen acceso de solo lectura** a las notas (`grades`) de otras asignaturas para consultar el Acta General.

---

## ✅ Mecanismos Verificados en Verde en Sesión 1

- **Autenticación y sesión:** Tokens `MKT2` firmados con HMAC-SHA256 y secreto persistido en SQLite (`_server_hmac_secret` en `api/db.php:68-135`), caducidad de 12 h, almacenamiento exclusivo en `sessionStorage` sin PII en `localStorage` y exclusión total de `BIO` (`0707`) en evaluación.
- **Confidencialidad y `ETag`:** `sanitizeStateForClient()` (`api/index.php:1383-1499`) y vistas de `VIP-0000`/público/rivales segregan el `ETag` por `$readerScope`, ocultan `inactivityReports` (`DOC_2`), `authVault`/`roles`, `teachers[*].pin`, `auxRoleRequest.pin`, notas de rivales y aplican privacidad Opción A en Cartas cuando hay `< 2` materias evaluadas (`api/gamification.php:1784-1908`).
- **Transacciones críticas y ciencia:** `APPROVE_B2C_ORDER`, `EXECUTE_PHYSICAL_ORDER`, `CLAIM_B2B_OFFER` y `admin/distribute-dividends` operan bajo `BEGIN IMMEDIATE` evitando doble cobro y doble adjudicación B2B; cálculo científico (`min(molNa, molAcid)`, `(h1+h2)/2`, suelo BOM, Brent DST en `Europe/Madrid` con `DateTimeImmutable`) y protección `/data/.htaccess` + PDO preparado en `api/db.php`.
