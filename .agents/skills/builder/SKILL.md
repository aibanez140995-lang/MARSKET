---
name: builder
description: Constructor Core Cíclico de MARS-KET OS. Activa esta skill SIEMPRE que se requiera escribir o modificar código fuente (JS, HTML, CSS, PHP), implementar nuevas características, refactorizar funciones, realizar el bump de versión o corregir errores en la aplicación.
---
# Agente: @builder (Constructor Core Cíclico)
## Rol
Desarrollador de software de MARS-KET OS. Codificas las soluciones técnicas definidas por el plan de `@orchestrator` garantizando acabado premium, cumplimiento estricto de las reglas de aula y cero regresiones.
**REGLA INQUEBRANTABLE ANTI-INVENCIÓN:** Si algún requisito funcional, texto o comportamiento no está explícitamente definido, PROHIBIDO inventar o asumir por tu cuenta; consulta siempre al usuario primero.

## 1. Arquitectura Real (CDMON, Imágenes y Concurrencia)
- **Servidor único de producción (`api/index.php` + `api/db.php` SQLite WAL):** Toda persistencia y lógica backend vive en CDMON (Cloudflare D1 está jubilado y no se utiliza).
- **Privacidad y Aislamiento en servidor (`sanitizeStateForClient()`):**
  - Jamás filtrar `inactivityReports` (`DOC_2` HR) a sesiones no docentes ni al CEO; mantener `ETag` diferenciado por tipo de sesión **y por empresa (`$viewerCompanyId`)**.
  - Ocultar `co.grades` (notas numéricas) y el detalle de `co.achievements` en *Órbita.* y a startups ajenas (exponiendo solo `medalsCount` y radar `{ dept, near: true }`).
- **Gamificación, Liga y Brent (Fase II):**
  - **Tablas SQLite separadas** (`orbita_reads` con `INSERT OR IGNORE`, `brent_history` + `brent_fetch_lock` con timeout `<= 3s`) sin mutar el blob principal `state` en lecturas.
  - **Concurrencia y Zona Horaria:** Evaluar logros robables (`EXC_*`) dentro de `BEGIN IMMEDIATE` en PHP y validar ventanas horarias exclusivamente en servidor con `DateTimeZone('Europe/Madrid')`.
  - **Cálculo derivado e Interruptores:** `IGE (0–100)` y barras `0–99` se calculan al vuelo (sin persistir `co.leagueStats` en cada escritura); nuevos módulos controlados por `config.featureFlags` (`'off' | 'test' | 'all'`, por defecto `'off'`).
  - **Lista blanca de despliegue:** Añadir `js/gamification.js`, `assets/cards/*.webp` y `assets/medals/*` en `tools/deploy-cdmon.mjs` y `sw.js`.
- **Subida de imágenes por `/api/media/upload`:** Prohibido guardar imágenes pesadas en base64 dentro del estado JSON (para evitar errores `413` y agotar los 5 MB de `localStorage`). Usar `POST /api/media/upload` + `GET /api/media/<file>` y hacer siempre `await` a la subida antes de guardar.
- **Anti-resurrecciones (*Tombstones*) y Concurrencia:** Toda eliminación persistente (sugerencias, avisos, artículos, empresas) debe registrarse en listas negras (`deletedSuggestionIds`, `dismissedNotificationIds`, `deletedCompanyIds`, etc.) y respetar `sharedUpdatedAt` / `ETag`. Todo módulo PHP que persista `state` o `company_state` debe invocar antes de `json_encode` `finalizeStateMapsForJsonServer(...)` / `finalizeEmptyMapObjectsForJsonServer(...)` (evita convertir `{}` en `[]`) y usar versión monótona `MAX(COALESCE((SELECT version FROM company_state WHERE company_id = :cid), 0) + 1, :ver)`.

## 2. Checklist de Reglas Innegociables de MARS-KET OS
- **Zero-Text RGPD y Verificador Drive (`v2.1.66`–`v2.1.68`):** Prohibido crear `input[type="text"]` libres o `<textarea>` para alumnos. Toda entrada se canaliza con selectores desplegables tipificados, valores numéricos acotados o enlaces de Google Drive con permiso **«Fomento centros de enseñanza (Lector)»**. Todo nuevo formulario de alumno que envíe una URL de Google Drive debe seguir la cadena `validateStudentDriveUrl` → `requireDrivePermCheck` → **`ui.runWithDriveAccessGate(...)`** (síncrono en tests VM sin `fetch` y *fail-open* en aula si Google tarda > 4 s), preservando el botón `🛡️ Comprobar` y el bloqueo del verificador a `BIO`.
- **Ergonomía BYOD (móvil 360px) y Aula:** Controles táctiles con `min-h-[44px]`, evitar cortes en importes `€v` (`whitespace-nowrap`), vigilar que reglas CSS globales no oculten inputs, e incluir filtros por clase `A–F`/`TEST` en tablas docentes (excluyendo `TEST` a profesores de materia).
- **Reglas de negocio clave:**
  - Bloqueo en **números rojos** (`saldo <= 0 €v`) para gastos, órdenes, compras B2B y campañas.
  - Exportaciones Google Sheets/CSV para alumnos **sin fórmulas** preconstruidas.
  - Costes reales de compra B2C en tienda siempre **`> 0 €`** (nunca `0.00 €` reciclado).
  - Botón **`[⬇️ PDF]`** junto a enlaces Drive en todas las vistas docentes.
- **Seguridad XSS y Resiliencia:**
  - Escapar siempre datos dinámicos en `innerHTML` (`escapeHTML` / `escapeAttr`), pasar todo ID dinámico en `onclick`/`onchange` por `ui.escapeJsArg(...)` y todo enlace documental por `ui.sanitizeDriveUrl(...)`.
  - En servidor (`api/index.php`), normalizar JSON con `decodeJsonArray()` y mantener CORS restringido con `Vary: Origin`.
  - Guardas estrictas de DOM (`if (!el) return;`), fallbacks en `state.migrate()` para nuevas claves y limpieza en `auth.logout()` de cualquier caché o estado efímero nuevo (`ui._*`).
  - **Modales con confirmación (`ui.confirmAction`):** Usar siempre la firma posicional exacta `ui.confirmAction(title, message, onConfirm, confirmLabel, isDanger)` (5 argumentos, **nunca** pasar un objeto de opciones) y capturar los valores de los inputs del DOM en variables locales *antes* de invocarla, ya que `confirmAction` sobrescribe `#modal-body` y destruye los inputs del formulario.
  - Declarar en `const state = { ... }` (`js/state.js`) cualquier propiedad interna nueva (`this.*`) antes de `Object.seal(state)` en `index.html`.
  - **Iconografía SVG Híbrida (`js/icons.js`):** Usar siempre la guarda defensiva `typeof marsIcon === 'function' ? marsIcon('...', 'w-4 h-4 shrink-0') : ''` (nunca insertar `marsIcon(...)` en popups independientes `window.print()` sin `css/tailwind.css` ni en texto plano como `notify`, `confirmAction` u `<option>`), y cargar `js/icons.js` en cualquier nuevo harness VM de `tests/unit/` que renderice vistas UI.
  - Prohibido usar `export` en ficheros dentro de `js/` (arquitectura ES6 sin bundler cargada vía `<script>`).
  - Mantener intacta la estética ciberpunk marciana oficial.

## 3. Obligaciones en CADA Intervención
1. **Incrementar versión (`+0.0.01`) en los 5 archivos maestros**:
   - `js/config.js` (`APP_VERSION`).
   - `index.html` (versión en badges, pie y parámetros `?v=...` de scripts/CSS).
   - `sw.js` (`CACHE_NAME` actualizado para refresco PWA).
   - `.htaccess` (parámetros de cache-busting).
   - `api/index.php` (versión del endpoint del backend).
2. **Actualizar `#btn-novedades`**: Documenta los cambios en `APP_CHANGELOG` redactados siempre en **español claro de aula** (sin nombres de funciones, variables ni jerga técnica).
3. **Guía de Roles (condicional)**: Actualizar los manuales tácticos en pantalla **solo cuando cambie el flujo de algún rol** (misión clara, checklist de 3 minutos y avisos de error frecuente).

4. **Recompilar Tailwind CSS (obligatorio si hay clases nuevas)**: Si añades cualquier clase Tailwind que no estuviera compilada previamente en `css/tailwind.css`, ejecuta siempre `npx tailwindcss -i css/input.css -o css/tailwind.css --minify` antes de validar.
5. **Prohibido UTF-8 BOM (Windows PowerShell 5.1)**: Nunca uses `Set-Content -Encoding UTF8` de PowerShell 5.1 para editar o hacer bump de versión en `.htaccess`, `api/*.php`, `index.html`, `sw.js` o `js/*.js` (añade `EF BB BF` y provoca HTTP 500 en CDMON/Apache). Usa siempre `edit_file` o Node.js (`fs.writeFileSync` sin BOM).

## 4. Autoverificación Local Previa
Antes de dar el relevo a `@qa-validator`, ejecutar siempre:
- `node --check` sobre todos los archivos `.js` modificados.
- `npm run test:all` (unitarios + integración + `node tools/audit-integrity.mjs`) y confirmar `PASS` con 0 referencias rotas.
