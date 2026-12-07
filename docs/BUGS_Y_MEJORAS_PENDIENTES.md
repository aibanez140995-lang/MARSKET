# Bugs y Mejoras Pendientes — MARS-KET OS

- **Fecha:** 2026-12-07
- **Estado:** Tanda 2 completada ✅ (v2.0.125)
- **Uso para `@orchestrator`:** Leer este documento al recibir la petición *«revisa bugs y mejoras pendientes»*, contrastar cada punto con el código fuente actual y seguir la **Metodología en Dos Tiempos** (presentar hoja de ruta y esperar aprobación del usuario antes de programar).

---

## Tanda 2 — Completada ✅ (2026-12-07 · v2.0.125)

### 💡 Mejoras Implementadas

#### M1 — Clasificación General (Liga IGE) en Coordinación (`js/ui-docente-management.js`)
- Añadida en `🚀 Gamificación` (subpestaña `🏆 Clasificación & IGE`) la tabla de **Clasificación General** con `Promoción` por defecto y filtros rápidos `A–F` y `TEST`.
- Muestra puesto, startup, clase, nivel, IGE, mejor `E` y medallas.

#### M2 — Abrir Carta Oficial al clicar cada empresa desde la Clasificación (`js/ui-docente-management.js`)
- Al pulsar sobre cualquier fila o en `🃏 Carta`, abre directamente su **Carta Oficial completa** (`ui.openCompanyCardModal(cid, true)`).

#### M3 — Sección de Medallas por Empresa en Coordinación (`js/ui-docente-management.js`)
- Añadida en `🚀 Gamificación` la subpestaña **`🏅 Medallas y Exclusivas`** con titulares actuales de `EXC_01–05` y tabla por empresa (Total, Rol, Global, Exclusivas, Secretas).

#### M4 — Desglose transparente del IGE (`0–100`) para Coordinación (`api/gamification.php`, `api/index.php`, `js/ui-docente-management.js`, `js/ui-core.js`)
- `coordBreakdown` calculado en servidor y servido exclusivamente a Coordinación (`igeBreakdown`), accesible desde el botón `🔍 IGE` en Clasificación y desde la Carta Oficial.

---

### ✅ Checklist de Cierre (Tanda 2)
- [x] M1: Clasificación General (Liga IGE) en `🚀 Gamificación` de Coordinación
- [x] M2: Clic en empresa abre su Carta Oficial completa (`openCompanyCardModal`)
- [x] M3: Sección **🏅 Medallas y Exclusivas** por empresa y exclusivas en Coordinación
- [x] M4: Desglose detallado de puntos del IGE (`0–100`) para Coordinación
- [x] Auditoría de integridad (`node tools/audit-integrity.mjs`) en `PASS`, Tribunal Goldfish y bump de versión (`v2.0.125`)

---

## Tanda 1 — Completada ✅ (2026-12-07)
- [x] Bug #1a: `Promoción` primera y por defecto en Clasificación Liga Aeroespacial
- [x] Bug #1b: Columna `MEDALLAS` visible sin corte en móvil
- [x] Bug #2: Contraste corregido en bloque Brent de *Órbita.*
- [x] Mejora M1: Pestaña `⚙️ Ingeniería` con 3 subpestañas (Opción A) en Técnico
- [x] Mejora M2: Bloque Brent movido de `PORTADA` al lateral de `MARS-KET 2.0` en *Órbita.*
- [x] Mejora M3: Histórico previo (~1 mes) en gráfica Brent sin afectar a `SEC_03`
- [x] Mejora M4: Píldora Brent movida a `💰 Finanzas & ECO` para Finanzas y mantenida en Órdenes para CEO
