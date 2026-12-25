import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const NEW_MEDALS = [
    {
        code: 'FIN_03',
        dept: 'FIN',
        name: 'Cuentas Claras',
        hint: 'Dos travesías seguidas con la brújula contable sin manchas ni correcciones demuestran quién manda en la caja.',
        icon: 'assets/medals/FIN_03.svg'
    },
    {
        code: 'FIN_04',
        dept: 'FIN',
        name: 'Reserva Estratégica',
        hint: 'Quien guarda oxígeno de sobra tras cruzar la tormenta puede mirar al siguiente tramo sin vértigo.',
        icon: 'assets/medals/FIN_04.svg'
    },
    {
        code: 'TEC_04',
        dept: 'TEC',
        name: 'Plano Maestro',
        hint: 'Antes de pedir permiso para cruzar el cielo, el boceto de la nave debe brillar sin tachones.',
        icon: 'assets/medals/TEC_04.svg'
    },
    {
        code: 'OPS_04',
        dept: 'OPS',
        name: 'Diario de Hangar',
        hint: 'Cada ajuste que pasa de mano en mano entre planos y tornillos prepara el despegue perfecto.',
        icon: 'assets/medals/OPS_04.svg'
    },
    {
        code: 'MKT_05',
        dept: 'MKT',
        name: 'Identidad Estelar',
        hint: 'Primero se lanza el lema al cosmos; luego, la Agencia estampa el escudo definitivo en el fuselaje.',
        icon: 'assets/medals/MKT_05.svg'
    }
];

test('v2.1.36: ACHIEVEMENTS_DEF incluye las 5 nuevas medallas con pistas en clave y paridad con servidor', () => {
    const context = { console, window: {} };
    context.globalThis = context;
    vm.createContext(context);
    const configCode = fs.readFileSync('js/config.js', 'utf8') + '\n;globalThis.__ACH = ACHIEVEMENTS_DEF;';
    vm.runInContext(configCode, context);
    const defs = context.__ACH;

    assert.equal(defs.length, 47); // 45 previas + EXC_06 (Corona de los Duelos) + EXC_07 (Trono de División 1)
    const gamifPhp = fs.readFileSync('api/gamification.php', 'utf8');

    for (const m of NEW_MEDALS) {
        const found = defs.find(d => d.code === m.code);
        assert.ok(found, `Falta ${m.code} en ACHIEVEMENTS_DEF`);
        assert.equal(found.dept, m.dept);
        assert.equal(found.roleBonusDept, m.dept);
        assert.equal(found.category, 'ROL');
        assert.equal(found.name, m.name);
        assert.equal(found.hint, m.hint);
        assert.equal(found.icon, m.icon);
        assert.equal(found.repeatable, false);
        assert.equal(found.stealable, false);
        assert.equal(found.requiresFeature, null);

        // No debe revelar cifras ni códigos literales en el hint
        assert.equal(/\d|DOC_|AESA|1\.200|7,5/.test(found.hint), false, `El hint de ${m.code} no debe revelar cifras ni códigos`);

        // Debe existir también en getAchievementCatalogServer()
        assert.ok(gamifPhp.includes(`'${m.code}' => ['name' => '${m.name}'`), `Falta ${m.code} en api/gamification.php`);

        // Debe existir su SVG válido con IDs propios
        assert.ok(fs.existsSync(m.icon), `Falta SVG ${m.icon}`);
        const svg = fs.readFileSync(m.icon, 'utf8');
        assert.ok(svg.includes('viewBox="0 0 512 512"'), `${m.icon} debe usar viewBox 512x512`);
    }
});

test('v2.1.36: Evaluación retroactiva en api/gamification.php antes de GLB_11 y sin UTF-8 BOM', () => {
    const gamifPhp = fs.readFileSync('api/gamification.php', 'utf8');
    const idxBlock7c = gamifPhp.indexOf('// 7c. Medallas de rol retroactivas');
    const idxGlb11 = gamifPhp.indexOf('// 8. Sinergia Departamental GLB_11');
    assert.ok(idxBlock7c > 0, 'Debe existir bloque 7c');
    assert.ok(idxGlb11 > idxBlock7c, 'El bloque 7c debe ejecutarse antes de GLB_11 para disparar sinergia retroactiva');

    const block7c = gamifPhp.slice(idxBlock7c, idxGlb11);
    assert.ok(block7c.includes('brandIdentity_dec') && block7c.includes("DELIVERED_TO_TEACHER"));
    assert.ok(block7c.includes('preliminaryReport') && block7c.includes('launchLicense'));
    assert.ok(block7c.includes('hoja_taller_fyq') && block7c.includes('$hojaHistCountOps >= 3'));
    assert.ok(block7c.includes("'budgetInitial'") && block7c.includes('$ecoMaxStreak >= 2'));
    assert.ok(block7c.includes('recalculateCompanyBalanceServer($co)') && block7c.includes('$coBalance >= 1200.0'));

    // Ningún archivo crítico debe tener UTF-8 BOM (EF BB BF)
    for (const f of ['js/config.js', 'api/gamification.php', 'api/index.php', 'index.html', 'sw.js', '.htaccess']) {
        const buf = fs.readFileSync(f);
        const hasBom = buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
        assert.equal(hasBom, false, `${f} no debe tener UTF-8 BOM`);
    }
});

test('v2.1.36 [Seguridad OPS_04]: hoja_taller_fyq.history es de solo lectura en POST /api/state y generado en servidor en SUBMIT/CEO_REVIEW', () => {
    const apiIdx = fs.readFileSync('api/index.php', 'utf8');
    assert.ok(apiIdx.includes("deliverables y pressReleases son 100% solo lectura para alumnos en POST /api/state"));
    assert.equal(apiIdx.includes("foreach ((is_array(\$lDel['history']"), false, 'POST /api/state no debe fusionar history del cliente');
    assert.equal(apiIdx.includes("is_array(\$inner['history']"), false, 'SUBMIT/CEO_REVIEW no deben aceptar inner.history del cliente');
});

test('Hotfix PHP: api/*.php no contiene claves de array sin comillas (causa de HTTP 500 en PHP 8)', () => {
    const phpFiles = ['api/gamification.php', 'api/index.php', 'api/db.php', 'api/contracts.php'].filter(f => fs.existsSync(f));
    const offenders = [];
    for (const f of phpFiles) {
        const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/);
        lines.forEach((line, idx) => {
            if (/^\s*\/\//.test(line) || /^\s*\*/.test(line)) return;
            if (/\bfn\s*\(/.test(line)) return;
            const m = line.match(/(?:^|[,\[(\s])([a-zA-Z_][a-zA-Z0-9_]*)\s*=>/);
            if (m && !m[1].startsWith('CURLOPT_')) {
                offenders.push(`${f}:${idx + 1} (${m[1]} =>)`);
            }
        });
    }
    assert.deepEqual(offenders, [], `Claves PHP sin comillas detectadas: ${offenders.join(', ')}`);
});
