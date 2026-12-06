# 🚀 Especificación EGM: Salto a la Fase II — Gamificación, Liga Aeroespacial y Mercado Brent

> **Contexto Base del Elefante:** [MARS-KET OS Architecture & Constraints](../../.agents/skills/marsket-elephant/SKILL.md)  
> **Documento Relacionado:** [Catálogo Oficial de Logros (40)](./catalogo_logros_marsket_draft.md)  
> **Estado:** `Aprobado EGM (Listo para presentar al Claustro — 0 % código)`  
> **Fecha:** `2026-12-06`

---

# PARTE I · PROPUESTA PARA EL CLAUSTRO

> **Mini-glosario rápido:**  
> - **`€v` (Euros Virtuales):** Moneda simulada de cada empresa para comprar materiales, pagar campañas y recibir premios en la app (sin dinero real).  
> - **`LYE`:** Asignatura *Laboratorios y Emprendimiento* (evaluación transversal de taller y empresa).  
> - **`AEE`:** *Agencia Espacial Escolar* (órgano simulado de Coordinación que supervisa seguridad, sanciones y eventos de mercado).  
> - **`E = Altura (mm) / Coste (€v)`:** Índice de eficiencia del cohete calculado dividiendo la altura verificada en milímetros entre el coste del prototipo en euros virtuales.

---

## 1. Resumen Ejecutivo

El salto a la **Fase II (I+D y Prototipado Aeroespacial)** añade una capa de gamificación y mercado diseñada para **motivar por igual a los 5 departamentos de cada startup** (`CEO`, `Técnico`, `Finanzas`, `Operaciones e IA`, `Marketing`) y dar peso real a las **6 materias evaluadoras** (`FyQ`, `LYE`, `Lengua`, `Economía`, `Matemáticas` e `Inglés`), **sin alterar en ningún caso la nota académica oficial (LOMLOE)**.

- **Separación estricta:** La Liga, las medallas y los dividendos en `€v` nunca suman ni restan decimales en el boletín de notas.
- **Interruptores individuales por módulo (3 estados):** En Coordinación, cada novedad (**Medallas**, **Cartas**, **Liga** y **Petróleo Brent**) se activa o desactiva de forma independiente con **3 posiciones**: **`🔴 Apagado`** · **`🧪 Solo TEST`** (`TEST-0000` / `TEST-1111`) · **`🟢 Activo (A–F)`**.
- **Privacidad total de menores (RGPD):** Cero campos de texto libre para alumnos; en público (*Órbita.*) solo aparecen nombres de startup, logos y métricas agregadas, nunca nombres personales.

---

## 2. Verificación de `E` y Banco de Pruebas

Para que la competición técnica sea justa entre las 6 clases (`A`–`F`), ningún ensayo de vuelo entra en la Liga ni desbloquea medallas hasta ser verificado por el profesorado o Coordinación:
- **Verificación en 1 clic:** El docente valida el ensayo y la altura oficial alcanzada desde su panel.
- **Aviso obligatorio sobre el vídeo:** La app mostrará un banner permanente aclarando que **el enlace de vídeo en Google Drive sigue siendo opcional para el trámite normal**, pero **obligatorio para que `E` sea válida en cálculos oficiales de Liga y medallas**.
- **Tope de vuelos verificables por fase:** Para evitar saturar al profesorado con decenas de vídeos repetidos, cada empresa tendrá un cupo puntuable de **`3–10` vuelos en Fase II** y **`2–6` vuelos en Fase III**.
- **Datos científicos de precisión (para logros de FyQ / Operaciones):**
  - *Estequiometría:* gramos de bicarbonato (`NaHCO₃`), `ml` de ácido y `%` de concentración (desviación `<= ±10 %`).
  - *Trigonometría:* dos mediciones angulares (`h1` y `h2`) con desviación `< 5 %` (la app sugiere el cálculo y el docente valida en 1 clic).

---

## 3. Liga Aeroespacial (Índice Global de Empresa `0–100`) y Dividendos

La Liga pasa a medir un **Índice Global de Empresa (`0–100` puntos)** compuesto por **5 bloques con pesos ajustables por Coordinación** (propuesta orientativa para acordar en el Claustro: **25 % / 20 % / 20 % / 15 % / 20 %**):

| Bloque | Peso propuesto | Qué mide | Reglas de equilibrio y control |
| :--- | :---: | :--- | :--- |
| **1. Técnico** (`FyQ / TEC`) | **25 %** | • **15 %** Mejor eficiencia `E` verificada con vídeo<br>• **10 %** Altura máxima verificada | Normalizado respecto al mejor registro de **toda la promoción** (excl. `TEST`). Exige BOM montado (`> 0 €v`) y coste mínimo de prototipo validado para evitar `E` irreales. |
| **2. Económico y Comercial** (`ECO / FIN / ING`) | **20 %** | • **8 %** Contratos completados<br>• **7 %** Nivel de **Sponsor en Micro-Pitch (`Inglés`)**<br>• **5 %** Liquidez / solidez en `€v` | **Escala Micro-Pitch:** `ORO` (`500 €v`) > `PLATA` (`400 €v`) > `BRONCE` (`250 €v`) > `COBRE` (`150 €v`) > `COLABORADOR` (`100 €v`) > `Sin sponsor` (`0 pt`). En liquidez se aplica techo (ej. `>= 1.000 €v` = `100 %`) para no premiar acumular sin construir. |
| **3. Calidad Académica** *(6 asignaturas)* | **20 %** | • **Media parcial ponderada de los entregables ya evaluados** | Reutiliza automáticamente los pesos oficiales del Acta (`LYE 40 % · FYQ 25 % · LEN 15 % · ECO 10 % · MAT 5 % · ING 5 %`), renormalizando si una materia aún no ha corregido. **Flujo 100 % unidireccional:** la nota académica impulsa la Liga, nunca al revés; en *Órbita.* jamás se muestran notas numéricas individuales. |
| **4. Marca y Comunicación** (`MKT / LEN`) | **15 %** | • **8 %** Acciones publicitarias valoradas por el docente<br>• **4 %** Noticias publicadas en *Órbita.* (`Lengua`)<br>• **3 %** Lecturas en *Órbita.* (incidencia suave) | **Carga mínima docente:** Al aprobar la publicación, parte con **nota base `6 pt`** y el docente dispone de **3 botones en 1 clic** (*Básica 4 / Destacada 8 / Excelente 10*). En lecturas, solo cuentan **artículos distintos leídos** con techo por fase. |
| **5. Cultura e Innovación** (`OPS / Equipo`) | **20 %** | • **8 %** Medallas descubiertas<br>• **5 %** Puntualidad documental (en plazo)<br>• **4 %** Usos de IA registrados<br>• **3 %** Economía circular B2B | **Usos de IA:** Validación automática si el enlace de Drive es válido y único por empresa, con botón docente de *Anular* por excepción + techo por fase.<br>**Economía circular:** La 2.ª y 3.ª operación puntúan de forma decreciente (y Coordinación ya supervisa los precios al aprobar cada venta). |

### Penalización escalonada por sanciones (AEE y contratos)
Alineada con los tramos reales de gravedad de la Agencia Espacial Escolar y las penalizaciones económicas de contratos (`co.contracts` con estado `NO_CUMPLIDO`), mapeadas **por importe**:
- **Falta Leve (`< 100 €v`, p. ej. `-10 €v` AEE o contrato menor):** **`-1 pt`** en el Índice Global.
- **Falta Moderada (`100–199 €v`, p. ej. `-100 €v` AEE o penalización de contrato):** **`-3 pt`** en el Índice Global.
- **Falta Grave (`>= 200 €v`):** **`-6 pt`** en el Índice Global.
*(Con tope acumulado de `-15 pt`, y restauración automática si Coordinación retira una sanción).*

### Dividendos al cierre de Fase II (Tope `100 €v`)
- El reparto se realiza **estrictamente por posición en la clasificación de la Liga (`IGE`)** (con vistas por clase `A`–`F` y global de promoción); la mejor `E` verificada se utiliza únicamente como criterio de desempate en caso de igualdad exacta.
- **Tope máximo:** `100 €v` por empresa (escala editable en Coordinación, p. ej. `1.º +100 €v`, `2.º +65 €v`, `3.º +35 €v`).

### Ubicación en la App: Rediseño de Contratos & Sponsors (3 Sub-pestañas)
Para evitar añadir botones nuevos a la barra del móvil y eliminar el scroll largo de la pantalla actual, la pestaña de Contratos se reorganiza en **3 sub-pestañas limpias**:
1. **`🤝 Contratos`:** acceso directo a las licitaciones de la fase activa y resumen compacto de caja/cumplimiento.
2. **`🥇 Sponsors & Dividendos`:** nivel de Micro-Pitch en Inglés (`ORO`–`COLABORADOR`), su impacto en el `IGE (7 %)`, escala de patrocinios y dividendos de Liga recibidos.
3. **`🏆 Clasificación`** *(visible solo si el interruptor de Liga está activo para esa empresa)*: parrilla estilo F1 con filtro *Mi Clase* / *Promoción*, `IGE`, nivel (`Acero/Cian/Oro/Élite`), `E`, altura récord y clic en cualquier empresa para abrir el **Anverso ilustrado de su carta** (sin reverso).

---

## 4. Cartas Coleccionables (Estilo F1 / Cyberpunk · 4 Niveles + Reverso Privado)

Cada startup tendrá su **Carta Coleccionable** en la **Sala de Mando** y en la sección **Quién es quién** de *Órbita.*:
- **Anverso (público en *Órbita.* y privado en Sala de Mando):**
  - **Identidad de marca:** Logo oficial (`co.logo`) y eslogan aprobado (`co.slogan`) de la empresa.
  - **Cabecera y datos de vuelo:** Solo el nombre de la startup centrado en la cabecera (sin `#pos` ni `CLASE`), puntuación global (`IGE 0–100`), mejor `E` verificada y altura récord.
  - **5 barras de departamento (`0–99`) con color dinámico por tramos y privacidad Opción A:** `0–44` Rojo/Ámbar (alerta), `45–64` Azul Cian (orbital), `65–84` Verde Esmeralda (sólido) y `85–99` Oro (élite). *(La propia empresa y el claustro ven el valor exacto; los rivales y *Órbita.* ven las barras redondeadas en tramos de 5 y el bloque académico solo entra en público a partir de `>= 2` asignaturas corregidas para impedir deducir notas ajenas).*
  - **Pie:** Contador numérico de medallas descubiertas sobre las activas (`🏅 X / N_activas`) y nivel (`N1/4`–`N4/4`).
- **4 Niveles dinámicos de marco/color (Regla estricta de Equilibrio de Equipo, sin exenciones):** La carta sube o baja en vivo según el `IGE` global **y** el valor mínimo de las 5 barras (evitando abandonar ningún rol):
  - **N1 · Acero (Prototipo):** `IGE < 55` (sin mínimo por rol).
  - **N2 · Cian (Orbital):** `IGE >= 55` y las 5 barras `>= 45`.
  - **N3 · Oro (Élite):** `IGE >= 72` y las 5 barras `>= 58`.
  - **N4 · Élite (Rojo Neón):** `IGE >= 86` y las 5 barras `>= 72`.
  - *Aviso táctico interno:* Si una empresa alcanza el `IGE` de un nivel superior pero un departamento frena el ascenso, la Sala de Mando muestra un aviso discreto (`🔒 ORO retenido: sube MKT a >= 58`); en *Órbita.* este aviso se oculta.
- **Base gráfica ilustrada (Nano Banana) + Datos vivos superpuestos:** La app utiliza **4 plantillas base ilustradas** (Anverso + Reverso para *Acero*, *Cian*, *Oro* y *Élite*, guardadas en `assets/cards/*.webp` sin texto fijo) con acabado F1 / fibra de carbono, sobre las que se superponen en vivo los datos actualizados de cada startup (tanto en pantalla como en la lámina imprimible A4 apaisada `window.print()`).
- **Reverso privado (Vitrina de Medallas) + Descarga en PDF (sin botones extra en clasificación):**
  - Desde la **Clasificación** (y *Órbita.*), todas las empresas consultan únicamente el **Anverso** de cualquier startup (sin ningún botón de giro ni indicio de reverso).
  - El **Reverso** muestra **únicamente las insignias de las medallas logradas (sin texto ni descripción)** en una **cuadrícula adaptativa** (`4` / `5` / `7` columnas) para que quepan sin desbordar hasta las **`40 / 40`** insignias; en pantalla, la carta se gira **pulsando directamente sobre ella** (o con el botón de giro) y **al pulsar sobre cualquier medalla** se abre su ficha con **la insignia ampliada en grande** (para apreciar los detalles de `assets/medals/`), su nombre, explicación y la fecha en que la consiguieron (`earnedAt`). Tanto el reverso como el botón **`[📄 Descargar Carta (PDF)]`** (lámina A4 apaisada con anverso + reverso) **solo se abren al pulsar sobre el logo de la propia empresa** en su interfaz (Sala de Mando) o desde el panel del Claustro/Coordinación, evitando así que otras startups descubran medallas ocultas.

### Regla cerrada de las 5 barras (`0–99`)
Cada barra parte de una **base de `35` puntos** (`35 + 64 × mérito + 3 pt por cada medalla de ese rol`, tope `99`), **derivada directamente de los mismos sub-indicadores que alimentan el `IGE`** para mantener coherencia total entre la carta y la Liga:
- **`CEO`:** `25 %` entregables de Dirección/Lengua + `75 %` puntualidad en entregas, aprobados a la primera, contratos cumplidos y cero sanciones (descontando según gravedad leve/moderada/grave).
- **`TEC`:** `25 %` entregables de `FyQ` / `Matemáticas` + `75 %` mejor `E` verificada, altura récord verificada, constancia en vuelos (`3–10` en F2) e I+D.
- **`FIN`:** `25 %` entregables de `Economía` + `75 %` liquidez en `€v`, nivel de sponsor en Micro-Pitch (`Inglés`) y compras eficientes.
- **`OPS`:** `25 %` entregables de Taller / Diario de Vuelo (`FyQ` / `LYE`) + `75 %` órdenes de taller sin rechazos, usos de IA validados y Hoja de Taller.
- **`MKT`:** `25 %` entregables de Marca / Comunicación (`LYE` / `Lengua`) + `75 %` nota docente de campañas (`4/6/8/10`), publicaciones y lecturas en *Órbita.*.

---

## 5. Catálogo de 40 Medallas 100 % Ocultas (`???`) + Radar de Progreso

- **Sorpresa total:** Las **40 medallas** ([catalogo_logros_marsket_draft.md](./catalogo_logros_marsket_draft.md)) estarán **todas ocultas (`???`)** hasta que cada empresa las desbloquee de forma natural, evitando que repitan acciones solo por conseguir premios.
- **Medallas repetibles:** Las que pueden ganarse varias veces se muestran como una insignia única con estrellas acumulativas.
- **Radar de progreso sin spoilers:** Para mantener la motivación si pasan días sin desbloquear ninguna, cuando una empresa supere el **`70 %`** de un hito activo, la medalla oculta mostrará un pulso visual de **«Señal detectada en [Departamento]»** sin revelar qué condición exacta es.
- **Denominador dinámico (solo medallas activas `N_activas`):** Las medallas ligadas a funcionalidades aún no implementadas o cuyo interruptor esté apagado en Coordinación (p. ej. *Petróleo Brent*, *Bolsa IPO*, *Quiniela* o *Final*) **no se cuentan, no se evalúan ni disparan el radar** hasta que su módulo se active. Tanto el contador de las cartas (`🏅 X / N_activas`) como el cálculo del **`8 %` de medallas en el `IGE`** dividen siempre entre `N_activas` para no penalizar ni confundir al alumnado.

---

## 6. Índice Energético Brent (Petróleo) + Eventos AEE

- **Cotización real con control escolar:** Coordinación dispone de un botón exclusivo **`[🔄 Consultar Brent]`** (nunca disparado por el alumnado para evitar cuelgues en clase) con respaldo manual e histórico ligero (`config.brent.history`).
- **Interruptor ON/OFF y Base `0 %`:** Coordinación puede activar o desactivar la variación de precios en cualquier momento. Al activarse, se toma como **Base `0 %`** (precio oficial del catálogo) la **cotización real del barril de ese día** (editable a mano si Coordinación desea ajustarla).
- **Dos modos disponibles en Coordinación:**
  1. **Modo A — Oscilación acotada (`±15 %`, activo por defecto):** Evita subidas o bajadas extremas que desajusten los presupuestos. *(En este modo, `FIN_01` se desbloquea ahorrando `>= 10 %` sobre el máximo de la fase; en modo `100 %`, con `>= 15 %`; `SEC_03` exige `>= 3` sesiones L/X/V previas).*
  2. **Modo B — Variación `100 %` proporcional:** Traslada íntegramente la variación porcentual del barril al catálogo.
- **Alcance global en B2C:** Afecta a **todo el catálogo oficial B2C** con precios redondeados a **enteros `€v` (mín. `1 €v`)**; nunca altera artículos a medida (`CUST-`/I+D), compras B2B de segunda mano ni órdenes ya congeladas.
- **Actualización Lunes, Miércoles y Viernes (`08:00` `Europe/Madrid`) + Reserva `72h`:** Para garantizar equidad entre clases, los precios del catálogo solo se actualizan **lunes, miércoles y viernes a las `08:00`**. Además, al enviar una orden a Finanzas (`CREATE_B2C_ORDER`), **el precio queda congelado durante `72 horas`** (máx. `2` pedidos pendientes bloqueados por empresa); si caducan las `72h` antes de aprobar Finanzas, se actualiza automáticamente al precio Brent vigente (`APPROVE_B2C_ORDER`).
- **Visibilidad para el alumnado:** **Píldora compacta** en **Catálogo** y **Finanzas** (`🛢️ Brent +X % · L/X/V · 🔒 72h`) que al pulsar abre el modal con la gráfica histórica, más bloque informativo fijo en ***Órbita.***.

---

## 7. Conexión con «Órbita.» y Pistas Tácticas Selectivas

- **Resumen semanal en *Órbita.*:** Botón de 1 clic **`📰 Generar borrador semanal`** en Coordinación que rellena automáticamente un borrador Zero-PII editable (Top 5 `IGE`, récord de altura, vuelos verificados y Brent) antes de publicarlo en `MARS-KET 2.0`.
- **Puente `Lengua` + `Marketing` ➔ *Órbita.*:** Vinculación de entregables de Lengua y acciones publicitarias de Marketing con Coordinación para su publicación y valoración.
- **Pistas Tácticas selectivas (sin spoilers):** Durante la Fase II aparecerán solo **algunas tarjetas breves de 1 línea** orientadas a recordar acciones útiles del departamento:
  - *Marketing:* **«Lanza una acción publicitaria para aumentar la visibilidad de tu empresa.»**
  - *Técnico:* **«Registra tu primer lanzamiento con vídeo para validar tu eficiencia `E` en la Liga.»**
  - *Finanzas:* **«Revisa la evolución del Índice Brent antes de autorizar nuevas compras.»**
  - *CEO:* **«Vigila los plazos de entrega para mantener a cero las sanciones.»**

---

## 8. Reglas de Arbitraje y Carga Real del Profesorado

- **¿Qué pasa si hay empate en los dividendos (`100 €v`)?** Se desempata por mejor `E` verificada (o, si persiste el empate, se reparte el tramo a partes iguales).
- **¿Qué pasa si un equipo lanza sin vídeo?** El ensayo sirve para su aprendizaje y Diario de Vuelo, pero no puntúa en la Liga ni desbloquea medallas hasta que adjunte vídeo y se verifique.
- **¿Por qué hay medallas "robables"?** Representan récords vivos de la promoción (como el récord de altura absoluta): si otro equipo lo supera, hereda el título hasta el siguiente lanzamiento.
- **Carga real para el Claustro:** La Bitácora IA se valida sola (salvo anulación puntual), las ideas de Marketing parten con `6 pt` y 3 botones en 1 clic, y la verificación de `E` es 1 clic con tope de `3–10` vuelos en Fase II (`2–6` en Fase III).

---

## 9. Checklist de Decisiones para el Claustro (5 minutos)

| Tema a aprobar | Opciones | Propuesta por defecto |
| :--- | :--- | :--- |
| **1. Pesos de los 5 bloques (IGE)** | Ajustar porcentajes de la Liga y escala de sanciones | `25 %` Técnico · `20 %` Econ/Comercial · `20 %` Académica · `15 %` Marca · `20 %` Cultura/Medallas (`8 %`) · Sanciones `-1 / -3 / -6 pt` |
| **2. Escala de dividendos** | Reparto respetando tope `100 €v` | `1.º +100 €v` · `2.º +65 €v` · `3.º +35 €v` por clase (`A–F`) |
| **3. Modo del Índice Brent** | `±15 %` acotado vs. `100 %` proporcional (con ON/OFF y L/X/V) | `±15 %` acotado |
| **4. Cartas (4 niveles + reverso)** | Validar 4 niveles (`Acero/Cian/Oro/Élite`), equilibrio de equipo, reverso privado y fórmula `25 %` académico / `75 %` operativo | Propuesta de la Sección 4 |
| **5. Quién ajusta la nota de MKT** | Coordinación, Lengua o `LYE` (sobre base `6 pt` + 3 botones) | Coordinación / Lengua |

---

# PARTE II · ANEXO TÉCNICO PARA DESARROLLO (Solo equipo técnico)

> Esta sección conserva las siglas, estructuras de estado y salvaguardas de arquitectura para el equipo de desarrollo (`@orchestrator` / `@builder`) una vez el Claustro apruebe la Parte I. La estrategia de despliegue (todo junto o escalonado) se decidirá al iniciar la implementación.

- **Módulos implicados:**
  - `js/config.js`: `ACHIEVEMENTS_DEF` (40 logros, manteniendo `CEO_02` y `SEC_04` como logros de empresa según decisión de Coordinación, y `TEC_*` para evitar colisión con `ING`), cada uno con **`requiresFeature`** (`null | 'league' | 'brent' | 'stockMarket' | 'marketEvents' | 'quiniela' | 'final'`) y el helper único **`getActiveAchievementsDef(config, company)`** que filtra en cliente y servidor solo los logros cuyas funciones estén implementadas y activas (`N_activas`); `SPONSOR_TIERS_DEF` (5 escalones oficiales `100..20`), pesos por defecto de `IGE`, cupos de vuelos (`3–10` F2, `2–6` F3) y pistas tácticas selectivas.
  - `js/state.js`: `state.migrate()` para `co.achievements`, `flightTests[].verifiedAt`, `flightTests[].verifiedBy`, `flightTests[].heightVerifiedMm`, `returnCount` por entregable (`CEO_03`), `firstDeliveredAt`, `config.brent`, `config.leagueWeights` y `config.featureFlags = { medals: 'off', cards: 'off', league: 'off', brent: 'off' }` (`'off' | 'test' | 'all'`, editable exclusivamente desde Coordinación).
  - `api/db.php` & `api/index.php`:
    - **Aislamiento SQLite (150 alumnos):** Tabla independiente `orbita_reads` con `INSERT OR IGNORE` por `(article_id, company_id, role)` sin mutar el blob principal `state` (evita tormentas `409` y `SQLITE_BUSY`).
    - **Cálculo derivado:** `IGE` (`0–100`) y las 5 barras `0–99` se calculan en lectura (o caché corta de 30–60 s), sin persistir `co.leagueStats` en cada escritura. Para el bloque *Calidad Académica (`20 %`)* se lee `config.subjectWeights` y `co.grades` renormalizando sobre materias ya evaluadas; las sanciones mapean `co.sanctions` por importe (`-10/-100/-200 €v` ➔ `-1/-3/-6 pt`) excluyendo `revokedSanctionIds`. `sanitizeStateForClient()` garantiza que nunca se filtren notas académicas crudas en payloads públicos de *Órbita.*.
    - **Logros exclusivos/robables (`EXC_01`–`EXC_05`):** Evaluados atómicamente en PHP dentro de `BEGIN IMMEDIATE` en los endpoints específicos (`VERIFY_FLIGHT`, `PUBLISH_ORBITA`, `APPROVE_SPONSOR`), guardando `recordHistory` para `EXC_02`.
    - **Zona horaria oficial:** Ventanas temporales (`SEC_01`, `SEC_05`, `SEC_06`, `GLB_07`) evaluadas exclusivamente en servidor PHP con `DateTimeZone('Europe/Madrid')`, nunca con `timestamp` o `lastLogin` del cliente.
    - **Brent L/X/V + Lock `72h`:** Tabla `brent_history` con `brent_fetch_lock` y timeout `<= 3s` (conservando último valor válido si falla API), refresco efectivo de catálogo solo Lunes/Miércoles/Viernes (Europe/Madrid) y congelación `lockedPriceEv` + `priceLockUntil` (`+72h`) al crear la orden hacia Finanzas.
    - **Radar `>= 70 %` sin fugas:** La proximidad de medallas `???` se calcula/enmascara en `sanitizeStateForClient()` devolviendo solo `{ dept, near: true }` sin exponer umbrales ni reglas en el JSON cliente.
    - **Anti-farming `bitacora_ia`:** Unicidad de enlace Drive normalizado por empresa (`UNIQUE(company_id, url_normalizada)`), validación automática + botón docente de invalidación.
  - `js/ui-empresa-*.js`, `js/ui-orbita.js`, `js/ui-docente-*.js`: Carta de 4 niveles (`Acero/Cian/Oro/Élite`) sobre bases ilustradas (`assets/cards/`) con `co.logo` + `co.slogan` aprobados (`brandApproval`) y barras dinámicas por tramos; en Clasificación y *Órbita.* solo se muestra el Anverso (sin botón de giro), mientras que pulsar el logo de la propia empresa en su interfaz (o en panel docente) abre su Carta Completa con giro directo pulsando la carta, Reverso privado (cuadrícula adaptativa hasta `40/40`) y exportación PDF (anverso + reverso); en `sanitizeStateForClient()` (`api/index.php`), omitir el detalle de `co.achievements` para startups ajenas y vista pública de *Órbita.*, exponiendo únicamente `medalsCount`. Además: tablero IGE, banner vídeo `E`, selector ON/OFF + modo Brent y botones rápidos `4 / 6(base) / 8 / 10` en MKT.

---

### Plan de Acción Aprobado (Listo para Bloque 1 en nueva conversación)

> **Regla de arranque:** Todo se construye y prueba primero en `TEST-0000` y `TEST-1111` antes de activarlo para las clases `A`–`F`.

1. **Bloque 0 · Activos Gráficos (`✅ COMPLETADO`)**
   - Las 8 bases ilustradas estilo F1/Cyberpunk ya están guardadas en `assets/cards/`: `card-t1-front.jpg`/`back.jpg` (*Acero*), `card-t2-front.jpg`/`back.jpg` (*Cian*), `card-t3-front.jpg`/`back.jpg` (*Oro*) y `card-t4-front.jpg`/`back.jpg` (*Élite*), más `logo.png` (`MARS-KET 2.0`). *(Al desplegar en producción conviene optimizar/convertir a `.webp` ligero junto con los 15 PNG de `assets/medals/`)*.
   - Las **40 medallas reales** ya existen en `assets/medals/` (`25` SVG + `15` PNG + `SECRET_LOCKED.svg`).

### Maquetación Exacta de Cartas (Proporción `3:4` sobre `assets/cards/`)
- **Anverso (Público en Clasificación / *Órbita.*):**
  - Cabecera (`top:10.1%; left:19%; right:19%; height:4.3%`): **solo nombre de startup centrado** (sin `#pos` ni `CLASE`).
  - Logo (`top:17.6%; left:19%; width:25.8%; height:18.6%`) + Hexágono IGE (`top:17.4%; left:56.8%; width:23.4%; height:19%`: número grande + `IGE · ACERO/CIAN/ORO/ÉLITE`).
  - Eslogan (`top:39.2%; left:16.5%; right:16.5%; height:4.2%`) + Telemetría `Eficiencia E` (`top:46.2%; left:16.5%; width:31.8%; height:10.2%`) y `Altura Récord` (`top:46.2%; left:51.7%; width:31.8%; height:10.2%`).
  - Panel 5 barras (`top:60.2%; left:17.5%; right:17.5%; height:23.6%`) + Pie (`top:85.7%; left:18.5%; right:18.5%; height:5.2%`: `🏅 X / N_activas` · `logo.png` centrado · `N1/4`–`N4/4`).
- **Reverso (Privado al pulsar el logo propio / Docente):**
  - Cabecera (`top:10.4%; left:16.5%; right:16.5%; height:7.2%`): mini-logo + nombre centrado (sin `VITRINA`).
  - Panel central (`top:22.2%; left:16.5%; right:16.5%; height:54.8%`): título `VITRINA` + `🔒 Privado` (sin texto inferior ni «pulsa una»); cuadrícula adaptativa según total (`<=12`: `grid-cols-4`, `13–25`: `grid-cols-5`, `26–40`: `grid-cols-7`). En pantalla, clic fuera de medallas gira la carta 3D; clic en una medalla abre modal ampliado (`160 px`) con nombre, hito y `earnedAt`.
  - Pie (`top:81.8%; left:16.5%; right:16.5%; height:6.6%`): `🏅 X / N_activas` · `logo.png` centrado · `CLASE X`.

2. **Bloque 1 · Cimientos, Interruptores, Verificación `E` y Motor de 40 Medallas**
   - **Activos y Despliegue (`assets/cards/`, `assets/medals/`, `tools/deploy-cdmon.mjs`, `sw.js`, `index.html`, `tools/audit-integrity.mjs`):** Optimizar/convertir a **`.webp` ligero** las 8 bases de `assets/cards/` y los 15 PNG de `assets/medals/`; añadir `js/gamification.js`, `assets/cards/*` y `assets/medals/*` al script de despliegue CDMON y al Service Worker.
   - **Servidor (`api/db.php`, `api/index.php`):** tabla `orbita_reads`, `recordHistory`, endpoint atómico `VERIFY_FLIGHT` (cupos `3–10` F2 / `2–6` F3, desviación estequiométrica `<= ±10 %` y trigonométrica `< 5 %`), evaluación atómica de logros (`co.achievements` con hora `Europe/Madrid` y robables `EXC_*` en `BEGIN IMMEDIATE`), y blindaje en `sanitizeStateForClient()` pasando `$viewerCompanyId` + `ETag` aislado por empresa (oculta detalle de medallas a startups ajenas y *Órbita.*, enviando solo `medalsCount` y radar `{ dept, near: true }`).
   - **Estado y Módulo Dedicado (`js/config.js`, `js/state.js`, `js/gamification.js`):** `ACHIEVEMENTS_DEF` (40 con `requiresFeature` y `getActiveAchievementsDef()` para `N_activas`), `SPONSOR_TIERS_DEF` (6), `state.migrate()` (`verifiedAt`, `heightVerifiedMm`, `returnCount`, `achievements`, `config.featureFlags`), y panel de 4 interruptores (`off / test / all`) en Coordinación.
   - **UI:** Verificación de `E` en 1 clic para docentes (`js/ui-docente-eval.js` L3116), banner permanente sobre el vídeo de `E`, y puente `LEN` / `MKT` ➔ *Órbita.* con nota rápida `4 / 6(base) / 8 / 10`.

3. **Bloque 2 · Liga Aeroespacial (`IGE`), Cartas 4 Niveles, Reverso Privado y PDF**
   - **Motor único derivado en servidor (`api/gamification.php` -> `computeCompanyCardMetricsServer`):** calcula el `IGE (0–100)` con sanciones + contratos `NO_CUMPLIDO` mapeados por importe (`<100 = -1`, `100–199 = -3`, `>=200 = -6`, tope `-15 pt`), `8 %` sobre `N_activas`, media académica renormalizada por peso evaluado (`evalWeight`), las 5 barras `35–99` (derivadas de los sub-indicadores del `IGE` + `+3 pt`/medalla de rol) y el nivel `1–4` con Equilibrio de Equipo estricto. En público (rivales y `VIP-0000`) se aplica **Opción A**: barras en tramos de 5 y bloque académico oculto hasta `>= 2` asignaturas corregidas.
   - **UI (`js/ui-empresa-core.js`, `js/ui-core.js`, `js/ui-orbita.js`, `js/ui-docente-*.js`):** Rediseño de `viewContracts()` en **3 sub-pestañas limpias** (`🤝 Contratos` · `🥇 Sponsors & Dividendos` · `🏆 Clasificación` condicionada al flag `league`). En Clasificación y *Quién es quién* solo se muestra el Anverso al pulsar una startup (sin botón de giro); al pulsar el **logo propio (`#hud-mini-logo` en `js/ui-core.js`)** o desde el panel docente se abre la Carta Completa (girable pulsando sobre ella) con Reverso de **solo insignias** en cuadrícula adaptativa (`4/5/7`) y modal ampliado (`160 px`) al pulsar cada medalla + botón **`📄 Descargar Carta (PDF)`** (`window.print()` A4 apaisado con rutas absolutas `.webp`).
   - Botón 1-clic **`📰 Generar borrador semanal`** en Coordinación (*Órbita.*).

4. **Bloque 3 · Índice Energético Brent (Petróleo) y Dividendos de Cierre**
   - **Servidor (`api/index.php`, `api/gamification.php`):** histórico ligero `config.brent.history` + endpoint exclusivo de Coordinación `POST /api/brent/refresh` (respaldo manual, corte L/X/V `08:00` `Europe/Madrid`), acciones atómicas `CREATE_B2C_ORDER` / `APPROVE_B2C_ORDER` con `lockedPriceEv` + `priceLockUntil (+72h)` (máx. 2 pendientes, enteros `€v >= 1`, excl. `CUST-`, auto-actualización si caducan `72h`), disparadores `FIN_01` / `SEC_03`, y `POST /api/admin/distribute-dividends` (vista previa, idempotente `DIV-F2-<cid>` y foto congelada `phase2FinalIge`).
   - **UI:** Panel de Coordinación (ON/OFF, modo `±15 %` por defecto vs `100 %`, Base `0 %` editable, `[🔄 Consultar Brent]` y asistente de dividendos tope `100 €v`) + **píldora compacta Brent** en **Catálogo** y **Finanzas** (modal con gráfica al pulsar) + bloque fijo en ***Órbita.***.

5. **Validación Final y Despliegue CDMON**
   - Pruebas integrales en `TEST-0000` / `TEST-1111`, auditoría completa (`@qa-validator` con `node tools/audit-integrity.mjs`, `@feature-reviewer`, `@legal-privacy-auditor`, `@ui-ux-designer`, `@domain-auditor`, `@classroom-personas`), bump de versión en los 5 archivos y `git push origin main` hacia CDMON.
