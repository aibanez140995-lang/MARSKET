# 📐 Especificación EGM: Visor Split-Screen de Corrección y Rúbricas Interactivas

> **Contexto Base del Elefante:** [MARS-KET OS Architecture & Constraints](../../.agents/skills/marsket-elephant/SKILL.md)  
> **Estado:** Aprobado EGM · Fase A implementada en `v2.0.98` / Fase B planificada para `v2.0.99`  
> **Fecha:** 2026-12-03

---

## 1. Objetivo y Alcance

Permitir a los docentes evaluadores (`FYQ`, `LYE`, `LEN`, `ECO`, `MAT`, `ING`) y a Coordinación corregir cualquier criterio evaluable desde un **visor unificado a pantalla dividida**:
- **Panel Izquierdo (Documento Drive):** vista embebida (`/preview`) del documento entregado por la empresa, con botones permanentes `Abrir ↗`, `⬇️ PDF`, `↩ Pedir subsanación` y `🪟 Ventana Acoplada`. Si el criterio no lleva documento Drive (p. ej. Pitch de Inglés/Lengua o Prototipo Físico), el corrector se centra a pantalla completa.
- **Panel Derecho (Rúbrica Estructurada):** criterios internos con su peso `%` (o criterios *Bonus* `+X pt`, tope `10,00`), 4 niveles continuos (`0–5`, `5–7`, `7–9`, `9–10`), nota numérica editable `0–10` y cálculo automático de la nota del entregable hacia `co.grades[subject].scores[critId]` y `co.grades[subject].final`.

---

## 2. Resoluciones del Tribunal Goldfish EGM (TRIZ + Design + Codebase)

1. **CSP y Seguridad Iframe (`.htaccess` + `ui.getGoogleEmbedUrl`):**
   - Añadido `frame-src 'self' https://docs.google.com https://drive.google.com;` en `.htaccess`.
   - `ui.getGoogleEmbedUrl(url)` normaliza Docs, Sheets, Slides y archivos/vídeos/PDFs de Drive a `/preview`, rechazando URLs externas y detectando carpetas (`/folders/`) como no embebibles.
2. **Solución TRIZ — Ventana Acoplada (`marsket_doc_preview`):**
   - Si Google Workspace (`Fomento`) bloquea cookies de terceros en el `<iframe>`, el botón `🪟 Ventana Acoplada` abre una única ventana fija con sesión nativa de Chrome que se actualiza automáticamente al pulsar `◀ Anterior` / `Siguiente pendiente ▶`.
3. **Solución TRIZ — Filas Compactas + Cajón Único Activo:**
   - Cada criterio muestra su `%`, los 4 botones de tramo (`0–5`, `5–7`, `7–9`, `9–10`) y su input numérico en una fila compacta (`min-h-[44px]`), desplegando las descripciones detalladas únicamente en el criterio activo/enfocado.
4. **Aislamiento de Polling (`#rubric-grader-overlay`):**
   - El visor vive fuera de `#app` y pausa el polling mientras está abierto (`state.pausePolling = true`), evitando recargas del iframe durante la corrección.
5. **Concurrencia Multi-Profesor (`PIN` compartido en distintas clases) y LWW:**
   - La navegación `◀ Anterior` / `Siguiente pendiente ▶` respeta el filtro de clase activo (`ui.evalClassFilter`).
   - `config.structuredRubrics` fusiona por clave (`SUBJ:critId`) usando `updatedAt` LWW tanto en `js/state.js` como en `api/index.php` con **RBAC por asignatura** (un docente solo puede modificar claves `SUBJ:*`; Coordinación puede modificar todas).
   - `saveGrade()` preserva `rubricBreakdowns` y limpia `wasTeacherReturned` / `resubmittedAfterTeacherReturn`.
   - **Snapshot-on-Grade (`rubricVersion`):** las empresas ya corregidas conservan su foto fija; si la rúbrica cambia de versión, muestran un aviso opcional `v1 ≠ v2` sin mutación silenciosa.
6. **Criterios Bonus (`isBonus`) y Preset `ECO:c2` (Presupuesto inicial):**
   - Soporte nativo de criterios extra (ej. *Gráfico de quesitos +1,0 pt*) con tope final `min(10, base + bonus)`.
   - Preset `ECO:c2` precargado en `STRUCTURED_RUBRICS_PRESETS` (`js/config.js`): 4 bloques al `25%` (`2,5 pt` c/u) + Bonus `+1 pt`.

---

## 3. Fases de Entrega

- **Fase A (`v2.0.98`):** `.htaccess` CSP, `#rubric-grader-overlay`, `getGoogleEmbedUrl`, `STRUCTURED_RUBRICS_PRESETS['ECO:c2']`, merge/RBAC en `state.js` y `api/index.php`, Visor Split-Screen y Editor Visual + Importador TSV/CSV desde Google Sheets/Excel.
- **Fase B (`v2.0.99`):** Visibilidad de rúbrica estructurada en solo lectura para alumnado (antes de entregar) y desglose de niveles/notas tras la corrección (Zero-Text RGPD).
