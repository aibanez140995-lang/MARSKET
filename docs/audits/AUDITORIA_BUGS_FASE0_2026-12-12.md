# Auditoría de Bugs — Fase 0 (Comprobaciones automáticas)

- **Fecha:** 2026-12-12
- **Versión local auditada:** `v2.1.00` (copia de trabajo, sin commit)
- **Versión en `origin/main` / CDMON:** `v2.0.148` (commit `cacc66b`, 2026-12-11)
- **Coste en cuota IA:** nulo (solo herramientas locales)

## Resultados

| # | Comprobación | Resultado |
|---|---|---|
| 1 | `node --check` en `js/*.js`, `tools/*.mjs`, `sw.js` | 🟢 0 errores de sintaxis |
| 2 | `php -l` en `api/*.php` | ⚪ No ejecutable: PHP no está instalado en este equipo |
| 3 | `node tools/audit-integrity.mjs` | 🟢 `PASS` (0 referencias rotas, 0 handlers ausentes, 0 IDs duplicados, 0 regresiones) |
| 4 | `npm test` (unit + integration) | 🟢 50/50 tests en verde (~0,3 s) |
| 5 | Versión en `config.js`, `index.html` (24 `?v=` + 5 textos), `sw.js`, `.htaccess`, `api/index.php` | 🟢 Todas en `2.1.00` |
| 6 | Lista de despliegue `tools/deploy-cdmon.mjs` vs archivos reales (`js/`, `api/`, `css/`, `assets/`) | 🟢 Sin archivos ausentes ni sobrantes |
| 7 | Rutas cacheadas en `sw.js` | 🟢 Todas existen. `css/input.css` no se cachea (correcto: es la fuente de Tailwind y no la carga `index.html`) |

## Hallazgos

### 🟡 H-01 — `v2.1.00` sin commit ni despliegue
- 28 archivos modificados en local (24 con +2.978 / −1.787 líneas) y último commit `v2.0.148`.
- Las 4 Entregas de `v2.1.00` registradas en `GEMINI.md` **no están en producción**.
- Acción sugerida: decidir si pasa por el Tribunal Goldfish y se despliega antes de seguir con la auditoría (para auditar lo mismo que hay en producción).

### 🟡 H-02 — Sin validación de sintaxis PHP local
- `api/index.php` (795 KB), `gamification.php`, `contracts.php` y `db.php` no se pueden validar con `php -l`.
- Un error de sintaxis PHP solo aparecería en CDMON tras desplegar.
- Acción sugerida: instalar PHP CLI local o añadir un paso `php -l` en GitHub Actions antes del despliegue.

### ⚪ H-03 — Cobertura de tests baja
- 50 tests en 9 archivos frente a ~5 MB de código; las vistas docentes (`ui-docente-*`, ~1 MB) apenas están cubiertas.
- No es un bug: es contexto para las Sesiones 1–3.

### ⚪ H-04 — Avisos de fin de línea (LF → CRLF)
- Git avisa de conversión LF→CRLF en 22 archivos. Inofensivo, pero hace los *diffs* ruidosos. Opcional: añadir `.gitattributes`.

## Siguiente paso
Sesión 1 (servidor + `state.js`) pendiente de aprobación.
