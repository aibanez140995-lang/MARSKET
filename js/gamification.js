// js/gamification.js
// --- MOTOR DE GAMIFICACIÓN, INTERRUPTORES, BRENT, DISPLAY DE CARTAS Y CÁLCULOS CIENTÍFICOS (v2.0.116) ---

const gamification = {
    FEATURE_MODES: ['off', 'test', 'all'],
    IMPLEMENTED_FEATURES: ['medals', 'cards', 'league', 'brent', 'duels', 'stockMarket'],

    isTestCompany(co, cid = '') {
        if (!co && !cid) return false;
        const cId = String(cid || co?.id || '').trim();
        const cls = String(co?.classGroup || '').trim().toUpperCase();
        return Boolean(
            co?.isTestCompany ||
            cls === 'TEST' ||
            cId === 'sandbox_master' ||
            cId === 'sandbox_student' ||
            cId === 'sandbox_phase2' ||
            cId === 'sandbox_phase3' ||
            cId === 'sandbox_phase4'
        );
    },

    getFeatureFlags(config) {
        const defaults = (typeof FEATURE_FLAGS_DEFAULT !== 'undefined')
            ? FEATURE_FLAGS_DEFAULT
            : { medals: 'off', cards: 'off', league: 'off', brent: 'off', duels: 'off', stockMarket: 'off' };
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

    normalizeStockMarketConfig(raw) {
        const def = (typeof STOCK_MARKET_CONFIG_DEFAULT !== 'undefined')
            ? STOCK_MARKET_CONFIG_DEFAULT
            : {
                engine: 'mixed',
                demandWeightPct: 15,
                demandCapPct: 2.0,
                selfInvestPolicy: 'forbid',
                diversificationCapPct: 40,
                supplyMode: 'unlimited',
                supplyTotalShares: 1000,
                duelScale: 'zerosum',
                feePct: 1.0,
                minBuysForRanking: 2,
                minInvestedUsdForRanking: 500
            };
        if (!raw || typeof raw !== 'object') return { ...def };
        const engine = ['mixed', 'fundamentals'].includes(String(raw.engine || '').toLowerCase())
            ? String(raw.engine).toLowerCase()
            : def.engine;
        const parseNum = (v, fallback) => {
            if (v === null || v === undefined || v === '' || typeof v === 'boolean') return fallback;
            const n = Number(v);
            return Number.isFinite(n) ? n : fallback;
        };
        const demandWeightPct = Math.max(5, Math.min(30, Math.round(parseNum(raw.demandWeightPct, def.demandWeightPct))));
        const demandCapPct = Math.max(0.5, Math.min(4.0, Math.round(parseNum(raw.demandCapPct, def.demandCapPct) * 100) / 100));
        const selfInvestPolicy = ['forbid', 'low', 'std'].includes(String(raw.selfInvestPolicy || '').toLowerCase())
            ? String(raw.selfInvestPolicy).toLowerCase()
            : def.selfInvestPolicy;
        const diversificationCapPct = Math.max(25, Math.min(50, Math.round(parseNum(raw.diversificationCapPct, def.diversificationCapPct))));
        const supplyMode = ['unlimited', 'limited'].includes(String(raw.supplyMode || '').toLowerCase())
            ? String(raw.supplyMode).toLowerCase()
            : def.supplyMode;
        const supplyTotalShares = Math.max(500, Math.min(10000, Math.round(parseNum(raw.supplyTotalShares, def.supplyTotalShares))));
        const duelScale = ['zerosum', 'v2173'].includes(String(raw.duelScale || '').toLowerCase())
            ? String(raw.duelScale).toLowerCase()
            : def.duelScale;
        const feePct = Math.max(0, Math.min(3.0, Math.round(parseNum(raw.feePct, def.feePct) * 100) / 100));
        const minBuysForRanking = Math.max(1, Math.min(10, Math.round(parseNum(raw.minBuysForRanking, def.minBuysForRanking))));
        const minInvestedUsdForRanking = Math.max(0, Math.min(1000, Math.round(parseNum(raw.minInvestedUsdForRanking, def.minInvestedUsdForRanking) * 100) / 100));
        return {
            engine,
            demandWeightPct,
            demandCapPct,
            selfInvestPolicy,
            diversificationCapPct,
            supplyMode,
            supplyTotalShares,
            duelScale,
            feePct,
            minBuysForRanking,
            minInvestedUsdForRanking
        };
    },

    computeStockIpoPrice(igeVal) {
        const ige = Number.isFinite(Number(igeVal)) ? Number(igeVal) : 50;
        const raw = 10 + (ige - 50) * 0.12;
        return Math.round(Math.max(4, Math.min(16, raw)) * 100) / 100;
    },

    getStockDuelBridgeBonusPct(rank, groupSize = 8, duelScale = 'zerosum') {
        const r = Math.floor(Number(rank) || 0);
        if (r <= 0) return 0;
        const gs = Math.max(1, Math.floor(Number(groupSize) || 8));
        const isZeroSum = duelScale !== 'v2173';
        let table;
        if (gs > 4) {
            table = isZeroSum ? [4, 2, 1, 0, 0, -1, -2, -4] : [6, 4, 2, 1, 0, 0, -2, -4];
        } else if (gs === 3) {
            table = isZeroSum ? [3, 0, -3] : [6, 2, -3];
        } else {
            table = isZeroSum ? [3, 1, -1, -3] : [6, 2, 0, -3];
        }
        return Number(table[r - 1] ?? 0);
    },

    computeStockSessionPriceQuote({
        prevPrice = 10,
        deltaIgeCore = 0,
        sanctionDeltaPct = 0,
        newOrbitaPubs = 0,
        duelBonusPct = 0,
        studentBuyUsd = 0,
        studentSellUsd = 0,
        studentHeldPreBuy = 0,
        config = null
    } = {}) {
        const cfg = this.normalizeStockMarketConfig(config);
        const pPrev = Math.max(2, Number(prevPrice) || 10);
        const dIgeRaw = Number(deltaIgeCore) || 0;
        const dIgeEff = Math.abs(dIgeRaw) >= 0.05 ? dIgeRaw : 0;
        const fundPct = dIgeEff * 1.2
            + (Number(sanctionDeltaPct) || 0)
            + Math.max(0, Number(newOrbitaPubs) || 0) * 1.5
            + (Number(duelBonusPct) || 0);
        let movePct = fundPct;
        let demandPct = 0;
        if (cfg.engine === 'mixed') {
            const bUsd = Math.max(0, Number(studentBuyUsd) || 0);
            const sUsd = Math.max(0, Number(studentSellUsd) || 0);
            const totUsd = bUsd + sUsd;
            const netUsd = bUsd - sUsd;
            const demW = cfg.demandWeightPct / 100;
            const demCap = cfg.demandCapPct;
            if (totUsd > 0) {
                const normFlow = netUsd / Math.max(500, totUsd);
                demandPct = Math.max(-demCap, Math.min(demCap, normFlow * demCap));
            }
            if (cfg.supplyMode === 'limited' && bUsd > sUsd) {
                const occ = Math.max(0, Number(studentHeldPreBuy) || 0) / Math.max(1, cfg.supplyTotalShares);
                if (occ > 0.75) {
                    const ratio = Math.min(1, (occ - 0.75) / 0.25);
                    const scarcityBoost = 0.5 + (0.5 * ratio);
                    demandPct = Math.max(-demCap, Math.min(demCap, demandPct + scarcityBoost));
                }
            }
            movePct = (fundPct * (1 - demW)) + demandPct;
        }
        const clampedPct = Math.max(-8, Math.min(8, movePct));
        const newPrice = Math.round(Math.max(2, pPrev * (1 + clampedPct / 100)) * 100) / 100;
        return {
            newPrice,
            changePct: Math.round(((newPrice - pPrev) / pPrev) * 10000) / 100,
            fundPct: Math.round(fundPct * 100) / 100,
            demandPct: Math.round(demandPct * 100) / 100
        };
    },

    computeStockBuyMaxAllowed({
        price = 10,
        freeCashUsd = 0,
        netWorthUsd = 1000,
        currentPosValueUsd = 0,
        pendingBuyUsd = 0,
        isOwnCompany = false,
        config = null
    } = {}) {
        const cfg = this.normalizeStockMarketConfig(config);
        const feeRate = cfg.feePct / 100;
        const maxPct = isOwnCompany
            ? (cfg.selfInvestPolicy === 'forbid' ? 0 : (cfg.selfInvestPolicy === 'low' ? 20 : cfg.diversificationCapPct))
            : cfg.diversificationCapPct;
        if (maxPct <= 0) {
            return { maxPct: 0, maxOrderUsd: 0, maxShares: 0, blockedByInsider: true };
        }
        const capUsd = (maxPct / 100) * Math.max(1, Number(netWorthUsd) || 1000);
        const roomUsd = Math.max(0, capUsd - Math.max(0, Number(currentPosValueUsd) || 0) - Math.max(0, Number(pendingBuyUsd) || 0));
        const maxByCapUsd = roomUsd * (1 + feeRate);
        const maxOrderUsd = Math.round(Math.max(0, Math.min(Math.max(0, Number(freeCashUsd) || 0), maxByCapUsd)) * 100) / 100;
        const unitCost = Math.max(0.01, (Number(price) || 10) * (1 + feeRate));
        const maxShares = Math.floor(maxOrderUsd / unitCost);
        return { maxPct, maxOrderUsd, maxShares, blockedByInsider: false };
    },

    allocateProportionalShares(requests, availableShares) {
        const avail = Math.max(0, Math.floor(Number(availableShares) || 0));
        const out = {};
        let totalReq = 0;
        const list = Array.isArray(requests) ? requests : [];
        for (const r of list) {
            const id = String(r.id);
            const qty = Math.max(0, Math.floor(Number(r.desiredQty) || 0));
            out[id] = 0;
            totalReq += qty;
        }
        if (avail <= 0 || totalReq <= 0) return out;
        if (totalReq <= avail) {
            for (const r of list) out[String(r.id)] = Math.max(0, Math.floor(Number(r.desiredQty) || 0));
            return out;
        }
        let assigned = 0;
        const rems = [];
        for (const r of list) {
            const id = String(r.id);
            const qty = Math.max(0, Math.floor(Number(r.desiredQty) || 0));
            if (qty <= 0) continue;
            const exact = (avail * qty) / totalReq;
            const base = Math.min(qty, Math.floor(exact));
            out[id] = base;
            assigned += base;
            rems.push({ id, rem: exact - base, qty, createdAt: Number(r.createdAt) || 0 });
        }
        let leftover = avail - assigned;
        rems.sort((a, b) => (b.rem - a.rem) || (a.createdAt - b.createdAt) || (a.id < b.id ? -1 : (a.id > b.id ? 1 : 0)));
        for (const item of rems) {
            if (leftover <= 0) break;
            if (out[item.id] < item.qty) {
                out[item.id] += 1;
                leftover -= 1;
            }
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
                badgeClass: 'bg-mars-pink/20 border-mars-pink text-mars-pink-soft'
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
        if (v >= 78) return {
            color: '#ff66a8',
            bg: 'linear-gradient(90deg, #ff0055 0%, #ff66a8 100%)',
            glow: '0 0 8px rgba(255, 0, 85, 0.7)',
            cls: 'bg-mars-magenta',
            textCls: 'text-mars-pink-soft',
            label: 'Élite'
        };
        if (v >= 65) return {
            color: '#ffd700',
            bg: 'linear-gradient(90deg, #f59e0b 0%, #ffd700 100%)',
            glow: '0 0 6px rgba(255, 215, 0, 0.35)',
            cls: 'bg-amber-400',
            textCls: 'text-amber-400',
            label: 'Oro'
        };
        if (v >= 50) return {
            color: '#00f0ff',
            bg: '#00f0ff',
            glow: '0 0 5px rgba(0, 240, 255, 0.35)',
            cls: 'bg-mars-cyan',
            textCls: 'text-mars-cyan',
            label: 'Cian'
        };
        return {
            color: '#cbd5e1',
            bg: '#94a3b8',
            glow: 'none',
            cls: 'bg-slate-400',
            textCls: 'text-slate-300',
            label: 'Acero'
        };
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
        const multiplier = active ? Math.round(Math.max(0.20, 1 + (deltaPct / 100)) * 1e6) / 1e6 : 1;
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
        const dowMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
        let hourNow = 0;
        let dowNow = 0;
        try {
            const parts = new Intl.DateTimeFormat('en-US', {
                timeZone: 'Europe/Madrid',
                weekday: 'short',
                hour: '2-digit',
                hour12: false
            }).formatToParts(now);
            const get = (t) => (parts.find(p => p.type === t) || {}).value || '';
            hourNow = Number(get('hour')) % 24;
            dowNow = dowMap[get('weekday')] ?? now.getDay();
        } catch (e) {
            hourNow = now.getHours();
            dowNow = now.getDay();
        }
        for (let add = 0; add <= 7; add++) {
            const dow = (dowNow + add) % 7;
            if (dow === 1 || dow === 3 || dow === 5) {
                if (add === 0 && hourNow >= 8) continue;
                return `${names[dow]} 08:00`;
            }
        }
        return 'L/X/V 08:00';
    },

    renderBrentChartSvg(history, baseUsd = 0, heightPx = 110, prePhaseHistory = [], opts = {}) {
        const safeBaseUsd = Number.isFinite(Number(baseUsd)) && Number(baseUsd) > 0 ? Number(baseUsd) : 0;
        const sessionPts = (Array.isArray(history) ? history : [])
            .filter(h => h && Number.isFinite(Number(h.usd)) && Number(h.usd) > 0)
            .slice(-30)
            .map(h => ({ ...h, _pre: false }));
        const firstSess = sessionPts[0] || null;
        const firstSessDateObj = firstSess && firstSess.updatedAt ? new Date(firstSess.updatedAt) : null;
        const firstSessIso = (firstSessDateObj && !isNaN(firstSessDateObj.getTime())) ? firstSessDateObj.toISOString().slice(0, 10) : '';
        const firstSessDate = firstSess
            ? (String(firstSess.sessionKey || '').slice(0, 10) || firstSessIso)
            : '';
        const prePts = (Array.isArray(prePhaseHistory) ? prePhaseHistory : [])
            .filter(h => h && Number.isFinite(Number(h.usd)) && Number(h.usd) > 0 && (!firstSessDate || String(h.date || '') < firstSessDate))
            .slice(-22)
            .map(h => ({ ...h, _pre: true }));
        const pts = [...prePts, ...sessionPts].slice(-35);
        if (pts.length === 0) {
            return `<div class="text-center text-[11px] font-mono text-slate-400 py-4">Sin sesiones registradas todavía.</div>`;
        }
        const vals = pts.map(p => Number(p.usd));
        const allVals = safeBaseUsd > 0 ? [...vals, safeBaseUsd] : vals;
        let minV = Math.min(...allVals);
        let maxV = Math.max(...allVals);
        if (maxV - minV < 1) { minV -= 1; maxV += 1; }
        const theme = (opts && opts.theme === 'light') ? 'light' : 'dark';
        if (theme === 'light') {
            const rawMin = Math.min(...allVals);
            const rawMax = Math.max(...allVals);
            const padRange = Math.max(0.6, (rawMax - rawMin) * 0.12);
            const lMin = rawMin - padRange * 0.4;
            const lMax = rawMax + padRange * 0.4;
            const w = 340;
            const h = Number(heightPx) || 144;
            const padLeft = 8;
            const padRight = 64;
            const padTop = 22;
            const padBottom = 14;
            const innerW = w - padLeft - padRight;
            const innerH = h - padTop - padBottom;
            const toX = (idx) => pts.length === 1 ? padLeft + innerW / 2 : padLeft + (idx / (pts.length - 1)) * innerW;
            const toY = (v) => padTop + innerH - ((v - lMin) / (lMax - lMin)) * innerH;
            const sessionStartIdx = pts.findIndex(p => !p._pre);
            const preSegmentPts = (sessionStartIdx > 0)
                ? pts.slice(0, sessionStartIdx + 1).map((p, i) => `${toX(i).toFixed(1)},${toY(Number(p.usd)).toFixed(1)}`).join(' ')
                : (sessionStartIdx === -1 && pts.length > 1
                    ? pts.map((p, i) => `${toX(i).toFixed(1)},${toY(Number(p.usd)).toFixed(1)}`).join(' ')
                    : '');
            const sessCoords = (sessionStartIdx >= 0 && (pts.length - sessionStartIdx) > 1)
                ? pts.slice(sessionStartIdx).map((p, offset) => ({
                    x: toX(sessionStartIdx + offset),
                    y: toY(Number(p.usd))
                }))
                : [];
            const sessSegmentPts = sessCoords.map(c => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
            const sessAreaPts = sessCoords.length > 1
                ? `${sessCoords[0].x.toFixed(1)},${(padTop + innerH).toFixed(1)} ${sessSegmentPts} ${sessCoords[sessCoords.length - 1].x.toFixed(1)},${(padTop + innerH).toFixed(1)}`
                : '';
            const baseY = baseUsd > 0 ? toY(baseUsd) : null;
            const lastPt = pts[pts.length - 1];
            const lastVal = Number(lastPt.usd);
            const lastY = toY(lastVal);
            const clampedLastY = Math.max(padTop + 9, Math.min(padTop + innerH - 9, lastY));
            const markerX = (sessionStartIdx > 0) ? toX(sessionStartIdx) : null;
            const deltaRef = (opts && typeof opts.deltaPct === 'number')
                ? opts.deltaPct
                : (baseUsd > 0 ? ((lastVal - baseUsd) / baseUsd) * 100 : 0);
            const isUp = deltaRef > 0.05;
            const isDown = deltaRef < -0.05;
            const sessColor = isUp ? '#be123c' : (isDown ? '#047857' : '#0369a1');
            const areaFill = isUp ? 'rgba(190,18,60,0.10)' : (isDown ? 'rgba(4,120,87,0.10)' : 'rgba(3,105,161,0.10)');
            return `
            <svg viewBox="0 0 ${w} ${h}" class="w-full h-auto" role="img" aria-label="Evolución Índice Brent">
                <line x1="${padLeft}" y1="${padTop}" x2="${w - padRight}" y2="${padTop}" stroke="#e7e5e4" stroke-width="1" />
                <line x1="${padLeft}" y1="${(padTop + innerH).toFixed(1)}" x2="${w - padRight}" y2="${(padTop + innerH).toFixed(1)}" stroke="#e7e5e4" stroke-width="1" />
                ${baseY !== null ? `<line x1="${padLeft}" y1="${baseY.toFixed(1)}" x2="${w - padRight}" y2="${baseY.toFixed(1)}" stroke="#a8a29e" stroke-dasharray="4 3" stroke-width="1" />` : ''}
                ${markerX !== null ? `<line x1="${markerX.toFixed(1)}" y1="${padTop - 4}" x2="${markerX.toFixed(1)}" y2="${(padTop + innerH).toFixed(1)}" stroke="#8B0000" stroke-dasharray="2 2" stroke-width="1.2" opacity="0.75" />` : ''}
                ${markerX !== null ? `<text x="${Math.max(padLeft + 18, Math.min(w - padRight - 18, markerX)).toFixed(1)}" y="13" text-anchor="middle" fill="#8B0000" font-size="11" font-weight="bold" font-family="ui-monospace, monospace">Inicio</text>` : ''}
                ${sessAreaPts ? `<polygon fill="${areaFill}" points="${sessAreaPts}" />` : ''}
                ${preSegmentPts ? `<polyline fill="none" stroke="#a8a29e" stroke-dasharray="3 3" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" points="${preSegmentPts}" />` : ''}
                ${sessSegmentPts ? `<polyline fill="none" stroke="${sessColor}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" points="${sessSegmentPts}" />` : ''}
                ${pts.map((p, i) => {
                    if (p._pre && i % 3 !== 0) return '';
                    const r = i === pts.length - 1 ? 4.5 : (p._pre ? 2 : 3);
                    const fill = i === pts.length - 1 ? '#8B0000' : (p._pre ? '#a8a29e' : sessColor);
                    return `<circle cx="${toX(i).toFixed(1)}" cy="${toY(Number(p.usd)).toFixed(1)}" r="${r}" fill="${fill}" />`;
                }).join('')}
                <text x="${w - padRight + 6}" y="${padTop + 4}" fill="#57534e" font-size="11" font-family="ui-monospace, monospace">${rawMax.toFixed(2)}</text>
                <text x="${w - padRight + 6}" y="${(padTop + innerH + 3).toFixed(1)}" fill="#57534e" font-size="11" font-family="ui-monospace, monospace">${rawMin.toFixed(2)}</text>
                <rect x="${w - padRight + 4}" y="${(clampedLastY - 9).toFixed(1)}" width="58" height="18" rx="3" fill="#111111" />
                <text x="${w - padRight + 33}" y="${(clampedLastY + 4).toFixed(1)}" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="bold" font-family="ui-monospace, monospace">${lastVal.toFixed(2)}</text>
            </svg>`;
        }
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
            ${baseY !== null ? `<line x1="${padX}" y1="${baseY.toFixed(1)}" x2="${w - padX}" y2="${baseY.toFixed(1)}" stroke="var(--mars-chart-muted, #94a3b8)" stroke-dasharray="4 3" stroke-width="1" />` : ''}
            ${markerX !== null ? `<line x1="${markerX.toFixed(1)}" y1="${padY}" x2="${markerX.toFixed(1)}" y2="${h - padY}" stroke="var(--mars-chart-amber, #fbbf24)" stroke-dasharray="2 2" stroke-width="1" opacity="0.6" />` : ''}
            ${markerX !== null ? `<text x="${Math.min(w - 36, markerX + 3).toFixed(1)}" y="${padY + 8}" fill="var(--mars-chart-amber, #fbbf24)" font-size="8" font-family="monospace">Inicio</text>` : ''}
            ${preSegmentPts ? `<polyline fill="none" stroke="var(--mars-chart-muted, #64748b)" stroke-dasharray="3 2" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" points="${preSegmentPts}" />` : ''}
            ${sessSegmentPts ? `<polyline fill="none" stroke="var(--mars-chart-cyan, #00f0ff)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${sessSegmentPts}" />` : ''}
            ${pts.map((p, i) => `<circle cx="${toX(i).toFixed(1)}" cy="${toY(Number(p.usd)).toFixed(1)}" r="${i === pts.length - 1 ? 4.5 : (p._pre ? 1.8 : 2.5)}" fill="${i === pts.length - 1 ? 'var(--mars-chart-amber, #fbbf24)' : (p._pre ? 'var(--mars-chart-muted, #64748b)' : 'var(--mars-chart-cyan, #00f0ff)')}" />`).join('')}
            <text x="${padX}" y="10" fill="var(--mars-chart-muted, #94a3b8)" font-size="9" font-family="monospace">Máx ${maxV.toFixed(2)} $</text>
            <text x="${padX}" y="${h - 2}" fill="var(--mars-chart-muted, #94a3b8)" font-size="9" font-family="monospace">Mín ${minV.toFixed(2)} $</text>
            <text x="${Math.min(w - 58, Math.max(padX, lastX - 18)).toFixed(1)}" y="${Math.max(12, lastY - 8).toFixed(1)}" fill="var(--mars-chart-amber, #fbbf24)" font-size="10" font-weight="bold" font-family="monospace">${Number(lastPt.usd).toFixed(2)} $</text>
        </svg>`;
    },

    _isValidDriveUrl(url) {
        const s = String(url || '').trim();
        if (!s || /\s/.test(s) || /\/copy(?:[/?#]|$)/i.test(s) || /\/template\/preview(?:[/?#]|$)/i.test(s)) return false;
        if (typeof GOOGLE_DRIVE_REGEX !== 'undefined') return GOOGLE_DRIVE_REGEX.test(s);
        return /^https:\/\/(docs|drive)\.google\.com\/((document|spreadsheets|presentation|file)\/(u\/\d+\/)?(d\/)?[a-zA-Z0-9_-]+(\/[a-zA-Z0-9_.-]*)*|drive\/(u\/\d+\/)?folders\/[a-zA-Z0-9_-]+|open\?id=[a-zA-Z0-9_-]+)(\?[^"'\s<>]*)?(#[^"'\s<>]*)?$/.test(s);
    },

    _normalizeDriveUrl(url) {
        return this.normalizeDriveUrl(url);
    },

    _getContractDeadlineMs(delivKey, config = {}) {
        const defaults = {
            budgetInitial: '2026-11-20T23:59',
            preliminaryReport: '2026-12-15T23:59',
            brandIdentity_dec: '2026-12-15T23:59',
            budgetPostProto: '2027-02-15T23:59',
            balanceSheet: '2027-03-31T23:59',
            businessModelCanvas: '2027-04-23T23:59',
            phase3Close: '2027-03-31T23:59'
        };
        const sched = (config && config.deliverableSchedule && config.deliverableSchedule[delivKey]) || {};
        const deadlinesMap = (config && config.deadlines && typeof config.deadlines === 'object') ? config.deadlines : {};
        const p3Sched = (delivKey === 'phase3Close' && config && config.phaseSchedule && config.phaseSchedule.III)
            ? config.phaseSchedule.III
            : null;
        const p3Legacy = (delivKey === 'phase3Close' && config && config.phaseDeadlines && config.phaseDeadlines.III)
            ? config.phaseDeadlines.III
            : null;
        const p3Cfg = p3Sched
            ? (p3Sched.end || p3Sched.closeDate || p3Sched.deadline || (p3Legacy && (p3Legacy.closeDate || p3Legacy.deadline)) || '')
            : (p3Legacy ? (p3Legacy.closeDate || p3Legacy.deadline || '') : '');
        let defFromCatalog = '';
        if (typeof DELIVERABLES_DEF !== 'undefined' && Array.isArray(DELIVERABLES_DEF)) {
            const defItem = DELIVERABLES_DEF.find(d => d && d.key === delivKey);
            if (defItem && defItem.defaultDate) defFromCatalog = defItem.defaultDate;
        }
        let raw = [
            sched.deadline,
            sched.dueDate,
            sched.date,
            deadlinesMap[delivKey],
            p3Cfg,
            defFromCatalog,
            defaults[delivKey]
        ].map(v => String(v || '').trim()).find(Boolean) || '';
        if (!raw) return 0;
        if (typeof state !== 'undefined' && typeof state._parseMadridDateMs === 'function') {
            const parsed = state._parseMadridDateMs(raw, true);
            if (Number.isFinite(parsed)) return parsed;
        }
        if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) raw += 'T23:59:59';
        else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) raw += ':59';
        const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);
        if (!m) {
            const p = Date.parse(raw);
            return Number.isFinite(p) ? p : 0;
        }
        const [_, yr, mo, da, hr, mi, sc] = m;
        const targetUtcLike = Date.UTC(Number(yr), Number(mo) - 1, Number(da), Number(hr), Number(mi), Number(sc), 999);
        try {
            const dtf = new Intl.DateTimeFormat('en-GB', {
                timeZone: 'Europe/Madrid',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hourCycle: 'h23'
            });
            let guess = targetUtcLike;
            for (let i = 0; i < 2; i++) {
                const parts = {};
                dtf.formatToParts(new Date(guess)).forEach(p => {
                    if (p.type !== 'literal') parts[p.type] = Number(p.value);
                });
                const hVal = parts.hour === 24 ? 0 : parts.hour;
                const madridAsUtc = Date.UTC(parts.year, (parts.month || 1) - 1, parts.day || 1, hVal || 0, parts.minute || 0, parts.second || 0, 999);
                guess += (targetUtcLike - madridAsUtc);
            }
            return Number.isFinite(guess) ? guess : (targetUtcLike - 3600000);
        } catch (e) {
            return targetUtcLike - 3600000;
        }
    },

    _parseSafeTsMs(val) {
        if (typeof val === 'number' && Number.isFinite(val)) return val > 0 && val < 1e12 ? val * 1000 : val;
        const s = String(val || '').trim();
        if (!s) return 0;
        if (/^\d+$/.test(s)) {
            const n = Number(s);
            return n < 1e12 ? n * 1000 : n;
        }
        const p = Date.parse(s);
        return Number.isFinite(p) ? p : 0;
    },

    _getMadridDateParts(ms) {
        const dt = new Date(ms);
        try {
            const parts = new Intl.DateTimeFormat('en-GB', {
                timeZone: 'Europe/Madrid',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                weekday: 'short',
                hour: '2-digit',
                minute: '2-digit',
                hour12: false
            }).formatToParts(dt);
            const map = {};
            parts.forEach(p => { map[p.type] = p.value; });
            const wdMap = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
            return {
                year: Number(map.year),
                month: Number(map.month),
                day: Number(map.day),
                hour: Number(map.hour === '24' ? 0 : map.hour),
                minute: Number(map.minute),
                dow: wdMap[map.weekday] || 1
            };
        } catch (e) {
            const d = dt.getUTCDay();
            return {
                year: dt.getUTCFullYear(),
                month: dt.getUTCMonth() + 1,
                day: dt.getUTCDate(),
                hour: dt.getUTCHours(),
                minute: dt.getUTCMinutes(),
                dow: d === 0 ? 7 : d
            };
        }
    },

    _madridMidnightMs(year, month, day) {
        const y = String(year).padStart(4, '0');
        const m = String(month).padStart(2, '0');
        const d = String(day).padStart(2, '0');
        return this._parseMadridIsoToMs(`${y}-${m}-${d}T00:00:00`);
    },

    _parseMadridIsoToMs(isoLocal) {
        const m = String(isoLocal || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
        if (!m) return 0;
        const targetUtcLike = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || 0));
        try {
            const dtf = new Intl.DateTimeFormat('en-GB', {
                timeZone: 'Europe/Madrid',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hourCycle: 'h23'
            });
            let guess = targetUtcLike;
            for (let i = 0; i < 2; i++) {
                const parts = {};
                dtf.formatToParts(new Date(guess)).forEach(p => {
                    if (p.type !== 'literal') parts[p.type] = Number(p.value);
                });
                const hVal = parts.hour === 24 ? 0 : parts.hour;
                const madridAsUtc = Date.UTC(parts.year, (parts.month || 1) - 1, parts.day || 1, hVal || 0, parts.minute || 0, parts.second || 0);
                guess += (targetUtcLike - madridAsUtc);
            }
            return Number.isFinite(guess) ? guess : (targetUtcLike - 3600000);
        } catch (e) {
            return targetUtcLike - 3600000;
        }
    },

    /**
     * Retraso efectivo en ms (Europe/Madrid): lunes-viernes = 1.0x, sábado+domingo = 0.5x (48 h reales -> 24 h efectivas).
     */
    computeEffectiveDelayMs(startMs, endMs) {
        const s = Number(startMs);
        const e = Number(endMs);
        if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return 0;
        let effectiveMs = 0;
        let cursor = s;
        let guard = 0;
        while (cursor < e && guard < 4000) {
            guard++;
            const p = this._getMadridDateParts(cursor);
            const nextDate = new Date(Date.UTC(p.year, p.month - 1, p.day + 1));
            let nextMs = this._madridMidnightMs(nextDate.getUTCFullYear(), nextDate.getUTCMonth() + 1, nextDate.getUTCDate());
            if (nextMs <= cursor) nextMs = cursor + 3600000;
            const chunkEnd = Math.min(e, nextMs);
            const weight = p.dow >= 6 ? 0.5 : 1.0;
            effectiveMs += (chunkEnd - cursor) * weight;
            cursor = chunkEnd;
        }
        return Math.round(effectiveMs);
    },

    /**
     * Retrocede N horas efectivas (Europe/Madrid, fin de semana = 0.5x) desde un deadline dado.
     */
    subtractEffectiveHoursMs(deadlineMs, hours) {
        const dl = Number(deadlineMs);
        const h = Number(hours);
        if (!Number.isFinite(dl) || dl <= 0 || !Number.isFinite(h) || h <= 0) return dl;
        let remaining = h * 3600000;
        let cursor = dl;
        let guard = 0;
        while (remaining > 0 && guard < 4000) {
            guard++;
            const p = this._getMadridDateParts(Math.max(0, cursor - 1));
            let dayStartMs = this._madridMidnightMs(p.year, p.month, p.day);
            if (dayStartMs >= cursor) dayStartMs = cursor - 3600000;
            const chunkSpan = cursor - dayStartMs;
            const weight = p.dow >= 6 ? 0.5 : 1.0;
            const chunkEff = chunkSpan * weight;
            if (chunkEff >= remaining) {
                return Math.round(cursor - (remaining / weight));
            }
            remaining -= chunkEff;
            cursor = dayStartMs;
        }
        return cursor;
    },

    formatEffectiveDelayLabel(delayMs) {
        const ms = Number(delayMs);
        if (!Number.isFinite(ms) || ms <= 0) return '0 h';
        const totalHours = Math.max(1, Math.ceil(ms / 3600000));
        if (totalHours < 24) return `${totalHours} h`;
        const days = Math.floor(totalHours / 24);
        const remH = totalHours % 24;
        return remH > 0 ? `${days} d ${remH} h` : `${days} d`;
    },

    _formatMadridShortDate(ms) {
        const n = Number(ms);
        if (!Number.isFinite(n) || n <= 0) return '';
        const p = this._getMadridDateParts(n);
        return `${String(p.day).padStart(2, '0')}/${String(p.month).padStart(2, '0')}/${p.year} ${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
    },

    _formatMadridDateOnly(ms) {
        const n = Number(ms);
        if (!Number.isFinite(n) || n <= 0) return '';
        const p = this._getMadridDateParts(n);
        return `${String(p.day).padStart(2, '0')}/${String(p.month).padStart(2, '0')}/${p.year}`;
    },

    getContractRequirementsText(contractOrId, fallbackText = '', config = null) {
        const isObj = Boolean(contractOrId && typeof contractOrId === 'object');
        const cid = String(isObj ? (contractOrId.contractId || contractOrId.id || '') : (contractOrId || '')).trim().toUpperCase();
        const catalogItem = (typeof CONTRACTS_CATALOG_DEF !== 'undefined' && Array.isArray(CONTRACTS_CATALOG_DEF))
            ? CONTRACTS_CATALOG_DEF.find(x => x && String(x.id || '').toUpperCase() === cid)
            : null;
        const baseText = String(fallbackText || (isObj ? (contractOrId.requirements || '') : '') || catalogItem?.requirements || '');
        const cfg = config || (typeof state !== 'undefined' && state.data ? state.data.config : {});
        if (!cid) return baseText;

        switch (cid) {
            case 'F1-C03': {
                const dl = this._getContractDeadlineMs('brandIdentity_dec', cfg);
                const earlyMs = dl > 0 ? this.subtractEffectiveHoursMs(dl, 48) : 0;
                const dStr = earlyMs > 0 ? this._formatMadridDateOnly(earlyMs) : '';
                if (!dStr) return baseText;
                return `Registrar la Identidad Corporativa inicial completa (Logo, Misión, Visión, Valores) al menos 48 horas antes de la fecha límite oficial (antes del ${dStr}).`;
            }
            case 'F1-C05': {
                const d1 = this._getContractDeadlineMs('budgetInitial', cfg);
                const d2 = this._getContractDeadlineMs('preliminaryReport', cfg);
                const s1 = d1 > 0 ? this._formatMadridDateOnly(d1) : '';
                const s2 = d2 > 0 ? this._formatMadridDateOnly(d2) : '';
                if (!s1 || !s2) return baseText;
                return `Desviación inferior al 5% entre el presupuesto inicial del ${s1} y los costes reales computados en el prototipo del ${s2}.`;
            }
            case 'F2-C04': {
                const dl = this._getContractDeadlineMs('budgetPostProto', cfg);
                const dStr = dl > 0 ? this._formatMadridDateOnly(dl) : '';
                if (!dStr) return baseText;
                return `Entregar a tiempo el Libro de registro de ingresos y gastos FII (${dStr}) reflejando de forma exacta la inyección del patrocinio obtenido y compras sin descuadres.`;
            }
            case 'F3-C02': {
                const dl = this._getContractDeadlineMs('balanceSheet', cfg);
                const dStr = dl > 0 ? this._formatMadridDateOnly(dl) : '';
                if (!dStr) return baseText;
                return `Presentar el Libro de registro de ingresos y gastos FIII al ${dStr} con Fondo de Maniobra positivo y tesorería disponible superior a 650 €v libres en caja.`;
            }
            case 'F3-C05': {
                const dl = this._getContractDeadlineMs('phase3Close', cfg);
                const dStr = dl > 0 ? this._formatMadridDateOnly(dl) : '';
                if (!dStr) return baseText;
                return `Contratar el Pack 'Prensa Tradicional' (300 €v) o 'Despegue Híbrido' (375 €v) y justificar en un documento de Drive la ejecución del 100% de las acciones antes del ${dStr}.`;
            }
            case 'F4-C04': {
                const dl = this._getContractDeadlineMs('businessModelCanvas', cfg);
                const dStr = dl > 0 ? this._formatMadridDateOnly(dl) : '';
                if (!dStr) return baseText;
                return `Presentar el Canvas de Modelo de Negocio el ${dStr} con métricas clave cuantitativas y calificación igual o superior a 8,5/10.`;
            }
            default:
                return baseText;
        }
    },

    _getDeliverableSubInfo(deliv) {
        if (typeof deliv === 'string') {
            const url = deliv.trim();
            return {
                delivered: url !== '' && this._isValidDriveUrl(url),
                tsMs: 0,
                deliveredDateLabel: '',
                needsSubsanacion: false,
                returnCount: 0,
                resubmitted: false,
                status: url ? 'DELIVERED_TO_TEACHER' : ''
            };
        }
        if (!deliv || typeof deliv !== 'object') {
            return { delivered: false, tsMs: 0, deliveredDateLabel: '', needsSubsanacion: false, returnCount: 0, resubmitted: false, status: '' };
        }
        const url = String(deliv.driveUrl || deliv.url || '').trim();
        const status = String(deliv.status || '').trim().toUpperCase();
        const okStatuses = ['DELIVERED_TO_TEACHER', 'EVALUATED', 'GRADED', 'APPROVED'];
        const delivered = Boolean(url && this._isValidDriveUrl(url) && (status === '' || okStatuses.includes(status)));
        const needsSubsanacion = status === 'CEO_REVISION' || status === 'RETURNED_BY_TEACHER' || Boolean(deliv.returnByTeacher && !delivered);
        const tsMs = this._parseSafeTsMs(deliv.firstDeliveredAt || deliv.deliveredAt || deliv.updatedAt || 0);
        return {
            delivered,
            tsMs,
            deliveredDateLabel: tsMs > 0 ? this._formatMadridShortDate(tsMs) : '',
            needsSubsanacion,
            returnCount: Number(deliv.returnCount || 0),
            resubmitted: Boolean(deliv.resubmittedAfterTeacherReturn || deliv.wasTeacherReturned),
            status
        };
    },

    evaluateContractProgress(co, cid, phase, fullState = null) {
        const cRecord = co && co.contracts ? co.contracts[phase] : null;
        if (!cRecord || !cRecord.contractId) {
            return { mode: 'NONE', met: false, progressText: '', reasonNote: '' };
        }
        const contractId = String(cRecord.contractId).trim().toUpperCase();
        const grades = (co && co.grades && typeof co.grades === 'object') ? co.grades : {};
        const deliverables = (co && co.deliverables && typeof co.deliverables === 'object') ? co.deliverables : {};
        const cfg = (fullState && fullState.config) ? fullState.config : {};
        const fmt = (n) => Number(n).toFixed(2).replace('.', ',');

        switch (contractId) {
            case 'F1-C02': {
                const tier = String((co.sponsorData && co.sponsorData.tier) || co.sponsorAwarded || '').trim().toUpperCase();
                const met = tier === 'ORO' || tier === 'PLATA';
                return {
                    mode: 'AUTO',
                    met,
                    progressText: met ? `Patrocinio ${tier} asignado ✓` : (tier ? `Nivel actual: ${tier} (requiere ORO o PLATA)` : 'Pendiente de patrocinio ORO o PLATA'),
                    reasonNote: `Auto-validado: Patrocinio nivel ${tier} obtenido en micro-pitch.`
                };
            }
            case 'F1-C03': {
                const sub = this._getDeliverableSubInfo(deliverables.brandIdentity_dec);
                const deadlineMs = this._getContractDeadlineMs('brandIdentity_dec', cfg);
                const earlyMs = deadlineMs > 0 ? this.subtractEffectiveHoursMs(deadlineMs, 48) : 0;
                const met = Boolean(sub.delivered && sub.tsMs > 0 && earlyMs > 0 && sub.tsMs <= earlyMs);
                const dateSuffix = sub.deliveredDateLabel ? ` (${sub.deliveredDateLabel})` : '';
                let txt = 'Pendiente entrega Identidad Dic (≥ 48 h antes)';
                if (sub.needsSubsanacion) txt = `Subsanación solicitada · corregir${dateSuffix}`;
                else if (met) txt = `Entregado ≥ 48 h antes del cierre${dateSuffix} ✓`;
                else if (sub.delivered && sub.tsMs > 0 && earlyMs > 0) txt = `Entregado fuera de margen 48 h${dateSuffix}`;
                return {
                    mode: 'AUTO',
                    met,
                    needsSubsanacion: sub.needsSubsanacion,
                    deliveredDateLabel: sub.deliveredDateLabel,
                    progressText: txt,
                    reasonNote: 'Auto-validado: Identidad Corporativa inicial registrada al menos 48 horas antes del límite oficial.'
                };
            }
            case 'F1-C04': {
                const urls = new Set();
                (Array.isArray(co.aiPrompts) ? co.aiPrompts : []).forEach(p => {
                    if (!p || String(p.status || '').trim().toUpperCase() !== 'APROBADO') return;
                    const u = String(p.bitacoraUrl || '').trim();
                    if (!u || !this._isValidDriveUrl(u)) return;
                    const norm = this._normalizeDriveUrl(u);
                    if (norm) urls.add(norm);
                });
                const cnt = urls.size;
                return {
                    mode: 'AUTO',
                    met: cnt >= 4,
                    progressText: `${cnt}/4 registros IA aprobados`,
                    reasonNote: `Auto-validado: ${cnt} consultas a IA válidas y aprobadas en Bitácora.`
                };
            }
            case 'F2-C01': {
                let bestMm = 0;
                let met = false;
                (Array.isArray(co.flightTests) ? co.flightTests : []).forEach(ft => {
                    if (!ft || !ft.verified) return;
                    if (String(ft.phase || 'II').trim().toUpperCase() !== 'II') return;
                    if (!this._isValidDriveUrl(ft.videoUrl || '')) return;
                    const hVer = Number(ft.heightVerifiedMm ?? ft.heightMm ?? 0);
                    if (hVer > bestMm) bestMm = hVer;
                    if (hVer >= 8000) met = true;
                });
                const bestM = fmt(bestMm / 1000);
                return {
                    mode: 'AUTO',
                    met,
                    progressText: met ? `Apogeo verificado ${bestM} m (≥ 8,00 m ✓)` : `Mejor vuelo verificado F2: ${bestM} m / 8,00 m`,
                    reasonNote: `Auto-validado: Lanzamiento verificado en Fase II con apogeo de ${bestM} m y vídeo Drive.`
                };
            }
            case 'F2-C02': {
                let cnt = 0;
                (Array.isArray(co.flightTests) ? co.flightTests : []).forEach(ft => {
                    if (!ft || !ft.verified) return;
                    if (String(ft.phase || 'II').trim().toUpperCase() !== 'II') return;
                    if (Number(ft.trigH1Mm || 0) > 0 && Number(ft.trigH2Mm || 0) > 0) cnt++;
                });
                return {
                    mode: 'AUTO',
                    met: cnt >= 3,
                    progressText: `${cnt}/3 vuelos F2 con 2 estaciones`,
                    reasonNote: `Auto-validado: ${cnt} lanzamientos verificados en Fase II con triangulación desde dos estaciones.`
                };
            }
            case 'F2-C03': {
                const vids = new Set();
                (Array.isArray(co.flightTests) ? co.flightTests : []).forEach(ft => {
                    if (!ft || !ft.verified) return;
                    if (String(ft.phase || 'II').trim().toUpperCase() !== 'II') return;
                    if (!this._isValidDriveUrl(ft.videoUrl || '')) return;
                    const norm = this._normalizeDriveUrl(ft.videoUrl || '');
                    if (norm) vids.add(norm);
                });
                const cnt = vids.size;
                return {
                    mode: 'AUTO',
                    met: cnt >= 2,
                    progressText: `${cnt}/2 vuelos F2 con vídeo único`,
                    reasonNote: `Auto-validado: ${cnt} vuelos verificados en Fase II con grabación en Google Drive.`
                };
            }
            case 'F2-C04': {
                const sub = this._getDeliverableSubInfo(deliverables.budgetPostProto);
                const deadlineMs = this._getContractDeadlineMs('budgetPostProto', cfg);
                const onTime = Boolean(sub.delivered && sub.tsMs > 0 && (deadlineMs <= 0 || sub.tsMs <= deadlineMs));
                const rawScore = grades.ECO && grades.ECO.scores ? grades.ECO.scores.c4 : null;
                const hasScore = rawScore !== null && rawScore !== undefined && rawScore !== '' && Number.isFinite(Number(rawScore));
                const score = hasScore ? Number(rawScore) : 0;
                const met = onTime && hasScore && score >= 5.0;
                const dateSuffix = sub.deliveredDateLabel ? ` (${sub.deliveredDateLabel})` : '';
                const lateLabel = (sub.delivered && !onTime && deadlineMs > 0 && sub.tsMs > deadlineMs)
                    ? ` +${this.formatEffectiveDelayLabel(this.computeEffectiveDelayMs(deadlineMs, sub.tsMs))}`
                    : '';
                const p1 = sub.needsSubsanacion
                    ? `Subsanación solicitada${dateSuffix}`
                    : (onTime ? `Entrega en plazo${dateSuffix} ✓` : (sub.delivered ? `Fuera de plazo${lateLabel}${dateSuffix} ✗` : 'Sin entregar'));
                const p2 = hasScore ? `ECO ${fmt(score)}/10` : 'Sin nota ECO';
                return {
                    mode: 'AUTO',
                    met,
                    needsSubsanacion: sub.needsSubsanacion,
                    deliveredDateLabel: sub.deliveredDateLabel,
                    progressText: `${p1} · ${p2}`,
                    reasonNote: `Auto-validado: Libro de registro de ingresos y gastos FII entregado en plazo y aprobado en Economía (${fmt(score)}/10).`
                };
            }
            case 'F3-C01': {
                const sub = this._getDeliverableSubInfo(deliverables.hoja_taller_fyq);
                const rawScore = grades.FYQ && grades.FYQ.scores ? grades.FYQ.scores.c_ws : null;
                const hasScore = rawScore !== null && rawScore !== undefined && rawScore !== '' && Number.isFinite(Number(rawScore));
                const score = hasScore ? Number(rawScore) : 0;
                const zeroReturns = sub.returnCount === 0 && !sub.resubmitted && sub.status !== 'CEO_REVISION';
                return {
                    mode: 'AUTO',
                    met: hasScore && score >= 8.0 && zeroReturns,
                    progressText: `${hasScore ? `FYQ ${fmt(score)}/10` : 'Sin nota Taller FYQ'}${zeroReturns ? ' · 0 devoluciones ✓' : ' · Tuvo devolución ✗'}`,
                    reasonNote: `Auto-validado: Hoja de Taller calificada con ${fmt(score)}/10 en FyQ y sin devoluciones.`
                };
            }
            case 'F3-C03': {
                let b2bSum = 0;
                const b2bList = (fullState && Array.isArray(fullState.b2bContracts)) ? fullState.b2bContracts : [];
                b2bList.forEach(bc => {
                    if (!bc || String(bc.sellerCoId || '') !== String(cid || '')) return;
                    const st = String(bc.status || '').trim().toUpperCase();
                    if (st === 'APROBADO' || st === 'COMPLETADO') {
                        b2bSum += Math.max(0, Number(bc.price || 0));
                    }
                });
                let ledgerSum = 0;
                (Array.isArray(co.ledger) ? co.ledger : []).forEach(tx => {
                    if (!tx || String(tx.dept || '').trim().toUpperCase() !== 'ADUANA_B2B') return;
                    const d = Number(tx.delta || 0);
                    if (d > 0 && String(tx.concept || '').startsWith('[VENTA B2B')) ledgerSum += d;
                });
                const total = Math.round(Math.max(b2bSum, ledgerSum) * 100) / 100;
                return {
                    mode: 'AUTO',
                    met: total >= 90,
                    progressText: `Ventas B2B: ${fmt(total)} / 90,00 €v`,
                    reasonNote: `Auto-validado: Ingresos de ${fmt(total)} €v en ventas B2B aprobadas en Aduana.`
                };
            }
            case 'F3-C05': {
                const f3CloseMs = this._getContractDeadlineMs('phase3Close', cfg);
                const reqMap = { 'MK-TRA': 3, 'MK-HYB': 4 };
                let bestDone = 0;
                let bestReq = 3;
                let met = false;
                (Array.isArray(co.marketingCampaigns) ? co.marketingCampaigns : []).forEach(mc => {
                    if (!mc || met) return;
                    const pkg = String(mc.packageId || '').trim().toUpperCase();
                    if (!reqMap[pkg]) return;
                    const stM = String(mc.status || '').trim().toUpperCase();
                    if (['PENDIENTE_FINANZAS', 'RECHAZADO_FINANZAS', 'RECHAZADA', 'DENEGADO'].includes(stM)) return;
                    const req = reqMap[pkg];
                    let doneInTime = 0;
                    (Array.isArray(mc.executedActions) ? mc.executedActions : []).forEach(act => {
                        if (!act || String(act.status || '').trim().toUpperCase() !== 'APROBADO_DOCENTE') return;
                        const ts = this._parseSafeTsMs(act.approvedByCoordAt || act.gradedAt || act.updatedAt || 0);
                        if (f3CloseMs <= 0 || ts <= 0 || ts <= f3CloseMs) doneInTime++;
                    });
                    if (doneInTime >= req) {
                        met = true;
                        bestDone = doneInTime;
                        bestReq = req;
                    } else if (doneInTime > bestDone) {
                        bestDone = doneInTime;
                        bestReq = req;
                    }
                });
                return {
                    mode: 'AUTO',
                    met,
                    progressText: met ? `Pack válido ${bestDone}/${bestReq} acciones ✓` : `MK-TRA/MK-HYB: ${bestDone}/${bestReq} acciones aprobadas`,
                    reasonNote: `Auto-validado: Campaña de Marketing ejecutada al 100% (${bestDone}/${bestReq} acciones aprobadas en plazo).`
                };
            }
            case 'F4-C01': {
                const raw = grades.FYQ && grades.FYQ.scores ? grades.FYQ.scores.c2 : null;
                const has = raw !== null && raw !== undefined && raw !== '' && Number.isFinite(Number(raw));
                const val = has ? Number(raw) : 0;
                return {
                    mode: 'AUTO',
                    met: has && val > 8.5,
                    progressText: has ? `Informe Final FYQ: ${fmt(val)} (> 8,5)` : 'Pendiente nota Informe Final FYQ',
                    reasonNote: `Auto-validado: Nota de ${fmt(val)}/10 en Informe Técnico Final de FyQ (> 8,5).`
                };
            }
            case 'F4-C02': {
                const raw = grades.ECO && grades.ECO.scores ? grades.ECO.scores.c5 : null;
                const has = raw !== null && raw !== undefined && raw !== '' && Number.isFinite(Number(raw));
                const val = has ? Number(raw) : 0;
                return {
                    mode: 'AUTO',
                    met: has && val > 8.5,
                    progressText: has ? `Análisis y reflexión económica: ${fmt(val)} (> 8,5)` : 'Pendiente nota Análisis y reflexión económica',
                    reasonNote: `Auto-validado: Nota de ${fmt(val)}/10 en Análisis y reflexión económica (> 8,5).`
                };
            }
            case 'F4-C03': {
                const raw = grades.LEN && grades.LEN.scores ? grades.LEN.scores.c2 : null;
                const has = raw !== null && raw !== undefined && raw !== '' && Number.isFinite(Number(raw));
                const val = has ? Number(raw) : 0;
                return {
                    mode: 'AUTO',
                    met: has && val >= 8.5,
                    progressText: has ? `Dossier LEN: ${fmt(val)} (≥ 8,5)` : 'Pendiente nota Dossier LEN',
                    reasonNote: `Auto-validado: Nota de ${fmt(val)}/10 en Dossier de Inversores (LEN ≥ 8,5).`
                };
            }
            case 'F4-C04': {
                const sub = this._getDeliverableSubInfo(deliverables.businessModelCanvas);
                const deadlineMs = this._getContractDeadlineMs('businessModelCanvas', cfg);
                const onTime = Boolean(sub.delivered && sub.tsMs > 0 && (deadlineMs <= 0 || sub.tsMs <= deadlineMs));
                const raw = grades.LYE && grades.LYE.scores ? grades.LYE.scores.c4 : null;
                const has = raw !== null && raw !== undefined && raw !== '' && Number.isFinite(Number(raw));
                const val = has ? Number(raw) : 0;
                const dateSuffix = sub.deliveredDateLabel ? ` (${sub.deliveredDateLabel})` : '';
                const lateLabel = (sub.delivered && !onTime && deadlineMs > 0 && sub.tsMs > deadlineMs)
                    ? ` +${this.formatEffectiveDelayLabel(this.computeEffectiveDelayMs(deadlineMs, sub.tsMs))}`
                    : '';
                const p1 = sub.needsSubsanacion
                    ? `Subsanación solicitada${dateSuffix}`
                    : (onTime ? `Canvas en plazo${dateSuffix} ✓` : (sub.delivered ? `Canvas fuera de plazo${lateLabel}${dateSuffix} ✗` : 'Sin entrega en plazo'));
                return {
                    mode: 'AUTO',
                    met: onTime && has && val >= 8.5,
                    needsSubsanacion: sub.needsSubsanacion,
                    deliveredDateLabel: sub.deliveredDateLabel,
                    progressText: `${p1} · ${has ? `LYE ${fmt(val)} (≥ 8,5)` : 'Sin nota LYE'}`,
                    reasonNote: `Auto-validado: Business Model Canvas entregado en plazo y calificado con ${fmt(val)}/10 en LYE.`
                };
            }
            case 'F4-C05': {
                const reqMap = { 'MK-SAT': 3, 'MK-TRA': 3, 'MK-HYB': 4, 'MK-SUP': 6 };
                let hasComplete = false;
                const scores = [];
                (Array.isArray(co.marketingCampaigns) ? co.marketingCampaigns : []).forEach(mc => {
                    if (!mc) return;
                    const stM = String(mc.status || '').trim().toUpperCase();
                    if (['PENDIENTE_FINANZAS', 'RECHAZADO_FINANZAS', 'RECHAZADA', 'DENEGADO'].includes(stM)) return;
                    const pkg = String(mc.packageId || '').trim().toUpperCase();
                    const req = reqMap[pkg] || 3;
                    let appCnt = 0;
                    (Array.isArray(mc.executedActions) ? mc.executedActions : []).forEach(act => {
                        if (!act) return;
                        if (String(act.status || '').trim().toUpperCase() === 'APROBADO_DOCENTE') {
                            appCnt++;
                            if (act.teacherScore !== undefined && act.teacherScore !== null && act.teacherScore !== '' && Number.isFinite(Number(act.teacherScore))) {
                                scores.push(Number(act.teacherScore));
                            }
                        }
                    });
                    if (appCnt >= req) hasComplete = true;
                });
                const avg = scores.length > 0 ? (scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
                return {
                    mode: 'AUTO',
                    met: hasComplete && scores.length > 0 && avg > 8.5,
                    progressText: scores.length > 0
                        ? `Media MKT: ${fmt(avg)}/10 (> 8,5)${hasComplete ? '' : ' · Falta completar campaña'}`
                        : 'Sin acciones MKT calificadas',
                    reasonNote: `Auto-validado: Campaña completada con media de ${fmt(avg)}/10 en acciones de Marketing (> 8,5).`
                };
            }
            case 'F1-C01': {
                const bomCost = (typeof state !== 'undefined' && typeof state.calculateBomCost === 'function') ? state.calculateBomCost(co) : 0;
                const okBom = bomCost > 0 && bomCost <= 280;
                const bomStr = bomCost > 0 ? `${fmt(bomCost)} €v ${okBom ? '(≤ 280 €v ✓)' : '(> 280 €v ✗)'}` : 'BOM vacío';
                return {
                    mode: 'PARTIAL',
                    met: null,
                    progressText: `BOM actual: ${bomStr} · Revisión FyQ/ECO`,
                    reasonNote: ''
                };
            }
            case 'F3-C02': {
                const bal = Number(co.balance || 0);
                const okBal = bal > 650;
                return {
                    mode: 'PARTIAL',
                    met: null,
                    progressText: `Tesorería: ${fmt(bal)} €v ${okBal ? '(> 650 €v ✓)' : '(≤ 650 €v ✗)'} · Revisión Fondo de Maniobra ECO`,
                    reasonNote: ''
                };
            }
            default:
                return {
                    mode: 'MANUAL',
                    met: null,
                    progressText: 'Revisión docente manual',
                    reasonNote: ''
                };
        }
    },

    getDuelScopeKeyForCompany(co, cid = '') {
        return this.isTestCompany(co, cid) ? 'test' : 'promo';
    },

    parseDuelMadridMs(rawStr) {
        const str = String(rawStr || '').trim();
        if (!str) return NaN;
        if (/(Z|[+-]\d{2}:?\d{2})$/i.test(str)) {
            const parsed = Date.parse(str);
            return Number.isFinite(parsed) ? parsed : NaN;
        }
        const m = str.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
        if (!m) {
            const parsed = Date.parse(str);
            return Number.isFinite(parsed) ? parsed : NaN;
        }
        const y = Number(m[1]);
        const mo = Number(m[2]);
        const d = Number(m[3]);
        const hh = Number(m[4]);
        const mm = Number(m[5]);
        const ss = Number(m[6] || 0);
        const targetUtcLike = Date.UTC(y, mo - 1, d, hh, mm, ss);
        try {
            const dtf = new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Europe/Madrid',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hourCycle: 'h23'
            });
            let guess = targetUtcLike;
            for (let i = 0; i < 2; i++) {
                const parts = {};
                dtf.formatToParts(new Date(guess)).forEach(p => {
                    if (p.type !== 'literal') parts[p.type] = Number(p.value);
                });
                const hVal = parts.hour === 24 ? 0 : parts.hour;
                const madridAsUtc = Date.UTC(parts.year, (parts.month || 1) - 1, parts.day || 1, hVal || 0, parts.minute || 0, parts.second || 0);
                guess += (targetUtcLike - madridAsUtc);
            }
            return Number.isFinite(guess) ? guess : NaN;
        } catch (e) {
            const parsed = Date.parse(str);
            return Number.isFinite(parsed) ? parsed : NaN;
        }
    },

    getDuelWindowEffectiveStatus(win, nowMs = Date.now()) {
        if (!win || typeof win !== 'object') return 'SCHEDULED';
        const raw = String(win.status || 'SCHEDULED').toUpperCase();
        if (raw === 'OPEN') {
            const endRaw = String(win.endsAt || '').trim();
            const endMs = this.parseDuelMadridMs(endRaw);
            if (Number.isFinite(endMs) && Number(nowMs) >= endMs) {
                return 'PENDING_SETTLEMENT';
            }
        }
        return raw;
    },

    getDuelDivisionLabel(divisionNum) {
        const n = Math.max(1, Math.floor(Number(divisionNum) || 1));
        return `División ${n}`;
    },

    formatSignedDeltaIge(val) {
        const num = Number(val);
        if (!Number.isFinite(num)) return '0,0';
        const rounded = Math.round(num * 10) / 10;
        if (Object.is(rounded, -0) || rounded === 0) return '0,0';
        const sign = rounded > 0 ? '+' : '-';
        return `${sign}${Math.abs(rounded).toFixed(1).replace('.', ',')}`;
    },

    getDuelChallengesCatalog() {
        return (typeof DUEL_CHALLENGES_CATALOG !== 'undefined' && Array.isArray(DUEL_CHALLENGES_CATALOG))
            ? DUEL_CHALLENGES_CATALOG
            : [
                { id: 'f3_flights', icon: '🚀', title: 'Vuelos F3 verificados', shortLabel: 'Vuelos F3', rule: '+1 pt por cada vuelo nuevo verificado de Fase III con vídeo Drive único (máx. +2 pt).', maxPts: 2 },
                { id: 'eff_boost', icon: '📈', title: 'Salto de Eficiencia E', shortLabel: 'Salto E', rule: '+2 pt si mejoras tu mejor eficiencia verificada E un ≥ 10 % (o logras E ≥ 15 en tu 1.er vuelo).', maxPts: 2 },
                { id: 'b2b_trade', icon: '♻️', title: 'Operación B2B', shortLabel: 'B2B ≥10 €v', rule: '+2 pt por cerrar al menos 1 compraventa B2B válida (≥ 10 €v) en Aduana.', maxPts: 2 },
                { id: 'deliverables_on_time', icon: '📄', title: 'Entregables en plazo (F3/F4)', shortLabel: 'Entregas en plazo', rule: '+1 pt por cada entregable nuevo de F3 o F4 entregado al Claustro en plazo y sin devolución (máx. +2 pt).', maxPts: 2 },
                { id: 'mkt_or_orbita', icon: '📣', title: 'Marketing u Órbita.', shortLabel: 'MKT / Órbita', rule: '+2 pt por lograr al menos 1 acción de Marketing aprobada o 1 publicación nueva en Órbita.', maxPts: 2 },
                { id: 'ai_prompts', icon: '🤖', title: 'Bitácora IA validada', shortLabel: 'IA validada', rule: '+1 pt por cada ficha nueva de uso ético de IA validada con enlace Drive único (máx. +2 pt).', maxPts: 2 },
                { id: 'finance_discipline', icon: '💰', title: 'Disciplina Financiera', shortLabel: 'Disciplina €v', rule: '+2 pt si mantienes saldo libre > 0 €v, 0 sanciones AEE nuevas y actividad verificada en la ventana.', maxPts: 2 },
                { id: 'workshop_ops', icon: '🛠️', title: 'Actividad de Taller (DOC_10)', shortLabel: 'Taller / Órdenes', rule: '+2 pt por registrar al menos 1 nueva iteración en Hoja de Taller o ejecutar 1 compra sin rechazos.', maxPts: 2 }
            ];
    },

    resolveDuelWindowChallengeIds(win) {
        const catalog = this.getDuelChallengesCatalog();
        const validSet = new Set(catalog.map(c => c.id));
        const rawIds = (win && Array.isArray(win.bonusChallengeIds)) ? win.bonusChallengeIds : [];
        const out = [];
        for (const r of rawIds) {
            const s = String(r || '').trim();
            if (s && validSet.has(s) && !out.includes(s)) out.push(s);
            if (out.length >= 2) break;
        }
        if (out.length < 2) {
            const tk = String(win?.themeKey || 'engineering').toLowerCase();
            const fallback = tk === 'commercial'
                ? ['b2b_trade', 'deliverables_on_time']
                : (tk === 'final_sprint' ? ['mkt_or_orbita', 'deliverables_on_time'] : ['f3_flights', 'eff_boost']);
            for (const fId of fallback) {
                if (!out.includes(fId)) out.push(fId);
                if (out.length >= 2) break;
            }
        }
        return out.slice(0, 2);
    },

    getDuelChallengesForWindow(win) {
        const catalog = this.getDuelChallengesCatalog();
        const byId = new Map(catalog.map(c => [c.id, c]));
        return this.resolveDuelWindowChallengeIds(win).map(id => byId.get(id)).filter(Boolean);
    },

    getDuelChallengeScoreFromBreakdown(challengeId, breakdown) {
        const b = (breakdown && typeof breakdown === 'object') ? breakdown : {};
        if (b.byChallenge && typeof b.byChallenge === 'object' && Object.prototype.hasOwnProperty.call(b.byChallenge, challengeId)) {
            return Math.max(0, Math.min(2, Number(b.byChallenge[challengeId] || 0)));
        }
        switch (challengeId) {
            case 'f3_flights': return Number(b.flightsPts || 0);
            case 'eff_boost': return Number(b.efficiencyPts || 0);
            case 'b2b_trade': return Number(b.b2bPts || 0);
            case 'deliverables_on_time': return Number(b.deliverablesPts || 0);
            case 'mkt_or_orbita': return Number(b.mktOrOrbitaPts || 0);
            case 'ai_prompts': return Number(b.aiPromptsPts || 0);
            case 'finance_discipline': return Number(b.financePts || 0);
            case 'workshop_ops': return Number(b.workshopPts || 0);
            default: return 0;
        }
    },

    getDuelPrizesLabelForGroupSize(realCount, groupSize = 8) {
        const n = Math.max(0, Math.floor(Number(realCount) || 0));
        if (groupSize === 4 && n <= 4) {
            return n <= 1 ? '1.º +50 €v' : '1.º +50 · 2.º +25 €v';
        }
        const rewards = (typeof DUEL_REWARDS_DEF !== 'undefined' && Array.isArray(DUEL_REWARDS_DEF.prizeEurV))
            ? DUEL_REWARDS_DEF.prizeEurV
            : [60, 40, 25, 15, 0, 0, 0, 0];
        const maxPaid = n > 0 ? Math.min(4, Math.max(1, Math.floor(n / 2))) : 4;
        const parts = [];
        for (let i = 0; i < maxPaid; i++) {
            const val = Number(rewards[i] || 0);
            if (val > 0) parts.push(`${i + 1}.º +${val}`);
        }
        return parts.length > 0 ? `${parts.join(' · ')} €v` : 'Sin prima';
    },

    getDuelBonusNextStepHint(themeKey, breakdown, bonusChallengeIds = null) {
        const b = (breakdown && typeof breakdown === 'object') ? breakdown : {};
        const ids = this.resolveDuelWindowChallengeIds({ themeKey, bonusChallengeIds });
        const hints = {
            f3_flights: 'Siguiente paso: +1 pt por cada vuelo verificado nuevo de Fase III con vídeo único (máx. +2 pt).',
            eff_boost: 'Siguiente paso: +2 pt si mejoras tu mejor eficiencia E verificada un 10 % (o logras E ≥ 15 en tu primer vuelo).',
            b2b_trade: 'Siguiente paso: +2 pt por una compra o venta B2B validada en Aduana (mín. 10 €v).',
            deliverables_on_time: String(themeKey || '').toLowerCase() === 'final_sprint'
                ? 'Siguiente paso: +1 pt por entregable de Fase IV enviado en plazo sin devolución (máx. +2 pt).'
                : 'Siguiente paso: +1 pt por entregable de Fase III/IV enviado en plazo sin devolución (máx. +2 pt).',
            mkt_or_orbita: 'Siguiente paso: +2 pt por acción de Marketing aprobada o publicación en Órbita.',
            ai_prompts: 'Siguiente paso: +1 pt por cada ficha de uso ético de IA validada nueva (máx. +2 pt).',
            finance_discipline: 'Siguiente paso: +2 pt si mantienes saldo libre > 0 €v, 0 sanciones nuevas y actividad verificada.',
            workshop_ops: 'Siguiente paso: +2 pt por registrar 1 iteración en Hoja de Taller o ejecutar 1 compra sin rechazos.'
        };
        for (const chId of ids) {
            if (this.getDuelChallengeScoreFromBreakdown(chId, b) < 2) {
                return hints[chId] || 'Suma una acción verificada de la ventana para activar tu Bonus.';
            }
        }
        const key = String(themeKey || 'engineering').toLowerCase();
        if (key === 'commercial') return 'Bonus temático completo (4/4 pt) en Comercial y Gestión.';
        if (key === 'final_sprint') return 'Bonus temático completo (4/4 pt) en Sprint Rumbo a la Final.';
        if (key === 'engineering') return 'Bonus temático completo (4/4 pt) en Ingeniería y Taller.';
        return 'Bonus temático completo (4/4 pt) en esta ventana.';
    },

    computeDuelDivisionsPreview(stateData, scope = 'promo') {
        const isTestScope = String(scope || '').toLowerCase() === 'test';
        const scopeKey = isTestScope ? 'test' : 'promo';
        const companies = (stateData && stateData.companies && typeof stateData.companies === 'object') ? stateData.companies : {};
        const deletedSet = new Set(Array.isArray(stateData?.deletedCompanyIds) ? stateData.deletedCompanyIds.map(String) : []);
        const groupSize = (typeof DUEL_GROUP_SIZE === 'number' && DUEL_GROUP_SIZE > 0) ? DUEL_GROUP_SIZE : 8;

        const strcmp = (a, b) => {
            const sa = String(a ?? '');
            const sb = String(b ?? '');
            return sa < sb ? -1 : (sa > sb ? 1 : 0);
        };
        const getIgePublic = (co) => {
            const raw = co?.cardMetrics?.igePublic !== undefined
                ? co.cardMetrics.igePublic
                : (co?.cardMetrics?.ige !== undefined ? co.cardMetrics.ige : 0);
            const num = Number(raw);
            return Number.isFinite(num) ? Math.round(num * 10) / 10 : 0;
        };

        const scopeObj = stateData?.duels?.scopes?.[scopeKey] || { windows: [] };
        const windows = Array.isArray(scopeObj.windows) ? scopeObj.windows.filter(w => w && typeof w === 'object') : [];
        const latestSettled = windows
            .filter(w => String(w.status || '').toUpperCase() === 'SETTLED')
            .sort((a, b) => Number(b.settledAt || 0) - Number(a.settledAt || 0))[0] || null;

        const prevGroups = (latestSettled && Array.isArray(latestSettled.groups)) ? latestSettled.groups : [];
        const mode = prevGroups.length > 0 ? 'from_settled' : 'initial_ige';

        const makeMemberEntry = (cidStr, origin, fromDivision = null, prevRank = null) => {
            if (cidStr === 'AEE_INDEX_VIRTUAL') {
                return {
                    cid: 'AEE_INDEX_VIRTUAL',
                    name: 'Índice AEE (Virtual)',
                    cls: 'AEE',
                    igePublic: 0,
                    isVirtual: true,
                    origin: 'VIRTUAL',
                    fromDivision: null,
                    prevRank: null
                };
            }
            const co = companies[cidStr] || {};
            return {
                cid: cidStr,
                name: String(co.name || cidStr),
                cls: String(co.classGroup || 'A').trim().toUpperCase() || 'A',
                igePublic: getIgePublic(co),
                isVirtual: false,
                origin,
                fromDivision,
                prevRank
            };
        };

        const rawGroups = [];

        if (mode === 'initial_ige') {
            const list = [];
            Object.entries(companies).forEach(([cid, co]) => {
                const cidStr = String(cid);
                if (!co || typeof co !== 'object' || deletedSet.has(cidStr)) return;
                if (this.isTestCompany(co, cidStr) !== isTestScope) return;
                list.push({ cid: cidStr, igePublic: getIgePublic(co) });
            });
            list.sort((a, b) => {
                if (a.igePublic !== b.igePublic) return b.igePublic - a.igePublic;
                return strcmp(a.cid, b.cid);
            });
            if (list.length > 0) {
                if (isTestScope) {
                    const memberItems = list.map(x => makeMemberEntry(x.cid, 'INITIAL'));
                    if (memberItems.length === 1) memberItems.push(makeMemberEntry('AEE_INDEX_VIRTUAL', 'VIRTUAL'));
                    rawGroups.push({ division: 1, items: memberItems });
                } else {
                    let div = 1;
                    for (let i = 0; i < list.length; i += groupSize) {
                        const chunk = list.slice(i, i + groupSize).map(x => makeMemberEntry(x.cid, 'INITIAL'));
                        if (chunk.length === 1) chunk.push(makeMemberEntry('AEE_INDEX_VIRTUAL', 'VIRTUAL'));
                        rawGroups.push({ division: div, items: chunk });
                        div++;
                    }
                }
            }
        } else {
            const prevResults = (latestSettled.results && typeof latestSettled.results === 'object') ? latestSettled.results : {};
            const maxDiv = prevGroups.length;
            const buckets = {};
            for (let d = 1; d <= maxDiv; d++) buckets[d] = [];
            const placed = new Set();

            prevGroups.forEach(g => {
                const div = Number(g?.division || 1);
                const mList = Array.isArray(g?.memberIds) ? g.memberIds : [];
                mList.forEach(mid => {
                    const mStr = String(mid || '');
                    if (!mStr || mStr === 'AEE_INDEX_VIRTUAL') return;
                    const co = companies[mStr];
                    if (!co || typeof co !== 'object' || deletedSet.has(mStr)) return;
                    if (this.isTestCompany(co, mStr) !== isTestScope) return;
                    const res = (prevResults[mStr] && typeof prevResults[mStr] === 'object') ? prevResults[mStr] : {};
                    const mov = String(res.movement || 'STAY').toUpperCase();
                    let targetDiv = div;
                    if (mov === 'UP' && div > 1) targetDiv = div - 1;
                    else if (mov === 'DOWN' && div < maxDiv) targetDiv = div + 1;
                    targetDiv = Math.max(1, Math.min(maxDiv, targetDiv));
                    const prio = mov === 'DOWN' ? 3 : (mov === 'UP' ? 2 : 1);
                    const rank = Number(res.rank || 8);
                    const origin = targetDiv < div ? 'UP' : (targetDiv > div ? 'DOWN' : 'STAY');
                    buckets[targetDiv].push({ cid: mStr, prio, rank, origin, fromDivision: div, prevRank: rank });
                    placed.add(mStr);
                });
            });

            const newOnes = [];
            Object.entries(companies).forEach(([cid, co]) => {
                const cidStr = String(cid);
                if (!co || typeof co !== 'object' || deletedSet.has(cidStr) || placed.has(cidStr)) return;
                if (this.isTestCompany(co, cidStr) !== isTestScope) return;
                newOnes.push({ cid: cidStr, igePublic: getIgePublic(co) });
            });
            if (newOnes.length > 0) {
                newOnes.sort((a, b) => (b.igePublic - a.igePublic) || strcmp(a.cid, b.cid));
                newOnes.forEach(no => {
                    buckets[maxDiv].push({ cid: no.cid, prio: 4, rank: 99, origin: 'NEW', fromDivision: null, prevRank: null });
                });
            }

            const ordered = [];
            for (let d = 1; d <= maxDiv; d++) {
                buckets[d].sort((a, b) => {
                    if (a.prio !== b.prio) return a.prio - b.prio;
                    if (a.rank !== b.rank) return a.rank - b.rank;
                    return strcmp(a.cid, b.cid);
                });
                buckets[d].forEach(item => {
                    ordered.push(makeMemberEntry(item.cid, item.origin, item.fromDivision, item.prevRank));
                });
            }

            if (ordered.length > 0) {
                if (isTestScope) {
                    if (ordered.length === 1) ordered.push(makeMemberEntry('AEE_INDEX_VIRTUAL', 'VIRTUAL'));
                    rawGroups.push({ division: 1, items: ordered });
                } else {
                    let div = 1;
                    for (let i = 0; i < ordered.length; i += groupSize) {
                        const chunk = ordered.slice(i, i + groupSize).map(item => {
                            if (!item.isVirtual && item.origin !== 'NEW' && item.fromDivision != null && Number.isFinite(Number(item.fromDivision))) {
                                const fromDiv = Number(item.fromDivision);
                                const effectiveOrigin = div < fromDiv ? 'UP' : (div > fromDiv ? 'DOWN' : 'STAY');
                                return { ...item, origin: effectiveOrigin };
                            }
                            return item;
                        });
                        if (chunk.length === 1) chunk.push(makeMemberEntry('AEE_INDEX_VIRTUAL', 'VIRTUAL'));
                        rawGroups.push({ division: div, items: chunk });
                        div++;
                    }
                }
            }
        }

        const zeroIgeCompanies = [];
        let totalCompanies = 0;
        const divisions = rawGroups.map(g => {
            const members = g.items.map((item, idx) => ({
                slotIndex: idx + 1,
                ...item
            }));
            const reals = members.filter(m => !m.isVirtual);
            totalCompanies += reals.length;
            let maxIge = null;
            let minIge = null;
            const rawClassCounts = {};
            reals.forEach(m => {
                if (maxIge === null || m.igePublic > maxIge) maxIge = m.igePublic;
                if (minIge === null || m.igePublic < minIge) minIge = m.igePublic;
                rawClassCounts[m.cls] = (rawClassCounts[m.cls] || 0) + 1;
                if (m.igePublic <= 0) {
                    zeroIgeCompanies.push({ cid: m.cid, name: m.name, cls: m.cls, division: g.division });
                }
            });
            const classCounts = {};
            Object.keys(rawClassCounts).sort(strcmp).forEach(k => {
                classCounts[k] = rawClassCounts[k];
            });
            return {
                division: g.division,
                label: this.getDuelDivisionLabel(g.division),
                members,
                realCount: reals.length,
                maxIge,
                minIge,
                classCounts
            };
        });

        const boundaryTies = [];
        if (mode === 'initial_ige' && !isTestScope) {
            for (let i = 0; i < divisions.length - 1; i++) {
                const upperReals = divisions[i].members.filter(m => !m.isVirtual);
                const lowerReals = divisions[i + 1].members.filter(m => !m.isVirtual);
                if (upperReals.length === 0 || lowerReals.length === 0) continue;
                const lastUpper = upperReals[upperReals.length - 1];
                const firstLower = lowerReals[0];
                if (lastUpper.igePublic === firstLower.igePublic) {
                    boundaryTies.push({
                        upperDiv: divisions[i].division,
                        lowerDiv: divisions[i + 1].division,
                        igePublic: lastUpper.igePublic,
                        upperCompany: lastUpper.name,
                        lowerCompany: firstLower.name
                    });
                }
            }
        }

        return {
            scope: scopeKey,
            mode,
            sourceWindowLabel: latestSettled ? String(latestSettled.label || latestSettled.id || '') : null,
            totalCompanies,
            divisions,
            zeroIgeCompanies,
            boundaryTies
        };
    }
};
