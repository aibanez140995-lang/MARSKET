# MARS-KET OS — Guía de Evaluación Docente y Diseño de Rúbricas

**Dirigido a:** Profesorado de `FYQ`, `LYE`, `LEN`, `ECO`, `MAT` e `ING`  
**Fuente técnica:** `GLOBAL_WEIGHTS`, `RUBRIC_CONFIG` y `DELIVERABLES_DEF` (`js/config.js` v2.0.80)

---

## 1. Peso de cada asignatura en el Acta General (100%)

El Acta General de MARS-KET integra la calificación de las **6 materias evaluadoras** con esta ponderación oficial:

| Asignatura | Código | Peso en Acta | Nº Entregables Drive + Pruebas |
| :--- | :---: | :---: | :--- |
| **Liderazgo y Emprendimiento** | `LYE` | **40%** | 6 entregables Drive + Defensas Orales |
| **Física y Química** | `FYQ` | **25%** | 3 entregables Drive + Prototipo/Vuelo + Test/Q&A |
| **Lengua Castellana** | `LEN` | **15%** | 1 Dossier Drive + 4 Notas de Prensa (`DOC_15`) + Pitch Oral |
| **Economía** | `ECO` | **10%** | 4 entregables Drive + Test Evaluación |
| **Matemáticas** | `MAT` | **5%** | 4 entregables Drive (Goniómetro + 3 informes) |
| **Inglés** | `ING` | **5%** | Expresión Oral (micro-pitch) + Redacciones Escritas |

> **Nota importante:** La **Fase V (Concurso Final, 19/05/2027)** no suma ni resta nota curricular; otorga podio y los 6 galardones honoríficos.

---

## 2. Qué evalúa exactamente cada asignatura

A continuación se detallan los criterios cargados en la app para cada departamento, con su peso interno y la fase en la que el alumnado realiza la entrega:

### Física y Química (`FYQ` — 25% del Acta)
1. **Informe Preliminar, Boceto y Foto** — `10%` *(Fase I · Límite: `15/12/2026` · Rol: Técnico)*
2. **Hoja Oficial de Taller, BOM y Control de Calidad** (`DOC_10`) — `10%` *(Fase III · Límite: `31/03/2027` · Rol: Operaciones/Técnico ➔ CEO)*
3. **Informe Técnico Final Exhaustivo** — `30%` *(Fase IV · Límite: `10/04/2027` · Rol: Técnico)*
4. **Prototipo Físico y Lanzamiento** — `30%` *(Evaluación práctica en campo / Banco de Pruebas)*
5. **Media de Test Rol y Defensa Q&A** — `20%` *(Prueba individual/oral)*

### Liderazgo y Emprendimiento (`LYE` — 40% del Acta)
1. **Identidad y Misión — Diciembre** (`1A`) — `10%` *(Fase I · Límite: `15/12/2026` · Rol: Marketing)*
2. **Identidad y Misión — Actualización Abril** (`1B`) — `10%` *(Fase III · Límite: `31/03/2027` · Rol: Marketing)*
3. **Business Model — Documento Escrito** — `25%` *(Fase III · Límite: `31/03/2027` · Rol: Marketing)*
4. **Business Model Canvas (Lienzo Estratégico)** — `15%` *(Fase IV · Límite: `23/04/2027` · Rol: Marketing)*
5. **Diario / Bitácora de Decisiones e IA — Diciembre** (`4A`) — `10%` *(Fase I · Límite: `15/12/2026` · Rol: Operaciones e IA)*
6. **Diario / Bitácora de Decisiones e IA — Abril** (`4B`) — `10%` *(Fase IV · Límite: `23/04/2027` · Rol: Operaciones e IA)*
7. **Defensas Orales** — `20%` *(Evaluación oral)*

### Lengua Castellana (`LEN` — 15% del Acta)
1. **Pitch de Ventas (Exposición Oral)** — `50%` *(Fase IV · Exposición oral ante inversores)*
2. **Dossier para Inversores (Texto Argumentativo)** — `40%` *(Fase IV · Límite: `23/04/2027` · Rol: Marketing)*
3. **Notas de Prensa Corporativas (`DOC_15` Fases I–IV)** — `10%` total (`2,5%` cada una) *(Cierre de cada fase · Rol: CEO)*:
   * `3A. Nota de Prensa Fase I` (`22/12/2026`)
   * `3B. Nota de Prensa Fase II` (`22/02/2027`)
   * `3C. Nota de Prensa Fase III` (`07/04/2027`)
   * `3D. Nota de Prensa Fase IV` (`30/04/2027`)

### Economía (`ECO` — 10% del Acta)
1. **Test Evaluación** — `20%` *(Prueba teórica/práctica)*
2. **Presupuesto inicial** — `20%` *(Fase I · Límite: `20/11/2026` · Rol: Finanzas)*
3. **Presupuesto post-prototipo** — `20%` *(Fase II · Límite: `09/01/2027` · Rol: Finanzas)*
4. **Ingresos-gastos reales** — `20%` *(Fase III · Límite: `31/03/2027` · Rol: Finanzas)*
5. **Estudio de Variaciones Previsión vs Realidad** — `20%` *(Fase IV · Límite: `23/04/2027` · Rol: Finanzas)*
> **Nota curricular de Economía:** Las tablas exportadas desde la app para el alumnado van **sin fórmulas preconstruidas** a propósito, para que los alumnos aprendan a diseñarlas en sus hojas de cálculo.

### Matemáticas (`MAT` — 5% del Acta)
1. **Elaboración Goniómetro (Evidencia y Construcción)** — `25%` *(Fase II · Límite: `15/02/2027` · Rol: Operaciones)*
2. **Informe Técnico con Datos Empíricos de Distancia Conocida** — `25%` *(Fase II · Límite: `15/02/2027`)*
3. **Informe Técnico con Dos Mediciones (Triangulación)** — `25%` *(Fase II · Límite: `15/02/2027`)*
4. **Informe Técnico Final Comparativo** — `25%` *(Fase II · Límite: `15/02/2027`)*

### Inglés (`ING` — 5% del Acta)
1. **Expresión Oral (Presentación / Micro-pitch de patrocinio)** — `70%` *(Fase I y presentaciones orales)*
2. **Redacciones Escritas** — `30%` *(Entregas escritas de departamento)*

---

## 3. Encargo clave al Claustro: Diseño de Rúbricas de Corrección

MARS-KET OS ya fija **qué criterios existen y cuánto pesa cada uno**, pero **necesitamos que cada departamento diseñe su rúbrica detallada de corrección** para que:
1. Los alumnos sepan desde el día 1 qué se espera para sacar un 5, un 7 o un 10.
2. Todos los profesores que impartan la misma materia en distintos grupos (`A–F`) evalúen con el **mismo listón**.
3. Las correcciones en la app sean rápidas y objetivas.

### ¿Qué debe definir cada departamento en su rúbrica?
* **4 niveles de logro observables** por criterio:
  * *Insuficiente (1–4)* · *Suficiente/Bien (5–6)* · *Notable (7–8)* · *Sobresaliente (9–10)*.
* **Indicadores concretos y medibles** (por ejemplo: presencia de unidades de medida, cálculo justificado, fuentes citadas, coherencia con el presupuesto real, estructura formal, registro lingüístico o fluidez oral).
* **Penalizaciones o requisitos mínimos** acordados (ej. entrega sin permisos de lectura en Drive, retraso respecto a fecha límite, o plagio/uso de IA sin registrar en la Bitácora).

### Plantilla rápida de rúbrica por departamento (lista para rellenar)

| Criterio (Peso) | Nivel 1: En inicio (1–4) | Nivel 2: Suficiente (5–6) | Nivel 3: Notable (7–8) | Nivel 4: Excelente (9–10) |
| :--- | :--- | :--- | :--- | :--- |
| **Nombre del criterio (`X%`)** | *Ej. Faltan datos clave o cálculos sin justificar.* | *Ej. Cumple los mínimos con errores menores.* | *Ej. Claro, completo y bien justificado.* | *Ej. Rigor técnico/formal impecable y análisis propio.* |

---

## 4. Cómo evalúa el profesor en MARS-KET OS (en 2 minutos)

El panel docente está diseñado para evitar pérdidas de tiempo en clase:
* **Filtro rápido por clase (`A–F` y `TEST`):** Con un clic arriba ves solo tus grupos y alertas pendientes.
* **Vista directa de entregables + botón `[⬇️ PDF]`:** Junto a cada enlace de Google Drive/Docs tienes un botón `[⬇️ PDF]` para descargar una **copia congelada** (así el alumno no puede editar el documento después de la fecha límite).
* **Circuito de subsanación (`↩ Subsanar`):** Si un trabajo llega incompleto o con enlace mal compartido, pulsas `↩ Subsanar` eligiendo un motivo tipificado; el CEO lo corrige y te llega marcado como `[🔄 Subsanado (Revisar)]`.
* **Buzón HR confidencial (`DOC_2`):** Todo el claustro tiene acceso a los reportes de inactividad entre compañeros para intervenir discretamente en clase (el alumnado nunca ve quién reportó).
