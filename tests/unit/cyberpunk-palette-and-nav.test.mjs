import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Paleta Cyberpunk 80-15-5 (mars-pink #ff2a85) y Barra Layout 2', () => {
    it('tailwind.config.js define mars-pink (#ff2a85) y mars-pink-soft (#ff66a8) en theme y safelist', () => {
        const cfg = read('tailwind.config.js');
        assert.match(cfg, /'mars-pink':\s*'#ff2a85'/);
        assert.match(cfg, /'mars-pink-soft':\s*'#ff66a8'/);
        assert.match(cfg, /'neon-pink':/);
        assert.match(cfg, /pink\|pink-soft/);
    });

    it('css/tailwind.css contiene las utilidades compiladas de mars-pink y mars-pink-soft', () => {
        const css = read('css/tailwind.css');
        assert.match(css, /\.bg-mars-pink\b/);
        assert.match(css, /\.text-mars-pink-soft\b/);
        assert.match(css, /\.border-mars-pink\b/);
        assert.match(css, /#ff2a85|255 42 133/);
    });

    it('index.html aplica esquinas bicolores, Modo Calma neutralizado, fase en rosa y #nav-container Layout 2', () => {
        const html = read('index.html');
        assert.match(html, /\.terminal-border::after[\s\S]*?#ff2a85/);
        assert.match(html, /html\[data-focus-mode="calm"\]\s+\.glow-pink/);
        assert.match(html, /html\[data-focus-mode="calm"\]\s+\.terminal-border::after/);
        assert.match(html, /id="hud-phase-badge"[^>]*bg-mars-pink\/15[^>]*text-mars-pink-soft/);
        assert.match(html, /id="nav-container"[^>]*sm:w-full/);
        assert.match(html, /id="student-nav-more-popover"[^>]*border-mars-pink\/55/);
    });

    it('js/auth.js oculta #hud-nav para admin, reparte pestañas de alumno (sm:flex-1 sm:justify-center) y ancla ⋯ Más a la derecha (sm:ml-auto)', () => {
        const auth = read('js/auth.js');
        assert.match(auth, /if\s*\(isAdmin\)\s*\{[\s\S]*?mainNav\.classList\.add\('hidden'\)/);
        assert.match(auth, /data-tab-id="\$\{t\.id\}"[^>]*sm:flex-1 sm:justify-center/);
        assert.match(auth, /id="nav-btn-student-more"[^>]*sm:ml-auto/);
    });

    it('las vistas UI limpiadas no conservan clases sueltas de indigo, purple u orange', () => {
        const uiFiles = [
            'js/ui-empresa-core.js', 'js/ui-empresa-finance.js', 'js/ui-empresa-tech.js',
            'js/ui-empresa-ops.js', 'js/ui-empresa-gov-brand.js', 'js/ui-empresa-market.js', 'js/ui-orbita.js',
            'js/ui-docente-eval.js', 'js/ui-docente-management.js', 'js/ui-docente-core.js', 'js/ui-docente-contest.js', 'js/ui-core.js'
        ];
        const strayRe = /\b(?:bg|text|border|border-[tblr]|from|to|via|ring|hover:bg|hover:text|hover:border)-(?:indigo|purple|orange|rose)-[0-9]+(?:\/[0-9]+)?\b/g;
        for (const f of uiFiles) {
            const matches = read(f).match(strayRe) || [];
            assert.equal(matches.length, 0, `Quedan clases sueltas en ${f}: ${matches.join(', ')}`);
        }
    });
});
