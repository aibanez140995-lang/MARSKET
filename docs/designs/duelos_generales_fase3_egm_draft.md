# ⚔️ Especificación EGM y Plan de Acción: Duelos Generales de Fase III

> **Contexto Base del Elefante:** [MARS-KET OS Architecture & Constraints](../../.agents/skills/marsket-elephant/SKILL.md)  
> **Documentos Relacionados:** [Bolsa Opcional de Fase III](./bolsa_fase3_egm_draft.md) · [Salto a la Fase II](./salto_fase2_egm_draft.md) · [Catálogo Oficial de Logros](./catalogo_logros_marsket_draft.md)  
> **Estado:** `Aprobado EGM + Plan de Acción Técnico Cerrado (Listo para Tiempo 2 — 0 % código)`  
> **Fecha:** `2026-12-20`

---

# PARTE I · ESPECIFICACIÓN FUNCIONAL Y PEDAGÓGICA CERRADA (CLAUSTRO Y AULA)

> **Mini-glosario rápido:**  
> - **`€v` (Euros Virtuales):** Moneda simulada de cada empresa para comprar materiales, pagar campañas y recibir premios en la app (sin dinero real).  
> - **`IGE` (Índice Global de Excelencia):** Indicador sintético (`0–100`) que resume el rendimiento global de cada startup. En público y en Duelos se usa exclusivamente **`igePublic`**.  
> - **`ΔIGE` (Variación de IGE):** Diferencia entre el `igePublic` actual de una startup y el que tenía al abrirse la ventana del duelo (`igePublic_actual − igePublic_inicio_ventana`, 1 decimal).  
> - **División:** Cada uno de los **8 grupos de 4 startups** (`División 1` a `División 8`), ordenados por nivel competitivo con ascensos y descensos entre ventanas.  
> - **AEE:** *Agencia Espacial Escolar* (órgano simulado de Coordinación que supervisa seguridad, sanciones, premios y ventanas).

---

## 1. Principios Irrenunciables

- **0 % impacto en la nota curricular LOMLOE:** Los Duelos Generales son una dinámica motivacional de aula; jamás suman ni restan decimales en el boletín oficial.
- **Muro de seguridad con el taller (`saldo €v`):** Perder un duelo o quedar 4.º **nunca resta dinero de la caja ni bloquea compras del cohete**.
- **Privacidad total de menores (RGPD / Zero-Text / Zero-PII):** Cero campos de texto libre, comentarios o chats entre alumnos. En pantalla y en *Órbita.* solo aparecen **nombre de startup, clase y puntuaciones del duelo**, nunca nombres personales ni notas académicas.
- **Interruptor propio independiente de la Bolsa:** `config.featureFlags.duels` acepta **`'off'`** (*Apagado*), **`'test'`** (*Solo `TEST`*) o **`'all'`** (*Activo `A–F`*).
  - **Si la Bolsa (`stockMarket`) está apagada:** los Duelos Generales funcionan al 100 % con divisiones, prestigio, medallas robables y micro-primas AEE en `€v`.
  - **Si la Bolsa está encendida:** consume opcionalmente el resultado de cada cierre como impulso porcentual (`+6 %` / `+2 %` / `0 %` / `-3 %`).
- **Ámbitos completamente estancos (`TEST` vs `A–F`):** las pruebas en `TEST` viven en su propio árbol de datos y jamás colisionan ni contaminan las ventanas reales de `A–F`.

---

## 2. Estructura para 32 Startups — 8 Divisiones de 4

- **Nombres claros y deportivos:** **`División 1`** (nivel superior) → **`División 2`** → … → **`División 8`**.
- **Emparejamiento inicial (solo Ventana 1):**
  1. Se ordenan las 32 startups activas (`A–F`, excluyendo `TEST`) por **`igePublic`** descendente (desempate técnico por `companyId`).
  2. Se reparten en bloques secuenciales de 4 (`División 1` = puestos 1–4 … `División 8` = puestos 29–32).
  3. **Suavizado local anti-monoclase (solo en Ventana 1):** si una división concentra `>= 3` startups de la misma clase, se realiza una pasada simple de intercambio (`±2` puestos) con la división adyacente más cercana en `igePublic`.
- **Ascensos y Descensos puros (Ventana 2+):**
  - El **1.º** de cada grupo **asciende** a la división superior *(salvo `División 1`, donde revalida título)*.
  - El **4.º** de cada grupo **desciende** a la división inferior *(salvo `División 8`, donde permanece)*.
  - El **2.º** y el **3.º** se mantienen.
  - **Conservación exacta:** toda división mantiene siempre **`4` equipos** (`4 - 1 + 1 = 4` en Div. 1 y 8; `4 - 2 + 2 = 4` en Div. 2–7). No se reordena por clase en Ventana 2+ para respetar el mérito deportivo puro.
- **Empresas eliminadas (`deletedCompanyIds`) y cursos `N % 4 !== 0`:**
  - Si una startup se elimina con una ventana abierta, pasa a estado `retirada` (no puntúa, no ocupa plaza de premio ni ascenso y queda excluida de `EXC_06`/`EXC_07`). Si un grupo quedase con 1 sola startup activa, para ganar exige `bonusPts >= 1`.
  - Red de seguridad para otros cursos: si el número de empresas activas no fuese múltiplo de 4, se completa el último grupo con un **«Índice AEE» virtual** (mediana de `ΔIGE` y de Bonus de la promoción).

---

## 3. Calendario de 3 Ventanas Flexibles y Cierre Semiasistido

| Ventana | Fechas por defecto (`Europe/Madrid`) | Contexto | Reto Temático |
| :--- | :--- | :--- | :--- |
| **Ventana 1** | `15/02/2027` – `01/03/2027` | Arranque Fase III | *Desafío de Ingeniería y Taller* |
| *(Calma intermedia)* | `01/03/2027` – `15/03/2027` | Descanso de duelos | *(Sin duelo activo)* |
| **Ventana 2** | `15/03/2027` – `31/03/2027` | Cierre Fase III | *Desafío Comercial y de Gestión* |
| **Ventana 3 *(opcional)*** | `15/04/2027` – `30/04/2027` | Fase IV | *Sprint Rumbo a la Final* |

- **Equidad horaria:** ~15 días naturales (2 semanas lectivas completas) garantizan igualdad entre las clases `A–F` con horarios distintos.
- **Ciclo de estados sin cron:** `SCHEDULED` ➔ `OPEN` ➔ **`PENDING_SETTLEMENT`** *(estado derivado al vuelo cuando `status === 'OPEN' && now >= endsAt`, sin escrituras automáticas en SQLite)* ➔ `SETTLED`.
- **Candados operativos:**
  - **Máximo 1 ventana en `OPEN` (o `PENDING_SETTLEMENT`) simultánea por ámbito** (`promo` / `test`).
  - `OPEN_DUEL_WINDOW` se bloquea si `config.featureFlags.duels` no está habilitado para ese ámbito (`'test'` o `'all'`).
- **Controles de Coordinación:** fechas editables (`Europe/Madrid`), toggle de Ventana 3 opcional, prórroga rápida **`+24 h / +48 h`**, **chequeo de pendientes en 1 vistazo** (*«Pendiente de revisión: X vuelos · Y aduanas B2B · Z entregas»*) y botón **`🏁 Cerrar y Liquidar Ventana`**.

---

## 4. Puntuación Híbrida (`ΔIGE + Bonus 0–4 pt`), Anti-Inactividad y Desempates

$$\text{Puntos de Duelo} = \Delta\text{IGE} + \text{Bonus Temático (0 a +4 pt)}$$

donde **`ΔIGE = igePublic_actual − igePublic_inicio_ventana`**, con **1 decimal** (idéntico a `computeAllCardMetricsServer()` en `api/gamification.php`).

- **Privacidad Opción A:** usar siempre **`igePublic`** (nunca `igePrivate`) impide deducir notas privadas si una startup tiene `< 2` materias evaluadas.
- **`ΔIGE` negativo con semántica clara (TRIZ):**
  - Sin sanciones nuevas en la ventana → color **ámbar** + chip **`Reajuste récords`**.
  - Con sanción AEE nueva en la ventana → color **rojo** + chip **`Sanción AEE`**.
  - Explicación técnica de máximos globales (`promoMaxE` / `promoMaxH`) guardada en botón desplegable **`[ ? ]`**.

### Bonus Temático Fijo en Config (`0–4 pt`, deltas contra *snapshot*, sin `OR` triples ni editor dinámico)
1. **Ventana 1 · Desafío de Ingeniería y Taller:**
   - **`+1 pt`** por cada vuelo verificado nuevo de Fase III (`ft.phase === 'III'` fijado por servidor, `verified === true`, `videoUrl` Drive único normalizado con `normalizeDriveUrlServer()`) *(máx. `+2 pt` = 2 vuelos)*.
   - **`+2 pt`** si supera su mejor eficiencia `E` verificada del *snapshot* en **`>= 10 %`** *(fórmula exacta de `computeAllCardMetricsServer()`: `heightVerifiedMm ?? heightMm ?? height` y `costVerifiedEurV > 0 ? costVerifiedEurV : max(costEurV, $bomFloor)`)* — o si partía con `bestVerifiedE === 0` y alcanza **`E >= 15`**.
2. **Ventana 2 · Desafío Comercial y de Gestión:**
   - **`+2 pt`** por operación B2B validada en Aduana durante la ventana (`status` en `['APROBADO', 'EJECUTADO', 'VENDIDO', 'COMPLETADO']`, `sellerCoId !== buyerCoId`, **`price >= 10 €v`**, no anulada ni reembolsada) *(máx. `+2 pt`, bloquea spam de `0,01 €v`)*.
   - **`+1 pt`** por cada entregable de Fase III (`hoja_taller_fyq`, `flightDiary_f3`, `brandIdentity_apr`, `businessModelDoc`, `lenReportage`, `balanceSheet`) que pase a `DELIVERED_TO_TEACHER` en plazo dentro de la ventana con `returnCount === 0 && empty(returnByTeacher)` *(máx. `+2 pt`)*.
3. **Ventana 3 · Sprint Rumbo a la Final *(Fase IV opcional)*:**
   - **`+2 pt`** por acción de Marketing aprobada en `co.marketingCampaigns[].executedActions[]` (`status === 'APROBADO_DOCENTE'`) o noticia publicada en `state.news` (`companyId ?? coId`, `status === 'PUBLISHED'`) dentro de la ventana *(máx. `+2 pt`)*.
   - **`+1 pt`** por cada entregable de Fase IV (`technicalReport`, `businessModelCanvas`, `decisionDiary_apr`, `investorDossier`, `lenNews`, `incomeStatement`) entregado en plazo dentro de la ventana *(máx. `+2 pt`)*.

### Regla Anti-Inactividad (Umbral de Victoria)
Para cobrar micro-prima (`+50 / +25 €v`), ascender de división o recibir insignias/medallas, la startup debe acreditar actividad real: **`totalPts > 0 || bonusPts >= 1`**. Si cierra con `totalPts <= 0 && bonusPts === 0`, mantiene o desciende pero **no cobra prima ni gana insignia/medalla**.

### Desempates en Cascada
1. Mayor **Bonus Temático** en esa ventana.
2. Mayor **`igePublic` total** actual.
3. Menor número de **sanciones AEE** acumuladas no revocadas *(en UI se muestra el motivo genérico «Desempate por historial AEE limpio», sin exponer la cifra exacta a rivales ni `VIP-0000`)*.
4. Orden determinista por `companyId` *(último recurso técnico, cero azar)*.

---

## 5. Premios Mixtos, Medallas Robables (`EXC_06`/`EXC_07`) y Puente Bolsa

La micro-prima es **idéntica en las 8 divisiones** para que cada grupo viva su propia final:

| Puesto | Movimiento | Prestigio y Vitrina | Micro-prima AEE (`€v`) | Puente si `stockMarket` está activo |
| :--- | :--- | :--- | :--- | :--- |
| **1.º** | ⬆️ Asciende *(salvo Div. 1)* | Insignia permanente **`Duelo Ganado`** (`⚔️ ×N` en Carta) + **«Órbita.»** | **`+50 €v`** | **`+6 %`** en la acción |
| **2.º** | ➖ Se mantiene | — | **`+25 €v`** | **`+2 %`** en la acción |
| **3.º** | ➖ Se mantiene | — | `0 €v` | `0 %` |
| **4.º** | ⬇️ Desciende *(salvo Div. 8)* | — | **`0 €v`** *(nunca negativo)* | **`-3 %`** en la acción |

### Medallas Exclusivas Robables (`EXC_06` y `EXC_07`)
| Código | Nombre | Cómo se consigue / roba | Desempate / Caso vacante | Asset |
| :--- | :--- | :--- | :--- | :--- |
| **`EXC_06`** | **Corona de los Duelos** | Startup con **mayor número acumulado de duelos ganados (`duelWins >= 1`)** en cualquier división (`División 1`–`División 8`). | 1.º suma acumulada de Puntos de Duelo en ventanas cerradas · 2.º división más alta ganada · 3.º `igePublic` · 4.º menos sanciones AEE · 5.º `companyId`. | `assets/medals/EXC_06.webp` |
| **`EXC_07`** | **Trono de División 1** | Campeón vigente (**1.º**) de **`División 1`** al cierre de la última ventana liquidada (cumpliendo Anti-Inactividad). | Si ninguna startup de Div. 1 cumple Anti-Inactividad, **`EXC_07` queda vacante**. | `assets/medals/EXC_07.webp` |

- **Cero bucle con `IGE` y visibilidad condicional:** ambas llevan `stealable: true` y `requiresFeature: 'duels'`. Se reconcilian **únicamente** desde `CLOSE_DUEL_WINDOW` y reset `TEST`. Mientras `duels === 'off'`, quedan fuera de `N_activas` y ocultas en vitrina/radar. Al activar `duels` (`'all'`), `activeTotal` sube una única vez en `+2` antes de abrir Ventana 1.
- **Puente Bolsa (`stockMarket`):** clave idempotente **`DUEL_STOCK_<windowId>_<cid>`**, **sin aplicación retroactiva** si la Bolsa estaba apagada al cerrar la ventana, y aplicado en la sesión de cierre respetando el cortafuegos `±8 %` con aviso visual.

---

## 6. Experiencia de Aula (TRIZ, Móvil `360px`, 5 Roles + `AUXILIAR` + *Órbita.* + `VIP-0000`)

- **Navegación unificada (`NAV-14`):** `#nav-tab-league` visible si **`leagueOn || duelsOn`**. Si solo `duelsOn`, abre directo **`⚔️ Duelos`**; si ambos están activos, muestra 2 píldoras compactas (`min-h-[44px]`, `shrink-0`): **`Liga IGE`** · **`⚔️ Duelos`**. Mención explícita al rol **`AUXILIAR`** en avisos y visibilidad.
- **Test de 5 Segundos (primer plano: tu grupo de 4):**
  - Cabecera compacta: `División X` · reto temático · cuenta atrás (o *«Pendiente de cierre»*).
  - **En móvil `<640px`:** cada startup en **fila-tarjeta de 2 líneas** (L1: puesto + ⬆️/➖/⬇️ + nombre + **Total**; L2: `ΔIGE` con chip ámbar/rojo + `Bonus`).
  - **Mini-barra de Bonus (`X/4 pt`)** con **1 único siguiente paso accionable**.
  - Aviso discreto de la Regla Anti-Inactividad *solo* mientras el equipo lleve `0 pt`. Cero `animate-pulse`.
- **Separación espacial de los 3 distintivos (sin códigos técnicos al alumnado):**
  - Cabecera de tu grupo: **`⚔️ ×N · Permanente`**.
  - Franja inferior separada **«En juego en la promoción (robables)»**: solo nombres humanos (*«Corona de los Duelos · más victorias»* y *«Trono de División 1 · líder élite»*).
- **Acordeón plegado por defecto:** **`Ver los otros 7 grupos (32 startups)`**.
- **«Órbita.» (Zero-PII):** bloque dinámico dedicado de resultados de cierre (sin inyectar artículos duplicados en `state.data.news`), seguro para **`VIP-0000`**.

---

# PARTE II · ARQUITECTURA DE DATOS Y BLINDAJES DE SERVIDOR

## 1. Esquema JSON Definitivo (`state.data.duels` y `co.duelWins`)

```json
{
  "duels": {
    "scopes": {
      "promo": {
        "activeWindowId": "duel_promo_w1",
        "windows": [
          {
            "id": "duel_promo_w1",
            "scope": "promo",
            "label": "Ventana 1 · Desafío de Ingeniería y Taller",
            "themeKey": "engineering",
            "optional": false,
            "status": "OPEN",
            "opensAt": "2027-02-15T08:00:00+01:00",
            "endsAt": "2027-03-01T23:59:59+01:00",
            "settledAt": null,
            "groups": [
              { "division": 1, "memberIds": ["co_01", "co_07", "co_14", "co_22"] }
            ],
            "snapshots": {
              "co_01": {
                "igePublic": 61.4,
                "f3VerifiedVideoNorms": ["drive:abc123"],
                "bestVerifiedE": 12.5,
                "b2bValidCount": 1,
                "deliveredF3Keys": ["hoja_taller_fyq"],
                "deliveredF4Keys": [],
                "approvedMktActionsCount": 0,
                "publishedOrbitaCount": 1,
                "sanctionsCount": 0
              }
            },
            "results": {
              "co_01": {
                "division": 1,
                "rank": 1,
                "deltaIge": 3.2,
                "bonusPts": 3,
                "totalPts": 6.2,
                "deltaIgeCause": "NEUTRAL",
                "prizeEurV": 50,
                "movement": "STAY",
                "stockDeltaPct": 6,
                "tieBreakLabel": null
              }
            }
          }
        ]
      },
      "test": {
        "activeWindowId": null,
        "windows": []
      }
    }
  }
}
```

- **Única fuente de verdad:** `state.data.duels.scopes.{promo,test}.windows[*].results` almacena el histórico completo. En `state.data.companies[cid]` solo se añade **`duelWins`** (entero `>= 0`, sin duplicar `co.duelHistory`).
- **Enum de flag:** `config.featureFlags.duels` solo persiste **`'off' | 'test' | 'all'`**.

## 2. Blindajes de Seguridad, Privacidad y Concurrencia

1. **Separación de ámbito y poda en `sanitizeStateForClient()`:**
   - Filtra `state.data.duels.scopes` según el ámbito del visor (`test` para `TEST-*`, `promo` para `A–F` y `VIP-0000`, ambos para `COORD_*`).
   - Elimina **`snapshots`** y **`sanctionsCount`** para empresas rivales y `VIP-0000`.
   - Elimina **`prizeEurV`** para `VIP-0000`.
2. **Guardia explícita en `reconcileExclusiveMedalsServer()` ([api/gamification.php](file:///c:/Users/aiban/OneDrive/MARSKET/api/gamification.php#L799-L931)):**
   - Añadir parámetro `bool $reconcileDuels = false`. Solo `CLOSE_DUEL_WINDOW` y el reset de empresas `TEST` pasan `true`, comprobando además `isFeatureEnabledServer('duels', $state, $oCo, $oCid)`.
   - Ningún evento intermedio (`VERIFY_FLIGHT`, `PUBLISH_ORBITA`, `RECALCULATE_MEDALS`) puede tocar `EXC_06` ni `EXC_07`.
3. **Protección LWW generalizada ([api/index.php](file:///c:/Users/aiban/OneDrive/MARSKET/api/index.php#L1656-L1676)):**
   - En `reconcileCompanyFromStateToCompanyState()`, generalizar el candado anti-resurrección de `'EXC_02'` a **`['EXC_02', 'EXC_06', 'EXC_07']`**, filtrando `recordHistory` por `(string)($rhRow['code'] ?? '') === $excCode`.
4. **Doble idempotencia contable y reset `TEST` atómico:**
   - `CLOSE_DUEL_WINDOW` valida `window.settledAt` dentro de transacción SQLite y crea asientos en `co.ledger` con ID determinista **`DUEL_PRIZE_<windowId>_<cid>`** (y clave puente **`DUEL_STOCK_<windowId>_<cid>`**).
   - Al resetear `TEST` (`buildSeededTestCompanyPayloadServer()` y handlers de reset): purgar `duels.scopes.test`, asientos `DUEL_PRIZE_duel_test_*` en `co.ledger` con recálculo de `balance`, `duelWins = 0`, `EXC_06`/`EXC_07` en `co.achievements` y sus entradas `TEST` en `recordHistory`.
5. **Respeto de `Object.seal(state)`:**
   - `leagueSubTab` es estado efímero de navegación y vive en **`ui`** (no en `state`), reseteándose en `auth.logout()`.

---

# PARTE III · PLAN DE ACCIÓN TÉCNICO DEFINITIVO (3 SUB-BLOQUES — TIEMPO 2)

> Este plan sigue la metodología de sub-bloques cortos de `@orchestrator`. Cada sub-bloque pasa `npm run test:all` y el **Tribunal Aislado Goldfish** antes de avanzar al siguiente.

## Sub-bloque A · Motor Servidor, Estado, Medallas `EXC_06`/`EXC_07` y Tests
1. **Assets de medallas:** crear `assets/medals/EXC_06.webp` y `assets/medals/EXC_07.webp` (coherentes con `EXC_01`–`EXC_05`) y añadirlos a la whitelist de [tools/deploy-cdmon.mjs](file:///c:/Users/aiban/OneDrive/MARSKET/tools/deploy-cdmon.mjs) y caché de `sw.js`.
2. **[js/config.js](file:///c:/Users/aiban/OneDrive/MARSKET/js/config.js):**
   - `FEATURE_FLAGS_DEFAULT.duels = 'off'`.
   - `DUEL_WINDOWS_DEFAULT`, `DUEL_REWARDS_DEF` y `DUEL_BONUS_RULES` (tope `+4 pt`, listas cerradas F3/F4, suelo B2B `10 €v`).
   - Registrar `EXC_06` (*Corona de los Duelos*) y `EXC_07` (*Trono de División 1*) en `ACHIEVEMENTS_DEF` con `requiresFeature: 'duels'`, `stealable: true` y pistas misteriosas sin spoilers.
3. **[js/gamification.js](file:///c:/Users/aiban/OneDrive/MARSKET/js/gamification.js):** añadir `'duels'` a `IMPLEMENTED_FEATURES` y helpers puros de presentación/estado derivado `PENDING_SETTLEMENT`.
4. **[js/state.js](file:///c:/Users/aiban/OneDrive/MARSKET/js/state.js):** normalizar `config.featureFlags.duels`, `config.duelWindows` y `state.data.duels.scopes.{promo,test}` en `state.migrate()`; merge LWW donde el servidor manda sobre ventanas, *snapshots* y cierres; wrappers `state.saveDuelConfig()`, `state.openDuelWindow()` y `state.closeDuelWindow()`.
5. **[api/gamification.php](file:///c:/Users/aiban/OneDrive/MARSKET/api/gamification.php):**
   - `'duels'` en `IMPLEMENTED_FEATURES_SERVER`.
   - `EXC_06` / `EXC_07` en `getAchievementCatalogServer()`.
   - Guard `bool $reconcileDuels = false` en `reconcileExclusiveMedalsServer()` + check `isFeatureEnabledServer('duels', ...)`.
   - Helpers puros `computeDuelGroupsInitialServer()`, `computeDuelWindowScoresServer()` y `settleDuelWindowServer()` reutilizando `computeAllCardMetricsServer()` y `getMadridDateTime()`.
6. **[api/index.php](file:///c:/Users/aiban/OneDrive/MARSKET/api/index.php):**
   - Generalizar LWW en `reconcileCompanyFromStateToCompanyState()` (`:1656-1676`) para `['EXC_02', 'EXC_06', 'EXC_07']` filtrando `recordHistory` por código.
   - Acciones `COORD_*` atómicas: `UPDATE_DUEL_CONFIG`, `OPEN_DUEL_WINDOW` (candado de ventana única por ámbito y flag activo) y `CLOSE_DUEL_WINDOW` (doble idempotencia `settledAt` + `DUEL_PRIZE_*` + `DUEL_STOCK_*`).
   - Poda por ámbito y privacidad en `sanitizeStateForClient()`.
   - Purga transaccional en reset `TEST` (`buildSeededTestCompanyPayloadServer()` + handlers de reset + recálculo de `balance`).
7. **Tests nuevos:** `tests/unit/duels-engine.test.mjs` y `tests/integration/duels-lifecycle.test.mjs` cubriendo: 32→8×4 con suavizado W1, conservación de 4 en W2/W3, Bonus `+4 pt` (B2B `>= 10 €v`, vídeos únicos, entregables sin devolución), Anti-Inactividad, desempates, `EXC_06`/`EXC_07` (vacante en Div. 1 y LWW anti-resurrección), doble idempotencia de `CLOSE_DUEL_WINDOW`, y aislamiento/reset `TEST`.
- **Puerta de cierre Sub-bloque A:** `npm run test:all` + **Tribunal Aislado Goldfish #1** (3 subagentes: Seguridad/Permisos, Ciencia/Negocio, QA).

## Sub-bloque B · Interfaz Alumnado (`Liga IGE` / `⚔️ Duelos`), Carta y «Órbita.»
1. **[js/auth.js](file:///c:/Users/aiban/OneDrive/MARSKET/js/auth.js) (`:711`, `:848`):** mostrar `#nav-tab-league` si `leagueOn || duelsOn`; resetear `ui.leagueSubTab = 'ranking'` en `logout()`.
2. **[js/ui-core.js](file:///c:/Users/aiban/OneDrive/MARSKET/js/ui-core.js) (`:6-27`, `:1129-1135`, `:5417-5421`, `:6938`, `:7109-7117`):** declarar `ui.leagueSubTab`, soportar `opts.leagueSubTab` en `ui.navigate('contracts', ...)` (`NAV-14`), abrir directo `duels` si solo `duelsOn`, actualizar `updateHUD()`, y añadir contador `⚔️ ×N` en `_buildCompanyCardFaceHtml()`.
3. **[js/ui-empresa-core.js](file:///c:/Users/aiban/OneDrive/MARSKET/js/ui-empresa-core.js) (`:4316-4321`, `:4565+`):** actualizar guard de `viewContracts()` a `leagueOn || duelsOn`, añadir conmutador compacto `Liga IGE` · `⚔️ Duelos`, filas de 2 líneas en `360px`, mini-barra de Bonus (`X/4 pt`) + 1 paso accionable, chips de `ΔIGE` negativo (ámbar `Reajuste récords` / rojo `Sanción AEE` + `[ ? ]`), aviso condicional de Anti-Inactividad en `0 pt`, franja inferior separada de medallas robables (nombres humanos, sin `EXC_06`/`EXC_07`), mención al rol `AUXILIAR`, y acordeón plegado `Ver los otros 7 grupos (32 startups)`.
4. **[js/ui-orbita.js](file:///c:/Users/aiban/OneDrive/MARSKET/js/ui-orbita.js) (`:2325+`):** bloque dinámico Zero-PII de resultados de Duelos (visible para alumnado y `VIP-0000`, sin ensuciar `state.data.news`).
5. **Estilos y `NAV-14`:** compilar Tailwind (`npm run build:css`) y verificar `tests/unit/navigation-anchor-engine.test.mjs`.
- **Puerta de cierre Sub-bloque B:** `npm run test:all` + **Tribunal Aislado Goldfish #2** (4 subagentes incluyendo `@classroom-personas`).

## Sub-bloque C · Panel Docente/Coordinación, Cierre de Versión y Despliegue CDMON
1. **[js/ui-docente-management.js](file:///c:/Users/aiban/OneDrive/MARSKET/js/ui-docente-management.js) (`renderFeatureFlagsPanel()` `:2140+` y panel de Duelos):** interruptor de 3 estados (`off/test/all`), selector de ámbito (`TEST` / `A–F`), editor de fechas + toggle Ventana 3 + prórroga `+24 h / +48 h`, **chequeo de pendientes en 1 vistazo** (*vuelos / aduanas B2B / entregas*), botones `Abrir ventana` y `🏁 Cerrar y Liquidar Ventana` (con confirmación 1 clic si hay pendientes), y tabla `sticky top-0` de las 8 divisiones sincronizada con `ui.currentClassFilter`.
2. **[js/ui-docente-core.js](file:///c:/Users/aiban/OneDrive/MARSKET/js/ui-docente-core.js):** aviso discreto en el panel docente cuando haya alguna ventana en `PENDING_SETTLEMENT`.
3. **Cierre de release y despliegue:** bump sincronizado en los 5 archivos (`js/config.js`, `index.html`, `sw.js`, `.htaccess`, `api/index.php`), `APP_CHANGELOG` en español claro de aula, `npm run test:all`, `node tools/audit-integrity.mjs`, `BOM_CHECK: PASS`, **Tribunal Goldfish Final** `[PASS]`, mantenimiento de memoria (`GEMINI.md`, Reglas #34 y #36) y `git commit` + `git push` a `origin/main` (CDMON).
