# Bugs y Mejoras Pendientes — MARS-KET OS

- **Fecha:** 2026-12-10
- **Estado:** Tanda 7 completada ✅ (`v2.0.140`) — Sin bugs pendientes abiertos
- **Uso para `@orchestrator`:** Leer este documento al recibir la petición *«revisa bugs y mejoras pendientes»*, contrastar cada punto con el código fuente actual y seguir la **Metodología en Dos Tiempos** (presentar hoja de ruta y esperar aprobación del usuario antes de programar).

---

## Tanda 7 — Completada ✅ (`v2.0.140` · 2026-12-10)
- [x] Bug/Limpieza #1 — Quitar referencia `(DOC_15)` en el subtítulo de la sección `MARS-KET 2.0` de *Órbita.* (`js/config.js` `subtitleEs` y `subtitleEn`).
- [x] Mejora #2 — Widget del barril de Brent en *Órbita.* rediseñado con estética **Opción A (Prensa Financiera)** (`js/ui-orbita.js` `renderOrbitaBrentBlock()` y `js/gamification.js` `renderBrentChartSvg(..., { theme: 'light' })` con eje Y lateral derecho sin solapes y frase de impacto B2C).
- [x] Mejora #3 — Motor automático de contratos (`api/contracts.php`, enganches en `api/index.php` y paridad JS en `js/gamification.js`) liquidando en vivo los 15 contratos `AUTO` sin penalizaciones automáticas ni sobreescritura de dictámenes docentes, más endpoint `POST /api/admin/reconcile-contracts`, botón `🔄 Revisar automáticos ahora`, filtro por tipo de revisión y buscador rápido docente en `js/ui-docente-eval.js`.

---

## 🛠️ Mejora Técnica Planificada (Bloque 3) — Refactorizado Quirúrgico Modular
- **Estado:** Pendiente para abordar más adelante (con la suite `npm run test:all` ya activa como red de seguridad).
- **Alcance previsto:**
  1. Dividir `api/index.php` (~776 KB) en módulos de rutas por dominio (`company`, `orbita`, `config`, `contest`, `backups`) sin alterar contratos ni respuestas JSON.
  2. Trocear gradualmente `js/ui-docente-management.js` (~461 KB) y `js/state.js` (~431 KB) en archivos más pequeños y fáciles de mantener, pasando `npm run test:all` tras cada paso.

---

## Tanda 6 — Completada ✅ (`v2.0.138` · 2026-12-09)
- [x] Mejora #1: Prioridad absoluta en «Hoy te toca» (`js/ui-core.js`) para entregables sin entregar a `< 7 días` en los 5 roles (Técnico, Marketing, Finanzas, Operaciones e IA y CEO)
- [x] Mejora #2: Notificaciones de medalla vistas 1 sola vez por rol en servidor (`MARK_MEDALS_SEEN`, `medalsSeenByRole`) + `localStorage` preservado en `auth.logout()`, vinculando cierre del modal y descarte del banner `NOTIF-MEDAL-*`
- [x] Bug #3: Persistencia atómica secuencial de carrito y BOM (`UPDATE_CART`, `UPDATE_BOM`, `syncCartAtomic`, `syncBomAtomic`) eliminando la resurrección al borrar y volver a entrar, y blindando `GENERIC_PATCH`

---

## Tanda 5 — Completada ✅ (`v2.0.135` · 2026-12-09)
- [x] Bug #1: Circuito atómico `DOC_11` (`SUBMIT_BRAND_PROPOSAL`, `WITHDRAW_BRAND_PROPOSAL`, `ENDORSE_BRAND_PROPOSAL`, `RETURN_BRAND_PROPOSAL`, `COORDINATOR_DECIDE_BRAND`) en `api/index.php`, `api/gamification.php`, `js/ui-empresa-gov-brand.js` y `js/ui-docente-management.js` + soporte logo CDMON + miniatura Drive en Aduana
- [x] Bug #2: Limpieza dinámica de clases `max-w-*` en `showModal()` (`js/ui-core.js`) evitando el bloqueo a 448 px (`max-w-md`) en Redacción «Órbita.» y otros modales anchos
- [x] Bug #3: Disposición vertical limpia en tarjetas `DOC_15` dentro de `EVIDENCIAS ADJUNTAS (LEN)` (`js/ui-docente-eval.js`)
- [x] Bug #4: Botones de `Filtro de Clases` (`js/ui-docente-core.js`) sin letra duplicada en `A–F` ni solapamiento de `⚠️` sobre `TODAS`

---

## Tanda 4 — Completada ✅ (`v2.0.133` · 2026-12-08)
- [x] Bug #1: IGE unificado (`igePublic` con 1 decimal) en Carta Oficial, Liga Alumnos y Liga Coordinación
- [x] Bug #2: Multiplicador Brent a 2 decimales (`0.01 €v` mínimo) en `js/gamification.js` y `api/gamification.php` para que `O03` y todos los componentes oficiales reaccionen al barril + fondo claro `bg-white/95` en fotos del catálogo
- [x] Bugs #3, #4, #5: Taller / BOM móvil — filtros `2×2`, botones `Notas y Dossier` / `Mercado B2B` en 1 fila, alineación fija a la derecha de `[✂️ Separar]` y `[VENDER B2B]`
- [x] Bugs #6, #7, #8: Subpestañas en 1 fila en Contratos & Liga e Ingeniería (con badges circulares) y retirada de `(DOC_10)` en «Hoy te toca»
- [x] Bugs #9, #10, #11: KPIs compactados en Contratos y Finanzas (`2×2` en móvil) y retirada de «docente» en `% de éxito`
- [x] Bugs #12, #13, #14, #15: Banner de contrato colapsable (`<details>`) por defecto, ocultación de botón de elegir contrato en Modo Supervisión Docente, filtros `flex-wrap` sin recortes en Entregables y Mercado, y subpestañas compactas en Dossier

---

## Tanda 3 — Completada ✅ (`v2.0.130` · 2026-12-07)

### 🐛 Bugs Detectados (Sub-bloque 3A)

#### Bug #1 — Noticias incorporadas en *Órbita.* Digital desaparecen al reabrir (`api/index.php`, `js/state.js`, `js/ui-orbita.js`)
- *Problema:* `saveOrbitaToCloud('digital')` reenviaba todas las noticias juntas (publicadas + borradores) provocando fallos de tamaño/WAF (`☁️ SIN RED` + pérdida al recargar), y tanto `/api/orbita/save` como `POST /api/state` sobrescribían `$currentState['news']` sin fusión LWW. Además varias acciones llamaban a `_persistOrbitaDigital()` sin cola ni `await`.
- *Solución:* Guardado atómico por artículo (`upsertNewsItem` / `upsertNewsItems` / `deleteNewsId`), cola secuencial en `state.saveOrbitaToCloud`, fusión LWW en servidor en `/api/orbita/save` y `POST /api/state`, sin fallback destructivo a `pushToCloud` ni ocultación de errores.

#### Bug #2 — Estudio Impreso A3 con guardado masivo y falso éxito (`js/ui-print-newspaper.js`, `api/index.php`)
- *Problema:* `_persistPrintStudio()` enviaba todas las ediciones A3 y toda la biblioteca de anuncios en cada ajuste, sin debounce y sobrescribiendo en servidor sin LWW; además `saveActivePrintEditionDraft()` mostraba éxito verde aunque fallara el servidor.
- *Solución:* Guardado atómico por edición activa (`upsertPrintEdition`) y anuncios (`upsertPrintAd`/`upsertPrintAds`/`deletePrintAdId`), debounce ligero (`350 ms`) para ajustes rápidos y confirmación real antes de mostrar éxito.

#### Bug #3 — Logos de *Quién es quién* con falso éxito (`js/ui-orbita.js`)
- *Problema:* `saveRealCompanyLogo()` y `clearRealCompanyLogo()` disparaban `pushToCloud(false)` sin esperar respuesta y notificaban éxito aunque fallase la red.
- *Solución:* Guardado atómico `setRealCompanyLogo` vía `/api/orbita/save` esperando confirmación real del servidor antes del aviso.

#### Bug #4 — Bloqueo de `ll.thespacedevs.com` por CSP (`.htaccess`)
- *Problema:* `connect-src` en `.htaccess` no incluía `https://ll.thespacedevs.com`, bloqueando la consulta de próximos lanzamientos en el Estudio A3.
- *Solución:* Añadir `https://ll.thespacedevs.com` a `connect-src` en `.htaccess`.

---

### 💡 Mejoras Aprobadas (Sub-bloque 3B)

#### Mejora M1 — Gestión directa de logos de startups por Coordinación (`js/ui-docente-management.js`, `js/ui-core.js`, `api/index.php`)
- Añadir botón `🖼️ Logo` exclusivo de Coordinación por empresa para subir PNG/JPG/WebP directamente a CDMON (`/api/media/upload` + acción atómica `SET_COMPANY_LOGO`), evitando fallos de enlaces Drive en móviles, `VIP-0000` y Cartas PDF.
- Corregir `renderCompanyLogoHtml()` para no ocultar el logo aprobado mientras exista una nueva propuesta de eslogan en curso.

#### Mejora M2 — Mensaje / Comunicado de Novedades de Fase (`config.phaseAnnouncement`)
- Modal de bienvenida que aparece **1 sola vez** al entrar el alumno (sin colisionar con el Onboarding) con botón de cierre y opción de relectura.
- Control en Coordinación con plantillas precargadas editables por fase (II, III, IV, V), interruptor `Apagado / Solo TEST / Activo A–F`, ocultación automática de bloques cuyos `featureFlags` sigan apagados y guiño final personalizado por rol.

---

### ✅ Checklist de Cierre (Tanda 3)
- [x] Sub-bloque 3A: Persistencia atómica + LWW en *Órbita.* Digital, Estudio A3, *Quién es quién* y CSP `.htaccess`
- [x] Sub-bloque 3B: Subida de logos por Coordinación + fix `renderCompanyLogoHtml()` + Mensaje de Novedades de Fase
- [x] Auditoría de integridad (`node tools/audit-integrity.mjs`) en `PASS`, Tribunal Goldfish unánime y bump de versión (`v2.0.130`)

---

## Tanda 2 — Completada ✅ (2026-12-07)
- [x] M1: Clasificación General (Liga IGE) en `🚀 Gamificación` de Coordinación
- [x] M2: Clic en empresa abre su Carta Oficial completa (`openCompanyCardModal`)
- [x] M3: Sección **🏅 Medallas** por empresa y exclusivas en Coordinación
- [x] M4: Desglose detallado de puntos del IGE (`0–100`) para Coordinación

## Tanda 1 — Completada ✅ (2026-12-07)
- [x] Bug #1a: `Promoción` primera y por defecto en Clasificación Liga Aeroespacial
- [x] Bug #1b: Columna `MEDALLAS` visible sin corte en móvil
- [x] Bug #2: Contraste corregido en bloque Brent de *Órbita.*
- [x] Mejora M1: Pestaña `⚙️ Ingeniería` con 3 subpestañas (Opción A) en Técnico
- [x] Mejora M2: Bloque Brent movido de `PORTADA` al lateral de `MARS-KET 2.0` en *Órbita.*
- [x] Mejora M3: Histórico previo (~1 mes) en gráfica Brent sin afectar a `SEC_03`
- [x] Mejora M4: Píldora Brent movida a `💰 Finanzas & ECO` para Finanzas y mantenida en Órdenes para CEO
