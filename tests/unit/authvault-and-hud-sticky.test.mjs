import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

test('api/index.php protege authVault en POST /api/state exigiendo vault válido y authUpdatedAt estricto >', () => {
    const php = fs.readFileSync(path.join(ROOT, 'api/index.php'), 'utf8');
    assert.match(
        php,
        /\$clientHasValidVault\s*=\s*!empty\(\$co\['authVault'\]\)\s*&&\s*is_array\(\$co\['authVault'\]\)\s*&&\s*!empty\(\$co\['authVault'\]\['code'\]\)\s*&&\s*is_array\(\$co\['authVault'\]\['roles'\]\s*\?\?\s*null\);/
    );
    assert.match(
        php,
        /\$coordHasUpdatedAuth\s*=\s*\$isCoord\s*&&\s*\$clientHasValidVault\s*&&\s*!empty\(\$co\['authUpdatedAt'\]\)\s*&&\s*\(\(int\)\$co\['authUpdatedAt'\]\s*>\s*\(int\)\(\$sCo\['authUpdatedAt'\]\s*\?\?\s*0\)\);/
    );
    assert.doesNotMatch(
        php,
        /\$coordHasUpdatedAuth\s*=\s*\$isCoord\s*&&\s*!empty\(\$co\['authUpdatedAt'\]\)\s*&&\s*\(!isset\(\$sCo\['authUpdatedAt'\]\)\s*\|\|\s*\$co\['authUpdatedAt'\]\s*>=\s*\$sCo\['authUpdatedAt'\]\)/
    );
    assert.match(
        php,
        /\$payload\['companies'\]\[\$studentCoId\]\s*=\s*\$otherCo;/
    );
    assert.match(
        php,
        /if\s*\(\$sAuthTs\s*>=\s*\$cAuthTs\s*\|\|\s*\(empty\(\$co\['authVault'\]\['code'\]\)\s*&&\s*!empty\(\$sCo\['authVault'\]\['code'\]\)\)\)/
    );
});

test('ui.syncHudStickyOffset usa la altura visible superior del HUD (0px si está scrolleado fuera u oculto)', () => {
    const src = fs.readFileSync(path.join(ROOT, 'js/ui-core.js'), 'utf8');
    let setVal = null;
    let hudHidden = false;
    let hudRect = { height: 96, bottom: 96 };

    const sandbox = {
        console,
        setTimeout,
        clearTimeout,
        window: {
            addEventListener() {},
            requestAnimationFrame(cb) { cb(); return 1; }
        },
        document: {
            documentElement: {
                style: {
                    setProperty(k, v) {
                        if (k === '--hud-h') setVal = v;
                    }
                }
            },
            getElementById(id) {
                if (id !== 'hud-header') return null;
                return {
                    classList: { contains: (c) => c === 'hidden' && hudHidden },
                    getBoundingClientRect: () => hudRect,
                    offsetHeight: 96
                };
            },
            addEventListener() {}
        }
    };
    vm.createContext(sandbox);
    vm.runInContext(src + '\nthis.__ui = ui;', sandbox);
    const uiObj = sandbox.__ui;

    uiObj.syncHudStickyOffset();
    assert.equal(setVal, '96px');

    hudRect = { height: 96, bottom: 40 };
    uiObj.syncHudStickyOffset();
    assert.equal(setVal, '40px');

    hudRect = { height: 96, bottom: -20 };
    uiObj.syncHudStickyOffset();
    assert.equal(setVal, '0px');

    hudRect = { height: 96, bottom: 96 };
    hudHidden = true;
    uiObj.syncHudStickyOffset();
    assert.equal(setVal, '0px');
});
