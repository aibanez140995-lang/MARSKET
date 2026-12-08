// js/gamification.js
// --- MOTOR DE GAMIFICACIÓN, INTERRUPTORES, BRENT, DISPLAY DE CARTAS Y CÁLCULOS CIENTÍFICOS (v2.0.116) ---

const gamification = {
    FEATURE_MODES: ['off', 'test', 'all'],
    IMPLEMENTED_FEATURES: ['medals', 'cards', 'league', 'brent'],

    isTestCompany(co, cid = '') {
        if (!co && !cid) return false;
        const cId = String(cid || co?.id || '').trim();
        const cls = String(co?.classGroup || '').trim().toUpperCase();
        return Boolean(
            co?.isTestCompany ||
            cls === 'TEST' ||
            cId === 'sandbox_master' ||
            cId === 'sandbox_student'
        );
    },

    getFeatureFlags(config) {
        const defaults = (typeof FEATURE_FLAGS_DEFAULT !== 'undefined')
            ? FEATURE_FLAGS_DEFAULT
            : { medals: 'off', cards: 'off', league: 'off', brent: 'off' };
        const raw = (config && config.featureFlags && typeof config.featureFlags === 'object')
            ? config.featureFlags
            : {};
        const out = {};
        for (const k of Object.keys(defaults)) {
            const v = String(raw[k] || defaults[k] || 'off').toLowerCase();
            out[k] = this.FEATURE_MODES.includes(v) ? v : 'off';
        }
        for (const k of Object.keys(raw)) {
            if (Object.prototype.hasOwnProperty.call(out, k)) continue;
            const v = String(raw[k] || '').toLowerCase();
            if (this.FEATURE_MODES.includes(v)) out[k] = v;
        }
        return out;
    },

    isFeatureEnabled(featureKey, config, co = null, cid = '') {
        if (!this.IMPLEMENTED_FEATURES.includes(String(featureKey || ''))) {
            return false;
        }
        const flags = this.getFeatureFlags(config);
        const mode = flags[featureKey] || 'off';
        if (mode === 'all') return true;
        if (mode === 'test') return this.isTestCompany(co, cid);
        return false;
    },

    getActiveAchievementsDef(config, co = null, cid = '', ignoreMedalsFlag = false) {
        if (!ignoreMedalsFlag && !this.isFeatureEnabled('medals', config, co, cid)) {
            return [];
        }
        const defs = (typeof ACHIEVEMENTS_DEF !== 'undefined' && Array.isArray(ACHIEVEMENTS_DEF))
            ? ACHIEVEMENTS_DEF
            : [];
        return defs.filter(a => {
            if (!a || !a.code) return false;
            if (!a.requiresFeature) return true;
            return this.isFeatureEnabled(a.requiresFeature, config, co, cid);
        });
    },

    getAchievementDef(code) {
        const defs = (typeof ACHIEVEMENTS_DEF !== 'undefined' && Array.isArray(ACHIEVEMENTS_DEF))
            ? ACHIEVEMENTS_DEF
            : [];
        const c = String(code || '').trim().toUpperCase();
        return defs.find(a => a && a.code === c) || null;
    },

    getFlightQuotaForPhase(phaseKey) {
        const ph = String(phaseKey || 'II').toUpperCase();
        const quotas = (typeof FLIGHT_QUOTAS_DEF !== 'undefined')
            ? FLIGHT_QUOTAS_DEF
            : { II: { min: 3, max: 10 }, III: { min: 2, max: 6 } };
        return quotas[ph] || null;
    },

    calcStoichiometryDeviationPct(naHCO3Grams, vinegarMl, acidConcPct) {
        const g = Number(naHCO3Grams);
        const ml = Number(vinegarMl);
        const conc = Number(acidConcPct);
        if (!Number.isFinite(g) || !Number.isFinite(ml) || !Number.isFinite(conc)) return null;
        if (g <= 0 || ml <= 0 || conc <= 0 || conc > 100) return null;
        // Masa molar NaHCO3 = 84.007 g/mol; CH3COOH = 60.052 g/mol (densidad aprox. dilución acuosa ~ 1.0 g/ml)
        const molNa = g / 84.007;
        const molAcid = (ml * (conc / 100)) / 60.052;
        const denom = Math.min(molNa, molAcid);
        if (denom <= 0) return null;
        return Math.round((Math.abs(molNa - molAcid) / denom) * 10000) / 100;
    },

    calcTrigDeviationPct(h1Mm, h2Mm) {
        const a = Number(h1Mm);
        const b = Number(h2Mm);
        if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) return null;
        const denom = (a + b) / 2;
        if (denom <= 0) return null;
        return Math.round((Math.abs(a - b) / denom) * 10000) / 100;
    },

    normalizeDriveUrl(url) {
        const raw = String(url || '').trim();
        if (!raw) return '';
        const folderMatch = raw.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
        if (folderMatch) return ('drive_folder:' + folderMatch[1]).toLowerCase();
        const dMatch = raw.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
        if (dMatch) return ('drive:' + dMatch[1]).toLowerCase();
        const idMatch = raw.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
        if (idMatch) return ('drive:' + idMatch[1]).toLowerCase();
        return raw.split('#')[0].split('?')[0].replace(/\/+$/, '').toLowerCase();
    },

    getTierMeta(tierNum) {
        const t = Number(tierNum) || 1;
        if (t === 4) {
            return {
                tier: 4,
                key: 'ELITE',
                label: 'ÉLITE',
                badgeLabel: 'N4/4 · ÉLITE',
                frontImg: 'assets/cards/card-t4-front.webp',
                backImg: 'assets/cards/card-t4-back.webp',
                accentHex: '#ff2a55',
                badgeClass: 'bg-rose-950/80 border-rose-500 text-rose-200'
            };
        }
        if (t === 3) {
            return {
                tier: 3,
                key: 'ORO',
                label: 'ORO',
                badgeLabel: 'N3/4 · ORO',
                frontImg: 'assets/cards/card-t3-front.webp',
                backImg: 'assets/cards/card-t3-back.webp',
                accentHex: '#ffd700',
                badgeClass: 'bg-amber-950/80 border-amber-400 text-amber-200'
            };
        }
        if (t === 2) {
            return {
                tier: 2,
                key: 'CIAN',
                label: 'CIAN',
                badgeLabel: 'N2/4 · CIAN',
                frontImg: 'assets/cards/card-t2-front.webp',
                backImg: 'assets/cards/card-t2-back.webp',
                accentHex: '#00f0ff',
                badgeClass: 'bg-cyan-950/80 border-cyan-400 text-cyan-200'
            };
        }
        return {
            tier: 1,
            key: 'ACERO',
            label: 'ACERO',
            badgeLabel: 'N1/4 · ACERO',
            frontImg: 'assets/cards/card-t1-front.webp',
            backImg: 'assets/cards/card-t1-back.webp',
            accentHex: '#94a3b8',
            badgeClass: 'bg-slate-800/90 border-slate-400 text-slate-200'
        };
    },

    getBarColorMeta(val) {
        const v = Number(val) || 0;
        if (v >= 85) return { color: '#ffd700', cls: 'bg-amber-400', label: 'Élite' };
        if (v >= 65) return { color: '#10b981', cls: 'bg-emerald-400', label: 'Sólido' };
        if (v >= 45) return { color: '#00f0ff', cls: 'bg-mars-cyan', label: 'Orbital' };
        return { color: '#f59e0b', cls: 'bg-amber-500', label: 'Alerta' };
    },

    isCustomOrIdCatalogItem(item) {
        if (!item) return false;
        const id = String(item.id || '').toUpperCase();
        const cat = String(item.category || '').toUpperCase();
        const orig = String(item.origin || '').toUpperCase();
        const name = String(item.name || '').toUpperCase();
        return id.startsWith('CUST-') || cat === 'EXTERNO' || cat === 'I+D' || cat === 'I+D LOCAL'
            || orig.includes('I+D') || name.startsWith('[ESP]') || Boolean(item.exclusiveFor)
            || Boolean(item.isCustom) || Boolean(item.isSpecial);
    },

    getBrentInfo(config, co = null, cid = '') {
        const flagOn = this.isFeatureEnabled('brent', config, co, cid);
        const b = (config && config.brent && typeof config.brent === 'object') ? config.brent : {};
        const enabled = Boolean(b.enabled);
        const baseUsd = Number(b.baseUsd) || 0;
        const currentUsd = Number(b.currentUsd) || 0;
        const mode = b.mode === 'full' ? 'full' : 'capped15';
        const history = Array.isArray(b.history) ? b.history : [];
        const prePhaseHistory = Array.isArray(b.prePhaseHistory) ? b.prePhaseHistory : [];
        let minUsd = currentUsd > 0 ? currentUsd : 0;
        let maxUsd = currentUsd > 0 ? currentUsd : 0;
        history.forEach(h => {
            const p = Number(h && h.usd) || 0;
            if (p <= 0) return;
            if (minUsd <= 0 || p < minUsd) minUsd = p;
            if (p > maxUsd) maxUsd = p;
        });
        const active = Boolean(flagOn && enabled && baseUsd > 0 && currentUsd > 0);
        const rawDeltaPct = active ? ((currentUsd - baseUsd) / baseUsd) * 100 : 0;
        const deltaPct = active
            ? (mode === 'capped15' ? Math.max(-15, Math.min(15, rawDeltaPct)) : Math.max(-80, Math.min(200, rawDeltaPct)))
            : 0;
        const multiplier = active ? Math.max(0.20, 1 + (deltaPct / 100)) : 1;
        return {
            active,
            flagOn,
            enabled,
            mode,
            baseUsd: Math.round(baseUsd * 100) / 100,
            currentUsd: Math.round(currentUsd * 100) / 100,
            rawDeltaPct: Math.round(rawDeltaPct * 100) / 100,
            deltaPct: Math.round(deltaPct * 100) / 100,
            multiplier,
            minUsd: Math.round(minUsd * 100) / 100,
            maxUsd: Math.round(maxUsd * 100) / 100,
            history,
            prePhaseHistory,
            sessionKey: String(b.sessionKey || ''),
            updatedAt: Number(b.updatedAt || 0)
        };
    },

    getEffectiveCatalogPrice(item, config, co = null, cid = '') {
        const basePrice = Math.max(0, Number(item && item.price) || 0);
        if (basePrice <= 0) return 0;
        const info = this.getBrentInfo(config, co, cid);
        if (!info.active || this.isCustomOrIdCatalogItem(item)) return basePrice;
        return Math.max(0.01, Math.round(basePrice * info.multiplier * 100) / 100);
    },

    getNextBrentSessionLabel() {
        const now = new Date();
        const names = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
        for (let add = 0; add <= 7; add++) {
            const d = new Date(now.getTime() + add * 86400000);
            const dow = d.getDay();
            if (dow === 1 || dow === 3 || dow === 5) {
                if (add === 0 && d.getHours() >= 8) continue;
                return `${names[dow]} 08:00`;
            }
        }
        return 'L/X/V 08:00';
    },

    renderBrentChartSvg(history, baseUsd = 0, heightPx = 110, prePhaseHistory = []) {
        const sessionPts = (Array.isArray(history) ? history : [])
            .filter(h => h && Number(h.usd) > 0)
            .slice(-30)
            .map(h => ({ ...h, _pre: false }));
        const firstSess = sessionPts[0] || null;
        const firstSessDate = firstSess
            ? (String(firstSess.sessionKey || '').slice(0, 10) || (firstSess.updatedAt ? new Date(firstSess.updatedAt).toISOString().slice(0, 10) : ''))
            : '';
        const prePts = (Array.isArray(prePhaseHistory) ? prePhaseHistory : [])
            .filter(h => h && Number(h.usd) > 0 && (!firstSessDate || String(h.date || '') < firstSessDate))
            .slice(-22)
            .map(h => ({ ...h, _pre: true }));
        const pts = [...prePts, ...sessionPts].slice(-35);
        if (pts.length === 0) {
            return `<div class="text-center text-[11px] font-mono text-slate-400 py-4">Sin sesiones registradas todavía.</div>`;
        }
        const vals = pts.map(p => Number(p.usd));
        const allVals = baseUsd > 0 ? [...vals, baseUsd] : vals;
        let minV = Math.min(...allVals);
        let maxV = Math.max(...allVals);
        if (maxV - minV < 1) { minV -= 1; maxV += 1; }
        const w = 320;
        const h = Number(heightPx) || 110;
        const padX = 12;
        const padY = 12;
        const innerW = w - padX * 2;
        const innerH = h - padY * 2;
        const toX = (idx) => pts.length === 1 ? w / 2 : padX + (idx / (pts.length - 1)) * innerW;
        const toY = (v) => padY + innerH - ((v - minV) / (maxV - minV)) * innerH;
        const sessionStartIdx = pts.findIndex(p => !p._pre);
        const preSegmentPts = (sessionStartIdx > 0)
            ? pts.slice(0, sessionStartIdx + 1).map((p, i) => `${toX(i).toFixed(1)},${toY(Number(p.usd)).toFixed(1)}`).join(' ')
            : (sessionStartIdx === -1 && pts.length > 1
                ? pts.map((p, i) => `${toX(i).toFixed(1)},${toY(Number(p.usd)).toFixed(1)}`).join(' ')
                : '');
        const sessSegmentPts = (sessionStartIdx >= 0 && (pts.length - sessionStartIdx) > 1)
            ? pts.slice(sessionStartIdx).map((p, offset) => `${toX(sessionStartIdx + offset).toFixed(1)},${toY(Number(p.usd)).toFixed(1)}`).join(' ')
            : '';
        const baseY = baseUsd > 0 ? toY(baseUsd) : null;
        const lastPt = pts[pts.length - 1];
        const lastX = toX(pts.length - 1);
        const lastY = toY(Number(lastPt.usd));
        const markerX = (sessionStartIdx > 0) ? toX(sessionStartIdx) : null;
        return `
        <svg viewBox="0 0 ${w} ${h}" class="w-full h-auto overflow-visible" role="img" aria-label="Evolución Índice Brent">
            ${baseY !== null ? `<line x1="${padX}" y1="${baseY.toFixed(1)}" x2="${w - padX}" y2="${baseY.toFixed(1)}" stroke="#94a3b8" stroke-dasharray="4 3" stroke-width="1" />` : ''}
            ${markerX !== null ? `<line x1="${markerX.toFixed(1)}" y1="${padY}" x2="${markerX.toFixed(1)}" y2="${h - padY}" stroke="#fbbf24" stroke-dasharray="2 2" stroke-width="1" opacity="0.6" />` : ''}
            ${markerX !== null ? `<text x="${Math.min(w - 36, markerX + 3).toFixed(1)}" y="${padY + 8}" fill="#fbbf24" font-size="8" font-family="monospace">Inicio</text>` : ''}
            ${preSegmentPts ? `<polyline fill="none" stroke="#64748b" stroke-dasharray="3 2" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" points="${preSegmentPts}" />` : ''}
            ${sessSegmentPts ? `<polyline fill="none" stroke="#00f0ff" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${sessSegmentPts}" />` : ''}
            ${pts.map((p, i) => `<circle cx="${toX(i).toFixed(1)}" cy="${toY(Number(p.usd)).toFixed(1)}" r="${i === pts.length - 1 ? 4.5 : (p._pre ? 1.8 : 2.5)}" fill="${i === pts.length - 1 ? '#fbbf24' : (p._pre ? '#64748b' : '#00f0ff')}" />`).join('')}
            <text x="${padX}" y="10" fill="#94a3b8" font-size="9" font-family="monospace">Máx ${maxV.toFixed(2)} $</text>
            <text x="${padX}" y="${h - 2}" fill="#94a3b8" font-size="9" font-family="monospace">Mín ${minV.toFixed(2)} $</text>
            <text x="${Math.min(w - 58, Math.max(padX, lastX - 18)).toFixed(1)}" y="${Math.max(12, lastY - 8).toFixed(1)}" fill="#fbbf24" font-size="10" font-weight="bold" font-family="monospace">${Number(lastPt.usd).toFixed(2)} $</text>
        </svg>`;
    }
};
