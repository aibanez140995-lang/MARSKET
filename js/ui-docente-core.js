// js/ui-docente-core.js
// --- MÓDULO DOCENTE CORE: ENRUTADOR, AJUSTES DE PLAZOS Y BACKUPS SQLite CDMON (v2.0.26) ---

Object.assign(ui, {
    currentClassFilter: 'ALL',
    teacherMoreMenuOpen: false,
    teacherRoadmapCollapsed: false,
    teacherEvalMoreMenuOpen: false,

    getTeacherDashboardStats() {
        const companies = state.data.companies || {};
        const classes = ['ALL', 'A', 'B', 'C', 'D', 'E', 'F', 'TEST'];
        const stats = {};

        classes.forEach(cls => {
            stats[cls] = {
                companyCount: 0,
                pendingAesa: 0,
                pendingFlights: 0,
                pendingFlightsVideo: 0,
                pendingFlightsTrig: 0,
                pendingBrands: 0,
                pendingNameChanges: 0,
                pendingB2B: 0,
                pendingAux: 0,
                pendingIncidents: 0,
                pendingHR: 0,
                pendingPressReleases: 0,
                pendingMkt: 0,
                pendingCustom: 0,
                totalPending: 0,
                deliveredDeliverables: 0,
                criticalBalanceCount: 0,
                bottleneckCount: 0
            };
        });

        for (const cid in companies) {
            const co = companies[cid];
            if (!co) continue;
            const cls = co.classGroup || 'A';
            const isTestCo = Boolean(co.isTestCompany || cls === 'TEST');
            const targetClasses = isTestCo ? [] : ['ALL'];
            if (classes.includes(cls)) targetClasses.push(cls);
            const phaseMetrics = this.getPhaseClockMetrics ? this.getPhaseClockMetrics(co) : { isTeacherBottleneck: false };

            const hasValidDriveRegex = typeof GOOGLE_DRIVE_REGEX !== 'undefined' ? GOOGLE_DRIVE_REGEX : null;
            let coPendingFlightsVideo = 0;
            let coPendingFlightsTrig = 0;
            const coPendingFlights = (co.flightTests || []).reduce((cnt, fl) => {
                if (!fl) return cnt;
                const hasVid = Boolean(fl.videoUrl && hasValidDriveRegex && hasValidDriveRegex.test(fl.videoUrl));
                const hasTr = Number(fl.trigH1Mm) > 0 && Number(fl.trigH2Mm) > 0;
                const needVid = !fl.verified && hasVid;
                const needTrig = hasTr && !fl.trigValidated;
                if (needVid) coPendingFlightsVideo++;
                if (needTrig) coPendingFlightsTrig++;
                if (needVid || needTrig) return cnt + 1;
                return cnt;
            }, 0);

            targetClasses.forEach(cKey => {
                const s = stats[cKey];
                s.companyCount++;
                if (Number(co.balance) < 300) {
                    s.criticalBalanceCount++;
                }
                if (phaseMetrics.isTeacherBottleneck) {
                    s.bottleneckCount++;
                }
                if (co.launchLicense && co.launchLicense.status === 'PENDIENTE_DOCENTE') {
                    s.pendingAesa++;
                    s.totalPending++;
                }
                if (coPendingFlights > 0) {
                    s.pendingFlights += coPendingFlights;
                    s.totalPending += coPendingFlights;
                }
                if (coPendingFlightsVideo > 0) {
                    s.pendingFlightsVideo += coPendingFlightsVideo;
                }
                if (coPendingFlightsTrig > 0) {
                    s.pendingFlightsTrig += coPendingFlightsTrig;
                }
                if ((co.brandApproval && co.brandApproval.status === 'PENDIENTE') || co.brandStatus === 'PENDING_APPROVAL') {
                    s.pendingBrands++;
                    s.totalPending++;
                }
                if (co.nameChangeRequest && co.nameChangeRequest.status === 'PENDIENTE') {
                    s.pendingNameChanges++;
                    s.totalPending++;
                }
                if (co.auxRoleRequest && co.auxRoleRequest.status === 'PENDIENTE') {
                    s.pendingAux++;
                    s.totalPending++;
                }
                const hrPend = (co.inactivityReports || []).filter(r => r && r.status === 'PENDIENTE').length;
                if (hrPend > 0) {
                    s.pendingHR += hrPend;
                }
                const prPend = Object.values(co.pressReleases || {}).filter(p => p && p.driveUrl && p.status === 'PENDING_REVIEW').length;
                if (prPend > 0) {
                    s.pendingPressReleases += prPend;
                    s.totalPending += prPend;
                }
                const mktPend = (co.marketingCampaigns || []).reduce((acc, camp) => {
                    const acts = Array.isArray(camp?.executedActions) ? camp.executedActions : (Array.isArray(camp?.actions) ? camp.actions : []);
                    return acc + acts.filter(a => a && a.status === 'VALIDADO_CEO').length;
                }, 0);
                if (mktPend > 0) {
                    s.pendingMkt += mktPend;
                    s.totalPending += mktPend;
                }

                const delivs = co.deliverables || {};
                for (const dKey in delivs) {
                    const item = delivs[dKey];
                    if (item && (item.status === 'DELIVERED_TO_TEACHER' || (typeof item === 'string' && item.length > 0))) {
                        s.deliveredDeliverables++;
                    }
                }
            });
        }

        const b2bList = state.data.b2bContracts || [];
        b2bList.forEach(contract => {
            if (contract && contract.status === 'PENDIENTE_ADUANA') {
                const buyer = companies[contract.buyerCoId || contract.buyerId];
                const seller = companies[contract.sellerCoId || contract.sellerId];
                if (!buyer && !seller) return;
                const buyerIsTest = buyer ? Boolean(buyer.isTestCompany || (buyer.classGroup || 'A') === 'TEST') : false;
                const sellerIsTest = seller ? Boolean(seller.isTestCompany || (seller.classGroup || 'A') === 'TEST') : false;
                if ((buyer && !buyerIsTest) || (seller && !sellerIsTest)) {
                    stats['ALL'].pendingB2B++;
                    stats['ALL'].totalPending++;
                }

                const buyerCls = buyer ? (buyer.classGroup || 'A') : null;
                const sellerCls = seller ? (seller.classGroup || 'A') : null;

                const touched = new Set();
                if (buyerCls && stats[buyerCls]) touched.add(buyerCls);
                if (sellerCls && stats[sellerCls]) touched.add(sellerCls);

                touched.forEach(cls => {
                    stats[cls].pendingB2B++;
                    stats[cls].totalPending++;
                });
            }
        });

        const incidents = (state.data.securityIncidents || []).filter(i => !i.resolved);
        incidents.forEach(inc => {
            const co = companies[inc.coId];
            if (!co) return;
            const cls = co.classGroup || 'A';
            const isTestInc = Boolean(co.isTestCompany || cls === 'TEST');
            if (!isTestInc) {
                stats['ALL'].pendingIncidents++;
                stats['ALL'].totalPending++;
            }
            if (cls && stats[cls]) {
                stats[cls].pendingIncidents++;
                stats[cls].totalPending++;
            }
        });

        const customList = state.data.pendingCustom || [];
        customList.forEach(req => {
            if (!req) return;
            const co = companies[req.company || req.coId];
            if (!co) return;
            const cls = co.classGroup || 'A';
            const isTestReq = Boolean(co.isTestCompany || cls === 'TEST');
            if (!isTestReq) {
                stats['ALL'].pendingCustom++;
                stats['ALL'].totalPending++;
            }
            if (cls && stats[cls]) {
                stats[cls].pendingCustom++;
                stats[cls].totalPending++;
            }
        });

        return stats;
    },

    renderClassRadarBar(stats) {
        const currentCls = this.currentClassFilter || 'ALL';
        const teacherRole = String(state.user?.role || '');
        const isCoord = teacherRole.startsWith('COORD');
        const isFyq = teacherRole === 'FYQ';
        const isMat = teacherRole === 'MAT';
        const isLen = teacherRole === 'LEN';
        const isLye = teacherRole === 'LYE';
        const isBio = teacherRole === 'BIO';
        const getScopedPending = (s) => {
            if (!s) return 0;
            if (isCoord) return Number(s.totalPending || 0);
            if (isFyq) return Number(s.pendingAesa || 0) + Number(s.pendingFlightsVideo ?? s.pendingFlights ?? 0);
            if (isMat) return Number(s.pendingFlightsTrig ?? s.pendingFlights ?? 0);
            if (isLen) return Number(s.pendingPressReleases || 0) + Number(s.pendingMkt || 0);
            if (isLye) return Number(s.pendingMkt || 0);
            return 0;
        };
        const rIco = (name, cls = 'w-4 h-4') => (typeof marsIcon === 'function' ? marsIcon(name, cls) : '');
        const classes = [
            { key: 'ALL', label: 'TODAS', iconName: 'globe' },
            { key: 'A', label: 'A', badgeLetter: 'A' },
            { key: 'B', label: 'B', badgeLetter: 'B' },
            { key: 'C', label: 'C', badgeLetter: 'C' },
            { key: 'D', label: 'D', badgeLetter: 'D' },
            { key: 'E', label: 'E', badgeLetter: 'E' },
            { key: 'F', label: 'F', badgeLetter: 'F' },
            { key: 'TEST', label: 'PRUEBAS', iconName: 'flask' }
        ];
        const visibleClasses = isCoord ? classes : classes.filter(c => c.key !== 'TEST');

        const companiesMap = state.data.companies || {};
        const getSubjectPendingForClass = (clsKey) => {
            if (isCoord || isBio || typeof this.getPendingEvalDocsForSubject !== 'function') return null;
            return Object.values(companiesMap).reduce((sum, coItem) => {
                if (!coItem) return sum;
                const isT = Boolean(coItem.isTestCompany || coItem.classGroup === 'TEST');
                if (clsKey === 'ALL' && isT) return sum;
                if (clsKey !== 'ALL' && (coItem.classGroup || 'A') !== clsKey) return sum;
                if (teacherRole === 'ING') {
                    const g = coItem.grades?.ING;
                    return sum + ((g && g.final !== null && g.final !== undefined) ? 0 : 1);
                }
                return sum + (this.getPendingEvalDocsForSubject(coItem, teacherRole).pendingCount || 0);
            }, 0);
        };

        const pillsHtml = visibleClasses.map(c => {
            const s = stats[c.key] || { companyCount: 0, totalPending: 0, deliveredDeliverables: 0, criticalBalanceCount: 0 };
            const scopedPend = getScopedPending(s);
            const subjPend = getSubjectPendingForClass(c.key);
            const docCountDisplay = subjPend !== null ? subjPend : s.deliveredDeliverables;
            const docCountTitle = subjPend !== null ? `${subjPend} entrega(s) pendiente(s) de calificar en ${teacherRole}` : `${s.deliveredDeliverables} entregas realizadas`;
            const isSelected = (currentCls === c.key);
            
            const borderBg = isSelected
                ? (c.key === 'TEST' ? 'bg-amber-950/70 border-amber-400 text-white shadow-[0_0_10px_rgba(251,191,36,0.3)]' : 'bg-cyan-950/70 border-mars-cyan text-white shadow-[0_0_10px_rgba(0,240,255,0.3)]')
                : 'bg-slate-900/80 border-slate-800 hover:border-slate-600 text-slate-300 hover:text-white';

            const badgeHtml = c.badgeLetter
                ? `<span class="inline-flex items-center justify-center w-6 h-6 rounded-sm text-xs font-mono font-black border shrink-0 ${isSelected ? 'bg-mars-cyan text-black border-mars-cyan' : 'bg-cyan-950/70 text-mars-cyan border-cyan-500/50'}">${c.badgeLetter}</span>`
                : `<span class="inline-flex items-center justify-center shrink-0">${rIco(c.iconName, 'w-4 h-4')}</span>`;

            return `
            <button type="button" onclick="ui.setClassFilter('${c.key}')" class="shrink-0 whitespace-nowrap min-h-[44px] lg:min-h-[38px] px-2.5 py-1.5 border rounded transition-all text-left inline-flex items-center justify-between gap-2 ${borderBg}">
                <span class="font-orbitron font-bold text-xs uppercase tracking-tight inline-flex items-center gap-1 shrink-0">
                    ${badgeHtml}
                    ${c.badgeLetter ? '' : `<span>${c.label}</span>`}
                </span>
                <span class="inline-flex items-center gap-1 shrink-0 font-mono text-[10px]">
                    ${scopedPend > 0 ? `<span class="bg-amber-500 text-black px-1 py-0.5 rounded font-black inline-flex items-center gap-1" title="${scopedPend} trámite(s) pendiente(s)">${rIco('alert-triangle', 'w-4 h-4')}<span>${scopedPend}</span></span>` : ''}
                    ${isBio ? '' : `<span class="text-cyan-300 font-bold inline-flex items-center gap-1" title="${docCountTitle}">${rIco('file-text', 'w-4 h-4')}<span>${docCountDisplay}</span></span>`}
                </span>
            </button>`;
        }).join('');

        return `
        <div class="mb-3 bg-slate-950/90 border border-slate-800/90 rounded p-2 shadow-sm">
            <div class="flex flex-nowrap overflow-x-auto scrollbar-hide pb-1 sm:pb-0 sm:flex-wrap sm:overflow-visible gap-1.5">
                ${pillsHtml}
            </div>
        </div>`;
    },

    matchesClassFilter(co, filter = null) {
        if (!co) return false;
        const f = filter || this.currentClassFilter || 'ALL';
        const isTest = Boolean(co.isTestCompany || (co.classGroup || 'A') === 'TEST');
        if (f === 'ALL') return !isTest;
        return (co.classGroup || 'A') === f;
    },

    setClassFilter(cls) {
        this.currentClassFilter = cls;
        this.evalClassFilter = cls;
        this.adminContractsClassFilter = cls;
        this.selectedKeychainClass = cls;
        this.telemetryClassFilter = cls;
        this.adminGamifClassFilter = (cls === 'ALL' ? 'PROMO' : cls);
        this._snapshotSelectedClass = cls;
        this.revealedPinCompanyIds = {};
        if (this.evalSelectedCo && cls !== 'ALL') {
            const selCo = state.data?.companies?.[this.evalSelectedCo];
            if (!selCo || (selCo.classGroup || 'A') !== cls) {
                this.evalSelectedCo = '';
            }
        }
        this.render();
    },

    goToCompanyEval(cid) {
        if (String(state.user?.role || '').toUpperCase() === 'BIO') {
            return this.notify('El perfil de Biología tiene acceso de consulta al Acta General.', 'info');
        }
        const isCoord = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD') || String(state.user?.role || '').toLowerCase() === 'coordinador');
        this.teacherMoreMenuOpen = false;
        this.teacherEvalMoreMenuOpen = false;
        const co = state.data.companies && state.data.companies[cid];
        const coClass = (co && co.classGroup) || 'ALL';
        if (!isCoord && (co?.isTestCompany || String(coClass).toUpperCase() === 'TEST')) {
            return this.notify('Solo Coordinación puede evaluar empresas de prueba (TEST).', 'warning');
        }
        this.adminMode = 'aula';
        this.adminTab = 'eval';
        if (isCoord && (!this.coordEvalView || this.coordEvalView === 'ACTA' || this.coordEvalView === 'ARCHIVE')) {
            this.coordEvalView = 'FYQ';
        }
        const shouldSwitchClass = (coClass === 'TEST') || (this.currentClassFilter && this.currentClassFilter !== 'ALL' && this.currentClassFilter !== coClass);
        if (shouldSwitchClass) {
            this.currentClassFilter = coClass;
            this.evalClassFilter = coClass;
            this.adminContractsClassFilter = coClass;
            this.selectedKeychainClass = coClass;
            this.telemetryClassFilter = coClass;
            this.adminGamifClassFilter = (coClass === 'ALL' ? 'PROMO' : coClass);
            this._snapshotSelectedClass = coClass;
        }
        this.teacherEvalSubView = 'CARDS';
        this.evalSelectedCo = cid;
        this.render();
    },

    modalQuickCompanyLookup() {
        if (!state.user || !state.user.admin) return;
        const isCoord = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD') || String(state.user?.role || '').toLowerCase() === 'coordinador');
        this.teacherMoreMenuOpen = false;
        this.teacherEvalMoreMenuOpen = false;
        const companies = state.data?.companies || {};
        const showTestByDefault = isCoord && (this.currentClassFilter === 'TEST');
        const entries = Object.entries(companies)
            .filter(([, co]) => {
                if (!co) return false;
                if (!isCoord && (co.isTestCompany || String(co.classGroup || '').toUpperCase() === 'TEST')) return false;
                return true;
            })
            .sort((a, b) => {
                const ca = a[1], cb = b[1];
                const cmp = String(ca.classGroup || 'A').localeCompare(String(cb.classGroup || 'A'));
                return cmp !== 0 ? cmp : String(ca.name || a[0]).localeCompare(String(cb.name || b[0]));
            });

        const rowsHtml = entries.map(([cid, co]) => {
            const isTest = Boolean(co.isTestCompany || String(co.classGroup || '').toUpperCase() === 'TEST');
            const coCode = (typeof state.getCompanyCode === 'function' ? state.getCompanyCode(co) : '') || cid;
            const bal = Number(co.balance ?? 0);
            const hay = `${co.name || ''} ${co.classGroup || 'A'} ${coCode} ${cid}`.toLowerCase();
            return `
            <div data-quick-co="${this.escapeAttr(hay)}" data-is-test="${isTest ? '1' : '0'}" class="${isTest && !showTestByDefault ? 'hidden ' : ''}p-3 bg-slate-900/90 border border-slate-800 hover:border-mars-cyan/60 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div class="min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="font-orbitron font-bold text-xs text-white uppercase">${this.escapeHTML(co.name || cid)}</span>
                        <span class="text-[10px] font-mono px-1.5 py-0.5 bg-slate-800 border border-slate-700 text-mars-cyan rounded whitespace-nowrap">Clase ${this.escapeHTML(co.classGroup || 'A')}</span>
                        <span class="text-[10px] font-mono text-slate-400 whitespace-nowrap">${this.escapeHTML(coCode)}</span>
                    </div>
                    <span class="text-[11px] font-mono whitespace-nowrap ${bal <= 0 ? 'text-red-300 font-bold' : 'text-mars-green'}">Saldo: ${bal.toFixed(2)} €v</span>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                    ${state.user?.role === 'BIO' ? '' : `<button type="button" onclick="ui.closeModal(); ui.goToCompanyEval('${this.escapeJsArg(cid)}');" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-mars-cyan text-black hover:bg-white font-black uppercase text-[11px] rounded">${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''} Evaluar</button>`}
                    <button type="button" onclick="ui.closeModal(); ui.modalInspectContractEvidences('${this.escapeJsArg(cid)}');" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-slate-800 border border-amber-400/60 text-amber-300 hover:bg-amber-400 hover:text-black font-bold uppercase text-[11px] rounded">${typeof marsIcon === 'function' ? marsIcon('search', 'w-4 h-4 shrink-0') : ''} Evidencias / IA</button>
                    <button type="button" onclick="ui.closeModal(); ui.openCompanyCardModal('${this.escapeJsArg(cid)}', true);" class="min-h-[44px] px-3 py-1.5 bg-slate-800 border border-slate-600 text-slate-200 hover:border-mars-cyan hover:text-mars-cyan font-bold uppercase text-[11px] rounded">🃏 Carta</button>
                </div>
            </div>`;
        }).join('') || '<p class="text-xs text-slate-400 italic py-4 text-center">No hay startups registradas.</p>';

        const bodyHtml = `
        <div class="space-y-3">
            <p class="text-xs text-slate-300 font-sans">Salta directamente a la evaluación, evidencias IA o carta de cualquier startup sin perder tiempo buscando en tablas.</p>
            <div class="sticky top-0 z-10 bg-mars-card pb-2 pt-0.5">
                <input aria-label="Buscar startup por nombre, clase o código" type="search" id="teacher-quick-lookup-input" oninput="ui.filterQuickCompanyLookup(this.value)" placeholder="🔍 Nombre, clase (A-F) o código..." class="min-h-[44px] w-full bg-black border border-mars-cyan/60 px-3 py-2 text-sm text-white font-mono outline-none focus:border-mars-cyan rounded">
            </div>
            <div id="teacher-quick-lookup-list" class="space-y-2 pr-1">
                ${rowsHtml}
            </div>
        </div>`;

        this.showModal('🔍 Consulta Rápida de Startup', bodyHtml, '', 'max-w-2xl');
        setTimeout(() => {
            const inp = document.getElementById('teacher-quick-lookup-input');
            if (inp) inp.focus();
        }, 40);
    },

    filterQuickCompanyLookup(query) {
        const isCoord = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD') || String(state.user?.role || '').toLowerCase() === 'coordinador');
        const needle = String(query || '').trim().toLowerCase();
        const showTest = isCoord && (needle.includes('test') || this.currentClassFilter === 'TEST');
        document.querySelectorAll('#teacher-quick-lookup-list [data-quick-co]').forEach(row => {
            const hay = (row.getAttribute('data-quick-co') || '').toLowerCase();
            const isTest = row.getAttribute('data-is-test') === '1';
            const match = (!needle || hay.includes(needle)) && (!isTest || showTest);
            row.classList.toggle('hidden', !match);
        });
    },

    viewAdmin(el) {
        if (!el || !state.user || !state.user.admin) return auth.logout();
        
        const wrapper = document.createElement('div');
        const isCoord = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD') || String(state.user?.role || '').toLowerCase() === 'coordinador');
        const isFyqTeacher = state.user.role === 'FYQ';
        const isLyeTeacher = state.user.role === 'LYE';
        const isLenTeacher = state.user.role === 'LEN';
        const isMatTeacher = (state.user.role === 'MAT');
        const canSeeAduanaTab = isCoord || isFyqTeacher || isLyeTeacher || isLenTeacher || isMatTeacher;
        this.adminMode = isCoord ? (this.adminMode || 'aula') : 'aula';
        let currentTab = this.adminTab || (isCoord ? 'home' : 'eval');
        if (currentTab === 'contract_windows') {
            if (isCoord) {
                this.adminMode = 'aula';
                this.adminTab = 'contracts';
                this.adminContractsSubTab = 'windows';
                currentTab = 'contracts';
            } else {
                currentTab = 'eval';
                this.adminTab = 'eval';
            }
        }
        if (currentTab === 'contest' && isCoord) {
            this.adminMode = 'coord';
            this.adminTab = 'gamif_contest';
            currentTab = 'gamif_contest';
        }
        if (currentTab === 'gamification' && isCoord) {
            const subG = ['league', 'medals', 'brent', 'flags', 'dividends', 'duels', 'stock', 'contest'].includes(this.adminGamifSubTab)
                ? this.adminGamifSubTab
                : 'league';
            currentTab = `gamif_${subG}`;
            this.adminTab = currentTab;
        }
        const stockFlagMode = String(state.data?.config?.featureFlags?.stockMarket || 'off').toLowerCase();
        const coordOnlyTabs = [
            'home', 'finance_admin', 'contest', 'startups', 'gamification',
            'gamif_league', 'gamif_medals', 'gamif_brent', 'gamif_flags', 'gamif_dividends', 'gamif_duels', 'gamif_stock', 'gamif_contest',
            'settings', 'inbox', 'backups', 'telemetry', 'catalog', 'sanctions'
        ];
        if (!isCoord && coordOnlyTabs.includes(currentTab)) {
            currentTab = 'eval';
            this.adminTab = 'eval';
        }
        if (!isCoord && stockFlagMode === 'off' && currentTab === 'stock_claustro') {
            currentTab = 'eval';
            this.adminTab = 'eval';
        }
        if (!canSeeAduanaTab && currentTab === 'dash') {
            currentTab = 'eval';
            this.adminTab = 'eval';
        }
        const activeSuggsCount = (state.data.suggestionsToAlex || []).filter(s => s.status !== 'IMPLEMENTADO' && s.status !== 'RESUELTO' && !s.resolved).length;
        this.currentClassFilter = this.currentClassFilter || 'ALL';
        const activeSanctionsFilter = this.currentClassFilter || 'ALL';
        let activeSanctionsCount = 0;
        let pendingSanctionWithdrawals = 0;
        Object.values(state.data.companies || {}).forEach(coS => {
            if (!this.matchesClassFilter(coS, activeSanctionsFilter)) return;
            (coS?.sanctions || []).forEach(s => {
                if (s && !s.revoked) {
                    activeSanctionsCount++;
                    if (s.withdrawalRequest && s.withdrawalRequest.status === 'PENDIENTE') {
                        pendingSanctionWithdrawals++;
                    }
                }
            });
        });

        const stats = this.getTeacherDashboardStats();
        const radarBarHtml = this.renderClassRadarBar(stats);

        const activeStats = stats[this.currentClassFilter] || stats.ALL;
        let deliveredCount = activeStats?.deliveredDeliverables ?? stats.ALL.deliveredDeliverables;
        if (!isCoord && typeof this.getPendingEvalDocsForSubject === 'function') {
            const clsFilter = this.currentClassFilter || 'ALL';
            const subRole = String(state.user.role || '').toUpperCase();
            deliveredCount = Object.values(state.data.companies || {}).reduce((sum, coItem) => {
                if (!coItem) return sum;
                const isT = Boolean(coItem.isTestCompany || coItem.classGroup === 'TEST');
                if (clsFilter === 'ALL' && isT) return sum;
                if (clsFilter !== 'ALL' && (coItem.classGroup || 'A') !== clsFilter) return sum;
                if (subRole === 'ING') {
                    const g = coItem.grades?.ING;
                    return sum + ((g && g.final !== null && g.final !== undefined) ? 0 : 1);
                }
                return sum + (this.getPendingEvalDocsForSubject(coItem, state.user.role).pendingCount || 0);
            }, 0);
        }
        let customsPendingCount = isCoord
            ? (activeStats?.totalPending ?? 0)
            : (isFyqTeacher
                ? (Number(activeStats?.pendingAesa || 0) + Number(activeStats?.pendingFlightsVideo ?? activeStats?.pendingFlights ?? 0))
                : (isMatTeacher
                    ? Number(activeStats?.pendingFlightsTrig ?? activeStats?.pendingFlights ?? 0)
                    : (isLenTeacher ? (Number(activeStats?.pendingPressReleases || 0) + Number(activeStats?.pendingMkt || 0)) : (isLyeTeacher ? Number(activeStats?.pendingMkt || 0) : 0))));
        const pendingAuxAll = activeStats?.pendingAux ?? stats.ALL?.pendingAux ?? 0;
        const pendingHrAll = activeStats?.pendingHR ?? stats.ALL?.pendingHR ?? 0;
        const pendingCustomCount = Number(activeStats?.pendingCustom ?? 0);
        const criticalBalanceCount = Number(activeStats?.criticalBalanceCount ?? stats.ALL?.criticalBalanceCount ?? 0);
        const ticBadgeCount = pendingAuxAll + activeSuggsCount + pendingCustomCount + pendingSanctionWithdrawals;

        this._ensureTeacherMenuListeners();
        let modeSwitchHtml = '';
        let tabsHtml = '';
        let coordSidebarHtml = '';
        let coordMobileBarHtml = '';
        let coordDesktopHeaderHtml = '';
        let coordMobileDrawerHtml = '';
        let activeCoordItemLabel = 'Resumen Hoy';
        let activeCoordItemIcon = '';
        const docIco = (k, cls = 'w-4 h-4') => (typeof marsIcon === 'function' ? marsIcon(k, cls) : '');
        const teacherRoleUpper = String(state.user.role || '').toUpperCase();
        if (!isCoord) {
            // MODO AULA / CALIFICACIÓN DIARIA (Simplificado para los 6 roles docentes de asignatura y BIO)
            const isEval = (currentTab === 'eval');
            const isDash = (currentTab === 'dash');
            const isOrbita = (currentTab === 'orbita');
            const isMoreActiveTab = (currentTab === 'contracts' || currentTab === 'hr' || currentTab === 'peer_eval' || currentTab === 'dossier' || currentTab === 'market');
            const moreActiveLabel = currentTab === 'hr' ? ' · Avisos HR' : (currentTab === 'peer_eval' ? ' · Coevaluación' : (currentTab === 'contracts' ? ' · Contratos' : (currentTab === 'dossier' ? ' · Dossiers' : (currentTab === 'market' ? ' · Mercado' : ''))));
            const moreMenuOpen = Boolean(this.teacherMoreMenuOpen);
            tabsHtml = `
            <div role="tablist" aria-label="Navegación Docente Aula" class="flex flex-wrap items-center gap-2 sm:gap-2.5 mb-3 sm:mb-4 border-b border-mars-border pb-2.5">
                <button type="button" role="tab" aria-selected="${isEval}"
                    onclick="ui.navigateAdmin('eval')"
                    class="min-h-[44px] lg:min-h-[38px] px-3 sm:px-4 py-2 text-[11px] sm:text-xs leading-tight font-bold uppercase tracking-wider border transition-all flex items-center justify-center sm:justify-start text-center sm:text-left gap-2 ${
                        isEval
                            ? 'bg-mars-cyan text-black border-mars-cyan shadow-[0_0_10px_rgba(0,240,255,0.3)]'
                            : 'bg-mars-card text-slate-300 border-mars-border hover:text-white'
                    }">
                    <span class="inline-flex items-center gap-1.5">${docIco(teacherRoleUpper === 'BIO' ? 'bar-chart' : 'file-edit')}<span>${teacherRoleUpper === 'BIO' ? 'Acta General (Consulta)' : 'Evaluar'}</span></span>
                    ${teacherRoleUpper !== 'BIO' && deliveredCount > 0 ? `<span class="${isEval ? 'bg-black text-mars-green border border-black/40' : 'bg-mars-green text-black'} px-1.5 py-0.5 rounded text-[10px] font-mono font-black shrink-0">${deliveredCount}</span>` : ''}
                </button>
                ${canSeeAduanaTab ? `
                <button type="button" role="tab" aria-selected="${isDash}"
                    onclick="ui.navigateAdmin('dash', { dashFilter: 'PENDING' })"
                    class="min-h-[44px] lg:min-h-[38px] px-3 sm:px-4 py-2 text-[11px] sm:text-xs leading-tight font-bold uppercase tracking-wider border transition-all flex items-center justify-center sm:justify-start text-center sm:text-left gap-2 ${
                        isDash
                            ? 'bg-mars-cyan text-black border-mars-cyan shadow-[0_0_10px_rgba(0,240,255,0.3)]'
                            : 'bg-mars-card text-slate-300 border-mars-border hover:text-white'
                    }">
                    <span class="inline-flex items-center gap-1.5">${docIco(isFyqTeacher ? 'rocket' : (isMatTeacher ? 'compass' : (isLenTeacher ? 'newspaper' : 'megaphone')))}<span>${isFyqTeacher ? 'AESA y Vuelos' : (isMatTeacher ? 'Verificación Vuelos' : (isLenTeacher ? 'Prensa y MKT' : 'Acciones de Marketing'))}</span></span>
                    ${customsPendingCount > 0 ? `<span class="${isDash ? 'bg-black text-amber-300 border border-black/40' : 'bg-amber-400 text-black'} px-1.5 py-0.5 rounded text-[10px] font-mono font-black shrink-0">${customsPendingCount}</span>` : ''}
                </button>` : ''}
                <button type="button" role="tab" aria-selected="${isOrbita}"
                    onclick="ui.navigateAdmin('orbita')"
                    class="min-h-[44px] lg:min-h-[38px] px-3 sm:px-4 py-2 text-[11px] sm:text-xs leading-tight font-bold uppercase tracking-wider border transition-all flex items-center justify-center gap-2 ${
                        isOrbita
                            ? 'bg-mars-cyan text-black border-mars-cyan shadow-[0_0_10px_rgba(0,240,255,0.3)]'
                            : 'bg-mars-card text-slate-300 border-mars-border hover:text-white'
                    }">
                    <span class="inline-flex items-center gap-1.5">${docIco('newspaper')}<span>Órbita.</span></span>
                </button>
                ${stockFlagMode !== 'off' ? `
                <button type="button" role="tab" aria-selected="${currentTab === 'stock_claustro'}"
                    onclick="ui.navigateAdmin('stock_claustro')"
                    class="min-h-[44px] lg:min-h-[38px] px-3 sm:px-4 py-2 text-[11px] sm:text-xs leading-tight font-bold uppercase tracking-wider border transition-all flex items-center justify-center gap-2 ${
                        currentTab === 'stock_claustro'
                            ? 'bg-mars-cyan text-black border-mars-cyan shadow-[0_0_10px_rgba(0,240,255,0.3)]'
                            : 'bg-mars-card text-slate-300 border-mars-border hover:text-white'
                    }">
                    <span class="inline-flex items-center gap-1.5">${docIco('trending-up')}<span>Bolsa</span></span>
                </button>` : ''}
                <div class="relative ml-auto" data-teacher-more-menu="1">
                    <button type="button" aria-haspopup="menu" aria-expanded="${moreMenuOpen ? 'true' : 'false'}"
                        onclick="ui.teacherMoreMenuOpen = !ui.teacherMoreMenuOpen; ui.teacherEvalMoreMenuOpen = false; ui.render();"
                        class="min-h-[44px] lg:min-h-[38px] px-3 sm:px-4 py-2 text-[11px] sm:text-xs leading-tight font-bold uppercase tracking-wider border transition-all flex items-center justify-center gap-2 ${
                            isMoreActiveTab
                                ? 'bg-mars-pink text-white border-mars-pink shadow-[0_0_10px_rgba(255,42,133,0.3)]'
                                : (moreMenuOpen ? 'bg-slate-800 text-white border-mars-pink' : 'bg-mars-card text-mars-pink-soft border-mars-border hover:text-white hover:border-mars-pink/60')
                        }">
                        <span class="inline-flex items-center gap-1.5">${docIco('more-horizontal')}<span>Más${moreActiveLabel}</span></span>
                        ${pendingHrAll > 0
                            ? `<span class="${isMoreActiveTab ? 'bg-black/90 text-white border border-white/40' : 'bg-mars-pink text-white'} px-1.5 py-0.5 rounded-full text-[10px] font-mono font-black shrink-0">${pendingHrAll}</span>`
                            : (['I', 'II', 'III', 'IV'].includes(String(state.data?.config?.peerEvalPhase || 'OFF').toUpperCase())
                                ? `<span class="bg-emerald-500 text-black px-1.5 py-0.5 rounded text-[10px] font-mono font-black shrink-0 inline-flex items-center" title="Coevaluación abierta">${docIco('traffic-light', 'w-4 h-4')}</span>`
                                : '')}
                        <span aria-hidden="true" class="text-[10px] opacity-80">${moreMenuOpen ? '▴' : '▾'}</span>
                    </button>
                    ${moreMenuOpen ? `
                    <div role="menu" aria-label="Opciones secundarias docentes" class="absolute right-0 mt-1.5 w-64 sm:w-72 bg-slate-950 border border-mars-pink/60 shadow-2xl z-40 p-1.5 space-y-1">
                        <button type="button" role="menuitem"
                            onclick="ui.navigateAdmin('dossier')"
                            class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold flex items-center gap-2 transition-colors ${currentTab === 'dossier' ? 'bg-mars-cyan text-black' : 'text-slate-200 hover:bg-slate-800'}">
                            <span class="inline-flex items-center gap-2">${docIco('folder')}<span>Inspeccionar Dossiers</span></span>
                        </button>
                        <button type="button" role="menuitem"
                            onclick="ui.navigateAdmin('market')"
                            class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold flex items-center gap-2 transition-colors ${currentTab === 'market' ? 'bg-mars-cyan text-black' : 'text-slate-200 hover:bg-slate-800'}">
                            <span class="inline-flex items-center gap-2">${docIco('shopping-cart')}<span>Inspeccionar Mercado</span></span>
                        </button>
                        <button type="button" role="menuitem"
                            onclick="ui.navigateAdmin('hr')"
                            class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold flex items-center justify-between gap-2 transition-colors ${currentTab === 'hr' ? 'bg-mars-magenta text-white' : 'text-slate-200 hover:bg-slate-800'}">
                            <span class="inline-flex items-center gap-2">${docIco('heart-handshake')}<span>Avisos de Participación (HR)</span></span>
                            ${pendingHrAll > 0 ? `<span class="bg-mars-magenta text-white border border-white/30 px-2 py-0.5 text-[10px] font-black rounded-full">${pendingHrAll}</span>` : ''}
                        </button>
                        <button type="button" role="menuitem"
                            onclick="ui.navigateAdmin('peer_eval')"
                            class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold flex items-center justify-between gap-2 transition-colors ${currentTab === 'peer_eval' ? 'bg-mars-cyan text-black' : 'text-slate-200 hover:bg-slate-800'}">
                            <span class="inline-flex items-center gap-2">${docIco('traffic-light')}<span>Coevaluación de Equipo</span></span>
                            ${['I', 'II', 'III', 'IV'].includes(String(state.data?.config?.peerEvalPhase || 'OFF').toUpperCase()) ? `<span class="bg-emerald-500 text-black px-1.5 py-0.5 text-[10px] font-mono font-black rounded">F-${this.escapeHTML(String(state.data.config.peerEvalPhase).toUpperCase())}</span>` : ''}
                        </button>
                        <button type="button" role="menuitem"
                            onclick="ui.navigateAdmin('contracts')"
                            class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold flex items-center justify-between gap-2 transition-colors ${currentTab === 'contracts' ? 'bg-mars-cyan text-black' : 'text-slate-200 hover:bg-slate-800'}">
                            <span class="inline-flex items-center gap-2">${docIco('file-signature')}<span>Retos y Contratos (Consulta)</span></span>
                        </button>
                        <button type="button" role="menuitem"
                            onclick="ui.teacherMoreMenuOpen = false; ui.render(); ui.modalQuickCompanyLookup();"
                            class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold text-mars-cyan hover:bg-slate-800 flex items-center gap-2 transition-colors">
                            <span class="inline-flex items-center gap-2">${docIco('search')}<span>Buscar Startup</span></span>
                        </button>
                        <div class="border-t border-slate-800 my-1"></div>
                        <button type="button" role="menuitem"
                            onclick="ui.teacherMoreMenuOpen = false; ui.render(); ui.exportOfficialCatalogPDF();"
                            class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold text-cyan-300 hover:bg-slate-800 flex items-center gap-2 transition-colors">
                            <span class="inline-flex items-center gap-2">${docIco('package')}<span>Catálogo Oficial (PDF A4)</span></span>
                        </button>
                    </div>` : ''}
                </div>
            </div>
            `;
        } else {
            // COORDINACIÓN — Opción C: 3 fijos arriba + 4 carpetas plegables (Sidebar PC + Drawer móvil)
            if (typeof this._loadCoordSidebarPref === 'function') this._loadCoordSidebarPref();
            const isCollapsed = Boolean(this.coordSidebarCollapsed);
            const openGroups = (this.coordOpenGroups && typeof this.coordOpenGroups === 'object')
                ? this.coordOpenGroups
                : { atencion: false, gamif: false, mundo: false, sistema: false };

            const duelsPendingCount = (() => {
                const scs = state.data?.duels?.scopes || {};
                const wins = [
                    ...(Array.isArray(scs.promo?.windows) ? scs.promo.windows : []),
                    ...(Array.isArray(scs.test?.windows) ? scs.test.windows : [])
                ];
                return wins.filter(w => {
                    if (!w || typeof w !== 'object') return false;
                    const st = (typeof gamification !== 'undefined' && gamification.getDuelWindowEffectiveStatus)
                        ? gamification.getDuelWindowEffectiveStatus(w)
                        : String(w.effectiveStatus || w.status || '');
                    return st === 'PENDING_SETTLEMENT';
                }).length;
            })();

            const coordPinnedItems = [
                { id: 'home', iconKey: 'home', label: 'Resumen Hoy', badge: 0, tone: 'neutral' },
                { id: 'dash', iconKey: 'shield-alert', label: 'Trámites', badge: customsPendingCount, tone: 'warning' },
                { id: 'eval', iconKey: 'file-edit', label: 'Evaluación y Actas', badge: deliveredCount, tone: 'success' }
            ];

            const coordAccordionGroups = [
                {
                    key: 'atencion',
                    iconKey: 'building',
                    title: 'Atención y Startups',
                    summaryBadge: activeSuggsCount + pendingHrAll + pendingAuxAll + pendingSanctionWithdrawals + criticalBalanceCount,
                    items: [
                        { id: 'inbox', iconKey: 'lightbulb', label: 'Buzón Consultas', badge: activeSuggsCount, tone: 'warning', badgeId: 'tab-badge-inbox' },
                        { id: 'hr', iconKey: 'heart-handshake', label: 'Avisos HR', badge: pendingHrAll, tone: 'error' },
                        { id: 'peer_eval', iconKey: 'traffic-light', label: ['I', 'II', 'III', 'IV'].includes(String(state.data?.config?.peerEvalPhase || 'OFF').toUpperCase()) ? `Coevaluación (F-${String(state.data.config.peerEvalPhase).toUpperCase()})` : 'Coevaluación', badge: 0, tone: 'cyan' },
                        { id: 'startups', iconKey: 'key', label: 'Startups y PINs', badge: pendingAuxAll, tone: 'success' },
                        { id: 'finance_admin', iconKey: 'coins', label: 'Finanzas', badge: criticalBalanceCount, tone: 'error', badgeTitle: 'Startups con saldo crítico (< 300 €v)' },
                        { id: 'contracts', iconKey: 'file-signature', label: 'Contratos y Ventanas', badge: 0, tone: 'neutral' },
                        { id: 'sanctions', iconKey: 'scale', label: 'Sanciones AEE', badge: pendingSanctionWithdrawals > 0 ? pendingSanctionWithdrawals : activeSanctionsCount, tone: pendingSanctionWithdrawals > 0 ? 'error' : 'warning' },
                        { id: 'dossier', iconKey: 'folder', label: 'Inspeccionar Dossiers', badge: 0, tone: 'neutral' }
                    ]
                },
                {
                    key: 'gamif',
                    iconKey: 'gamepad',
                    title: 'Gamificación',
                    summaryBadge: duelsPendingCount,
                    items: [
                        { id: 'gamif_league', iconKey: 'trophy', label: 'Liga & IGE', badge: 0, tone: 'neutral' },
                        { id: 'gamif_medals', iconKey: 'medal', label: 'Medallas', badge: 0, tone: 'neutral' },
                        { id: 'gamif_brent', iconKey: 'fuel', label: 'Índice Brent', badge: 0, tone: 'neutral' },
                        { id: 'gamif_dividends', iconKey: 'coins', label: 'Dividendos F2', badge: 0, tone: 'neutral' },
                        {
                            id: 'gamif_duels',
                            iconKey: 'swords',
                            label: 'Duelos Fase III',
                            badge: duelsPendingCount,
                            tone: duelsPendingCount > 0 ? 'warning' : 'neutral'
                        },
                        { id: 'gamif_stock', iconKey: 'trending-up', label: 'Bolsa Fase III', badge: 0, tone: 'neutral' },
                        { id: 'stock_claustro', iconKey: 'briefcase', label: 'Bolsa (Claustro)', badge: 0, tone: 'neutral' },
                        { id: 'gamif_contest', iconKey: 'flag', label: 'Gala Fase V', badge: 0, tone: 'neutral' }
                    ]
                },
                {
                    key: 'mundo',
                    iconKey: 'newspaper',
                    title: 'Mundo MARS-KET',
                    summaryBadge: pendingCustomCount,
                    items: [
                        { id: 'orbita', iconKey: 'newspaper', label: 'Órbita.', badge: 0, tone: 'neutral' },
                        { id: 'catalog', iconKey: 'shopping-cart', label: 'Catálogo B2C', badge: pendingCustomCount, tone: 'cyan' },
                        { id: 'market', iconKey: 'search', label: 'Inspeccionar Mercado', badge: 0, tone: 'neutral' }
                    ]
                },
                {
                    key: 'sistema',
                    iconKey: 'settings',
                    title: 'Sistema',
                    summaryBadge: 0,
                    items: [
                        { id: 'gamif_flags', iconKey: 'sliders', label: 'Módulos Activos', badge: 0, tone: 'neutral' },
                        { id: 'settings', iconKey: 'clock', label: 'Fases y Plazos', badge: 0, tone: 'neutral' },
                        { id: 'telemetry', iconKey: 'bar-chart', label: 'Telemetría', badge: 0, tone: 'neutral' },
                        { id: 'backups', iconKey: 'database', label: 'Copias Seguridad', badge: 0, tone: 'neutral' }
                    ]
                }
            ];

            const allCoordItems = coordPinnedItems.concat(...coordAccordionGroups.map(g => g.items));
            let activeItemObj = allCoordItems.find(it => it.id === currentTab);
            if (!activeItemObj) {
                currentTab = 'home';
                this.adminTab = 'home';
                activeItemObj = coordPinnedItems[0];
            }
            activeCoordItemLabel = activeItemObj.label;
            activeCoordItemIcon = docIco(activeItemObj.iconKey, 'w-4 h-4');
            this.adminMode = ['home', 'dash', 'eval', 'contracts', 'hr', 'peer_eval', 'inbox'].includes(currentTab) ? 'aula' : 'coord';

            const renderBadgeSpan = (it, isActive, isMobileDrawer = false) => {
                const count = Number(it.badge || 0);
                const isInboxBadge = it.id === 'inbox';
                if (count <= 0) {
                    return isInboxBadge
                        ? (isMobileDrawer ? `<span data-tab-badge="inbox" class="hidden"></span>` : `<span id="tab-badge-inbox" class="hidden"></span>`)
                        : '';
                }
                let cls = 'bg-slate-800 text-slate-200';
                if (isActive) {
                    cls = 'bg-black/85 text-mars-cyan border border-black/40';
                } else if (it.tone === 'error') {
                    cls = 'bg-mars-magenta text-white';
                } else if (it.tone === 'warning') {
                    cls = 'bg-amber-400 text-black';
                } else if (it.tone === 'success') {
                    cls = 'bg-mars-green text-black';
                } else if (it.tone === 'cyan') {
                    cls = 'bg-mars-cyan text-black';
                }
                const idAttr = isInboxBadge ? (isMobileDrawer ? ` data-tab-badge="inbox"` : ` id="tab-badge-inbox"`) : '';
                const titleAttr = it.badgeTitle ? ` title="${this.escapeAttr(it.badgeTitle)}"` : '';
                return `<span${idAttr}${titleAttr} class="${cls} px-1.5 py-0.5 rounded-full text-[10px] font-mono font-black shrink-0">${count}</span>`;
            };

            const renderNavItem = (it, collapsedMode, isMobileDrawer = false) => {
                const isActive = currentTab === it.id;
                const activeCls = isActive
                    ? 'bg-mars-cyan text-black border-mars-cyan font-black shadow-[0_0_10px_rgba(0,240,255,0.25)]'
                    : 'bg-transparent text-slate-300 border-transparent hover:bg-slate-800/80 hover:text-white font-semibold';
                if (collapsedMode) {
                    const dotColor = it.tone === 'error' ? 'bg-mars-magenta' : (it.tone === 'success' ? 'bg-mars-green' : 'bg-amber-400');
                    return `<button type="button" aria-current="${isActive ? 'page' : 'false'}" aria-label="${this.escapeAttr(it.label)}" title="${this.escapeAttr(it.label)}"
                        onclick="ui.selectCoordTab('${this.escapeJsArg(it.id)}')"
                        class="relative w-full min-h-[44px] flex items-center justify-center rounded-sm border transition-all ${activeCls}">
                        <span class="shrink-0 inline-flex items-center">${docIco(it.iconKey, 'w-4 h-4')}</span>
                        ${it.badge > 0 ? `<span class="absolute top-1.5 right-1.5 w-2 h-2 rounded-full ${isActive ? 'bg-black' : dotColor}"></span>` : ''}
                    </button>`;
                }
                return `<button type="button" aria-current="${isActive ? 'page' : 'false'}"
                    onclick="ui.selectCoordTab('${this.escapeJsArg(it.id)}')"
                    class="w-full min-h-[44px] px-2.5 py-1.5 rounded-sm border text-left text-xs flex items-center justify-between gap-2 transition-all ${activeCls}">
                    <span class="flex items-center gap-2 min-w-0">
                        <span class="shrink-0 inline-flex items-center">${docIco(it.iconKey, 'w-4 h-4')}</span>
                        <span class="truncate">${this.escapeHTML(it.label)}</span>
                    </span>
                    ${renderBadgeSpan(it, isActive, isMobileDrawer)}
                </button>`;
            };

            const buildNavTree = (collapsedMode, isMobileDrawer = false) => {
                const pinnedHtml = `
                <div class="space-y-1">
                    ${!collapsedMode ? `<div class="px-2 pt-0.5 text-[10px] font-mono font-bold uppercase tracking-widest text-mars-cyan inline-flex items-center gap-1.5">${docIco('star', 'w-4 h-4')}<span>Uso Diario</span></div>` : ''}
                    ${coordPinnedItems.map(it => renderNavItem(it, collapsedMode, isMobileDrawer)).join('')}
                </div>`;

                const groupsHtml = coordAccordionGroups.map(g => {
                    const hasActive = g.items.some(it => it.id === currentTab);
                    const isOpen = Boolean(openGroups[g.key]) || hasActive;
                    if (collapsedMode) {
                        return `<div class="border-t border-mars-border/70 pt-1.5 space-y-1">
                            ${g.items.map(it => renderNavItem(it, true, isMobileDrawer)).join('')}
                        </div>`;
                    }
                    return `<div class="border border-mars-border/80 rounded-sm overflow-hidden bg-slate-950/50">
                        <button type="button" aria-expanded="${isOpen}"
                            onclick="ui.toggleCoordGroup('${this.escapeJsArg(g.key)}')"
                            class="w-full min-h-[44px] px-2.5 py-2 text-left text-xs font-bold uppercase tracking-wide flex items-center justify-between gap-2 text-slate-200 hover:bg-slate-900 transition-colors">
                            <span class="inline-flex items-center gap-2 truncate min-w-0">${docIco(g.iconKey, 'w-4 h-4')}<span class="truncate">${this.escapeHTML(g.title)}</span></span>
                            <span class="flex items-center gap-1.5 shrink-0">
                                ${g.summaryBadge > 0 && !isOpen ? `<span class="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-black bg-amber-400 text-black">${g.summaryBadge}</span>` : ''}
                                <span class="text-slate-400 text-[11px]">${isOpen ? '▾' : '▸'}</span>
                            </span>
                        </button>
                        ${isOpen ? `<div class="p-1.5 space-y-1 border-t border-mars-border/60 bg-black/40">${g.items.map(it => renderNavItem(it, false, isMobileDrawer)).join('')}</div>` : ''}
                    </div>`;
                }).join('');

                return `${pinnedHtml}<div class="space-y-2 pt-1">${groupsHtml}</div>`;
            };

            const totalDrawerBadge = customsPendingCount + activeSuggsCount + pendingHrAll + duelsPendingCount;

            coordSidebarHtml = `
            <aside aria-label="Menú lateral de Coordinación" class="hidden lg:flex lg:flex-col sticky sticky-below-hud shrink-0 bg-mars-card border border-mars-border rounded-sm p-2.5 space-y-2.5 max-h-[calc(100dvh-var(--hud-h,76px)-1.5rem)] overflow-y-auto z-20 transition-all duration-150 ${isCollapsed ? 'w-16' : 'w-64'}">
                <div class="flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'} pb-2 border-b border-mars-border">
                    ${!isCollapsed ? '<span class="font-orbitron text-[11px] font-black uppercase tracking-widest text-slate-300">Coordinación</span>' : ''}
                    <button type="button" onclick="ui.toggleCoordSidebar()" aria-label="${isCollapsed ? 'Expandir menú lateral' : 'Colapsar menú lateral'}" title="${isCollapsed ? 'Expandir menú lateral' : 'Colapsar menú a iconos'}" class="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-sm border border-mars-border bg-slate-900 text-slate-200 hover:border-mars-cyan hover:text-mars-cyan text-xs font-mono font-black transition-colors">
                        ${isCollapsed ? '»' : '«'}
                    </button>
                </div>
                <nav aria-label="Secciones de Coordinación" class="space-y-2">
                    ${buildNavTree(isCollapsed, false)}
                </nav>
            </aside>`;

            coordMobileBarHtml = `
            <div class="flex lg:hidden items-center justify-between gap-2 mb-3 p-2 bg-mars-card border border-mars-border rounded-sm">
                <button type="button" onclick="ui.openCoordMobileDrawer()" class="min-h-[44px] px-3 py-2 bg-slate-900 border border-mars-border hover:border-mars-cyan text-white text-xs font-bold uppercase tracking-wider rounded-sm flex items-center gap-2 shrink-0">
                    ${docIco('menu', 'w-4 h-4')}<span>Secciones</span>
                    ${totalDrawerBadge > 0 ? `<span class="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-black bg-amber-400 text-black">${totalDrawerBadge}</span>` : ''}
                </button>
                <span class="font-orbitron text-xs font-bold text-mars-cyan uppercase truncate text-center flex-1 inline-flex items-center justify-center gap-1.5 min-w-0">${activeCoordItemIcon}<span class="truncate">${this.escapeHTML(activeCoordItemLabel)}</span></span>
                <button type="button" onclick="ui.modalQuickCompanyLookup()" aria-label="Buscar Startup" class="min-h-[44px] min-w-[44px] px-2.5 bg-cyan-950/30 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black rounded-sm text-xs font-bold flex items-center justify-center shrink-0">
                    ${docIco('search', 'w-4 h-4')}
                </button>
            </div>`;

            coordDesktopHeaderHtml = `
            <div class="hidden lg:flex items-center justify-between gap-3 mb-3 pb-2.5 border-b border-mars-border">
                <div class="flex items-center gap-2 min-w-0">
                    <h2 class="font-orbitron text-sm font-black text-white uppercase tracking-wider truncate flex items-center gap-2">${activeCoordItemIcon}<span class="truncate">${this.escapeHTML(activeCoordItemLabel)}</span></h2>
                </div>
                <button type="button" onclick="ui.modalQuickCompanyLookup()" class="min-h-[44px] px-3.5 py-2 text-xs font-bold uppercase tracking-wider border border-mars-cyan/60 bg-cyan-950/30 text-mars-cyan hover:bg-mars-cyan hover:text-black transition-all flex items-center gap-1.5 shrink-0">
                    ${docIco('search', 'w-4 h-4')}<span>Buscar Startup</span>
                </button>
            </div>`;

            if (this.coordMobileDrawerOpen) {
                coordMobileDrawerHtml = `
                <div id="coord-mobile-drawer" class="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Menú de Coordinación">
                    <div class="w-72 max-w-[85vw] bg-slate-950 border-r border-mars-border h-full overflow-y-auto overscroll-contain p-3 flex flex-col gap-3 shadow-2xl">
                        <div class="flex items-center justify-between pb-2.5 border-b border-mars-border">
                            <span class="font-orbitron text-xs font-black uppercase tracking-widest text-mars-cyan">Coordinación</span>
                            <button type="button" onclick="ui.closeCoordMobileDrawer()" aria-label="Cerrar menú" class="min-h-[44px] min-w-[44px] px-2.5 border border-mars-border bg-slate-900 text-slate-200 hover:text-white rounded-sm text-xs font-bold">✕</button>
                        </div>
                        <nav aria-label="Menú móvil de Coordinación" class="space-y-2 pb-6">
                            ${buildNavTree(false, true)}
                        </nav>
                    </div>
                    <div onclick="ui.closeCoordMobileDrawer()" class="flex-1 bg-black/75 backdrop-blur-sm"></div>
                </div>`;
            }
        }

        const hideRadar = ['settings', 'inbox', 'backups', 'catalog', 'contest', 'orbita', 'market', 'dossier', 'gamif_brent', 'gamif_flags', 'gamif_dividends', 'gamif_duels', 'gamif_stock', 'stock_claustro', 'gamif_contest'].includes(currentTab) || (currentTab === 'gamification' && (this.adminGamifSubTab === 'contest' || this.adminGamifSubTab === 'dividends'));
        const roadmapHtml = '';
        if (!isCoord) {
            wrapper.innerHTML = modeSwitchHtml + tabsHtml + (hideRadar ? '' : radarBarHtml) + roadmapHtml + '<div id="admin-subtab-container" role="tabpanel"></div>';
        } else {
            wrapper.innerHTML = `
            ${coordMobileDrawerHtml}
            <div class="lg:flex lg:items-start lg:gap-4">
                ${coordSidebarHtml}
                <div class="min-w-0 flex-1">
                    ${coordMobileBarHtml}
                    ${coordDesktopHeaderHtml}
                    ${hideRadar ? '' : radarBarHtml}
                    <div id="admin-subtab-container" role="tabpanel"></div>
                </div>
            </div>`;
        }
        el.appendChild(wrapper);
        const subContainer = wrapper.querySelector('#admin-subtab-container');

        try {
            switch(currentTab) {
                case 'home':
                    subContainer.innerHTML = this.renderAdminHome({
                        stats,
                        activeStats,
                        customsPendingCount,
                        deliveredCount,
                        activeSuggsCount,
                        pendingHrAll,
                        pendingAuxAll,
                        pendingSanctionWithdrawals,
                        pendingCustomCount,
                        criticalBalanceCount
                    });
                    break;
                case 'dash': {
                    const isFyqOrCoord = state.user.role === 'FYQ' || isCoord || Boolean(state.user.isCoordinator) || (state.user.role && String(state.user.role).startsWith('COORD'));
                    const isMatOrCoord = state.user.role === 'MAT' || isFyqOrCoord;
                    const isLyeOrCoord = state.user.role === 'LYE' || isCoord || Boolean(state.user.isCoordinator) || (state.user.role && String(state.user.role).startsWith('COORD'));
                    const isLenOrCoord = state.user.role === 'LEN' || isCoord || Boolean(state.user.isCoordinator) || (state.user.role && String(state.user.role).startsWith('COORD'));
                    const launchLicensePanel = isFyqOrCoord ? this.renderAdminLaunchLicensePanel() : '';
                    const flightVerifPanel = (isMatOrCoord && typeof this.renderFlightVerificationPanel === 'function') ? this.renderFlightVerificationPanel() : '';
                    const mktActionPanel = (isLyeOrCoord || isLenOrCoord) ? this.renderMktActionReceptionPanel() : '';
                    const pressReleasePanel = isLenOrCoord && typeof this.renderPressReleaseReceptionPanel === 'function' ? this.renderPressReleaseReceptionPanel() : '';
                    if (!isCoord) {
                        subContainer.innerHTML = launchLicensePanel + flightVerifPanel + mktActionPanel + pressReleasePanel;
                        break;
                    }

                    // Filtro de bloques en Validaciones y Aduana para Coordinación (sin Entregas FyQ curriculares)
                    const aesaPend = Number(activeStats?.pendingAesa || 0);
                    const flightsPend = Number(activeStats?.pendingFlights || 0);
                    const mktPend = Number(activeStats?.pendingMkt || 0);
                    const pressPend = Number(activeStats?.pendingPressReleases || 0);
                    const b2bPend = Number(activeStats?.pendingB2B || 0) + Number(activeStats?.pendingBrands || 0) + Number(activeStats?.pendingNameChanges || 0) + Number(activeStats?.pendingIncidents || 0) + Number(activeStats?.pendingAux || 0) + Number(activeStats?.pendingCustom || 0);
                    const totalDashPend = aesaPend + flightsPend + mktPend + pressPend + b2bPend;

                    const dashPanel = this.renderAdminDash();
                    const activeDashFilter = this.dashFilter || 'PENDING';
                    const dashBlocks = [
                        { id: 'aesa', iconKey: 'rocket', label: 'AESA', count: aesaPend, html: launchLicensePanel },
                        { id: 'flights', iconKey: 'compass', label: 'Vuelos', count: flightsPend, html: flightVerifPanel },
                        { id: 'mkt', iconKey: 'megaphone', label: 'Marketing', count: mktPend, html: mktActionPanel },
                        { id: 'press', iconKey: 'newspaper', label: 'Prensa', count: pressPend, html: pressReleasePanel },
                        { id: 'b2b', iconKey: 'shield-alert', label: 'Aduana, I+D y Marca', count: b2bPend, html: dashPanel }
                    ];

                    const pillsHtml = `
                    <div class="terminal-border bg-mars-card/90 p-3 mb-4 flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible items-center gap-2">
                        <button type="button" onclick="ui.dashFilter='PENDING'; ui.render();" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1.5 text-xs font-black uppercase rounded border transition-all flex items-center gap-1.5 ${activeDashFilter === 'PENDING' ? 'bg-mars-cyan text-black border-mars-cyan' : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'}">
                            <span class="inline-flex items-center gap-1">${docIco('zap', 'w-4 h-4')}<span>Solo pendientes</span></span>
                            <span class="px-1.5 py-0.5 rounded text-[10px] font-mono ${totalDashPend > 0 ? 'bg-black text-amber-300' : 'bg-emerald-950 text-emerald-300'}">${totalDashPend}</span>
                        </button>
                        <button type="button" onclick="ui.dashFilter='ALL'; ui.render();" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1.5 text-xs font-bold uppercase rounded border transition-all inline-flex items-center gap-1.5 ${activeDashFilter === 'ALL' ? 'bg-amber-400 text-black border-amber-400' : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'}">
                            ${docIco('clipboard-list', 'w-4 h-4')}<span>Ver todos (5)</span>
                        </button>
                        <span class="hidden sm:inline-block h-6 w-px bg-slate-700 mx-1"></span>
                        ${dashBlocks.map(b => {
                            const isSel = activeDashFilter === b.id;
                            return `<button type="button" onclick="ui.dashFilter='${b.id}'; ui.render();" class="shrink-0 whitespace-nowrap min-h-[44px] px-2.5 py-1.5 text-[11px] font-bold uppercase rounded border transition-all flex items-center gap-1.5 ${isSel ? 'bg-mars-cyan text-black border-mars-cyan' : 'bg-slate-950 text-slate-300 border-slate-700 hover:text-white'}">
                                <span class="inline-flex items-center gap-1">${docIco(b.iconKey, 'w-4 h-4')}<span>${b.label}</span></span>
                                ${b.count > 0 ? `<span class="${isSel ? 'bg-black text-amber-300' : 'bg-amber-400 text-black'} px-1.5 py-0.5 rounded text-[10px] font-mono font-black">${b.count}</span>` : `<span class="${isSel ? 'text-black/75' : 'text-slate-400'} font-mono text-[10px]">0</span>`}
                            </button>`;
                        }).join('')}
                    </div>`;

                    let blocksHtml = '';
                    if (activeDashFilter === 'ALL') {
                        blocksHtml = dashBlocks.map(b => b.html).join('');
                    } else if (activeDashFilter === 'PENDING') {
                        const withPend = dashBlocks.filter(b => b.count > 0 && b.html);
                        if (withPend.length > 0) {
                            blocksHtml = withPend.map(b => b.html).join('');
                        } else {
                            blocksHtml = `
                            <div class="terminal-border bg-mars-card p-6 text-center space-y-3 border-t-4 border-t-emerald-400">
                                <div class="flex justify-center text-emerald-300">${docIco('check-circle', 'w-6 h-6')}</div>
                                <h3 class="font-orbitron text-emerald-300 text-sm uppercase font-bold">Todo al día en Validaciones y Aduana</h3>
                                <p class="text-xs text-slate-300">No hay licencias AESA, vuelos, solicitudes I+D, marketing, publicaciones de Lengua ni compraventas B2B pendientes en este filtro.</p>
                                <div class="flex flex-wrap justify-center gap-2">
                                    <button type="button" onclick="ui.dashFilter='ALL'; ui.render();" class="min-h-[44px] px-4 py-2 bg-slate-900 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-bold uppercase rounded transition-colors inline-flex items-center justify-center gap-1.5">
                                        ${docIco('clipboard-list', 'w-4 h-4')}<span>Ver todos los paneles igualmente</span>
                                    </button>
                                    <button type="button" onclick="ui.dashFilter='b2b'; ui.render();" class="min-h-[44px] px-4 py-2 bg-slate-900 border border-mars-magenta text-red-300 hover:bg-mars-magenta hover:text-white text-xs font-bold uppercase rounded transition-colors inline-flex items-center justify-center gap-1.5">
                                        ${docIco('shield-alert', 'w-4 h-4')}<span>Directorio de Marca e Históricos</span>
                                    </button>
                                </div>
                            </div>`;
                        }
                    } else {
                        const chosen = dashBlocks.find(b => b.id === activeDashFilter);
                        if (chosen && chosen.html) {
                            blocksHtml = chosen.html;
                        } else {
                            blocksHtml = `
                            <div class="terminal-border bg-mars-card p-6 text-center space-y-3 border-t-4 border-t-emerald-400">
                                <div class="flex justify-center text-emerald-300">${docIco('check-circle', 'w-6 h-6')}</div>
                                <h3 class="font-orbitron text-emerald-300 text-sm uppercase font-bold">Sin pendientes en ${this.escapeHTML(chosen ? chosen.label : 'esta sección')}</h3>
                                <p class="text-xs text-slate-300">No hay elementos que requieran validación en este bloque para el filtro de clase actual.</p>
                                <button type="button" onclick="ui.dashFilter='PENDING'; ui.render();" class="min-h-[44px] px-4 py-2 bg-slate-900 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-bold uppercase rounded transition-colors inline-flex items-center justify-center gap-1.5">
                                    ${docIco('zap', 'w-4 h-4')}<span>Volver a Solo pendientes</span>
                                </button>
                            </div>`;
                        }
                    }

                    subContainer.innerHTML = pillsHtml + blocksHtml;
                    break;
                }
                case 'contracts': subContainer.innerHTML = this.renderAdminContracts(); break;
                case 'contest': subContainer.innerHTML = typeof this.renderAdminContest === 'function' ? this.renderAdminContest() : '<div class="terminal-border bg-mars-card p-6 text-xs text-mars-magenta">Módulo de Fase V no cargado. Recarga la página con Ctrl+F5.</div>'; break;
                case 'eval': subContainer.innerHTML = this.renderAdminEval(); break;
                case 'finance_admin': subContainer.innerHTML = this.renderAdminFinance(); break;
                case 'startups': subContainer.innerHTML = this.renderAdminStartups(); break;
                case 'telemetry': subContainer.innerHTML = this.renderAdminTelemetry(); break;
                case 'hr': subContainer.innerHTML = this.renderAdminHR(); break;
                case 'peer_eval': subContainer.innerHTML = typeof this.renderAdminPeerEval === 'function' ? this.renderAdminPeerEval() : ''; break;
                case 'catalog': subContainer.innerHTML = this.renderAdminCatalog(); break;
                case 'settings': subContainer.innerHTML = this.renderAdminSettings(); break;
                case 'contract_windows': subContainer.innerHTML = typeof this.renderAdminContractWindowsTab === 'function' ? this.renderAdminContractWindowsTab() : ''; break;
                case 'gamification': subContainer.innerHTML = typeof this.renderAdminGamificationTab === 'function' ? this.renderAdminGamificationTab() : ''; break;
                case 'gamif_league': subContainer.innerHTML = typeof this.renderAdminGamifLeagueSubTab === 'function' ? this.renderAdminGamifLeagueSubTab() : ''; break;
                case 'gamif_medals': subContainer.innerHTML = typeof this.renderAdminGamifMedalsSubTab === 'function' ? this.renderAdminGamifMedalsSubTab() : ''; break;
                case 'gamif_brent': subContainer.innerHTML = typeof this.renderBrentAdminPanel === 'function' ? this.renderBrentAdminPanel() : ''; break;
                case 'gamif_flags': subContainer.innerHTML = typeof this.renderFeatureFlagsPanel === 'function' ? this.renderFeatureFlagsPanel() : ''; break;
                case 'gamif_dividends': subContainer.innerHTML = typeof this.renderDividendsAdminPanel === 'function' ? this.renderDividendsAdminPanel() : ''; break;
                case 'gamif_duels': subContainer.innerHTML = typeof this.renderDuelsAdminPanel === 'function' ? this.renderDuelsAdminPanel() : ''; break;
                case 'gamif_stock': subContainer.innerHTML = typeof this.renderStockMarketAdminPanel === 'function' ? this.renderStockMarketAdminPanel() : ''; break;
                case 'stock_claustro':
                    subContainer.innerHTML = '';
                    if (typeof this.viewStockMarket === 'function') this.viewStockMarket(subContainer);
                    break;
                case 'gamif_contest': subContainer.innerHTML = typeof this.renderAdminContest === 'function' ? this.renderAdminContest() : ''; break;
                case 'orbita':
                    subContainer.innerHTML = '';
                    if (typeof this.viewNewsBoard === 'function') this.viewNewsBoard(subContainer);
                    break;
                case 'dossier':
                    subContainer.innerHTML = '';
                    if (typeof this.viewDossier === 'function') this.viewDossier(subContainer);
                    break;
                case 'market':
                    subContainer.innerHTML = '';
                    if (typeof this.viewMarket === 'function') this.viewMarket(subContainer);
                    break;
                case 'inbox': subContainer.innerHTML = this.renderAdminInbox(); break;
                case 'backups': subContainer.innerHTML = this.renderAdminBackups(); break;
                case 'sanctions': subContainer.innerHTML = this.renderAdminSanctions(); break;
            }
        } catch (err) {
            console.error("Error renderizando pestaña docente:", err);
            subContainer.innerHTML = `<div class="bg-red-900/50 border border-red-500 p-4 text-white text-xs">No se pudo mostrar la pestaña ${this.escapeHTML(currentTab)}. Recarga la página o cambia de sección e inténtalo de nuevo.</div>`;
        }
    },

    renderAdminHome(summary = {}) {
        const s = summary.activeStats || {};
        const customsPend = Number(summary.customsPendingCount || 0);
        const deliveredCount = Number(summary.deliveredCount || 0);
        const suggsCount = Number(summary.activeSuggsCount || 0);
        const hrCount = Number(summary.pendingHrAll || 0);
        const auxCount = Number(summary.pendingAuxAll || 0);
        const critBal = Number(summary.criticalBalanceCount || 0);
        const sanctReq = Number(summary.pendingSanctionWithdrawals || 0);
        const clsLabel = (this.currentClassFilter || 'ALL') === 'ALL'
            ? 'Todas (A–F)'
            : (this.currentClassFilter === 'TEST' ? 'Pruebas (TEST)' : `Clase ${this.currentClassFilter}`);

        const aesa = Number(s.pendingAesa || 0);
        const flights = Number(s.pendingFlights || 0);
        const mkt = Number(s.pendingMkt || 0);
        const press = Number(s.pendingPressReleases || 0);
        const b2b = Number(s.pendingB2B || 0) + Number(s.pendingBrands || 0) + Number(s.pendingNameChanges || 0) + Number(s.pendingIncidents || 0) + Number(s.pendingAux || 0) + Number(s.pendingCustom || 0);

        const hIco = (k, c = 'w-4 h-4') => (typeof marsIcon === 'function' ? marsIcon(k, c) : '');
        return `
        <div class="space-y-4">
            <div class="terminal-border bg-mars-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                    <h3 class="font-orbitron text-sm sm:text-base font-black text-mars-cyan uppercase tracking-wider flex items-center gap-2">${hIco('home', 'w-4 h-4')}<span>Resumen de Coordinación · Hoy</span></h3>
                    <p class="text-xs text-slate-300 mt-0.5">Vista rápida para actuar sin ruido · Filtro activo: <strong class="text-mars-yellow">${this.escapeHTML(clsLabel)}</strong></p>
                </div>
                <button type="button" onclick="ui.modalPhaseDeliverablesReport()" class="min-h-[44px] px-3 py-1.5 bg-slate-900 border border-mars-cyan/50 hover:border-mars-cyan text-xs font-bold text-mars-cyan hover:text-white rounded-sm shrink-0 inline-flex items-center justify-center gap-1.5">${hIco('file-text', 'w-4 h-4')}<span>Informe de Fase</span></button>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div class="terminal-border bg-mars-card p-4 flex flex-col justify-between gap-3">
                    <div>
                        <div class="flex items-center justify-between gap-2">
                            <span class="font-orbitron text-xs font-bold uppercase text-slate-200 inline-flex items-center gap-1.5">${hIco('shield-alert', 'w-4 h-4 text-mars-cyan')}<span>Trámites y Validaciones</span></span>
                            <span class="px-2 py-0.5 rounded-full text-xs font-mono font-black ${customsPend > 0 ? 'bg-amber-400 text-black' : 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'}">${customsPend > 0 ? customsPend : 'Al día'}</span>
                        </div>
                        <p class="text-xs text-slate-300 mt-2 leading-relaxed">
                            ${customsPend > 0
                                ? `AESA: <strong>${aesa}</strong> · Vuelos: <strong>${flights}</strong> · MKT: <strong>${mkt}</strong> · Prensa: <strong>${press}</strong> · Aduana/Marca: <strong>${b2b}</strong>`
                                : 'No hay licencias, vuelos, marketing ni aduanas pendientes en este filtro.'}
                        </p>
                    </div>
                    <button type="button" onclick="ui.selectCoordTab('dash', { dashFilter: 'PENDING' })" class="min-h-[44px] w-full px-4 py-2 bg-mars-cyan text-black hover:bg-white font-black text-xs uppercase tracking-wider rounded-sm transition-colors">
                        Abrir Trámites →
                    </button>
                </div>

                <div class="terminal-border bg-mars-card p-4 flex flex-col justify-between gap-3">
                    <div>
                        <div class="flex items-center justify-between gap-2">
                            <span class="font-orbitron text-xs font-bold uppercase text-slate-200 inline-flex items-center gap-1.5">${hIco('file-edit', 'w-4 h-4 text-mars-green')}<span>Evaluación y Actas</span></span>
                            <span class="px-2 py-0.5 rounded-full text-xs font-mono font-black bg-mars-green text-black">${deliveredCount}</span>
                        </div>
                        <p class="text-xs text-slate-300 mt-2 leading-relaxed">
                            Entregas registradas en Drive en el filtro actual. Puedes filtrar por asignatura y elegir un entregable concreto.
                        </p>
                    </div>
                    <button type="button" onclick="ui.selectCoordTab('eval')" class="min-h-[44px] w-full px-4 py-2 bg-slate-900 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black font-black text-xs uppercase tracking-wider rounded-sm transition-colors">
                        Ir a Evaluación y Actas →
                    </button>
                </div>

                <div class="terminal-border bg-mars-card p-4 flex flex-col justify-between gap-3">
                    <div>
                        <div class="flex items-center justify-between gap-2">
                            <span class="font-orbitron text-xs font-bold uppercase text-slate-200 inline-flex items-center gap-1.5">${hIco('inbox', 'w-4 h-4 text-mars-yellow')}<span>Buzón y Avisos HR</span></span>
                            <span class="px-2 py-0.5 rounded-full text-xs font-mono font-black ${(suggsCount + hrCount) > 0 ? 'bg-mars-magenta text-white' : 'bg-slate-800 text-slate-300'}">${suggsCount + hrCount}</span>
                        </div>
                        <p class="text-xs text-slate-300 mt-2 leading-relaxed">
                            <strong>${suggsCount}</strong> consulta(s) en Buzón · <strong>${hrCount}</strong> aviso(s) confidenciales HR.
                        </p>
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                        <button type="button" onclick="ui.selectCoordTab('inbox')" class="min-h-[44px] px-3 py-2 bg-slate-900 border border-mars-border hover:border-mars-cyan text-slate-200 hover:text-white font-bold text-xs uppercase rounded-sm transition-colors inline-flex items-center justify-center gap-1.5">
                            ${hIco('inbox', 'w-4 h-4')}<span>Buzón (${suggsCount})</span>
                        </button>
                        <button type="button" onclick="ui.selectCoordTab('hr')" class="min-h-[44px] px-3 py-2 bg-slate-900 border border-mars-border hover:border-mars-magenta text-slate-200 hover:text-white font-bold text-xs uppercase rounded-sm transition-colors inline-flex items-center justify-center gap-1.5">
                            ${hIco('heart-handshake', 'w-4 h-4')}<span>Avisos HR (${hrCount})</span>
                        </button>
                    </div>
                </div>

                <div class="terminal-border bg-mars-card p-4 flex flex-col justify-between gap-3">
                    <div>
                        <div class="flex items-center justify-between gap-2">
                            <span class="font-orbitron text-xs font-bold uppercase text-slate-200 inline-flex items-center gap-1.5">${hIco('building', 'w-4 h-4 text-cyan-300')}<span>Salud del Aula y Gamificación</span></span>
                            <span class="px-2 py-0.5 rounded-full text-xs font-mono font-black ${critBal > 0 ? 'bg-mars-magenta text-white' : 'bg-slate-800 text-slate-300'}">${critBal} &lt;300€v</span>
                        </div>
                        <p class="text-xs text-slate-300 mt-2 leading-relaxed">
                            <strong>${critBal}</strong> saldo crítico · <strong>${auxCount}</strong> sol. auxiliar · <strong>${sanctReq}</strong> sol. sanción.
                        </p>
                    </div>
                    <div class="grid grid-cols-3 gap-2">
                        <button type="button" onclick="ui.selectCoordTab('finance_admin')" class="min-h-[44px] px-1.5 sm:px-2 py-1.5 sm:py-2 bg-slate-900 border border-mars-border hover:border-mars-cyan text-slate-200 hover:text-white font-bold text-[11px] uppercase rounded-sm transition-colors inline-flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1">${hIco('coins', 'w-4 h-4')}<span>Finanzas</span></button>
                        <button type="button" onclick="ui.selectCoordTab('startups')" class="min-h-[44px] px-1.5 sm:px-2 py-1.5 sm:py-2 bg-slate-900 border border-mars-border hover:border-mars-cyan text-slate-200 hover:text-white font-bold text-[11px] uppercase rounded-sm transition-colors inline-flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1">${hIco('key', 'w-4 h-4')}<span>PINs</span></button>
                        <button type="button" onclick="ui.selectCoordTab('gamif_league')" class="min-h-[44px] px-1.5 sm:px-2 py-1.5 sm:py-2 bg-slate-900 border border-mars-border hover:border-mars-cyan text-slate-200 hover:text-white font-bold text-[11px] uppercase rounded-sm transition-colors inline-flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1">${hIco('gamepad', 'w-4 h-4')}<span>Gamif.</span></button>
                    </div>
                </div>
            </div>
        </div>`;
    },

    renderFyqReceptionPanel() {
        const activeFilter = this.currentClassFilter || 'ALL';
        const companies = state.data.companies || {};
        const defs = (typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : []).filter(d => d.subject === 'FYQ');

        let rows = '';
        for (const cid in companies) {
            const co = companies[cid];
            if (!this.matchesClassFilter(co, activeFilter)) continue;
            const coName = co.name || cid.toUpperCase();
            const coDeliverables = co.deliverables || {};

            defs.forEach(def => {
                const item = coDeliverables[def.key];
                const isDelivered = (def.key === 'hoja_taller_fyq')
                    ? (item && item.status === 'DELIVERED_TO_TEACHER')
                    : (item && (item.status === 'DELIVERED_TO_TEACHER' || (typeof item === 'string' && item.length > 0)));
                if (isDelivered) {
                    const driveUrl = typeof item === 'object' ? item.driveUrl : item;
                    const updatedAt = (typeof item === 'object' && item.updatedAt) ? String(item.updatedAt).slice(0, 10) : '--';
                    const safeHref = (driveUrl && this.sanitizeDriveUrl) ? this.sanitizeDriveUrl(driveUrl) : '';
                    const critInfoFyq = typeof this.getCriterionForDocKey === 'function' ? this.getCriterionForDocKey(def.key) : null;
                    const evalBtnFyq = (critInfoFyq && critInfoFyq.subject === 'FYQ' && typeof this.openRubricGrader === 'function')
                        ? `<button type="button" onclick="ui.openRubricGrader('${this.escapeJsArg(cid)}', 'FYQ', '${this.escapeJsArg(critInfoFyq.critId)}')" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-black bg-mars-cyan text-black rounded hover:bg-white">${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''} Evaluar</button>`
                        : '';
                    rows += `
                        <tr class="border-b border-slate-800 text-xs">
                            <td class="p-2.5 font-bold text-mars-cyan uppercase">${this.escapeHTML(coName)}</td>
                            <td class="p-2.5 text-white font-medium">${this.escapeHTML(def.shortName || def.name)}</td>
                            <td class="p-2.5 font-mono text-slate-300">${this.escapeHTML(updatedAt)}</td>
                            <td class="p-2.5">
                                <span class="bg-mars-green/20 text-mars-green border border-mars-green/40 px-2 py-0.5 text-[10px] font-black uppercase rounded">✓ Recibido</span>
                            </td>
                            <td class="p-2.5">
                                <div class="flex items-center gap-1.5 flex-wrap">
                                    ${evalBtnFyq}
                                    ${safeHref ? `<a href="${safeHref}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded hover:bg-cyan-900/50">Abrir Drive ↗</a>` : '<span class="text-slate-500 font-mono text-[11px]">Sin enlace válido</span>'}
                                    ${safeHref && this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(driveUrl) : ''}
                                </div>
                            </td>
                        </tr>
                    `;
                }
            });
        }

        if (!rows) {
            const isCoordPanel = String(state.user?.role || '').startsWith('COORD');
            if (isCoordPanel) return '';
            return `
            <div class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-cyan-400 mb-6">
                <h3 class="font-orbitron text-cyan-400 text-xs sm:text-sm uppercase tracking-wider font-bold mb-1">Recepción de Entregables FyQ (Hoja de Taller e Informes)</h3>
                <p class="text-xs text-slate-300 font-sans">No hay entregables FyQ ni licencias AESA pendientes de recepción en la clase seleccionada.</p>
            </div>`;
        }

        return `
        <div class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-cyan-400 mb-6">
            <div class="flex justify-between items-center mb-3 border-b border-slate-800 pb-2">
                <div>
                    <h3 class="font-orbitron text-cyan-400 text-xs sm:text-sm uppercase tracking-wider font-bold">Recepción de Entregables FyQ (Hoja de Taller e Informes)</h3>
                    <p class="text-[11px] text-slate-300">Entregables supervisados y elevados por el CEO al equipo docente de Física y Química.</p>
                </div>
            </div>
            <div class="overflow-x-auto max-h-64 overflow-y-auto border border-slate-800">
                <table class="w-full text-left border-separate border-spacing-0">
                    <thead class="bg-slate-900 text-slate-400 text-[10px] uppercase font-bold tracking-wider sticky top-0 z-10">
                        <tr>
                            <th class="p-2.5 border-b border-slate-700 sticky top-0 bg-slate-900">Startup</th>
                            <th class="p-2.5 border-b border-slate-700 sticky top-0 bg-slate-900">Hito FYQ</th>
                            <th class="p-2.5 border-b border-slate-700 sticky top-0 bg-slate-900">Fecha</th>
                            <th class="p-2.5 border-b border-slate-700 sticky top-0 bg-slate-900">Estado</th>
                            <th class="p-2.5 border-b border-slate-700 sticky top-0 bg-slate-900">Acción</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows}
                    </tbody>
                </table>
            </div>
        </div>
        `;
    },

    renderPressReleaseReceptionPanel() {
        const activeFilter = this.currentClassFilter || 'ALL';
        const companies = state.data.companies || {};
        const isCoord = this.isNewsCoordinator ? this.isNewsCoordinator() : false;
        const canDraft = this.canModeratePressReleases ? this.canModeratePressReleases() : isCoord;
        let rows = '';
        let count = 0;
        let resolvedRows = '';
        let resolvedCount = 0;

        for (const cid in companies) {
            const co = companies[cid];
            if (!this.matchesClassFilter(co, activeFilter)) continue;
            const coName = co.name || cid.toUpperCase();
            const prs = co.pressReleases || {};
            ['I', 'II', 'III', 'IV'].forEach(ph => {
                const pr = prs[ph];
                if (!pr || !pr.driveUrl) return;
                const meta = this.getLenPublicationMeta ? this.getLenPublicationMeta(ph) : { shortName: `Publicación Fase ${ph}` };
                const safeHref = (typeof this.sanitizeDriveUrl === 'function')
                    ? this.sanitizeDriveUrl(pr.driveUrl)
                    : encodeURI(String(pr.driveUrl)).replace(/"/g, '&quot;');
                const dateFormatted = pr.publishedAt ? new Date(pr.publishedAt).toLocaleDateString('es-ES') : (pr.publishedDate || '--');
                if (pr.status !== 'PENDING_REVIEW') {
                    resolvedCount++;
                    const stLabel = String(pr.status || 'REVISADA').toUpperCase();
                    const stCls = (stLabel === 'PUBLISHED' || stLabel === 'APPROVED' || stLabel === 'APROBADO')
                        ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/50'
                        : 'bg-amber-950/70 text-amber-300 border-amber-500/50';
                    resolvedRows += `
                    <tr class="border-b border-slate-800/70 text-xs">
                        <td class="p-2.5 font-bold text-white uppercase">${this.escapeHTML(coName)} <span class="text-[10px] text-slate-400">(${this.escapeHTML(co.classGroup || 'A')})</span></td>
                        <td class="p-2.5 font-mono text-slate-200">Fase ${this.escapeHTML(ph)} · ${this.escapeHTML(meta.shortName)}</td>
                        <td class="p-2.5 font-mono text-[10px]"><span class="px-2 py-0.5 border rounded ${stCls}">${this.escapeHTML(stLabel)}</span></td>
                        <td class="p-2.5 font-mono text-slate-400">${this.escapeHTML(dateFormatted)}</td>
                        <td class="p-2.5"><div class="flex flex-wrap items-center gap-1.5">${safeHref ? `<a href="${safeHref}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 bg-slate-950 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold uppercase text-[11px]">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} Abrir documento ↗</a>` : `<span class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono text-amber-300 border border-amber-500/40 bg-amber-950/30">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>Enlace Drive no válido</span></span>`}${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(pr.driveUrl) : ''}</div></td>
                    </tr>`;
                    return;
                }
                count++;
                rows += `
                    <tr class="border-b border-slate-800 text-xs hover:bg-slate-900/60 transition-colors">
                        <td class="p-2.5 font-bold text-mars-cyan uppercase">${this.escapeHTML(coName)} <span class="text-[10px] text-slate-400">(${this.escapeHTML(co.classGroup || 'A')})</span></td>
                        <td class="p-2.5 text-white font-mono">Fase ${this.escapeHTML(ph)} · ${this.escapeHTML(meta.shortName)}${pr.resubmittedAfterTeacherReturn ? ' <span class="ml-1 px-1.5 py-0.5 bg-amber-500/20 border border-amber-400 text-amber-300 text-[10px] font-bold">REENVIADA</span>' : ''}</td>
                        <td class="p-2.5 text-slate-300 font-mono">${this.escapeHTML(dateFormatted)}</td>
                        <td class="p-2.5">
                            <div class="flex flex-wrap items-center gap-1.5">
                                ${safeHref ? `<a href="${safeHref}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 bg-slate-950 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold uppercase text-[11px]">
                                    ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Abrir documento ↗</span>
                                </a>` : `<span class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono text-amber-300 border border-amber-500/40 bg-amber-950/30">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>Enlace Drive no válido</span></span>`}
                                ${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(pr.driveUrl) : ''}
                            </div>
                        </td>
                        <td class="p-2.5">
                            <div class="flex flex-wrap gap-1.5">
                                <button type="button" onclick="ui.coordEvalView='LEN'; ui.goToCompanyEval('${this.escapeJsArg(cid)}');" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-950/70 border border-emerald-500/60 text-emerald-300 hover:bg-emerald-500 hover:text-black text-[11px] font-bold uppercase">
                                    ${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''}<span>Evaluar en LEN</span>
                                </button>
                                ${canDraft ? `
                                <button type="button" onclick="ui.openOrbitaDraftFromDoc15('${this.escapeJsArg(cid)}', '${this.escapeJsArg(ph)}')" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 bg-amber-950/70 border border-amber-500/60 text-amber-300 hover:bg-amber-400 hover:text-black text-[11px] font-bold uppercase">
                                    ${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''}<span>Redactar en Órbita</span>
                                </button>` : ''}
                            </div>
                        </td>
                    </tr>`;
            });
        }

        return `
        <div class="terminal-border bg-mars-card p-5 mb-6 border-l-4 border-l-mars-cyan">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                    <h4 class="font-orbitron text-mars-cyan text-xs sm:text-sm font-bold uppercase flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('newspaper', 'w-4 h-4 shrink-0') : ''}<span>Publicaciones de Prensa y Lengua (LEN · Coordinación)</span></h4>
                    <p class="text-[11px] text-slate-300 mt-0.5">Entregas de Nota de prensa (F-I), Anuncio publicitario (F-II), Reportaje (F-III) y Noticia (F-IV) pendientes de revisión editorial o evaluación.</p>
                </div>
                <span class="px-2.5 py-1 text-xs font-mono font-bold ${count > 0 ? 'bg-amber-400 text-black' : 'bg-slate-900 text-slate-400 border border-slate-700'}">
                    ${count} pendiente(s)
                </span>
            </div>
            ${count === 0 ? `
                <p class="text-xs text-slate-400 font-mono">No hay publicaciones de Lengua pendientes de revisión en el filtro actual.</p>
            ` : `
                <div class="overflow-x-auto max-h-64 overflow-y-auto border border-slate-800/80">
                    <table class="w-full text-left border-separate border-spacing-0">
                        <thead class="sticky top-0 bg-slate-950 z-10">
                            <tr class="text-[10px] font-mono text-slate-400 uppercase">
                                <th class="p-2.5 sticky top-0 bg-slate-950 border-b border-slate-700">Empresa</th>
                                <th class="p-2.5 sticky top-0 bg-slate-950 border-b border-slate-700">Fase / Pieza</th>
                                <th class="p-2.5 sticky top-0 bg-slate-950 border-b border-slate-700">Fecha</th>
                                <th class="p-2.5 sticky top-0 bg-slate-950 border-b border-slate-700">Documento Drive</th>
                                <th class="p-2.5 sticky top-0 bg-slate-950 border-b border-slate-700">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
            `}
            ${resolvedCount > 0 ? `
            <details class="mt-3 border border-slate-800 bg-slate-950/70 rounded">
                <summary class="min-h-[44px] px-3 py-2.5 cursor-pointer flex items-center justify-between gap-2 text-xs font-mono text-slate-300 hover:text-mars-cyan select-none">
                    <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('folder', 'w-4 h-4 shrink-0') : ''}<span>Histórico de Publicaciones Revisadas / Publicadas (${resolvedCount})</span></span>
                    <span class="text-mars-cyan shrink-0">▼ Ver histórico</span>
                </summary>
                <div class="overflow-x-auto max-h-64 overflow-y-auto border-t border-slate-800">
                    <table class="w-full text-left border-separate border-spacing-0">
                        <thead class="sticky top-0 bg-slate-950 z-10">
                            <tr class="text-[10px] font-mono text-slate-400 uppercase">
                                <th class="p-2.5 sticky top-0 bg-slate-950 border-b border-slate-700">Empresa</th>
                                <th class="p-2.5 sticky top-0 bg-slate-950 border-b border-slate-700">Fase / Pieza</th>
                                <th class="p-2.5 sticky top-0 bg-slate-950 border-b border-slate-700">Estado</th>
                                <th class="p-2.5 sticky top-0 bg-slate-950 border-b border-slate-700">Fecha</th>
                                <th class="p-2.5 sticky top-0 bg-slate-950 border-b border-slate-700">Documento</th>
                            </tr>
                        </thead>
                        <tbody>${resolvedRows}</tbody>
                    </table>
                </div>
            </details>` : ''}
        </div>`;
    },

    renderMktActionReceptionPanel() {
        const activeFilter = this.currentClassFilter || 'ALL';
        const companies = state.data.companies || {};
        const roleUpper = String(state.user?.role || '').toUpperCase();
        const isCoordUser = roleUpper.startsWith('COORD') || Boolean(state.user?.isCoordinator);
        const canScoreMkt = isCoordUser || roleUpper === 'LEN' || roleUpper === 'LYE';
        const canDraftOrbita = isCoordUser || roleUpper === 'LEN';
        let rows = '';
        let resolvedRows = '';
        let resolvedCount = 0;

        for (const cid in companies) {
            const co = companies[cid];
            if (!this.matchesClassFilter(co, activeFilter)) continue;
            const coName = co.name || cid.toUpperCase();
            const campaigns = Array.isArray(co.marketingCampaigns) ? co.marketingCampaigns : [];

            campaigns.forEach(c => {
                const actions = Array.isArray(c.executedActions) ? c.executedActions : [];
                actions.forEach(act => {
                    if (act && (act.status === 'VALIDADO_CEO' || act.status === 'APROBADO_DOCENTE')) {
                        const actUrl = act.url || act.driveUrl || '';
                        const safeHref = actUrl ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(actUrl) : '') : '';
                        const dateFormatted = act.reviewedAt ? new Date(act.reviewedAt).toLocaleDateString() : (act.date || '--');
                        const isApproved = act.status === 'APROBADO_DOCENTE';
                        const curScore = (act.teacherScore !== undefined && act.teacherScore !== null) ? Number(act.teacherScore) : (isApproved ? 6 : null);
                        const scoreBtns = canScoreMkt ? `
                            <div class="flex flex-wrap items-center gap-1 mt-1.5">
                                <span class="text-[10px] font-mono text-slate-400 mr-0.5">Nota:</span>
                                ${[
                                    { v: 4, lbl: '4' },
                                    { v: 6, lbl: '6' },
                                    { v: 8, lbl: '8' },
                                    { v: 10, lbl: '10' }
                                ].map(s => `<button type="button" onclick="ui.gradeMktActionScore('${this.escapeJsArg(cid)}', '${this.escapeJsArg(c.id)}', '${this.escapeJsArg(act.id)}', ${s.v})" class="min-h-[44px] min-w-[44px] px-2 py-1 text-[11px] font-mono font-black rounded border transition-colors ${curScore === s.v ? 'bg-mars-yellow text-black border-mars-yellow' : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-mars-cyan hover:text-mars-cyan'}">${s.lbl}</button>`).join('')}
                            </div>` : '';

                        const rowHtml = `
                            <tr class="border-b border-slate-800 text-xs hover:bg-slate-900/60 transition-colors">
                                <td class="p-2.5 font-bold text-mars-cyan uppercase">${this.escapeHTML(coName)}</td>
                                <td class="p-2.5 text-white font-medium">${this.escapeHTML(c.packageName || c.title || 'Campaña MKT')}</td>
                                <td class="p-2.5 text-slate-200">
                                    <span class="font-bold block">${this.escapeHTML(act.title)}</span>
                                    ${act.desc ? `<span class="text-[11px] text-slate-400 italic block">"${this.escapeHTML(act.desc)}"</span>` : ''}
                                </td>
                                <td class="p-2.5 font-mono text-slate-300">${this.escapeHTML(dateFormatted)}</td>
                                <td class="p-2.5">
                                    <span class="${isApproved ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40' : 'bg-mars-green/20 text-mars-green border-mars-green/40'} border px-2 py-0.5 text-[10px] font-black uppercase">[✓ ${isApproved ? 'APROBADA' : 'VALIDADO CEO'}]${curScore !== null ? ` · ${curScore}/10 pt` : ''}${act.publishedInOrbita ? ' · Órbita' : ''}</span>
                                    ${isCoordUser && !isApproved ? `
                                        <button type="button" onclick="ui.approveMktActionByCoordinator('${this.escapeJsArg(cid)}', '${this.escapeJsArg(c.id)}', '${this.escapeJsArg(act.id)}')" class="mt-1.5 min-h-[44px] flex items-center gap-1 bg-mars-cyan text-black px-2.5 py-1 text-[10px] font-black uppercase hover:bg-white transition-colors">
                                            ${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-3.5 h-3.5 shrink-0') : ''}<span>Aprobar (${curScore ?? 6} pt)</span>
                                        </button>
                                    ` : ''}
                                    ${scoreBtns}
                                    ${canDraftOrbita && !act.publishedInOrbita ? `
                                        <button type="button" onclick="ui.openOrbitaDraftFromMktAction('${this.escapeJsArg(cid)}', '${this.escapeJsArg(c.id)}', '${this.escapeJsArg(act.id)}')" class="mt-1.5 min-h-[44px] flex items-center gap-1 bg-amber-950/70 border border-amber-500/60 text-amber-300 hover:bg-amber-400 hover:text-black px-2.5 py-1 text-[10px] font-bold uppercase transition-colors">
                                            ${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-3.5 h-3.5 shrink-0') : ''}<span>Redactar en Órbita</span>
                                        </button>
                                    ` : ''}
                                </td>
                                <td class="p-2.5">
                                    ${safeHref ? `<div class="flex items-center gap-1.5 flex-wrap"><a href="${safeHref}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded hover:bg-cyan-900/50">Abrir Drive ↗</a>${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(actUrl) : ''}</div>` : '<span class="text-slate-500 text-[10px] italic">Sin enlace</span>'}
                                </td>
                            </tr>
                        `;
                        if (isApproved) {
                            resolvedCount++;
                            resolvedRows += rowHtml;
                        } else {
                            rows += rowHtml;
                        }
                    }
                });
            });
        }

        if (!rows && !resolvedRows) {
            if (isCoordUser) return '';
            return `
            <div class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-amber-400 mb-6">
                <h3 class="font-orbitron text-amber-400 text-xs sm:text-sm uppercase tracking-wider font-bold mb-1">Recepción de Acciones Publicitarias (DOC_12)</h3>
                <p class="text-xs text-slate-300 font-sans">Ninguna startup de la clase seleccionada ha elevado todavía acciones publicitarias validadas por su CEO.</p>
            </div>`;
        }

        const mktTableHead = `<thead class="bg-slate-900 text-slate-400 text-[10px] uppercase font-bold tracking-wider sticky top-0 z-10">
                        <tr>
                            <th class="p-2.5 border-b border-slate-700 sticky top-0 bg-slate-900">Startup</th>
                            <th class="p-2.5 border-b border-slate-700 sticky top-0 bg-slate-900">Paquete</th>
                            <th class="p-2.5 border-b border-slate-700 sticky top-0 bg-slate-900">Acción Publicitaria</th>
                            <th class="p-2.5 border-b border-slate-700 sticky top-0 bg-slate-900">Aprobación CEO</th>
                            <th class="p-2.5 border-b border-slate-700 sticky top-0 bg-slate-900">Estado, Nota y Órbita</th>
                            <th class="p-2.5 border-b border-slate-700 sticky top-0 bg-slate-900">Enlace Drive</th>
                        </tr>
                    </thead>`;

        return `
        <div class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-amber-400 mb-6">
            <div class="flex justify-between items-center mb-3 border-b border-slate-800 pb-2 flex-wrap gap-2">
                <div>
                    <h3 class="font-orbitron text-amber-400 text-xs sm:text-sm uppercase tracking-wider font-bold">Recepción de Acciones Publicitarias (Liderazgo, Lengua & Coordinación)</h3>
                    <p class="text-[11px] text-slate-300">Al aprobar parte con 6 pt (base). Usa 4 / 6 / 8 / 10 para valorar o redacta la noticia en Órbita.</p>
                </div>
            </div>
            ${rows ? `
            <div class="overflow-x-auto max-h-72 overflow-y-auto border border-slate-800">
                <table class="w-full text-left border-separate border-spacing-0">
                    ${mktTableHead}
                    <tbody>${rows}</tbody>
                </table>
            </div>` : `<p class="text-xs text-emerald-300 font-mono flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Sin acciones publicitarias pendientes de aprobar.</span></p>`}
            ${resolvedCount > 0 ? `
            <details class="${rows ? 'mt-3' : 'mt-2'} border border-slate-800 bg-slate-950/70 rounded">
                <summary class="min-h-[44px] px-3 py-2.5 cursor-pointer flex items-center justify-between gap-2 text-xs font-mono text-slate-300 hover:text-amber-300 select-none">
                    <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('folder', 'w-4 h-4 shrink-0') : ''}<span>Histórico resuelto (${resolvedCount})</span></span>
                    <span class="text-amber-300 shrink-0">▼ Ver histórico</span>
                </summary>
                <div class="overflow-x-auto max-h-72 overflow-y-auto border-t border-slate-800">
                    <table class="w-full text-left border-separate border-spacing-0">
                        ${mktTableHead}
                        <tbody>${resolvedRows}</tbody>
                    </table>
                </div>
            </details>` : ''}
        </div>
        `;
    },

    async approveMktActionByCoordinator(coId, campId, actId) {
        if (!this.checkCoordinatorAccess()) return;
        const co = state.data?.companies?.[coId];
        const camp = (co?.marketingCampaigns || []).find(c => String(c.id) === String(campId));
        const act = (camp?.executedActions || []).find(a => String(a.id) === String(actId));
        if (!co || !camp || !act) return this.notify("Acción publicitaria no encontrada.", "warning");
        if (this.acquireActionLock && !this.acquireActionLock('mkt-approve-' + actId, 1000)) return;

        const keepScore = [4, 6, 8, 10].includes(Number(act.teacherScore)) ? Number(act.teacherScore) : 6;
        const res = await state.executeAction('GRADE_MKT_ACTION', { coId, campId, actId, approve: true, score: keepScore });
        if (res && res.success) {
            this.notify(`✅ Acción aprobada para ${co.name} con nota ${keepScore}/10 pt.`, "success");
            this.render();
            return;
        }
        this.notify(`⚠️ ${res?.error || 'No se pudo aprobar la acción en el servidor.'}`, "error");
    },

    async gradeMktActionScore(coId, campId, actId, score) {
        const roleUpper = String(state.user?.role || '').toUpperCase();
        if (!state.user?.admin || (!roleUpper.startsWith('COORD') && roleUpper !== 'LEN' && roleUpper !== 'LYE')) {
            return this.notify("Solo Coordinación, Lengua o LYE pueden valorar acciones de Marketing.", "error");
        }
        const cleanScore = [4, 6, 8, 10].includes(Number(score)) ? Number(score) : 6;
        if (this.acquireActionLock && !this.acquireActionLock('mkt-grade-' + actId, 800)) return;
        const res = await state.executeAction('GRADE_MKT_ACTION', {
            coId,
            campId,
            actId,
            approve: true,
            score: cleanScore
        });
        if (res && res.success) {
            this.notify(`✅ Acción publicitaria aprobada y valorada con ${cleanScore}/10 pt.`, "success");
            this.render();
        } else {
            this.notify(`⚠️ ${res?.error || 'No se pudo guardar la valoración.'}`, "error");
        }
    },

    renderAdminBackups() {
        return `
        <div class="terminal-border bg-mars-card p-6 border-t-4 border-t-mars-cyan mb-6">
            <div class="flex justify-between items-center mb-4 border-b border-mars-border pb-3 flex-wrap gap-2">
                <div>
                    <h2 class="font-orbitron text-cyan-300 text-sm sm:text-base uppercase tracking-tighter">Centro de Seguridad SQLite y Copias de Respaldo</h2>
                    <p class="text-xs text-slate-300 uppercase mt-0.5">Control de estado global en servidor CDMON con transacciones atómicas WAL.</p>
                </div>
            </div>
            
            <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div class="bg-slate-900 border border-slate-700 p-4 flex flex-col justify-between">
                    <div>
                        <div class="flex justify-end mb-2"><span class="bg-slate-700 text-slate-200 text-xs font-black px-2 py-0.5 uppercase">Descarga Local</span></div>
                        <h4 class="text-white font-bold text-xs uppercase mb-2 text-center border-b border-slate-700 pb-2">1. Backup Manual Local</h4>
                        <p class="text-xs text-slate-300 text-center mb-4 leading-relaxed">Descarga el estado de todas las empresas en un archivo JSON seguro en tu ordenador.</p>
                    </div>
                    <button onclick="ui.downloadStateJSON()" class="min-h-[44px] w-full bg-slate-800 text-slate-200 border border-slate-600 font-black py-3 text-xs uppercase tracking-widest hover:bg-white hover:text-black transition-all">Descargar JSON</button>
                </div>

                <div class="bg-slate-900 border border-slate-700 p-4 flex flex-col justify-between">
                    <div>
                        <div class="flex justify-end mb-2"><span class="bg-mars-cyan text-black text-xs font-black px-2 py-0.5 uppercase">Sobreescribible</span></div>
                        <h4 class="text-cyan-300 font-bold text-xs uppercase mb-2 text-center border-b border-slate-700 pb-2">2. Snapshot Diario (Cloud)</h4>
                        <p class="text-xs text-slate-300 text-center mb-4 leading-relaxed">Fuerza un volcado del estado actual en el slot diario de la base de datos SQLite en CDMON. Reemplaza el de ayer.</p>
                    </div>
                    <button onclick="ui.forceCloudBackup('daily')" class="min-h-[44px] w-full bg-mars-cyan/20 text-cyan-300 border border-slate-700 font-black py-3 text-xs uppercase tracking-widest hover:bg-mars-cyan hover:text-black transition-all">Generar Backup Diario</button>
                </div>

                <div class="bg-slate-900 border border-mars-yellow/50 p-4 flex flex-col justify-between">
                    <div>
                        <div class="flex justify-end mb-2"><span class="bg-mars-yellow text-black text-xs font-black px-2 py-0.5 uppercase">Inmutable</span></div>
                        <h4 class="text-mars-yellow font-bold text-xs uppercase mb-2 text-center border-b border-mars-yellow/50 pb-2">3. Archivo Semanal (Cloud)</h4>
                        <p class="text-xs text-slate-300 text-center mb-4 leading-relaxed">Genera un snapshot inmutable fechado. Ideal para cerrar trimestres o hitos de evaluación.</p>
                    </div>
                    <button onclick="ui.forceCloudBackup('weekly')" class="min-h-[44px] w-full bg-mars-yellow/20 text-mars-yellow border border-mars-yellow font-black py-3 text-xs uppercase tracking-widest hover:bg-mars-yellow hover:text-black transition-all">Crear Archivo Semanal</button>
                </div>
            </div>
        </div>

        <div class="terminal-border bg-mars-card p-6 border-t-4 border-t-mars-magenta">
            <h3 class="font-orbitron text-mars-magenta text-xs mb-4 uppercase tracking-widest border-b border-mars-magenta/50 pb-2">Punto de Restauración (Rollback de Emergencia)</h3>
            <p class="text-xs text-slate-200 mb-4 leading-relaxed">Si un fallo o ataque altera gravemente la economía o el inventario, sube un archivo JSON previamente descargado (Backup 1) para sobreescribir la base de datos completa y restaurar la normalidad.</p>
            <div class="flex items-center gap-4 flex-wrap">
                <label for="restore-json-file" class="sr-only">Seleccionar archivo JSON de restauración</label>
                <input type="file" id="restore-json-file" accept=".json" class="min-h-[44px] text-xs text-slate-300 bg-black border border-slate-700 p-2 w-full md:w-auto flex-grow">
                <button onclick="ui.restoreStateFromJSON()" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-magenta text-white font-black px-6 py-2.5 text-xs uppercase tracking-widest hover:bg-white hover:text-mars-magenta transition-all border border-mars-magenta shadow-[0_0_10px_rgba(255,0,85,0.4)] whitespace-nowrap w-full md:w-auto">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''} Ejecutar Restauración</button>
            </div>
        </div>

        <details class="terminal-border bg-mars-card border-t-4 border-t-red-600 mt-6 shadow-[0_0_20px_rgba(255,0,0,0.15)]">
            <summary class="cursor-pointer p-4 sm:p-5 flex justify-between items-center flex-wrap gap-2 hover:bg-red-950/30 transition-colors select-none">
                <div>
                    <h3 class="font-orbitron text-red-500 text-xs sm:text-sm uppercase tracking-widest font-black flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>ZONA DE PELIGRO: RESET GENERAL DE FÁBRICA (2400 €v · 24 Entregables)</span></h3>
                    <p class="text-xs text-slate-300 uppercase mt-0.5">Inicialización limpia de toda la simulación para un nuevo arranque oficial del curso.</p>
                </div>
                <span class="bg-red-950/80 border border-red-500 text-red-400 px-3 py-1 text-xs font-black uppercase">ACCIÓN DESTRUCTIVA PROTEGIDA</span>
            </summary>
            <div class="p-6 pt-2 border-t border-red-900/50">
                <p class="text-xs text-slate-200 mb-4 leading-relaxed">
                    Restaura todas las startups al estado base de inicio: <strong>2400.00 €v de tesorería</strong>, libro mayor limpio, 24 entregables reseteados a pendiente, 0 multas, 0 transferencias, 0 mociones, catálogo por defecto y telemetría purgada. Fuerza recarga sincronizada en los navegadores conectados. <strong>Conserva intactas las empresas, sus nombres, códigos de acceso, PINs de roles y docentes.</strong>
                </p>
                <div class="bg-red-950/40 border border-red-600/40 p-4 mb-4 text-xs font-mono text-red-300 space-y-1">
                    <p class="flex items-start gap-1.5">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0 mt-0.5') : ''}<span>Requiere clave de autorización docente maestra y confirmación doble.</span></p>
                    <p class="flex items-start gap-1.5">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0 mt-0.5') : ''}<span>Incrementa la versión de sincronización en servidor (+50) para forzar replicación inmediata.</span></p>
                </div>
                <button type="button" onclick="ui.promptFactoryResetLaunch()" class="min-h-[44px] inline-flex items-center justify-center gap-2 bg-red-600 hover:bg-red-500 text-white font-black px-6 py-2.5 text-xs uppercase tracking-widest transition-all shadow-[0_0_15px_rgba(255,0,0,0.5)] border border-red-400">
                    ${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>[ INICIALIZAR RESET GENERAL DE FÁBRICA ]</span>
                </button>
            </div>
        </details>`;
    },

    async updateSuggestionStatus(suggId, newStatus) {
        if (!state.user || !String(state.user.role || '').startsWith('COORD')) {
            return this.notify("Solo Coordinación puede cambiar el estado de consultas del buzón.", "warning");
        }
        if (this.acquireActionLock && !this.acquireActionLock('sugg-status-' + suggId, 800)) return;
        const res = await state.executeSuggestionAction('UPDATE_SUGGESTION_STATUS', { id: suggId, status: newStatus });
        if (!res || !res.ok) {
            this.notify(`❌ ${res?.error || 'No se pudo actualizar el estado en el servidor.'}`, "error");
        }
        this.render();
    },

    async deleteSuggestion(suggId) {
        if (!state.user || !String(state.user.role || '').startsWith('COORD')) {
            return this.notify("Solo Coordinación puede eliminar consultas del buzón.", "warning");
        }
        if (this.acquireActionLock && !this.acquireActionLock('sugg-del-' + suggId, 1200)) return;
        const res = await state.executeSuggestionAction('DELETE_SUGGESTION', { id: suggId });
        if (res && res.ok) {
            this.notify("🗑️ Consulta eliminada permanentemente del buzón.", "success");
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo eliminar la consulta en el servidor.'}`, "error");
        }
        this.render();
    },

    async purgeResolvedSuggestions() {
        if (!state.user || !String(state.user.role || '').startsWith('COORD')) {
            return this.notify("Solo Coordinación puede purgar el buzón.", "warning");
        }
        if (this.acquireActionLock && !this.acquireActionLock('sugg-purge', 1500)) return;
        const res = await state.executeSuggestionAction('PURGE_SUGGESTIONS', {});
        if (res && res.ok) {
            const count = Number(res.data?.purgedCount || 0);
            if (count === 0) {
                this.notify("No hay mensajes resueltos o con más de 7 días para purgar.", "info");
            } else {
                this.notify(`🗑️ Se han purgado permanentemente ${count} mensajes del buzón.`, "success");
            }
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo purgar el buzón en el servidor.'}`, "error");
        }
        this.render();
    },

    downloadFile(content, type, filename) {
        const blob = new Blob([content], { type: type === 'csv' ? 'text/csv;charset=utf-8;' : 'application/json;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    },

    async downloadStateJSON() {
        const dateTag = new Date().toISOString().split('T')[0];
        const isCoord = Boolean(state.user && (state.user.isCoordinator || (typeof state.user.role === 'string' && state.user.role.startsWith('COORD'))));
        if (isCoord && typeof fetch === 'function' && typeof state.getAuthToken === 'function') {
            try {
                const token = state.getAuthToken(state.user, state.data);
                const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/state?action=get_backup&type=live', {
                    method: 'GET',
                    headers: { 'X-Marsket-Auth': token },
                    cache: 'no-store'
                });
                if (res && res.ok) {
                    const livePayload = await res.json();
                    if (livePayload && typeof livePayload === 'object' && livePayload.companies) {
                        this.downloadFile(JSON.stringify(livePayload, null, 2), 'json', `marsket_backup_${dateTag}.json`);
                        return;
                    }
                }
            } catch (_) {
                // Respaldo local si no hay conexión
            }
        }
        const jsonStr = JSON.stringify(state.data, null, 2);
        this.downloadFile(jsonStr, 'json', `marsket_backup_${dateTag}.json`);
    },

    async forceCloudBackup(type) {
        if (!state.user || !state.user.role || !state.user.role.startsWith('COORD')) {
            return this.notify("Acceso restringido a Coordinación Docente.", "error");
        }
        this.confirmAction(
            `Backup Cloud (${type === 'weekly' ? 'Semanal Inmutable' : 'Diario Sobreescribible'})`,
            `¿Deseas generar un backup ${type === 'weekly' ? 'Semanal Inmutable' : 'Diario Sobreescribible'} en el servidor CDMON?`,
            async () => {
                try {
                    const token = state.getAuthToken(state.user, state.data);
                    const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/state', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-Marsket-Auth': token
                        },
                        body: JSON.stringify({ action: 'force_backup', type: type })
                    });
                    if (res.ok) this.notify(`Backup ${type} generado con éxito en el servidor CDMON.`, "success");
                    else {
                        const errJson = await res.json().catch(() => ({}));
                        this.notify(`Error al generar el backup en el servidor: ${errJson.error || res.statusText}`, "error");
                    }
                } catch(e) {
                    this.notify("Error de conexión al generar el backup.", "error");
                }
            },
            "Generar Backup"
        );
    },

    restoreStateFromJSON() {
        if (!state.user || !state.user.role || !state.user.role.startsWith('COORD')) {
            return this.notify("Acceso restringido a Coordinación Docente.", "error");
        }
        const fileInput = document.getElementById('restore-json-file');
        if (!fileInput || !fileInput.files.length) return this.notify("Selecciona un archivo JSON válido primero.", "warning");

        this.confirmAction(
            "Restauración de Emergencia",
            "⚠ CUIDADO: Vas a SOBREESCRIBIR toda la base de datos de MARS-KET en CDMON con los datos de este archivo. Esta acción no se puede deshacer. ¿Proceder?",
            () => {
                const reader = new FileReader();
                reader.onload = async (e) => {
                    try {
                        const parsedData = JSON.parse(e.target.result);
                        if (!parsedData.companies || !parsedData.config) throw new Error("El archivo JSON no tiene la estructura válida de MARS-KET.");
                        
                        const liveVer = Number(state.data?.version) || 1;
                        const liveEpoch = Number(state.data?.resetEpoch) || 0;
                        const candidateData = state.migrate(parsedData);
                        candidateData.version = Math.max(liveVer, Number(parsedData.version) || 1) + 1;
                        candidateData.resetEpoch = Math.max(liveEpoch, Number(parsedData.resetEpoch) || 0) + 1;
                        
                        const token = state.getAuthToken(state.user, state.data);
                        const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/state', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'X-Marsket-Auth': token
                            },
                            body: JSON.stringify({ ...candidateData, action: 'restore_backup' })
                        });
                        if (!res.ok) {
                            const errJson = await res.json().catch(() => ({}));
                            throw new Error(errJson.message || errJson.error || `HTTP ${res.status}`);
                        }
                        delete candidateData._peerEvaluationsBackup;
                        delete candidateData._stockMarketBackup;
                        state.data = candidateData;
                        try { localStorage.setItem('marsket_reset_epoch', String(candidateData.resetEpoch || 0)); } catch(e) {}
                        state.saveLocalOnly();
                        
                        this.notify("Restauración completada. El servidor CDMON y el almacenamiento local han vuelto al estado del backup.", "success");
                        location.reload(true);
                    } catch(err) {
                        console.error("Error al leer o restaurar el archivo JSON:", err);
                        const friendly = (typeof state !== 'undefined' && typeof state.formatNetworkError === 'function')
                            ? state.formatNetworkError(err, 'No se pudo leer o restaurar el archivo JSON. Comprueba que sea un backup válido.')
                            : 'No se pudo leer o restaurar el archivo JSON. Comprueba que sea un backup válido.';
                        this.notify(friendly, "error");
                    }
                };
                reader.readAsText(fileInput.files[0]);
            },
            "Ejecutar Rollback"
        );
    },

    promptFactoryResetLaunch() {
        if (!state.user || !state.user.role.startsWith('COORD')) {
            this.notify("Acceso restringido: Solo Coordinación Docente puede ejecutar el reset de fábrica.", "error");
            return;
        }
        const html = `
            <div class="space-y-4">
                <div class="bg-red-950/60 border border-red-500 p-4 text-center">
                    <p class="text-red-400 font-orbitron font-black text-sm uppercase tracking-wider mb-1">ATENCIÓN: REINICIO A CONDICIONES DE FÁBRICA</p>
                    <p class="text-xs text-slate-300 uppercase">Esta acción reiniciará balances a 2400 €v y borrará transacciones, pedidos y entregables de todas las empresas. Se mantendrán los nombres, códigos y PINs.</p>
                </div>
                <div>
                    <label for="factory-reset-key" class="text-xs text-mars-yellow uppercase font-bold block mb-1.5">Introduce la Clave Maestra de Autorización:</label>
                    <input type="password" id="factory-reset-key" autocomplete="off" placeholder="••••••••" class="min-h-[44px] w-full bg-slate-900 border border-red-500 p-3 text-center font-orbitron font-black text-sm text-white tracking-widest outline-none focus:border-mars-yellow" onkeydown="if(event.key==='Enter') ui.verifyAndConfirmFactoryReset()">
                </div>
            </div>
        `;
        const actions = `
            <button onclick="ui.verifyAndConfirmFactoryReset()" class="min-h-[44px] bg-red-600 text-white font-black px-5 py-2 text-xs uppercase tracking-widest hover:bg-white hover:text-black transition-all border border-red-500">[ PROCEDER AL RESET ]</button>
        `;
        this.showModal("CONFIRMACIÓN DE RESET PRE-LANZAMIENTO", html, actions);
        setTimeout(() => document.getElementById('factory-reset-key')?.focus(), 50);
    },

    verifyAndConfirmFactoryReset() {
        const input = document.getElementById('factory-reset-key');
        const key = input ? input.value.trim() : '';
        if (!key) {
            this.notify("Clave de autorización requerida.", "error");
            return;
        }
        this.closeModal();
        this.confirmAction(
            "ÚLTIMA CONFIRMACIÓN CRÍTICA",
            "¿Estás absolutamente seguro de ejecutar el RESET GENERAL DE FÁBRICA? Esta acción reescribirá la base de datos SQLite en CDMON.",
            () => this.factoryResetLaunch(key),
            "EJECUTAR RESET DE FÁBRICA"
        );
    },

    async factoryResetLaunch(providedKey = '') {
        if (!state.user || !state.user.role || !state.user.role.startsWith('COORD')) {
            this.notify("Acceso restringido.", "error");
            return;
        }
        this.notify("Enviando orden de reset de fábrica al servidor CDMON...", "info");
        try {
            const token = state.getAuthToken(state.user, state.data);
            const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/admin/reset', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Marsket-Auth': token
                },
                body: JSON.stringify({
                    token: token,
                    code: providedKey,
                    role: state.user.role
                })
            });

            if (!res.ok) {
                const errJson = await res.json().catch(() => ({}));
                this.notify(`Clave de autorización maestra INCORRECTA o denegada: ${errJson.error || res.statusText}`, "error");
                return;
            }

            try {
                localStorage.removeItem(state.storageKey);
                localStorage.removeItem('marsket_emergency_snapshot');
            } catch(e) {}

            if (typeof BroadcastChannel !== 'undefined') {
                try {
                    const bc = new BroadcastChannel('marsket_channel');
                    bc.postMessage({ type: 'MARSKET_GLOBAL_RESET', timestamp: Date.now() });
                } catch(e) {}
            }

            await state.fetchFromCloud();
            this.notify("🚀 RESET GENERAL PRE-LANZAMIENTO EJECUTADO CON ÉXITO.", "success");
            this.render();
        } catch (err) {
            console.error("Error durante el factory reset:", err);
            const friendly = (typeof state !== 'undefined' && typeof state.formatNetworkError === 'function')
                ? state.formatNetworkError(err, 'No se pudo ejecutar el reset en el servidor. Comprueba tu conexión e inténtalo de nuevo.')
                : 'No se pudo ejecutar el reset en el servidor. Comprueba tu conexión e inténtalo de nuevo.';
            this.notify(friendly, "error");
        }
    },

    renderAdminLaunchLicensePanel() {
        const activeFilter = this.currentClassFilter || 'ALL';
        const companies = state.data.companies || {};
        const pendingCos = Object.keys(companies).filter(cid => {
            const co = companies[cid];
            if (!co || !co.launchLicense || co.launchLicense.status !== 'PENDIENTE_DOCENTE') return false;
            return this.matchesClassFilter(co, activeFilter);
        });
        const resolvedCos = Object.keys(companies).filter(cid => {
            const co = companies[cid];
            if (!co || !co.launchLicense || !co.launchLicense.status) return false;
            if (co.launchLicense.status === 'PENDIENTE_DOCENTE' || co.launchLicense.status === 'NO_SOLICITADA') return false;
            return this.matchesClassFilter(co, activeFilter);
        });

        if (pendingCos.length === 0 && resolvedCos.length === 0) return '';

        const aesaHistoryHtml = resolvedCos.length > 0 ? `
            <details class="${pendingCos.length > 0 ? 'mt-4' : ''} border border-slate-800 bg-slate-950/70 rounded">
                <summary class="min-h-[44px] px-3 py-2.5 cursor-pointer flex items-center justify-between gap-2 text-xs font-mono text-slate-300 hover:text-mars-yellow select-none">
                    <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('folder', 'w-4 h-4 shrink-0') : ''}<span>Histórico de Licencias AESA Resueltas (${resolvedCos.length})</span></span>
                    <span class="text-mars-yellow shrink-0">▼ Ver histórico</span>
                </summary>
                <div class="overflow-x-auto max-h-72 overflow-y-auto border-t border-slate-800">
                    <table class="w-full text-left text-xs whitespace-nowrap min-w-max border-separate border-spacing-0">
                        <thead class="sticky top-0 z-20 bg-slate-950 text-[10px] font-mono uppercase text-slate-400">
                            <tr><th class="p-2.5 sticky top-0 left-0 bg-slate-950 z-30 border-b border-slate-800">Empresa</th><th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-slate-800">Estado</th><th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-slate-800">Fecha</th><th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-slate-800">Solicitud DOC_14</th><th class="p-2.5 text-right sticky top-0 bg-slate-950 z-20 border-b border-slate-800">Certificado</th></tr>
                        </thead>
                        <tbody>
                            ${resolvedCos.map(cid => {
                                const co = companies[cid];
                                const lic = co.launchLicense || {};
                                const isApp = lic.status === 'APROBADA' || lic.status === 'APROBADA_DOCENTE';
                                const stCls = isApp ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/50' : 'bg-red-950/70 text-red-300 border-mars-magenta/50';
                                const stLbl = isApp ? `${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Aprobada</span>` : `${typeof marsIcon === 'function' ? marsIcon('x-circle', 'w-4 h-4 shrink-0') : ''}<span>Denegada</span>`;
                                const safeDoc14 = lic.driveUrl ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(lic.driveUrl) : encodeURI(String(lic.driveUrl)).replace(/"/g, '&quot;')) : '';
                                return `<tr class="border-b border-slate-800/70">
                                    <td class="p-2.5 font-bold text-white sticky left-0 bg-slate-950 z-10">${this.escapeHTML(co.name)} <span class="text-[10px] text-slate-400">[${this.escapeHTML(co.classGroup || 'A')}]</span></td>
                                    <td class="p-2.5 font-mono text-[10px]"><span class="px-2 py-0.5 border rounded inline-flex items-center gap-1 ${stCls}">${stLbl}</span></td>
                                    <td class="p-2.5 font-mono text-slate-400">${this.escapeHTML(lic.appliedDate || '--')}</td>
                                    <td class="p-2.5">${safeDoc14 ? `<div class="flex items-center gap-1.5"><a href="${safeDoc14}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] bg-cyan-950/40 text-cyan-300 border border-cyan-500/40 rounded font-mono">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} DOC_14 ↗</a>${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(lic.driveUrl) : ''}</div>` : '<span class="text-slate-500 italic">--</span>'}</td>
                                    <td class="p-2.5 text-right">${isApp ? `<button type="button" onclick="ui.exportAesaLicensePDF('${this.escapeJsArg(cid)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-2.5 py-1 bg-emerald-950 hover:bg-emerald-500 text-emerald-300 hover:text-black border border-emerald-500/50 rounded text-[11px] font-mono font-bold">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} AESA PDF</button>` : '<span class="text-slate-500">--</span>'}</td>
                                </tr>`;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            </details>` : '';

        return `
        <div class="terminal-border bg-mars-card p-5 border-t-4 border-t-mars-yellow mb-6 shadow-[0_0_15px_rgba(255,204,0,0.15)]">
            <div class="flex justify-between items-center mb-3 flex-wrap gap-2 border-b border-mars-border pb-2">
                <div>
                    <h3 class="font-orbitron text-mars-yellow text-sm sm:text-base uppercase tracking-tight font-black flex items-center gap-2">
                        <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-4 h-4 shrink-0') : ''}<span>Licencias de Lanzamiento AESA (Fase II)</span></span>
                    </h3>
                    <p class="text-xs text-slate-300 mt-0.5">Startups con solicitud formal DOC_14 tramitada y tasa de 50 €v abonada.</p>
                </div>
                <span class="bg-mars-yellow text-black px-2.5 py-1 text-xs font-black uppercase font-mono">${pendingCos.length} PENDIENTES</span>
            </div>
            ${pendingCos.length > 0 ? `<div class="space-y-3">
                ${pendingCos.map(cid => {
                    const co = companies[cid];
                    const lic = co.launchLicense;
                    const paidTotal = Number(lic.feePaid || 50);
                    const resubCount = Number(lic.resubmissionCount || 0);
                    return `
                    <div class="bg-slate-900 border border-amber-500/50 p-4 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                        <div class="min-w-0 flex-grow">
                            <div class="flex items-center gap-2 mb-1 flex-wrap">
                                <span class="text-sm font-black text-white uppercase">${this.escapeHTML(co.name)}</span>
                                <span class="text-xs text-slate-400 font-mono">[CLASE ${this.escapeHTML(co.classGroup || 'A')}]</span>
                                <span class="text-xs text-emerald-400 font-mono font-bold bg-emerald-950/40 border border-emerald-500/40 px-2 py-0.5">${paidTotal} €v Abonados${resubCount > 0 ? ` • Subsanación #${resubCount}` : ''}</span>
                            </div>
                            <p class="text-xs text-slate-300 font-mono">Firmado por: <strong>${this.escapeHTML(lic.signedBy || 'CEO')}</strong> • Fecha: ${this.escapeHTML(lic.appliedDate || '--')}</p>
                            <div class="mt-2.5 flex flex-wrap items-center gap-2">
                                ${(() => {
                                    const safeLicHref = (lic.driveUrl && this.sanitizeDriveUrl) ? this.sanitizeDriveUrl(lic.driveUrl) : '';
                                    return safeLicHref ? `
                                        <a href="${safeLicHref}" target="_blank" rel="noopener noreferrer" onclick="if (ui.markDocOpened) ui.markDocOpened('${this.escapeJsArg(lic.driveUrl)}');" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/60 text-cyan-300 border border-cyan-500/50 rounded font-mono hover:bg-cyan-900/70 transition-colors">
                                            ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Abrir Solicitud Oficial DOC_14 en Google Docs ↗</span>
                                        </a>
                                        ${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(lic.driveUrl) : ''}
                                    ` : '';
                                })()}
                            </div>
                        </div>
                        <div class="flex flex-col sm:flex-row gap-2 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800">
                            <button type="button" onclick="ui.approveLaunchLicense('${this.escapeJsArg(cid)}')" class="min-h-[44px] bg-mars-green text-black font-black uppercase text-xs px-4 py-2 hover:bg-white transition-all shadow-[0_0_10px_rgba(0,255,102,0.3)]">✓ Validar licencia y desbloquear vuelos</button>
                            <button type="button" onclick="ui.modalRejectLaunchLicense('${this.escapeJsArg(cid)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-magenta/20 border border-mars-magenta text-red-300 font-black uppercase text-xs px-4 py-2 hover:bg-white hover:text-black transition-all">${typeof marsIcon === 'function' ? marsIcon('x-circle', 'w-4 h-4 shrink-0') : ''}<span>Denegar</span></button>
                        </div>
                    </div>`;
                }).join('')}
            </div>` : '<p class="text-xs text-slate-400 italic">No hay licencias AESA pendientes de validación en este filtro.</p>'}
            ${aesaHistoryHtml}
        </div>`;
    },

    async approveLaunchLicense(coId, skipReadCheck = false) {
        if (!state.user || !state.user.admin) return;
        const co = state.data.companies?.[coId];
        if (!co || !co.launchLicense) return;
        if (!skipReadCheck && typeof ui.confirmDocOpenedBeforeAction === 'function') {
            return ui.confirmDocOpenedBeforeAction(co.launchLicense.driveUrl, () => this.approveLaunchLicense(coId, true), 'Sí, Validar Licencia AESA');
        }
        if (this.acquireActionLock && !this.acquireActionLock('aesa-approve-' + coId, 1500)) return;

        const res = await state.executeAction('RESOLVE_LAUNCH_LICENSE', {
            coId,
            decision: 'APPROVE'
        });
        if (res && res.ok) {
            this.notify(`✅ Licencia AESA aprobada para "${co.name}". Certificado PDF disponible.`, "success");
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo aprobar la Licencia AESA en el servidor.'}`, "error");
        }
    },

    buildAesaLicenseHtml(coId) {
        const co = state.data?.companies?.[coId];
        if (!co || !co.launchLicense || !['APROBADA', 'APROBADA_DOCENTE'].includes(String(co.launchLicense.status || '').toUpperCase())) return '';
        const lic = co.launchLicense;
        const clsClean = String(co.classGroup || 'A').replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'A';
        const idSuffix = String(coId || '001').replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase().padStart(3, '0');
        const licNumber = lic.licenseNumber || `AESA-2026-${clsClean}-${idSuffix}`;
        const approvedDateStr = lic.approvedAt
            ? new Date(Number(lic.approvedAt)).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })
            : new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const signer = lic.validatedBy || 'Coordinación General AEE';
        const origin = (typeof window !== 'undefined' && window.location && window.location.origin) ? window.location.origin : '';
        const marsketLogoSrc = origin ? `${origin}/logo.jpg` : 'logo.jpg';
        const rawCoLogo = String(co.logo || '').trim();
        const isCoLogoOk = rawCoLogo && (/^https?:\/\//i.test(rawCoLogo) || rawCoLogo.startsWith('data:image/') || rawCoLogo.startsWith('/api/media/'));
        const coLogoSrc = isCoLogoOk
            ? (rawCoLogo.startsWith('/') && origin ? `${origin}${rawCoLogo}` : rawCoLogo)
            : '';
        const feePaid = Number(lic.feePaid || 50).toFixed(2).replace('.', ',');
        const coCode = (typeof state.getCompanyCode === 'function' ? state.getCompanyCode(co) : '') || String(coId).toUpperCase();

        return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Licencia de Vuelo AESA — ${this.escapeHTML(co.name || coId)}</title>
<style>
  @page { size: A4 portrait; margin: 10mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  tr, .startup-box, .sign-grid { break-inside: avoid; page-break-inside: avoid; }
  body { margin: 0; padding: 16px; background: #f1f5f9; color: #0f172a; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  .no-print { max-width: 190mm; margin: 0 auto 12px auto; display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 8px 12px; background: #0f172a; color: #fff; border-radius: 6px; font-size: 12px; }
  .no-print button { background: #10b981; color: #000; border: none; padding: 8px 14px; font-weight: 800; text-transform: uppercase; cursor: pointer; border-radius: 4px; font-size: 12px; }
  .a4-sheet { width: 190mm; min-height: 274mm; margin: 0 auto; background: #ffffff; border: 1px solid #cbd5e1; padding: 14px; display: flex; flex-direction: column; }
  .frame-outer { border: 2.5px solid #0f172a; padding: 10px; flex: 1; display: flex; flex-direction: column; }
  .frame-inner { border: 1px solid #cbd5e1; padding: 16px 20px; flex: 1; display: flex; flex-direction: column; justify-content: space-between; }
  .hdr { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; border-bottom: 2px solid #0f172a; padding-bottom: 12px; }
  .hdr-left { display: flex; align-items: center; gap: 12px; }
  .mars-logo { width: 58px; height: 58px; object-fit: cover; border: 2px solid #0f172a; border-radius: 4px; background: #000; }
  .exp-box { border: 1px solid #1e293b; background: #f8fafc; padding: 6px 10px; text-align: right; font-family: monospace; font-size: 11px; }
  .title-band { text-align: center; background: #0f172a; color: #fff; padding: 10px 14px; margin: 16px 0; }
  .startup-box { border: 1px solid #cbd5e1; background: #f8fafc; padding: 12px 14px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .startup-left { display: flex; align-items: center; gap: 12px; }
  .co-logo { width: 56px; height: 56px; object-fit: contain; border: 1px solid #94a3b8; background: #fff; border-radius: 4px; padding: 2px; }
  .co-logo-empty { width: 56px; height: 56px; border: 1px solid #94a3b8; background: #fff; border-radius: 4px; display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 16px; color: #334155; }
  .co-meta { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; font-family: monospace; font-size: 11px; border-left: 1px solid #cbd5e1; padding-left: 14px; }
  table { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-bottom: 14px; }
  th, td { border: 1px solid #cbd5e1; padding: 7px 10px; text-align: left; }
  th { background: #f1f5f9; font-family: monospace; text-transform: uppercase; font-size: 10.5px; color: #1e293b; }
  .sign-grid { display: grid; grid-template-columns: 1fr 155px 1fr; gap: 12px; align-items: center; border-top: 1px solid #cbd5e1; padding-top: 12px; margin-top: 10px; }
  .sign-line { height: 46px; border-bottom: 1px solid #64748b; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 4px; font-family: monospace; font-size: 11px; font-weight: 700; }
  .stamp-wrap { display: flex; justify-content: center; transform: rotate(-12deg); }
  .footer-meta { border-top: 1px solid #e2e8f0; padding-top: 8px; margin-top: 12px; display: flex; justify-content: space-between; font-family: monospace; font-size: 10px; color: #64748b; }
  @media print {
    body { background: #fff; padding: 0; }
    .no-print { display: none !important; }
    .a4-sheet { border: none; width: 100%; min-height: 274mm; padding: 0; }
  }
</style>
</head>
<body>
  <div class="no-print">
    <span>🚀 Certificado Oficial Licencia AESA · <strong>${this.escapeHTML(co.name || coId)}</strong> (${this.escapeHTML(licNumber)})</span>
    <button type="button" onclick="window.print()">🖨️ Imprimir / Guardar PDF</button>
  </div>
  <div class="a4-sheet">
    <div class="frame-outer">
      <div class="frame-inner">
        <div>
          <div class="hdr">
            <div class="hdr-left">
              <img src="${this.escapeAttr(marsketLogoSrc)}" alt="MARS-KET 2.0" onerror="this.onerror=null;this.style.display='none';" class="mars-logo">
              <div>
                <div style="font-family:monospace;font-size:10px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#475569;">Agencia Espacial Escolar (AEE)</div>
                <div style="font-size:17px;font-weight:900;text-transform:uppercase;color:#020617;">MARS-KET 2.0 · Autoridad de Vuelo</div>
                <div style="font-size:11px;color:#475569;">Departamento de Seguridad Aeroespacial · Miravalles–El Redín</div>
              </div>
            </div>
            <div class="exp-box">
              <div style="color:#64748b;text-transform:uppercase;font-size:9px;">Nº Expediente Oficial</div>
              <div style="font-size:13px;font-weight:900;color:#020617;">${this.escapeHTML(licNumber)}</div>
              <div style="color:#475569;margin-top:2px;">DOC_14 · ${this.escapeHTML(approvedDateStr)}</div>
            </div>
          </div>

          <div class="title-band">
            <div style="font-family:monospace;font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#7dd3fc;">Certificado Oficial de Aeronavegabilidad Escolar</div>
            <div style="font-size:20px;font-weight:900;text-transform:uppercase;margin-top:3px;">Licencia de Lanzamiento y Vuelo AESA</div>
          </div>

          <div class="startup-box">
            <div class="startup-left">
              ${coLogoSrc
                ? `<img src="${this.escapeAttr(coLogoSrc)}" alt="${this.escapeAttr(co.name || '')}" onerror="this.onerror=null;this.style.display='none';" class="co-logo">`
                : `<div class="co-logo-empty">${this.escapeHTML((co.name || 'ST').slice(0, 2).toUpperCase())}</div>`}
              <div>
                <div style="font-family:monospace;font-size:10px;text-transform:uppercase;color:#64748b;">Operador Aeroespacial Autorizado</div>
                <div style="font-size:18px;font-weight:900;text-transform:uppercase;color:#020617;">${this.escapeHTML(co.name || coId)}</div>
                ${co.slogan ? `<div style="font-size:11px;font-style:italic;color:#475569;margin-top:2px;">«${this.escapeHTML(co.slogan)}»</div>` : ''}
              </div>
            </div>
            <div class="co-meta">
              <div><span style="color:#64748b;display:block;">Clase:</span><strong>4º ESO — ${this.escapeHTML(co.classGroup || 'A')}</strong></div>
              <div><span style="color:#64748b;display:block;">Código:</span><strong>${this.escapeHTML(coCode)}</strong></div>
              <div><span style="color:#64748b;display:block;">Tasa AESA:</span><strong style="color:#047857;">${this.escapeHTML(feePaid)} €v (Pagada)</strong></div>
              <div><span style="color:#64748b;display:block;">Estado:</span><strong style="color:#047857;">VIGENTE</strong></div>
            </div>
          </div>

          <p style="font-size:12.5px;line-height:1.55;color:#1e293b;margin:0 0 14px 0;">
            La <strong>Coordinación General de la Agencia Espacial Escolar (AEE)</strong>, tras inspeccionar el <em>Informe Técnico Preliminar</em> y la documentación de seguridad presentada en el expediente <strong>DOC_14</strong>, <strong>AUTORIZA</strong> a la startup titular a realizar ensayos controlados y lanzamientos oficiales en el <strong>Banco de Pruebas de Vuelo MARS-KET 2.0</strong> conforme a las siguientes especificaciones:
          </p>

          <table>
            <thead>
              <tr>
                <th style="width:34%;">Parámetro de Seguridad</th>
                <th>Verificación y Condiciones de Operación</th>
              </tr>
            </thead>
            <tbody>
              <tr><td><strong>1. Informe Preliminar (FyQ)</strong></td><td>Entregado y verificado por el departamento de Física y Química.</td></tr>
              <tr><td><strong>2. Sistema de Propulsión</strong></td><td>Reacción ácido-base controlada (NaHCO₃ + CH₃COOH) en fuselaje validado.</td></tr>
              <tr><td><strong>3. Protocolo en Rampa</strong></td><td>Obligatoria supervisión docente, gafas de protección y perímetro despejado.</td></tr>
              <tr><td><strong>4. Registro de Eficiencia</strong></td><td>Todo vuelo deberá quedar registrado en el Banco de Pruebas con cálculo de <strong>E = Altura / Coste</strong>.</td></tr>
              <tr><td><strong>5. Vigencia de la Licencia</strong></td><td>Curso 2026/2027 (Fases II, III, IV y Concurso Final del 19/05/2027).</td></tr>
            </tbody>
          </table>
        </div>

        <div>
          <div class="sign-grid">
            <div style="text-align:center;">
              <div class="sign-line">${this.escapeHTML(signer)}</div>
              <div style="font-size:11px;font-weight:800;text-transform:uppercase;margin-top:5px;">Coordinación General AEE</div>
              <div style="font-size:10px;color:#64748b;">Autoridad Certificadora</div>
            </div>
            <div class="stamp-wrap">
              <svg viewBox="0 0 180 180" width="132" height="132" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <path id="topArc" d="M 28,90 A 62,62 0 1,1 152,90" />
                  <path id="botArc" d="M 152,90 A 62,62 0 1,1 28,90" />
                </defs>
                <circle cx="90" cy="90" r="82" fill="none" stroke="#047857" stroke-width="4.5" />
                <circle cx="90" cy="90" r="74" fill="none" stroke="#047857" stroke-width="1.5" stroke-dasharray="3 2" />
                <circle cx="90" cy="90" r="52" fill="none" stroke="#047857" stroke-width="2" />
                <text fill="#047857" font-size="11.5" font-weight="800" letter-spacing="1.5" font-family="monospace">
                  <textPath href="#topArc" startOffset="50%" text-anchor="middle">AGENCIA ESPACIAL ESCOLAR</textPath>
                </text>
                <text fill="#047857" font-size="11.5" font-weight="800" letter-spacing="1.8" font-family="monospace">
                  <textPath href="#botArc" startOffset="50%" text-anchor="middle">★ MARS-KET 2.0 ★</textPath>
                </text>
                <rect x="10" y="69" width="160" height="42" rx="4" fill="#ffffff" stroke="#047857" stroke-width="3.5" />
                <text x="90" y="88" text-anchor="middle" fill="#047857" font-size="17.5" font-weight="900" letter-spacing="1.1" font-family="sans-serif">AEE APPROVED</text>
                <text x="90" y="103" text-anchor="middle" fill="#065f46" font-size="11.5" font-weight="700" letter-spacing="1.4" font-family="monospace">FLIGHT CLEARED</text>
              </svg>
            </div>
            <div style="text-align:center;">
              <div class="sign-line">${this.escapeHTML(lic.signedBy || 'Dirección General (CEO)')}</div>
              <div style="font-size:11px;font-weight:800;text-transform:uppercase;margin-top:5px;">Titular de la Licencia</div>
              <div style="font-size:10px;color:#64748b;">${this.escapeHTML(co.name || coId)}</div>
            </div>
          </div>
          <div class="footer-meta">
            <span>MARS-KET OS · Certificado Digital Verificado</span>
            <span>Expediente ${this.escapeHTML(licNumber)} · Válido para rampa de lanzamiento</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
    },

    exportAesaLicensePDF(coId = null) {
        const targetCid = coId || state.user?.coId;
        if (!targetCid) return;
        const co = state.data?.companies?.[targetCid];
        if (!co || !co.launchLicense || (co.launchLicense.status !== 'APROBADA' && co.launchLicense.status !== 'APROBADA_DOCENTE')) {
            return this.notify("La licencia AESA aún no está aprobada para esta startup.", "warning");
        }
        if (!state.user?.admin && String(state.user?.coId || '') !== String(targetCid)) {
            return this.notify("No tienes permiso para descargar la licencia de otra startup.", "error");
        }
        const docHtml = this.buildAesaLicenseHtml(targetCid);
        if (!docHtml) return;
        const win = typeof window !== 'undefined' ? window.open('', '_blank') : null;
        if (!win) {
            return this.notify("⚠️ Tu navegador bloqueó la ventana emergente. Permite popups para abrir el certificado AESA PDF.", "warning");
        }
        win.document.open();
        win.document.write(docHtml);
        win.document.close();
        try { win.opener = null; } catch (_e) {}
    },

    modalRejectLaunchLicense(coId) {
        if (!state.user || !state.user.admin) return;
        const resubFee = (typeof LAUNCH_LICENSE_RESUBMISSION_FEE !== 'undefined') ? LAUNCH_LICENSE_RESUBMISSION_FEE : 10;
        const reasons = [
            "Protocolos de seguridad física en zona de lanzamiento incompletos",
            "Cálculos estequiométricos de propelente o proporciones de masa no coherentes",
            "El enlace de Google Drive no tiene acceso para «Fomento centros de enseñanza (Lector)»",
            "Fuselaje o materiales no conformes a las directrices de la misión AEE",
            "Requiere subsanación técnica y nueva justificación por el CEO"
        ];
        const reasonOptions = reasons.map(r => `<option value="${this.escapeHTML(r)}">${this.escapeHTML(r)}</option>`).join('');

        const html = `
            <div class="space-y-4 font-sans text-xs">
                <div class="p-3 bg-red-950/40 border border-red-500/50 text-slate-200">
                    <p class="text-red-400 font-bold uppercase mb-1">❌ Denegar Licencia de Lanzamiento AESA (Zero-Text):</p>
                    <p class="font-sans text-[11px]">Selecciona el motivo tipificado para denegar la solicitud. La empresa mantendrá el banco de pruebas bloqueado hasta su subsanación (tasa de reenvío: <strong>${resubFee} €v</strong>).</p>
                </div>
                <div>
                    <label for="reject-launch-license-reason" class="text-mars-yellow uppercase font-bold block mb-1">Motivo Tipificado de Denegación</label>
                    <select id="reject-launch-license-reason" class="w-full min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white uppercase outline-none focus:border-red-400">
                        ${reasonOptions}
                    </select>
                </div>
                <div>
                    <label for="reject-launch-license-report-url" class="text-mars-cyan uppercase font-bold block mb-1">Informe de No Admisión en Google Drive / Docs (Opcional)</label>
                    <input type="url" id="reject-launch-license-report-url" placeholder="https://docs.google.com/document/d/... o https://drive.google.com/..." class="w-full min-h-[44px] bg-slate-900 border border-mars-cyan/60 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan font-mono">
                    <p class="text-[10px] text-slate-400 mt-1 font-sans">Opcional: adjunta un documento de Google Docs/Drive detallando las deficiencias detectadas (recuerda habilitar permisos de lectura).</p>
                </div>
            </div>
        `;
        const actions = `<button type="button" onclick="ui.rejectLaunchLicense('${this.escapeJsArg(coId)}')" class="min-h-[44px] bg-red-600 text-white px-5 py-2.5 text-xs font-black uppercase hover:bg-white hover:text-red-600 transition-all">❌ Confirmar Denegación</button>`;
        this.showModal("Denegar Licencia de Lanzamiento AESA", html, actions);
    },

    async rejectLaunchLicense(coId) {
        if (!state.user || !state.user.admin) return;
        const elReason = document.getElementById('reject-launch-license-reason');
        const elReportUrl = document.getElementById('reject-launch-license-report-url');
        if (!elReason) return;
        const reason = this.cleanInput(elReason.value).trim();
        const reportUrl = elReportUrl ? this.cleanInput(elReportUrl.value).trim() : '';

        if (reportUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && !GOOGLE_DRIVE_REGEX.test(reportUrl)) {
            return this.notify("El enlace del informe debe ser una URL válida de Google Drive / Docs (o dejarse vacío).", "error");
        }

        const co = state.data.companies?.[coId];
        if (!co || !co.launchLicense) return;
        if (this.acquireActionLock && !this.acquireActionLock('aesa-deny-' + coId, 1500)) return;

        const res = await state.executeAction('RESOLVE_LAUNCH_LICENSE', {
            coId,
            decision: 'DENY',
            reason,
            reportUrl
        });
        if (res && res.ok) {
            this.closeModal();
            this.notify(`Licencia AESA denegada para "${co.name}".`, "info");
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo denegar la Licencia AESA en el servidor.'}`, "error");
        }
    },

    _ensureTeacherMenuListeners() {
        if (this._teacherMenuListenersBound || typeof document === 'undefined') return;
        this._teacherMenuListenersBound = true;
        document.addEventListener('click', (e) => {
            const target = e.target;
            const toolsDet = document.getElementById('rubric-grader-tools-details');
            if (toolsDet && toolsDet.hasAttribute('open')) {
                const insideTools = target && typeof target.closest === 'function' && target.closest('#rubric-grader-tools-details');
                if (!insideTools) toolsDet.removeAttribute('open');
            }
            if (!this.teacherMoreMenuOpen && !this.teacherEvalMoreMenuOpen && !this.coordActaToolsMenuOpen) return;
            const insideMain = target && typeof target.closest === 'function' && target.closest('[data-teacher-more-menu="1"]');
            const insideEval = target && typeof target.closest === 'function' && target.closest('[data-teacher-eval-more-menu="1"]');
            const insideActa = target && typeof target.closest === 'function' && target.closest('[data-coord-acta-tools-menu="1"]');
            if (!insideMain && !insideEval && !insideActa) {
                this.teacherMoreMenuOpen = false;
                this.teacherEvalMoreMenuOpen = false;
                this.coordActaToolsMenuOpen = false;
                if (state.user?.admin) this.render();
            }
        });
        document.addEventListener('keydown', (e) => {
            if (e.defaultPrevented) return;
            if (e.key === 'Escape') {
                if (this.teacherMoreMenuOpen || this.teacherEvalMoreMenuOpen || this.coordActaToolsMenuOpen) {
                    this.teacherMoreMenuOpen = false;
                    this.teacherEvalMoreMenuOpen = false;
                    this.coordActaToolsMenuOpen = false;
                    if (state.user?.admin) this.render();
                } else if (this.coordMobileDrawerOpen && typeof this.closeCoordMobileDrawer === 'function') {
                    const mOv = document.getElementById('modal-overlay');
                    if (!mOv || mOv.classList.contains('hidden')) {
                        this.closeCoordMobileDrawer();
                    }
                }
            }
        });
    },

    _formatTeacherDeadline(rawDate) {
        if (!rawDate) return '--';
        const ts = Date.parse(rawDate);
        if (!Number.isFinite(ts)) return String(rawDate).slice(0, 10);
        try {
            return new Intl.DateTimeFormat('es-ES', {
                timeZone: 'Europe/Madrid',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric'
            }).format(new Date(ts));
        } catch (e) {
            return String(rawDate).slice(0, 10);
        }
    },

    _getSubjectDeliverableBreakdown(subject, clsFilter = 'ALL') {
        const sub = String(subject || '').toUpperCase();
        const curPhaseKey = (typeof this.getCurrentPhaseKey === 'function') ? this.getCurrentPhaseKey() : 'I';
        const phaseInfo = (typeof PROJECT_PHASES_DEF !== 'undefined' && PROJECT_PHASES_DEF[curPhaseKey])
            ? PROJECT_PHASES_DEF[curPhaseKey]
            : { id: curPhaseKey, name: `Fase ${curPhaseKey}`, desc: '' };

        const docToCrit = {
            FYQ: { preliminaryReport: 'c1', hoja_taller_fyq: 'c_ws', technicalReport: 'c2', flightDiary_f2: 'c4', flightDiary_f3: 'c5' },
            ECO: { budgetInitial: 'c2', budgetPostProto: 'c4', balanceSheet: 'c3', incomeStatement: 'c5' },
            LYE: { brandIdentity_dec: 'c1', brandIdentity_apr: 'c2', businessModelDoc: 'c3', businessModelCanvas: 'c4', decisionDiary_dec: 'c5', decisionDiary_apr: 'c6' },
            LEN: { investorDossier: 'c2', lenPressRelease: 'c3', lenAd: 'c4', lenReportage: 'c5', lenNews: 'c6' },
            MAT: { goniometerEvidence: 'c1', mathReportDist: 'c2', mathReportTwoPoints: 'c3', mathReportFinal: 'c4' },
            ING: {}
        }[sub] || {};

        const lenKeyToPhase = { lenPressRelease: 'I', lenAd: 'II', lenReportage: 'III', lenNews: 'IV' };
        const companies = Object.entries(state.data?.companies || {})
            .filter(([, co]) => {
                if (!co) return false;
                const isT = Boolean(co.isTestCompany || co.classGroup === 'TEST');
                if (clsFilter === 'ALL') return !isT;
                return (co.classGroup || 'A') === clsFilter;
            })
            .sort(([, ca], [, cb]) => {
                const cmp = String(ca?.classGroup || 'A').localeCompare(String(cb?.classGroup || 'A'));
                return cmp !== 0 ? cmp : String(ca?.name || '').localeCompare(String(cb?.name || ''));
            });

        let evalPendingCount = 0;
        let firstPendingCid = '';
        let totalDelivered = 0;

        companies.forEach(([cid, co]) => {
            if (sub === 'ING') {
                const g = co.grades?.ING;
                const isPend = !(g && g.final !== null && g.final !== undefined);
                if (isPend) {
                    evalPendingCount++;
                    if (!firstPendingCid) firstPendingCid = cid;
                }
            } else if (typeof this.getPendingEvalDocsForSubject === 'function') {
                const info = this.getPendingEvalDocsForSubject(co, sub);
                if (info.pendingCount > 0 && !firstPendingCid) firstPendingCid = cid;
                evalPendingCount += (info.pendingCount || 0);
                totalDelivered += (info.readyTotal || 0);
            }
        });

        const defs = (typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : []).filter(d => d.subject === sub);
        const schedule = state.data?.config?.deliverableSchedule || {};
        const legacyDeadlines = state.data?.config?.deadlines || {};

        const rows = defs.map(d => {
            const dPhase = (typeof this.getDeliverablePhase === 'function') ? this.getDeliverablePhase(d.key) : (d.phase || 'I');
            const critId = docToCrit[d.key];
            let pending = 0;
            let resubmitted = 0;
            let delivered = 0;
            let awaitingSubsanacion = 0;

            companies.forEach(([, co]) => {
                const docs = co.deliverables || {};
                const gradeObj = co.grades?.[sub];
                const scores = gradeObj?.scores || {};
                const gradeTs = Number(gradeObj?.updatedAt || 0);

                if (sub === 'LEN' && lenKeyToPhase[d.key]) {
                    const ph = lenKeyToPhase[d.key];
                    const deliv = (docs[d.key] && typeof docs[d.key] === 'object') ? docs[d.key] : null;
                    const pr = co.pressReleases?.[ph] || null;
                    const isRet = Boolean(deliv?.returnByTeacher || pr?.status === 'RETURNED' || pr?.status === 'RETURNED_BY_TEACHER');
                    if (isRet) {
                        awaitingSubsanacion++;
                        return;
                    }
                    const hasDeliv = Boolean((deliv && deliv.status === 'DELIVERED_TO_TEACHER' && (deliv.driveUrl || deliv.url)) || (pr && pr.driveUrl));
                    if (!hasDeliv) return;
                    delivered++;
                    const isResub = Boolean(deliv?.resubmittedAfterTeacherReturn || pr?.resubmittedAfterTeacherReturn);
                    if (isResub) resubmitted++;
                    const hasScore = critId && scores[critId] !== undefined && scores[critId] !== null && scores[critId] !== '';
                    const delivTs = deliv?.updatedAt ? (typeof state._parseSafeTs === 'function' ? state._parseSafeTs(deliv.updatedAt) : (Date.parse(deliv.updatedAt) || 0)) : 0;
                    const prTs = pr ? Math.max(Number(pr.updatedAt || 0), Number(pr.publishedAt || 0)) : 0;
                    const docTs = Math.max(delivTs, prTs);
                    if (isResub || !hasScore || (docTs && gradeTs && docTs > gradeTs)) {
                        pending++;
                    }
                    return;
                }

                const docItem = docs[d.key];
                if (!docItem) return;
                const isLegacyStr = typeof docItem === 'string' && docItem.trim().length > 0;
                const st = isLegacyStr ? 'DELIVERED_TO_TEACHER' : docItem.status;
                if ((st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO') && typeof docItem === 'object' && docItem.returnByTeacher) {
                    awaitingSubsanacion++;
                    return;
                }
                if (st !== 'DELIVERED_TO_TEACHER') return;
                delivered++;
                const isResub = Boolean(!isLegacyStr && typeof docItem === 'object' && docItem.resubmittedAfterTeacherReturn);
                if (isResub) resubmitted++;
                const hasScore = critId && scores[critId] !== undefined && scores[critId] !== null && scores[critId] !== '';
                const docTs = (typeof docItem === 'object' && docItem.updatedAt) ? (typeof state._parseSafeTs === 'function' ? state._parseSafeTs(docItem.updatedAt) : (Date.parse(docItem.updatedAt) || 0)) : 0;
                if (isResub || !hasScore || (docTs && gradeTs && docTs > gradeTs)) {
                    pending++;
                }
            });

            const openRaw = schedule[d.key]?.openDate || d.defaultOpenDate || '';
            const dlRaw = schedule[d.key]?.deadline || legacyDeadlines[d.key] || d.defaultDate || '';
            return {
                key: d.key,
                name: d.name || d.shortName || d.key,
                shortName: d.shortName || d.name || d.key,
                phase: dPhase,
                role: d.role || 'CEO',
                weight: d.weight || '',
                openDateFmt: this._formatTeacherDeadline(openRaw),
                deadlineFmt: this._formatTeacherDeadline(dlRaw),
                pending,
                resubmitted,
                delivered,
                awaitingSubsanacion
            };
        });

        return {
            curPhaseKey,
            phaseInfo,
            rows,
            evalPendingCount,
            firstPendingCid,
            totalDelivered,
            companyCount: companies.length
        };
    },

    renderTeacherRoadmapCard(counts = {}) {
        const sub = String(state.user?.role || '').toUpperCase();
        if (!['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'].includes(sub)) return '';
        const clsFilter = this.currentClassFilter || 'ALL';
        const data = this._getSubjectDeliverableBreakdown(sub, clsFilter);
        const customsPendingCount = Number(counts.customsPendingCount || 0);
        const subName = (typeof RUBRIC_CONFIG !== 'undefined' && RUBRIC_CONFIG[sub]?.name) ? RUBRIC_CONFIG[sub].name : sub;
        const collapsed = Boolean(this.teacherRoadmapCollapsed);

        const visibleRows = data.rows.filter(r => r.phase === data.curPhaseKey || r.pending > 0 || r.resubmitted > 0);
        const extraRoleHints = {
            FYQ: 'Además en esta materia: aprueba Licencias AESA (DOC_14), verifica vuelos y evalúa el prototipo físico.',
            MAT: 'Además en esta materia: verifica los vuelos y cálculos trigonométricos desde «Verificación Vuelos».',
            LEN: 'Además en esta materia: valida publicaciones de Lengua (Nota de prensa, Anuncio, Reportaje, Noticia) y Acciones de Marketing, y revisa los borradores en Órbita.',
            LYE: 'Además en esta materia: valida Acciones de Marketing y supervisa el uso ético de IA (Bitácoras).',
            ECO: 'Sin trámites extra en bandeja: solo evalúa tus entregables económicos y el análisis y reflexión económica.',
            ING: 'Evaluación presencial/oral continua: Expresión Oral (70%) y Redacciones Escritas (30%), sin entregas en Drive.'
        };

        let ctaHtml = `<span class="min-h-[44px] inline-flex items-center gap-1 px-3.5 py-2 bg-emerald-950/60 border border-emerald-500/50 text-emerald-300 text-xs font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Vas al día en tu asignatura</span></span>`;
        if (data.evalPendingCount > 0 && data.firstPendingCid) {
            ctaHtml = `<button type="button" onclick="ui.goToCompanyEval('${this.escapeJsArg(data.firstPendingCid)}')" class="min-h-[44px] px-4 py-2 bg-mars-cyan text-black hover:bg-white font-black uppercase text-xs tracking-wider rounded transition-colors flex items-center justify-center gap-1 shadow-[0_0_12px_rgba(0,240,255,0.25)]">
                ${typeof marsIcon === 'function' ? marsIcon('zap', 'w-4 h-4 shrink-0') : ''}<span>Corregir ahora (${data.evalPendingCount} pendiente${data.evalPendingCount === 1 ? '' : 's'})</span>
            </button>`;
        } else if (customsPendingCount > 0) {
            ctaHtml = `<button type="button" onclick="ui.navigateAdmin('dash', { dashFilter: 'PENDING' })" class="min-h-[44px] px-4 py-2 bg-amber-400 text-black hover:bg-white font-black uppercase text-xs tracking-wider rounded transition-colors flex items-center justify-center gap-1">
                ${typeof marsIcon === 'function' ? marsIcon('zap', 'w-4 h-4 shrink-0') : ''}<span>Atender trámites (${customsPendingCount} pendiente${customsPendingCount === 1 ? '' : 's'})</span>
            </button>`;
        }

        const rowsHtml = visibleRows.length > 0
            ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2.5">
                ${visibleRows.map(r => {
                    let statusBadge = `<span class="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 text-[11px] font-mono inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('slate') : ''}<span>Sin entregas aún</span></span>`;
                    if (r.pending > 0) {
                        statusBadge = `<span class="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/50 text-[11px] font-mono font-bold inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('amber') : ''}<span>${r.pending} por corregir</span></span>`;
                    } else if (r.delivered > 0) {
                        statusBadge = `<span class="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 text-[11px] font-mono font-bold inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>Al día (${r.delivered})</span></span>`;
                    }
                    const resubChip = r.resubmitted > 0
                        ? `<span class="px-1.5 py-0.5 rounded bg-cyan-950 text-mars-cyan border border-mars-cyan/50 text-[10px] font-mono font-bold inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''}<span>${r.resubmitted} subsanada${r.resubmitted === 1 ? '' : 's'}</span></span>`
                        : '';
                    const phaseTag = r.phase !== data.curPhaseKey
                        ? `<span class="px-1.5 py-0.5 rounded bg-red-950/70 text-red-300 border border-mars-magenta/40 text-[10px] font-mono">Fase ${this.escapeHTML(r.phase)} atrasado</span>`
                        : `<span class="px-1.5 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700 text-[10px] font-mono">Fase ${this.escapeHTML(r.phase)}</span>`;
                    return `
                    <div class="bg-slate-950/80 border border-slate-800 px-3 py-2 rounded flex flex-col justify-between gap-1.5">
                        <div class="flex items-start justify-between gap-2">
                            <div class="text-xs font-bold text-white leading-snug">${this.escapeHTML(r.shortName)}</div>
                            <span class="text-[10px] font-mono text-mars-cyan shrink-0">${this.escapeHTML(r.weight)}</span>
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                            ${phaseTag}
                            <span class="text-slate-400 font-mono">Cierre: <strong class="text-slate-200">${this.escapeHTML(r.deadlineFmt)}</strong></span>
                            ${statusBadge}
                            ${resubChip}
                        </div>
                    </div>`;
                }).join('')}
            </div>`
            : `<div class="mt-2.5 p-2.5 bg-slate-950/70 border border-slate-800 rounded text-xs text-slate-300">
                ${sub === 'ING'
                    ? 'En <strong>Inglés</strong> no hay entregables Drive: evalúa directamente la <strong>Expresión Oral (70%)</strong> y las <strong>Redacciones Escritas (30%)</strong> desde «Mis Entregas y Notas».'
                    : `En la <strong>Fase ${this.escapeHTML(data.curPhaseKey)}</strong> no hay nuevos entregables Drive de <strong>${this.escapeHTML(subName)}</strong> previstos.`}
            </div>`;

        return `
        <section aria-label="Tu Hoja de Ruta Hoy" class="terminal-border bg-slate-900/90 border-l-4 border-l-mars-cyan p-3 sm:p-4 mb-3 sm:mb-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="font-orbitron text-xs sm:text-sm font-black uppercase text-mars-cyan tracking-wide inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('compass', 'w-4 h-4 shrink-0') : ''}<span>Tu Hoja de Ruta Hoy · ${this.escapeHTML(subName)}</span></span>
                        <span class="px-2 py-0.5 rounded bg-cyan-950/80 border border-mars-cyan/40 text-cyan-200 text-[11px] font-mono font-bold">${this.escapeHTML(data.phaseInfo.name || ('Fase ' + data.curPhaseKey))}</span>
                        <span class="text-[11px] font-mono text-slate-400">Filtro: ${this.escapeHTML(clsFilter === 'ALL' ? 'Todas las clases' : ('Clase ' + clsFilter))}</span>
                    </div>
                </div>
                <div class="flex flex-wrap items-center gap-2 shrink-0">
                    ${ctaHtml}
                    <button type="button" onclick="ui.teacherRoadmapCollapsed = !ui.teacherRoadmapCollapsed; ui.render();" class="min-h-[44px] lg:min-h-[38px] px-2.5 py-1.5 bg-slate-950 border border-slate-700 text-slate-300 hover:text-white text-[11px] font-mono font-bold uppercase rounded transition-colors">
                        ${collapsed ? '▸ Mostrar guía' : '▾ Ocultar'}
                    </button>
                </div>
            </div>
            ${collapsed ? '' : `
                ${rowsHtml}
                <div class="mt-2.5 pt-2 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-300">
                    <span>ℹ️ ${this.escapeHTML(extraRoleHints[sub] || '')}</span>
                    <button type="button" onclick="ui.printTeacherCheatSheetPDF('${this.escapeJsArg(sub)}')" class="min-h-[44px] lg:min-h-[36px] px-2.5 py-1 bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500 hover:text-black text-[11px] font-mono font-bold uppercase rounded transition-colors shrink-0 self-start sm:self-auto">
                        📄 Chuleta A4 de ${this.escapeHTML(sub)}
                    </button>
                </div>
            `}
        </section>`;
    },

    printTeacherCheatSheetPDF(subjectOrAll = null) {
        if (!state.user || !state.user.admin) return;
        this.teacherMoreMenuOpen = false;
        this.teacherEvalMoreMenuOpen = false;

        const isCoord = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD') || String(state.user?.role || '').toLowerCase() === 'coordinador');
        const userRole = String(state.user?.role || '').toUpperCase();
        const validSubjects = ['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'];

        let subjectsToPrint = [];
        if (isCoord) {
            const req = String(subjectOrAll || 'ALL').toUpperCase();
            subjectsToPrint = req === 'ALL' ? validSubjects : (validSubjects.includes(req) ? [req] : validSubjects);
        } else {
            if (!validSubjects.includes(userRole)) {
                return this.notify('Este perfil docente es de solo consulta del Acta y no tiene chuleta de evaluación propia.', 'info');
            }
            subjectsToPrint = [userRole];
        }

        const curPhaseKey = (typeof this.getCurrentPhaseKey === 'function') ? this.getCurrentPhaseKey() : 'I';
        const curPhaseName = (typeof PROJECT_PHASES_DEF !== 'undefined' && PROJECT_PHASES_DEF[curPhaseKey]?.name) || `Fase ${curPhaseKey}`;
        const weights = typeof this.getGlobalWeights === 'function' ? this.getGlobalWeights() : {};
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const schedule = state.data?.config?.deliverableSchedule || {};
        const legacyDeadlines = state.data?.config?.deadlines || {};
        const todayStr = this._formatTeacherDeadline(new Date().toISOString());

        const roleSummaryMap = {
            FYQ: 'Validas la seguridad técnica (Licencia AESA), los ensayos físicos de vuelo y la documentación de ingeniería de cada startup.',
            LYE: 'Evalúas la identidad de marca, el modelo de negocio (escrito y Canvas), el uso ético de IA y las defensas orales.',
            LEN: 'Evalúas la comunicación corporativa de las startups (Nota de prensa, Anuncio, Reportaje, Noticia, Dossier) y el Pitch oral.',
            ECO: 'Evalúas la planificación y control económico de cada startup en 4 hitos: desde el presupuesto inicial hasta el análisis y reflexión económica.',
            MAT: 'Verificas los cálculos trigonométricos de altura en los vuelos y evalúas el goniómetro y los informes empíricos.',
            ING: 'Evalúas la competencia comunicativa en inglés (70% Expresión Oral y 30% Redacciones Escritas) de forma continua.'
        };

        const extraDutiesMap = {
            FYQ: 'En la pestaña «🚀 AESA y Vuelos»: aprobar o denegar licencias AESA (DOC_14), verificar vuelos en el Banco de Pruebas y revisar recepciones técnicas.',
            MAT: 'En la pestaña «📐 Verificación Vuelos»: comprobar las mediciones trigonométricas (h1/h2) de cada lanzamiento registrado.',
            LEN: 'En la pestaña «📰 Prensa y MKT»: validar publicaciones de Lengua (Nota de prensa, Anuncio, Reportaje y Noticia) y Acciones de Marketing (DOC_12); también puedes revisar borradores en el periódico «Órbita.».',
            LYE: 'En la pestaña «📢 Acciones de Marketing»: validar acciones publicitarias (DOC_12) y supervisar los registros de Bitácora IA.',
            ECO: 'Sin trámites extra: todo tu trabajo está dentro de «📝 Evaluar».',
            ING: 'Sin trámites extra ni entregas Drive: puntúa directamente desde «📝 Evaluar».'
        };

        const roleLabelMap = {
            CEO: 'CEO',
            TECNICO: 'Técnico/a',
            FINANZAS: 'Finanzas',
            OPERACIONES_IA: 'Operaciones / IA',
            OPERACIONES: 'Operaciones / IA',
            MARKETING: 'Marketing'
        };

        const phaseOrder = { I: 1, II: 2, III: 3, IV: 4, V: 5 };

        const pagesHtml = subjectsToPrint.map(sub => {
            const cfg = (typeof RUBRIC_CONFIG !== 'undefined' && RUBRIC_CONFIG[sub]) ? RUBRIC_CONFIG[sub] : { name: sub, criteria: [] };
            const wPct = Math.round((weights[sub] || 0) * 100);
            const subDefs = defs.filter(d => d.subject === sub).sort((a, b) => {
                const pa = phaseOrder[(typeof this.getDeliverablePhase === 'function') ? this.getDeliverablePhase(a.key) : a.phase] || 9;
                const pb = phaseOrder[(typeof this.getDeliverablePhase === 'function') ? this.getDeliverablePhase(b.key) : b.phase] || 9;
                return pa - pb;
            });

            let rowsHtml = '';
            if (subDefs.length > 0) {
                rowsHtml = subDefs.map(d => {
                    const ph = (typeof this.getDeliverablePhase === 'function') ? this.getDeliverablePhase(d.key) : (d.phase || 'I');
                    const openFmt = this._formatTeacherDeadline(schedule[d.key]?.openDate || d.defaultOpenDate || '');
                    const dlFmt = this._formatTeacherDeadline(schedule[d.key]?.deadline || legacyDeadlines[d.key] || d.defaultDate || '');
                    const isCur = ph === curPhaseKey;
                    return `<tr style="${isCur ? 'background:#ecfeff;' : ''}">
                        <td style="font-weight:700;text-align:center;">Fase ${this.escapeHTML(ph)}${isCur ? ' ★' : ''}</td>
                        <td><strong>${this.escapeHTML(d.name || d.shortName)}</strong></td>
                        <td>${this.escapeHTML(roleLabelMap[d.role] || d.role || 'Equipo')}</td>
                        <td style="font-family:monospace;font-size:10px;">${this.escapeHTML(openFmt)} → <strong>${this.escapeHTML(dlFmt)}</strong></td>
                        <td style="font-weight:700;text-align:right;">${this.escapeHTML(d.weight || '')}</td>
                    </tr>`;
                }).join('');
            }

            const nonDriveCriteria = (cfg.criteria || []).filter(c => {
                if (sub === 'ING') return true;
                if (sub === 'FYQ' && c.id === 'c3') return true;
                if (sub === 'LYE' && c.id === 'c7') return true;
                if (sub === 'LEN' && c.id === 'c1') return true;
                return false;
            });

            const extraCritRows = nonDriveCriteria.map(c => `<tr>
                <td style="font-weight:700;text-align:center;">Continua</td>
                <td><strong>${this.escapeHTML(c.name)}</strong> <span style="color:#475569;font-size:10px;">(Evaluación presencial / aula)</span></td>
                <td>Todo el equipo</td>
                <td style="font-family:monospace;font-size:10px;">Durante el proyecto</td>
                <td style="font-weight:700;text-align:right;">${Math.round((c.weight || 0) * 100)}% ${this.escapeHTML(sub)}</td>
            </tr>`).join('');

            return `
            <article class="cheat-page">
                <header class="cheat-hdr">
                    <div>
                        <div class="cheat-kicker">MARS-KET OS · CHULETA RÁPIDA DEL PROFESOR</div>
                        <h1>${this.escapeHTML(cfg.name)} (${this.escapeHTML(sub)})</h1>
                    </div>
                    <div class="cheat-meta">
                        <div><strong>Peso global:</strong> ${wPct}% del proyecto</div>
                        <div><strong>Fase activa:</strong> ${this.escapeHTML(curPhaseName)}</div>
                        <div><strong>Actualizado:</strong> ${this.escapeHTML(todayStr)}</div>
                    </div>
                </header>

                <section class="cheat-box">
                    <h2>1. Tu papel en 2 líneas</h2>
                    <p>${this.escapeHTML(roleSummaryMap[sub] || '')}</p>
                </section>

                <section class="cheat-box">
                    <h2>2. Tus entregables y criterios (★ = Fase activa ahora)</h2>
                    <table>
                        <thead>
                            <tr>
                                <th style="width:74px;text-align:center;">Fase</th>
                                <th>Entregable / Criterio</th>
                                <th style="width:110px;">Quién lo sube</th>
                                <th style="width:165px;">Ventana real</th>
                                <th style="width:72px;text-align:right;">Peso</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rowsHtml}${extraCritRows}
                        </tbody>
                    </table>
                </section>

                <section class="cheat-box">
                    <h2>3. Tus trámites extra en la app</h2>
                    <p>${this.escapeHTML(extraDutiesMap[sub] || '')}</p>
                </section>

                <section class="cheat-box cheat-steps">
                    <h2>4. Tu rutina de 3 pasos (5 minutos)</h2>
                    <ol>
                        <li><strong>Entra con tu PIN y filtra tu clase (A–F):</strong> usa el Radar de Clases superior y el selector de entregable en <em>«📝 Evaluar»</em>.</li>
                        <li><strong>Pulsa «👉 Corregir siguiente»:</strong> irás directo a la primera startup pendiente sin buscar carpetas ni listas largas.</li>
                        <li><strong>Abre el Google Doc, puntúa y guarda:</strong> si falta algo, pulsa <em>«↩ Subsanar»</em> para devolvérselo al alumno; si no, guarda la rúbrica y pasa a la siguiente.</li>
                    </ol>
                </section>

                <footer class="cheat-ftr">
                    <span>MARS-KET OS · Guía rápida de claustro</span>
                    <span>Usa «⋯ Más ▾» en tu barra superior para consultar avisos HR, contratos, dossiers o buscar una startup.</span>
                </footer>
            </article>`;
        }).join('');

        const docTitle = subjectsToPrint.length === 1
            ? `Chuleta ${subjectsToPrint[0]} · MARS-KET OS`
            : `Chuletas Claustro (${subjectsToPrint.length} Asignaturas) · MARS-KET OS`;

        const docHtml = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>${this.escapeHTML(docTitle)}</title>
<style>
  @page { size: A4 portrait; margin: 11mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  tr, .cheat-box { break-inside: avoid; page-break-inside: avoid; }
  body { margin: 0; padding: 14px; background: #f1f5f9; color: #0f172a; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  .no-print { max-width: 188mm; margin: 0 auto 12px auto; display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 8px 12px; background: #0f172a; color: #fff; border-radius: 6px; font-size: 12px; }
  .no-print button { background: #10b981; color: #000; border: none; padding: 8px 14px; font-weight: 800; text-transform: uppercase; cursor: pointer; border-radius: 4px; font-size: 12px; }
  .cheat-page { width: 188mm; margin: 0 auto 14px auto; background: #fff; border: 1px solid #cbd5e1; padding: 14px 16px; page-break-after: always; }
  .cheat-page:last-child { page-break-after: auto; }
  .cheat-hdr { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; border-bottom: 2.5px solid #0f172a; padding-bottom: 8px; margin-bottom: 10px; }
  .cheat-kicker { font-family: monospace; font-size: 10px; font-weight: 800; color: #0369a1; letter-spacing: 1px; text-transform: uppercase; }
  .cheat-hdr h1 { margin: 2px 0 0 0; font-size: 19px; color: #020617; }
  .cheat-meta { font-size: 11px; text-align: right; color: #334155; line-height: 1.45; }
  .cheat-box { margin-bottom: 10px; }
  .cheat-box h2 { margin: 0 0 5px 0; font-size: 12.5px; text-transform: uppercase; letter-spacing: 0.4px; color: #0f172a; border-left: 3.5px solid #0284c7; padding-left: 7px; }
  .cheat-box p { margin: 0; font-size: 12px; line-height: 1.45; color: #1e293b; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 4px; }
  th, td { border: 1px solid #cbd5e1; padding: 5px 6px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; font-size: 10px; text-transform: uppercase; color: #334155; }
  .cheat-steps ol { margin: 4px 0 0 0; padding-left: 18px; font-size: 11.5px; line-height: 1.5; color: #1e293b; }
  .cheat-steps li { margin-bottom: 4px; }
  .cheat-ftr { margin-top: 12px; padding-top: 6px; border-top: 1px solid #cbd5e1; display: flex; justify-content: space-between; font-size: 9.5px; color: #64748b; }
  @media print {
    body { background: #fff; padding: 0; }
    .no-print { display: none !important; }
    .cheat-page { border: none; width: 100%; margin: 0; padding: 0; }
  }
</style>
</head>
<body>
  <div class="no-print">
    <span>📄 ${this.escapeHTML(docTitle)} (A4 Vertical)</span>
    <button type="button" onclick="window.print()">🖨️ Imprimir / Guardar PDF</button>
  </div>
  ${pagesHtml}
</body>
</html>`;

        const win = window.open('', '_blank', 'width=920,height=1040');
        if (!win) {
            return this.notify('⚠️ Tu navegador bloqueó la ventana emergente. Permite popups para abrir la chuleta PDF.', 'warning');
        }
        win.document.open();
        win.document.write(docHtml);
        win.document.close();
        try { win.opener = null; } catch (_e) {}
    }
});
