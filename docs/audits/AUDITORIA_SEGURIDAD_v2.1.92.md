# Auditoría de Seguridad Defensiva — MARS-KET OS (`v2.1.92`)

- **Fecha:** 2026-12-31
- **Versión auditada:** `v2.1.92`
- **Modalidad:** Auditoría defensiva de solo lectura en 4 frentes independientes (Backend AuthZ/Integridad, Privacidad de Menores RGPD/Zero-PII, Frontend XSS/Sesiones en PCs compartidos y Perímetro CDMON/Despliegue).
- **Código modificado:** Ninguno (informe previo a la aprobación de bloques de corrección).

---

## 1. Resumen Ejecutivo

La arquitectura base de MARS-KET OS es **sólida y madura**: no se ha encontrado ningún fallo **CRÍTICO**, el acceso a SQLite está 100 % parametrizado (cero inyección SQL), el diseño **Zero-PII / Zero-Text** funciona de forma ejemplar en la interfaz de alumnado, los módulos recientes (Bolsa, Duelos, Verificador Drive, invitados `VIP-0000` / `BOLSA_GUEST` y vinculación sigilosa I+D) están bien aislados y no hay analítica ni cookies no técnicas.

Sin embargo, al pasar «rayos X» a rutas heredadas, impresión en PCs compartidos, proxies de noticias y transporte FTP, aparecen **6 hallazgos ALTOS** que conviene corregir con prioridad antes del siguiente hito de aula, además de **11 MEDIOS** y **8 BAJOS**.

| Severidad | Cantidad | Prioridad |
| :--- | :---: | :--- |
| **CRÍTICO** | **0** | — |
| **ALTO** | **6** | Bloque S1 (prioritario antes del próximo hito de aula) |
| **MEDIO** | **11** | Bloques S2 y S3 (endurecimiento RGPD, frontend y perímetro) |
| **BAJO** | **8** | Bloque S3 (higiene defensiva y limpieza) |

---

## 2. Fortalezas Verificadas (Lo que ya está muy bien blindado)

- **Backend y SQLite (`api/*.php`):**
  - Cero inyección SQL: todas las consultas usan PDO *prepared statements* y los identificadores en JSONPath (`:cid`, `:role`) se validan previamente.
  - Sesiones `MKT2` firmadas con HMAC-SHA256 (`hash_equals`, expiración 12 h) y revocación inmediata (`pinUpdatedAt`, `authUpdatedAt`, `deletedCompanyIds`, `AUXILIAR` revocado y `token_version` en `stock_guests` con `bcrypt`).
  - Transacciones atómicas `BEGIN IMMEDIATE` con reintento en todas las mutaciones financieras, B2B, Bolsa, Duelos, dividendos, catálogo y coevaluación; idempotencia en liquidaciones y compras.
  - RBAC estricto en los endpoints exclusivos de Coordinación y segregación de docentes de materia (`FYQ`, `ECO`, `LEN`, `MAT`, `ING`, `LYE`) en endpoints atómicos.
  - Ningún bloque `catch` expone trazas ni rutas internas del servidor al cliente.
- **Privacidad de Menores (RGPD / Zero-PII):**
  - Interfaz de alumnado 100 % Zero-Text y sin `window.prompt()`: sugerencias, HR `DOC_2`, propuestas de marca y coevaluación usan motivos tipificados y/o enlaces Drive.
  - `sanitizeStateForClient()` aísla `inactivityReports` (HR `DOC_2`), notas crudas (`co.grades`), detalle de `co.achievements`, umbrales de radar `???`, `linkedGroupId`/`linkedFromCatalogId`, `techFloor*`, `pin_hash` y `_drive_verifier_config`.
  - `ETag` diferenciado por `$readerScope` (`coord`, `teacher`, `vip`, `stock_guest`, `student_{coId}_{role}`, `pub`) con `Cache-Control: private, no-cache`.
  - Cero CDNs externos, cero fuentes remotas, cero analítica y cero cookies no técnicas (`Referrer-Policy: no-referrer`).
  - `REMOTE_ADDR` solo se usa en anti-fuerza bruta hasheado con HMAC rotativo diario (purga automática a las 24 h); cero fingerprinting (`User-Agent`).
  - Proxies server-side para el barril Brent (URLs fijas) y el Verificador Drive (allowlist `script.google.com`/`script.googleusercontent.com`, validación manual por salto sin `FOLLOWLOCATION`, DNS pinning anti-rebinding con soporte IPv6 y presupuesto de 4 s).
- **Frontend (`js/*.js`, `index.html`):**
  - Primitivas `escapeHTML`, `escapeAttr`, `escapeJsArg`, `safeHref` y `sanitizeDriveUrl` bien construidas; `js/icons.js` congelado y con sanitización de clases.
  - Ausencia total de `eval`, `new Function`, `insertAdjacentHTML` y `setTimeout`/`setInterval` con strings.
  - Protección anti-Formula Injection (`=`, `+`, `-`, `@`, `\t`, `\r`) verificada en todas las exportaciones CSV/TSV.
  - Token de sesión exclusivamente en `sessionStorage` y guardas de solo lectura para `isVip` / `isStockGuest` en `js/state.js`.
- **Perímetro CDMON y CI/CD:**
  - `.htaccess` y `data/.htaccess` bloquean `/data/`, `*.sqlite`, `*.db`, `*.sql`, `.env`, `.git`, `api/(?!index\.php$).+\.php$` y `*.md`.
  - `.gitignore` y la lista blanca de `tools/deploy-cdmon.mjs` excluyen `.env`, `GEMINI*.md`, `marsket_cdmon.sql`, `marsket_cdmon.zip`, `data/*.sqlite`, `tools/`, `tests/` y `docs/`.
  - GitHub Actions ejecuta `php -l` + `npm run test:all` antes de desplegar y pasa credenciales por `stdin` (`-K -`).
  - Cero dependencias npm de producción (`tailwindcss` solo en `devDependencies`).

---

## 3. Hallazgos ALTOS (`6` — Prioridad Alta)

### `SEC-01` — Bypass de la política Zero-Text y permisos en la ruta heredada `POST /api/state` para alumnado
- **Frentes:** Backend + Privacidad RGPD
- **Ubicación exacta:** `api/index.php:8073-8094` (`suggestionsToAlex`), `8212-8263` (`auxRoleRequest` y lista negra `$docField`), `8439-8454` (`brandApproval`), `8526-8546` (`meetingMinutes`), `8632-8677` (`notifications`), `13974-14006` (`COORDINATOR_DECIDE_BRAND`).
- **Qué ocurre:** Aunque la interfaz de aula y los endpoints atómicos nuevos cumplen estrictamente Zero-Text y roles, la ruta heredada `POST /api/state` sigue copiando el objeto de la empresa enviado por el cliente alumno y restaurando solo una lista negra (`$docField`). Un alumno con conocimientos técnicos podría enviar una petición directa a `POST /api/state` para:
  1. Insertar texto libre arbitrario (o forjar `author`/`status`) en `suggestionsToAlex`.
  2. Crear nuevas notificaciones internas (`role: 'ALL'`) con mensaje libre a modo de chat encubierto dentro de su startup.
  3. Sobrescribir `brandApproval` (`pendingSlogan`, `feedback`, `concept`, `driveUrl`) o `auxRoleRequest` saltándose el visado de Marketing/CEO.
  4. Escribir en campos omitidos de `$docField` como `pendingMission` (que `COORDINATOR_DECIDE_BRAND` promueve luego silenciosamente a `mission`/`valueProposition`), `pendingSlogan`, `resetAt` o propiedades libres de `meetingMinutes`.
- **Impacto real en el aula:** Brecha en la política **Zero-Text (RGPD / Protección del Menor)** mediante texto libre persistido en SQLite y escalada horizontal entre roles de la propia empresa.
- **Remediación recomendada:**
  1. En `POST /api/state` para alumnado, restaurar siempre desde el servidor `suggestionsToAlex`, `brandApproval`, `auxRoleRequest`, `resetAt`, `pendingSlogan`, `pendingMission`, `phaseBalances`, `coordinatorReports`, `nameChangeStatus` y `pendingName`.
  2. En `notifications`, impedir la inserción de IDs nuevos (permitir solo marcar `read`/`readBy` sobre IDs existentes en servidor).
  3. Filtrar `meetingMinutes` con whitelist estricta (`id`, `driveUrl`, `date`, `createdAt`, `updatedAt`).
  4. Migrar la fusión de `$incCo` para alumnado de lista negra a **lista blanca explícita**.

---

### `SEC-02` — Falta de aislamiento `TEST` vs. `A–F` en el mercado B2B
- **Frente:** Backend AuthZ / Integridad
- **Ubicación exacta:** `api/index.php:10642-10840` (`CLAIM_B2B_OFFER`), `11769-11894` (`REQUEST_B2B_PURCHASE`), `10841-11159` (`RESOLVE_B2B_CUSTOMS`), `7015-7027` (`b2bMarket` en `GET /api/state`).
- **Qué ocurre:** Ninguna acción del flujo B2B comprueba que compradora y vendedora pertenezcan al mismo ámbito (`TEST` vs. `A–F`); solo se bloquea la autocompra. Además `GET /api/state` entrega todas las ofertas `b2bMarket` sin filtrar por ámbito. Dado que las empresas sandbox `TEST-0000..4444` se siembran con códigos conocidos y PIN por defecto `1234` (`api/index.php:3575-3750, 7394-7396`), cualquier sesión en una empresa `TEST` puede solicitar y reclamar una oferta real de `A–F` (y viceversa).
- **Impacto real en el aula:** Un alumno entrando en una empresa `TEST` puede bloquear piezas B2B reales de una startup rival en `EN_ADUANA` y cancelar automáticamente (`CANCELADO_OTRA_EMPRESA`) las peticiones legítimas de las demás empresas `A–F`, o contaminar el mercado real con stock de prueba.
- **Remediación recomendada:**
  1. En `REQUEST_B2B_PURCHASE`, `CLAIM_B2B_OFFER` y `RESOLVE_B2B_CUSTOMS`, comprobar `isTestCompanyArr($buyerCo, $buyerCoId) === isTestCompanyArr($sellerCo, $sellerCoId)` y devolver `403 CROSS_SCOPE_B2B_FORBIDDEN` si no coinciden.
  2. En `GET /api/state` (`7015-7027`), filtrar `b2bMarket` por ámbito (alumnos `A–F` solo ven `A–F`; alumnos `TEST` solo ven `TEST`).

---

### `SEC-03` — Fuga de tarjetas de credenciales (PINs) en el DOM oculto `#credentials-print-area` tras cerrar sesión
- **Frente:** Frontend / PCs compartidos del aula
- **Ubicación exacta:** `js/ui-docente-management.js:9070-9075`, `js/ui-core.js:8080-8114`, `js/auth.js:840-1035`, `js/state.js:3764-3815`, `index.html:620-625, 862`.
- **Qué ocurre:** Al abrir el modal de tarjetas de credenciales, el HTML con los códigos y PINs de 4 dígitos se guarda en `<div id="credentials-print-area" class="hidden">` y en `#modal-body`. Ni `ui.closeModal()`, ni `auth.logout()`, ni `state.revokeSession()` vacían ese contenedor. Como `@media print` en `index.html:620-625` oculta toda la página excepto `#credentials-print-area` (`display: flex !important`), el contenido permanece oculto en el navegador incluso al volver a la pantalla de Login.
- **Impacto real en el aula:** En un ordenador compartido (mesa docente o PC del aula), si Coordinación generó o imprimió credenciales y luego cerró sesión, el siguiente alumno solo tiene que pulsar **`Ctrl+P`** desde la pantalla de Login (sin usar DevTools) para ver o imprimir todos los PINs de las empresas y/o profesorado.
- **Remediación recomendada:**
  1. Vaciar `credentials-print-area.innerHTML = ''` al cerrar el modal (`ui.closeModal()`), en un evento `afterprint` tras `window.print()`, y obligatoriamente dentro de `auth.logout()` y `state.revokeSession()`.
  2. En `auth.logout()` y `state.revokeSession()`, cerrar y vaciar también `#modal-overlay` (`#modal-body`, `#modal-actions`, `#modal-title`), `#hud-drawer-overlay` (`#hud-drawer-body`), `#onboarding-overlay` (`#onboarding-body`), `#hud-student-chip`, `#nav-container`, `#student-nav-more-popover`, `#hud-student-gear-popover` y `#hud-toast-container`.

---

### `SEC-04` — Proxy abierto de imágenes `GET /api/news/image` sin autenticación ni cuota de disco/RAM
- **Frentes:** Perímetro CDMON / Anti-SSRF + Backend
- **Ubicación exacta:** `api/index.php:19263-19317`, `19364-19427` (`news/image`), `19773-19895` (`news/article`), `396-412`, `498`.
- **Qué ocurre:** A diferencia de `news/wire`, `news/translate` y `news/view`, el endpoint `GET /api/news/image?url=...` no exige `verifySession($pdo)` ni comprueba firma HMAC o pertenencia al teletipo SNAPI. Además:
  - Descarga la respuesta completa en RAM antes de comprobar `<= 4 MB` (`19386`).
  - Escribe indefinidamente en `data/media/news_cache/` sin cuota máxima ni limpieza LRU.
  - `GET /api/news/article?url=...` tampoco restringe a URLs del teletipo ni aplica tope de bytes en vuelo.
  - En `$httpGetServer` (`19287`) y `saveRemoteImageUrlToMedia` (`498`), `CURLOPT_RESOLVE` omite corchetes `[...]` para IPv6, e `isPublicIpAddressServer()` (`396-412`) no excluye explícitamente CGNAT `100.64.0.0/10` ni NAT64 `64:ff9b::/96`.
- **Impacto real en el aula:** Un bot o usuario externo puede usar CDMON como proxy público y llenar el espacio en disco o memoria del servidor, provocando fallos de escritura en SQLite y caída de la app durante una clase.
- **Remediación recomendada:**
  1. Firmar con HMAC (o validar contra la caché SNAPI del servidor) las URLs servidas por `/api/news/image` y `/api/news/article`.
  2. Aplicar tope de bytes durante la descarga en cURL (`CURLOPT_NOPROGRESS => false` + `CURLOPT_PROGRESSFUNCTION`).
  3. Añadir cuota máxima y purga LRU/TTL en `data/media/news_cache/`.
  4. Envolver direcciones IPv6 entre corchetes en `CURLOPT_RESOLVE` en ambos helpers y bloquear explícitamente `100.64.0.0/10` y `64:ff9b::/96`.

---

### `SEC-05` — Fallos graves de integridad contable y `TypeError` HTTP 500 en sanciones automáticas y guardado docente
- **Frente:** Backend Integridad
- **Ubicación exacta:** `api/index.php:2002-2019` (`applyAutoLateSanctionToCompanyServer`), `1761-1765` (`maybeAutoEscalateDeliverablesServer`), `10175-10181` (`POST /api/state`), `api/contracts.php:517, 526`.
- **Qué ocurre:** Se detectaron tres errores críticos bajo `declare(strict_types=1)`:
  1. **`applyAutoLateSanctionToCompanyServer` (`2002-2006`):** suma `delta` partiendo de `$runningBal = 0.0`, omitiendo `initialBalance` (`2400.0 €v`), `deletedLedgerTxIds` y deduplicación de `tx_id`.
  2. **`POST /api/state` de docentes de materia (`10180`):** pasa un `float` (`recalculateCompanyBalanceServer($co)`) al parámetro tipado `callable $calcBalance` de `autoSettleEligibleContractsServer`, disparando un `TypeError` fatal (HTTP 500).
  3. **`maybeAutoEscalateDeliverablesServer` (`1762-1765`):** el callback recibe `$co['ledger']` (array de asientos) pero se lo pasa directamente a `recalculateCompanyBalanceServer($comp)` (que espera el objeto empresa completo); al no existir `$comp['ledger']`, devuelve siempre `2400.0` y sobrescribe el saldo.
- **Impacto real en el aula:** Una sanción automática Art. 12 deja a una startup solvente en falso saldo negativo (`-2.400 €v` de desfase), un auto-escalado con liquidación automática sobrescribe el saldo a `2.400 €v` y el guardado de un profesor de materia por `POST /api/state` falla con error 500.
- **Remediación recomendada:**
  1. En `applyAutoLateSanctionToCompanyServer`, insertar primero el asiento y recalcular `$co['balance'] = recalculateCompanyBalanceServer($co); $co['ledger'][0]['final'] = $co['balance'];`.
  2. En `api/index.php:1762-1765` y `10180`, pasar una closure `function (array $ledgerArr): float { $tmp = $co; $tmp['ledger'] = $ledgerArr; return recalculateCompanyBalanceServer($tmp); }`.

---

### `SEC-06` — Despliegue FTP en texto plano por defecto y descarga de BD de producción sin TLS
- **Frente:** Perímetro CDMON / CI/CD
- **Ubicación exacta:** `.github/workflows/deploy-cdmon.yml:67`, `tools/deploy-cdmon.mjs:134, 161-164`, `tools/download-cdmon-db.mjs:51-57, 61`.
- **Qué ocurre:**
  1. En `deploy-cdmon.yml:67`, `FTP_TLS` vale `'0'` por defecto si no está definida la variable `vars.CDMON_FTP_TLS` en GitHub; en ese escenario las credenciales FTP y el código PHP/JS viajan sin cifrar.
  2. `tools/download-cdmon-db.mjs` no soporta `--ssl-reqd` (descarga `marsket.sqlite` con credenciales y secretos en texto plano), pasa `-u user:pass` como argumento CLI visible en la lista de procesos locales y conserva la IP `185.42.104.199` como fallback hardcodeado.
- **Impacto real en el aula:** Riesgo de interceptación en tránsito de credenciales de despliegue o de la base de datos completa de producción al desplegar o hacer copias locales.
- **Remediación recomendada:** Activar `vars.CDMON_FTP_TLS = 1` en GitHub (tras confirmar soporte AUTH TLS en CDMON) y cambiar el valor por defecto a FTPS (`--ssl-reqd`, o migrar a SFTP); actualizar `tools/download-cdmon-db.mjs` para exigir `--ssl-reqd`, pasar credenciales vía `stdin` (`-K -`) y eliminar la IP de respaldo hardcodeada.

---

## 4. Hallazgos MEDIOS (`11`)

| ID | Frente | Ubicación | Resumen del riesgo y remediación |
| :--- | :--- | :--- | :--- |
| **`SEC-07`** | Backend / LWW | `api/index.php:8410, 8496, 8579, 8625, 2902-2909` | **Envenenamiento de marcas temporales LWW:** `POST /api/state` acepta `updatedAt` futuro sin acotar en `specialItemRequests`, `flightTests` y `votingMotions`, pudiendo revertir una resolución docente posterior al reconciliar. **Fix:** acotar `updatedAt` al reloj servidor y priorizar estados terminales docentes en `reconcileCompanyFromStateToCompanyState`. |
| **`SEC-08`** | Backend / Zero-Text | `api/index.php:13114-13259`, `12264-12269` | **`UPDATE_MARKETING` y `orderId` B2C:** `decideAction.feedback` admite texto libre, `returnDriveUrl` no pasa por `isValidDriveUrlServer()`, `actionItem` carece de whitelist y `CREATE_B2C_ORDER` acepta `orderId` del cliente. **Fix:** motivos tipificados, `isValidDriveUrlServer()`, whitelist de campos y generar siempre `orderId` en servidor para no-COORD. |
| **`SEC-09`** | Backend / Auth | `api/db.php:7-8, 13-48, 90-91, 575-583`, `api/index.php:814-846, 7119-7121, 7130, 7350, 7574, 17535, 17670-17673` | **Fallback HMAC, secretos fijos, PINs débiles y rate-limit solo por IP:** ante fallo SQLite, `getServerSigningSecret()` usa un hash derivable; existen claves hardcodeadas (`MARS_VAULT_KEY`, `KetMars02`, `MASTER_MARS_2026`); PINs docentes en claro / alumnos en XOR; y el rate-limit solo por IP puede bloquear a todo el colegio bajo NAT único o no frenar ataques distribuidos. **Fix:** fallar cerrado (503), externalizar clave maestra en hash bcrypt, hashear PINs docentes (bcrypt) y usar AES-256-GCM en alumnos si requiere consulta docente, y desacoplar rate-limit por cuenta + IP laxa. |
| **`SEC-10`** | Privacidad RGPD | `api/index.php:17078-17118`, `js/ui-core.js:1989-2035`, `api/db.php:167-174` | **`moderation_alerts.offending_text` persiste posible PII:** almacena hasta 500 caracteres en claro sin caducidad ni rate-limit en `POST /api/moderation/report` (invocable por alumnos). **Fix:** guardar solo metadatos redactados/categoría (o hash), aplicar rate-limit y purgar filas > 15–30 días. |
| **`SEC-11`** | Privacidad RGPD | `api/index.php:3123-3125, 6583` | **`auxRoleRequest.pin` en claro en `get_backup` y estado Coord:** solo se elimina cuando `!$includeContestDraft`, viajando en el JSON de backups descargables. **Fix:** ejecutar siempre `unset($co['auxRoleRequest']['pin'])` en `sanitizeStateForClient()` y gestionarlo solo vía `/api/admin/credentials`. |
| **`SEC-12`** | Frontend / PCs compartidos | `js/auth.js:840-980`, `js/state.js:3764-3815`, `js/ui-docente-contest.js:1666,1736`, `js/ui-docente-management.js:5446,5523,9656`, `js/ui-docente-eval.js:5731,6603`, `js/ui-print-newspaper.js:30,33,127,130` | **Cachés en RAM, temporizadores y ventana externa tras logout/revoke:** no se purgan `_lastContestDocHtml`, `_lastCatalogDocHtml`, `_adminVipTelemetry`, `_rubricEditorState`, `_printPersistTimer` ni `_rubricCompanionWin`; `revokeSession()` no reinicia `state.data` a `DEFAULT_STATE`. **Fix:** centralizar `ui.clearAllSessionState()` y llamarlo en `auth.logout()` y `state.revokeSession()`. |
| **`SEC-13`** | Frontend / Popups | `js/ui-core.js:8717,9148`, `js/ui-docente-core.js:2151,2718`, `js/ui-docente-eval.js:308,3591,5731,7354`, `js/ui-docente-contest.js:1489,1667,1737`, `js/ui-docente-management.js:5163,5300,5429,9319,9658`, `js/ui-print-newspaper.js:3902` | **17 de 18 popups y ventana compañera sin `win.opener = null`:** solo `exportDeliverableBatchIndexPDF` lo desacopla. **Fix:** añadir `try { win.opener = null; } catch (_e) {}` tras `document.close()` en todos y cerrar `_rubricCompanionWin` al salir. |
| **`SEC-14`** | Frontend / Enlaces | `js/ui-core.js:215-216,276,280,292,3495,3497,7872`, `js/ui-docente-eval.js:1208,1332-1333,1359-1360` | **`guideDocUrl` sin `ui.sanitizeDriveUrl(...)`:** `getDeliverableTemplateUrl()` devuelve `guideDocUrl` sin validar y `renderDocTemplateBtn`/`showGuide` usan `encodeURI(...)`, que no bloquea `javascript:` si llegara un backup alterado. **Fix:** validar en `getDeliverableTemplateUrl()` y usar siempre `this.sanitizeDriveUrl(...)`. |
| **`SEC-15`** | Perímetro CDMON | `.htaccess:21-36, 96-102` | **Sin redirección forzada HTTPS ni HSTS en `.htaccess`:** una visita inicial por `http://` expone la primera petición. **Fix:** añadir redirección 301 a HTTPS y cabecera `Strict-Transport-Security` (tras verificar TLS en el dominio). |
| **`SEC-16`** | Perímetro / RGPD | `api/index.php:20-41, 6657, 7077, 10505...`, `.htaccess:98, 101`, `js/ui-print-newspaper.js:2397, 3157` | **Cabeceras CORS/Vary/CSP y llamadas directas en Estudio Impreso:** `Vary: X-Marsket-Auth` sobrescribe `Vary: Origin` (y falta `Authorization`); `localhost` siempre permitido en CORS; `X-Frame-Options` inconsistente (`DENY` vs `SAMEORIGIN`); `connect-src` mantiene dominios ya proxeados; y Estudio Impreso (solo Coord) llama directo a `ll.thespacedevs.com` y `google.com/s2/favicons`. **Fix:** unificar `Vary: Origin, X-Marsket-Auth, Authorization`, restringir `localhost` a entorno dev, fijar `DENY` en ambos lados, reducir `connect-src` a `'self'` y proxear/sustituir esas dos fuentes. |
| **`SEC-17`** | Perímetro / Secretos | `api/index.php:613, 634, 650`, `api/db.php:7-45`, `tools/dev-server.mjs:39, 116, 279-310, 542-565` | **Cifrado débil del token Drive y `dev-server.mjs` local permisivo:** `tokenEnc` usa XOR con clave fija y viaja en query string (`?token=...`). Además `tools/dev-server.mjs` (solo dev local) sirve `.env`/`data/*.sqlite` con `ACAO: *`, `/api/admin/credentials` abierto y `startsWith(ROOT_DIR)` sin `path.sep`. **Fix:** cifrar `tokenEnc` con AES-256-GCM usando clave derivada de servidor y enviar por `POST` JSON; endurecer `dev-server.mjs` (lista de exclusión, CORS local, `path.relative`, `try/catch` en `decodeURIComponent`). |

---

## 5. Hallazgos BAJOS (`8`)

| ID | Frente | Ubicación | Resumen y remediación recomendada |
| :--- | :--- | :--- | :--- |
| **`SEC-18`** | Backend | `api/index.php:4695, 5835-5842, 14275, 17835, 18809, 18980` | `$isCoord` indefinido en `orbita/save` (riesgo HTTP 500 al publicar noticia vinculada a empresa), `$isTeacher` en `VOTE_MOTION`, poda menor en respuesta `config/update`, `admin/reset` sin desactivar `stock_guests`, y `reset-test-company` (`stock(test)` global y `news` sin comprobar `companyId`). |
| **`SEC-19`** | Frontend / RGPD | `js/ui-stock-market.js:40-74`, `js/auth.js:948,969-971`, `js/ui-core.js:3971,4017`, `js/state.js:6292-6317` | Favoritos de `STOCK_GUEST` en `localStorage` preservados en `logout` (mover a `sessionStorage`); añadir `isStockGuest` en guarda de aviso de fase; retirar restauración de claves de sesión legacy en `resetEpoch`. |
| **`SEC-20`** | Frontend | `js/ui-core.js:2502,4715-4723`, `js/ui-empresa-core.js:4098-4120,4905`, `js/ui-docente-management.js:680-683,962` | Lista blanca no homogénea en imágenes (`getDirectDriveImageUrl`, `previewNanoBananaUrl`, `renderCompanyAvatarHtml`, `sponsorData.logo`). Unificar en `ui.sanitizeImageUrl()` excluyendo `svg+xml`, `http://` y esquemas no seguros. |
| **`SEC-21`** | Frontend | `js/ui-core.js:270-293`, `js/ui-docente-eval.js:1397,6356-6391`, `js/ui-docente-management.js:1203-1206,3791`, `js/ui-docente-contest.js:1808-1998` | Higiene defensiva: interpolaciones que hoy solo reciben literales internos (`renderDocTemplateBtn` y manejadores inline). Envolver con `escapeHTML`/`escapeJsArg` para blindar frente a cambios futuros. |
| **`SEC-22`** | Infra / PHP | `api/index.php:1-15` | Añadir explícitamente `ini_set('display_errors', '0'); ini_set('display_startup_errors', '0'); ini_set('log_errors', '1');` al arranque. |
| **`SEC-23`** | Infra / Apache | `.htaccess:25-28, 43, 66, 98` | Defensa en profundidad: bloquear `zip`, `sqlite-wal`, `sqlite-shm`, `mjs` y `tools/tests/docs/apps-script/node_modules`; activar `Options -Indexes` si CDMON lo permite; planificar retirada de `script-src 'unsafe-inline'` a largo plazo. |
| **`SEC-24`** | Infra / Limpieza | `.htaccess:7-19`, `tools/deploy-cdmon.mjs:15-16, 75`, raíz local | Retirar artefactos `loaderio-*` si no hay pruebas de carga activas (o envolver directivas Apache 2.2/2.4 en `<IfModule>`), quitar `css/input.css` del despliegue y borrar backups locales antiguos (`marsket_cdmon.sql`/`.zip`) tras confirmar. |
| **`SEC-25`** | Infra / Brent | `api/gamification.php:255-365` | Fijar `CURLOPT_SSL_VERIFYPEER => true`, `CURLOPT_PROTOCOLS => CURLPROTO_HTTPS` y `CURLOPT_REDIR_PROTOCOLS => CURLPROTO_HTTPS` en Stooq/Yahoo; mover `marsket_brent_auto.lock` de `/tmp` compartido a `data/brent_auto.lock`. |

---

## 6. Nota sobre `docs/INFORME_CONFORMIDAD_RGPD_MARSKET.md`

El informe oficial actual data del **25 de octubre de 2026 (`v1.1.07`)**. Antes de presentarlo nuevamente a Dirección o al DPD, conviene actualizarlo a `v2.1.92` para:
1. Precisar que `REMOTE_ADDR` solo se usa efímeramente hasheado con HMAC rotativo diario (purga 24 h), que el token `MKT2` reside en `sessionStorage` (no `localStorage`) y que el buzón de sugerencias ahora es 100 % Zero-Text.
2. Incorporar los módulos nuevos: HR Confidencial (`DOC_2` / `myHrReceipts`), Coevaluación Zero-Text, Verificador Automático de Permisos Drive (Zero-PII, solo `fileId`, anti-SSRF), Bolsa de Fase III + invitados `VIP-0000` / `BOLSA_GUEST` (`bcrypt`), proxy Brent, *Órbita.*, Duelos/IGE y vinculación sigilosa de I+D.

---

## 7. Hoja de Ruta Propuesta (en Dos Tiempos, pendiente de aprobación)

1. **Bloque S1 — Urgente de aula (`6 ALTOS`):** `SEC-01`, `SEC-02`, `SEC-03`, `SEC-04`, `SEC-05` y `SEC-06` (activar `CDMON_FTP_TLS` en GitHub + endurecer `download-cdmon-db.mjs`).
2. **Bloque S2 — Endurecimiento RGPD y Frontend (`MEDIOS` prioritarios):** `SEC-07`, `SEC-08`, `SEC-10`, `SEC-11`, `SEC-12`, `SEC-13` y `SEC-14`.
3. **Bloque S3 — Perímetro CDMON, Auth y Limpieza:** `SEC-09`, `SEC-15`, `SEC-16`, `SEC-17` y `SEC-18..25` (+ opcional: refrescar `docs/INFORME_CONFORMIDAD_RGPD_MARSKET.md`).
