# Revisión Externa a Ciegas #1 — MARS-KET OS (`v2.1.69`)

- **Fecha:** `2026-12-25`
- **Versión evaluada:** `v2.1.69`
- **Metodología:** Panel reutilizable [`external-review-panel`](../../.agents/skills/external-review-panel/SKILL.md) — Fase A (recorrido visual en escritorio `1280×800` y móvil `360×780` sobre entorno local aislado) + Fase B (7 evaluadores externos independientes sin acceso a `GEMINI*.md`, `docs/BUGS*` ni `APP_CHANGELOG`).

---

## 1. Boletín de Notas Global (Línea Base)

**Nota Global Ponderada: `7,37 / 10`** *(Notable · Media simple sin pesos: `7,35 / 10`)*

| # | Evaluador Externo | Subcriterios (0–10) | Media | Peso | Aportación |
|:-:|:---|:---|:-:|:-:|:-:|
| 1 | Director Pedagógico *(ABP / LOMLOE)* | Interdisciplinar `7.0` · Activo vs. burocracia `6.6` · Fases `7.8` · Rigor `7.9` | **7.33** | 20 % | `1.47` |
| 2 | Diseñador de Producto y UX *(1.ª Impresión)* | 30 seg `7.4` · Carga cognitiva `7.2` · Móvil/BYOD `8.1` · Errores `8.3` | **7.75** | 15 % | `1.16` |
| 3 | Alumno Externo de 15 años *(4º ESO)* | ¿Me entero? `7.8` · ¿Engancha? `8.1` · Móvil `7.3` · Justicia `7.6` | **7.70** | 15 % | `1.16` |
| 4 | Game Designer Educativo *(Motivación)* | Oct–May `8.2` · Coop vs. comp `8.4` · Rescate `6.3` · Recompensas `8.5` | **7.85** | 15 % | `1.18` |
| 5 | Jefe de Estudios / Claustro *(Adopción)* | Curva `6.4` · Corrección `8.3` · Coordinación `7.7` · Otros centros `3.6` | **6.50** | 15 % | `0.98` |
| 6 | Inspector Privacidad, Inclusión y Familias | RGPD `8.6` · Accesibilidad `7.2` · Familias `6.4` · Bienestar `7.8` | **7.50** | 10 % | `0.75` |
| 7 | CTO Externo *(Arquitectura)* | Claridad `6.0` · Wi-Fi aula `8.3` · Seguridad `7.4` · Deuda `5.5` | **6.80** | 10 % | `0.68` |
| | **TOTAL PONDERADO** | | — | **100 %** | **`7.37`** |

---

## 2. Fortalezas Consensuadas por el Jurado

1. **Rigor científico y recompensas conectadas al aprendizaje:** Banco de Vuelos sin pistas ni cálculos automáticos (`E = Altura / Coste`, suelo BOM), medallas vinculadas a precisión científica real y regla del «eslabón más débil» en Cartas.
2. **Privacidad de menores y ergonomía real de aula:** Blindaje Zero-Text/Zero-PII verificado en servidor (`8.6`), Buzón HR confidencial, verificador de permisos Drive (`8.3`), Modo Calma + Zoom 100–120 %, botones `44×44 px`, Visor Split-Screen docente (`8.3`) y resiliencia ante Wi-Fi escolar (`8.3`).
3. **Claridad operativa una vez dentro:** *«⚡ Tu Turno Hoy»*, *«📡 Estado del equipo»* y `👉 Corregir siguiente (N)`.

---

## 3. Consensos Críticos (Señalados por 2 o más evaluadores)

1. **Puerta de entrada fría y acceso docente invisible** *(5/7 evaluadores)*: Login Paso 1 sin descripción breve de la misión, sin acceso visible a *Órbita.* ni a familias y acceso docente oculto tras doble clic rápido en el logo.
2. **Regresiones visuales en móvil y escritorio** *(4/7)*: Desaparición de `Calma`/`100%` en móvil dentro de *Órbita.* (`VIP-0000`), tecla `5` resaltada en cian en Step 2, toasts apilados solapando contenido en escritorio y chevron `›` sobre `Hemeroteca`.
3. **Sobrecarga documental Drive y jerga de adultos** *(3/7)*: 24 entregables + 14 plantillas `DOC_*` y siglas sin explicación táctil.
4. **Red de rescate y cierre de votaciones** *(3/7)*: Riesgo de *soft-lock* en Números Rojos sin rescate, sanciones permanentes en IGE y bloqueo de cierre de votaciones por parte del CEO (incluso en moción de cese contra sí mismo).
5. **Huecos curriculares y trazabilidad docente** *(2/7)*: `ING` sin entregas digitales, `MAT` concentrada en una fecha, 5/29 rúbricas precargadas, ausencia de coevaluación individual LOMLOE y cuentas docentes compartidas por departamento.
6. **Bienestar, RGPD formal y reciclaje** *(2/7)*: Medallas nocturnas `SEC_05`/`SEC_06`, omisión de DPD/plazo y mención a `localStorage` en modal RGPD, y suma de material reciclado al tope familiar `> 25 €`.
7. **Escalabilidad y CI/CD** *(2/7)*: 162 referencias acopladas al centro (`3.6/10` en replicación externa), `api/index.php` monolítico, `tools/dev-server.mjs` obsoleto y despliegue GitHub Actions sin tests ni `php -l` sobre `ftp://` en abierto.

---

## 4. Trazabilidad de Decisiones Post-Revisión

Las ideas seleccionadas por Coordinación tras esta auditoría han quedado especificadas y auditadas por el Tribunal EGM en [Plan de Mejora Post-Revisión Externa #1 (`plan_mejora_revision_externa_egm.md`)](../designs/plan_mejora_revision_externa_egm.md):
- **Aprobados para el Plan de Acción (5 Bloques):** Escudo CI/CD, IGE `90 % P90 + 10 % Max` + congelación en Duelos, Acuse Confidencial HR *Pull-Only*, Coevaluación Zero-Text por Fase (compañeros + autoevaluación + ⭐ MVP), y Fase V Wildcards + Seguro de 2.º Lanzamiento en 2 Rondas.
- **Descartado:** Glosario táctil.
- **Sin cambios ahora:** Inglés y Matemáticas.
- **Backlog futuro:** Desacoplamiento *white-label* y modularización de `api/index.php` (fin de curso); «Misiones Consorcio de Clase» (próximo curso).
