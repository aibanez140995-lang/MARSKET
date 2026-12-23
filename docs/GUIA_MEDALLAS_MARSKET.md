# 🏅 Guía Oficial de las 40 Medallas — MARS-KET OS

> [!IMPORTANT]
> **Documento confidencial de referencia docente.** Las medallas permanecen **ocultas** para el alumnado hasta que su startup las desbloquea. Existen **40 medallas en total**: **34 operativas** en la versión actual (`v2.0.132`) y **6 reservadas** para módulos de Fases III–V.

---

## 1. Cómo y cuándo se activa el sistema (Panel de Coordinación)

Desde **Coordinación → 🚀 Gamificación → Control, Brent y Dividendos**, el profesorado controla cuándo entran en vigor las medallas:

1. **Interruptor `40 Medallas Ocultas`:**
   - **`Apagado`** *(por defecto)*: no se evalúan ni se muestran medallas.
   - **`🧪 Solo TEST`**: activado únicamente para las empresas de prueba (`TEST-0000` y `TEST-1111`).
   - **`🌍 Todas las clases`**: activado para todas las startups del curso (y empresas `TEST`).
2. **Selector `Vigente desde (Fase I–IV)`** *(por defecto **`Fase II`**)*:
   - Filtra por fase las medallas ligadas a **entregables** (`CEO_03`), **puntualidad de cierre** (`CEO_01`), **bitácora IA** (`OPS_03`) y **vuelos** (`GLB_01`–`GLB_06`, `TEC_01`, `OPS_01`, `SEC_02`, `EXC_01`–`EXC_03`).
   - *Nota técnica:* los vuelos de prueba registrados con fase `I` se normalizan automáticamente a `II`.
   - **Efecto retroactivo** al activar el interruptor o al pulsar **`🔄 Recalcular Medallas`**: las medallas de acción e hito (`MKT_01`, `MKT_02`, `MKT_04`, `EXC_04`, `EXC_05`, `OPS_02`, `TEC_03`, `GLB_08`, `TEC_02`, `CEO_02`) y `GLB_10` (Fases I+II+III completas) se evalúan sobre todo el histórico ya acumulado por la empresa.
3. **Módulos complementarios (`N_activas` dinámico):**
   - **`31` medallas base** activas en cuanto se enciende `40 Medallas Ocultas`.
   - **`+2` medallas** al activar el módulo **Índice Brent** (`FIN_01`, `SEC_03`).
   - **`+1` medalla** al activar el módulo **Liga IGE** (`FIN_02`).
   - **`+6` medallas reservadas** para fases futuras *(no cuentan en el denominador `N_activas` hasta que su módulo se active)*: Bolsa Fase III (`CEO_04`, `GLB_09`), Eventos AEE (`GLB_07`), Quiniela (`MKT_03`) y Concurso Final (`GLB_12`, `GLB_13`).

---

## 2. Qué ocurre cuando una startup consigue una medalla

- **Ventana celebratoria automática:** salta la primera vez que entra cada uno de los **5 roles** de la startup (una vez por rol, respetando las ventanas de onboarding y comunicados de fase para no solaparse).
- **Notificación en la campana:** llega a los **5 roles** con el nombre y descripción exacta de la medalla y enlace directo a su ficha detallada.
- **Impacto en la Carta Oficial y la Liga IGE:**
  - Las medallas individuales de departamento (**`CEO`**, **`TEC`**, **`FIN`**, **`OPS`**, **`MKT`**) suman **`+3 puntos`** a la barra de ese departamento (tope `99`).
  - Todas las medallas activas suman al contador **`🏅 X / N_activas`** y al bloque de **Cultura e Innovación** del IGE.
- **Medalla robable (`EXC_02`):** si otra startup del mismo ámbito (`TEST` por un lado, promoción real por otro) bate el récord de altura verificada, hereda la medalla; la anterior titular pierde `EXC_02`, recibe un aviso en la campana y el cambio queda anotado en el historial de récords.

---

## 3. Catálogo completo de las 40 Medallas

### 🏢 Dirección General (`CEO` · `+3 pt` barra CEO)

| Código | Nombre | Cómo se consigue (regla exacta) | Cuándo se dispara / comprueba | Requisitos / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `CEO_01` | **Puntualidad Suiza** | Cerrar Fase II, III o IV (al pasar a la fase siguiente) con `0` sanciones AEE activas (no revocadas) y todos los entregables de esa fase entregados en plazo (`firstDeliveredAt <= deadline`). | Al avanzar de fase / sincronizar o pulsar `🔄 Recalcular Medallas`. | **Repetible** (1 vez por fase). Respeta `Vigente desde`. |
| `CEO_02` | **Desbloqueo Ejecutivo (HR)** | Abrir un expediente de inactividad en el Buzón HR (`inactivityReports`) que pase a estado `RESUELTO` en menos de `72 horas` (evaluado solo en servidor). | Al resolver expediente HR, sincronizar o recalcular. | **Retroactiva.** |
| `CEO_03` | **Sello de Calidad** | Lograr `3` entregables seguidos calificados por el claustro con nota `>= 5` sin haber pasado nunca por estado devuelto (`returnCount === 0`). | Al calificar el docente o recalcular. | Respeta `Vigente desde`. |
| `CEO_04` | **Toque de Campana (IPO)** | Al entrar en Fase III, obtener una valoración bursátil inicial superior al valor base de salida. | Al abrir mercado bursátil de Fase III. | *(Futura · requiere `stockMarket`)*. |

### 🛠️ Técnico / Ingeniería (`TEC` · `+3 pt` barra TEC)

| Código | Nombre | Cómo se consigue (regla exacta) | Cuándo se dispara / comprueba | Requisitos / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `TEC_01` | **Cero Peso Muerto** | Registrar un lanzamiento validado por el docente con vídeo Drive y desviación estequiométrica `<= ±10 %` sobre el reactivo limitante (`NaHCO3` / ácido). | Al verificar vuelo (`VERIFY_FLIGHT`) o recalcular. | Respeta `Vigente desde`. |
| `TEC_02` | **Cazador de Chollos B2B** | Comprar material excedente en el Mercado Secundario B2B (aprobado en Aduana) a un precio unitario inferior al del catálogo oficial. | Al aprobar compra B2B en Aduana o recalcular. | **Retroactiva.** |
| `TEC_03` | **Laboratorio Secreto** | Desbloquear y homologar un componente exclusivo de I+D aprobado por Coordinación. | Al aprobar solicitud I+D o recalcular. | **Retroactiva.** |

### 💰 Finanzas (`FIN` · `+3 pt` barra FIN)

| Código | Nombre | Cómo se consigue (regla exacta) | Cuándo se dispara / comprueba | Requisitos / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `FIN_01` | **Tiburón del Brent y Ofertas** | Aprobar una compra B2C elegible para Brent con ahorro `>= 10 %` (modo acotado `±15 %`) o `>= 15 %` (modo real `full`) respecto al máximo histórico del Brent (con al menos `2` registros en histórico). | Al aprobar/ejecutar compra B2C o recalcular. | Requiere módulo **`brent`** activo. |
| `FIN_02` | **Dividendo Estelar** | Repartir dividendos en `€v` al cierre de fase estando en el **Top 3** de la Liga General. | Al ejecutar el reparto de dividendos (`PAY_PHASE_DIVIDENDS`). | **Repetible** por fase. Requiere módulo **`league`** activo. |

### ⚙️ Operaciones e IA (`OPS` · `+3 pt` barra OPS)

| Código | Nombre | Cómo se consigue (regla exacta) | Cuándo se dispara / comprueba | Requisitos / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `OPS_01` | **Francotirador Trigonométrico** | Lanzamiento verificado con validación trigonométrica docente y desviación `< 5 %` entre las dos mediciones angulares (`h1` y `h2`). | Al verificar vuelo (`VERIFY_FLIGHT`) o recalcular. | Respeta `Vigente desde`. |
| `OPS_02` | **Cadena de Montaje** | Completar `5` órdenes seguidas aprobadas y ensambladas en taller (`EJECUTADO` / `ENTREGADO`) sin rechazos ni cancelaciones intermedias. | Al completar orden en taller, sincronizar o recalcular. | **Retroactiva.** |
| `OPS_03` | **¿Eres humano o IA?** | Registrar `7` prompts aprobados en la Bitácora IA por un mismo rol en una misma fase, o alcanzar `15` entre todo el equipo en una fase. | Al aprobar prompt IA o recalcular. | Respeta `Vigente desde`. |

### 📣 Marketing (`MKT` · `+3 pt` barra MKT)

| Código | Nombre | Cómo se consigue (regla exacta) | Cuándo se dispara / comprueba | Requisitos / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `MKT_01` | **Ronda de Financiación** | Captar y validar en la app un patrocinio oficial de nivel **PLATA** u **ORO**. | Al validar patrocinio o recalcular. | **Retroactiva.** |
| `MKT_02` | **Impacto Supernova** | Adquirir una campaña publicitaria y lograr que una de sus acciones se publique en el periódico digital *Órbita.* | Al publicar en *Órbita.*, sincronizar o recalcular. | **Retroactiva.** |
| `MKT_03` | **Imán de Inversores** | Situarse entre las `3` startups más votadas en la quiniela «Favorito del Público» durante el Roadshow Final. | Al cerrar la quiniela de Fase IV. | *(Futura · requiere `quiniela`)*. |
| `MKT_04` | **Portada en Órbita.** | Conseguir la primera noticia publicada de la startup en el periódico digital *Órbita.* | Al publicar noticia en *Órbita.* (`PUBLISH_ORBITA`) o recalcular. | **Retroactiva.** |

### 🚀 Globales de Equipo (`GLB` · suman al contador global e IGE)

| Código | Nombre | Cómo se consigue (regla exacta) | Cuándo se dispara / comprueba | Requisitos / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `GLB_01` | **Primer Encendido** | Validar el primer lanzamiento de prueba con vídeo Drive en Fase II. | Al verificar vuelo (`VERIFY_FLIGHT`) o recalcular. | Respeta `Vigente desde`. |
| `GLB_02` | **Salto de Troposfera (10 m)** | Alcanzar una altura verificada con vídeo `>= 10.000 mm`. | Al verificar vuelo o recalcular. | Respeta `Vigente desde`. |
| `GLB_03` | **Vuelo Estratosférico (20 m)** | Alcanzar una altura verificada con vídeo `>= 20.000 mm`. | Al verificar vuelo o recalcular. | Respeta `Vigente desde`. |
| `GLB_04` | **Frontera Kármán (35 m)** | Alcanzar una altura verificada con vídeo `>= 35.000 mm`. | Al verificar vuelo o recalcular. | Respeta `Vigente desde`. |
| `GLB_05` | **Récord Jove · Mayo 2026 (38 m)** | Superar el récord histórico del colegio del curso pasado (`> 38.000 mm` verificados con vídeo). | Al verificar vuelo o recalcular. | Respeta `Vigente desde`. |
| `GLB_06` | **Eficiencia Orbital** | Alcanzar un Índice de Eficiencia verificado `E = Altura / Coste > 20` (con suelo de coste `max(coste declarado, coste BOM)`). | Al verificar vuelo o recalcular. | Respeta `Vigente desde`. |
| `GLB_07` | **Superviviente del Evento AEE** | Realizar una operación en `< 48 horas` tras activarse una alerta de Evento AEE. | Durante evento AEE activo. | *(Futura · requiere `marketEvents`)*. |
| `GLB_08` | **Liquidez Activa** | Completar una venta exitosa de excedentes como empresa vendedora en el Mercado Secundario B2B. | Al validar venta B2B en Aduana o recalcular. | **Retroactiva.** |
| `GLB_09` | **Unicornio de Aula (IPO)** | Alcanzar la máxima valoración bursátil de su clase durante la Fase III. | En parqué de Fase III. | *(Futura · requiere `stockMarket`)*. |
| `GLB_10` | **Línea de Vida Completa** | Tener todos los entregables obligatorios de Fases I, II y III entregados al docente (`DELIVERED_TO_TEACHER`). | Al entregar documento, sincronizar o recalcular. | Evalúa siempre Fases I+II+III completas. |
| `GLB_11` | **Sinergia Departamental** | Conseguir que los `5` departamentos (`CEO`, `TEC`, `FIN`, `OPS`, `MKT`) tengan al menos `1` medalla individual activa simultáneamente. | Tras concederse cualquier medalla departamental. | Automática al completarse los 5 departamentos. |
| `GLB_12` | **Billete a la Final** | Clasificarse como la startup finalista de su clase para el Gran Concurso Final del `19/05/2027`. | Al cerrar selección de finalistas en Fase IV. | *(Futura · requiere `final`)*. |
| `GLB_13` | **Leyenda MarsKet Gold** | Conquistar el Trofeo MarsKet Gold o uno de los `6` Galardones institucionales en la Fase V. | Al emitir el fallo de Fase V. | *(Futura · requiere `final`)*. |

### 👑 Exclusivas y Competitivas (`EXC` · ámbito separado `TEST` vs promoción real)

| Código | Nombre | Cómo se consigue (regla exacta) | Cuándo se dispara / comprueba | Requisitos / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `EXC_01` | **Primer Contacto (First Flight)** | **1.ª startup de su clase** en validar un lanzamiento de prueba con vídeo en Fase II. | Al verificar vuelo (`VERIFY_FLIGHT`) o recalcular. | Respeta `Vigente desde`. Ámbito separado `TEST`/real. |
| `EXC_02` | **Monopolio del Récord (King of the Hill)** | **Robable:** pertenece a la startup con la mayor altura verificada con vídeo de toda la promoción. | En cada `VERIFY_FLIGHT`, `PUBLISH_ORBITA` o `RECALCULATE_MEDALS`. | Respeta `Vigente desde`. Puede cambiar de manos. |
| `EXC_03` | **Ingeniero de Reacción Exprés** | Estar entre las **3 primeras startups de su clase** en validar en Fase II un lanzamiento con vídeo y ajuste estequiométrico `<= ±10 %`. | Al verificar vuelo (`VERIFY_FLIGHT`) o recalcular. | Respeta `Vigente desde`. |
| `EXC_04` | **Edición Especial (Portada n.º 1)** | **1.ª startup** del ámbito en lograr que se publique una noticia suya en *Órbita.* (ordenada por fecha de publicación). | Al publicar en *Órbita.* o recalcular. | **Retroactiva.** |
| `EXC_05` | **Oro Olimpo** | Conseguir el patrocinio máximo (**ORO: `+500 €v`**) en el Micro-Pitch de Inglés. | Al validar patrocinio o recalcular. | **Retroactiva.** |

### 🕵️ Secretas y de Hábito (`SEC`)

| Código | Nombre | Cómo se consigue (regla exacta) | Cuándo se dispara / comprueba | Requisitos / Notas |
| :--- | :--- | :--- | :--- | :--- |
| `SEC_01` | **¿Qué hace este botón?** | Los **5 roles** (`CEO`, `TECNICO`, `FINANZAS`, `MARKETING`, `OPERACIONES_IA`) inician sesión dentro de las primeras **48 horas** desde el arranque de Fase II (fecha oficial `15/12/2026` o apertura manual de Fase II si es anterior). | Al iniciar sesión un alumno (`STUDENT_LOGIN`). | Requiere Fase actual `>= II`. |
| `SEC_02` | **Resiliencia Apolo 13** | Conseguir `>= 8` vuelos verificados acumulados (Fases II–III) con **vídeos únicos** en Google Drive. | Al verificar vuelo o recalcular. | Respeta `Vigente desde`. |
| `SEC_03` | **Broker de Wall Street** | Aprobar una compra B2C elegible cuando el Índice Brent está en su **mínimo histórico de la fase** (requiere `>= 3` registros históricos y variación real). | Al aprobar/ejecutar compra B2C o recalcular. | Requiere módulo **`brent`** activo. |
| `SEC_04` | **Equipo Sin Fisuras** | Llegar al cierre de la Fase IV (entrada en Fase V) con `0` expedientes de conflicto o queja en el Buzón HR (`inactivityReports`). | Al entrar en Fase V / recalcular. | Evaluado solo en servidor. |
| `SEC_05` | **Búho Orbital** | Iniciar sesión como alumno o registrar una acción útil fuera del horario escolar (**20:00–23:59** o **sábado/domingo**, hora servidor `Europe/Madrid`). | Al iniciar sesión alumno o en acciones productivas de alumno. | No requiere fase mínima de entregables. |
| `SEC_06` | **A quien madruga, Dios le ayuda** | Iniciar sesión como alumno o registrar una acción útil a primera hora de la mañana (**06:00–08:00**, hora servidor `Europe/Madrid`). | Al iniciar sesión alumno o en acciones productivas de alumno. | No requiere fase mínima de entregables. |

---

## 4. Resumen rápido: ¿cuándo revisa el servidor las medallas?

| Momento / Evento | Qué medallas comprueba principalmente |
| :--- | :--- |
| **Inicio de sesión de alumno (`STUDENT_LOGIN`)** | `SEC_06` (06:00–08:00), `SEC_05` (20:00–23:59 / finde) y `SEC_01` (5 roles en < 48 h desde Fase II). |
| **Acciones productivas del alumno** *(carrito, BOM, Hoja de Taller, B2C, B2B, Buzón, lectura de Órbita, contratos, Bitácora IA, etc.)* | `SEC_05`, `SEC_06`, `OPS_02`, `OPS_03`, `FIN_01`, `SEC_03`, `TEC_02`, `GLB_08`, `GLB_10`, `GLB_11`. |
| **Verificación de vuelo por docente (`VERIFY_FLIGHT`)** | `GLB_01`–`GLB_06`, `TEC_01`, `OPS_01`, `SEC_02`, `EXC_01`, `EXC_02` *(robable)*, `EXC_03`. |
| **Calificación / revisión docente** *(entregables, patrocinio, I+D, HR, Órbita)* | `CEO_03`, `MKT_01`, `EXC_05`, `TEC_03`, `CEO_02`, `MKT_02`, `MKT_04`, `EXC_04`. |
| **Reparto de dividendos (`PAY_PHASE_DIVIDENDS`)** | `FIN_02` (Top 3 de la Liga General). |
| **Cambio de interruptor / `Vigente desde` o botón `🔄 Recalcular Medallas`** | Reevaluación completa del histórico según las reglas y filtros vigentes. |
