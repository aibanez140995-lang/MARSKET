# 📈 Especificación EGM: Bolsa de Fase III — IPO, Duelos Quincenales y Cartera Opcional

> **Contexto Base del Elefante:** [MARS-KET OS Architecture & Constraints](../../.agents/skills/marsket-elephant/SKILL.md)  
> **Documentos Relacionados:** [Duelos Generales de Fase III](./duelos_generales_fase3_egm_draft.md) · [Salto a la Fase II](./salto_fase2_egm_draft.md) · [Catálogo Oficial de Logros](./catalogo_logros_marsket_draft.md)  
> **Estado:** `Diseño de Reglas Cerrado (Duelos Generales separados; pendiente elegir Opción A vs B tras Fase II — 0 % código)`  
> **Fecha:** `2026-12-06`

---

# PARTE I · PROPUESTA PARA EL CLAUSTRO

> **Mini-glosario rápido:**  
> - **`€v` (Euros Virtuales):** Moneda simulada de cada empresa para comprar materiales, pagar campañas y recibir premios en la app (sin dinero real).  
> - **IPO (*Initial Public Offering* / Salida a Bolsa):** Momento en que cada startup sale al mercado escolar con `1.000` acciones cuyo precio inicial refleja su rendimiento en Fase II.  
> - **AEE:** *Agencia Espacial Escolar* (órgano simulado de Coordinación que supervisa seguridad, sanciones y eventos macro de mercado).  
> - **Capitalización:** Valor total de la empresa en Bolsa (`Precio de la acción × 1.000 acciones`).

---

## 1. Principios Irrenunciables (Heredados de Fase II)

- **0 % impacto en la nota LOMLOE:** La Bolsa es una herramienta de competición y aprendizaje económico; jamás suma ni resta decimales en el boletín de notas oficial.
- **Muro de seguridad con el taller (`saldo €v`):** La cotización de la acción **nunca toca ni pone en riesgo el presupuesto del cohete**. Una mala sesión bursátil no impide comprar materiales ni construir en FyQ.
- **Privacidad total de menores (RGPD / Zero-Text):** Cero campos de texto libre o comentarios entre alumnos; en público (*Órbita.*) solo aparecen nombres de startup, *ticker* (siglas) y cifras agregadas, nunca nombres personales ni notas académicas.
- **Interruptores independientes en Coordinación (`3 estados`):** Cada bloque se activa o desactiva por separado con **3 posiciones**: **`🔴 Apagado`** · **`🧪 Solo TEST`** (`TEST-0000` / `TEST-1111`) · **`🟢 Activo (A–F)`**. Los **Duelos Generales (`duels`)** operan con su propio interruptor independiente (ver [Duelos Generales de Fase III](./duelos_generales_fase3_egm_draft.md)); la Bolsa añade sus 3 interruptores:
  1. **Bolsa Base (`stockMarket`):** IPO + Cotización L/X/V (consume opcionalmente el puente de los Duelos Generales si `duels` está activo).
  2. **Eventos de Mercado AEE (`marketEvents`):** botones rápidos de noticias macro en Coordinación.
  3. **Cartera de Inversión entre Startups (`portfolio`):** Opción B, activable sobre la Bolsa Base si el Claustro decide dar el paso tras evaluar Fase II.

---

## 2. La Salida a Bolsa (IPO · «Toque de Campana»)

Para trabajar porcentajes, proporciones y capitalización de forma intuitiva en Matemáticas y Economía:
- **Capital fijo por startup:** Cada empresa sale a Bolsa con **`1.000` acciones** (`Capitalización = Precio de acción × 1.000`).
- **Precio base de salida (`10,00 €v / acción` = `10.000 €v`):** El **Precio IPO inicial** se calcula automáticamente a partir del `IGE` con el que cada empresa cierra la Fase II:
  - Una empresa media (`IGE = 50`) debuta exactamente en **`10,00 €v`**.
  - Una empresa líder (`IGE = 85`) debuta por encima de `10,00 €v` y desbloquea automáticamente la medalla **`CEO_04` · *Toque de Campana (IPO)***.
  - Una empresa rezagada (`IGE = 25`) debuta por debajo de `10,00 €v`, lo que le da mayor margen porcentual para remontar durante el primer mes.

---

## 3. Motor de Cotización y Ritmo del Parqué (Lunes, Miércoles y Viernes)

Para evitar que el alumnado entre de forma compulsiva todos los días y garantizar equidad entre clases con distinto horario, el parqué actualiza cotizaciones **Lunes, Miércoles y Viernes** (sincronizado con el Índice Brent) combinando **3 palancas transparentes** que CEO y Finanzas ven desglosadas:

1. **Fundamentales de la empresa (`70 %` del movimiento):**
   - Evolución de su `IGE` en Fase III (vuelos verificados dentro del cupo **`2–6` vuelos**, contratos completados y puntualidad documental).
   - **Castigo de mercado ante sanciones AEE:** una sanción leve/moderada/grave hace caer la acción (y rebota si Coordinación la retira).
2. **Reputación y Entorno (`20 %`):**
   - Publicaciones en *Órbita.* (entregables de Lengua y campañas de Marketing valoradas por el docente generan impulsos suaves de `+1 %` a `+3 %`).
   - Influencia suave del **Índice Brent** y de los **Eventos de Mercado AEE** (si su interruptor está activo).
3. **Puente desde Duelos Generales (`10 %` + bonos de corte):**
   - Si los Duelos Generales (`duels`) están activos, sus resultados de cierre de ventana se inyectan como impulso porcentual en la acción (**`+6 %` / `+2 %` / `0 %` / `-3 %`**), sin obligar a activar la Bolsa para disfrutar de los duelos.

> **Cinturón de seguridad (Cortafuegos):** Ninguna acción puede variar más de **`±8 %`** en una misma sesión ni caer por debajo de **`2,00 €v`** por acción (evita "quiebras" a cero que desmotiven al equipo).

---

## 4. Asimetría de Información (Roles + *Órbita.*)

- **CEO y Finanzas (Parqué en vivo):** Ven la gráfica de su acción, su capitalización actual, la variación `%` desde la IPO, el **motivo exacto** de la última subida/bajada y el marcador de su Duelo a 4.
- **Técnico, Operaciones y Marketing:** Ven únicamente el **resumen semanal publicado en *Órbita.*** (Top 5 de capitalización, mayores subidas de la semana y resultados de Duelos), fomentando que CEO y Finanzas informen al resto del equipo en clase.

---

## 5. Puente con Duelos Generales (32 Startups en 8 Divisiones de 4)

> **Separación oficial (`2026-12-20`):** Las reglas completas de emparejamiento, ventanas, puntuación híbrida (`ΔIGE + Bonus Temático`), desempates, ascensos/descensos, micro-primas AEE (`+50 / +25 / 0 / 0 €v`) e interfaz en la pestaña `Liga` viven ahora en su propia especificación independiente: **[Duelos Generales de Fase III](./duelos_generales_fase3_egm_draft.md)**.

- **Cohorte real de 32 startups:** se forman **8 grupos exactos de 4 startups** (`División 1` a `División 8`, de distintas clases `A–F`). Si en otro curso no fuese múltiplo de 4, se completa el grupo con un **«Índice AEE» virtual** (mediana de la promoción; excluye `TEST`).
- **3 ventanas quincenales flexibles:** `15-F`–`01-M` (*Desafío de Ingeniería y Taller*), `15-M`–`31-M` (*Desafío Comercial y de Gestión*) y `15-A`–`30-A` opcional (*Sprint Rumbo a la Final*, Fase IV).
- **Efecto exclusivo en la Bolsa cuando `stockMarket` está activo:**
  - **1.º:** **`+6 %`** en la acción *(además de la insignia `Duelo Ganado` y `+50 €v` de los Duelos Generales)*.
  - **2.º:** **`+2 %`** en la acción *(además de `+25 €v`)*.
  - **3.º:** **`0 %`**.
  - **4.º:** **`-3 %`** en la acción *(los Duelos Generales nunca restan `€v` de la caja del taller)*.
- **Idempotencia y cortafuegos del puente:** cada ajuste se registra con clave determinista **`DUEL_STOCK_<windowId>_<cid>`**, **no se aplica retroactivamente** si `stockMarket` estaba apagado al cerrar la ventana, y se suma en la sesión de cierre respetando el cortafuegos `±8 %` con aviso visual.
- **Duelos Bursátiles específicos:** quedan reservados como posible evolución futura si el Claustro quiere añadir un segundo circuito exclusivamente financiero tras validar la Bolsa Base.

---

## 6. Eventos de Mercado AEE (Módulo ON/OFF)

Módulo opcional con interruptor propio en Coordinación (`🔴 Apagado` / `🧪 Solo TEST` / `🟢 Activo A–F`) que ofrece **botones rápidos de noticias macroeconómicas** para dinamizar sesiones puntuales (p. ej. *Boom aeroespacial `+4 %`*, *Inspección de seguridad `-3 %`*, *Subida de demanda orbital `+2 %`*).

---

## 7. Inversión entre Empresas y Puente desde Dividendos de Fase II

*(Decisión abierta entre **Opción A** y **Opción B**: se elegirá tras evaluar cómo responde el alumnado durante la Fase II, sin necesidad de rehacer la Bolsa Base).*

| Modalidad | Cómo funciona | Reglas de control escolar |
| :--- | :--- | :--- |
| **Opción A · Solo Cotización + Duelos** | Las empresas compiten por hacer subir su propia acción con su trabajo real y los Duelos quincenales. No hay compraventa de acciones. | Cero pactos entre amigos y mínima carga cognitiva. |
| **Opción B · Cartera de Inversión (Puente Dividendos)** | Cada startup recibe un **Fondo de Inversión independiente** (separado de la caja del taller) financiado con:<br>• **Capital semilla base igual para todas** (p. ej. `200 €v`, para que nadie quede fuera)<br>• **+ Dividendos ganados al cierre de Fase II** (hasta `+100 €v` extra, saliendo con `300 €v` de poder inversor). | • Prohibido invertir en tu propia startup.<br>• Tope del **`40 %`** del fondo en una sola empresa (obliga a diversificar).<br>• Máximo **`2` operaciones por semana** (ejecución ciega al cierre L/X/V, desacoplada del volumen de compras entre amigos).<br>• Prohibida la compraventa el mismo día (*anti-especulación*). |

### Reparto de Dividendos al Cierre de Fase III
Al finalizar la Fase III, la Bolsa reparte un **dividendo final acotado** (p. ej. tope máximo de **`100 €v`** por empresa según su clasificación/capitalización final) que entra en la **caja del taller (`saldo €v`)** para afrontar la Fase IV y la Gran Final.

---

## 8. Conexión con Medallas y Carta Coleccionable

- **`CEO_04` (*Toque de Campana · IPO*):** debutar por encima de `10,00 €v` en la salida a Bolsa.
- **`GLB_09` (*Unicornio de Aula · IPO*):** alcanzar la máxima valoración bursátil de su clase (`A–F`) durante la Fase III.
- **Carta Coleccionable:** incorpora el valor actual de la acción y acumula las insignias de **`Duelo Ganado`** (que alimentarán la *Línea de Vida* en Fase IV).

---

# PARTE II · ANEXO TÉCNICO (Estrategia en 2 Tiempos y los 4 «Enchufes» en Fase II)

> **Estrategia de desarrollo recomendada:** Implementar y validar primero la **Fase II** completa en producción (`TEST` ➔ `A–F`). Con el feedback real del aula, elegir **Opción A o B** y construir la **Fase III** conectándola sin fricciones a **4 puntos de extensión («enchufes»)** dejados preparados durante la Fase II:

1. **Interruptores modulares (`config.featureFlags`):**
   - La estructura `config.featureFlags` creada en Fase II (`medals`, `cards`, `league`, `brent` en `'off' | 'test' | 'all'`) se diseña extensible para añadir en Fase III `duels` (independiente), `stockMarket`, `marketEvents` y `portfolio` con el mismo componente de Coordinación.
2. **Motor único y derivado de `IGE` (`computeCompanyCardMetricsServer`):**
   - El cálculo del `IGE (0–100)` vive en una función pura reutilizable en servidor; en Fase III, la Bolsa consume el `phase2FinalIge` congelado al cierre de Fase II para fijar el precio IPO sin recalcular retroactivamente.
3. **Reloj compartido Lunes / Miércoles / Viernes (`Europe/Madrid`):**
   - El mecanismo de corte de sesiones L/X/V implantado en servidor (`api/index.php` + SQLite) para el Índice Brent sirve de reloj único para el cierre de sesiones bursátiles en Fase III.
4. **Historial de Dividendos (`dividendHistory`) y `requiresFeature` en Medallas/Carta:**
   - Al cerrar la Fase II se registra de forma explícita el dividendo en `€v` asignado a cada startup (`dividendHistory.phase2`), listo para alimentar automáticamente el **Fondo de Inversión** si se activa la Opción B.
   - Los logros `CEO_04` y `GLB_09` mantienen `requiresFeature: 'stockMarket'` (excluidos del denominador `N_activas` y del radar hasta activar la Bolsa), y el esquema de Carta reserva el hueco para insignias de *Duelo Ganado*.
