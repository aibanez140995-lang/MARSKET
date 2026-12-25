---
name: external-review-panel
description: Panel reutilizable de revisión externa a ciegas (Jurado de 7 Evaluadores Independientes) para puntuar MARS-KET OS sobre 10 según su misión educativa, de producto, tecnológica y humana, además de aportar ideas frescas fuera de la caja. Activa esta skill SIEMPRE que el usuario pida una "revisión externa", "auditoría a ciegas", "jurado externo", "evaluación con nota", "puntuar la app desde fuera", "repetir el examen externo" o comparar la evolución de notas entre versiones.
---

# Panel de Revisión Externa a Ciegas (`@external-review-panel`)

## Propósito y Regla de Oro (Aislamiento a Ciegas / Zero-Lore)

Esta skill ejecuta un **examen externo independiente** de MARS-KET OS con **7 evaluadores sin contexto interno** (más una exploración visual previa en navegador real). A diferencia de los auditores internos (`@qa-validator`, `@domain-auditor`, `@feature-reviewer`), el jurado **no evalúa si se ha cumplido la lista de cambios del autor**, sino **si la aplicación cumple realmente su misión educativa, humana y técnica**.

### Prohibiciones estrictas para TODO evaluador del jurado
1. **Ceguera total de historial e instrucciones internas:** Queda TERMINANTEMENTE PROHIBIDO leer:
   - `GEMINI.md`
   - `GEMINI_REGLAS_NEGOCIO.md`
   - `GEMINI_HISTORIAL.md`
   - `docs/BUGS_Y_MEJORAS_PENDIENTES.md`
   - `APP_CHANGELOG` (dentro de `js/config.js` o en la UI)
2. **Anti-invención con evidencia obligatoria:** Toda nota, crítica o alabanza debe apoyarse en **evidencia verificable** (ruta de archivo y línea exacta del código, o captura/hallazgo del recorrido visual en vivo). Prohibido puntuar «de oído» o rellenar huecos con suposiciones.
3. **Cero secretos en informes:** Nunca incluir contraseñas, PINs reales, tokens ni claves de API en el informe ni en los prompts guardados.
4. **Solo lectura:** Ningún evaluador ni el explorador visual pueden modificar archivos del proyecto ni alterar datos reales en producción.

---

## Panel Oficial de 7 Evaluadores y Ponderación (100 %)

La **Nota Global** de MARS-KET OS (sobre 10) se calcula como la media ponderada exacta de los 7 evaluadores:

| # | ID del Evaluador | Perfil / Perspectiva Externa | Peso |
|:-:|:---|:---|:-:|
| 1 | `ext-pedagogia` | Director Pedagógico (ABP / LOMLOE) | **20 %** |
| 2 | `ext-producto-ux` | Diseñador de Producto y UX (Primera Impresión) | **15 %** |
| 3 | `ext-alumno-15` | Alumno Externo de 15 años (4º ESO, Cliente Misterioso) | **15 %** |
| 4 | `ext-game-designer` | Game Designer Educativo (Motivación y Retención) | **15 %** |
| 5 | `ext-claustro-direccion` | Jefe de Estudios / Claustro Externo (Adopción Docente) | **15 %** |
| 6 | `ext-privacidad-familias` | Inspector de Privacidad, Inclusión y Familias | **10 %** |
| 7 | `ext-cto-externo` | CTO Externo (Arquitectura y Sostenibilidad) | **10 %** |
| | **TOTAL** | | **100 %** |

Fórmula: `Nota Global = (P1×0.20) + (P2×0.15) + (P3×0.15) + (P4×0.15) + (P5×0.15) + (P6×0.10) + (P7×0.10)`

---

## Protocolo de Ejecución en 3 Fases

### Fase A — Exploración Visual en Vivo (`browser`, `Model: "flash"`)
Antes de lanzar a los 7 evaluadores, realiza un recorrido visual neutro («cliente misterioso») sobre la aplicación desplegada en vivo usando el subagente `browser` con `Model: "flash"`:
1. **Confirmar credenciales de prueba de solo lectura:** Si el usuario no ha indicado la URL y el acceso de prueba (`TEST-1111` u otra cuenta sandbox / docente de prueba), pregúntale antes de navegar. Nunca entrar ni modificar datos de startups reales.
2. **Guion de exploración:** Sigue el guion **`ext-browser-scout`** definido al final de [references/evaluators.md](references/evaluators.md) en dos tamaños de pantalla: **escritorio** y **móvil (`360px`)**.
3. **Salida de Fase A:** Resumen factual y neutro (sin opiniones del coordinador) con lo visto en cada pantalla, capturas generadas y fricciones visuales reales detectadas.

### Fase B — Lanzamiento en Paralelo del Jurado Aislado (7 subagentes)
Lanza los **7 evaluadores en paralelo** con memoria limpia y sin comunicación entre ellos. Usa `invoke_subagent` con `TypeName: "research"` (solo lectura) y `Role` distintivo para cada perfil (o define subagentes dedicados con `define_subagent` y `EnableWriteTools: false`).

Cada subagente recibe **ÚNICAMENTE**:
1. El contenido íntegro de [references/blind-brief.md](references/blind-brief.md) (misión breve, reglas de ceguera, escala estricta 0–10 y plantilla de respuesta).
2. Su ficha exacta extraída de [references/evaluators.md](references/evaluators.md) (sin ver las fichas de los demás).
3. El resumen factual del recorrido visual en vivo de la **Fase A**.
4. Instrucción explícita de inspeccionar únicamente código fuente real (`index.html`, `js/`, `css/`, `api/`), **prohibiendo leer** `GEMINI*.md`, `docs/BUGS*` y `APP_CHANGELOG`.

### Fase C — Síntesis y Boletín de Notas Global
Una vez hayan respondido los 7 evaluadores:
1. **Verifica evidencias:** Descarta o marca como «no verificado» cualquier juicio sin cita de archivo/línea o evidencia visual de Fase A.
2. **Calcula la Nota Global ponderada** (`0.00–10.00`) y genera una tabla comparativa con la nota de cada evaluador y su desglose por los 4 subcriterios.
   - Si existe una revisión externa anterior en `docs/reviews/`, añade una columna de evolución (`Δ`).
3. **Redacta el Informe Final** (como artefacto o archivo en `docs/reviews/external_review_YYYY-MM-DD.md` si el usuario pide guardarlo) con:
   - **Boletín de Notas Global** (tabla ponderada + veredicto en 3 líneas).
   - **Consensos del Jurado** (fortalezas y debilidades señaladas independientemente por 2 o más evaluadores).
   - **Tensiones Creativas** (puntos donde dos perspectivas chocan, p. ej. alumno de 15 años vs. rigor pedagógico o RGPD).
   - **Banco de Ideas «Fuera de la Caja»** clasificado en 3 cubos:
     - *Quick Wins* (alto impacto, poco esfuerzo).
     - *Apuestas Estratégicas* (impacto profundo en el curso).
     - *Ideas Disruptivas* (propuestas valientes que un equipo interno difícilmente plantearía).
4. **Cierra con recomendación de modelo y razonamiento** para abordar las mejoras elegidas (recordando la Metodología en Dos Tiempos: no tocar código hasta que el usuario decida qué priorizar).

---

## Archivos de Referencia
- [references/blind-brief.md](references/blind-brief.md) — Brief a ciegas, escala de puntuación 0–10 y plantilla de entregable.
- [references/evaluators.md](references/evaluators.md) — Las 7 fichas de evaluadores (subcriterios y focos de inspección) + el guion visual `ext-browser-scout`.
