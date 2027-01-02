# Auditoría Técnica de Calidad Comercial y Diseño — MARS-KET OS (`v2.1.95`)

- **Fecha:** 2027-01-02
- **Versión auditada:** `v2.1.95`
- **Modalidad:** Auditoría mixta de control para venta al público — 4 frentes estáticos aislados en paralelo (Layout/`sticky`/`z-index`/Scroll, Sistema Visual/Modo Día/Impresión, Rendimiento/PWA/Resiliencia de Red y Accesibilidad/Modales/Navegación) + prueba real en vivo en navegador (`http://127.0.0.1:3000`, Login y `VIP-0000` *Órbita.*, `1366×768` y `360×740`, Modo Noche y Modo Día).
- **Código modificado:** Ninguno (informe previo a la aprobación de sub-bloques de corrección en Dos Tiempos).

---

## 1. Resumen Ejecutivo y Veredicto Comercial ("Control de Venta al Público")

**Veredicto global: NO APTO todavía para un control comercial de venta al público.**

MARS-KET OS parte de una base de ingeniería muy sólida en seguridad, compilación CSS y disciplina básica de código (cero clases Tailwind faltantes, cero diálogos nativos, cero `console.log`, precache completo en `sw.js` y cero desborde horizontal en móvil en Login y *Órbita.*). Sin embargo, suspende una inspección comercial exigente por fallos técnicos visibles y estructurales en las cuatro áreas auditadas: `#hud-header` nunca se comporta como `sticky`, `Ctrl+P` imprime un folio negro sólido vacío, los `:hover` en Modo Día caen a contrastes ilegibles (`< 2:1`), los modales no bloquean el scroll de fondo ni atrapan bien el foco, el botón Atrás del navegador saca de la app, y el arranque descarga `5,30 MB` de JS síncrono con `67/76` llamadas `fetch()` sin timeout.

| Severidad | Cantidad | Descripción |
| :--- | :---: | :--- |
| **BLOQUEANTE** | **11** | Inaceptables en producto comercial (`DT-B01` a `DT-B11`) |
| **ALTO** | **21** | Defectos graves visibles o de usabilidad/a11y (`DT-A01` a `DT-A21`) |
| **MEDIO** | **25** | Degradación notable, inconsistencias o riesgos en casos límite (`DT-M01` a `DT-M25`) |
| **PULIDO** | **10** | Detalles finos, higiene CSS/JS y acabado premium (`DT-P01` a `DT-P10`) |

### Semáforo de aptitud por área

| Área | Estado | Motivo principal |
| :--- | :---: | :--- |
| **Layout, `sticky`, `z-index` y Scroll** | 🔴 Suspenso | `#hud-header` anulado por `.terminal-border`, Llavero con `overflow-hidden`, `100vh` en Login y `30/57` elementos `sticky` defectuosos |
| **Sistema Visual, Modo Día e Impresión** | 🔴 Suspenso | `Ctrl+P` en negro sólido, `:hover` `< 2:1` en Modo Día, 145 tamaños `sm:text-*` anulados por `!important` y fallos en popups PDF |
| **Rendimiento, PWA y Resiliencia de Red** | 🔴 Suspenso | `5,30 MB` JS síncrono, `67/76` `fetch()` sin timeout, bloqueo inicial en Coordinación, dobles envíos y recarga destructiva del SW |
| **Accesibilidad, Modales y Navegación** | 🔴 Suspenso | Sin scroll-lock/`inert`, focus-trap escapable, botón Atrás expulsa de la app, `96` inputs sin label y `<summary>` roto en móvil/tablet |

---

## 2. Fortalezas Verificadas (Lo que ya pasa el control comercial)

- **Tailwind compilado (`css/tailwind.css`):** **0 clases estáticas faltantes** (verificado frente a compilación limpia de `tailwindcss@3.4.19`: `2996` clases actuales vs `2994` en build fresco).
- **Service Worker (`sw.js`):** Los **20 scripts JS**, las **2 hojas CSS** (`tailwind.css`, `theme-day.css`) y las **4 fuentes `css/fonts/*.woff2`** están precacheados en `STATIC_ASSETS`.
- **Higiene JS y seguridad de enlaces:** **0** `alert()`/`confirm()`/`prompt()` nativos, **0** `console.log` en producción y **0** enlaces `target="_blank"` sin `rel="noopener noreferrer"`.
- **Anti-zoom iOS y contención de scroll:** Los `252` `<input>`/`<select>` con `text-xs`/`text-[11px]` están protegidos con `font-size: 16px !important` en móvil (`index.html:478-485`); `overscroll-contain` se limita correctamente a overlays/modales/drawers y no a tablas de página.
- **Carga inicial y móvil `360px` en vivo:** En Login y *Órbita.* (`VIP-0000`) se verificó **0 errores JS** en carga inicial y **0 desborde horizontal** (`360×740` y `1366×768`).
- **Sin barra inferior móvil fija:** La app usa `#hud-nav` horizontal superior + `#hud-footer`, evitando colisiones de `#hud-toast-container` con barras `fixed bottom-0`.
- **Modo Día (foco de teclado):** Contorno de foco visible corregido a `#0284c7` en `css/theme-day.css:297-305`.

---

## 3. Hallazgos `BLOQUEANTE` (11 hallazgos)

| ID | Área | Estado en vivo | Archivo y línea | Hallazgo e impacto comercial |
| :--- | :--- | :---: | :--- | :--- |
| **`DT-B01`** | Layout / Sticky | ✅ Confirmado | `index.html:39, 267-269, 679`<br>`js/ui-core.js:6874-6912`<br>`js/ui-docente-core.js:813` | **`#hud-header` nunca es `sticky` en escritorio/tablet + thrashing de `--hud-h`:** `.terminal-border { position: relative; }` (en `<style>` tras `css/tailwind.css`) vence a `sm:sticky` con igual especificidad `(0,1,0)`. Confirmado en `1366×768` (`y: 0 → -600` al scrollear). Efecto colateral: `syncHudStickyOffset()` reescribe `--hud-h` en cada frame de scroll provocando recalculo de estilo continuo en sidebar Coordinación y barras `.sticky-below-hud`. |
| **`DT-B02`** | Layout / Sticky | — | `js/ui-docente-management.js:1135, 1148` | **Barra de búsqueda `sticky` del Llavero Maestro anulada:** la tarjeta padre tiene `overflow-hidden`, anulando al 100 % `position: sticky` de la barra de búsqueda (`:1148`). Además usa `top-0` fijo en vez de `.sticky-below-hud`. |
| **`DT-B03`** | Layout / Móvil | — | `index.html:390-396` | **`#login-screen` anula `height: 100dvh` con `min-height: 100vh`:** en iOS Safari / Android Chrome con barra de direcciones visible (`100vh > 100dvh`), `min-height: 100vh` derrota a `100dvh` e `inset: 0`, recortando el pie RGPD / botones inferiores. |
| **`DT-B04`** | Impresión | — | `index.html:607-660, 862`<br>`js/ui-docente-management.js:9118-9133` | **`@media print` global imprime un folio A4 negro sólido vacío al pulsar `Ctrl+P`:** fuerza `body { background: #07090E !important; }` y `body > *:not(#credentials-print-area) { display: none !important; }`. Como `#credentials-print-area` está vacío en reposo (`v2.1.93`), cualquier impresión normal genera una hoja negra vacía. Al imprimir credenciales, `setTimeout(clearPrintArea, 1000)` puede vaciar el DOM antes de confirmar impresión en WebView/iOS. |
| **`DT-B05`** | Modo Día | ✅ Confirmado | `css/theme-day.css:192-229, 296-378, 522-531` | **Colisiones de `!important` rompen contraste `:hover` (`< 2:1`) en >220 botones y anulan hover en 593 elementos:** los textos quedan forzados a colores oscuros mientras los fondos pasan a neón/oscuro (`bg-mars-magenta` `1,44:1`, `bg-mars-pink` `1,66:1`, `bg-mars-yellow` `2,68:1`, `bg-mars-green` `3,87:1`). Además `[class*="bg-slate-900/"]` y `[class*="bg-red-900"]` coinciden con `hover:bg-*` en reposo. Confirmado en vivo en `1366×768`: `Salir` y `Calma` sin cambio visual al hover + halo gris en `logo.png` sobre fondo blanco. |
| **`DT-B06`** | Rendimiento | — | `index.html:872-891` | **Arranque monolítico de `5,30 MB` de JS síncrono sin minificación ni separación por rol:** 20 `<script>` (`5.554.959` bytes) sin `defer` ni code-splitting. Todo alumno descarga `1,64 MB` de código docente; todo docente descarga `1,33 MB` de código de empresa; Login carga `515 KB` de *Órbita.*/prensa y `501 KB` de `config.js`. |
| **`DT-B07`** | Red / Arranque | — | `index.html:720`<br>`js/state.js:4147, 4290-4291, 4454, 4488-6728`<br>`js/auth.js:287-1046` | **`67/76` `fetch()` sin `AbortController` + bloqueo inicial en Coordinación + `24` `.json()` sin `.catch()`:** `#login-screen` nace vacío y `state.init()` hace `await fetchAdminCredentials()` sin timeout antes de `ui.render()` (y lo repite en `:4454`). Sin timeout en auth, mutaciones, Bolsa, backup/reset, rúbricas y prensa. `24` llamadas `.json()` lanzan `SyntaxError` ante 502/504 HTML. Revocación 401/403 inconsistente (`state.js:4603, 4826, 4901, 6580-6668`). |
| **`DT-B08`** | Resiliencia | — | `js/ui-core.js:891-902`<br>`js/auth.js:334, 518`<br>`js/ui-stock-market.js:809, 822` | **Protección contra dobles envíos insuficiente ante red lenta:** `acquireActionLock` expira por TTL corto (`600–1500 ms`) en vez de mutex *in-flight*; `releaseActionLock` solo se usa en `ui-docente-management.js:3746`. Sin botón `disabled`/spinner en Bolsa (`800/600 ms`), Finanzas (`ui-empresa-finance.js:1197`), Ops (`ui-empresa-ops.js:613`), Contratos (`ui-empresa-core.js:5703`), B2B (`ui-empresa-market.js:912`), Votos (`ui-empresa-gov-brand.js:1481`), Evaluación (`ui-docente-eval.js:2392, 6071`) ni Login (`auth.js:334, 518`). |
| **`DT-B09`** | PWA / SW | — | `sw.js:46, 58`<br>`index.html:929-951` | **Recarga forzada destructiva al actualizar Service Worker:** `skipWaiting()` + `clients.claim()` disparan `controllerchange → window.location.reload()` si el foco no está en `INPUT`/`TEXTAREA`/`SELECT`, destruyendo correcciones en curso con `<button>` en el Visor de Rúbricas o modales abiertos. |
| **`DT-B10`** | Modales / A11y | ✅ Confirmado | `index.html:55-64, 791, 803, 807, 845`<br>`js/ui-core.js:22, 100-116, 1012, 1641, 2844-2859, 3794, 8063`<br>`js/ui-docente-eval.js:4776-4842, 5647` | **Modales, drawers y corrector de rúbricas sin scroll-lock de `body`, sin `inert` y con focus-trap roto:** `0` bloqueos de scroll en `body` (confirmado en vivo en `#modal-overlay`). Solo offline pone `inert` en `#app-container`. El trap `Tab` omite `!activeOverlay.contains(document.activeElement)`. `openRubricGrader` y `openCoordMobileDrawer` no gestionan foco. `#rubric-grader-overlay` omite `padding-bottom: env(safe-area-inset-bottom)`. `_lastFocusedElement` escalar se sobrescribe al apilar capas. |
| **`DT-B11`** | Navegación | — | `js/ui-core.js:1346-1545, 2739-2807` | **El botón Atrás del navegador / Android expulsa de la app:** `ui.navigate()` y `ui.navigateAdmin()` no registran entradas en `window.history.pushState`; al estar `_layerStack` vacío, el gesto Atrás saca al usuario de MARS-KET OS. |

---

## 4. Hallazgos `ALTO` (21 hallazgos)

### A. Layout, `sticky`, Scroll y Popovers (`DT-A01` a `DT-A05`)

| ID | Archivo y línea | Hallazgo e impacto |
| :--- | :--- | :--- |
| **`DT-A01`** | `js/ui-docente-contest.js:2207-2209`<br>`js/ui-docente-management.js:10220-10222`<br>`js/ui-stock-market.js:526-528` | **3 tablas con `thead sticky top-0` completamente muerto:** contenedores con `overflow-x-auto` sin `max-h-*` ni `overflow-y-auto` (las dos últimas además sin `z-*`). Crecen al alto total de la tabla y jamás fijan cabecera. |
| **`DT-A02`** | `index.html:110-118`<br>`js/ui-docente-eval.js:687-715` | **Popover `.teacher-more-popover` recortado por la izquierda en `640–1024px`:** al saltar `Herramientas y PDFs` a la segunda fila en `640–1024px` (o `1024–1180px` con sidebar), el popover `w-64` (`256px`) anclado a `right: 0` sobresale ~`76px` por la izquierda y queda recortado por `overflow-x-clip`. |
| **`DT-A03`** | `js/ui-docente-eval.js:7029-7031`<br>`js/ui-docente-management.js:997` | **Defectos estructurales en tablas sticky:** Lote PDF usa `border-separate` sin `border-spacing-0` ni `z-index` (rendija de `2px` por donde asoman filas); Control Financiero aplica `display: flex` directamente sobre `<td sticky left-0>` rompiendo el estiramiento vertical sincronizado de fila (y usa `bg-slate-950/95`). |
| **`DT-A04`** | `js/ui-core.js:1294-1308`<br>`js/ui-orbita.js:229-230, 3505, 3535, 3752`<br>`js/ui-print-newspaper.js:3664, 3790, 3793` | **Anclas y `scrollIntoView` tapados por barras `.sticky-below-hud` secundarias + scroll de *Órbita.*:** `scrollToElement` solo resta `hudH + 12`, ignorando barras sticky secundarias (~`52–60px`). En `#orbita-colophon` (`scroll-mt-24`) y páginas A3 (`scroll-mt-36 sm:scroll-mt-40`) los márgenes quedan cortos. **Confirmado en vivo:** al pulsar `Portada` estando scrolleado `1000 px`, `mainBox.y` quedó en `-803.41 px` (no vuelve arriba). |
| **`DT-A05`** | `js/ui-docente-core.js:813` | **Sidebar de Coordinación con `100vh` y thrashing de `max-height`:** usa `100vh` en lugar de `100dvh`, carece de `overscroll-contain` y `z-*`, y sufre recalculo continuo por `--hud-h` (`DT-B01`). |

### B. Sistema Visual, Tipografía, BYOD e Impresión (`DT-A06` a `DT-A09`)

| ID | Archivo y línea | Hallazgo e impacto |
| :--- | :--- | :--- |
| **`DT-A06`** | `index.html:195-218, 224-235, 685, 693, 724-741, 773-780, 797, 851` | **`!important` en `.text-xs`/`.text-[9..11px]` anula 145 tamaños responsive (`sm:text-*`, `md:text-*`):** `index.html` (`13`), `ui-empresa-core.js` (`25`), `ui-docente-management.js` (`16`), `ui-core.js` (`14`), `ui-empresa-finance.js` (`12`), `ui-orbita.js` (`11`), `ui-empresa-market.js` (`10`), `ui-docente-eval.js` (`9`), `ui-stock-market.js` (`9`), `ui-empresa-gov-brand.js` (`8`), `ui-docente-core.js` (`7`), `ui-empresa-tech.js` (`7`), `ui-docente-contest.js` (`3`), `state.js` (`1`). **Confirmado en vivo:** `#hud-header h1` mide igual (`117.16 × 21.59 px`) en `360px` y `1366px`. Además `.text-slate-400/500 !important` anula `hover:text-*` en `11` botones en Modo Noche. |
| **`DT-A07`** | `index.html:491-531`<br>`js/ui-docente-eval.js:3193, 3783, 6386, 6397`<br>`js/ui-docente-management.js:3359, 3500, 5076`<br>`js/ui-print-newspaper.js:1097, 2291, 2313` | **Reglas táctiles BYOD deforman 3 botones multilínea y estiran 7 checkboxes nativos:** `button:not(.hidden)...` fuerza `inline-flex` horizontal en 3 tarjetas multilínea sin `flex-col` (niveles de rúbrica y desafíos de duelo); `input:not([type="hidden"])` estira `7` checkboxes nativos a `44×44 px`. |
| **`DT-A08`** | `css/input.css:1-8`<br>`index.html:171, 184, 188`<br>`tailwind.config.js:37-40` | **Fuentes `Inter`/`Cascadia Mono` no alojadas + `src:` inválido en `Orbitron`:** en `css/fonts/` solo existen `orbitron.woff2` y 3 `newsreader-*.woff2` (**confirmado en vivo:** solo se descarga `orbitron.woff2`). `tailwind.config.js:39` contradice a `index.html:184`. Además `css/input.css:6` termina con `, sans-serif;` (sintaxis CSS inválida en `@font-face src`). |
| **`DT-A09`** | `js/ui-docente-core.js:1986-2136, 2677`<br>`js/ui-core.js:8881-8899, 9266`<br>`js/ui-docente-eval.js:3516, 3553-3591, 7097-7109`<br>`js/ui-docente-contest.js:1607-1665, 1737`<br>`js/ui-docente-management.js:5141, 5263, 5403`<br>`js/ui-print-newspaper.js:3847-3848` | **Defectos críticos en popups `window.print()` / PDF:** Licencia AESA sin `print-color-adjust: exact` (título blanco invisible sobre blanco) e `<img>` sin `onerror`. Carta Startup sin cargar `Orbitron`, imprime fondo `#0b1120` y sin `break-inside: avoid`. Boletines, Actas, Diplomas, Informes y Chuletas sin `print-color-adjust: exact`/`break-inside: avoid` (logo sin `onerror` en Boletines). Índice Lote sin `@page`/`break-inside`. Periódico A3 usa `window.location.origin + '/css/tailwind.css'` (rompe en subdirectorios white-label). |

### C. Frontend Comercial, PWA, CLS y Red (`DT-A10` a `DT-A13`)

| ID | Archivo y línea | Hallazgo e impacto |
| :--- | :--- | :--- |
| **`DT-A10`** | `manifest.json:13-25`<br>`index.html:9, 15-16`<br>`sw.js:7, 90` | **`manifest.json` no cumple requisitos comerciales PWA/Lighthouse:** apunta a `/logo.jpg?v=2.1.72` (fuera de precache `sw.js` `v2.1.95`), declara `192×192`/`512×512` sobre un JPEG real de `1254×1254`, mezcla `"purpose": "any maskable"`, y omite `"id"`, `"screenshots"` y `<meta name="mobile-web-app-capable">`. Cartas (8) y medallas (52) no precacheadas devuelven HTTP 503 offline. |
| **`DT-A11`** | `js/state.js:4328, 4337, 6381, 6400, 6443-6463`<br>`js/ui-core.js:6916-6936, 7112-7122` | **Re-render destructivo completo de `#viewport.innerHTML` en polling de fondo:** cada 18–24 s destruye el subárbol DOM; no protege `#hud-drawer-overlay`, `#onboarding-overlay`, formularios sin foco ni `<details open>`. Ejecuta `JSON.stringify(this.data)` dos veces síncronamente y restaura scroll interno por índice posicional `idx`. |
| **`DT-A12`** | `js/ui-orbita.js:406, 2257, 3562`<br>`js/ui-core.js:4077, 8428, 8812`<br>`js/ui-empresa-core.js:71, 4047, 4117`<br>`js/ui-docente-management.js:291, 9759, 10131`<br>`index.html:727, 777` | **CLS en imágenes sin dimensiones reservadas + assets sobredimensionados:** portadas y previews saltan hasta `256–460 px` al cargar (`height: 0` inicial). `EXC_06.jpg` (`618 KB`) y `EXC_07.jpg` (`638 KB`) suman `1,25 MB` sin `loading="lazy"`; `logo.png` (`261 KB`, `1254×1254`) se usa para `32×32`/`80×80`/`96×96`. |
| **`DT-A13`** | `js/state.js:4410-4427, 4534, 4613..7489, 6408-6416, 7023`<br>`js/ui-docente-core.js:1036, 1749, 1842`<br>`js/ui-print-newspaper.js:2416` | **Errores técnicos crudos al usuario, doble petición en 5xx y `pagehide` sin `keepalive`:** muestra `err.message` crudo (`Failed to fetch`, `Unexpected token '<'`) en toasts/HTML; en HTTP 500/502/503 `checkFastVersion()` reintenta llamando a `fetchFromCloud()`; `fetchFromCloud()` resetea `consecutiveNetworkFailures = 0` en 5xx/429 sin avisar; `pagehide`/`beforeunload` llama `pushToCloud` sin `keepalive: true` (abortado en Safari iOS / Chrome móvil). |

### D. Accesibilidad, Navegación e Interacción (`DT-A14` a `DT-A21`)

| ID | Archivo y línea | Hallazgo e impacto |
| :--- | :--- | :--- |
| **`DT-A14`** | `index.html:791`<br>`js/ui-core.js:2824, 4656`<br>`js/ui-docente-eval.js:6699, 7078`<br>`js/ui-docente-management.js:1854`<br>`js/ui-print-newspaper.js:1084-1120, 1720-1740` | **Pérdida silenciosa de trabajo en `46+` modales con formularios:** clic en backdrop o tecla `Escape` ejecuta `ui.closeModal()` sin comprobar cambios sin guardar (`dirty` check solo existe en `#rubric-grader-overlay`). |
| **`DT-A15`** | `js/ui-core.js:102, 118-123, 1346-1545, 2756-2765, 6772, 6790-6807, 9027`<br>`js/ui-docente-eval.js:5647-5656`<br>`index.html:679, 713, 717, 755` | **Fugas de `_layerStack`, colisión `z-40` de popovers y menú móvil `AJUSTES` sin cierre:** `selectCoordTab()` no llama `closeLayer('coord-drawer')`; `popstate` desapila `'rubric_grader'` antes de confirmar cambios sucios; `#hud-student-gear-popover` (`z-50` atrapado dentro de `#hud-header z-40`) pierde contra `#student-nav-more-popover` (`z-40`); `navigate`/`navigateAdmin` no cierran popovers abiertos. **Confirmado en vivo (`360×740`):** tocar fuera no cierra el menú `AJUSTES`. |
| **`DT-A16`** | `js/ui-empresa-core.js:71, 123, 5170`<br>`index.html:767`<br>`js/ui-core.js:8675`<br>`js/ui-docente-core.js:859`<br>`js/ui-docente-management.js:2195, 2394`<br>`js/ui-empresa-market.js:321`<br>`js/ui-orbita.js:622, 2257, 2574, 2582, 3167, 3562, 3590, 3628` | **18 elementos no interactivos (`<img>`, `<tr>`, `<div>`) con `onclick` inaccesibles por teclado:** incluye `#marsket-logo` y `#marsket-logo-step2` (impide abrir el acceso docente desde teclado/lector de pantalla), girar Carta Startup, filas `<tr>` clicables y 6 imágenes clicables. |
| **`DT-A17`** | `js/ui-orbita.js` (40), `js/ui-docente-management.js` (24), `js/ui-docente-eval.js` (21), `js/ui-print-newspaper.js` (5), `js/ui-core.js:7701`, `js/ui-docente-core.js:376`, `js/ui-empresa-finance.js:2233`, `js/ui-empresa-gov-brand.js:939`, `js/ui-empresa-market.js:379`, `js/ui-empresa-tech.js:1649` | **96 de 375 controles de formulario (`25,6 %`) sin etiqueta accesible:** sin `<label for>`, `<label>` envolvente ni `aria-label`/`aria-labelledby` (incumple WCAG 2.1 SC 1.3.1 y 4.1.2). |
| **`DT-A18`** | `index.html:694, 698, 702, 708`<br>`js/ui-docente-core.js:758-765`<br>`js/ui-core.js:8443`<br>`js/ui-docente-contest.js:1950`<br>`js/ui-docente-eval.js:2970, 6429, 6641`<br>`js/ui-empresa-tech.js:208, 209`<br>`js/ui-orbita.js:1711`<br>`js/ui-print-newspaper.js:3422-3436, 3599-3603` | **18 botones solo-icono/símbolo (+ 4 HUD móvil y sidebar colapsado) sin `aria-label`:** en `<640px`, el texto de los botones HUD queda en `<span class="hidden sm:inline">`, dejando solo `<svg aria-hidden="true">`. |
| **`DT-A19`** | `index.html:471-475`<br>+ `29` `<summary>` en `ui-core.js`, `ui-docente-*.js`, `ui-empresa-*.js` | **Triángulo nativo de `<summary>` roto globalmente en móvil/tablet y en 29 acordeones desktop:** en `@media (pointer: coarse), (max-width: 1023.98px)`, `summary:not(.hidden)` recibe `display: inline-flex;`, eliminando `::marker` en toda la app móvil/tablet; además 29 `<summary>` llevan `flex`/`inline-flex` sin flecha manual. |
| **`DT-A20`** | `js/ui-stock-market.js:519-522, 603-606`<br>`index.html:752`, `js/auth.js:806`<br>`js/ui-docente-core.js:820, 855`<br>`js/ui-empresa-core.js:5052, 5107, 5322`<br>`js/ui-docente-eval.js:754-755`<br>`js/ui-orbita.js:3513` | **Violaciones estructurales en `role="tablist"` y 0 navegación por flechas:** Bolsa declara `tablist` sin `role="tab"`/`aria-selected`; `#nav-container` y sidebar Coord mezclan botones no-`tab` dentro de `tablist`; varias pestañas visuales carecen de ARIA; `0` handlers de `ArrowLeft`/`ArrowRight`/`Home`/`End` en los 20 `tablist` y `role="menu"`. |
| **`DT-A21`** | `js/ui-core.js:7, 6995-7007`<br>`js/state.js:4280-4310` | **Recargar (`F5`) destruye la vista y el contexto activo:** alumnado siempre vuelve a `landingByRole` (ni siquiera a la vista previa); docentes/Coordinación siempre vuelven a `adminTab: 'dash'` perdiendo pestaña, filtro de clase y empresa seleccionada. |

---

## 5. Hallazgos `MEDIO` (25 hallazgos)

| ID | Área | Archivo y línea | Descripción |
| :--- | :--- | :--- | :--- |
| **`DT-M01`** | Tablas sticky | `js/ui-docente-core.js:1883`; `js/ui-docente-management.js:379, 628, 752, 997, 4852, 8449, 8463` | 8 tablas con `td.sticky.left-0` translúcido (`bg-slate-950/95`), transparentando un 5 % el texto que pasa por detrás. |
| **`DT-M02`** | Tablas sticky | `js/ui-docente-eval.js:4314`; `js/ui-docente-management.js:7573, 7726, 7744` | 4 tablas con `thead.sticky` sin `z-10` y con `border-collapse` por defecto (el borde inferior desaparece/salta al scrollear). |
| **`DT-M03`** | Tablas sticky | `js/ui-docente-management.js:350-353, 616-618, 727-730` | 3 tablas 2D con `th.sticky.left-0` sin `top-0` y sin `border-separate border-spacing-0`. |
| **`DT-M04`** | Tablas sticky | `js/ui-docente-management.js:5648, 5663` | Cabecera `#` fija (`sticky top-0 left-0 z-30`) sin celda `<td>` `sticky left-0` correspondiente (desalineación horizontal). |
| **`DT-M05`** | Tablas sticky | `js/ui-docente-eval.js:8066-8072`; `js/ui-empresa-core.js:5151-5157`; `js/ui-docente-management.js:3398-3403, 3436-3441` | `border-b` aplicado a `<thead>` (ignorado bajo `border-separate`) y columnas `<th>` 2..N sin `sticky top-0` explícito. |
| **`DT-M06`** | Scroll / `vh` | `js/ui-docente-eval.js:845, 2326, 965, 3012, 6683, 7340, 8065`; `index.html:670, 717, 846`; `ui-docente-contest.js:1419, 2458`; `ui-docente-management.js:916, 1153, 2180, 2378, 8518`; `ui-empresa-core.js:5150`; `ui-orbita.js:151, 402` | `min-h-[320px/300px]` vence a `max-h-[calc(100vh-240px)]` en pantallas `<560px` de alto; uso extensivo de `vh`/`min-h-screen` en vez de `dvh`. |
| **`DT-M07`** | Sticky | `js/ui-docente-eval.js:1462` | Columna `sticky` de evidencias en Ficha de Calificación sin `max-h` ni scroll propio (parte inferior inaccesible en empresas con muchas fases). |
| **`DT-M08`** | HUD `360px` | `js/ui-core.js:6427, 6573`; `index.html:691` | `#hud-top-row` con `flex-nowrap` en `<640px` comprime `#hud-student-chip` a `90–128px` (solo ~`46px` útiles de texto, agravado con zoom `xlarge`). |
| **`DT-M09`** | Scroll ancla | `js/ui-docente-eval.js:1282, 2046` | `#eval-company-panel` con `scroll-mt-28` (`112px`), justo o corto bajo `data-text-zoom="xlarge"` (120 %). |
| **`DT-M10`** | Modo Día | `js/ui-docente-contest.js:2275-2276`; `js/ui-docente-management.js:7819`; `js/ui-empresa-core.js:1694-1698, 4999` | Estilos inline sin variables `--mars-*`: `#CD7F32` no cubierto en `[style*=...]`, `<option style="background:#000">`, badges `#f59e0b/#ef4444 !important` y texto negro fijo sobre `t.colorHex`. |
| **`DT-M11`** | Paleta | `js/gamification.js:326`; `js/ui-print-newspaper.js:1238`; `tailwind.config.js:8-13` | 7 fugas de paleta `rose-*` fuera del sistema Cyberpunk oficial + safelist obsoleta compilando `blue-*`/`purple-400`. |
| **`DT-M12`** | Modo Calma | `index.html:241-269, 683, 769`; `css/input.css:54`; `js/ui-empresa-core.js:74, 126` | Modo Calma no neutraliza `.fade-in` (9 usos), `drop-shadow-[0_0_*]` ni `hover:scale-105`. |
| **`DT-M13`** | Especificidad CSS | `index.html:390-398, 459-461` | `#login-screen { display: flex }` vence a `.hidden` (falta `#login-screen.hidden { display: none !important; }`) y `.max-w-md { max-width: 28rem !important; }` bloquea `sm:max-w-lg`. |
| **`DT-M14`** | Fugas memoria | `js/state.js:4317, 4328, 4345, 4397, 4463, 7079`; `js/auth.js:887-965`; `js/ui-core.js:6890-6893`; `index.html:908-923` | Timers (`_clockInterval`, `heartbeatTimer`, `_visPollTimer`, `_onlineSyncTimer`) y `_uploadedMediaUrlCache` no se limpian al cerrar sesión; `MutationObserver` perpetuo sobre `#login-screen` y `_hudResizeObserver` activo en oculto. |
| **`DT-M15`** | Offline | `js/state.js:6427`; `index.html:818`; `js/auth.js:397, 933` | `#hud-offline-containment` (`z-[9999]` + `inert`) bloquea incluso consulta solo-lectura en caché; Login no muestra aviso de "Sin conexión" antes de validar código. |
| **`DT-M16`** | Caché HTTP | `.htaccess:79-116` | Falta `mod_brotli`, `font/woff2` en `mod_expires` (1 año en vez de 1 mes) y `Cache-Control: public, max-age=31536000, immutable` para assets con `?v=`. |
| **`DT-M17`** | CLS / Números | `js/ui-empresa-core.js:1818, 3600-3604, 4914, 4949, 5008`; `js/ui-docente-management.js:5496-5508` | Falta `font-variant-numeric: tabular-nums` en importes y contadores de KPIs fuera de HUD/Bolsa. |
| **`DT-M18`** | A11y / Toasts | `index.html:859`; `js/ui-core.js:555-680, 917-958, 1978` | `#hud-toast-container` siempre `aria-live="polite"` (incluso errores críticos, sin `role="alert"`/`assertive`), auto-oculta a los 5 s sin pausa en hover/focus, `0` usos de `aria-describedby` y feedback inline Drive sin `aria-live`. |
| **`DT-M19`** | Modales | `index.html:793, 797, 807-814`; `js/ui-docente-eval.js:6683-6699`; `js/ui-core.js:8081, 8786, 8822, 8867` | Cabeceras/pies de modal sin `shrink-0`; doble scroll y 5 botones (3–4 filas en `360×667`) en Editor de Rúbricas; `#onboarding-overlay` sin botón `✕` superior; convivencia `Volver` + `Cerrar` + `✕` en vitrina/cartas. |
| **`DT-M20`** | Semántica / Login | `index.html:670-760`; `js/ui-empresa-core.js:69-158` | Sin *skip-to-content link*; pantalla de login sin `<main>` ni `<h1>` (salta a `<h2>`); indicador visual de PIN (`pin-dot`) mudo para lectores de pantalla. |
| **`DT-M21`** | DOM / IDs | `js/ui-docente-core.js:734, 748, 813, 856` | ID duplicado simultáneo `id="tab-badge-inbox"` cuando `coordMobileDrawerOpen === true` (escritorio + drawer móvil). |
| **`DT-M22`** | A11y Medios | `js/ui-orbita.js:1569`; `js/ui-docente-core.js:2102`; `js/ui-docente-management.js:8833..9272`; `js/ui-print-newspaper.js:2597` | `1` `<img>` sin atributo `alt` (`ui-orbita.js:1569`) y `14` `<svg>` sin `aria-hidden="true"` ni `role="img"`. |
| **`DT-M23`** | Live / Toasts | Verificación en vivo (`1366×768` y `360×740`) | Los toasts apilados inferiores se superponen sobre *Las 10 más leídas* en escritorio, sobre el pie del formulario Login en `360×740` y sobre las tarjetas al hacer scroll en *Órbita.* móvil. |
| **`DT-M24`** | Live / UI | Verificación en vivo (`360×740` y `1366×768`) | En *Órbita.* `360×740`, el chip `LANZAMIENTOS` queda cortado bajo el botón `>`; en vista de lectura inline, la barra fija superior recorta ligeramente las líneas superiores de texto; en Modo Día `1366×768`, el título del modal de Privacidad se trunca (`PROTOCOLO DE PRIVACIDAD Y BLINDAJ...`). |
| **`DT-M25`** | QA Local | `tools/dev-server.mjs:476-508` | `validate_company_code` y `verify_student_login` decodifican `VLT_` con simple `base64` sin el XOR `decodeSecret()`, devolviendo `404` al validar `TEST-0000` en servidor local (bloquea pruebas E2E locales del perfil alumno/docente sin parchar dev-server). |

---

## 6. Hallazgos `PULIDO` (10 hallazgos)

| ID | Archivo y línea | Detalle |
| :--- | :--- | :--- |
| **`DT-P01`** | `css/theme-day.css:225-235` | En Modo Día, `th.sticky.left-0` se pinta blanco (`#ffffff`) sobre cabecera gris (`#e2e8f0`) por mayor especificidad. |
| **`DT-P02`** | `js/ui-docente-management.js:551-552, 835-836, 8673-8674` | 3 tablas sticky adicionales con `border-collapse` por defecto (pierden borde inferior en scroll). |
| **`DT-P03`** | `js/ui-docente-core.js:375` | Buscador sticky de Quick Lookup con fondo translúcido `bg-mars-card/95` en vez de opaco. |
| **`DT-P04`** | `js/ui-docente-management.js:8842, 8919, 9165, 9238` | Tarjeta credencial `w-[300px]` desborda `4px` en `#modal-body` en móvil `360px` (`296px` útiles); usar `w-full max-w-[300px]`. |
| **`DT-P05`** | `css/tailwind.css`; `js/ui-empresa-market.js:131` | 2 clases muertas residuales (`sm:bottom-4`, `sm:top-auto`) y 1 interpolación dinámica frágil (`grid-cols-${co ? 2 : 1}`). |
| **`DT-P06`** | `js/ui-core.js:8432, 8443`; `js/ui-orbita.js`; `js/ui-print-newspaper.js` | Excepciones táctiles `<44px`: `.company-card-medal-btn`, `.orbita-cal-day` y 26 `.print-a4-mini-btn`. |
| **`DT-P07`** | `index.html:727, 777`; `js/ui-empresa-core.js:71` | `onerror="this.onerror=null;this.src='logo.png';"` es no-op (reintenta la misma URL fallida). |
| **`DT-P08`** | `js/ui-core.js:27, 313-328` | `ui.onCleanup()` / `_cleanupHooks` sin ningún consumidor en toda la app (código muerto). |
| **`DT-P09`** | `index.html:723, 790`; `js/*.js` | Safe-area horizontal/inferior ausente en `#modal-overlay` y `safe-area-inset-top` no sumado en `sm:top-0` de `#hud-header`; `65` llamadas `console.warn`/`error`/`debug` residuales (`state.js`: 38, `ui-docente-management.js`: 12, `ui-docente-eval.js`: 6, `ui-core.js`: 4, `auth.js`: 2, `ui-docente-core.js`: 2, `ui-empresa-gov-brand.js`: 1). |
| **`DT-P10`** | `js/ui-core.js:2507`; `js/ui-empresa-gov-brand.js:422` | `outline-none` residual en 2 controles no-input (`<button>` y `<summary>`). |

---

## 7. Anexos Técnicos de Evidencia

### Anexo A — Resultados de la Prueba Real en Vivo en Navegador (`http://127.0.0.1:3000`)

| Vista / Estado | Viewport | Tema | Ancho doc vs VP | `#hud-header` tras scroll `600 px` | Barra secciones *Órbita.* | Observaciones reales |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| Login | `1366×768` | Noche / Día | `1366 / 1366` (0 desborde) | N/A | N/A | Solo carga `orbitron.woff2`; transición de tema con gris intermedio 300 ms; título modal truncado en Modo Día; `body` sin `overflow: hidden` al abrir modal |
| Login | `360×740` | Noche / Día | `360 / 360` (0 desborde) | N/A | N/A | Toast inferior se superpone al pie del formulario (`MODO LOCAL`) |
| *Órbita.* (`VIP-0000`) | `1366×768` | Noche | `1265 / 1366` (0 desborde) | `y: 0 → -600` (desaparece) | `y: 438.7 → 8` | Confirmado `DT-B01`; toasts apilados tapan *Las 10 más leídas* |
| *Órbita.* (`VIP-0000`) | `1366×768` | Día | `1265 / 1366` (0 desborde) | `y: 0 → -600` (`-1000` a `1000`) | `y: 438.7 → 8` | Hover sin efecto visible en `Salir` y `Calma`; recuadro gris en `logo.png`; `h1` = `21.59 px` igual que móvil; tab `Portada` no resetea scroll (`mainBox.y = -803.41`) |
| *Órbita.* (`VIP-0000`) | `360×740` | Noche / Día | `345 / 360` (0 desborde) | `y: 8 → -592` (desaparece) | `y: 448 → 8` | Menú `AJUSTES` no se cierra al tocar fuera; `LANZAMIENTOS` cortado bajo `>`; toast inferior tapa tarjetas |

*(Nota: los perfiles `TEST-0000` y `COORD_ALEX` no pudieron recorrerse en vivo por `DT-M25` en `tools/dev-server.mjs` y por no ejecutarse `page.evaluate` en el navegador sandbox; quedaron auditados exhaustivamente en código en los 4 frentes.)*

### Anexo B — Mapa real completo de capas `z-index`

| Capa | Elementos y ubicación | Riesgo / Estado |
| :---: | :--- | :--- |
| `-1` | Sandbox medición A3 (`ui-print-newspaper.js:508`) | Sano |
| `0` | Línea conectora stepper (`ui-core.js:3256`) | Sano |
| `1` | `.login-scanline-layer` (`index.html:421`) | Dentro de `#login-screen` (`z-50`) |
| `2` | `.mars-touch-input` (`index.html:558`) | Local a `.mars-checkbox-label` |
| `10` | `#login-box`, `#hud-nav-scroll-hint`, pasos stepper, `td.sticky.left-0` 2D, `thead.sticky` 1D, Quick Lookup, bloques internos credenciales | Sano en tablas 2D (`td:10 < thead:20 < corner:30`) |
| `20` | `thead.sticky` 2D, barras sticky Super-Marsket/Llavero/Órbita, overlays páginas A3 | Debajo de HUD (`40`) |
| `30` | Celda esquina `th.sticky.top-0.left-0` 2D, barra sticky Estudio A3 | Sano |
| `40` | `#hud-header`, `#student-nav-more-popover`, popovers docentes (`ui-docente-core.js:583`, `ui-docente-eval.js:702, 765`) | **Empate `z-40`:** `#hud-student-gear-popover` (`z-50` interno a `#hud-header`) pierde ante `#student-nav-more-popover` |
| `50` | `#login-screen`, `#onboarding-overlay`, drawer móvil Coord, `#hud-student-gear-popover` (atrapado en `z-40`), menú herramientas `#rubric-grader-overlay` (interno a `z-55`) | Revisar atrapamiento del gear popover |
| `55` | `#rubric-grader-overlay` | Debajo de drawer (`60`) y modal (`65`) |
| `60` | `#hud-drawer-overlay` | Debajo de modal (`65`) |
| `65` | `#modal-overlay` | Sobre grader (`55`) y drawer (`60`) |
| `70` | `#hud-toast-container` | Sobre todos los modales/drawers |
| `99`/`999` | Barras `.no-print` en popups `window.open` independientes | Sin colisión SPA |
| `9999` | `#hud-offline-containment` | Capa máxima offline |

### Anexo C — Resumen cuantitativo de los `57` elementos `sticky` auditados

| Categoría | Total | Sanos | Defectuosos | Desglose |
| :--- | :---: | :---: | :---: | :--- |
| Barras / paneles / sidebars SPA | **9** | **4*** | **5** | 2 `BLOQUEANTE` · 1 `ALTO` · 1 `MEDIO` · 1 `PULIDO` |
| Tablas `sticky` en SPA | **45** | **20** | **25** | 5 `ALTO` · 14 `MEDIO` · 6 `PULIDO` |
| Barras `.no-print` en popups PDF | **3** | **3** | **0** | Sin defectos |
| **TOTAL** | **57** | **27** | **30** | **2 `BLOQUEANTE` · 6 `ALTO` · 15 `MEDIO` · 7 `PULIDO`** |

*\*Las 4 barras SPA estructuralmente sanas (`ui-empresa-market.js:80`, `ui-orbita.js:2214, 3505`, `ui-print-newspaper.js:3790`) sufren indirectamente el thrashing de `--hud-h` hasta corregir `DT-B01`.*

### Anexo D — Cotejo `index.html` vs `sw.js` (`STATIC_ASSETS`) y `manifest.json`

- **Coincidencia exacta:** Los `20` scripts JS (`index.html:872-891`), las `2` hojas CSS (`tailwind.css?v=2.1.95`, `theme-day.css?v=2.1.95`), `manifest.json?v=2.1.95`, `logo.png`, `logo.jpg?v=2.1.95` y las `4` fuentes `.woff2` están en `sw.js:3-36`.
- **Desajuste:** `manifest.json:14, 20` apunta a `/logo.jpg?v=2.1.72` (no coincide con `./logo.jpg?v=2.1.95` en `sw.js:7`).
- **Fuera de precache:** `8` cartas (`assets/cards/*.webp`) y `52` medallas (`assets/medals/*`) devuelven HTTP `503` si se consultan offline por primera vez (`sw.js:90`).

---

## 8. Hoja de Ruta Propuesta por Sub-bloques (Metodología en Dos Tiempos)

> Cada sub-bloque sigue el ciclo completo: `@builder` implementa → Tribunal Aislado Goldfish + `npm run test:all` → validación humana antes del siguiente sub-bloque.

1. **Bloque `DT-1` — Layout, `sticky`, Scroll y Popovers (Prioridad Máxima)**
   - Corrige: `DT-B01`, `DT-B02`, `DT-B03`, `DT-A01..A05`, `DT-M01..M09`, `DT-P01..P04` y `DT-M25` (`tools/dev-server.mjs` XOR para poder probar `TEST-0000` en vivo).
2. **Bloque `DT-2` — Sistema Visual, Modo Día, Tipografía e Impresión**
   - Corrige: `DT-B04`, `DT-B05`, `DT-A06..A09`, `DT-M10..M13`, `DT-P05`, `DT-P07`, `DT-P10` y halo del `logo.png` en Modo Día.
3. **Bloque `DT-3` — Modales, Foco, Historial Atrás/`F5` y Acordeones**
   - Corrige: `DT-B10`, `DT-B11`, `DT-A14`, `DT-A15`, `DT-A19`, `DT-A21`, `DT-M19`, `DT-M23`, `DT-M24`.
4. **Bloque `DT-4` — Resiliencia de Red, Dobles Envíos, Service Worker y Polling**
   - Corrige: `DT-B07`, `DT-B08`, `DT-B09`, `DT-A11`, `DT-A13`, `DT-M14`, `DT-M15`, `DT-P08`.
5. **Bloque `DT-5` — Accesibilidad Completa WCAG 2.1 AA (Controles, Teclado y ARIA)**
   - Corrige: `DT-A16`, `DT-A17`, `DT-A18`, `DT-A20`, `DT-M18`, `DT-M20..M22`, `DT-P06`.
6. **Bloque `DT-6` — Rendimiento Comercial, PWA, CLS y Code-Splitting / Minificación**
   - Corrige: `DT-B06`, `DT-A10`, `DT-A12`, `DT-M16`, `DT-M17`, `DT-P09`.
