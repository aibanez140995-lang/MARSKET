// js/gamification.js
// --- MOTOR DE GAMIFICACIÓN, INTERRUPTORES Y CÁLCULOS CIENTÍFICOS DE FASE II (v2.0.114) ---

const gamification = {
    FEATURE_MODES: ['off', 'test', 'all'],
    IMPLEMENTED_FEATURES: ['medals'],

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
    }
};
