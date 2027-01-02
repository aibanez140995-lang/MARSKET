// js/ui-docente-eval.js
// --- MÓDULO DOCENTE: RÚBRICAS PONDERADAS (100%), ACTAS Y ARCHIVO DOCUMENTAL OFICIAL (v1.1.32) ---

Object.assign(ui, {
    archiveFilterPending: false,

    toggleArchiveFilterPending() {
        this.archiveFilterPending = !this.archiveFilterPending;
        this.render();
    },

    _snapshotSelectedDocKey: '',
    _snapshotSelectedClass: '',

    _getSnapshotDeliverableOptions(subjectFilter = null) {
        const all = [
            { key: 'preliminaryReport', label: 'FYQ 1: Informe Preliminar', subject: 'FYQ' },
            { key: 'technicalReport', label: 'FYQ 2: Informe Técnico Final', subject: 'FYQ' },
            { key: 'hoja_taller_fyq', label: 'FYQ 3: Hoja de Taller', subject: 'FYQ' },
            { key: 'flightDiary_f2', label: 'FYQ 5A: Diario de Vuelo (Fase II)', subject: 'FYQ' },
            { key: 'flightDiary_f3', label: 'FYQ 5B: Diario de Vuelo (Fase III)', subject: 'FYQ' },
            { key: 'brandIdentity_dec', label: 'LYE 1A: Marca e Identidad (Dic)', subject: 'LYE' },
            { key: 'brandIdentity_apr', label: 'LYE 1B: Evolución Marca (Abr)', subject: 'LYE' },
            { key: 'businessModelDoc', label: 'LYE 2: Business Model', subject: 'LYE' },
            { key: 'businessModelCanvas', label: 'LYE 3: Business Model Canvas', subject: 'LYE' },
            { key: 'decisionDiary_dec', label: 'LYE 4A: Diario Decisiones (Dic)', subject: 'LYE' },
            { key: 'decisionDiary_apr', label: 'LYE 4B: Diario Decisiones (Abr)', subject: 'LYE' },
            { key: 'investorDossier', label: 'LEN: Dossier de Inversores', subject: 'LEN' },
            { key: 'lenPressRelease', label: 'LEN: Nota de prensa', subject: 'LEN' },
            { key: 'lenAd', label: 'LEN: Anuncio publicitario', subject: 'LEN' },
            { key: 'lenReportage', label: 'LEN: Reportaje', subject: 'LEN' },
            { key: 'lenNews', label: 'LEN: Noticia', subject: 'LEN' },
            { key: 'budgetInitial', label: 'ECO: Presupuesto inicial', subject: 'ECO' },
            { key: 'budgetPostProto', label: 'ECO: Libro de registro de ingresos y gastos FII', subject: 'ECO' },
            { key: 'balanceSheet', label: 'ECO: Libro de registro de ingresos y gastos FIII', subject: 'ECO' },
            { key: 'incomeStatement', label: 'ECO: Análisis y reflexión económica', subject: 'ECO' },
            { key: 'goniometerEvidence', label: 'MAT 1: Goniómetro (Foto + Inf.)', subject: 'MAT' },
            { key: 'mathReportDist', label: 'MAT 2: Altura 1 Punto (Distancia)', subject: 'MAT' },
            { key: 'mathReportTwoPoints', label: 'MAT 3: Altura 2 Puntos (Alineados)', subject: 'MAT' },
            { key: 'mathReportFinal', label: 'MAT 4: Estudio Matemático Final', subject: 'MAT' }
        ];
        return subjectFilter ? all.filter(o => o.subject === subjectFilter) : all;
    },

    renderClassSnapshotBar(subjectFilter = null) {
        const options = this._getSnapshotDeliverableOptions(subjectFilter);
        if (!options || options.length === 0) return '';
        const selectedDoc = (this._snapshotSelectedDocKey && options.some(o => o.key === this._snapshotSelectedDocKey))
            ? this._snapshotSelectedDocKey
            : options[0].key;
        const activeCls = this._snapshotSelectedClass || this.evalClassFilter || this.currentClassFilter || 'A';
        const isCoordSnap = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD'));
        const snapClasses = isCoordSnap ? ['A', 'B', 'C', 'D', 'E', 'F', 'TEST'] : ['A', 'B', 'C', 'D', 'E', 'F'];
        return `
        <div class="mb-4 p-3 bg-slate-950/90 border border-mars-cyan/40 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div class="flex items-center gap-2">
                <span class="text-xs font-orbitron font-bold text-mars-cyan uppercase inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4 shrink-0') : ''}<span>Resumen de Entregas de una Clase</span></span>
                <span class="hidden sm:inline text-[11px] text-slate-400">Exporta un listado PDF de control o descarga los trabajos en PDF</span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
                <select id="snapshot-doc-select" aria-label="Entregable para resumen de entregas" onchange="ui._snapshotSelectedDocKey = this.value" class="min-h-[44px] lg:min-h-[34px] w-full sm:w-auto max-w-full bg-black border border-slate-700 text-white text-xs p-2 font-bold outline-none focus:border-mars-cyan">
                    ${options.map(o => `<option value="${this.escapeAttr(o.key)}" ${o.key === selectedDoc ? 'selected' : ''}>${this.escapeHTML(o.label)}</option>`).join('')}
                </select>
                <select id="snapshot-class-select" aria-label="Clase para resumen de entregas" onchange="ui._snapshotSelectedClass = this.value" class="min-h-[44px] lg:min-h-[34px] w-full sm:w-auto bg-black border border-mars-yellow/70 text-mars-yellow text-xs p-2 font-bold uppercase outline-none focus:border-mars-cyan">
                    ${snapClasses.map(c => `<option value="${c}" ${activeCls === c ? 'selected' : ''}>Clase ${c}</option>`).join('')}
                    <option value="ALL" ${activeCls === 'ALL' ? 'selected' : ''}>Todas las Clases (A–F)</option>
                </select>
                <button type="button" onclick="ui.exportClassDeliverableSnapshotPDF()" class="min-h-[44px] lg:min-h-[34px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 bg-mars-cyan text-black px-3.5 py-1.5 text-xs font-black uppercase hover:bg-white transition-colors">
                    ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Exportar Listado (PDF)</span>
                </button>
                <button type="button" onclick="ui.downloadClassDeliverableDocsPDF()" class="min-h-[44px] lg:min-h-[34px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 bg-emerald-950/70 text-emerald-300 border border-emerald-500/60 px-3.5 py-1.5 text-xs font-black uppercase hover:bg-emerald-500 hover:text-black transition-colors">
                    ${typeof marsIcon === 'function' ? marsIcon('download', 'w-4 h-4 shrink-0') : ''}<span>Descargar Trabajos PDF</span>
                </button>
            </div>
        </div>`;
    },

    _collectClassDeliverableRows(docKeyOverride = null, classOverride = null) {
        const allOpts = this._getSnapshotDeliverableOptions(null);
        const selDocEl = typeof document !== 'undefined' ? document.getElementById('snapshot-doc-select') : null;
        const selClsEl = typeof document !== 'undefined' ? document.getElementById('snapshot-class-select') : null;
        const docKey = docKeyOverride || (selDocEl ? selDocEl.value : '') || this._snapshotSelectedDocKey || allOpts[0].key;
        const cls = classOverride || (selClsEl ? selClsEl.value : '') || this._snapshotSelectedClass || this.evalClassFilter || this.currentClassFilter || 'A';
        const opt = allOpts.find(o => o.key === docKey) || { key: docKey, label: docKey, subject: 'FYQ', isPress: docKey === 'pressReleasesSummary' };
        const defObj = (typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : []).find(d => d.key === docKey) || null;
        const deadlineTs = (defObj && typeof this.getDeliverableDeadlineTs === 'function') ? this.getDeliverableDeadlineTs(defObj) : 9999999999999;

        const companies = state.data?.companies || {};
        const cids = Object.keys(companies).filter(cid => {
            const co = companies[cid];
            if (!co) return false;
            if (cls === 'ALL') {
                return !co.isTestCompany && String(co.classGroup || '').toUpperCase() !== 'TEST';
            }
            return String(co.classGroup || '').toUpperCase() === String(cls).toUpperCase();
        }).sort((a, b) => {
            const ca = companies[a];
            const cb = companies[b];
            const cmp = String(ca.classGroup || '').localeCompare(String(cb.classGroup || ''));
            return cmp !== 0 ? cmp : String(ca.name || a).localeCompare(String(cb.name || b));
        });

        const statusLabels = {
            DELIVERED_TO_TEACHER: 'Entregado',
            SUBMITTED_TO_CEO: 'En CEO',
            CEO_REVISION: 'Subsanar',
            DEVUELTO_A_TECNICO: 'Subsanar',
            EN_TALLER_OPERARIO: 'En Taller',
            DRAFT_TECNICO: 'Borrador'
        };

        const rows = cids.map(cid => {
            const co = companies[cid];
            const subjGrade = co.grades?.[opt.subject];
            const gradeVal = (subjGrade && subjGrade.final !== null && subjGrade.final !== undefined) ? Number(subjGrade.final).toFixed(2) : '--';

            if (opt.isPress) {
                const prs = co.pressReleases || {};
                const prItems = ['I', 'II', 'III', 'IV'].map(ph => {
                    const entry = prs[ph];
                    if (!entry || !entry.driveUrl || entry.status === 'RETURNED' || entry.status === 'RETURNED_BY_TEACHER') return null;
                    const rawUrl = String(entry.driveUrl).trim();
                    const safeUrl = this.sanitizeDriveUrl ? this.sanitizeDriveUrl(rawUrl) : rawUrl;
                    const pdfUrl = this.getGooglePdfExportUrl ? this.getGooglePdfExportUrl(rawUrl) : '';
                    const ts = Number(entry.publishedAt || entry.updatedAt || 0);
                    return { phase: ph, status: entry.status || 'PUBLISHED', safeUrl, pdfUrl, ts, dateLabel: entry.publishedDate || (ts ? new Date(ts).toLocaleString('es-ES') : '--') };
                }).filter(Boolean);
                const latestTs = prItems.reduce((mx, p) => Math.max(mx, p.ts || 0), 0);
                return {
                    cid,
                    name: co.name || cid,
                    classGroup: co.classGroup || '--',
                    delivered: prItems.length > 0,
                    statusText: prItems.length > 0 ? `${prItems.length}/4 Fases (${prItems.map(p => p.phase).join(', ')})` : 'Pendiente (0/4)',
                    dateText: latestTs ? new Date(latestTs).toLocaleString('es-ES') : '--',
                    deadlineText: prItems.length > 0 ? 'Registrado' : 'Pendiente',
                    gradeText: gradeVal,
                    safeUrl: prItems[0]?.safeUrl || '',
                    pdfUrl: prItems[0]?.pdfUrl || '',
                    extraLinks: prItems
                };
            }

            const rawDoc = co.deliverables?.[docKey];
            const isObj = rawDoc && typeof rawDoc === 'object';
            const rawUrl = isObj ? String(rawDoc.driveUrl || rawDoc.url || rawDoc.dataUrl || '').trim() : String(rawDoc || '').trim();
            const safeUrl = rawUrl ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(rawUrl) : rawUrl) : '';
            const pdfUrl = rawUrl && this.getGooglePdfExportUrl ? this.getGooglePdfExportUrl(rawUrl) : '';
            const st = !rawDoc ? 'PENDING' : (isObj ? (rawDoc.status || 'DELIVERED_TO_TEACHER') : 'DELIVERED_TO_TEACHER');
            const statusText = statusLabels[st] || (rawDoc ? 'Entregado' : 'Pendiente');
            const rawTs = isObj ? (rawDoc.updatedAt || rawDoc.date || 0) : 0;
            const parsedTs = typeof state._parseSafeTs === 'function' ? state._parseSafeTs(rawTs) : (typeof rawTs === 'number' ? rawTs : (rawTs ? Date.parse(rawTs) : 0));
            const docTs = isNaN(parsedTs) ? 0 : parsedTs;
            const dateText = docTs ? new Date(docTs).toLocaleString('es-ES') : (isObj && rawDoc.date ? String(rawDoc.date) : '--');
            const hasActiveDelivery = Boolean(rawDoc && st !== 'DRAFT_TECNICO');

            let deadlineText = 'Pendiente';
            if (isObj && rawDoc?.returnByTeacher && (st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO')) {
                const subDlRow = rawDoc?.subsanacionDeadline ? String(rawDoc.subsanacionDeadline) : '';
                const subDlTsRow = subDlRow
                    ? ((typeof state._parseMadridDateMs === 'function') ? state._parseMadridDateMs(subDlRow, true) : Date.parse(subDlRow))
                    : deadlineTs;
                const shortSubRow = subDlRow.length >= 10 ? `${subDlRow.slice(8, 10)}/${subDlRow.slice(5, 7)}` : '';
                deadlineText = (Number.isFinite(subDlTsRow) && subDlTsRow < 9999999999999 && Date.now() > subDlTsRow)
                    ? `Fuera de plazo (Subsanación${shortSubRow ? ' · ' + shortSubRow : ''})`
                    : `En subsanación${shortSubRow ? ' · hasta ' + shortSubRow : ''}`;
            } else if (!hasActiveDelivery || !safeUrl) {
                deadlineText = (deadlineTs < 9999999999999 && Date.now() > deadlineTs) ? 'Vencido sin entregar' : 'Pendiente';
            } else if (deadlineTs >= 9999999999999) {
                deadlineText = 'Sin límite';
            } else if (docTs > 0) {
                deadlineText = docTs <= deadlineTs ? 'En plazo' : 'Fuera de plazo';
            } else {
                deadlineText = 'Entregado';
            }

            return {
                cid,
                name: co.name || cid,
                classGroup: co.classGroup || '--',
                delivered: st === 'DELIVERED_TO_TEACHER' && Boolean(safeUrl),
                statusText,
                dateText,
                deadlineText,
                gradeText: gradeVal,
                safeUrl,
                pdfUrl,
                extraLinks: []
            };
        });

        return { opt, cls, defObj, deadlineTs, rows };
    },

    exportClassDeliverableSnapshotPDF(docKeyOverride = null, classOverride = null) {
        if (!state.user?.admin) return;
        const { opt, cls, deadlineTs, rows } = this._collectClassDeliverableRows(docKeyOverride, classOverride);
        if (rows.length === 0) {
            return this.notify(`No hay startups registradas en Clase ${cls} para generar la foto PDF.`, "warning");
        }

        const total = rows.length;
        const deliveredCount = rows.filter(r => r.delivered).length;
        const onTimeCount = rows.filter(r => r.deadlineText === 'En plazo').length;
        const pendingCount = total - deliveredCount;
        const deadlineLabel = deadlineTs < 9999999999999 ? new Date(deadlineTs).toLocaleString('es-ES') : 'Sin fecha límite';
        const nowStr = new Date().toLocaleString('es-ES');
        const classLabel = cls === 'ALL' ? 'Todas las Clases (4º A–F)' : `Clase 4º ${cls}`;

        const rowsHtml = rows.map((r, i) => {
            const stColor = r.delivered ? '#059669' : (r.statusText === 'Pendiente' || r.statusText === 'Pendiente (0/4)' ? '#dc2626' : '#d97706');
            const dlColor = r.deadlineText === 'En plazo' ? '#059669' : ((r.deadlineText.startsWith('Fuera de plazo') || r.deadlineText === 'Vencido sin entregar') ? '#dc2626' : '#475569');
            let linksHtml = '<span style="color:#94a3b8; font-style:italic;">Sin enlace</span>';
            if (opt.isPress && r.extraLinks.length > 0) {
                linksHtml = r.extraLinks.map(p => {
                    const href = this.escapeAttr(p.safeUrl || '#');
                    const pdfH = p.pdfUrl ? ` <a href="${this.escapeAttr(p.pdfUrl)}" target="_blank" rel="noopener noreferrer" style="color:#059669; font-weight:bold; text-decoration:none;">[PDF]</a>` : '';
                    return `<a href="${href}" target="_blank" rel="noopener noreferrer" style="color:#0284c7; font-weight:bold;">F.${this.escapeHTML(p.phase)} ↗</a>${pdfH}`;
                }).join(' · ');
            } else if (r.safeUrl) {
                linksHtml = `<a href="${this.escapeAttr(r.safeUrl)}" target="_blank" rel="noopener noreferrer" style="color:#0284c7; font-weight:bold;">Abrir Drive ↗</a>`;
                if (r.pdfUrl) {
                    linksHtml += ` &nbsp;<a href="${this.escapeAttr(r.pdfUrl)}" target="_blank" rel="noopener noreferrer" style="color:#059669; font-weight:bold;">[PDF ⬇]</a>`;
                }
            }
            return `
            <tr style="border-bottom: 1px solid #e2e8f0; background: ${i % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                <td style="padding: 7px 8px; font-weight: 700; color: #0f172a;">${this.escapeHTML(r.name)}</td>
                <td style="padding: 7px 6px; text-align: center; font-family: monospace;">${this.escapeHTML(r.classGroup)}</td>
                <td style="padding: 7px 8px; font-weight: 700; color: ${stColor};">${this.escapeHTML(r.statusText)}</td>
                <td style="padding: 7px 8px; font-family: monospace; font-size: 10px; color: #334155;">${this.escapeHTML(r.dateText)}</td>
                <td style="padding: 7px 8px; font-weight: 700; color: ${dlColor};">${this.escapeHTML(r.deadlineText)}</td>
                <td style="padding: 7px 6px; text-align: center; font-family: monospace; font-weight: bold;">${this.escapeHTML(r.gradeText)}</td>
                <td style="padding: 7px 8px; font-size: 10px;">${linksHtml}</td>
            </tr>`;
        }).join('');

        const docHtml = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Foto de Entregables - ${this.escapeHTML(opt.label)} (${this.escapeHTML(classLabel)})</title>
    <style>
        @page { size: A4 portrait; margin: 12mm; }
        * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; background: #ffffff; color: #0f172a; margin: 0; padding: 0; line-height: 1.35; }
        .no-print { position: sticky; top: 0; z-index: 999; background: #0b0f19; color: #ffffff; padding: 12px 20px; border-bottom: 2px solid #00f0ff; display: flex; justify-content: space-between; align-items: center; gap: 10px; font-family: monospace; }
        .btn-print { background: #00f0ff; color: #000000; font-weight: 800; padding: 10px 18px; border: none; border-radius: 4px; cursor: pointer; font-size: 12px; text-transform: uppercase; }
        .btn-close { background: #334155; color: #ffffff; font-weight: 600; padding: 10px 14px; border: none; border-radius: 4px; cursor: pointer; font-size: 12px; }
        .doc-container { max-width: 900px; margin: 0 auto; padding: 20px; background: #ffffff; }
        @media print { .no-print { display: none !important; } .doc-container { max-width: 100% !important; padding: 0 !important; } }
    </style>
</head>
<body>
    <div class="no-print">
        <div>
            <strong style="color: #00f0ff; font-size: 13px;">📸 FOTO DE ENTREGA POR CLASE // MARS-KET OS</strong>
            <span style="color: #94a3b8; font-size: 12px; margin-left: 10px;">${this.escapeHTML(classLabel)} · ${this.escapeHTML(opt.label)}</span>
        </div>
        <div style="display: flex; gap: 8px;">
            <button class="btn-print" onclick="window.print()">🖨️ Guardar como PDF / Imprimir</button>
            <button class="btn-close" onclick="window.close()">✕ Cerrar</button>
        </div>
    </div>
    <div class="doc-container">
        <div style="border: 2px solid #0f172a; padding: 14px 18px; margin-bottom: 16px; background: #f8fafc;">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 10px; flex-wrap: wrap; gap: 10px;">
                <div>
                    <span style="font-family: monospace; font-size: 10px; font-weight: bold; color: #0284c7; text-transform: uppercase; display: block;">
                        ACTA DE AUDITORÍA DOCENTE · FOTO DE ENTREGABLES
                    </span>
                    <h1 style="margin: 4px 0 0 0; font-size: 19px; font-weight: 900; text-transform: uppercase;">${this.escapeHTML(opt.label)}</h1>
                </div>
                <div style="text-align: right; font-family: monospace; font-size: 11px; color: #334155;">
                    <div style="font-size: 14px; font-weight: 900; color: #0f172a;">${this.escapeHTML(classLabel)}</div>
                    <div>Plazo oficial: ${this.escapeHTML(deadlineLabel)}</div>
                    <div>Foto tomada el: ${this.escapeHTML(nowStr)}</div>
                </div>
            </div>
            <div style="display: flex; gap: 18px; flex-wrap: wrap; font-size: 11px;">
                <span><strong>Empresas evaluadas:</strong> ${total}</span>
                <span style="color: #059669;"><strong>Entregados al docente:</strong> ${deliveredCount}/${total}</span>
                <span style="color: #0284c7;"><strong>En plazo:</strong> ${onTimeCount}</span>
                <span style="color: ${pendingCount > 0 ? '#dc2626' : '#059669'};"><strong>Faltan / en revisión:</strong> ${pendingCount}</span>
            </div>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 11px;">
            <thead>
                <tr style="background: #0f172a; color: #ffffff; text-transform: uppercase; font-size: 10px;">
                    <th style="padding: 8px; text-align: left;">Startup</th>
                    <th style="padding: 8px 6px; text-align: center;">Clase</th>
                    <th style="padding: 8px; text-align: left;">Estado</th>
                    <th style="padding: 8px; text-align: left;">Último Envío</th>
                    <th style="padding: 8px; text-align: left;">Plazo</th>
                    <th style="padding: 8px 6px; text-align: center;">Nota ${this.escapeHTML(opt.subject)}</th>
                    <th style="padding: 8px; text-align: left;">Evidencia Drive / PDF</th>
                </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
        </table>
        <p style="margin-top: 14px; font-size: 10px; color: #64748b; font-family: monospace;">
            Los enlaces [PDF ⬇] exportan una copia PDF congelada directamente desde Google Docs/Drive con la sesión del profesorado del centro.
        </p>
    </div>
</body>
</html>`;
        const win = window.open('', '_blank');
        if (!win) {
            return this.notify("⚠️ Tu navegador bloqueó la ventana emergente. Permite popups para abrir el informe PDF.", "warning");
        }
        win.document.open();
        win.document.write(docHtml);
        win.document.close();
        try { win.opener = null; } catch (_e) {}
        win.focus();
    },

    downloadClassDeliverableDocsPDF(docKeyOverride = null, classOverride = null) {
        if (!state.user?.admin) return;
        const { opt, cls, rows } = this._collectClassDeliverableRows(docKeyOverride, classOverride);
        const downloadItems = [];
        rows.forEach(r => {
            if (opt.isPress && r.extraLinks.length > 0) {
                r.extraLinks.forEach(p => {
                    if (p.pdfUrl) {
                        downloadItems.push({ name: `${r.name} (Fase ${p.phase})`, classGroup: r.classGroup, pdfUrl: p.pdfUrl, driveUrl: p.safeUrl });
                    }
                });
            } else if (r.pdfUrl) {
                downloadItems.push({ name: r.name, classGroup: r.classGroup, pdfUrl: r.pdfUrl, driveUrl: r.safeUrl });
            }
        });

        if (downloadItems.length === 0) {
            return this.notify("⚠️ No hay Google Docs/Sheets/Slides entregados con enlace exportable a PDF en esta selección.", "warning");
        }

        let blockedByPopup = false;
        let autoLaunched = 0;
        if (downloadItems.length <= 8) {
            downloadItems.forEach(item => {
                const w = window.open(item.pdfUrl, '_blank', 'noopener,noreferrer');
                if (w) autoLaunched++;
                else blockedByPopup = true;
            });
        }

        const listHtml = downloadItems.map(it => `
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-slate-900 border border-slate-800 rounded">
                <div class="min-w-0">
                    <span class="text-xs font-bold text-white uppercase">${this.escapeHTML(it.name)}</span>
                    <span class="ml-2 text-[10px] font-mono text-mars-yellow">Clase ${this.escapeHTML(it.classGroup)}</span>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <a href="${this.escapeAttr(it.pdfUrl)}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-3 py-1.5 bg-emerald-950/60 text-emerald-300 border border-emerald-500/50 hover:bg-emerald-500 hover:text-black rounded text-xs font-mono font-bold">⬇️ Descargar PDF</a>
                    <a href="${this.escapeAttr(it.driveUrl)}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-3 py-1.5 bg-slate-950 text-mars-cyan border border-mars-cyan/40 hover:bg-mars-cyan hover:text-black rounded text-xs font-mono font-bold">Drive ↗</a>
                </div>
            </div>
        `).join('');

        const noteHtml = downloadItems.length > 8
            ? `<p class="text-xs text-amber-300 bg-amber-950/40 border border-amber-500/40 p-2.5 rounded">Hay ${downloadItems.length} documentos en esta selección. Para no bloquear el navegador, descárgalos desde la lista inferior o filtra por una única clase (A–F).</p>`
            : (blockedByPopup
                ? `<p class="text-xs text-amber-300 bg-amber-950/40 border border-amber-500/40 p-2.5 rounded">Tu navegador ha bloqueado parte de las descargas simultáneas (${autoLaunched}/${downloadItems.length} abiertas). Pulsa aquí debajo las que falten:</p>`
                : `<p class="text-xs text-emerald-300 bg-emerald-950/40 border border-emerald-500/40 p-2.5 rounded">✅ Se han lanzado ${autoLaunched} descargas PDF desde Google Docs. Si alguna no se guardó, puedes relanzarla aquí:</p>`);

        const modalBody = `
        <div class="space-y-3 font-sans">
            <div class="text-xs text-slate-300">
                <strong class="text-mars-cyan uppercase">${this.escapeHTML(opt.label)}</strong> · Clase: <strong class="text-white">${this.escapeHTML(cls)}</strong>
            </div>
            ${noteHtml}
            <div class="space-y-2 max-h-72 overflow-y-auto pr-1">${listHtml}</div>
        </div>`;
        this.showModal(`📥 PDFs de Clase ${cls} · ${opt.label}`, modalBody, '');
    },

    getEvalCritDocMap(subject) {
        return {
            FYQ: { c1: 'preliminaryReport', c_ws: 'hoja_taller_fyq', c2: 'technicalReport', c4: 'flightDiary_f2', c5: 'flightDiary_f3' },
            ECO: { c2: 'budgetInitial', c4: 'budgetPostProto', c3: 'balanceSheet', c5: 'incomeStatement' },
            LYE: { c1: 'brandIdentity_dec', c2: 'brandIdentity_apr', c3: 'businessModelDoc', c4: 'businessModelCanvas', c5: 'decisionDiary_dec', c6: 'decisionDiary_apr' },
            LEN: { c2: 'investorDossier', c3: 'lenPressRelease', c4: 'lenAd', c5: 'lenReportage', c6: 'lenNews' },
            MAT: { c1: 'goniometerEvidence', c2: 'mathReportDist', c3: 'mathReportTwoPoints', c4: 'mathReportFinal' }
        }[subject] || {};
    },

    getSubjectDeliverableFilterOptions(subject) {
        if (!subject || subject === 'ING' || typeof RUBRIC_CONFIG === 'undefined') return [];
        const criteria = RUBRIC_CONFIG[subject]?.criteria || [];
        const docMap = this.getEvalCritDocMap(subject);
        return criteria.map(c => ({
            id: c.id,
            name: c.name,
            phase: typeof this.getCriterionPhase === 'function' ? this.getCriterionPhase(subject, c.id) : 'I-IV',
            docKey: docMap[c.id] || null
        }));
    },

    setEvalSelectedCriterion(critId) {
        this.evalSelectedCriterion = critId || 'ALL';
        this.render();
    },

    getCompanyCriterionEvalState(co, subject, critId) {
        const docMap = this.getEvalCritDocMap(subject);
        const docKey = docMap[critId] || null;
        const gradeObj = co?.grades?.[subject];
        const scores = gradeObj?.scores || {};
        const gradeTs = Number(gradeObj?.updatedAt || 0);
        const rawScore = scores[critId];
        const hasScore = rawScore !== undefined && rawScore !== null && rawScore !== '' && !isNaN(Number(rawScore));
        const scoreVal = hasScore ? Number(rawScore) : null;

        if (!docKey) {
            return {
                bucket: hasScore ? 'GRADED' : 'EMPTY',
                scoreVal,
                hasDoc: false,
                docKey: null
            };
        }

        const docs = co?.deliverables || {};
        const lenPhaseByDocKey = { lenPressRelease: 'I', lenAd: 'II', lenReportage: 'III', lenNews: 'IV' };
        const lenPh = lenPhaseByDocKey[docKey] || null;

        if (lenPh) {
            const deliv = (docs[docKey] && typeof docs[docKey] === 'object') ? docs[docKey] : null;
            const pr = co?.pressReleases?.[lenPh] || null;
            const isRet = Boolean(deliv?.returnByTeacher || pr?.status === 'RETURNED' || pr?.status === 'RETURNED_BY_TEACHER');
            if (isRet) return { bucket: 'AWAITING', scoreVal, hasDoc: true, docKey };
            const hasDelivered = Boolean(
                (deliv && deliv.status === 'DELIVERED_TO_TEACHER' && (deliv.driveUrl || deliv.url)) ||
                (pr && pr.driveUrl)
            );
            if (!hasDelivered) {
                return { bucket: hasScore ? 'GRADED' : 'EMPTY', scoreVal, hasDoc: false, docKey };
            }
            const isResub = Boolean(deliv?.resubmittedAfterTeacherReturn || pr?.resubmittedAfterTeacherReturn);
            if (isResub) return { bucket: 'RESUBMITTED', scoreVal, hasDoc: true, docKey };
            const delivTs = deliv?.updatedAt ? (typeof state._parseSafeTs === 'function' ? state._parseSafeTs(deliv.updatedAt) : (Date.parse(deliv.updatedAt) || 0)) : 0;
            const prTs = pr ? Math.max(Number(pr.updatedAt || 0), Number(pr.publishedAt || 0)) : 0;
            const docTs = Math.max(delivTs, prTs);
            if (!hasScore || (docTs && gradeTs && docTs > gradeTs)) {
                return { bucket: 'PENDING', scoreVal, hasDoc: true, docKey };
            }
            return { bucket: 'GRADED', scoreVal, hasDoc: true, docKey };
        }

        const docItem = docs[docKey];
        if (!docItem) {
            return { bucket: hasScore ? 'GRADED' : 'EMPTY', scoreVal, hasDoc: false, docKey };
        }
        const isLegacyStr = typeof docItem === 'string' && docItem.trim().length > 0;
        const st = isLegacyStr ? 'DELIVERED_TO_TEACHER' : docItem.status;
        if ((st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO') && typeof docItem === 'object' && docItem.returnByTeacher) {
            return { bucket: 'AWAITING', scoreVal, hasDoc: true, docKey };
        }
        if (st !== 'DELIVERED_TO_TEACHER') {
            return { bucket: hasScore ? 'GRADED' : 'EMPTY', scoreVal, hasDoc: false, docKey };
        }
        const isResub = Boolean(!isLegacyStr && typeof docItem === 'object' && docItem.resubmittedAfterTeacherReturn);
        if (isResub) return { bucket: 'RESUBMITTED', scoreVal, hasDoc: true, docKey };
        const docTs = (typeof docItem === 'object' && docItem.updatedAt) ? (typeof state._parseSafeTs === 'function' ? state._parseSafeTs(docItem.updatedAt) : (Date.parse(docItem.updatedAt) || 0)) : 0;
        if (!hasScore || (docTs && gradeTs && docTs > gradeTs)) {
            return { bucket: 'PENDING', scoreVal, hasDoc: true, docKey };
        }
        return { bucket: 'GRADED', scoreVal, hasDoc: true, docKey };
    },

    renderSubjectDeliverableSelector(activeSubject, classFilter) {
        const rawOpts = this.getSubjectDeliverableFilterOptions(activeSubject);
        if (rawOpts.length === 0) return '';
        const phaseOrder = { I: 1, II: 2, III: 3, IV: 4, V: 5 };
        const opts = rawOpts
            .map((o, idx) => ({ ...o, _idx: idx }))
            .sort((a, b) => ((phaseOrder[String(a.phase || '').toUpperCase()] || 99) - (phaseOrder[String(b.phase || '').toUpperCase()] || 99)) || (a._idx - b._idx));
        const curCrit = opts.some(o => o.id === this.evalSelectedCriterion) ? this.evalSelectedCriterion : 'ALL';
        this.evalSelectedCriterion = curCrit;

        const companies = state.data?.companies || {};
        const cls = classFilter || 'ALL';
        const filteredCos = Object.values(companies).filter(co => {
            if (!co) return false;
            const isT = Boolean(co.isTestCompany || co.classGroup === 'TEST');
            if (cls === 'ALL' && isT) return false;
            return cls === 'ALL' || (co.classGroup || 'A') === cls;
        });

        const selectOptionsHtml = opts.map(o => {
            let pendCount = 0;
            filteredCos.forEach(co => {
                const st = this.getCompanyCriterionEvalState(co, activeSubject, o.id);
                if (st.bucket === 'PENDING' || st.bucket === 'RESUBMITTED') pendCount++;
            });
            return `<option value="${this.escapeAttr(o.id)}" ${curCrit === o.id ? 'selected' : ''}>F${this.escapeHTML(o.phase)} · ${this.escapeHTML(o.name)}${pendCount > 0 ? ` (${pendCount} pend.)` : ''}</option>`;
        }).join('');

        return `
        <div class="mb-3 pb-3 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label for="eval-deliverable-select" class="text-[11px] font-mono font-bold uppercase tracking-wider text-mars-cyan shrink-0">📚 Entregable (${this.escapeHTML(activeSubject)})</label>
            <select id="eval-deliverable-select" aria-label="Elegir entregable concreto" onchange="ui.setEvalSelectedCriterion(this.value)"
                class="min-h-[44px] lg:min-h-[36px] w-full sm:w-72 max-w-full bg-slate-950 border border-mars-cyan/60 text-white text-xs font-bold px-3 py-1.5 rounded outline-none focus:border-mars-cyan cursor-pointer">
                <option value="ALL" ${curCrit === 'ALL' ? 'selected' : ''}>📋 Todos los entregables (${opts.length})</option>
                ${selectOptionsHtml}
            </select>
        </div>`;
    },

    getPendingEvalDocsForSubject(co, subject) {
        if (!co || !subject) return { pendingCount: 0, readyTotal: 0, resubmittedCount: 0, awaitingSubsanacionCount: 0 };
        const docToCrit = {
            FYQ: { preliminaryReport: 'c1', hoja_taller_fyq: 'c_ws', technicalReport: 'c2', flightDiary_f2: 'c4', flightDiary_f3: 'c5' },
            ECO: { budgetInitial: 'c2', budgetPostProto: 'c4', balanceSheet: 'c3', incomeStatement: 'c5' },
            LYE: { brandIdentity_dec: 'c1', brandIdentity_apr: 'c2', businessModelDoc: 'c3', businessModelCanvas: 'c4', decisionDiary_dec: 'c5', decisionDiary_apr: 'c6' },
            LEN: { investorDossier: 'c2' },
            MAT: { goniometerEvidence: 'c1', mathReportDist: 'c2', mathReportTwoPoints: 'c3', mathReportFinal: 'c4' },
            ING: {}
        }[subject] || {};

        const docs = co.deliverables || {};
        const gradeObj = co.grades?.[subject];
        const scores = gradeObj?.scores || {};
        const gradeTs = Number(gradeObj?.updatedAt || 0);

        let pendingCount = 0;
        let readyTotal = 0;
        let resubmittedCount = 0;
        let awaitingSubsanacionCount = 0;

        Object.entries(docToCrit).forEach(([docKey, critId]) => {
            const docItem = docs[docKey];
            if (!docItem) return;
            const isLegacyStr = typeof docItem === 'string' && docItem.trim().length > 0;
            const st = isLegacyStr ? 'DELIVERED_TO_TEACHER' : docItem.status;
            if ((st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO') && typeof docItem === 'object' && docItem.returnByTeacher) {
                awaitingSubsanacionCount++;
                return;
            }
            if (st !== 'DELIVERED_TO_TEACHER') return;
            readyTotal++;
            const isResubmitted = Boolean(!isLegacyStr && typeof docItem === 'object' && docItem.resubmittedAfterTeacherReturn);
            if (isResubmitted) resubmittedCount++;
            const hasScore = scores[critId] !== undefined && scores[critId] !== null && scores[critId] !== '';
            const docTs = (typeof docItem === 'object' && docItem.updatedAt) ? (typeof state._parseSafeTs === 'function' ? state._parseSafeTs(docItem.updatedAt) : (Date.parse(docItem.updatedAt) || 0)) : 0;
            if (isResubmitted || !hasScore || (docTs && gradeTs && docTs > gradeTs)) {
                pendingCount++;
            }
        });

        if (subject === 'LEN') {
            const phaseCritMap = { I: { cId: 'c3', dKey: 'lenPressRelease' }, II: { cId: 'c4', dKey: 'lenAd' }, III: { cId: 'c5', dKey: 'lenReportage' }, IV: { cId: 'c6', dKey: 'lenNews' } };
            ['I', 'II', 'III', 'IV'].forEach(ph => {
                const { cId, dKey } = phaseCritMap[ph];
                const deliv = (docs[dKey] && typeof docs[dKey] === 'object') ? docs[dKey] : null;
                const pr = co.pressReleases?.[ph] || null;
                const isRet = Boolean(deliv?.returnByTeacher || pr?.status === 'RETURNED' || pr?.status === 'RETURNED_BY_TEACHER');
                if (isRet) {
                    awaitingSubsanacionCount++;
                    return;
                }
                const hasDelivered = Boolean(
                    (deliv && deliv.status === 'DELIVERED_TO_TEACHER' && (deliv.driveUrl || deliv.url)) ||
                    (pr && pr.driveUrl)
                );
                if (!hasDelivered) return;
                readyTotal++;
                const isResub = Boolean(deliv?.resubmittedAfterTeacherReturn || pr?.resubmittedAfterTeacherReturn);
                if (isResub) resubmittedCount++;
                const hasPrScore = scores[cId] !== undefined && scores[cId] !== null && scores[cId] !== '';
                const delivTs = deliv?.updatedAt ? (typeof state._parseSafeTs === 'function' ? state._parseSafeTs(deliv.updatedAt) : (Date.parse(deliv.updatedAt) || 0)) : 0;
                const prTs = pr ? Math.max(Number(pr.updatedAt || 0), Number(pr.publishedAt || 0)) : 0;
                const docTs = Math.max(delivTs, prTs);
                if (isResub || !hasPrScore || (docTs && gradeTs && docTs > gradeTs)) {
                    pendingCount++;
                }
            });
        }
        return { pendingCount, readyTotal, resubmittedCount, awaitingSubsanacionCount };
    },

    getGlobalWeights() {
        const defaults = typeof GLOBAL_WEIGHTS !== 'undefined'
            ? GLOBAL_WEIGHTS
            : { FYQ: 0.25, LYE: 0.40, LEN: 0.15, ECO: 0.10, MAT: 0.05, ING: 0.05 };
        const custom = state.data?.config?.subjectWeights;
        if (custom && typeof custom === 'object') {
            const keys = ['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'];
            let sum = 0;
            let valid = true;
            const out = {};
            for (const k of keys) {
                const v = Number(custom[k]);
                if (!Number.isFinite(v) || v < 0) { valid = false; break; }
                out[k] = v;
                sum += v;
            }
            if (valid && Math.abs(sum - 1) <= 0.01) return out;
        }
        return { ...defaults };
    },

    getEvalDeadlineBadgeHtml(co, activeSubject, selCrit = 'ALL', nowOverride = null) {
        if (!co || !activeSubject || activeSubject === 'ING') return '';
        const defs = (typeof DELIVERABLES_DEF !== 'undefined' && Array.isArray(DELIVERABLES_DEF)) ? DELIVERABLES_DEF : [];
        const subjectDefs = defs.filter(d => d && d.subject === activeSubject);
        if (subjectDefs.length === 0) return '';

        const scopedDefs = subjectDefs.filter(d => {
            if (selCrit !== 'ALL') {
                const crit = typeof this.getCriterionForDocKey === 'function' ? this.getCriterionForDocKey(d.key) : null;
                return Boolean(crit && crit.critId === selCrit);
            }
            const phase = typeof this.getDeliverablePhase === 'function' ? this.getDeliverablePhase(d.key) : (d.phase || 'I');
            return typeof this.isPhaseUnlocked === 'function' ? this.isPhaseUnlocked(phase, co) : true;
        });
        if (scopedDefs.length === 0) return '';

        const docs = co.deliverables || {};
        const nowTs = Number.isFinite(Number(nowOverride)) && nowOverride !== null ? Number(nowOverride) : Date.now();
        const fmtDeadline = (ts) => {
            try {
                return new Date(ts).toLocaleDateString('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric' });
            } catch (e) {
                return '';
            }
        };

        const pendingWithDeadlines = [];
        scopedDefs.forEach(d => {
            const doc = docs[d.key];
            const isDocDelivered = Boolean(doc && (doc.status === 'DELIVERED_TO_TEACHER' || (typeof doc === 'string' && doc.trim().length > 0)));
            if (isDocDelivered) return;
            if (activeSubject === 'LEN' && d.key !== 'investorDossier' && typeof this.getCompanyCriterionEvalState === 'function') {
                const crit = typeof this.getCriterionForDocKey === 'function' ? this.getCriterionForDocKey(d.key) : null;
                if (crit) {
                    const st = this.getCompanyCriterionEvalState(co, 'LEN', crit.critId);
                    if (st && ['PENDING', 'RESUBMITTED', 'GRADED'].includes(st.bucket)) return;
                }
            }
            const dlTs = typeof this.getDeliverableDeadlineTs === 'function' ? this.getDeliverableDeadlineTs(d) : NaN;
            if (!Number.isFinite(dlTs) || dlTs >= 9000000000000) return;
            pendingWithDeadlines.push({ def: d, dlTs });
        });

        if (pendingWithDeadlines.length === 0) return '';

        const overdueItems = pendingWithDeadlines.filter(item => nowTs > item.dlTs).sort((a, b) => a.dlTs - b.dlTs);
        if (overdueItems.length > 0) {
            const first = overdueItems[0];
            const effDelayMs = (typeof gamification !== 'undefined' && typeof gamification.computeEffectiveDelayMs === 'function')
                ? gamification.computeEffectiveDelayMs(first.dlTs, nowTs)
                : (nowTs - first.dlTs);
            const delayLbl = (typeof gamification !== 'undefined' && typeof gamification.formatEffectiveDelayLabel === 'function')
                ? gamification.formatEffectiveDelayLabel(effDelayMs)
                : `${Math.max(1, Math.ceil(effDelayMs / 3600000))} h`;
            const titleText = `Plazo vencido (${fmtDeadline(first.dlTs)} · retraso efectivo ${delayLbl}, fin de semana = 24 h): ${first.def.shortName || first.def.name}`;
            return `<span class="text-[10px] font-mono bg-red-950/70 text-red-300 border border-red-500/70 px-1.5 py-0.5 rounded font-bold whitespace-nowrap" title="${this.escapeAttr(titleText)}">⏰ Retraso (${this.escapeHTML(delayLbl)})</span>`;
        }

        const soonItems = pendingWithDeadlines
            .map(item => ({ ...item, daysLeft: Math.ceil((item.dlTs - nowTs) / (1000 * 60 * 60 * 24)) }))
            .filter(item => item.daysLeft >= 0 && item.daysLeft <= 3)
            .sort((a, b) => a.dlTs - b.dlTs);
        if (soonItems.length > 0) {
            const next = soonItems[0];
            const titleText = `En plazo hasta el ${fmtDeadline(next.dlTs)}: ${next.def.shortName || next.def.name}`;
            const label = next.daysLeft <= 1 ? '⏳ Cierra hoy/mañana' : `⏳ Cierra en ${next.daysLeft}d`;
            return `<span class="text-[10px] font-mono bg-amber-950/60 text-amber-300 border border-amber-500/70 px-1.5 py-0.5 rounded font-bold whitespace-nowrap" title="${this.escapeAttr(titleText)}">${label}</span>`;
        }

        return '';
    },

    renderAdminEval() {
        this.evalClassFilter = this.evalClassFilter || this.currentClassFilter || 'ALL';
        const isCoord = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD') || String(state.user?.role || '').toLowerCase() === 'coordinador');
        const activeSubject = isCoord ? (this.coordEvalView === 'ACTA' || this.coordEvalView === 'ARCHIVE' ? null : this.coordEvalView) : state.user.role;
        const weights = this.getGlobalWeights();
        
        let adminHtml = `<div class="mb-4 flex flex-wrap gap-2.5 items-center justify-between bg-slate-900 p-3 border border-mars-border">`;
        if(isCoord) {
            const actaToolsOpen = Boolean(this.coordActaToolsMenuOpen);
            adminHtml += `
            <div class="flex flex-wrap gap-2 items-center w-full sm:w-auto">
                <select aria-label="Vista de evaluación de coordinación" onchange="ui.coordEvalView=this.value; ui.evalSelectedCo=''; ui.evalSelectedCriterion='ALL'; ui.evalStatusFilter='ALL'; ui.evalOnlyResubmitted=false; ui.coordActaToolsMenuOpen=false; ui.render()" class="min-h-[44px] lg:min-h-[36px] w-full sm:w-auto max-w-full bg-black border border-mars-cyan text-mars-cyan text-xs p-2 uppercase font-bold outline-none cursor-pointer">
                    <option value="ACTA" ${this.coordEvalView==='ACTA'?'selected':''}>📊 Acta General Calificaciones (100% Ponderada)</option>
                    <option value="ARCHIVE" ${this.coordEvalView==='ARCHIVE'?'selected':''}>📁 Archivo Documental Central (Entregables Drive)</option>
                    ${['FYQ','LYE','LEN','ECO','MAT','ING'].map(s => `<option value="${s}" ${this.coordEvalView===s?'selected':''}>Evaluar: ${this.escapeHTML(RUBRIC_CONFIG[s]?.name || s)} (${Math.round((weights[s]||0)*100)}%)</option>`).join('')}
                </select>
                ${this.coordEvalView === 'ACTA' ? `
                <div class="relative sm:ml-auto" data-coord-acta-tools-menu="1">
                    <button type="button" aria-haspopup="menu" aria-expanded="${actaToolsOpen ? 'true' : 'false'}"
                        onclick="ui.coordActaToolsMenuOpen = !ui.coordActaToolsMenuOpen; ui.teacherMoreMenuOpen = false; ui.teacherEvalMoreMenuOpen = false; ui.render();"
                        class="min-h-[44px] lg:min-h-[36px] px-3.5 py-1.5 text-xs font-black uppercase border border-mars-cyan/60 bg-slate-950 text-mars-cyan hover:bg-mars-cyan hover:text-black transition-colors inline-flex items-center gap-1 rounded">
                        ${typeof marsIcon === 'function' ? marsIcon('wrench', 'w-4 h-4') : ''}<span>Herramientas y PDFs</span>
                        <span aria-hidden="true" class="text-[10px]">${actaToolsOpen ? '▴' : '▾'}</span>
                    </button>
                    ${actaToolsOpen ? `
                    <div role="menu" aria-label="Herramientas del Acta General" class="absolute left-0 right-auto xl:left-auto xl:right-0 mt-1.5 w-64 max-w-[calc(100vw-2rem)] bg-slate-950 border border-mars-cyan/60 shadow-2xl z-40 p-1.5 space-y-1">
                        <button type="button" role="menuitem" onclick="ui.coordActaToolsMenuOpen=false; ui.render(); ui.exportActaCSV();" class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold text-mars-green hover:bg-slate-800 rounded flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4') : ''}<span>Exportar Acta CSV</span></button>
                        <button type="button" role="menuitem" onclick="ui.coordActaToolsMenuOpen=false; ui.render(); ui.modalEditGlobalWeights();" class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold text-amber-200 hover:bg-slate-800 rounded flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('scale', 'w-4 h-4') : ''}<span>Ponderaciones (%)</span></button>
                        <button type="button" role="menuitem" onclick="ui.coordActaToolsMenuOpen=false; ui.render(); ui.modalCoordDeliverableBatch();" class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold text-mars-cyan hover:bg-slate-800 rounded flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('printer', 'w-4 h-4') : ''}<span>Lote de Entregables (PDFs)</span></button>
                        <button type="button" role="menuitem" onclick="ui.coordActaToolsMenuOpen=false; ui.render(); ui.printTeacherCheatSheetPDF('ALL');" class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold text-cyan-200 hover:bg-slate-800 rounded flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4') : ''}<span>Chuletas Claustro (6 A4)</span></button>
                        <button type="button" role="menuitem" onclick="ui.coordActaToolsMenuOpen=false; ui.render(); ui.printStudentRoleCheatSheetPDF('ALL');" class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold text-mars-pink-soft hover:bg-slate-800 rounded flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4') : ''}<span>Chuletas Alumnos (5 A4)</span></button>
                    </div>` : ''}
                </div>` : ''}
                ${activeSubject ? `<button type="button" onclick="ui.exportSubjectGradesCSV('${this.escapeJsArg(activeSubject)}')" class="min-h-[44px] lg:min-h-[36px] w-full sm:w-auto bg-emerald-950/70 border border-emerald-500/60 text-emerald-300 px-3.5 py-1.5 text-xs font-black uppercase hover:bg-emerald-500 hover:text-black transition-colors inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4') : ''}<span>CSV ${this.escapeHTML(activeSubject)}</span></button>` : ''}
                ${activeSubject ? `<button type="button" onclick="ui.copyRubricDefinitionToSheets('${this.escapeJsArg(activeSubject)}')" class="min-h-[44px] lg:min-h-[36px] w-full sm:w-auto bg-slate-950 border border-emerald-500/60 text-emerald-200 px-3 py-1.5 text-xs font-black uppercase hover:bg-emerald-500 hover:text-black transition-colors inline-flex items-center justify-center gap-1" title="Copiar definición de rúbrica para pegar en Google Sheets">${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4') : ''}<span>Rúbrica Sheets</span></button>` : ''}
                ${activeSubject ? `<button type="button" onclick="ui.exportRubricDefinitionCSV('${this.escapeJsArg(activeSubject)}')" class="min-h-[44px] lg:min-h-[36px] w-full sm:w-auto bg-slate-950 border border-cyan-500/60 text-cyan-200 px-3 py-1.5 text-xs font-black uppercase hover:bg-mars-cyan hover:text-black transition-colors inline-flex items-center justify-center gap-1" title="Descargar definición de rúbrica en CSV UTF-8">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4') : ''}<span>Rúbrica CSV</span></button>` : ''}
                ${activeSubject ? `<button type="button" onclick="ui.printTeacherCheatSheetPDF('${this.escapeJsArg(activeSubject)}')" class="min-h-[44px] lg:min-h-[36px] w-full sm:w-auto bg-cyan-950/70 border border-cyan-500/60 text-cyan-200 px-3.5 py-1.5 text-xs font-black uppercase hover:bg-mars-cyan hover:text-black transition-colors inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4') : ''}<span>Chuleta ${this.escapeHTML(activeSubject)}</span></button>` : ''}
                <button type="button" onclick="ui.modalCoordDeliverableBatch()" class="min-h-[44px] lg:min-h-[36px] w-full sm:w-auto bg-slate-950 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black px-3.5 py-1.5 text-xs font-black uppercase rounded transition-colors inline-flex items-center justify-center gap-1" title="Generar PDF índice o descargar lote de entregables de una clase">${typeof marsIcon === 'function' ? marsIcon('printer', 'w-4 h-4') : ''}<span>Lote PDFs</span></button>
                <button type="button" onclick="ui.modalCoordAuditDrivePermissions()" class="min-h-[44px] lg:min-h-[36px] w-full sm:w-auto bg-slate-950 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black px-3.5 py-1.5 text-xs font-black uppercase rounded transition-colors inline-flex items-center justify-center gap-1" title="Auditar permisos Drive de los entregables pendientes sin nota">${typeof marsIcon === 'function' ? marsIcon('shield-check', 'w-4 h-4') : ''}<span>Auditar permisos</span></button>
            </div>`;
        } else {
            const wPct = Math.round((weights[activeSubject] || 0) * 100);
            const isBioOnly = (activeSubject === 'BIO');
            if (isBioOnly && (this.teacherEvalSubView || 'CARDS') !== 'ACTA') {
                this.teacherEvalSubView = 'ACTA';
            }
            const subView = isBioOnly ? 'ACTA' : (this.teacherEvalSubView || 'CARDS');
            const evalMoreOpen = Boolean(this.teacherEvalMoreMenuOpen);
            let nextPendingTeacherCount = 0;
            if (!isBioOnly && typeof this.getPendingEvalDocsForSubject === 'function') {
                const clsF = this.evalClassFilter || this.currentClassFilter || 'ALL';
                const critOptsHdr = typeof this.getSubjectDeliverableFilterOptions === 'function' ? this.getSubjectDeliverableFilterOptions(activeSubject) : [];
                const activeCritHdr = critOptsHdr.some(o => o.id === this.evalSelectedCriterion) ? this.evalSelectedCriterion : 'ALL';
                Object.values(state.data.companies || {}).forEach(coItem => {
                    if (!coItem) return;
                    const isT = Boolean(coItem.isTestCompany || coItem.classGroup === 'TEST');
                    if (clsF === 'ALL' && isT) return;
                    if (clsF !== 'ALL' && (coItem.classGroup || 'A') !== clsF) return;
                    if (activeSubject === 'ING') {
                        const g = coItem.grades?.ING;
                        if (!(g && g.final !== null && g.final !== undefined)) nextPendingTeacherCount++;
                    } else if (activeCritHdr !== 'ALL' && typeof this.getCompanyCriterionEvalState === 'function') {
                        const b = this.getCompanyCriterionEvalState(coItem, activeSubject, activeCritHdr).bucket;
                        if (b === 'PENDING' || b === 'RESUBMITTED') nextPendingTeacherCount++;
                    } else {
                        nextPendingTeacherCount += (this.getPendingEvalDocsForSubject(coItem, activeSubject).pendingCount || 0);
                    }
                });
            }
            adminHtml += `
            <h3 class="font-orbitron text-mars-cyan text-sm uppercase px-2 py-1">Evaluación: <span class="text-white">${this.escapeHTML(RUBRIC_CONFIG[activeSubject]?.name || activeSubject)}</span> ${isBioOnly ? '<span class="text-slate-400 text-xs ml-1.5">(Consulta Acta · Sin materia evaluadora)</span>' : `<span class="text-mars-yellow text-xs ml-1.5">(${wPct}% proyecto)</span>`}</h3>
            <div class="flex flex-wrap gap-2 items-center w-full sm:w-auto">
                ${isBioOnly ? `
                <button type="button" onclick="ui.exportActaCSV()" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-green text-black px-3.5 py-1.5 text-xs font-black uppercase hover:bg-white transition-colors">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4 shrink-0') : ''} Exportar Acta CSV</button>
                ` : `
                ${nextPendingTeacherCount > 0 ? `<button type="button" onclick="ui.navigateEvalCompany(1, '${this.escapeJsArg(activeSubject)}', true)" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3.5 py-1.5 bg-mars-green text-black hover:bg-white text-xs font-black uppercase rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('target', 'w-4 h-4 shrink-0') : ''} Corregir siguiente (${nextPendingTeacherCount})</button>` : ''}
                <div class="flex border border-slate-700 bg-black p-0.5 rounded">
                    <button type="button" onclick="ui.teacherEvalSubView='CARDS'; ui.teacherEvalMoreMenuOpen=false; ui.render();" class="min-h-[44px] px-3 py-1 text-xs font-bold uppercase inline-flex items-center gap-1 ${subView === 'CARDS' ? 'bg-mars-cyan text-black' : 'text-slate-300 hover:text-white'}">${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4') : ''}<span>Calificar</span></button>
                    <button type="button" onclick="ui.teacherEvalSubView='TABLE'; ui.teacherEvalMoreMenuOpen=false; ui.render();" class="min-h-[44px] px-3 py-1 text-xs font-bold uppercase inline-flex items-center gap-1 ${subView === 'TABLE' ? 'bg-mars-cyan text-black' : 'text-slate-300 hover:text-white'}">${typeof marsIcon === 'function' ? marsIcon('folder', 'w-4 h-4') : ''}<span>Tabla de Entregas</span></button>
                </div>
                <div class="relative ml-auto" data-teacher-eval-more-menu="1">
                    <button type="button" aria-haspopup="menu" aria-expanded="${evalMoreOpen ? 'true' : 'false'}"
                        onclick="ui.teacherEvalMoreMenuOpen = !ui.teacherEvalMoreMenuOpen; ui.teacherMoreMenuOpen = false; ui.render();"
                        class="min-h-[44px] px-3 py-1 text-xs font-bold uppercase border rounded transition-colors flex items-center gap-1 ${subView === 'ACTA' ? 'bg-mars-cyan text-black border-mars-cyan' : 'bg-slate-950 border-slate-700 text-slate-200 hover:text-white hover:border-mars-cyan/60'}">
                        <span>⋯ Actas, Rúbrica y PDFs${subView === 'ACTA' ? ' · Acta' : ''}</span>
                        <span aria-hidden="true" class="text-[10px] opacity-80">${evalMoreOpen ? '▴' : '▾'}</span>
                    </button>
                    ${evalMoreOpen ? `
                    <div role="menu" aria-label="Actas, rúbrica y exportación" class="absolute right-0 mt-1.5 w-64 bg-slate-950 border border-mars-cyan/60 shadow-2xl z-40 p-1.5 space-y-1">
                        <button type="button" role="menuitem" onclick="ui.teacherEvalSubView='ACTA'; ui.teacherEvalMoreMenuOpen=false; ui.render();" class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold flex items-center gap-2 transition-colors ${subView === 'ACTA' ? 'bg-mars-cyan text-black' : 'text-slate-200 hover:bg-slate-800'}">
                            ${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4') : ''}<span>Acta General (100%)</span>
                        </button>
                        <button type="button" role="menuitem" onclick="ui.teacherEvalMoreMenuOpen=false; ui.render(); ui.exportSubjectGradesCSV('${this.escapeJsArg(activeSubject)}');" class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold text-emerald-300 hover:bg-emerald-950/60 flex items-center gap-2 transition-colors">
                            ${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4') : ''}<span>Exportar CSV (${this.escapeHTML(activeSubject)})</span>
                        </button>
                        <div class="border-t border-slate-800 my-1"></div>
                        <button type="button" role="menuitem" onclick="ui.teacherEvalMoreMenuOpen=false; ui.render(); ui.copyRubricDefinitionToSheets('${this.escapeJsArg(activeSubject)}');" class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold text-emerald-200 hover:bg-emerald-950/60 flex items-center gap-2 transition-colors">
                            ${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4') : ''}<span>Copiar Rúbrica a Sheets (${this.escapeHTML(activeSubject)})</span>
                        </button>
                        <button type="button" role="menuitem" onclick="ui.teacherEvalMoreMenuOpen=false; ui.render(); ui.exportRubricDefinitionCSV('${this.escapeJsArg(activeSubject)}');" class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold text-cyan-200 hover:bg-slate-800 flex items-center gap-2 transition-colors">
                            ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4') : ''}<span>Descargar Rúbrica CSV (${this.escapeHTML(activeSubject)})</span>
                        </button>
                        <div class="border-t border-slate-800 my-1"></div>
                        <button type="button" role="menuitem" onclick="ui.teacherEvalMoreMenuOpen=false; ui.teacherEvalSubView='CARDS'; ui.toggleTeacherPhaseGuide();" class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold text-mars-yellow hover:bg-slate-800 flex items-center gap-2 transition-colors">
                            ${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4') : ''}<span>${this.teacherPhaseGuideExpanded ? 'Ocultar Guía de Fases' : 'Guía de Fases'}</span>
                        </button>
                        <button type="button" role="menuitem" onclick="ui.teacherEvalMoreMenuOpen=false; ui.teacherEvalSubView='CARDS'; ui.teacherRubricBoxOpen = !ui.teacherRubricBoxOpen; ui.render();" class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold text-mars-cyan hover:bg-slate-800 flex items-center gap-2 transition-colors">
                            ${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4') : ''}<span>${this.teacherRubricBoxOpen ? 'Ocultar Rúbrica Drive' : 'Rúbrica General Drive'}</span>
                        </button>
                        <button type="button" role="menuitem" onclick="ui.teacherEvalMoreMenuOpen=false; ui.render(); ui.printTeacherCheatSheetPDF('${this.escapeJsArg(activeSubject)}');" class="w-full min-h-[44px] px-3 py-2 text-left text-xs font-bold text-cyan-200 hover:bg-slate-800 flex items-center gap-2 transition-colors">
                            ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4') : ''}<span>Chuleta ${this.escapeHTML(activeSubject)} (PDF A4)</span>
                        </button>
                    </div>` : ''}
                </div>`}
            </div>`;
        }
        adminHtml += `</div>`;

        if ((isCoord && this.coordEvalView === 'ACTA') || (!isCoord && (this.teacherEvalSubView || 'CARDS') === 'ACTA')) {
            const actaCids = Object.keys(state.data.companies || {})
                .filter(cid => {
                    const coItem = state.data.companies[cid];
                    if (!coItem) return false;
                    if (this.evalClassFilter === 'ALL') return !(coItem.isTestCompany || coItem.classGroup === 'TEST');
                    return (coItem.classGroup || 'A') === this.evalClassFilter;
                })
                .sort((a, b) => {
                    const ca = state.data.companies[a], cb = state.data.companies[b];
                    const cmp = String(ca?.classGroup || 'A').localeCompare(String(cb?.classGroup || 'A'));
                    return cmp !== 0 ? cmp : String(ca?.name || a).localeCompare(String(cb?.name || b));
                });
            const onlyIncActa = Boolean(this.actaOnlyIncomplete);
            const subOrder = ['FYQ','LYE','LEN','ECO','MAT','ING'];
            const actaRowsData = actaCids.map(cid => {
                const co = state.data.companies[cid];
                const g = co.grades || {};
                const stats = this.computeCompanyActaEvalStats(co, weights);
                return {
                    cid,
                    co,
                    g,
                    weightedTotal: stats.weightedTotal,
                    evaluatedWeight: stats.evaluatedWeight,
                    pctEval: stats.pctEval,
                    pctEvalLabel: stats.pctEvalLabel,
                    isComplete: stats.isComplete
                };
            });
            const completeCount = actaRowsData.filter(r => r.isComplete).length;
            const visibleActaRows = onlyIncActa ? actaRowsData.filter(r => !r.isComplete) : actaRowsData;

            adminHtml += `
            <div class="terminal-border bg-mars-card p-4 w-full overflow-hidden">
                <div class="mb-3 flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-mars-border pb-2.5 gap-2">
                    <div>
                        <h4 class="font-orbitron text-mars-yellow text-xs uppercase tracking-widest">Matriz Oficial de Calificaciones Ponderadas · <span class="text-emerald-300">${completeCount}/${actaRowsData.length} al 100%</span></h4>
                        <p class="text-xs text-slate-300 mt-0.5">${['FYQ','LYE','LEN','ECO','MAT','ING'].map(s => `${Math.round((weights[s]||0)*100)}% ${s}`).join(' + ')} · ${isCoord ? 'Pulsa cualquier celda para calificar esa materia.' : (activeSubject === 'BIO' ? 'Consulta transversal de solo lectura del Acta General (100%).' : `Consulta transversal de solo lectura · Pulsa tu materia (${this.escapeHTML(activeSubject)}) para calificar.`)}</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 shrink-0">
                        <button type="button" onclick="ui.exportClassProgressReportsPDF()" class="min-h-[44px] lg:min-h-[36px] px-3 py-1 text-xs font-mono font-bold uppercase rounded border bg-emerald-950/70 text-emerald-200 border-emerald-500/60 hover:bg-emerald-400 hover:text-black transition-colors" title="Descargar boletines de notas A4 de toda la clase">
                            📄 Boletines Clase (PDF)
                        </button>
                        <button type="button" onclick="ui.actaOnlyIncomplete = !ui.actaOnlyIncomplete; ui.render();" class="min-h-[44px] lg:min-h-[36px] px-3 py-1 text-xs font-mono font-bold uppercase rounded border shrink-0 ${onlyIncActa ? 'bg-amber-400 text-black border-amber-400' : 'bg-black text-amber-300 border-amber-500/50 hover:bg-amber-950'}">
                            🔍 Solo incompletas (${actaRowsData.length - completeCount})
                        </button>
                    </div>
                </div>
                <p class="sm:hidden text-[11px] font-mono text-slate-400 mb-1">↔ Desliza horizontalmente para ver todas las asignaturas</p>
                <div class="overflow-x-auto max-h-[calc(100dvh-240px)] min-h-[200px] overflow-y-auto w-full">
                    <table class="w-full text-left text-xs whitespace-nowrap min-w-max border-separate border-spacing-0">
                        <thead class="text-slate-300 uppercase sticky top-0 bg-slate-900 z-20">
                            <tr>
                                <th class="py-2.5 px-2 sticky top-0 left-0 bg-slate-900 z-30 border-r border-b border-mars-border">Startups</th>
                                ${subOrder.map(s => `<th class="pr-3 sticky top-0 bg-slate-900 z-20 border-b border-mars-border">${s} <span class="text-mars-cyan">(${Math.round((weights[s] || 0) * 100)}%)</span></th>`).join('')}
                                <th class="pr-3 text-slate-300 sticky top-0 bg-slate-900 z-20 border-b border-mars-border">% Eval.</th>
                                <th class="pr-3 text-mars-yellow sticky top-0 bg-slate-900 z-20 border-b border-mars-border">Nota Global (sobre 10)</th>
                                <th class="pr-2 text-right text-emerald-300 sticky top-0 bg-slate-900 z-20 border-b border-mars-border">Boletín</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${visibleActaRows.map(({ cid, co, g, weightedTotal, evaluatedWeight, pctEval, pctEvalLabel }) => {
                                const cellsHtml = subOrder.map(s => {
                                    const hasGrade = g[s] && g[s].final !== null && g[s].final !== undefined;
                                    const val = hasGrade ? Number(g[s].final) : null;
                                    if (isCoord) {
                                        return `<td class="py-1.5 font-mono pr-2"><button type="button" onclick="ui.coordEvalView='${s}'; ui.goToCompanyEval('${this.escapeJsArg(cid)}')" class="min-h-[44px] lg:min-h-[36px] px-2 py-0.5 rounded hover:bg-slate-800 transition-colors ${val!==null?'text-mars-cyan font-bold':'text-slate-400'}" title="Abrir ${s} de ${this.escapeAttr(co.name)}">${val!==null ? val.toFixed(2) : '--'}</button></td>`;
                                    }
                                    if (s === activeSubject) {
                                        return `<td class="py-1.5 font-mono pr-2"><button type="button" onclick="ui.teacherEvalSubView='CARDS'; ui.goToCompanyEval('${this.escapeJsArg(cid)}')" class="min-h-[44px] lg:min-h-[36px] px-2 py-0.5 rounded hover:bg-slate-800 border border-mars-cyan/40 transition-colors ${val!==null?'text-mars-cyan font-bold':'text-slate-300'}" title="Calificar ${s} de ${this.escapeAttr(co.name)}">${val!==null ? val.toFixed(2) : '--'}</button></td>`;
                                    }
                                    return `<td class="py-1.5 font-mono pr-2"><span class="inline-flex items-center min-h-[44px] lg:min-h-[36px] px-2 py-0.5 ${val!==null?'text-slate-200 font-bold':'text-slate-500'}" title="${s}: solo lectura">${val!==null ? val.toFixed(2) : '--'}</span></td>`;
                                }).join('');
                                const finalDisplay = evaluatedWeight > 0 ? weightedTotal.toFixed(2) : '-';
                                const partialAvg = (evaluatedWeight > 0 && evaluatedWeight < 0.999) ? ` <span class="text-[10px] text-slate-400 font-normal">(${(weightedTotal / evaluatedWeight).toFixed(2)} media)</span>` : '';
                                const startupClickJs = isCoord
                                    ? `ui.coordEvalView='FYQ'; ui.goToCompanyEval('${this.escapeJsArg(cid)}')`
                                    : `ui.teacherEvalSubView='CARDS'; ui.goToCompanyEval('${this.escapeJsArg(cid)}')`;
                                const startupNameCellHtml = (activeSubject === 'BIO')
                                    ? `<span class="inline-flex items-center min-h-[44px] lg:min-h-[36px] text-white max-w-[135px] sm:max-w-[240px] truncate align-middle" title="${this.escapeAttr(co.name)}">${this.escapeHTML(co.name)} <span class="text-slate-400 font-mono text-[10px] ml-1">${this.escapeHTML(co.classGroup)}</span></span>`
                                    : `<button type="button" onclick="${startupClickJs}" class="min-h-[44px] lg:min-h-[36px] text-mars-cyan hover:text-white transition-colors underline decoration-mars-cyan/50 decoration-dashed underline-offset-4 max-w-[135px] sm:max-w-[240px] truncate inline-flex items-center align-middle" title="Evaluar ${this.escapeHTML(co.name)}">${this.escapeHTML(co.name)} <span class="text-slate-400 font-mono text-[10px] ml-1">${this.escapeHTML(co.classGroup)}</span></button>`;
                                return `
                                <tr class="border-b border-mars-border/30 hover:bg-mars-cyan/5">
                                    <td class="py-1.5 px-2 font-orbitron text-white font-bold sticky left-0 bg-slate-950 z-10 border-r border-mars-border/60">${startupNameCellHtml}</td>${cellsHtml}
                                    <td class="py-2 font-mono pr-3 text-xs">
                                        <div class="flex items-center gap-2">
                                            <div class="w-12 bg-black h-1.5 rounded-sm overflow-hidden border border-slate-700 shrink-0">
                                                <div class="${pctEval === 100 ? 'bg-mars-green' : 'bg-mars-cyan'} h-full transition-all" style="width: ${pctEval}%"></div>
                                            </div>
                                            <span class="${pctEval === 100 ? 'text-mars-green font-bold' : 'text-slate-300'}">${pctEvalLabel}</span>
                                        </div>
                                    </td>
                                    <td class="py-2 font-mono pr-3 text-mars-yellow font-black text-sm">${finalDisplay}${partialAvg}</td>
                                    <td class="py-1.5 pr-2 text-right">
                                        <button type="button" onclick="ui.exportCompanyProgressReportPDF('${this.escapeJsArg(cid)}')" class="min-h-[44px] lg:min-h-[36px] px-2.5 py-1 bg-emerald-950/70 hover:bg-emerald-400 text-emerald-200 hover:text-black border border-emerald-500/50 text-[11px] font-mono font-bold uppercase rounded transition-colors" title="Descargar boletín de notas de ${this.escapeAttr(co.name)}">
                                            📄 Boletín
                                        </button>
                                    </td>
                                </tr>`;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            </div>`;
        } else if(isCoord && this.coordEvalView === 'ARCHIVE') {
            const docCols = [
                { key: 'preliminaryReport', label: 'FYQ 1: Prelim' },
                { key: 'hoja_taller_fyq', label: 'FYQ 2: Hoja Taller' },
                { key: 'technicalReport', label: 'FYQ 3: Inf. Técnico' },
                { key: 'flightDiary_f2', label: 'FYQ 5A: Diario F2' },
                { key: 'flightDiary_f3', label: 'FYQ 5B: Diario F3' },
                { key: 'brandIdentity_dec', label: 'LYE 1A: Marca Dic' },
                { key: 'brandIdentity_apr', label: 'LYE 1B: Marca Abr' },
                { key: 'businessModelDoc', label: 'LYE 2: Bus. Model' },
                { key: 'businessModelCanvas', label: 'LYE 3: Canvas' },
                { key: 'decisionDiary_dec', label: 'LYE 4A: Diario Dic' },
                { key: 'decisionDiary_apr', label: 'LYE 4B: Diario Abr' },
                { key: 'investorDossier', label: 'LEN: Dossier Inv.' },
                { key: 'lenPressRelease', label: 'LEN: Nota prensa' },
                { key: 'lenAd', label: 'LEN: Anuncio' },
                { key: 'lenReportage', label: 'LEN: Reportaje' },
                { key: 'lenNews', label: 'LEN: Noticia' },
                { key: 'budgetInitial', label: 'ECO: Pres. inicial' },
                { key: 'budgetPostProto', label: 'ECO: Libro FII' },
                { key: 'balanceSheet', label: 'ECO: Libro FIII' },
                { key: 'incomeStatement', label: 'ECO: Análisis ECO' },
                { key: 'goniometerEvidence', label: 'MAT 1: Gonióm.' },
                { key: 'mathReportDist', label: 'MAT 2: Dist. Base' },
                { key: 'mathReportTwoPoints', label: 'MAT 3: 2 Puntos' },
                { key: 'mathReportFinal', label: 'MAT 4: Inf. Final' }
            ];

            const filteredCos = Object.keys(state.data.companies)
                .filter(cid => {
                    const coItem = state.data.companies[cid];
                    if (!coItem) return false;
                    if (this.evalClassFilter === 'ALL') return !(coItem.isTestCompany || coItem.classGroup === 'TEST');
                    return (coItem.classGroup || 'A') === this.evalClassFilter;
                });
            const totalPossible = filteredCos.length * docCols.length;
            let totalDelivered = 0;
            filteredCos.forEach(cid => {
                const co = state.data.companies[cid];
                const d = co?.deliverables || {};
                const prs = co?.pressReleases || {};
                const hasAnyPr = ['I','II','III','IV'].some(ph => Boolean(prs[ph]?.driveUrl && prs[ph]?.status !== 'RETURNED' && prs[ph]?.status !== 'RETURNED_BY_TEACHER'));
                const isDocDone = doc => Boolean(doc && (typeof doc === 'string' || (doc.status || 'DELIVERED_TO_TEACHER') === 'DELIVERED_TO_TEACHER'));
                totalDelivered += docCols.filter(col => col.isPress ? hasAnyPr : isDocDone(d[col.key])).length;
            });
            const pctGlobal = totalPossible > 0 ? Math.round((totalDelivered / totalPossible) * 100) : 0;

            adminHtml += `
            <div class="terminal-border bg-mars-card p-6 w-full overflow-hidden">
                <div class="mb-4 border-b border-mars-border pb-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <div>
                        <h4 class="font-orbitron text-mars-cyan text-xs uppercase tracking-widest">Auditoría del Archivo Documental Central (${docCols.length} Entregables Oficiales Drive)</h4>
                        <p class="text-xs text-slate-300 uppercase mt-0.5">Control de subida de enlaces en Google Drive (Desliza horizontalmente ➔)</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="text-xs bg-black border border-mars-cyan/60 px-3 py-1.5 text-mars-cyan font-mono font-bold">
                            Recibidos: <strong class="text-white">${totalDelivered}/${totalPossible}</strong> (${pctGlobal}%)
                        </span>
                        <button type="button" onclick="ui.toggleArchiveFilterPending()" class="min-h-[44px] px-3 py-1.5 text-xs font-bold uppercase transition-all rounded-sm ${this.archiveFilterPending ? 'bg-mars-yellow text-black shadow-sm font-black' : 'bg-slate-900 text-slate-300 border border-slate-700 hover:text-white'}">
                            ${this.archiveFilterPending ? '⚡ Mostrando: Solo Incompletos' : '🔍 Filtrar: Solo Incompletos'}
                        </button>
                    </div>
                </div>
                ${this.renderClassSnapshotBar(null)}
                <p class="sm:hidden text-[11px] font-mono text-slate-400 mb-1">↔ Desliza horizontalmente para ver todas las columnas</p>
                <div class="overflow-x-auto max-h-[65dvh] sm:max-h-[560px] overflow-y-auto w-full">
                    <table class="w-full text-left text-xs whitespace-nowrap min-w-max border-separate border-spacing-0">
                        <thead class="text-slate-300 uppercase sticky top-0 bg-slate-900 z-20">
                            <tr>
                                <th class="py-3 px-2 sticky top-0 left-0 bg-slate-900 z-30 border-r border-b border-mars-border">Empresa</th>
                                <th class="py-3 px-2 text-center sticky top-0 bg-slate-900 z-20 border-b border-mars-border">Progreso</th>
                                ${docCols.map(col => `<th class="py-3 px-2 text-center sticky top-0 bg-slate-900 z-20 border-b border-mars-border"><div class="flex flex-col items-center gap-1"><span>${col.label}</span><button type="button" onclick="ui.exportClassDeliverableSnapshotPDF('${this.escapeJsArg(col.key)}')" title="Sacar Foto PDF de ${this.escapeAttr(col.label)}" class="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1 px-2 py-0.5 text-[10px] bg-slate-950 border border-mars-cyan/40 text-mars-cyan hover:bg-mars-cyan hover:text-black rounded font-mono font-bold">${typeof marsIcon === 'function' ? marsIcon('image', 'w-4 h-4 shrink-0') : ''} Foto</button></div></th>`).join('')}
                                <th class="py-3 px-2 text-center sticky top-0 bg-slate-900 z-20 border-b border-mars-border">IA Prompts</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${filteredCos
                                .filter(cid => {
                                    if (!this.archiveFilterPending) return true;
                                    const co = state.data.companies[cid];
                                    const d = co?.deliverables || {};
                                    const prs = co?.pressReleases || {};
                                    const hasAnyPr = ['I','II','III','IV'].some(ph => Boolean(prs[ph]?.driveUrl && prs[ph]?.status !== 'RETURNED' && prs[ph]?.status !== 'RETURNED_BY_TEACHER'));
                                    const isDocDone = doc => Boolean(doc && (typeof doc === 'string' || (doc.status || 'DELIVERED_TO_TEACHER') === 'DELIVERED_TO_TEACHER'));
                                    const deliveredTotal = docCols.filter(col => col.isPress ? hasAnyPr : isDocDone(d[col.key])).length;
                                    return deliveredTotal < docCols.length;
                                })
                                .map(cid => {
                                const co = state.data.companies[cid];
                                const d = co.deliverables || {}; 
                                const prs = co.pressReleases || {};
                                const hasAnyPr = ['I','II','III','IV'].some(ph => Boolean(prs[ph]?.driveUrl && prs[ph]?.status !== 'RETURNED' && prs[ph]?.status !== 'RETURNED_BY_TEACHER'));
                                const aiCount = (co.aiPrompts||[]).filter(p=>p.status==='APROBADO').length;
                                const isDocDone = doc => Boolean(doc && (typeof doc === 'string' || (doc.status || 'DELIVERED_TO_TEACHER') === 'DELIVERED_TO_TEACHER'));
                                const deliveredTotal = docCols.filter(col => col.isPress ? hasAnyPr : isDocDone(d[col.key])).length;
                                
                                const dLink = (doc, colKey, colObj) => {
                                    if (colObj?.isPress) {
                                        const prPublished = ['I','II','III','IV'].filter(ph => prs[ph]?.driveUrl && prs[ph]?.status !== 'RETURNED' && prs[ph]?.status !== 'RETURNED_BY_TEACHER');
                                        if (prPublished.length > 0) {
                                            const prLinks = prPublished.map(ph => {
                                                const prUrlRaw = prs[ph].driveUrl;
                                                const prSafe = (typeof this.sanitizeDriveUrl === 'function') ? this.sanitizeDriveUrl(prUrlRaw) : encodeURI(String(prUrlRaw)).replace(/"/g, '&quot;');
                                                const prPdf = this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(prUrlRaw, true) : '';
                                                return `<div class="inline-flex items-center gap-1"><a href="${prSafe}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-2 py-1 bg-mars-cyan/15 text-mars-cyan border border-mars-cyan/60 hover:bg-mars-cyan hover:text-black text-[10px] font-mono font-bold">F.${ph} ↗</a>${prPdf}</div>`;
                                            }).join('');
                                            return `<div class="flex flex-col items-center gap-1"><span class="text-[10px] font-mono text-mars-cyan font-bold">📰 ${prPublished.length}/4</span><div class="flex flex-wrap justify-center gap-1">${prLinks}</div></div>`;
                                        }
                                        return `<div class="flex flex-col items-center gap-1"><span class="min-h-[44px] flex items-center justify-center text-slate-500 border border-slate-800 px-2 py-1 text-center font-mono">0/4</span></div>`;
                                    }
                                    const tplRaw = this.getDeliverableTemplateUrl ? this.getDeliverableTemplateUrl(colKey) : (state.data.config?.deliverableSchedule?.[colKey]?.guideDocUrl || '');
                                    const tplView = (tplRaw && this.isDocsEditorUrl && this.isDocsEditorUrl(tplRaw)) ? this.getGoogleViewUrl(tplRaw) : tplRaw;
                                    const templateBadge = tplView ? `<a href="${(typeof this.sanitizeDriveUrl === 'function' ? this.sanitizeDriveUrl(tplView) : encodeURI(tplView).replace(/"/g, '&quot;')) || '#'}" target="_blank" rel="noopener noreferrer" class="text-[10px] text-mars-cyan inline-flex items-center gap-1 hover:underline" title="Ver Plantilla Docente">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} Plantilla ↗</a>` : '';
                                    if (doc) {
                                        const docUrlRaw = (typeof doc === 'string') ? doc : (doc.driveUrl || doc.url || doc.dataUrl || '#');
                                        const docUrl = (docUrlRaw !== '#' && typeof this.sanitizeDriveUrl === 'function') ? this.sanitizeDriveUrl(docUrlRaw) : encodeURI(String(docUrlRaw)).replace(/"/g, '&quot;');
                                        const st = (typeof doc === 'string') ? 'DELIVERED_TO_TEACHER' : (doc.status || 'DELIVERED_TO_TEACHER');
                                        let badgeCls = 'bg-mars-green/15 text-mars-green border border-mars-green hover:bg-mars-green hover:text-black';
                                        let badgeTxt = (typeof doc === 'string' || doc.type === 'link' || doc.driveUrl || doc.url) ? '🔗 LINK' : '📁 FILE';
                                        if (st === 'SUBMITTED_TO_CEO') {
                                            badgeCls = 'bg-amber-950/60 text-amber-300 border border-amber-500/60 hover:bg-amber-400 hover:text-black';
                                            badgeTxt = '⏳ En CEO';
                                        } else if (st === 'DELIVERED_TO_TEACHER' && doc.autoEscalatedByDeadline) {
                                            badgeCls = 'bg-amber-950/70 text-amber-300 border border-amber-400 hover:bg-amber-400 hover:text-black';
                                            badgeTxt = '⚡ Plazo';
                                        } else if (st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO') {
                                            badgeCls = 'bg-red-950/60 text-red-300 border border-red-500/60 hover:bg-red-500 hover:text-white';
                                            badgeTxt = '↩️ En subsanación';
                                        } else if (st === 'EN_TALLER_OPERARIO') {
                                            badgeCls = 'bg-slate-900/90 text-cyan-300 border border-slate-700 hover:bg-mars-cyan hover:text-black';
                                            badgeTxt = '⚙️ Taller';
                                        } else if (st === 'DRAFT_TECNICO') {
                                            badgeCls = 'bg-slate-900 text-slate-300 border border-slate-600 hover:border-mars-cyan';
                                            badgeTxt = '📝 Borrador';
                                        }
                                        const pdfCompact = this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(docUrlRaw, true) : '';
                                        return `<div class="flex flex-col items-center gap-1"><div class="flex items-center gap-1"><a href="${docUrl || '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] flex items-center justify-center ${badgeCls} px-2 py-1 font-bold transition-colors text-center text-[11px]">${badgeTxt}</a>${pdfCompact}</div>${templateBadge}</div>`;
                                    }
                                    return `<div class="flex flex-col items-center gap-1"><span class="min-h-[44px] flex items-center justify-center text-slate-400 border border-slate-800 px-2 py-1 text-center">--</span>${templateBadge}</div>`;
                                };
                                
                                const aLink = aiCount > 0 
                                    ? `<span class="text-mars-cyan font-bold bg-mars-cyan/10 border border-mars-cyan px-2 py-1 block text-center">✓ ${aiCount}</span>` 
                                    : `<span class="text-slate-400 border border-slate-800 px-2 py-1 block text-center">0</span>`;

                                return `
                                <tr class="border-b border-mars-border/30 hover:bg-slate-900/50">
                                    <td class="py-2.5 px-2 font-orbitron text-white font-bold sticky left-0 bg-slate-950 font-orbitron font-bold text-white z-10 border-r border-mars-border/60 max-w-[220px] truncate" title="${this.escapeHTML(co.name)}">${this.escapeHTML(co.name)} [${this.escapeHTML(co.classGroup)}]</td>
                                    <td class="py-2.5 px-2 font-mono font-bold text-center text-mars-yellow">${deliveredTotal}/${docCols.length}</td>${docCols.map(col => `<td class="py-2.5 px-1.5">${dLink(d[col.key], col.key, col)}</td>`).join('')}
                                    <td class="py-2.5 px-1.5">${aLink}</td>
                                </tr>`;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            </div>`;

        } else if(activeSubject) {
            const config = RUBRIC_CONFIG[activeSubject];
            if (!config) {
                adminHtml += `
                <div class="terminal-border bg-mars-card p-6 border-l-4 border-l-mars-cyan text-xs space-y-2">
                    <h4 class="font-orbitron font-bold text-mars-cyan uppercase">Perfil docente sin rúbrica curricular asignada (${this.escapeHTML(activeSubject)})</h4>
                    <p class="text-slate-300 font-sans">Las materias evaluadoras del Acta General (100%) son FYQ, LYE, LEN, ECO, MAT e ING.</p>
                </div>`;
                return adminHtml;
            }
            const subWeightPct = Math.round((weights[activeSubject] || 0) * 100);
            const curPhase = (typeof this.getCurrentPhaseKey === 'function' ? this.getCurrentPhaseKey() : 'I');

            // 1. Asistente Docente Inteligente ("¿Qué me toca hacer hoy?")
            if (!isCoord && (this.teacherEvalSubView || 'CARDS') === 'TABLE') {
                adminHtml += this.renderSubjectDeliverablesTable(activeSubject);
                return adminHtml;
            }

            // 1B. Barra de Rúbrica General de la Asignatura (Drive) — visible en Coord o al abrirla desde el menú
            if (isCoord || this.teacherRubricBoxOpen) {
                const subRubricUrl = this.getSubjectRubricUrl ? this.getSubjectRubricUrl(activeSubject) : '';
                const canEditSubRubric = isCoord || (state.user?.admin && (state.user.role === activeSubject || state.user.role === 'DOCENTE'));
                const safeSubHref = subRubricUrl ? (typeof this.sanitizeDriveUrl === 'function' ? this.sanitizeDriveUrl(this.isDocsEditorUrl && this.isDocsEditorUrl(subRubricUrl) ? this.getGoogleViewUrl(subRubricUrl) : subRubricUrl) : encodeURI(this.isDocsEditorUrl && this.isDocsEditorUrl(subRubricUrl) ? this.getGoogleViewUrl(subRubricUrl) : subRubricUrl).replace(/"/g, '&quot;')) : '';
                adminHtml += `
                <details ${!isCoord ? 'open' : ''} class="terminal-border bg-slate-950/90 mb-3">
                    <summary class="min-h-[44px] px-4 py-2 cursor-pointer text-xs font-mono text-mars-cyan font-bold uppercase flex items-center justify-between gap-2 select-none">
                        <span>📋 Rúbrica General de ${this.escapeHTML(activeSubject)} (Drive) ${subRubricUrl ? '<span class="ml-1.5 text-mars-green">[✓ Activa]</span>' : '<span class="ml-1.5 text-slate-400">[Sin configurar]</span>'}</span>
                        <span class="text-slate-400 text-[11px]">▼ Configurar / Abrir</span>
                    </summary>
                    <div class="p-3.5 pt-2.5 border-t border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <input aria-label="Enlace de la rúbrica oficial en Google Docs" type="url" id="subject-rubric-url-${this.escapeAttr(activeSubject)}" value="${this.escapeAttr(subRubricUrl)}" ${canEditSubRubric ? '' : 'disabled'} placeholder="https://docs.google.com/document/d/... (Rúbrica oficial de ${this.escapeAttr(activeSubject)})" class="min-h-[44px] flex-1 bg-black border border-slate-700 p-2 text-xs text-mars-green font-mono outline-none focus:border-mars-cyan rounded">
                        <div class="flex items-center gap-2 shrink-0 flex-wrap">
                            ${canEditSubRubric ? `<button type="button" onclick="ui.saveSubjectRubric('${this.escapeJsArg(activeSubject)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-cyan text-black px-3.5 py-2 text-xs font-black uppercase rounded hover:bg-white">${typeof marsIcon === 'function' ? marsIcon('save', 'w-4 h-4 shrink-0') : ''} Guardar</button>` : ''}
                            ${safeSubHref ? `<a href="${safeSubHref}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 bg-mars-pink/15 border border-mars-pink/60 text-mars-pink-soft px-3.5 py-2 text-xs font-bold uppercase rounded hover:bg-mars-pink hover:text-white">${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4 shrink-0') : ''} Abrir ↗</a>` : ''}
                            ${(canEditSubRubric && subRubricUrl) ? `<button type="button" onclick="ui.clearSubjectRubric('${this.escapeJsArg(activeSubject)}')" class="min-h-[44px] min-w-[44px] inline-flex items-center justify-center bg-red-950/50 border border-red-500/60 text-red-300 px-3 py-2 text-xs font-bold uppercase rounded hover:bg-red-800" aria-label="Eliminar rúbrica de asignatura">${typeof marsIcon === 'function' ? marsIcon('trash', 'w-4 h-4 shrink-0') : ''}</button>` : ''}
                        </div>
                    </div>
                </details>`;
            }

            // 2. Guía Visual Desplegable de las 5 Fases
            adminHtml += this.renderTeacherPhaseGuide(activeSubject, curPhase);

            // 3. Selector Visual de Startups (plegable cuando ya hay una startup abierta para ahorrar scroll)
            const hasSel = Boolean(this.evalSelectedCo && state.data.companies?.[this.evalSelectedCo]);
            const selCardInner = `
                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-3 border-b border-slate-800 pb-2.5">
                    <div>
                        <h4 class="font-orbitron text-xs sm:text-sm font-bold text-white uppercase tracking-wider">
                            🎯 Selección de Startups a Evaluar
                        </h4>
                    </div>
                    <div class="flex items-center gap-2 w-full sm:w-auto">
                        <label for="eval-co-select" class="sr-only">Buscador Rápido de Startup</label>
                        <select id="eval-co-select" onchange="ui.selectEvalCo(this.value)" class="min-h-[44px] lg:min-h-[34px] w-full sm:w-auto bg-slate-900 border border-mars-border text-white text-xs p-2 uppercase font-bold outline-none focus:border-mars-cyan">
                            <option value="">-- Buscar por Nombre --</option>
                            ${Object.keys(state.data.companies)
                                .filter(cid => {
                                    const cItem = state.data.companies[cid];
                                    if (!cItem) return false;
                                    if (this.evalClassFilter === 'ALL') return !(cItem.isTestCompany || cItem.classGroup === 'TEST');
                                    return (cItem.classGroup || 'A') === this.evalClassFilter;
                                })
                                .map(cid => `<option value="${this.escapeHTML(cid)}" ${this.evalSelectedCo===cid?'selected':''}>${this.escapeHTML(state.data.companies[cid].name)} [Clase ${this.escapeHTML(state.data.companies[cid].classGroup || 'A')}]</option>`).join('')}
                        </select>
                    </div>
                </div>
                ${this.renderSubjectDeliverableSelector(activeSubject, this.evalClassFilter)}
                ${this.renderClassStartupCards(activeSubject, this.evalClassFilter)}
            `;
            adminHtml += hasSel
                ? `<details class="terminal-border bg-mars-card mb-3"><summary class="min-h-[44px] px-4 py-2.5 cursor-pointer text-xs font-mono text-mars-cyan font-bold uppercase flex items-center justify-between select-none"><span class="inline-flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('target', 'w-4 h-4 shrink-0') : ''} Cambiar de empresa (lista de startups)</span><span class="text-slate-400">▼ Desplegar</span></summary><div class="p-4 pt-2 border-t border-slate-800">${selCardInner}</div></details>`
                : `<div class="terminal-border bg-mars-card p-4 mb-4">${selCardInner}</div>${this.renderClassSnapshotBar(activeSubject)}`;

            if (this.evalSelectedCo && !state.data.companies?.[this.evalSelectedCo]) {
                this.evalSelectedCo = '';
            }
            if(!this.evalSelectedCo) {
                adminHtml += `
                <div class="terminal-border bg-black/40 border border-slate-800 border-dashed p-8 text-center rounded">
                    <p class="text-sm font-orbitron text-mars-cyan uppercase tracking-wider mb-2">
                        👆 Pulsa sobre cualquier startup de la cuadrícula superior para evaluar
                    </p>
                    <p class="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                        Podrás calificar los criterios correspondientes a la fase actual y consultar las evidencias oficiales de Google Drive en tiempo real.
                    </p>
                </div>`;
            } else {
                const co = state.data.companies[this.evalSelectedCo];
                const pastGrade = (co.grades && co.grades[activeSubject]) ? co.grades[activeSubject] : { scores: {}, feedback: '' };
                const evalDraftKey = `${this.evalSelectedCo}:${activeSubject}`;
                const activeEvalDraft = this._evalDrafts?.[evalDraftKey] || null;
                const displayScores = activeEvalDraft ? activeEvalDraft.scores : (pastGrade.scores || {});
                const displayFeedback = activeEvalDraft ? activeEvalDraft.feedback : (pastGrade.feedback || '');
                const docs = co.deliverables || {};
                const validCritOpts = this.getSubjectDeliverableFilterOptions(activeSubject);
                const focusedCritId = validCritOpts.some(o => o.id === this.evalSelectedCriterion) ? this.evalSelectedCriterion : 'ALL';
                if (this.evalSelectedCriterion !== focusedCritId) this.evalSelectedCriterion = focusedCritId;
                const critDocMapAll = this.getEvalCritDocMap(activeSubject);
                const focusedDocKey = focusedCritId !== 'ALL' ? (critDocMapAll[focusedCritId] || null) : null;

                let evidenceHtml = `<h4 class="font-orbitron text-mars-cyan text-xs uppercase mb-4 tracking-widest border-b border-mars-border pb-2">Evidencias Adjuntas (${this.escapeHTML(activeSubject)})</h4>`;
                const docBadgeLabels = {
                    preliminaryReport: '1. Hoja Registro Preliminar (Dic)',
                    hoja_taller_fyq: '2. Hoja Oficial de Taller, BOM y Calidad',
                    technicalReport: '3. Informe Técnico Final (Abr)',
                    flightDiary_f2: '5A. Diario de Vuelo (Fase II)',
                    flightDiary_f3: '5B. Diario de Vuelo (Fase III)',
                    budgetInitial: 'Presupuesto inicial (25% - Fase I)',
                    budgetPostProto: 'Libro de registro de ingresos y gastos FII (25% - Fase II)',
                    balanceSheet: 'Libro de registro de ingresos y gastos FIII (25% - Fase III)',
                    incomeStatement: 'Análisis y reflexión económica (25% - Fase IV)',
                    brandIdentity_dec: '1A. Identidad y Misión (Diciembre)',
                    brandIdentity_apr: '1B. Identidad y Misión (Abril)',
                    businessModelDoc: '2. Business Model Escrito',
                    businessModelCanvas: '3. Business Model Canvas',
                    decisionDiary_dec: '4A. Diario Decisiones e IA (Diciembre)',
                    decisionDiary_apr: '4B. Diario Decisiones e IA (Abril)',
                    investorDossier: '1. Dossier para Inversores (Argumentativo) (40% LEN)',
                    goniometerEvidence: '1. Elaboración de Goniómetro/s (25%)',
                    mathReportDist: '2. Informe Distancia Conocida (25%)',
                    mathReportTwoPoints: '3. Informe Dos Mediciones (25%)',
                    mathReportFinal: '4. Informe Técnico Final (25%)'
                };

                let allEvidenceHtml = '';
                if (activeSubject === 'FYQ') {
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.preliminaryReport, docs.preliminaryReport, false, this.evalSelectedCo, 'preliminaryReport');
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.hoja_taller_fyq, docs.hoja_taller_fyq, false, this.evalSelectedCo, 'hoja_taller_fyq');
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.technicalReport, docs.technicalReport, false, this.evalSelectedCo, 'technicalReport');
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.flightDiary_f2, docs.flightDiary_f2, false, this.evalSelectedCo, 'flightDiary_f2');
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.flightDiary_f3, docs.flightDiary_f3, false, this.evalSelectedCo, 'flightDiary_f3');
                    if(co.flightTests && co.flightTests.length > 0) {
                        const verifiedF2 = co.flightTests.filter(x => x && x.verified && String(x.phase || 'II').toUpperCase() === 'II').length;
                        const verifiedF3 = co.flightTests.filter(x => x && x.verified && String(x.phase || 'II').toUpperCase() === 'III').length;
                        allEvidenceHtml += `<div class="mt-4 bg-black p-3 border border-slate-800"><div class="flex flex-wrap justify-between items-center gap-2 mb-2"><span class="text-mars-yellow text-xs font-bold uppercase">Ensayos en Banco de Pruebas:</span><span class="text-[11px] font-mono text-slate-300">Verificados: <strong class="text-mars-cyan">F2 ${verifiedF2}/10</strong> · <strong class="text-mars-pink-soft">F3 ${verifiedF3}/6</strong></span></div><div class="text-xs space-y-2 max-h-64 overflow-y-auto">`;
                        const bomCostFyq = (typeof state !== 'undefined' && typeof state.calculateBomCost === 'function')
                            ? state.calculateBomCost(co)
                            : 0;
                        co.flightTests.forEach(f => {
                            const h_mm = (f.verified && f.heightVerifiedMm != null) ? Number(f.heightVerifiedMm) : (f.heightMm !== undefined ? f.heightMm : (f.heightM * 1000));
                            const cDecl = !isNaN(Number(f.costEurV)) ? Number(f.costEurV) : 0;
                            const verCost = Number(f.costVerifiedEurV) || 0;
                            const cEff = f.verified ? (verCost > 0 ? verCost : Math.max(cDecl, bomCostFyq)) : Math.max(cDecl, bomCostFyq);
                            const eShow = cEff > 0 ? (h_mm / cEff) : (Number(f.efficiency) || 0);
                            const vUrl = typeof f.videoUrl === 'string' ? f.videoUrl.trim() : '';
                            const hasValidVideo = vUrl && (typeof GOOGLE_DRIVE_REGEX !== 'undefined' ? GOOGLE_DRIVE_REGEX.test(vUrl) : /^https:\/\/(docs|drive)\.google\.com\//i.test(vUrl)) && !/\/copy(\?|#|$)/i.test(vUrl);
                            const isVer = Boolean(f.verified);
                            const stoichOk = (f.stoichDevPct !== undefined && f.stoichDevPct !== null && Number(f.stoichDevPct) <= 10);
                            const trigOk = (f.trigDevPct !== undefined && f.trigDevPct !== null && Number(f.trigDevPct) < 5);
                            const videoBadgeHtml = hasValidVideo
                                ? `<a href="${this.sanitizeDriveUrl(vUrl) || '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 bg-cyan-950/70 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold text-xs uppercase rounded transition-colors shrink-0">${typeof marsIcon === 'function' ? marsIcon('video', 'w-4 h-4 shrink-0') : ''} Ver Vídeo E ↗</a>`
                                : `<span class="text-[11px] font-mono text-slate-500 uppercase">Sin vídeo E</span>`;
                            const verifyBtnHtml = hasValidVideo
                                ? `<button type="button" onclick="ui.verifyFlightTestTeacher('${this.escapeJsArg(this.evalSelectedCo)}', '${this.escapeJsArg(String(f.id || ''))}', ${isVer ? 'false' : 'true'})" class="min-h-[44px] px-3 py-1.5 text-xs font-black uppercase rounded border transition-colors shrink-0 ${isVer ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300 hover:bg-red-950/60 hover:border-mars-magenta/60 hover:text-red-300' : 'bg-mars-green text-black border-mars-green hover:bg-white'}">${isVer ? '↩ Revocar E' : '✅ Verificar E'}</button>`
                                : `<button type="button" onclick="ui.notify('ℹ️ Este vuelo no tiene vídeo en Drive: es válido para consulta, pero requiere vídeo para verificar E en Liga y medallas.', 'info')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 text-[11px] font-mono uppercase rounded border border-slate-700 bg-slate-900 text-slate-400 shrink-0">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Sin vídeo</button>`;
                            const trigBtnHtml = (isVer && hasValidVideo && trigOk && !f.trigValidated)
                                ? `<button type="button" onclick="ui.verifyFlightTestTeacher('${this.escapeJsArg(this.evalSelectedCo)}', '${this.escapeJsArg(String(f.id || ''))}', true, true)" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-bold uppercase rounded border border-mars-pink/60 bg-mars-pink/15 text-mars-pink-soft hover:bg-mars-pink hover:text-white shrink-0">${typeof marsIcon === 'function' ? marsIcon('ruler', 'w-4 h-4 shrink-0') : ''} Validar Trig.</button>`
                                : (f.trigValidated ? `<span class="px-2 py-0.5 text-[10px] font-mono bg-mars-pink/15 border border-mars-pink/50 text-mars-pink-soft rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('ruler', 'w-4 h-4 shrink-0') : ''}<span>Trig. OK</span></span>` : '');
                            allEvidenceHtml += `<div class="text-slate-200 border-b border-slate-900 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 break-words"><div><div>${this.escapeHTML(f.bottle)} | H: <strong class="text-mars-green">${Number(h_mm).toFixed(0)} mm</strong> | C: ${cEff.toFixed(2)}€v${cDecl < bomCostFyq ? ` <span class="text-[10px] text-amber-300">(Decl: ${cDecl.toFixed(2)})</span>` : ''} | E: <strong class="text-mars-yellow">${Number(eShow).toFixed(2)}</strong> ${isVer ? '<span class="ml-1 px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-400 text-emerald-300 text-[10px] font-bold rounded">✓ OFICIAL</span>' : ''}</div><div class="flex flex-wrap gap-1.5 mt-1 text-[10px] font-mono"><span class="text-slate-400">Fase ${this.escapeHTML(f.phase || 'II')}</span>${f.stoichDevPct !== undefined && f.stoichDevPct !== null ? `<span class="px-1.5 py-0.5 rounded border ${stoichOk ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300' : 'bg-slate-900 border-slate-700 text-slate-400'}">Estequiom: ±${Number(f.stoichDevPct).toFixed(1)}%</span>` : ''}${f.trigDevPct !== undefined && f.trigDevPct !== null ? `<span class="px-1.5 py-0.5 rounded border ${trigOk ? 'bg-mars-pink/15 border-mars-pink/40 text-mars-pink-soft' : 'bg-slate-900 border-slate-700 text-slate-400'}">Trig: ${Number(f.trigDevPct).toFixed(1)}%</span>` : ''}</div></div><div class="flex flex-wrap items-center gap-1.5 shrink-0">${videoBadgeHtml}${verifyBtnHtml}${trigBtnHtml}</div></div>`;
                        });
                        allEvidenceHtml += `</div></div>`;
                    }
                } else if (activeSubject === 'ECO') {
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.budgetInitial, docs.budgetInitial, false, this.evalSelectedCo, 'budgetInitial');
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.budgetPostProto, docs.budgetPostProto, false, this.evalSelectedCo, 'budgetPostProto');
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.balanceSheet, docs.balanceSheet, false, this.evalSelectedCo, 'balanceSheet');
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.incomeStatement, docs.incomeStatement, false, this.evalSelectedCo, 'incomeStatement');
                } else if (activeSubject === 'LYE') {
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.brandIdentity_dec, docs.brandIdentity_dec, false, this.evalSelectedCo, 'brandIdentity_dec');
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.brandIdentity_apr, docs.brandIdentity_apr, false, this.evalSelectedCo, 'brandIdentity_apr');
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.businessModelDoc, docs.businessModelDoc, false, this.evalSelectedCo, 'businessModelDoc');
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.businessModelCanvas, docs.businessModelCanvas, false, this.evalSelectedCo, 'businessModelCanvas');
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.decisionDiary_dec, docs.decisionDiary_dec, false, this.evalSelectedCo, 'decisionDiary_dec');
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.decisionDiary_apr, docs.decisionDiary_apr, false, this.evalSelectedCo, 'decisionDiary_apr');
                    allEvidenceHtml += `<div class="mt-4"><span class="text-mars-yellow text-xs font-bold uppercase">Manifiesto / Propuesta de Valor:</span><p class="text-xs text-slate-200 italic mt-1 bg-black p-3 border border-slate-800 leading-relaxed max-h-28 overflow-y-auto break-words">"${this.escapeHTML(co.valueProposition || 'No redactada todavía.')}"</p></div>`;
                    const lyeAiPrompts = Array.isArray(co.aiPrompts) ? co.aiPrompts : [];
                    const lyeAiOk = lyeAiPrompts.filter(p => p && (p.status || 'APROBADO') === 'APROBADO').length;
                    allEvidenceHtml += `
                    <div class="mt-4 bg-slate-950 border border-cyan-500/40 p-3 rounded space-y-2">
                        <div class="flex items-center justify-between gap-2">
                            <span class="text-xs font-bold text-mars-cyan uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('bot', 'w-4 h-4 shrink-0') : ''}<span>Bitácora IA (DOC_4)</span></span>
                            <span class="text-[11px] font-mono text-slate-300">${lyeAiOk} válidas / ${lyeAiPrompts.length} reg.</span>
                        </div>
                        <button type="button" onclick="ui.modalInspectContractEvidences('${this.escapeJsArg(this.evalSelectedCo)}')" class="min-h-[44px] w-full px-3 py-2 bg-cyan-950/60 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold uppercase text-xs rounded transition-colors">
                            🔎 Auditar / Anular Fichas IA (${lyeAiPrompts.length})
                        </button>
                    </div>`;
                } else if (activeSubject === 'LEN') {
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.investorDossier, docs.investorDossier, false, this.evalSelectedCo, 'investorDossier');
                    allEvidenceHtml += this.renderPressReleasesBadge(co, this.evalSelectedCo);
                } else if (activeSubject === 'MAT') {
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.goniometerEvidence, docs.goniometerEvidence, false, this.evalSelectedCo, 'goniometerEvidence');
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.mathReportDist, docs.mathReportDist, false, this.evalSelectedCo, 'mathReportDist');
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.mathReportTwoPoints, docs.mathReportTwoPoints, false, this.evalSelectedCo, 'mathReportTwoPoints');
                    allEvidenceHtml += this.renderDocBadge(docBadgeLabels.mathReportFinal, docs.mathReportFinal, false, this.evalSelectedCo, 'mathReportFinal');
                } else if (activeSubject === 'ING') {
                    allEvidenceHtml += `
                    <div class="bg-black/80 border border-mars-yellow/40 p-4 text-xs text-slate-300 space-y-2 mb-3">
                        <p class="text-white font-bold uppercase text-xs">📢 Evaluación Directa en Aula (Inglés):</p>
                        <p>100% evaluación docente directa en clase (Expresión Oral 70% / Redacciones Escritas 30%). No requiere evidencias de Google Drive en este panel.</p>
                    </div>`;
                }

                if (focusedCritId !== 'ALL' && focusedDocKey) {
                    let focusedEvHtml = '';
                    if (['lenPressRelease', 'lenAd', 'lenReportage', 'lenNews'].includes(focusedDocKey)) {
                        focusedEvHtml = this.renderPressReleasesBadge(co, this.evalSelectedCo);
                    } else {
                        focusedEvHtml = this.renderDocBadge(docBadgeLabels[focusedDocKey] || focusedDocKey, docs[focusedDocKey], false, this.evalSelectedCo, focusedDocKey);
                    }
                    evidenceHtml += focusedEvHtml + `
                    <details class="mt-3 bg-slate-950/70 border border-slate-800 rounded">
                        <summary class="min-h-[44px] px-3 py-2 cursor-pointer text-xs font-mono text-slate-300 hover:text-white flex items-center justify-between select-none">
                            <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('folder', 'w-4 h-4 shrink-0') : ''}<span>Ver resto de evidencias (${this.escapeHTML(activeSubject)})</span></span>
                            <span class="text-mars-cyan">▼</span>
                        </summary>
                        <div class="p-3 pt-1 border-t border-slate-800/80">${allEvidenceHtml}</div>
                    </details>`;
                } else {
                    evidenceHtml += allEvidenceHtml;
                }

                adminHtml += `
                <div id="eval-company-panel" class="scroll-mt-28 terminal-border bg-mars-card p-5">
                    <div class="flex justify-between items-center border-b border-mars-border pb-3 mb-5 flex-wrap gap-2">
                        <div>
                            <span class="text-[10px] font-mono text-mars-cyan uppercase tracking-wider font-bold">Ficha de Calificación Activa</span>
                            <h3 class="font-orbitron text-white text-base font-bold uppercase flex items-center gap-2">
                                <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-4 h-4 shrink-0') : ''}<span>${this.escapeHTML(co.name)}</span></span>
                                <span class="text-xs font-mono px-2 py-0.5 bg-slate-800 text-slate-300 rounded border border-slate-700">Clase ${this.escapeHTML(co.classGroup || 'A')}</span>
                            </h3>
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5">
                            <button type="button" onclick="ui.navigateEvalCompany(-1, '${activeSubject}', false)" class="min-h-[44px] lg:min-h-[34px] inline-flex items-center text-xs text-slate-200 hover:text-white font-mono uppercase px-3 py-1 bg-slate-900 border border-slate-700 hover:border-mars-cyan rounded" title="Empresa anterior">◀ Anterior</button>
                            <button type="button" onclick="ui.navigateEvalCompany(1, '${activeSubject}', true)" class="min-h-[44px] lg:min-h-[34px] inline-flex items-center text-xs text-black font-black font-mono uppercase px-3 py-1 bg-mars-green hover:bg-white rounded" title="Saltar a la siguiente pendiente">Siguiente Pendiente ▶</button>
                            <button type="button" onclick="ui.evalSelectedCo=''; ui.render();" class="min-h-[44px] lg:min-h-[34px] inline-flex items-center text-xs text-slate-400 hover:text-white font-mono uppercase px-2.5 py-1 border border-slate-700 hover:border-slate-500 rounded">✕ Lista</button>
                        </div>
                    </div>

                    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
                        <div class="lg:col-span-2 space-y-4">
                            <div class="flex justify-between items-center border-b border-mars-border pb-2 mb-4 flex-wrap gap-2">
                                <h4 class="font-orbitron text-mars-cyan text-xs uppercase tracking-widest">Criterios Oficiales (${this.escapeHTML(activeSubject)})</h4>
                                <span class="text-xs bg-mars-yellow/10 text-mars-yellow border border-mars-yellow px-2 py-0.5 font-bold uppercase">Peso en la nota global: ${subWeightPct}%</span>
                            </div>
                            ${(() => {
                                const critDocMap = {
                                    FYQ: { c1: 'preliminaryReport', c_ws: 'hoja_taller_fyq', c2: 'technicalReport', c4: 'flightDiary_f2', c5: 'flightDiary_f3' },
                                    ECO: { c2: 'budgetInitial', c4: 'budgetPostProto', c3: 'balanceSheet', c5: 'incomeStatement' },
                                    LYE: { c1: 'brandIdentity_dec', c2: 'brandIdentity_apr', c3: 'businessModelDoc', c4: 'businessModelCanvas', c5: 'decisionDiary_dec', c6: 'decisionDiary_apr' },
                                    LEN: { c2: 'investorDossier', c3: 'lenPressRelease', c4: 'lenAd', c5: 'lenReportage', c6: 'lenNews' },
                                    MAT: { c1: 'goniometerEvidence', c2: 'mathReportDist', c3: 'mathReportTwoPoints', c4: 'mathReportFinal' }
                                };
                                const renderInlineDocActions = (critId) => {
                                    const mapKey = critDocMap[activeSubject]?.[critId];
                                    const critRubricRaw = (mapKey && typeof this.getDeliverableRubricUrl === 'function' ? this.getDeliverableRubricUrl(mapKey) : '') || (typeof this.getSubjectRubricUrl === 'function' ? this.getSubjectRubricUrl(activeSubject) : '');
                                    const critRubricHref = critRubricRaw ? (this.isDocsEditorUrl && this.isDocsEditorUrl(critRubricRaw) ? this.getGoogleViewUrl(critRubricRaw) : critRubricRaw) : '';
                                    const critRubricBtn = critRubricHref ? `<a href="${(typeof this.sanitizeDriveUrl === 'function' ? this.sanitizeDriveUrl(critRubricHref) : encodeURI(critRubricHref).replace(/"/g, '&quot;')) || '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] lg:min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 bg-mars-pink/15 border border-mars-pink/50 text-mars-pink-soft hover:bg-mars-pink hover:text-white rounded font-bold">${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4 shrink-0') : ''} Rúbrica ↗</a>` : '';
                                    if (!mapKey) return critRubricBtn ? `<div class="mt-2 pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-1.5 text-[11px] font-mono">${critRubricBtn}</div>` : '';
                                    if (mapKey.startsWith('PR:')) {
                                        const ph = mapKey.slice(3);
                                        const pr = co.pressReleases?.[ph];
                                        const prUrl = pr?.driveUrl || '';
                                        const validPr = prUrl && (typeof GOOGLE_DRIVE_REGEX !== 'undefined' ? GOOGLE_DRIVE_REGEX.test(prUrl) : /^https:\/\/(docs|drive)\.google\.com\//i.test(prUrl));
                                        const prPdf = validPr && typeof this.getGooglePdfExportUrl === 'function' ? this.getGooglePdfExportUrl(prUrl) : '';
                                        const prMetaInline = this.getLenPublicationMeta ? this.getLenPublicationMeta(ph) : { shortName: `Publicación Fase ${ph}` };
                                        if (!validPr) return `<div class="mt-2 text-[11px] font-mono text-slate-400 flex flex-wrap items-center gap-2"><span class="inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('slate') : ''}<span>${this.escapeHTML(prMetaInline.shortName)} (Fase ${ph}): sin entregar</span></span>${critRubricBtn}</div>`;
                                        const isPrReturned = (pr.status === 'RETURNED' || pr.status === 'RETURNED_BY_TEACHER');
                                        const stBadge = isPrReturned
                                            ? '<span class="text-red-300 font-bold">↩ En corrección</span>'
                                            : ((pr.resubmittedAfterTeacherReturn || pr.wasTeacherReturned) && pr.status === 'PENDING_REVIEW' ? `<span class="text-cyan-300 font-bold inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''}<span>Reenviado</span></span>` : `<span class="text-emerald-300 font-bold inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Entregada</span></span>`);
                                        return `
                                        <div class="mt-2 pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                                            ${stBadge}
                                            <a href="${this.sanitizeDriveUrl(prUrl) || '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] lg:min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 bg-cyan-950/60 border border-cyan-500/50 text-cyan-200 hover:bg-cyan-500 hover:text-black rounded font-bold">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} Abrir Drive ↗</a>
                                            ${prPdf ? `<a href="${this.sanitizeDriveUrl(prPdf) || '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] lg:min-h-[34px] inline-flex items-center px-2 py-1 bg-slate-900 border border-slate-600 text-slate-200 hover:text-white rounded font-bold" title="Descargar copia PDF">⬇️ PDF</a>` : ''}
                                            ${typeof this.renderTeacherEvalDriveCheckBtnHtml === 'function' ? this.renderTeacherEvalDriveCheckBtnHtml(prUrl) : ''}
                                            ${critRubricBtn}
                                            ${!isPrReturned ? `<button type="button" onclick="ui.modalTeacherReturnPressRelease('${this.escapeJsArg(this.evalSelectedCo)}', '${ph}')" class="min-h-[44px] lg:min-h-[34px] inline-flex items-center px-2.5 py-1 bg-red-950/60 border border-mars-magenta/50 text-red-300 hover:bg-mars-magenta hover:text-white rounded font-bold">↩ Pedir corrección</button>` : ''}
                                        </div>`;
                                    }
                                    const lenPrFallbackPh = { lenPressRelease: 'I', lenAd: 'II', lenReportage: 'III', lenNews: 'IV' }[mapKey];
                                    const dObjRaw = docs[mapKey];
                                    const dUrlRaw = typeof dObjRaw === 'string' ? dObjRaw : (dObjRaw?.driveUrl || dObjRaw?.url || '');
                                    const prFb = (!dUrlRaw && lenPrFallbackPh) ? co.pressReleases?.[lenPrFallbackPh] : null;
                                    const dObj = dUrlRaw ? dObjRaw : (prFb && prFb.driveUrl ? { driveUrl: prFb.driveUrl, status: (prFb.status === 'RETURNED' || prFb.status === 'RETURNED_BY_TEACHER') ? 'DELIVERED_TO_TEACHER' : 'DELIVERED_TO_TEACHER', returnByTeacher: (prFb.status === 'RETURNED' || prFb.status === 'RETURNED_BY_TEACHER'), resubmittedAfterTeacherReturn: Boolean(prFb.resubmittedAfterTeacherReturn), wasTeacherReturned: Boolean(prFb.wasTeacherReturned) } : dObjRaw);
                                    const dUrl = typeof dObj === 'string' ? dObj : (dObj?.driveUrl || dObj?.url || '');
                                    const validUrl = dUrl && (typeof GOOGLE_DRIVE_REGEX !== 'undefined' ? GOOGLE_DRIVE_REGEX.test(dUrl) : /^https:\/\/(docs|drive)\.google\.com\//i.test(dUrl));
                                    if (!validUrl) return `<div class="mt-2 text-[11px] font-mono text-slate-400 flex flex-wrap items-center gap-2"><span class="inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('slate') : ''}<span>Sin entrega en Drive</span></span>${critRubricBtn}</div>`;
                                    const dStatus = typeof dObj === 'object' ? (dObj.status || 'DELIVERED_TO_TEACHER') : 'DELIVERED_TO_TEACHER';
                                    const isReturned = Boolean(typeof dObj === 'object' && dObj.returnByTeacher);
                                    const isResub = Boolean(typeof dObj === 'object' && (dObj.resubmittedAfterTeacherReturn || dObj.wasTeacherReturned) && !isReturned && dStatus === 'DELIVERED_TO_TEACHER');
                                    const isCeoPending = dStatus === 'SUBMITTED_TO_CEO' || dStatus === 'PENDIENTE_CEO' || dStatus === 'EN_TALLER_OPERARIO' || dStatus === 'PENDIENTE_REVISION_CEO' || dStatus === 'DEVUELTO_A_TECNICO';
                                    const isAutoEscalated = Boolean(typeof dObj === 'object' && dObj.autoEscalatedByDeadline && dStatus === 'DELIVERED_TO_TEACHER');
                                    const stBadge = isReturned
                                        ? '<span class="text-red-300 font-bold">↩ En corrección</span>'
                                        : (isResub ? `<span class="text-cyan-300 font-bold inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''}<span>Reenviado</span></span>` : (isCeoPending ? `<span class="text-amber-300 font-bold inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>En CEO/Taller</span></span>` : (isAutoEscalated ? `<span class="text-amber-300 font-bold inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-4 h-4 shrink-0') : ''}<span>Elevado por plazo</span></span>` : `<span class="text-emerald-300 font-bold inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Entregado</span></span>`)));
                                    const dPdf = typeof this.getGooglePdfExportUrl === 'function' ? this.getGooglePdfExportUrl(dUrl) : '';
                                    return `
                                    <div class="mt-2 pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                                        ${stBadge}
                                        <a href="${this.sanitizeDriveUrl(dUrl) || '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] lg:min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 bg-cyan-950/60 border border-cyan-500/50 text-cyan-200 hover:bg-cyan-500 hover:text-black rounded font-bold">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} Abrir Drive ↗</a>
                                        ${dPdf ? `<a href="${this.sanitizeDriveUrl(dPdf) || '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] lg:min-h-[34px] inline-flex items-center px-2 py-1 bg-slate-900 border border-slate-600 text-slate-200 hover:text-white rounded font-bold" title="Descargar copia PDF">⬇️ PDF</a>` : ''}
                                        ${typeof this.renderTeacherEvalDriveCheckBtnHtml === 'function' ? this.renderTeacherEvalDriveCheckBtnHtml(dUrl) : ''}
                                        ${critRubricBtn}
                                        ${!isReturned && !isCeoPending ? `<button type="button" onclick="ui.modalTeacherReturnDeliverable('${this.escapeJsArg(this.evalSelectedCo)}', '${this.escapeJsArg(mapKey)}')" class="min-h-[44px] lg:min-h-[34px] inline-flex items-center px-2.5 py-1 bg-red-950/60 border border-mars-magenta/50 text-red-300 hover:bg-mars-magenta hover:text-white rounded font-bold">↩ Pedir corrección</button>` : ''}
                                    </div>`;
                                };
                                const renderCritCard = (c) => {
                                    const criterionPhase = this.getCriterionPhase(activeSubject, c.id);
                                    const isCurrentPhase = (criterionPhase === curPhase || criterionPhase === 'I-IV');
                                    const phaseBadgeClass = isCurrentPhase ? 'bg-mars-cyan/20 text-mars-cyan border-mars-cyan/40' : 'bg-slate-800 text-slate-400 border-slate-700';
                                    const hasStructRubric = Boolean(this.getStructuredRubric && this.getStructuredRubric(activeSubject, c.id));
                                    const hasSavedCritGrade = Boolean((pastGrade.scores && pastGrade.scores[c.id] !== undefined && pastGrade.scores[c.id] !== '') || pastGrade.rubricBreakdowns?.[c.id]);
                                    const graderBtnCls = hasStructRubric
                                        ? 'bg-emerald-950/70 border-emerald-400/70 text-emerald-200 hover:bg-emerald-400 hover:text-black'
                                        : 'bg-cyan-950/60 border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black';
                                    return `
                                    <div class="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3 bg-slate-900/50 p-3.5 border border-mars-border hover:border-mars-cyan transition-colors">
                                        <div class="flex-grow min-w-0 pr-2">
                                            <div class="flex items-center gap-2 flex-wrap mb-1">
                                                <span class="text-[10px] font-mono px-2 py-0.5 rounded border ${phaseBadgeClass} font-bold uppercase">FASE ${criterionPhase}</span>
                                                <label for="grade-${c.id}" class="text-xs text-white font-bold uppercase leading-tight cursor-pointer">${this.escapeHTML(c.name)}</label>
                                            </div>
                                            <div class="flex flex-wrap items-center gap-1.5 mt-1">
                                                <span class="text-[11px] bg-mars-cyan text-black px-2 py-0.5 font-bold">PESO EN ASIGNATURA: ${Number((c.weight*100).toFixed(1))}%</span>
                                                <button type="button" onclick="ui.openRubricGrader('${this.escapeJsArg(this.evalSelectedCo)}', '${this.escapeJsArg(activeSubject)}', '${this.escapeJsArg(c.id)}')" class="min-h-[44px] lg:min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 border text-[11px] font-mono font-bold uppercase rounded transition-colors ${graderBtnCls}" title="Abrir visor split-screen con documento Drive y rúbrica interactiva">
                                                    ${typeof marsIcon === 'function' ? marsIcon('target', 'w-4 h-4 shrink-0') : ''}<span>Corregir con Visor</span>
                                                </button>
                                                <button type="button" onclick="ui.openRubricEditorModal('${this.escapeJsArg(activeSubject)}', '${this.escapeJsArg(c.id)}')" class="min-h-[44px] lg:min-h-[32px] inline-flex items-center gap-1 px-2 py-1 bg-slate-900 border border-slate-600 text-slate-200 hover:border-mars-yellow hover:text-mars-yellow text-[11px] font-mono font-bold uppercase rounded transition-colors" title="Configurar o pegar rúbrica interactiva para este criterio">
                                                    ${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''}<span>Rúbrica</span>
                                                </button>
                                                ${hasSavedCritGrade ? `
                                                <button type="button" onclick="ui.openTeacherCorrectionModal('${this.escapeJsArg(this.evalSelectedCo)}', '${this.escapeJsArg(activeSubject)}', '${this.escapeJsArg(c.id)}')" class="min-h-[44px] lg:min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 bg-mars-pink/15 border border-mars-pink/70 text-mars-pink-soft hover:bg-mars-pink hover:text-white text-[11px] font-mono font-bold uppercase rounded transition-colors" title="Ver desglose de la corrección y descargar en PDF">
                                                    ${typeof marsIcon === 'function' ? marsIcon('eye', 'w-4 h-4 shrink-0') : ''}<span>Ver corrección</span>
                                                </button>` : ''}
                                            </div>
                                            ${renderInlineDocActions(c.id)}
                                        </div>
                                        <input type="number" id="grade-${c.id}" min="0" max="10" step="0.1" value="${displayScores && displayScores[c.id] !== undefined ? displayScores[c.id] : ''}" oninput="ui.calcRealtimeGrade('${activeSubject}')" onkeydown="ui.handleGradeInputKeydown(event, '${activeSubject}', '${c.id}')" class="min-h-[44px] w-full sm:w-24 bg-black border border-mars-border text-center text-mars-cyan font-bold text-base p-2 outline-none focus:border-mars-cyan shrink-0" placeholder="0-10">
                                    </div>`;
                                };
                                if (focusedCritId !== 'ALL') {
                                    const mainCrit = config.criteria.find(c => c.id === focusedCritId);
                                    const restCriteria = config.criteria.filter(c => c.id !== focusedCritId);
                                    const mainHtml = mainCrit ? renderCritCard(mainCrit) : '';
                                    const restHtml = restCriteria.length > 0 ? `
                                    <details class="bg-slate-950/70 border border-slate-800 rounded">
                                        <summary class="min-h-[44px] px-4 py-2.5 cursor-pointer text-xs font-mono text-slate-300 hover:text-white flex items-center justify-between select-none">
                                            <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('folder', 'w-4 h-4 shrink-0') : ''}<span>Ver el resto de criterios de ${this.escapeHTML(activeSubject)} (${restCriteria.length})</span></span>
                                            <span class="text-mars-cyan">▼</span>
                                        </summary>
                                        <div class="p-3 pt-1 space-y-3 border-t border-slate-800/80">${restCriteria.map(renderCritCard).join('')}</div>
                                    </details>` : '';
                                    return mainHtml + restHtml;
                                }
                                const curPhaseCriteria = config.criteria.filter(c => {
                                    const cp = this.getCriterionPhase(activeSubject, c.id);
                                    return cp === curPhase || cp === 'I-IV';
                                });
                                const otherPhaseCriteria = config.criteria.filter(c => {
                                    const cp = this.getCriterionPhase(activeSubject, c.id);
                                    return cp !== curPhase && cp !== 'I-IV';
                                });
                                const curHtml = curPhaseCriteria.map(renderCritCard).join('');
                                const otherHtml = otherPhaseCriteria.length > 0 ? `
                                <details class="bg-slate-950/70 border border-slate-800 rounded">
                                    <summary class="min-h-[44px] px-4 py-2.5 cursor-pointer text-xs font-mono text-slate-300 hover:text-white flex items-center justify-between select-none">
                                        <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('calendar', 'w-4 h-4 shrink-0') : ''}<span>Ver ${otherPhaseCriteria.length} criterio(s) de otras fases</span></span>
                                        <span class="text-mars-cyan">▼</span>
                                    </summary>
                                    <div class="p-3 pt-1 space-y-3 border-t border-slate-800/80">${otherPhaseCriteria.map(renderCritCard).join('')}</div>
                                </details>` : '';
                                return curHtml + otherHtml;
                            })()}
                            
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                                <textarea id="eval-feedback" aria-label="Observaciones cualitativas y feedback" oninput="ui.captureEvalDraft('${activeSubject}')" class="w-full bg-slate-900 border border-mars-border p-3 text-base sm:text-xs text-white h-full min-h-[100px] outline-none focus:border-mars-cyan leading-relaxed" placeholder="Observaciones cualitativas y feedback para la startup...">${this.escapeHTML(displayFeedback)}</textarea>
                                <div class="flex flex-col">
                                    <div class="terminal-border border-dashed p-4 text-center mb-3 flex-grow bg-black flex flex-col justify-center">
                                        <p class="text-xs text-slate-300 uppercase font-bold mb-1 tracking-widest">Nota Materia (${this.escapeHTML(activeSubject)})</p>
                                        <p id="realtime-grade" class="text-5xl font-orbitron text-mars-green tracking-tighter">${(() => {
                                            if (activeEvalDraft && activeEvalDraft.scores) {
                                                const crits = (typeof RUBRIC_CONFIG !== 'undefined' && RUBRIC_CONFIG[activeSubject]?.criteria) || [];
                                                const sum = crits.reduce((acc, cr) => {
                                                    const v = activeEvalDraft.scores[cr.id];
                                                    return (v !== undefined && v !== null && !isNaN(Number(v))) ? acc + Number(v) * Number(cr.weight || 0) : acc;
                                                }, 0);
                                                return sum.toFixed(2);
                                            }
                                            return (pastGrade.final !== undefined && pastGrade.final !== null) ? Number(pastGrade.final).toFixed(2) : '0.00';
                                        })()}</p>
                                        <p id="realtime-grade-pct" class="text-[11px] text-slate-400 font-mono mt-1">${activeEvalDraft ? '✏️ Cambios sin guardar' : (pastGrade.final !== undefined && pastGrade.final !== null ? '(Nota Registrada)' : '(0% Evaluado)')}</p>
                                    </div>
                                    <div class="flex flex-col gap-2">
                                        <p class="text-[10px] text-slate-400 font-sans leading-snug">Solo guardas tu asignatura. Dejar fases futuras vacías no penaliza; al guardar se avisa al equipo.</p>
                                        <button type="button" onclick="ui.saveGrade('${activeSubject}', false)" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-cyan text-black font-black py-3 text-xs uppercase tracking-widest hover:shadow-neon-cyan hover:bg-white transition-all">${typeof marsIcon === 'function' ? marsIcon('save', 'w-4 h-4 shrink-0') : ''} Guardar nota de esta empresa</button>
                                        <button type="button" onclick="ui.saveGrade('${activeSubject}', true)" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-green/20 border border-mars-green text-mars-green font-black py-2.5 text-xs uppercase tracking-wider hover:bg-mars-green hover:text-black transition-all">${typeof marsIcon === 'function' ? marsIcon('save', 'w-4 h-4 shrink-0') : ''} Guardar e ir a siguiente pendiente ➔</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        <div class="lg:col-span-1 bg-black/40 border border-slate-800 p-4 h-fit sticky sticky-below-hud-gap lg:max-h-[calc(100dvh-var(--hud-h,76px)-2rem)] lg:overflow-y-auto">
                            ${evidenceHtml}
                        </div>
                    </div>
                </div>`;
            }
        }
        return adminHtml;
    },

    computeCompanyActaEvalStats(co, weightsOverride = null) {
        const weights = weightsOverride || (typeof this.getGlobalWeights === 'function' ? this.getGlobalWeights() : { FYQ: 0.25, LYE: 0.40, LEN: 0.15, ECO: 0.10, MAT: 0.05, ING: 0.05 });
        const subOrder = ['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'];
        const rConf = (typeof RUBRIC_CONFIG !== 'undefined') ? RUBRIC_CONFIG : {};
        const g = (co && co.grades) ? co.grades : {};
        let weightedTotal = 0;
        let evaluatedWeight = 0;
        const subjectCoverage = {};
        subOrder.forEach(s => {
            const sw = Number(weights[s] || 0);
            const sg = g[s];
            const hasFinal = sg && sg.final !== null && sg.final !== undefined && sg.final !== '' && !Number.isNaN(Number(sg.final));
            const scoresObj = (sg && sg.scores && typeof sg.scores === 'object') ? sg.scores : null;
            const criteria = Array.isArray(rConf[s]?.criteria) ? rConf[s].criteria : [];
            let critEvalW = 0;
            let critTotalW = 0;
            if (criteria.length > 0 && scoresObj) {
                criteria.forEach(c => {
                    const cw = Number(c.weight || 0);
                    if (cw <= 0) return;
                    critTotalW += cw;
                    const rawSc = scoresObj[c.id];
                    if (rawSc !== undefined && rawSc !== null && rawSc !== '' && !Number.isNaN(Number(rawSc))) {
                        critEvalW += cw;
                    }
                });
            }
            if (critTotalW > 0 && critEvalW > 0) {
                const cov = Math.min(1, critEvalW / critTotalW);
                subjectCoverage[s] = cov;
                if (hasFinal) {
                    weightedTotal += Number(sg.final) * sw;
                } else {
                    let sSum = 0;
                    criteria.forEach(c => {
                        const rawSc = scoresObj[c.id];
                        if (rawSc !== undefined && rawSc !== null && rawSc !== '' && !Number.isNaN(Number(rawSc))) {
                            sSum += Number(rawSc) * Number(c.weight || 0);
                        }
                    });
                    weightedTotal += sSum * sw;
                }
                evaluatedWeight += sw * cov;
            } else if (hasFinal) {
                subjectCoverage[s] = 1;
                weightedTotal += Number(sg.final) * sw;
                evaluatedWeight += sw;
            } else {
                subjectCoverage[s] = 0;
            }
        });
        const pctRaw = Math.min(100, Math.round(evaluatedWeight * 1000) / 10);
        const isComplete = evaluatedWeight >= 0.9999;
        const pctEval = isComplete ? 100 : pctRaw;
        const pctEvalLabel = Number.isInteger(pctEval) ? `${pctEval}%` : `${pctEval.toFixed(1).replace('.', ',')}%`;
        return {
            weightedTotal,
            evaluatedWeight,
            pctEval,
            pctEvalLabel,
            isComplete,
            partialAvg: evaluatedWeight > 0 ? (weightedTotal / evaluatedWeight) : null,
            subjectCoverage
        };
    },

    getCriterionPhase(subject, criterionId) {
        const map = {
            FYQ: { c1: 'I', c_ws: 'III', c2: 'IV', c3: 'II', c4: 'II', c5: 'III' },
            ECO: { c2: 'I', c4: 'II', c3: 'III', c5: 'IV' },
            LYE: { c1: 'I', c2: 'III', c3: 'III', c4: 'IV', c5: 'I', c6: 'IV', c7: 'IV' },
            LEN: { c1: 'IV', c2: 'IV', c3: 'I', c4: 'II', c5: 'III', c6: 'IV' },
            MAT: { c1: 'II', c2: 'II', c3: 'II', c4: 'II' },
            ING: { c1: 'I', c2: 'IV' }
        };
        return map[subject]?.[criterionId] || 'I-IV';
    },

    toggleTeacherPhaseGuide() {
        this.teacherPhaseGuideExpanded = !this.teacherPhaseGuideExpanded;
        this.render();
    },

    renderPressReleasesBadge(co, cid = null) {
        if (!co) return '';
        const targetCid = cid || this.evalSelectedCo || '';
        const prs = co.pressReleases || {};
        const phases = ['I', 'II', 'III', 'IV'];
        const publishedCount = phases.filter(ph => prs[ph]?.driveUrl && prs[ph]?.status !== 'RETURNED' && prs[ph]?.status !== 'RETURNED_BY_TEACHER').length;

        const rowsHtml = phases.map(ph => {
            const meta = this.getLenPublicationMeta ? this.getLenPublicationMeta(ph) : { shortName: `Publicación Fase ${ph}` };
            const item = prs[ph];
            const hasDoc = item && item.driveUrl;
            if (hasDoc) {
                const isReturned = item.status === 'RETURNED' || item.status === 'RETURNED_BY_TEACHER';
                const isPendingReview = item.status === 'PENDING_REVIEW';
                const safeUrl = (typeof this.sanitizeDriveUrl === 'function')
                    ? this.sanitizeDriveUrl(item.driveUrl)
                    : ((typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(String(item.driveUrl || ''))) ? encodeURI(String(item.driveUrl)).replace(/"/g, '&quot;') : '');
                const badgeHtml = isReturned
                    ? `<span class="text-[10px] bg-red-950/80 text-red-300 border border-red-500/60 px-2 py-0.5 rounded font-mono font-bold inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>SUBSANACIÓN DOCENTE</span></span>`
                    : (isPendingReview
                        ? (item.resubmittedAfterTeacherReturn
                            ? `<span class="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-400 px-2 py-0.5 rounded font-mono font-bold inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''}<span>SUBSANADO (REVISAR)</span></span>`
                            : `<span class="text-[10px] bg-amber-950/70 text-amber-300 border border-amber-500/50 px-2 py-0.5 rounded font-mono font-bold inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>PENDIENTE PUBLICACIÓN</span></span>`)
                        : `<span class="text-[10px] bg-emerald-950/60 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded font-mono font-bold">[✓ REVISADA / EN ÓRBITA.]</span>`);
                const canModeratePr = typeof this.canModeratePressReleases === 'function'
                    ? this.canModeratePressReleases()
                    : (typeof this.isNewsCoordinator === 'function' ? this.isNewsCoordinator() : false);
                const approvePrBtnHtml = (canModeratePr && isPendingReview && targetCid)
                    ? `<button type="button" onclick="ui.openOrbitaDraftFromDoc15('${this.escapeJsArg(targetCid)}', '${ph}')" class="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-mars-green text-black hover:bg-white rounded transition-colors font-black uppercase min-h-[44px]" title="Redactar noticia en Órbita. a partir de ${this.escapeAttr(meta.shortName)}">${typeof marsIcon === 'function' ? marsIcon('newspaper', 'w-4 h-4 shrink-0') : ''} Redactar en Órbita.</button>`
                    : '';
                const returnBtnHtml = (state.user?.admin && targetCid && !isReturned)
                    ? `<button type="button" onclick="ui.modalTeacherReturnPressRelease('${this.escapeJsArg(targetCid)}', '${ph}')" class="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-red-950/60 border border-red-500/50 text-red-300 hover:bg-red-900/60 hover:text-white rounded transition-colors font-bold uppercase min-h-[44px]" title="Requerir subsanación de ${this.escapeAttr(meta.shortName)}">↩ Subsanar</button>`
                    : '';
                return `
                <div class="bg-black/70 border ${isReturned ? 'border-red-500/50' : (isPendingReview ? 'border-amber-500/50' : 'border-slate-800')} p-2.5 rounded flex flex-col gap-2 text-xs">
                    <div class="min-w-0 w-full break-words">
                        <div class="flex items-center gap-1.5 flex-wrap">
                            <span class="text-[10px] font-mono bg-mars-cyan/20 text-mars-cyan border border-mars-cyan/40 px-1.5 py-0.5 rounded font-bold shrink-0">FASE ${ph}</span>
                            <span class="text-white font-bold break-words">${this.escapeHTML(meta.shortName)}</span>
                        </div>
                        <p class="text-[10px] text-slate-400 mt-0.5">Enviada: ${this.escapeHTML(item.publishedDate || item.publishedAt || '')}</p>
                        ${isReturned && item.returnReason ? `<p class="text-[10px] text-red-300 mt-0.5 break-words">⚠️ ${this.escapeHTML(item.returnReason)}</p>` : ''}
                    </div>
                    <div class="flex items-center gap-1.5 flex-wrap w-full">
                        ${badgeHtml}
                        ${approvePrBtnHtml}
                        ${safeUrl ? `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-slate-900/90 text-cyan-300 border border-slate-700 rounded hover:bg-slate-900/90 transition-colors min-h-[44px]">
                            <span>Abrir Doc ↗</span>
                        </a>` : `<span class="inline-flex items-center px-2.5 py-1 text-[11px] text-amber-300 border border-amber-500/40 bg-amber-950/30 rounded font-mono min-h-[44px]">⚠️ Enlace Drive no válido</span>`}
                        ${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(item.driveUrl) : ''}
                        ${returnBtnHtml}
                    </div>
                </div>`;
            } else {
                return `
                <div class="bg-black/40 border border-slate-800/80 border-dashed p-2 rounded flex flex-wrap justify-between items-center gap-1.5 text-xs text-slate-400">
                    <span class="flex items-center gap-1.5 min-w-0">
                        <span class="text-[10px] font-mono bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded shrink-0">FASE ${ph}</span>
                        <span class="truncate">${this.escapeHTML(meta.shortName)}</span>
                    </span>
                    <span class="text-[10px] text-amber-400/80 font-mono shrink-0">[PENDIENTE CIERRE FASE ${ph}]</span>
                </div>`;
            }
        }).join('');

        return `
        <div class="mt-4 bg-slate-950 border border-slate-800 p-3 rounded">
            <div class="flex justify-between items-center mb-2 pb-1 border-b border-slate-800">
                <span class="text-mars-yellow text-xs font-bold uppercase tracking-wider">2. Publicaciones de Lengua (${publishedCount}/4)</span>
                <span class="text-[10px] font-mono text-slate-400">10% LEN (2,5% c/u)</span>
            </div>
            <p class="text-[11px] text-slate-300 mb-3 leading-relaxed">
                Nota de prensa (F-I, CEO), Anuncio publicitario (F-II, Marketing), Reportaje (F-III, CEO) y Noticia (F-IV, CEO).
            </p>
            <div class="space-y-2">
                ${rowsHtml}
            </div>
        </div>`;
    },

    renderTeacherAssistantBanner(activeSubject, curPhase) {
        if (!activeSubject) return '';
        const companies = state.data.companies || {};
        const classFilter = this.evalClassFilter || this.currentClassFilter || 'ALL';
        const isCoordBanner = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD'));
        const targetCids = Object.keys(companies).filter(cid => {
            const co = companies[cid];
            if (!co) return false;
            const isT = Boolean(co.isTestCompany || co.classGroup === 'TEST');
            if (!isCoordBanner && isT) return false;
            if (classFilter === 'ALL') return !isT;
            return (co.classGroup || 'A') === classFilter;
        });

        const subjectDocKeys = {
            FYQ: ['preliminaryReport', 'hoja_taller_fyq', 'technicalReport', 'flightDiary_f2', 'flightDiary_f3'],
            ECO: ['budgetInitial', 'incomeStatement', 'budgetPostProto', 'balanceSheet'],
            LYE: ['brandIdentity_dec', 'brandIdentity_apr', 'businessModelDoc', 'businessModelCanvas', 'decisionDiary_dec', 'decisionDiary_apr'],
            LEN: ['investorDossier', 'lenPressRelease', 'lenAd', 'lenReportage', 'lenNews'],
            MAT: ['goniometerEvidence', 'mathReportDist', 'mathReportTwoPoints', 'mathReportFinal'],
            ING: []
        }[activeSubject] || [];

        let gradedCount = 0;
        let pendingEvalCids = [];
        let unsubmittedCount = 0;

        targetCids.forEach(cid => {
            const co = companies[cid];
            const g = co?.grades?.[activeSubject];
            const isGraded = g && g.final !== null && g.final !== undefined;
            const { pendingCount, readyTotal } = this.getPendingEvalDocsForSubject(co, activeSubject);

            if (pendingCount > 0 || (activeSubject === 'ING' && !isGraded)) {
                pendingEvalCids.push(cid);
            } else if (isGraded || readyTotal > 0) {
                gradedCount++;
            } else {
                unsubmittedCount++;
            }
        });

        const helpTexts = {
            FYQ: {
                I: "En la Fase I te corresponde calificar el <strong>Informe Técnico Preliminar, Boceto y Foto</strong> (10% de tu materia) una vez subido por los técnicos.",
                II: "En la Fase II supervisa los <strong>Ensayos en Banco de Pruebas</strong> (30%) y el <strong>5A. Diario de Vuelo (Fase II)</strong> (10% de tu materia).",
                III: "En la Fase III evalúa la <strong>Hoja Oficial de Taller, BOM y Control de Calidad</strong> (10%) y el <strong>5B. Diario de Vuelo (Fase III)</strong> (10%).",
                IV: "En la Fase IV evalúa el <strong>Informe Técnico Final Exhaustivo</strong> (30% de tu materia).",
                V: "En la Fase V los finalistas compiten en el Concurso Oficial con lanzamientos en directo."
            },
            ECO: {
                I: "En la Fase I te corresponde calificar el <strong>Presupuesto inicial</strong> (25% de tu materia).",
                II: "En la Fase II evalúa el <strong>Libro de registro de ingresos y gastos FII</strong> (25% de tu materia) tras los ensayos de apogeo y taller.",
                III: "En la Fase III evalúa el <strong>Libro de registro de ingresos y gastos FIII</strong> (25% de tu materia) al cierre de fase.",
                IV: "En la Fase IV evalúa el <strong>Análisis y reflexión económica</strong> (25% de tu materia).",
                V: "En la Fase V se revisa la solvencia final de las empresas participantes en el concurso."
            },
            LYE: {
                I: "En la Fase I te corresponde calificar la <strong>Identidad y Misión Dic</strong> (10%) y el <strong>Diario de Decisiones e IA Dic</strong> (10%).",
                II: "En la Fase II las startups consolidan su equipo y primer prototipo.",
                III: "En la Fase III evalúa la <strong>Identidad y Misión Abr</strong> (10%) y el <strong>Business Model Escrito</strong> (25% de tu materia).",
                IV: "En la Fase IV evalúa el <strong>Business Model Canvas</strong> (15%), el <strong>Diario de Decisiones e IA Abr</strong> (10%) y las <strong>Defensas Orales</strong> (20%) al cierre de fase.",
                V: "La Fase V es el Concurso Final (sin entregables ni notas curriculares)."
            },
            LEN: {
                I: "En la Fase I revisa y califica la <strong>Nota de prensa</strong> (2,5% LEN) emitida por los CEOs.",
                II: "En la Fase II revisa el <strong>Anuncio publicitario de Fase II</strong>.",
                III: "En la Fase III revisa el <strong>Reportaje de Cierre de Fase III</strong>.",
                IV: "En la Fase IV evalúa el <strong>Dossier para Inversores (Texto Argumentativo)</strong> (40%), la <strong>Noticia</strong> y la <strong>Producción Oral y Pitch ante Inversores</strong> (50%) al final de la fase.",
                V: "La Fase V es el Concurso Final (sin entregables ni notas curriculares)."
            },
            MAT: {
                I: "En la Fase I no hay entregables obligatorios de Matemáticas en la app. Tu primer bloque comienza en la <strong>Fase II</strong>.",
                II: "En la Fase II evalúa la <strong>Construcción del Goniómetro</strong> (25%), el <strong>Informe de Distancia Conocida</strong> (25%), el <strong>Informe de Dos Mediciones</strong> (25%) y el <strong>Informe Técnico Final Comparativo</strong> (25%).",
                III: "En la Fase III los equipos aplican la trigonometría a los prototipos avanzados y optimizan el apogeo.",
                IV: "En la Fase IV se consolidan las métricas finales de vuelo para el Dossier de Inversores.",
                V: "En la Fase V se comprueban las mediciones reales en el concurso."
            },
            ING: {
                I: "La materia de Inglés se evalúa 100% de forma directa en el aula (Expresión Oral 70% / Redacciones 30%). Puedes registrar notas directamente en las casillas correspondientes.",
                II: "Evaluación continua directa en aula de expresión oral y redacciones técnicas en inglés.",
                III: "Evaluación continua directa en aula de pitch comercial en inglés.",
                IV: "Evaluación continua directa en aula de defensa de propuesta de inversión.",
                V: "Evaluación del Pitch Final en inglés en el Concurso Oficial."
            }
        };

        const currentHelp = helpTexts[activeSubject]?.[curPhase] || helpTexts[activeSubject]?.I || "Consulta la guía curricular de tu asignatura en el botón superior.";
        const firstPendingCid = pendingEvalCids[0];
        const firstPendingCo = firstPendingCid ? companies[firstPendingCid] : null;

        return `
        <div class="terminal-border bg-gradient-to-r from-slate-900 via-slate-900/90 to-slate-950 p-4 sm:p-5 mb-6 border-l-4 border-l-mars-cyan shadow-lg">
            <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 border-b border-slate-800 pb-3 mb-3">
                <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-xs font-orbitron font-black text-mars-cyan uppercase tracking-wider flex items-center gap-1.5">
                        <span class="inline-block w-2 h-2 rounded-full bg-mars-cyan"></span>
                        🧭 ASISTENTE DOCENTE
                    </span>
                    <span class="text-[10px] font-mono bg-mars-yellow/20 text-mars-yellow border border-mars-yellow/40 px-2 py-0.5 rounded font-bold uppercase">
                        FASE ACTUAL: ${curPhase} (${PROJECT_PHASES_DEF?.[curPhase]?.name?.split(':')[1]?.trim() || 'En curso'})
                    </span>
                    <span class="text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700 px-2 py-0.5 rounded">
                        Clase: <strong class="text-white">${classFilter === 'ALL' ? 'Todas' : classFilter}</strong>
                    </span>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <button type="button" onclick="ui.toggleTeacherPhaseGuide()" class="min-h-[44px] px-3 py-1 text-xs font-bold uppercase transition-all rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5">
                        <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('calendar', 'w-4 h-4 shrink-0') : ''}<span>${this.teacherPhaseGuideExpanded ? 'Ocultar Guía de Fases ▲' : 'Guía de Fases y Criterios ▼'}</span></span>
                    </button>
                </div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 items-center">
                <div class="lg:col-span-2 text-xs text-slate-300 leading-relaxed">
                    <p class="text-white font-semibold mb-1 flex items-center gap-1.5">
                        <span class="text-mars-cyan">▶</span> ¿Qué me toca hacer en esta fase?
                    </p>
                    <p class="text-slate-300">${currentHelp}</p>
                </div>

                <div class="lg:col-span-1 bg-black/60 border border-slate-800 p-3 rounded flex flex-col justify-between gap-2">
                    <div class="flex justify-between items-center text-[11px] font-mono">
                        <span class="text-emerald-400 font-bold inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>${gradedCount} evaluadas</span></span>
                        <span class="${pendingEvalCids.length > 0 ? 'text-amber-400 font-bold' : 'text-slate-400'} inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('yellow') : ''}<span>${pendingEvalCids.length} listas</span></span>
                        <span class="text-slate-400 inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('slate') : ''}<span>${unsubmittedCount} sin entregar</span></span>
                    </div>
                    ${firstPendingCo ? `
                        <button type="button" onclick="ui.selectEvalCo('${this.escapeJsArg(firstPendingCid)}')" class="w-full min-h-[44px] bg-mars-cyan hover:bg-white text-black font-black text-xs uppercase tracking-wider px-3 py-1.5 rounded transition-colors flex items-center justify-center gap-1 shadow-sm">
                            ${typeof marsIcon === 'function' ? marsIcon('zap', 'w-4 h-4 shrink-0') : ''}<span>Calificar: ${this.escapeHTML(firstPendingCo.name)} →</span>
                        </button>
                    ` : `
                        <div class="text-[11px] text-emerald-400 font-mono text-center py-1 inline-flex items-center justify-center gap-1 w-full">
                            ${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Todo al día para esta clase</span>
                        </div>
                    `}
                </div>
            </div>
        </div>
        `;
    },

    renderTeacherPhaseGuide(activeSubject, curPhase) {
        if (!this.teacherPhaseGuideExpanded || !activeSubject) return '';
        const phases = ['I', 'II', 'III', 'IV', 'V'];
        const phaseNames = {
            I: 'Fase I: Fundación y Viabilidad',
            II: 'Fase II: I+D y Prototipado',
            III: 'Fase III: Producción B2B',
            IV: 'Fase IV: Validación y Cierre',
            V: 'Fase V: Concurso Final'
        };
        const phaseDates = {
            I: 'Nov - 15 Dic 2026',
            II: '15 Dic - 15 Feb 2027',
            III: '15 Feb - 31 Mar 2027',
            IV: '31 Mar - 23 Abr 2027',
            V: '19 May 2027'
        };

        const config = RUBRIC_CONFIG[activeSubject];
        const criteria = config?.criteria || [];

        const cardsHtml = phases.map(ph => {
            const isCurrent = (ph === curPhase);
            const phCriteria = criteria.filter(c => {
                const cPhase = this.getCriterionPhase(activeSubject, c.id);
                return cPhase === ph || (cPhase === 'I-IV' && ph !== 'V');
            });

            return `
            <div class="terminal-border p-3 rounded flex flex-col justify-between ${
                isCurrent 
                    ? 'bg-slate-900 border-2 border-mars-cyan shadow-[0_0_12px_rgba(0,240,255,0.25)]' 
                    : 'bg-black/60 border border-slate-800'
            }">
                <div>
                    <div class="flex justify-between items-start gap-1 mb-1">
                        <span class="text-xs font-orbitron font-bold ${isCurrent ? 'text-mars-cyan' : 'text-white'}">${phaseNames[ph]}</span>
                        ${isCurrent ? '<span class="text-[10px] bg-mars-cyan text-black px-1.5 py-0.5 font-black font-mono uppercase rounded">ACTUAL</span>' : ''}
                    </div>
                    <span class="text-[10px] font-mono text-slate-400 block mb-2">${phaseDates[ph]}</span>
                    
                    <div class="space-y-1.5 border-t border-slate-800/80 pt-2">
                        ${phCriteria.length > 0 ? phCriteria.map(c => `
                            <div class="text-[11px] text-slate-300 leading-snug">
                                <span class="text-mars-yellow font-bold">${Number((c.weight * 100).toFixed(1))}%</span>: ${this.escapeHTML(c.name)}
                            </div>
                        `).join('') : '<p class="text-[10px] text-slate-400 italic">Sin entregables de esta materia en esta fase.</p>'}
                    </div>
                </div>
            </div>`;
        }).join('');

        return `
        <div class="terminal-border bg-black/80 border border-slate-800 p-4 mb-6 rounded">
            <div class="flex justify-between items-center mb-3 border-b border-slate-800 pb-2">
                <h4 class="font-orbitron text-xs uppercase tracking-wider text-mars-yellow flex items-center gap-2">
                    <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('calendar', 'w-4 h-4 shrink-0') : ''}<span>CRONOGRAMA OFICIAL Y RÚBRICA POR FASES (${this.escapeHTML(config?.name || activeSubject)})</span></span>
                </h4>
                <button type="button" onclick="ui.toggleTeacherPhaseGuide()" class="min-h-[44px] inline-flex items-center px-3 text-xs text-slate-400 hover:text-white font-mono">
                    Cerrar ✕
                </button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                ${cardsHtml}
            </div>
        </div>`;
    },

    toggleEvalOnlyResubmitted() {
        this.evalOnlyResubmitted = !this.evalOnlyResubmitted;
        this.evalSelectedCo = '';
        this.render();
    },

    renderClassStartupCards(activeSubject, classFilter) {
        const companies = state.data.companies || {};
        const classes = ['ALL', 'A', 'B', 'C', 'D', 'E', 'F', 'TEST'];
        const currentCls = classFilter || 'ALL';

        const filteredCids = Object.keys(companies).filter(cid => {
            const co = companies[cid];
            if (!co) return false;
            const isT = Boolean(co.isTestCompany || co.classGroup === 'TEST');
            if (currentCls === 'ALL' && isT) return false;
            return currentCls === 'ALL' || (co.classGroup || 'A') === currentCls;
        });

        const validOpts = this.getSubjectDeliverableFilterOptions(activeSubject);
        const selCrit = validOpts.some(o => o.id === this.evalSelectedCriterion) ? this.evalSelectedCriterion : 'ALL';

        const getCoBucket = (cid) => {
            const co = companies[cid];
            if (selCrit !== 'ALL') {
                return this.getCompanyCriterionEvalState(co, activeSubject, selCrit).bucket;
            }
            const g = co?.grades?.[activeSubject];
            const hasGrade = Boolean(g && g.final !== null && g.final !== undefined);
            if (activeSubject === 'ING') {
                return hasGrade ? 'GRADED' : 'PENDING';
            }
            const { pendingCount, resubmittedCount, awaitingSubsanacionCount } = this.getPendingEvalDocsForSubject(co, activeSubject);
            if (resubmittedCount > 0) return 'RESUBMITTED';
            if (pendingCount > 0) return 'PENDING';
            if (awaitingSubsanacionCount > 0) return 'AWAITING';
            if (hasGrade) return 'GRADED';
            return 'EMPTY';
        };
        const bucketOrder = { RESUBMITTED: 0, PENDING: 1, AWAITING: 2, GRADED: 3, EMPTY: 4 };
        const countsByBucket = { ALL: filteredCids.length, RESUBMITTED: 0, PENDING: 0, AWAITING: 0, GRADED: 0, EMPTY: 0 };
        const bucketMap = {};
        filteredCids.forEach(cid => {
            const b = getCoBucket(cid);
            bucketMap[cid] = b;
            countsByBucket[b] = (countsByBucket[b] || 0) + 1;
        });
        const statusFilter = this.evalOnlyResubmitted ? 'RESUBMITTED' : (this.evalStatusFilter || 'ALL');
        const toGradeCount = (countsByBucket.RESUBMITTED || 0) + (countsByBucket.PENDING || 0);
        const displayCids = (statusFilter === 'ALL'
            ? filteredCids
            : (statusFilter === 'TO_GRADE'
                ? filteredCids.filter(cid => bucketMap[cid] === 'RESUBMITTED' || bucketMap[cid] === 'PENDING')
                : filteredCids.filter(cid => bucketMap[cid] === statusFilter)))
            .slice()
            .sort((a, b) => {
                const oa = bucketOrder[bucketMap[a]] ?? 9;
                const ob = bucketOrder[bucketMap[b]] ?? 9;
                if (oa !== ob) return oa - ob;
                const ca = companies[a], cb = companies[b];
                const cmp = String(ca?.classGroup || 'A').localeCompare(String(cb?.classGroup || 'A'));
                return cmp !== 0 ? cmp : String(ca?.name || a).localeCompare(String(cb?.name || b));
            });

        const statusBtns = [
            { key: 'TO_GRADE', label: `🟡 Por corregir (${toGradeCount})` },
            { key: 'AWAITING', label: `↩️ Subsanando (${countsByBucket.AWAITING})` },
            { key: 'GRADED', label: `🟢 Calificadas (${countsByBucket.GRADED})` },
            { key: 'ALL', label: `Todas (${countsByBucket.ALL})` }
        ];
        const classTabsHtml = `
        <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible gap-1.5 mb-2.5 pb-1 sm:pb-0 items-center">
            ${statusBtns.map(sb => {
                const active = statusFilter === sb.key;
                const clsBtn = active
                    ? 'bg-mars-cyan text-black border-mars-cyan font-black'
                    : 'bg-black text-slate-300 border-slate-800 hover:text-white hover:border-slate-600';
                return `<button type="button" onclick="ui.setEvalStatusFilter('${sb.key}')" class="shrink-0 whitespace-nowrap min-h-[44px] lg:min-h-[36px] px-2.5 py-1 text-[11px] font-mono font-bold uppercase rounded border transition-colors ${clsBtn}">${sb.label}</button>`;
            }).join('')}
        </div>`;

        if (displayCids.length === 0) {
            return `
            <div class="mb-4">
                ${classTabsHtml}
                <div class="bg-black/50 border border-slate-800 p-4 text-center text-xs text-slate-400 italic">
                    No hay startups en este estado para la clase y materia seleccionadas.
                </div>
            </div>`;
        }

        const cardsHtml = displayCids.map(cid => {
            const co = companies[cid];
            const isSelected = (this.evalSelectedCo === cid);
            const g = co?.grades?.[activeSubject];
            const hasGrade = g && g.final !== null && g.final !== undefined;
            const { pendingCount, resubmittedCount, awaitingSubsanacionCount } = this.getPendingEvalDocsForSubject(co, activeSubject);

            let statusPill = '';
            let resubmittedPill = '';
            let directVisorBtn = '';
            if (selCrit !== 'ALL') {
                const critSt = this.getCompanyCriterionEvalState(co, activeSubject, selCrit);
                if (critSt.bucket === 'RESUBMITTED') {
                    resubmittedPill = `<span class="text-[10px] font-mono bg-cyan-950/90 text-mars-cyan border border-mars-cyan px-2 py-0.5 rounded font-black inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''}<span>Reenviado</span></span>`;
                } else if (critSt.bucket === 'PENDING') {
                    statusPill = `<span class="text-[10px] font-mono bg-amber-950/70 text-amber-300 border border-amber-500/50 px-2 py-0.5 rounded font-bold inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('yellow') : ''}<span>Entregado sin nota</span></span>`;
                } else if (critSt.bucket === 'AWAITING') {
                    statusPill = `<span class="text-[10px] font-mono bg-red-950/60 text-red-300 border border-red-500/40 px-2 py-0.5 rounded font-bold">↩ En corrección</span>`;
                } else if (critSt.bucket === 'GRADED') {
                    statusPill = `<span class="text-[10px] font-mono bg-emerald-950/70 text-emerald-300 border border-emerald-500/50 px-2 py-0.5 rounded font-bold inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>Nota: ${Number(critSt.scoreVal).toFixed(1)}</span></span>`;
                } else {
                    statusPill = `<span class="text-[10px] font-mono bg-slate-900 text-slate-400 border border-slate-800 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('slate') : ''}<span>Sin entrega</span></span>`;
                }
                directVisorBtn = `<button type="button" onclick="ui.openRubricGrader('${this.escapeJsArg(cid)}', '${this.escapeJsArg(activeSubject)}', '${this.escapeJsArg(selCrit)}')" class="min-h-[44px] lg:min-h-[32px] inline-flex items-center justify-center gap-1 px-2.5 py-1 bg-cyan-950/70 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black text-[11px] font-mono font-bold uppercase rounded transition-colors shrink-0" title="Corregir este entregable en Visor Split-Screen">${typeof marsIcon === 'function' ? marsIcon('target', 'w-4 h-4 shrink-0') : ''} Visor</button>`;
            } else {
                if (hasGrade && pendingCount > 0) {
                    statusPill = `<span class="text-[10px] font-mono bg-amber-950/70 text-amber-300 border border-amber-500/50 px-2 py-0.5 rounded font-bold inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>${Number(g.final).toFixed(2)} ·</span>${typeof marsDot === 'function' ? marsDot('yellow') : ''}<span>+${pendingCount} nuevos</span></span>`;
                } else if (hasGrade) {
                    statusPill = `<span class="text-[10px] font-mono bg-emerald-950/70 text-emerald-300 border border-emerald-500/50 px-2 py-0.5 rounded font-bold inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>Nota: ${Number(g.final).toFixed(2)}</span></span>`;
                } else if (pendingCount > 0) {
                    statusPill = `<span class="text-[10px] font-mono bg-amber-950/70 text-amber-300 border border-amber-500/50 px-2 py-0.5 rounded font-bold inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('yellow') : ''}<span>${pendingCount} doc(s) listos</span></span>`;
                } else if (awaitingSubsanacionCount > 0) {
                    statusPill = `<span class="text-[10px] font-mono bg-red-950/60 text-red-300 border border-red-500/40 px-2 py-0.5 rounded font-bold">↩ En corrección</span>`;
                } else if (activeSubject === 'ING') {
                    statusPill = `<span class="text-[10px] font-mono bg-cyan-950/60 text-cyan-300 border border-cyan-500/40 px-2 py-0.5 rounded font-bold inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('megaphone', 'w-4 h-4 shrink-0') : ''}<span>Evaluación directa en aula</span></span>`;
                } else {
                    statusPill = `<span class="text-[10px] font-mono bg-slate-900 text-slate-400 border border-slate-800 px-2 py-0.5 rounded">⚪ Sin entregas</span>`;
                }
                resubmittedPill = resubmittedCount > 0
                    ? `<span class="text-[10px] font-mono bg-cyan-950/90 text-mars-cyan border border-mars-cyan px-2 py-0.5 rounded font-black">🔄 ${resubmittedCount} Reenviado${resubmittedCount > 1 ? 's' : ''}</span>`
                    : '';
            }

            const bottleneckBadge = this.getEvalDeadlineBadgeHtml(co, activeSubject, selCrit);

            const cardBorderCls = isSelected
                ? 'bg-slate-900 border-2 border-mars-cyan ring-2 ring-mars-cyan/30 shadow-[0_0_12px_rgba(0,240,255,0.25)]'
                : (resubmittedPill ? 'bg-cyan-950/20 border border-mars-cyan/60 hover:border-mars-cyan hover:bg-slate-900/80' : 'bg-black/60 border border-slate-800 hover:border-slate-700 hover:bg-slate-900/60');

            if (selCrit !== 'ALL') {
                return `
                <div class="p-3 rounded transition-all min-h-[56px] flex flex-col justify-between gap-2 ${cardBorderCls}">
                    <button type="button" onclick="ui.selectEvalCo('${this.escapeJsArg(cid)}')" class="text-left w-full flex justify-between items-start gap-1 min-h-[44px] lg:min-h-0">
                        <span class="font-orbitron font-bold text-xs ${isSelected ? 'text-mars-cyan' : 'text-white'} truncate" title="${this.escapeHTML(co.name)}">
                            ${this.escapeHTML(co.name)}
                        </span>
                        <span class="text-[10px] font-mono px-1.5 py-0.5 bg-slate-800 text-slate-300 rounded shrink-0">
                            ${this.escapeHTML((co.classGroup || 'A').toUpperCase())}
                        </span>
                    </button>
                    <div class="w-full flex flex-wrap justify-between items-center gap-1.5">
                        <div class="flex items-center gap-1 flex-wrap">
                            ${resubmittedPill}
                            ${statusPill}
                            ${bottleneckBadge}
                        </div>
                        ${directVisorBtn}
                    </div>
                </div>`;
            }

            return `
            <button type="button" onclick="ui.selectEvalCo('${this.escapeJsArg(cid)}')" class="text-left p-3 rounded transition-all min-h-[56px] flex flex-col justify-between gap-1.5 ${cardBorderCls}">
                <div class="flex justify-between items-start gap-1 w-full">
                    <span class="font-orbitron font-bold text-xs ${isSelected ? 'text-mars-cyan' : 'text-white'} truncate" title="${this.escapeHTML(co.name)}">
                        ${this.escapeHTML(co.name)}
                    </span>
                    <span class="text-[10px] font-mono px-1.5 py-0.5 bg-slate-800 text-slate-300 rounded shrink-0">
                        ${this.escapeHTML((co.classGroup || 'A').toUpperCase())}
                    </span>
                </div>
                <div class="w-full flex flex-wrap justify-between items-center gap-1">
                    <div class="flex items-center gap-1 flex-wrap">
                        ${resubmittedPill}
                        ${statusPill}
                        ${bottleneckBadge}
                    </div>
                    ${isSelected ? '<span class="text-[10px] font-mono text-mars-cyan font-black">EVALUANDO ➔</span>' : ''}
                </div>
            </button>`;
        }).join('');

        return `
        <div class="mb-4">
            ${classTabsHtml}
            <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 max-h-[380px] overflow-y-auto p-1">
                ${cardsHtml}
            </div>
        </div>`;
    },

    selectEvalCo(cid) {
        this.evalSelectedCo = cid;
        const isCoordSel = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD'));
        if (!isCoordSel && String(state.user?.role || '').toUpperCase() !== 'BIO') {
            this.teacherEvalSubView = 'CARDS';
        }
        this.render();
        setTimeout(() => {
            const panel = document.getElementById('eval-company-panel');
            if (panel) {
                if (typeof this.scrollToElement === 'function') this.scrollToElement(panel, { behavior: 'smooth', highlight: false });
                else if (typeof panel.scrollIntoView === 'function') panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }, 60);
    },

    _evalDrafts: {},

    captureEvalDraft(subject) {
        if (!this.evalSelectedCo || !subject) return;
        const co = state.data?.companies?.[this.evalSelectedCo];
        const cfg = typeof RUBRIC_CONFIG !== 'undefined' ? RUBRIC_CONFIG[subject] : null;
        if (!co || !cfg) return;
        const scores = {};
        cfg.criteria.forEach(c => {
            const el = document.getElementById(`grade-${c.id}`);
            if (el && el.value !== '') {
                const val = parseFloat(String(el.value).replace(',', '.'));
                if (!isNaN(val) && val >= 0 && val <= 10) scores[c.id] = val;
            }
        });
        const fbEl = document.getElementById('eval-feedback');
        const feedback = fbEl ? String(fbEl.value || '') : '';
        const saved = co.grades?.[subject] || {};
        const savedScores = saved.scores || {};
        const savedFb = String(saved.feedback || '');
        const allKeys = new Set([...Object.keys(scores), ...Object.keys(savedScores)]);
        let dirty = feedback !== savedFb;
        if (!dirty) {
            for (const k of allKeys) {
                const a = scores[k] !== undefined ? Number(scores[k]) : null;
                const b = (savedScores[k] !== undefined && savedScores[k] !== null && savedScores[k] !== '') ? Number(savedScores[k]) : null;
                if (a !== b) { dirty = true; break; }
            }
        }
        const key = `${this.evalSelectedCo}:${subject}`;
        if (dirty) {
            this._evalDrafts[key] = { scores, feedback };
        } else {
            delete this._evalDrafts[key];
        }
    },

    hasUnsavedEvalDraft() {
        if (!this.evalSelectedCo) return false;
        const isCoord = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD'));
        const activeSubject = isCoord ? (this.coordEvalView === 'ACTA' || this.coordEvalView === 'ARCHIVE' ? null : this.coordEvalView) : state.user?.role;
        if (!activeSubject) return false;
        return Boolean(this._evalDrafts && this._evalDrafts[`${this.evalSelectedCo}:${activeSubject}`]);
    },

    clearEvalDraft(cid, subject) {
        if (this._evalDrafts && cid && subject) {
            delete this._evalDrafts[`${cid}:${subject}`];
        }
    },

    calcRealtimeGrade(subject) {
        const config = RUBRIC_CONFIG[subject];
        if (!config) return;
        let total = 0;
        let evalWeight = 0;
        let hasInvalid = false;
        config.criteria.forEach(c => {
            const el = document.getElementById(`grade-${c.id}`);
            if (el && el.value !== '') {
                const val = parseFloat(el.value);
                if (isNaN(val) || val < 0 || val > 10) {
                    hasInvalid = true;
                    el.classList.add('border-red-500', 'ring-2', 'ring-red-500/60');
                } else {
                    el.classList.remove('border-red-500', 'ring-2', 'ring-red-500/60');
                    total += val * c.weight;
                    evalWeight += c.weight;
                }
            } else if (el) {
                el.classList.remove('border-red-500', 'ring-2', 'ring-red-500/60');
            }
        });
        if (!hasInvalid) this.captureEvalDraft(subject);
        const display = document.getElementById('realtime-grade');
        if (display) display.innerText = hasInvalid ? 'ERR' : total.toFixed(2);
        const pctDisplay = document.getElementById('realtime-grade-pct');
        if (pctDisplay) {
            if (hasInvalid) {
                pctDisplay.innerText = '⚠️ Solo notas entre 0 y 10';
            } else if (evalWeight > 0 && evalWeight < 0.999) {
                pctDisplay.innerText = `(${Math.round(evalWeight * 100)}% eval. · Media parcial: ${(total / evalWeight).toFixed(2)})`;
            } else {
                pctDisplay.innerText = `(${Math.round(evalWeight * 100)}% de la rúbrica evaluado)`;
            }
        }
    },

    setEvalStatusFilter(status) {
        this.evalStatusFilter = status || 'ALL';
        this.evalOnlyResubmitted = (this.evalStatusFilter === 'RESUBMITTED');
        this.render();
    },

    handleGradeInputKeydown(e, subject, critId) {
        if (!e || e.key !== 'Enter') return;
        e.preventDefault();
        const inputs = Array.from(document.querySelectorAll('#eval-company-panel input[id^="grade-"]')).filter(el => el.offsetParent !== null);
        const idx = inputs.findIndex(el => el.id === `grade-${critId}`);
        if (idx >= 0 && idx < inputs.length - 1) {
            inputs[idx + 1].focus();
            inputs[idx + 1].select?.();
        } else {
            this.saveGrade(subject, true);
        }
    },

    navigateEvalCompany(delta, subject, onlyPending = false) {
        const cls = this.evalClassFilter || this.currentClassFilter || 'ALL';
        const isCoord = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD') || String(state.user?.role || '').toLowerCase() === 'coordinador');
        const companies = state.data?.companies || {};
        const cids = Object.keys(companies)
            .filter(cid => {
                const c = companies[cid];
                if (!c) return false;
                if (!isCoord && (c.isTestCompany || c.classGroup === 'TEST')) return false;
                if (cls === 'ALL') return !(c.isTestCompany || c.classGroup === 'TEST');
                return (c.classGroup || 'A') === cls;
            })
            .sort((a, b) => {
                const ca = companies[a], cb = companies[b];
                const cmp = String(ca?.classGroup || 'A').localeCompare(String(cb?.classGroup || 'A'));
                return cmp !== 0 ? cmp : String(ca?.name || a).localeCompare(String(cb?.name || b));
            });
        if (cids.length === 0) return;
        const curIdx = cids.indexOf(this.evalSelectedCo);
        if (onlyPending) {
            const critOpts = this.getSubjectDeliverableFilterOptions(subject);
            const activeCrit = critOpts.some(o => o.id === this.evalSelectedCriterion) ? this.evalSelectedCriterion : 'ALL';
            const startOffset = curIdx < 0 ? 0 : 1;
            const baseIdx = curIdx < 0 ? 0 : curIdx;
            const subViewNow = this.teacherEvalSubView || 'CARDS';
            const skipCurrentInCards = (curIdx >= 0 && subViewNow === 'CARDS' && activeCrit !== 'ALL');
            for (let step = 0; step < cids.length; step++) {
                const candCid = cids[(baseIdx + startOffset + step) % cids.length];
                if (skipCurrentInCards && candCid === this.evalSelectedCo) continue;
                const cand = companies[candCid];
                let isPend = false;
                if (subject === 'ING') {
                    isPend = !(cand?.grades?.ING && cand.grades.ING.final !== null && cand.grades.ING.final !== undefined);
                } else if (activeCrit !== 'ALL') {
                    const b = this.getCompanyCriterionEvalState(cand, subject, activeCrit).bucket;
                    isPend = (b === 'PENDING' || b === 'RESUBMITTED');
                } else {
                    isPend = (this.getPendingEvalDocsForSubject(cand, subject).pendingCount > 0);
                }
                if (isPend) {
                    this.selectEvalCo(candCid);
                    return;
                }
            }
            return this.notify("¡Sin más entregas pendientes en este filtro de clase!", "success");
        }
        const nextIdx = curIdx < 0 ? 0 : (curIdx + delta + cids.length) % cids.length;
        this.selectEvalCo(cids[nextIdx]);
    },

    renderSubjectDeliverablesTable(subject) {
        const colsBySubject = {
            FYQ: [
                { key: 'preliminaryReport', label: 'Inf. Preliminar' },
                { key: 'hoja_taller_fyq', label: 'Hoja Taller' },
                { key: 'flightDiary_f2', label: 'Diario Vuelo F2' },
                { key: 'flightDiary_f3', label: 'Diario Vuelo F3' },
                { key: 'technicalReport', label: 'Inf. Final' }
            ],
            ECO: [
                { key: 'budgetInitial', label: 'Pres. Inicial' },
                { key: 'budgetPostProto', label: 'Libro Ing-Gas FII' },
                { key: 'balanceSheet', label: 'Libro Ing-Gas FIII' },
                { key: 'incomeStatement', label: 'Análisis ECO' }
            ],
            LYE: [
                { key: 'brandIdentity_dec', label: 'Identidad Dic' },
                { key: 'brandIdentity_apr', label: 'Identidad Abr' },
                { key: 'businessModelDoc', label: 'BM Escrito' },
                { key: 'businessModelCanvas', label: 'BM Canvas' },
                { key: 'decisionDiary_dec', label: 'Bitácora Dic' },
                { key: 'decisionDiary_apr', label: 'Bitácora Abr' }
            ],
            LEN: [
                { key: 'investorDossier', label: 'Dossier Inversores' },
                { key: 'lenPressRelease', label: 'Nota de prensa' },
                { key: 'lenAd', label: 'Anuncio publicitario' },
                { key: 'lenReportage', label: 'Reportaje' },
                { key: 'lenNews', label: 'Noticia' }
            ],
            MAT: [
                { key: 'goniometerEvidence', label: 'Goniómetro' },
                { key: 'mathReportDist', label: 'Dist. Conocida' },
                { key: 'mathReportTwoPoints', label: 'Dos Puntos' },
                { key: 'mathReportFinal', label: 'Informe Final' }
            ],
            ING: []
        };
        const cols = colsBySubject[subject] || [];
        const cls = this.evalClassFilter || this.currentClassFilter || 'ALL';
        const companies = state.data?.companies || {};
        const cids = Object.keys(companies)
            .filter(cid => {
                const c = companies[cid];
                if (!c) return false;
                if (cls === 'ALL') return !(c.isTestCompany || c.classGroup === 'TEST');
                return (c.classGroup || 'A') === cls;
            })
            .sort((a, b) => {
                const ca = companies[a], cb = companies[b];
                const cmp = String(ca?.classGroup || 'A').localeCompare(String(cb?.classGroup || 'A'));
                return cmp !== 0 ? cmp : String(ca?.name || a).localeCompare(String(cb?.name || b));
            });

        const rowsHtml = cids.map(cid => {
            const co = companies[cid];
            const g = co.grades?.[subject];
            const gradeStr = (g && g.final !== null && g.final !== undefined) ? Number(g.final).toFixed(2) : '--';
            const cells = cols.map(col => {
                let rawUrl = '';
                let returned = false;
                let ceoPending = false;
                let autoEscalated = false;
                if (col.key.startsWith('PR:') || ['lenPressRelease', 'lenAd', 'lenReportage', 'lenNews'].includes(col.key)) {
                    const prPh = col.key.startsWith('PR:')
                        ? col.key.slice(3)
                        : ({ lenPressRelease: 'I', lenAd: 'II', lenReportage: 'III', lenNews: 'IV' }[col.key]);
                    const d = co.deliverables?.[col.key];
                    const dUrl = typeof d === 'string' ? d : (d?.driveUrl || d?.url || '');
                    const pr = co.pressReleases?.[prPh];
                    if (dUrl) {
                        rawUrl = dUrl;
                        returned = Boolean(typeof d === 'object' && d?.returnByTeacher);
                        const st = typeof d === 'object' ? (d?.status || '') : '';
                        ceoPending = st === 'SUBMITTED_TO_CEO' || st === 'PENDIENTE_CEO' || st === 'EN_TALLER_OPERARIO' || st === 'PENDIENTE_REVISION_CEO' || st === 'DEVUELTO_A_TECNICO';
                        autoEscalated = Boolean(typeof d === 'object' && d?.autoEscalatedByDeadline && st === 'DELIVERED_TO_TEACHER');
                    } else {
                        rawUrl = pr?.driveUrl || '';
                        returned = (pr?.status === 'RETURNED' || pr?.status === 'RETURNED_BY_TEACHER');
                    }
                } else {
                    const d = co.deliverables?.[col.key];
                    rawUrl = typeof d === 'string' ? d : (d?.driveUrl || d?.url || '');
                    returned = Boolean(typeof d === 'object' && d?.returnByTeacher);
                    const st = typeof d === 'object' ? (d?.status || '') : '';
                    ceoPending = st === 'SUBMITTED_TO_CEO' || st === 'PENDIENTE_CEO' || st === 'EN_TALLER_OPERARIO' || st === 'PENDIENTE_REVISION_CEO' || st === 'DEVUELTO_A_TECNICO';
                    autoEscalated = Boolean(typeof d === 'object' && d?.autoEscalatedByDeadline && st === 'DELIVERED_TO_TEACHER');
                }
                const valid = rawUrl && (typeof GOOGLE_DRIVE_REGEX !== 'undefined' ? GOOGLE_DRIVE_REGEX.test(rawUrl) : /^https:\/\/(docs|drive)\.google\.com\//i.test(rawUrl));
                if (!valid) return `<td class="py-2 px-2 text-slate-500 font-mono text-center">—</td>`;
                const pdfUrl = typeof this.getGooglePdfExportUrl === 'function' ? this.getGooglePdfExportUrl(rawUrl) : '';
                const badgeCls = returned ? 'text-red-300 border-red-500/50 bg-red-950/40' : (ceoPending ? 'text-amber-300 border-amber-500/40 bg-amber-950/30' : (autoEscalated ? 'text-amber-300 border-amber-400 bg-amber-950/60' : 'text-emerald-300 border-emerald-500/40 bg-emerald-950/30'));
                const docIconTxt = returned ? '↩️' : (ceoPending ? '⏳' : (autoEscalated ? '⚡ Plazo ·' : '🔗'));
                const docTitleAttr = autoEscalated ? ' title="Elevado automáticamente por plazo (< 24 h y tras margen CEO)"' : '';
                const safeRawHref = (typeof this.sanitizeDriveUrl === 'function') ? this.sanitizeDriveUrl(rawUrl) : encodeURI(rawUrl).replace(/"/g, '&quot;');
                const safePdfHref = (pdfUrl && typeof this.sanitizeDriveUrl === 'function') ? this.sanitizeDriveUrl(pdfUrl) : (pdfUrl ? encodeURI(pdfUrl).replace(/"/g, '&quot;') : '');
                if (!safeRawHref) return `<td class="py-2 px-2 text-slate-500 font-mono text-center">—</td>`;
                return `<td class="py-1.5 px-2 text-center"><div class="inline-flex items-center gap-1"><a href="${safeRawHref}" target="_blank" rel="noopener noreferrer"${docTitleAttr} class="min-h-[44px] inline-flex items-center px-2 py-1 rounded border text-[11px] font-mono font-bold ${badgeCls}">${docIconTxt} Doc ↗</a>${safePdfHref ? `<a href="${safePdfHref}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-1.5 py-1 rounded border border-slate-700 bg-slate-900 text-slate-200 text-[10px] font-mono">PDF</a>` : ''}</div></td>`;
            }).join('');
            return `
            <tr class="border-b border-mars-border/30 hover:bg-mars-cyan/5">
                <td class="py-1.5 px-2 sticky left-0 bg-slate-950 z-10 border-r border-mars-border/60">
                    <button type="button" onclick="ui.teacherEvalSubView='CARDS'; ui.selectEvalCo('${this.escapeJsArg(cid)}');" class="min-h-[44px] inline-flex items-center text-left text-mars-cyan hover:text-white font-orbitron font-bold underline decoration-dashed underline-offset-4 max-w-[135px] sm:max-w-[240px] truncate">${this.escapeHTML(co.name)} [${this.escapeHTML(co.classGroup || 'A')}]</button>
                </td>
                ${cells}
                <td class="py-1.5 px-2 font-mono font-black text-center ${gradeStr === '--' ? 'text-slate-500' : 'text-mars-green'}">${gradeStr}</td>
            </tr>`;
        }).join('');

        return `
        <div class="terminal-border bg-mars-card p-4 w-full overflow-hidden">
            <div class="mb-3 flex flex-wrap justify-between items-center gap-2 border-b border-slate-800 pb-2">
                <div>
                    <h4 class="font-orbitron text-mars-cyan text-xs uppercase tracking-widest">Tabla de Entregas · ${this.escapeHTML(RUBRIC_CONFIG[subject]?.name || subject)}</h4>
                    <p class="text-[11px] text-slate-300">Pulsa cualquier nombre de empresa para abrir su rúbrica y poner nota.</p>
                </div>
            </div>
            ${cols.length === 0
                ? `<p class="text-xs text-slate-300 py-4">Esta asignatura es de evaluación directa en aula (sin enlaces Drive). Cambia a «📝 Calificar» para puntuar.</p>`
                : `<div class="overflow-x-auto max-h-[calc(100dvh-240px)] min-h-[200px] overflow-y-auto w-full">
                    <table class="w-full text-left text-xs whitespace-nowrap min-w-max border-separate border-spacing-0">
                        <thead class="text-slate-300 uppercase sticky top-0 bg-slate-900 z-20">
                            <tr>
                                <th class="py-2.5 px-2 sticky top-0 left-0 bg-slate-900 z-30 border-r border-b border-mars-border">Startup (${cids.length})</th>
                                ${cols.map(c => `<th class="px-2 text-center sticky top-0 bg-slate-900 z-20 border-b border-mars-border">${this.escapeHTML(c.label)}</th>`).join('')}
                                <th class="px-2 text-center text-mars-yellow sticky top-0 bg-slate-900 z-20 border-b border-mars-border">Nota ${this.escapeHTML(subject)}</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>`}
        </div>
        ${this.renderClassSnapshotBar(subject)}`;
    },

    exportSubjectGradesCSV(subject) {
        const config = RUBRIC_CONFIG[subject];
        if (!config) return;
        const classFilter = this.evalClassFilter || this.currentClassFilter || 'ALL';
        const esc = (v) => this.escapeCSVCell ? this.escapeCSVCell(v) : `"${String(v ?? '').replace(/"/g, '""')}"`;
        const headers = ['Empresa', 'Clase', ...config.criteria.map(c => `${c.name} (${Math.round(c.weight * 100)}%)`), '% Evaluado', `Nota ${subject}`, 'Media Parcial', 'Observaciones'];
        let csv = '\uFEFF' + headers.map(esc).join(';') + '\n';
        const cids = Object.keys(state.data.companies || {})
            .filter(cid => {
                const co = state.data.companies[cid];
                if (!co) return false;
                const cls = co.classGroup || 'A';
                if (classFilter === 'ALL') return !(co.isTestCompany || cls === 'TEST');
                return cls === classFilter;
            })
            .sort((a, b) => {
                const ca = state.data.companies[a], cb = state.data.companies[b];
                const cmp = String(ca?.classGroup || 'A').localeCompare(String(cb?.classGroup || 'A'));
                return cmp !== 0 ? cmp : String(ca?.name || a).localeCompare(String(cb?.name || b));
            });

        cids.forEach(cid => {
            const co = state.data.companies[cid];
            const g = co.grades?.[subject] || {};
            let total = 0;
            let evalW = 0;
            const critVals = config.criteria.map(c => {
                const v = g.scores?.[c.id];
                if (v !== undefined && v !== null && v !== '') {
                    const num = Number(v);
                    if (!isNaN(num)) {
                        total += num * c.weight;
                        evalW += c.weight;
                        return num.toFixed(2);
                    }
                }
                return '';
            });
            const pct = Math.round(evalW * 100) + '%';
            const finalStr = (g.final !== undefined && g.final !== null) ? Number(g.final).toFixed(2) : (evalW > 0 ? total.toFixed(2) : '');
            const partialStr = evalW > 0 ? (total / evalW).toFixed(2) : '';
            const row = [co.name || cid, co.classGroup || 'A', ...critVals, pct, finalStr, partialStr, g.feedback || ''];
            csv += row.map(esc).join(';') + '\n';
        });
        const suffix = classFilter === 'ALL' ? 'todas' : `clase_${classFilter}`;
        this.downloadFile(csv, 'csv', `marsket_notas_${subject.toLowerCase()}_${suffix}.csv`);
    },

    async saveGrade(subject, goNext = false) {
        if (!this.evalSelectedCo) return this.notify("Seleccione una startup primero.", "warning");
        if (this.acquireActionLock && !this.acquireActionLock(`save-grade-${subject}-${this.evalSelectedCo}`, 1200)) return;
        const config = RUBRIC_CONFIG[subject];
        const co = state.data.companies[this.evalSelectedCo];
        if (!co) return;
        
        let scores = {};
        let total = 0;
        let allFilled = true;
        let evaluatedWeight = 0;
        
        for (const c of config.criteria) {
            const el = document.getElementById(`grade-${c.id}`);
            if (el && el.value !== '') {
                const val = parseFloat(el.value);
                if (isNaN(val) || val < 0 || val > 10) {
                    this.highlightInvalidField?.(`La nota en "${c.name}" debe estar entre 0 y 10.`, el);
                    return this.notify(`Nota fuera de rango [0–10] en "${c.name}".`, "error");
                }
                scores[c.id] = val;
                total += val * c.weight;
                evaluatedWeight += c.weight;
            } else {
                allFilled = false;
            }
        }

        const scoredCount = Object.keys(scores).length;
        const finalGradeVal = scoredCount > 0 ? total : null;

        // Capturar dictamen antes de cualquier apertura modal o redibujado de interfaz
        const elFeedback = document.getElementById('eval-feedback');
        const feedback = elFeedback ? this.cleanInput(elFeedback.value) : '';
        const targetCid = this.evalSelectedCo;
        
        const commitGrade = async () => {
            const liveCo = state.data?.companies?.[targetCid];
            if (!liveCo) return;

            let maxDocTs = 0;
            const clearDocKeys = [];
            const docToCritEval = {
                FYQ: { preliminaryReport: 'c1', hoja_taller_fyq: 'c_ws', technicalReport: 'c2', flightDiary_f2: 'c4', flightDiary_f3: 'c5' },
                ECO: { budgetInitial: 'c2', budgetPostProto: 'c4', balanceSheet: 'c3', incomeStatement: 'c5' },
                LYE: { brandIdentity_dec: 'c1', brandIdentity_apr: 'c2', businessModelDoc: 'c3', businessModelCanvas: 'c4', decisionDiary_dec: 'c5', decisionDiary_apr: 'c6' },
                LEN: { investorDossier: 'c2', lenPressRelease: 'c3', lenAd: 'c4', lenReportage: 'c5', lenNews: 'c6' },
                MAT: { goniometerEvidence: 'c1', mathReportDist: 'c2', mathReportTwoPoints: 'c3', mathReportFinal: 'c4' }
            };
            const subjDocCrit = docToCritEval[subject] || {};
            const subjDefs = (typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : []).filter(d => d.subject === subject);
            subjDefs.forEach(d => {
                const docItem = liveCo.deliverables?.[d.key];
                const mappedCrit = subjDocCrit[d.key];
                const hasCritScore = !mappedCrit || scores[mappedCrit] !== undefined;
                if (docItem && typeof docItem === 'object') {
                    if (hasCritScore && docItem.status === 'DELIVERED_TO_TEACHER' && (docItem.resubmittedAfterTeacherReturn || docItem.wasTeacherReturned)) {
                        delete docItem.resubmittedAfterTeacherReturn;
                        delete docItem.wasTeacherReturned;
                        clearDocKeys.push(d.key);
                        const prevTs = Date.parse(docItem.updatedAt) || Number(docItem.updatedAt) || 0;
                        const clearedTs = Math.max(Date.now(), prevTs + 1);
                        docItem.updatedAt = new Date(clearedTs).toISOString();
                        if (clearedTs > maxDocTs) maxDocTs = clearedTs;
                    } else if (docItem.updatedAt) {
                        const ts = Date.parse(docItem.updatedAt) || Number(docItem.updatedAt) || 0;
                        if (ts > maxDocTs) maxDocTs = ts;
                    }
                }
            });
            const clearPressReleasePhases = [];
            if (subject === 'LEN' && liveCo.pressReleases) {
                const lenPhToCrit = { I: 'c3', II: 'c4', III: 'c5', IV: 'c6' };
                Object.entries(liveCo.pressReleases).forEach(([phKey, pr]) => {
                    const prCrit = lenPhToCrit[phKey];
                    const hasPrCritScore = prCrit && scores[prCrit] !== undefined;
                    if (pr && hasPrCritScore) {
                        if (pr.resubmittedAfterTeacherReturn) {
                            pr.resubmittedAfterTeacherReturn = false;
                            clearPressReleasePhases.push(phKey);
                        }
                        if (pr.wasTeacherReturned) {
                            pr.wasTeacherReturned = false;
                            if (!clearPressReleasePhases.includes(phKey)) clearPressReleasePhases.push(phKey);
                        }
                    }
                    const ts = pr ? Math.max(Number(pr.updatedAt) || 0, Number(pr.publishedAt) || 0) : 0;
                    if (ts > maxDocTs) maxDocTs = ts;
                });
            }
            liveCo.grades = liveCo.grades || {};
            const prevGradeTs = Number(liveCo.grades[subject]?.updatedAt) || 0;
            const prevBreakdowns = liveCo.grades[subject]?.rubricBreakdowns;
            const syncedBreakdowns = {};
            if (prevBreakdowns && typeof prevBreakdowns === 'object') {
                Object.entries(prevBreakdowns).forEach(([bCrit, bVal]) => {
                    if (scores[bCrit] === undefined || !bVal || typeof bVal !== 'object') return;
                    if (bVal.totalScore !== undefined && Math.abs(Number(bVal.totalScore) - Number(scores[bCrit])) > 0.005) return;
                    syncedBreakdowns[bCrit] = bVal;
                });
            }
            const monoGradeTs = Math.max(Date.now(), maxDocTs + 1, prevGradeTs + 1);
            liveCo.grades[subject] = { 
                scores, 
                feedback, 
                final: finalGradeVal,
                updatedAt: monoGradeTs,
                gradedBy: state.user?.role || 'DOCENTE',
                ...(Object.keys(syncedBreakdowns).length > 0 ? { rubricBreakdowns: syncedBreakdowns } : {})
            };
            liveCo.updatedAt = monoGradeTs;
            
            if (typeof telemetry !== 'undefined' && telemetry.log) {
                telemetry.log("EVALUACIÓN", `Nota ${subject} registrada a ${liveCo.name}: ${finalGradeVal !== null ? finalGradeVal.toFixed(2) : 'Sin nota (solo feedback)'}`);
            }

            const subjectRoleMap = { FYQ: 'TECNICO', LYE: 'MARKETING', ECO: 'FINANZAS', MAT: 'OPERACIONES_IA', LEN: 'MARKETING', ING: 'MARKETING' };
            const targetRole = subjectRoleMap[subject] || 'CEO';
            const notifMsg = finalGradeVal !== null
                ? `Calificación de ${subject} registrada por el docente: ${finalGradeVal.toFixed(2)} / 10`
                : `Observación docente de ${subject} registrada (pendiente de calificación numérica).`;
            const targetMeta = { view: 'dossier', subTab: 'eval' };
            if (typeof this._pushNotificationToCompany === 'function') {
                this._pushNotificationToCompany(liveCo, 'CEO', notifMsg, 'success', targetMeta);
                if (targetRole !== 'CEO') {
                    this._pushNotificationToCompany(liveCo, targetRole, notifMsg, 'success', targetMeta);
                }
            }

            state.saveLocalOnly();
            let cloudOk = false;
            let actErr = '';
            if (typeof state.executeAction === 'function') {
                const actRes = await state.executeAction('SAVE_GRADE', {
                    coId: targetCid,
                    subject,
                    grade: liveCo.grades[subject],
                    clearDocKeys,
                    ...(subject === 'LEN' ? { clearPressReleasePhases } : {}),
                    notifyMsg: notifMsg
                });
                cloudOk = Boolean(actRes && (actRes.success || actRes.ok));
                if (!cloudOk && actRes?.error) actErr = String(actRes.error);
            }
            if (!cloudOk && typeof state.pushToCloud === 'function') {
                cloudOk = Boolean(await state.pushToCloud(false));
            }

            if (!cloudOk) {
                const detail = actErr ? ` (${actErr})` : '';
                this.notify(`⚠️ Nota guardada solo en este equipo, pero NO confirmada en el servidor${detail}. Comprueba tu conexión e inténtalo de nuevo.`, "error");
                this.render();
                return;
            }
            state.isCloudOnline = true;
            this.clearEvalDraft(targetCid, subject);
            const serverGradeObj = state.data?.companies?.[targetCid]?.grades?.[subject];
            const effectiveFinal = (serverGradeObj && serverGradeObj.final !== undefined) ? serverGradeObj.final : finalGradeVal;
            if (typeof this.updateHUD === 'function') this.updateHUD();

            const evalPct = Math.round(evaluatedWeight * 100);
            this.notify(
                effectiveFinal !== null
                    ? (!allFilled
                        ? `✅ Calificación parcial guardada en servidor (${evalPct}% evaluado: ${Number(effectiveFinal).toFixed(2)} / 10).`
                        : `✅ Calificación de ${subject} guardada en servidor para ${liveCo.name}: ${Number(effectiveFinal).toFixed(2)}`)
                    : `✅ Observación de ${subject} guardada en servidor (sin computar 0.00 en Acta).`,
                "success"
            );
            if (goNext) {
                const classFilter = this.evalClassFilter || this.currentClassFilter || 'ALL';
                const sortedCids = Object.keys(state.data.companies || {}).sort((a, b) => {
                    const ca = state.data.companies[a], cb = state.data.companies[b];
                    const cmp = String(ca?.classGroup || 'A').localeCompare(String(cb?.classGroup || 'A'));
                    return cmp !== 0 ? cmp : String(ca?.name || a).localeCompare(String(cb?.name || b));
                });
                const critOpts = this.getSubjectDeliverableFilterOptions(subject);
                const activeCrit = critOpts.some(o => o.id === this.evalSelectedCriterion) ? this.evalSelectedCriterion : 'ALL';
                const isCoordGoNext = Boolean(state.user?.isCoordinator || String(state.user?.role || '').startsWith('COORD'));
                const nextPendingCid = sortedCids.find(cid => {
                    if (cid === targetCid) return false;
                    const candidate = state.data.companies[cid];
                    if (!candidate) return false;
                    const isT = Boolean(candidate.isTestCompany || candidate.classGroup === 'TEST');
                    if (!isCoordGoNext && isT) return false;
                    if (classFilter === 'ALL' && isT) return false;
                    if (classFilter !== 'ALL' && (candidate.classGroup || 'A') !== classFilter) return false;
                    if (subject === 'ING') {
                        const g = candidate.grades?.ING;
                        return !(g && g.final !== null && g.final !== undefined);
                    }
                    if (activeCrit !== 'ALL') {
                        const b = this.getCompanyCriterionEvalState(candidate, subject, activeCrit).bucket;
                        return (b === 'PENDING' || b === 'RESUBMITTED');
                    }
                    return this.getPendingEvalDocsForSubject(candidate, subject).pendingCount > 0;
                });
                if (nextPendingCid) {
                    this.selectEvalCo(nextPendingCid);
                    this.notify(`Siguiente pendiente: ${state.data.companies[nextPendingCid]?.name || nextPendingCid}`, "info");
                    return;
                }
                this.notify("¡Sin más entregas pendientes en este filtro de clase!", "success");
            }
            this.render();
        };

        await commitGrade();
    },

    exportActaCSV() {
        const weights = this.getGlobalWeights();
        const subOrder = ['FYQ','LYE','LEN','ECO','MAT','ING'];
        const classFilter = this.evalClassFilter || this.currentClassFilter || 'ALL';
        const headerWeights = subOrder.map(s => `${s}_${Math.round((weights[s] || 0) * 100)}%`).join(';');
        let csv = `\uFEFFEmpresa;Clase;${headerWeights};Peso_Evaluado_%;Nota_Global_Ponderada\n`;
        
        Object.values(state.data.companies || {})
            .filter(co => {
                if (!co) return false;
                if (classFilter === 'ALL' && (co.isTestCompany || co.classGroup === 'TEST')) return false;
                return classFilter === 'ALL' || (co.classGroup || 'A') === classFilter;
            })
            .sort((a, b) => {
                const cmp = String(a.classGroup || 'A').localeCompare(String(b.classGroup || 'A'));
                return cmp !== 0 ? cmp : String(a.name || '').localeCompare(String(b.name || ''));
            })
            .forEach(co => {
            const g = co.grades || {};
            const stats = this.computeCompanyActaEvalStats(co, weights);

            const vals = subOrder.map(s => {
                const hasGrade = g[s] && g[s].final !== null && g[s].final !== undefined;
                if (hasGrade) {
                    return Number(g[s].final).toFixed(2);
                }
                return '';
            });

            if (this.actaOnlyIncomplete && stats.isComplete) return;
            const finalNote = stats.evaluatedWeight > 0 ? stats.weightedTotal.toFixed(2) : '';
            const safeName = typeof this.escapeCSVCell === 'function' ? this.escapeCSVCell(co.name || '') : `"${(co.name || '').replace(/"/g, '""')}"`;
            const safeClass = typeof this.escapeCSVCell === 'function' ? this.escapeCSVCell(co.classGroup || 'A') : `"${co.classGroup || 'A'}"`;
            csv += `${safeName};${safeClass};${vals.join(';')};${stats.pctEvalLabel};${finalNote}\n`;
        });
        const suffix = classFilter === 'ALL' ? 'oficial' : `clase_${classFilter}`;
        this.downloadFile(csv, 'csv', `marsket_acta_ponderada_${suffix}.csv`);
    },

    modalTeacherReturnPressRelease(coId, phaseKey) {
        if (!state.user || !state.user.admin) return;
        const co = state.data.companies[coId];
        if (!co || !co.pressReleases?.[phaseKey]) return;

        const reasonsList = (typeof CEO_RETURN_REASONS !== 'undefined' && CEO_RETURN_REASONS.length > 0)
            ? CEO_RETURN_REASONS
            : [
                { id: 'PERMISOS_DRIVE_BLOQUEADOS', label: 'El enlace de Drive pide permiso o no es público de lectura' },
                { id: 'PLANTILLA_INCORRECTA', label: 'No usa la plantilla oficial o está incompleta' },
                { id: 'DATOS_INSUFICIENTES', label: 'Falta redactar el cuerpo, evidencias o rigor lingüístico' }
            ];
        const optionsHtml = reasonsList.map(r => `<option value="${this.escapeAttr(r.id)}">${this.escapeHTML(r.label)}</option>`).join('');

        const prMeta = this.getLenPublicationMeta ? this.getLenPublicationMeta(phaseKey) : { shortName: `Publicación Fase ${phaseKey}`, definite: `la publicación de Fase ${phaseKey}` };
        const bodyHtml = `
            <div class="space-y-4 font-mono text-xs">
                <div class="bg-red-950/40 border border-red-500/40 p-3 text-red-200 rounded">
                    <strong>${this.escapeHTML(prMeta.shortName)} · Fase ${this.escapeHTML(phaseKey)}</strong><br>
                    Startup: <span class="text-white font-bold">${this.escapeHTML(co.name || coId)}</span>
                </div>
                <div>
                    <label for="teacher-return-pr-reason" class="text-xs text-mars-yellow uppercase font-bold block mb-1">1. Motivo Tipificado de Subsanación</label>
                    <select id="teacher-return-pr-reason" class="w-full min-h-[44px] bg-black border border-slate-700 p-2 text-xs text-white outline-none focus:border-red-400">
                        ${optionsHtml}
                    </select>
                </div>
                ${this.renderSubsanacionDaysPickerHtml ? this.renderSubsanacionDaysPickerHtml('teacher-return-pr-days', 'teacher-return-pr-deadline-preview', 3, `<input aria-label="Plazo de corrección de la publicación en días" type="number" id="teacher-return-pr-days" min="3" max="45" step="1" value="3" oninput="ui.updateSubsanacionDeadlinePreview('teacher-return-pr-days', 'teacher-return-pr-deadline-preview')" class="w-20 min-h-[44px] sm:min-h-[36px] bg-black border border-mars-cyan/60 text-white text-center font-mono text-sm font-bold px-2 py-1 rounded outline-none focus:border-white">`) : ''}
                <div>
                    <label for="teacher-return-pr-drive-url" class="text-xs text-mars-cyan uppercase font-bold block mb-1">2. Documento con Correcciones Docentes (Opcional)</label>
                    <div class="flex flex-col sm:flex-row gap-2">
                        <input type="url" id="teacher-return-pr-drive-url" placeholder="https://docs.google.com/... (opcional)" class="flex-1 min-h-[44px] bg-black border border-slate-700 p-2 text-xs text-white outline-none focus:border-mars-cyan">
                        ${this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('teacher-return-pr-drive-url') : ''}
                    </div>
                </div>
            </div>
        `;
        const actions = `
            <button type="button" onclick="ui.confirmTeacherReturnPressRelease('${this.escapeJsArg(coId)}', '${this.escapeJsArg(phaseKey)}')" class="min-h-[44px] bg-red-600 text-white font-black px-5 py-2 text-xs uppercase hover:bg-red-500 transition-all">Devolver ${this.escapeHTML(prMeta.shortName)}</button>
        `;
        this.showModal(`Devolver ${prMeta.shortName}`, bodyHtml, actions);
    },

    async confirmTeacherReturnPressRelease(coId, phaseKey) {
        if (!state.user || !state.user.admin) return false;
        const co = state.data.companies[coId];
        const pr = co?.pressReleases?.[phaseKey];
        if (!pr) return false;
        if (this.acquireActionLock && !this.acquireActionLock(`return-pr-${coId}-${phaseKey}`, 1200)) return false;

        const reasonEl = document.getElementById('teacher-return-pr-reason');
        const reasonsList = (typeof CEO_RETURN_REASONS !== 'undefined' && CEO_RETURN_REASONS.length > 0) ? CEO_RETURN_REASONS : [];
        const rawReasonVal = reasonEl ? String(reasonEl.value || '').trim() : '';
        const matchedReason = reasonsList.find(r => r.id === rawReasonVal || r.label === rawReasonVal);
        const reasonId = matchedReason ? matchedReason.id : (rawReasonVal || 'REVISION_PENDIENTE');
        const reason = matchedReason ? matchedReason.label : (rawReasonVal || 'Subsanación requerida por el docente.');
        const elPrDays = document.getElementById('teacher-return-pr-days');
        const subsanacionDays = elPrDays ? parseInt(elPrDays.value, 10) : 3;
        if (!Number.isFinite(subsanacionDays) || subsanacionDays < 3) {
            return this.notify('El plazo mínimo de subsanación es de 3 días.', 'error');
        }
        const safeSubDays = Math.min(45, subsanacionDays);
        const subDlStr = typeof state.computeMadridSubsanacionDeadline === 'function'
            ? state.computeMadridSubsanacionDeadline(safeSubDays)
            : '';
        const driveInputEl = document.getElementById('teacher-return-pr-drive-url');
        const rawUrl = driveInputEl ? driveInputEl.value.trim() : '';

        let validatedUrl = '';
        if (rawUrl) {
            const urlCheck = this.validateStudentDriveUrl
                ? this.validateStudentDriveUrl(rawUrl, driveInputEl, { required: false, label: 'las correcciones docentes' })
                : { valid: true, url: rawUrl };
            if (!urlCheck || !urlCheck.valid) return false;
            validatedUrl = urlCheck.url || '';
        }

        const lenPrMap = { I: 'lenPressRelease', II: 'lenAd', III: 'lenReportage', IV: 'lenNews' };
        const dKey = lenPrMap[phaseKey];
        if (!dKey || typeof state.executeAction !== 'function') {
            this.notify('⚠️ No se encontró la clave de entregable de prensa para sincronizar.', 'error');
            return false;
        }

        const prMetaConfirm = this.getLenPublicationMeta ? this.getLenPublicationMeta(phaseKey) : { shortName: `Publicación Fase ${phaseKey}`, definite: `la publicación de Fase ${phaseKey}` };
        const teacherName = state.user?.role || 'DOCENTE';
        const prevPrSnap = JSON.parse(JSON.stringify(pr));
        const prevDelivSnap = (co.deliverables && Object.prototype.hasOwnProperty.call(co.deliverables, dKey))
            ? JSON.parse(JSON.stringify(co.deliverables[dKey]))
            : undefined;
        const prevUpdatedAt = co.updatedAt;

        let res = null;
        try {
            res = await state.executeAction('DOCENTE_REVIEW_DELIVERABLE', {
                coId,
                key: dKey,
                action: 'RETURN',
                reasonId,
                reasonText: reason,
                returnDriveUrl: validatedUrl,
                returnByTeacherRole: teacherName,
                subsanacionDays: safeSubDays
            });
        } catch (_) {
            res = { ok: false, success: false, error: 'Error de conexión' };
        }

        if (!res || (!res.ok && !res.success)) {
            co.pressReleases[phaseKey] = prevPrSnap;
            if (prevDelivSnap === undefined) {
                if (co.deliverables) delete co.deliverables[dKey];
            } else {
                co.deliverables = co.deliverables || {};
                co.deliverables[dKey] = prevDelivSnap;
            }
            if (prevUpdatedAt === undefined) delete co.updatedAt;
            else co.updatedAt = prevUpdatedAt;
            state.saveLocalOnly();
            this.notify(`⚠️ No se pudo devolver ${prMetaConfirm.definite} en el servidor: ${res?.error || 'Error de conexión'}`, 'error');
            return false;
        }

        const liveCo = state.data.companies?.[coId] || co;
        const livePr = liveCo.pressReleases?.[phaseKey] || pr;
        const prevPrTs = Math.max(Number(livePr.updatedAt) || 0, Number(livePr.publishedAt) || 0, Number(livePr.returnedAt) || 0);
        const nowTs = Math.max(Date.now(), prevPrTs + 1);
        livePr.status = 'RETURNED';
        livePr.resubmittedAfterTeacherReturn = false;
        livePr.returnReasonId = reasonId;
        livePr.returnReason = reason;
        livePr.returnDriveUrl = validatedUrl || null;
        livePr.returnedByTeacher = teacherName;
        const serverPrSubDl = res?.company?.deliverables?.[dKey]?.subsanacionDeadline || subDlStr;
        const serverPrSubDays = Number(res?.company?.deliverables?.[dKey]?.subsanacionDays) >= 3
            ? Number(res.company.deliverables[dKey].subsanacionDays)
            : safeSubDays;
        livePr.subsanacionDays = serverPrSubDays;
        if (serverPrSubDl) livePr.subsanacionDeadline = serverPrSubDl;
        livePr.returnedAt = nowTs;
        livePr.updatedAt = nowTs;
        liveCo.deliverables = liveCo.deliverables || {};
        const prevDelivLive = (liveCo.deliverables[dKey] && typeof liveCo.deliverables[dKey] === 'object') ? liveCo.deliverables[dKey] : {};
        liveCo.deliverables[dKey] = {
            ...prevDelivLive,
            driveUrl: prevDelivLive.driveUrl || livePr.driveUrl || '',
            status: 'CEO_REVISION',
            returnByTeacher: true,
            returnByTeacherRole: teacherName,
            returnReasonId: reasonId,
            returnReason: reason,
            returnDriveUrl: validatedUrl || null,
            resubmittedAfterTeacherReturn: false,
            wasTeacherReturned: false,
            subsanacionDays: serverPrSubDays,
            ...(serverPrSubDl ? { subsanacionDeadline: serverPrSubDl } : {}),
            returnedAt: new Date(nowTs).toISOString(),
            updatedAt: new Date(nowTs).toISOString()
        };

        if (Array.isArray(state.data.pressReleases)) {
            const globalPr = state.data.pressReleases.find(p => p.coId === coId && p.phase === phaseKey);
            if (globalPr) {
                globalPr.status = 'RETURNED';
                globalPr.resubmittedAfterTeacherReturn = false;
                globalPr.returnReasonId = reasonId;
                globalPr.returnReason = reason;
                globalPr.returnDriveUrl = validatedUrl || null;
                globalPr.updatedAt = nowTs;
            }
        }
        liveCo.updatedAt = nowTs;

        const pieceLabel = `${prMetaConfirm.definite} de Fase ${phaseKey}`;
        const prDlLabel = (serverPrSubDl && typeof state.formatSubsanacionDeadlineLabel === 'function')
            ? state.formatSubsanacionDeadlineLabel(serverPrSubDl)
            : serverPrSubDl;
        const notifMsg = `El docente (${teacherName}) requiere subsanar ${pieceLabel}.${prDlLabel ? ` Plazo hasta el ${prDlLabel} (${serverPrSubDays} días).` : ''} Motivo: ${reason}`;
        const delivTarget = { view: 'role_deliverables', section: 'deliverables', docKey: dKey, phase: phaseKey };
        this.pushNotification(coId, 'CEO', notifMsg, 'warning', delivTarget);
        this.pushNotification(coId, 'MARKETING', notifMsg, 'warning', delivTarget);

        state.saveLocalOnly();
        this.closeModal();
        this.notify(`${prMetaConfirm.shortName} (Fase ${phaseKey}) devuelto a ${liveCo.name || coId} para subsanación.`, "info");
        this.render();
        if (typeof this.renderRubricGraderOverlay === 'function' && this._rubricGraderState) {
            this.renderRubricGraderOverlay();
        }
        return true;
    },

    renderAdminContracts() {
        const classFilter = this.adminContractsClassFilter || this.currentClassFilter || 'ALL';
        const rawPhase = typeof this.getCurrentPhaseKey === 'function' ? this.getCurrentPhaseKey() : 'I';
        const defaultPhase = ['I', 'II', 'III', 'IV'].includes(rawPhase) ? rawPhase : 'IV';
        const phaseFilter = this.adminContractsPhaseFilter || defaultPhase;
        const onlySigned = Boolean(this.adminContractsOnlySigned);
        const companies = state.data.companies || {};

        const isCoordContracts = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD'));
        if (isCoordContracts) {
            const subTab = this.adminContractsSubTab === 'windows' ? 'windows' : 'list';
            const subTabsBar = `
            <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible gap-2 mb-4 border-b border-mars-border pb-3" role="tablist" aria-label="Subsecciones de Contratos">
                <button type="button" role="tab" aria-selected="${subTab === 'list'}"
                    onclick="ui.adminContractsSubTab = 'list'; ui.render();"
                    class="shrink-0 whitespace-nowrap min-h-[44px] px-4 py-2 text-xs font-bold uppercase tracking-wider border transition-all ${subTab === 'list' ? 'bg-mars-cyan text-black border-mars-cyan' : 'bg-mars-card text-slate-300 border-mars-border hover:text-white'}">
                    📋 Contratos y Seguimiento
                </button>
                <button type="button" role="tab" aria-selected="${subTab === 'windows'}"
                    onclick="ui.adminContractsSubTab = 'windows'; ui.render();"
                    class="shrink-0 whitespace-nowrap min-h-[44px] px-4 py-2 text-xs font-bold uppercase tracking-wider border transition-all ${subTab === 'windows' ? 'bg-amber-400 text-black border-amber-400' : 'bg-mars-card text-slate-300 border-mars-border hover:text-white'}">
                    ⏳ Ventanas de Apertura (Fases I–IV)
                </button>
            </div>`;
            if (subTab === 'windows') {
                return subTabsBar + (typeof this.renderAdminContractWindowsTab === 'function' ? this.renderAdminContractWindowsTab() : '');
            }
            this._coordContractsSubTabsBar = subTabsBar;
        } else {
            this._coordContractsSubTabsBar = '';
        }
        const allClasses = isCoordContracts ? ['ALL', 'A', 'B', 'C', 'D', 'E', 'F', 'TEST'] : ['ALL', 'A', 'B', 'C', 'D', 'E', 'F'];
        const allPhases = ['ALL', 'I', 'II', 'III', 'IV'];
        const reviewFilter = this.adminContractsReviewFilter || 'ALL';
        const searchRaw = String(this.adminContractsSearch || '').trim();
        const searchNeedle = searchRaw.toLowerCase();

        // Filtrar empresas
        const filteredCoIds = Object.keys(companies).filter(cid => {
            const co = companies[cid];
            if (!co) return false;
            const isT = Boolean(co.isTestCompany || co.classGroup === 'TEST');
            if (!isCoordContracts && isT) return false;
            if (classFilter === 'ALL') return !isT;
            if ((co.classGroup || 'A') !== classFilter) return false;
            return true;
        });

        // Contabilidad de métricas y armado de filas según filtro activo
        let totalSigned = 0;
        let totalCompleted = 0;
        let totalFailed = 0;
        let totalPending = 0;
        let unsignedCount = 0;
        const phasesToList = phaseFilter === 'ALL' ? ['I', 'II', 'III', 'IV'] : [phaseFilter];
        const contractRows = [];

        filteredCoIds.forEach(cid => {
            const co = companies[cid];
            const contracts = co.contracts || {};
            phasesToList.forEach(ph => {
                const c = contracts[ph];
                const isSigned = Boolean(c && c.contractId);
                if (isSigned) {
                    totalSigned++;
                    if (c.status === 'CUMPLIDO') totalCompleted++;
                    else if (c.status === 'NO_CUMPLIDO') totalFailed++;
                    else totalPending++;
                } else {
                    unsignedCount++;
                }
                const passesSigned = onlySigned ? isSigned : (this.adminContractsOnlyUnsigned ? !isSigned : true);
                if (!passesSigned) return;

                const evalInfo = (isSigned && typeof gamification !== 'undefined' && gamification.evaluateContractProgress)
                    ? gamification.evaluateContractProgress(co, cid, ph, state.data)
                    : { mode: 'NONE', met: null, progressText: '' };

                if (reviewFilter === 'MANUAL_REVIEW') {
                    if (!isSigned || evalInfo.mode === 'AUTO') return;
                } else if (reviewFilter === 'AUTO_ONLY') {
                    if (!isSigned || evalInfo.mode !== 'AUTO') return;
                } else if (reviewFilter === 'PENDING_ONLY') {
                    if (!isSigned || (c.status && c.status !== 'EN_CURSO')) return;
                }

                if (searchNeedle) {
                    const hay = [
                        co.name || '',
                        cid || '',
                        co.classGroup || '',
                        c?.contractId || '',
                        c?.company || '',
                        c?.title || ''
                    ].join(' ').toLowerCase();
                    if (!hay.includes(searchNeedle)) return;
                }

                contractRows.push({ cid, co, ph, c, isSigned, evalInfo });
            });
        });

        return `
        <div class="space-y-6">
            ${this._coordContractsSubTabsBar || ''}
            <!-- Barra Superior de Filtros Rápidos (Clase, Fase y Solo con contrato) -->
            <div class="terminal-border bg-mars-card p-4 border-t-4 border-t-amber-400 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                <div>
                    <h3 class="font-orbitron font-bold text-white text-sm uppercase tracking-wider">
                        🤝 Retos y Contratos Comerciales de Fase
                    </h3>
                    <p class="text-xs text-slate-300 mt-0.5">
                        Retos voluntarios que firman los equipos para ganar o perder saldo (€v). <strong>Solo Coordinación puede resolver (Cumplido / No cumplido); el resto del claustro puede consultar pruebas y evidencias.</strong> Pulsa el nombre de un equipo para revisar sus pruebas.
                    </p>
                </div>
                <div class="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                    <!-- Selector de Fase -->
                    <div class="flex items-center gap-1.5 bg-black border border-slate-700 p-1">
                        <span class="text-[10px] text-slate-400 font-mono uppercase px-1">Fase:</span>
                        <select aria-label="Seleccionar opción" onchange="ui.adminContractsPhaseFilter=this.value; ui.render();" class="bg-black text-mars-cyan font-bold text-xs p-1 outline-none uppercase min-h-[44px]">
                            ${allPhases.map(ph => `<option value="${ph}" ${phaseFilter === ph ? 'selected' : ''}>${ph === 'ALL' ? 'Todas las Fases' : `Fase ${ph}`}</option>`).join('')}
                        </select>
                    </div>

                    <!-- Selector de Revisión / Automatización -->
                    <div class="flex items-center gap-1.5 bg-black border border-slate-700 p-1">
                        <span class="text-[10px] text-slate-400 font-mono uppercase px-1">Tipo:</span>
                        <select aria-label="Seleccionar opción" onchange="ui.adminContractsReviewFilter=this.value; ui.render();" class="bg-black text-emerald-300 font-bold text-xs p-1 outline-none min-h-[44px]">
                            <option value="ALL" ${reviewFilter === 'ALL' ? 'selected' : ''}>Todos los tipos</option>
                            <option value="MANUAL_REVIEW" ${reviewFilter === 'MANUAL_REVIEW' ? 'selected' : ''}>👁️ Revisión docente (manual + parcial)</option>
                            <option value="AUTO_ONLY" ${reviewFilter === 'AUTO_ONLY' ? 'selected' : ''}>🤖 Automáticos (15)</option>
                            <option value="PENDING_ONLY" ${reviewFilter === 'PENDING_ONLY' ? 'selected' : ''}>⏳ Solo en curso</option>
                        </select>
                    </div>

                    <!-- Buscador rápido docente -->
                    <div class="flex items-center gap-1 bg-black border border-slate-700 px-2">
                        <span class="text-xs text-slate-400">🔍</span>
                        <input aria-label="Buscar startup, contrato o sponsor" id="admin-contracts-search" type="search" value="${this.escapeAttr(searchRaw)}" placeholder="Buscar startup, F2-C01 o sponsor..." oninput="ui.setContractsSearch(this.value)" class="bg-black text-white placeholder-slate-500 text-xs font-mono outline-none min-h-[44px] w-44 sm:w-52" />
                        ${searchRaw ? `<button type="button" onclick="ui.setContractsSearch('')" class="text-xs text-slate-400 hover:text-white px-1 min-h-[44px]" title="Limpiar búsqueda">✕</button>` : ''}
                    </div>

                    <!-- Filtro de estado de firma (1 desplegable limpio) -->
                    <select aria-label="Filtrar por estado de firma de contrato" onchange="ui.adminContractsOnlySigned=(this.value==='SIGNED'); ui.adminContractsOnlyUnsigned=(this.value==='UNSIGNED'); ui.render();" class="min-h-[44px] bg-black border border-slate-700 text-xs font-bold uppercase text-white px-3 py-1.5 rounded outline-none focus:border-mars-cyan cursor-pointer">
                        <option value="ALL" ${(!onlySigned && !this.adminContractsOnlyUnsigned) ? 'selected' : ''}>Todas las startups</option>
                        <option value="SIGNED" ${onlySigned ? 'selected' : ''}>⚡ Solo con contrato</option>
                        <option value="UNSIGNED" ${this.adminContractsOnlyUnsigned ? 'selected' : ''}>⏳ Sin contrato (${unsignedCount})</option>
                    </select>
                    ${isCoordContracts ? `
                    <button type="button" onclick="ui.reconcileAutoContracts()" class="min-h-[44px] px-3 py-1.5 border border-emerald-500/70 bg-emerald-950/70 hover:bg-emerald-500 hover:text-black text-emerald-200 text-xs font-bold uppercase transition-colors rounded flex items-center gap-1.5" title="Comprobar y liquidar ahora todos los contratos automáticos que ya cumplan requisitos">
                        <span>🔄 Revisar automáticos ahora</span>
                    </button>` : ''}
                </div>
            </div>

            <!-- Fila de KPIs de Misiones -->
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div class="terminal-border bg-mars-card p-3 border-t-2 border-t-mars-cyan text-center">
                    <span class="text-[10px] text-slate-400 uppercase font-mono block">Suscritos</span>
                    <strong class="text-xl font-orbitron text-white">${totalSigned}</strong>
                </div>
                <div class="terminal-border bg-mars-card p-3 border-t-2 border-t-amber-400 text-center">
                    <span class="text-[10px] text-slate-400 uppercase font-mono block">En Curso</span>
                    <strong class="text-xl font-orbitron text-amber-400">${totalPending}</strong>
                </div>
                <div class="terminal-border bg-mars-card p-3 border-t-2 border-t-emerald-500 text-center">
                    <span class="text-[10px] text-slate-400 uppercase font-mono block">Cumplidos</span>
                    <strong class="text-xl font-orbitron text-emerald-400">${totalCompleted}</strong>
                </div>
                <div class="terminal-border bg-mars-card p-3 border-t-2 border-t-mars-magenta text-center">
                    <span class="text-[10px] text-slate-400 uppercase font-mono block">Penalizados</span>
                    <strong class="text-xl font-orbitron text-red-300">${totalFailed}</strong>
                </div>
            </div>

            <!-- Tabla de Contratos con Cabecera Fija -->
            <div class="terminal-border bg-mars-card border-t-2 border-t-slate-700 overflow-hidden">
                <div class="px-3 py-1.5 bg-slate-950/80 border-b border-slate-800/80 flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span>Contratos asignados (${contractRows.length})</span>
                    <span class="xl:hidden text-mars-cyan/90">↔ Desliza horizontalmente para ver el dictamen</span>
                </div>
                <div class="overflow-x-auto max-h-[65dvh] sm:max-h-[600px] overflow-y-auto">
                    <table class="w-full text-left text-xs whitespace-nowrap min-w-max border-separate border-spacing-0">
                        <thead class="bg-slate-950 text-slate-300 uppercase font-mono sticky top-0 z-20">
                            <tr>
                                <th class="p-3 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Startup</th>
                                <th class="p-3 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Clase</th>
                                <th class="p-3 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Fase</th>
                                <th class="p-3 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Licitación Corporativa</th>
                                <th class="p-3 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Requisitos Clave</th>
                                <th class="p-3 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Recomp./Penaliz.</th>
                                <th class="p-3 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Estado</th>
                                <th class="p-3 text-right sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Dictamen Docente (1 Clic)</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-800">
                            ${contractRows.length > 0 ? contractRows.map(({ cid, co, ph, c, isSigned, evalInfo }) => `
                                    <tr class="hover:bg-slate-900/60 transition-colors">
                                        <td class="p-3 font-orbitron text-white font-bold align-top">
                                            <button type="button" onclick="ui.modalInspectContractEvidences('${this.escapeJsArg(cid)}', '${this.escapeJsArg(ph)}')" class="min-h-[44px] text-mars-cyan hover:text-white underline decoration-mars-cyan/50 decoration-dashed underline-offset-4 inline-flex items-center gap-1.5 text-left" title="Inspeccionar evidencias de contrato in-situ (Fase ${this.escapeHTML(ph)})">
                                                <span>${this.escapeHTML(co.name)}</span>
                                                <span class="text-[10px] font-mono text-slate-400 no-underline">🔍</span>
                                            </button>
                                        </td>
                                        <td class="p-3 font-mono align-top">
                                            <span class="px-2 py-0.5 bg-black border border-slate-700 text-slate-300">
                                                ${this.escapeHTML(co.classGroup || 'A')}
                                            </span>
                                        </td>
                                        <td class="p-3 font-mono font-bold text-amber-400 align-top">
                                            Fase ${ph}
                                        </td>
                                        <td class="p-3 max-w-[220px] whitespace-normal align-top" title="${isSigned ? `${this.escapeAttr(c.company)} — ${this.escapeAttr(c.title)}` : 'Sin contrato'}">
                                            ${isSigned ? `
                                                <div class="flex flex-col gap-0.5">
                                                    <div class="flex flex-wrap items-center gap-1.5">
                                                        <span class="font-bold text-white uppercase text-xs">${this.escapeHTML(c.company)}</span>
                                                        <span class="px-1.5 py-0.5 text-[10px] font-mono rounded ${evalInfo.mode === 'AUTO' ? 'bg-cyan-950 text-cyan-300 border border-cyan-500/40' : 'bg-amber-950 text-amber-200 border border-amber-500/40'}">${evalInfo.mode === 'AUTO' ? '🤖 Auto' : '👁️ Revisión docente'}</span>
                                                    </div>
                                                    <span class="text-[10px] text-slate-400 whitespace-normal break-words">${this.escapeHTML(c.title)} <span class="font-mono text-slate-500">(${this.escapeHTML(c.contractId)})</span></span>
                                                </div>
                                            ` : `<span class="text-slate-500 italic">-- Ninguno --</span>`}
                                        </td>
                                        <td class="p-3 min-w-[240px] max-w-[340px] whitespace-normal align-top" title="${isSigned ? this.escapeAttr(typeof gamification !== 'undefined' && gamification.getContractRequirementsText ? gamification.getContractRequirementsText(c, c.requirements) : c.requirements) : ''}">
                                            ${isSigned ? `
                                                <span class="text-slate-300 font-sans text-xs whitespace-normal break-words leading-snug block">${this.escapeHTML(typeof gamification !== 'undefined' && gamification.getContractRequirementsText ? gamification.getContractRequirementsText(c, c.requirements) : c.requirements)}</span>
                                                <span class="text-[10px] text-mars-pink-soft italic whitespace-normal break-words leading-snug block mt-1">${this.escapeHTML(c.verification || '')}</span>
                                            ` : `<span class="text-slate-600">--</span>`}
                                        </td>
                                        <td class="p-3 font-mono align-top">
                                            ${isSigned ? `
                                                <div class="flex items-center gap-1.5 font-bold">
                                                    <span class="text-emerald-400">+${c.reward} €v</span>
                                                    <span class="text-slate-600">/</span>
                                                    <span class="text-red-300">-${c.penalty} €v</span>
                                                </div>
                                            ` : `<span class="text-slate-600">--</span>`}
                                        </td>
                                        <td class="p-3 pr-4 align-top">
                                            ${isSigned ? (
                                                c.status === 'CUMPLIDO'
                                                    ? `<div class="flex flex-col gap-1 items-start"><span class="px-2 py-1 bg-emerald-950/80 border border-emerald-500 text-emerald-300 font-mono text-xs font-bold rounded-sm">✅ CUMPLIDO${(c.settledBy === 'AUTO_ENGINE' || c.autoSettled) ? ' · 🤖 Auto' : ''}</span>${c.settlementNote ? `<span class="text-[10px] text-slate-400 max-w-[210px] whitespace-normal leading-tight">${this.escapeHTML(c.settlementNote)}</span>` : ''}</div>`
                                                    : (c.status === 'NO_CUMPLIDO'
                                                        ? `<span class="px-2 py-1 bg-red-950/80 border border-mars-magenta/60 text-red-300 font-mono text-xs font-bold rounded-sm">❌ NO CUMPLIDO</span>`
                                                        : `<div class="flex flex-col gap-1 items-start"><span class="px-2 py-1 bg-cyan-950/60 border border-cyan-400 text-cyan-300 font-mono text-xs rounded-sm">⏳ EN CURSO</span>${evalInfo.progressText ? `<span class="text-[10px] font-mono ${evalInfo.mode === 'AUTO' ? 'text-cyan-200' : 'text-amber-200'} max-w-[220px] whitespace-normal leading-tight">${this.escapeHTML(evalInfo.progressText)}</span>` : ''}</div>`)
                                            ) : (() => {
                                                const cwo = (co.contractWindowOverrides && typeof co.contractWindowOverrides === 'object' && !Array.isArray(co.contractWindowOverrides)) ? co.contractWindowOverrides : {};
                                                const ov = cwo[ph];
                                                const ovUntil = ov ? (typeof state._parseSafeTs === 'function' ? state._parseSafeTs(ov.until) : Number(ov.until)) : 0;
                                                const hasOv = Boolean(ov && ovUntil > Date.now());
                                                if (hasOv) {
                                                    const untilStr = new Date(ovUntil).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
                                                    const missingBudgetLock = Boolean(ph === 'I' && typeof state.isBudgetInitialDelivered === 'function' && !state.isBudgetInitialDelivered(co, true) && !ov.bypassBudget);
                                                    if (missingBudgetLock) {
                                                        return `<span class="px-2 py-1 bg-amber-950/70 border border-amber-500/70 text-amber-300 font-mono text-[11px] font-bold rounded-sm" title="La prórroga existe pero sigue bloqueada para el CEO porque falta entregar el Presupuesto Inicial">⚠️ Prórroga hasta ${this.escapeHTML(untilStr)} (falta Presupuesto)</span>`;
                                                    }
                                                    return `<span class="px-2 py-1 bg-emerald-950/70 border border-emerald-500/60 text-emerald-300 font-mono text-[11px] font-bold rounded-sm">🔓 Prórroga hasta ${this.escapeHTML(untilStr)}</span>`;
                                                }
                                                return `<span class="text-slate-500 text-xs font-mono">SIN CONTRATO</span>`;
                                            })()}
                                        </td>
                                        <td class="p-3 text-right align-top">
                                            ${(() => {
                                                const isCoordCtr = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD'));
                                                if (isSigned) {
                                                    if (!isCoordCtr) {
                                                        return `<span class="inline-block px-2 py-1 bg-slate-900/80 border border-slate-700 text-slate-400 font-mono text-[11px] rounded-sm">${c.status === 'EN_CURSO' ? 'Solo lectura · Liq. Coord.' : `Liquidado (${this.escapeHTML(c.settledDate || '')})`}</span>`;
                                                    }
                                                    return c.status === 'EN_CURSO' ? `
                                                        <div class="flex items-center justify-end gap-2">
                                                            <button type="button" onclick="ui.modalSettleContract('${this.escapeJsArg(cid)}', '${this.escapeJsArg(ph)}', true)" class="min-h-[44px] px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-black font-black uppercase text-xs transition-all shadow-sm">
                                                                ✅ Cumplido (+${c.reward} €v)
                                                            </button>
                                                            <button type="button" onclick="ui.modalSettleContract('${this.escapeJsArg(cid)}', '${this.escapeJsArg(ph)}', false)" class="min-h-[44px] px-3 py-1.5 bg-mars-magenta hover:bg-white hover:text-black text-white font-black uppercase text-xs transition-all shadow-sm">
                                                                ❌ No Cumplido (-${c.penalty} €v)
                                                            </button>
                                                        </div>
                                                    ` : `
                                                        <div class="flex items-center justify-end gap-2 text-xs">
                                                            <span class="text-[10px] text-slate-400 font-mono">Liquidado (${this.escapeHTML(c.settledDate || '')})</span>
                                                            <button type="button" onclick="ui.modalSettleContract('${this.escapeJsArg(cid)}', '${this.escapeJsArg(ph)}', ${c.status !== 'CUMPLIDO'})" class="min-h-[44px] px-2.5 py-1 bg-slate-800 text-slate-200 hover:text-white border border-slate-700 text-xs uppercase" title="Modificar dictamen">
                                                                ✏️ Rectificar
                                                            </button>
                                                        </div>
                                                    `;
                                                }
                                                if (!isCoordCtr) return `<span class="text-slate-600 text-xs">--</span>`;
                                                const cwo = (co.contractWindowOverrides && typeof co.contractWindowOverrides === 'object' && !Array.isArray(co.contractWindowOverrides)) ? co.contractWindowOverrides : {};
                                                const ov = cwo[ph];
                                                const ovUntil = ov ? (typeof state._parseSafeTs === 'function' ? state._parseSafeTs(ov.until) : Number(ov.until)) : 0;
                                                const hasOv = Boolean(ov && ovUntil > Date.now());
                                                if (hasOv) {
                                                    const missingBudgetLock = Boolean(ph === 'I' && typeof state.isBudgetInitialDelivered === 'function' && !state.isBudgetInitialDelivered(co, true) && !ov.bypassBudget);
                                                    return `
                                                    <div class="flex flex-wrap items-center justify-end gap-1.5">
                                                        <button type="button" onclick="ui.modalAssignContractCoord('${this.escapeJsArg(cid)}', '${this.escapeJsArg(ph)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-mars-cyan hover:bg-white text-black font-black uppercase text-[11px] rounded-sm" title="Asignar contrato directamente como Coordinación">${typeof marsIcon === 'function' ? marsIcon('file-signature', 'w-4 h-4 shrink-0') : ''} Asignar Contrato</button>
                                                        ${missingBudgetLock ? `<button type="button" onclick="ui.authorizeContractOverrideBypass('${this.escapeJsArg(cid)}', '${this.escapeJsArg(ph)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-amber-500 hover:bg-white text-black font-black uppercase text-[11px] rounded-sm">${typeof marsIcon === 'function' ? marsIcon('unlock', 'w-4 h-4 shrink-0') : ''} Autorizar sin Presupuesto</button>` : ''}
                                                        <button type="button" onclick="ui.revokeContractWindowOverride('${this.escapeJsArg(cid)}', '${this.escapeJsArg(ph)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-red-950/70 border border-mars-magenta/60 text-red-300 hover:bg-mars-magenta hover:text-white font-bold uppercase text-xs rounded-sm">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Cerrar Prórroga</button>
                                                    </div>`;
                                                }
                                                return `
                                                <div class="flex flex-wrap items-center justify-end gap-1.5">
                                                    <button type="button" onclick="ui.modalAssignContractCoord('${this.escapeJsArg(cid)}', '${this.escapeJsArg(ph)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-mars-cyan hover:bg-white text-black font-black uppercase text-[11px] rounded-sm" title="Asignar contrato directamente como Coordinación">${typeof marsIcon === 'function' ? marsIcon('file-signature', 'w-4 h-4 shrink-0') : ''} Asignar Contrato</button>
                                                    <button type="button" onclick="ui.modalReopenContractWindow('${this.escapeJsArg(cid)}', '${this.escapeJsArg(ph)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-amber-950/70 border border-amber-500/60 text-amber-200 hover:bg-amber-400 hover:text-black font-bold uppercase text-xs rounded-sm">${typeof marsIcon === 'function' ? marsIcon('unlock', 'w-4 h-4 shrink-0') : ''} Reabrir Ventana</button>
                                                </div>`;
                                            })()}
                                        </td>
                                    </tr>`).join('') : `<tr><td colspan="8" class="p-6 text-center text-slate-400 italic">${onlySigned ? `Ninguna startup tiene contrato activo en este filtro (${unsignedCount} fila(s) sin contrato ocultas).` : 'No hay empresas registradas en este filtro.'}</td></tr>`}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>`;
    },

    _formatLocalDatetimeInput(tsMs) {
        const d = new Date(tsMs);
        if (isNaN(d.getTime())) return '';
        const pad = (n) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    },

    renderContractWindowsPanel(prefix = 'ctr') {
        const isCoord = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD'));
        if (!isCoord) return '';
        const now = Date.now();
        const phases = ['I', 'II', 'III', 'IV'];

        const cardsHtml = phases.map(ph => {
            const win = typeof state.getContractWindow === 'function'
                ? state.getContractWindow(ph)
                : (typeof CONTRACTS_PHASE_WINDOWS !== 'undefined' ? CONTRACTS_PHASE_WINDOWS[ph] : null);
            const openVal = win?.openDate || win?.selectionStart || '';
            const closeVal = win?.closeDate || win?.selectionEnd || '';
            const bypassBudget = Boolean(win?.bypassBudget);
            const startTs = openVal ? new Date(openVal).getTime() : NaN;
            const endTs = closeVal ? new Date(closeVal).getTime() : NaN;
            const isOpenNow = !isNaN(startTs) && !isNaN(endTs) && now >= startTs && now <= endTs;
            const isScheduled = !isNaN(startTs) && now < startTs;

            const statusBadge = isOpenNow
                ? `<span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-emerald-950/80 border border-emerald-400 text-emerald-300 rounded">🟢 ABIERTA AHORA</span>`
                : (isScheduled
                    ? `<span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-cyan-950/80 border border-cyan-400 text-cyan-300 rounded">⏳ PROGRAMADA</span>`
                    : `<span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-red-950/80 border border-mars-magenta/70 text-red-300 rounded">🔒 CERRADA</span>`);

            return `
            <div class="bg-slate-900/90 border ${isOpenNow ? 'border-emerald-500/60' : 'border-slate-700'} p-3.5 rounded flex flex-col justify-between space-y-2.5">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                    <span class="font-orbitron font-bold text-xs text-white uppercase">Fase ${this.escapeHTML(ph)}</span>
                    ${statusBadge}
                </div>
                <div class="space-y-1">
                    <label for="cw-${prefix}-open-${ph}" class="text-[10px] text-mars-cyan uppercase font-bold block">1. Apertura (Fecha y Hora)</label>
                    <input type="datetime-local" id="cw-${prefix}-open-${ph}" value="${this.escapeAttr(openVal)}" class="min-h-[44px] w-full bg-black border border-slate-700 p-2 text-base sm:text-xs text-white font-mono outline-none focus:border-mars-cyan">
                </div>
                <div class="space-y-1">
                    <label for="cw-${prefix}-close-${ph}" class="text-[10px] text-mars-yellow uppercase font-bold block">2. Cierre (Fecha y Hora)</label>
                    <input type="datetime-local" id="cw-${prefix}-close-${ph}" value="${this.escapeAttr(closeVal)}" class="min-h-[44px] w-full bg-black border border-slate-700 p-2 text-base sm:text-xs text-mars-yellow font-mono outline-none focus:border-mars-yellow">
                </div>
                ${ph === 'I' ? `
                <label class="flex items-center gap-2 text-[11px] text-slate-300 min-h-[44px] cursor-pointer pt-0.5">
                    <input type="checkbox" id="cw-${prefix}-bypass-I" ${bypassBudget ? 'checked' : ''} class="w-5 h-5 accent-amber-400 shrink-0">
                    <span>Permitir firmar sin Presupuesto inicial (excepción)</span>
                </label>` : ''}
                <div class="pt-1.5 border-t border-slate-800 space-y-1.5">
                    <div class="grid grid-cols-2 gap-1.5">
                        <button type="button" onclick="ui.quickSetContractWindow('${ph}', 'open48', '${prefix}')" class="min-h-[44px] px-2 py-1.5 bg-emerald-950/70 hover:bg-emerald-500 border border-emerald-500/60 text-emerald-200 hover:text-black font-bold uppercase text-[11px] rounded transition-colors">
                            🔓 Abrir (+48h)
                        </button>
                        <button type="button" onclick="ui.quickSetContractWindow('${ph}', 'close', '${prefix}')" class="min-h-[44px] px-2 py-1.5 bg-red-950/70 hover:bg-mars-magenta border border-mars-magenta/60 text-red-300 hover:text-white font-bold uppercase text-[11px] rounded transition-colors">
                            🔒 Cerrar ahora
                        </button>
                    </div>
                    <button type="button" onclick="ui.saveContractWindow('${ph}', '${prefix}')" class="min-h-[44px] w-full bg-mars-green/20 hover:bg-mars-green/35 border border-mars-green text-mars-green font-bold text-xs uppercase px-2 py-1.5 rounded transition-colors">
                        💾 Guardar Fase ${this.escapeHTML(ph)}
                    </button>
                </div>
            </div>`;
        }).join('');

        return `
        <div class="terminal-border bg-mars-card p-5 border-t-4 border-t-emerald-400">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4 border-b border-mars-border pb-3">
                <div>
                    <h3 class="font-orbitron font-bold text-emerald-300 text-sm uppercase tracking-wider">
                        ⏳ Ventanas Manuales de Contratos para CEOs (Fases I–IV)
                    </h3>
                    <p class="text-xs text-slate-300 mt-0.5">
                        Abre o cierra globalmente cada fase de contratos poniendo fecha y hora exacta (como en los entregables). Se aplica al instante a todas las startups.
                    </p>
                </div>
                <button type="button" onclick="ui.saveAllContractWindows('${prefix}')" class="min-h-[44px] bg-mars-cyan text-black px-4 py-2 text-xs font-black uppercase hover:bg-white transition-all shrink-0 rounded">
                    [ 💾 Guardar Todas las Ventanas ]
                </button>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
                ${cardsHtml}
            </div>
        </div>`;
    },

    async saveContractWindow(ph, prefix = 'ctr') {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const elOpen = document.getElementById(`cw-${prefix}-open-${ph}`);
        const elClose = document.getElementById(`cw-${prefix}-close-${ph}`);
        if (!elOpen || !elClose) return;
        const openDate = elOpen.value.trim();
        const closeDate = elClose.value.trim();
        if (!openDate || !closeDate) {
            return this.notify(`Indica tanto la fecha/hora de apertura como la de cierre para Fase ${ph}.`, "warning");
        }
        const openTs = new Date(openDate).getTime();
        const closeTs = new Date(closeDate).getTime();
        if (isNaN(openTs) || isNaN(closeTs)) {
            return this.notify("Formato de fecha/hora no válido.", "error");
        }
        if (closeTs <= openTs) {
            return this.notify("La fecha/hora de cierre debe ser posterior a la de apertura.", "warning");
        }
        const bypassBudget = ph === 'I'
            ? Boolean(document.getElementById(`cw-${prefix}-bypass-I`)?.checked)
            : false;

        const now = Date.now();
        const winObj = {
            openDate,
            closeDate,
            bypassBudget,
            updatedAt: now
        };
        try {
            const res = await state.saveConfigPatch({
                contractWindows: { [ph]: winObj }
            });
            if (res && res.ok) {
                this.notify(`✅ Ventana de Contratos Fase ${ph} guardada y sincronizada con todos los CEOs.`, "success");
            } else {
                this.notify(`⚠️ ${res?.error || `No se pudo confirmar la ventana Fase ${ph} en el servidor.`}`, "warning");
            }
        } catch (e) {
            console.error("Error guardando ventana de contratos:", e);
            this.notify("❌ Error al guardar la ventana de contratos en la nube.", "error");
        } finally {
            this.render();
        }
    },

    async quickSetContractWindow(ph, mode, prefix = 'ctr', skipConfirm = false) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        if (mode === 'close' && !skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                '🔒 Cerrar Ventana de Contratos',
                `¿Cerrar ahora la ventana global de Contratos de la Fase ${ph} para todos los CEOs?`,
                () => this.quickSetContractWindow(ph, 'close', prefix, true),
                'Sí, Cerrar Ahora',
                true
            );
        }
        const now = Date.now();
        let openDate = '';
        let closeDate = '';
        let bypassBudget = ph === 'I'
            ? Boolean(document.getElementById(`cw-${prefix}-bypass-I`)?.checked)
            : false;

        if (mode === 'open48') {
            openDate = this._formatLocalDatetimeInput(now - 60 * 1000);
            closeDate = this._formatLocalDatetimeInput(now + 48 * 3600 * 1000);
        } else {
            const closeTs = now - 60 * 1000;
            const curWin = typeof state.getContractWindow === 'function' ? state.getContractWindow(ph) : null;
            const curOpenTs = curWin?.openDate ? new Date(curWin.openDate).getTime() : NaN;
            openDate = (!isNaN(curOpenTs) && curOpenTs < closeTs)
                ? curWin.openDate
                : this._formatLocalDatetimeInput(closeTs - 3600 * 1000);
            closeDate = this._formatLocalDatetimeInput(closeTs);
        }

        const winObj = {
            openDate,
            closeDate,
            bypassBudget,
            updatedAt: now
        };
        try {
            const res = await state.saveConfigPatch({
                contractWindows: { [ph]: winObj }
            });
            if (res && res.ok) {
                this.notify(mode === 'open48'
                    ? `🔓 Ventana de Contratos Fase ${ph} ABIERTA durante 48 horas para todos los CEOs.`
                    : `🔒 Ventana de Contratos Fase ${ph} CERRADA para todos los CEOs.`, mode === 'open48' ? "success" : "info");
            } else {
                this.notify(`⚠️ ${res?.error || `Falló la sincronización de Fase ${ph} con el servidor.`}`, "warning");
            }
        } catch (e) {
            console.error("Error en cambio rápido de ventana de contratos:", e);
            this.notify("❌ Error al sincronizar la ventana de contratos.", "error");
        } finally {
            this.render();
        }
    },

    async saveAllContractWindows(prefix = 'ctr') {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const phases = ['I', 'II', 'III', 'IV'];
        const nextWindows = {};
        const now = Date.now();
        for (const ph of phases) {
            const elOpen = document.getElementById(`cw-${prefix}-open-${ph}`);
            const elClose = document.getElementById(`cw-${prefix}-close-${ph}`);
            if (!elOpen || !elClose) continue;
            const openDate = elOpen.value.trim();
            const closeDate = elClose.value.trim();
            if (!openDate || !closeDate) {
                return this.notify(`Faltan fechas de apertura o cierre en Fase ${ph}.`, "warning");
            }
            const openTs = new Date(openDate).getTime();
            const closeTs = new Date(closeDate).getTime();
            if (isNaN(openTs) || isNaN(closeTs) || closeTs <= openTs) {
                return this.notify(`Fechas no válidas en Fase ${ph}: el cierre debe ser posterior a la apertura.`, "warning");
            }
            const bypassBudget = ph === 'I'
                ? Boolean(document.getElementById(`cw-${prefix}-bypass-I`)?.checked)
                : false;
            nextWindows[ph] = { openDate, closeDate, bypassBudget, updatedAt: now };
        }

        try {
            const res = await state.saveConfigPatch({
                contractWindows: nextWindows
            });
            if (res && res.ok) {
                this.notify("✅ Todas las ventanas de Contratos (Fases I–IV) guardadas y sincronizadas.", "success");
            } else {
                this.notify(`⚠️ ${res?.error || 'Falló la sincronización con el servidor.'}`, "warning");
            }
        } catch (e) {
            console.error("Error guardando todas las ventanas de contratos:", e);
            this.notify("❌ Error al guardar las ventanas de contratos.", "error");
        } finally {
            this.render();
        }
    },

    _buildCompanyProgressReportPageHtml(cid, maxPhaseKey = null) {
        const co = state.data?.companies?.[cid];
        if (!co) return '';
        const rawCurPhase = maxPhaseKey || (typeof this.getCurrentPhaseKey === 'function' ? this.getCurrentPhaseKey() : 'I');
        const effectiveMaxPhase = ['I', 'II', 'III', 'IV'].includes(rawCurPhase) ? rawCurPhase : 'IV';
        const phaseRank = { 'I': 1, 'II': 2, 'III': 3, 'IV': 4 };
        const maxRank = phaseRank[effectiveMaxPhase] || 1;
        const now = Date.now();

        const critToDocMap = {
            FYQ: { c1: 'preliminaryReport', c_ws: 'hoja_taller_fyq', c2: 'technicalReport', c4: 'flightDiary_f2', c5: 'flightDiary_f3' },
            LYE: { c1: 'brandIdentity_dec', c2: 'brandIdentity_apr', c3: 'businessModelDoc', c4: 'businessModelCanvas', c5: 'decisionDiary_dec', c6: 'decisionDiary_apr' },
            LEN: { c2: 'investorDossier', c3: 'lenPressRelease', c4: 'lenAd', c5: 'lenReportage', c6: 'lenNews' },
            ECO: { c2: 'budgetInitial', c4: 'budgetPostProto', c3: 'balanceSheet', c5: 'incomeStatement' },
            MAT: { c1: 'goniometerEvidence', c2: 'mathReportDist', c3: 'mathReportTwoPoints', c4: 'mathReportFinal' },
            ING: {}
        };
        const lenPrPhaseByKey = { lenPressRelease: 'I', lenAd: 'II', lenReportage: 'III', lenNews: 'IV' };
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const docs = co.deliverables || {};
        const subOrder = ['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'];
        const rConf = typeof RUBRIC_CONFIG !== 'undefined' ? RUBRIC_CONFIG : {};
        const globalWeights = this.getGlobalWeights();
        const actaSummary = typeof this.getCompanyActaSummary === 'function' ? this.getCompanyActaSummary(co) : null;
        const bestE = actaSummary && actaSummary.bestE !== null ? actaSummary.bestE.toFixed(2) : '--';
        const balanceVal = Number(co.balance ?? 0).toFixed(2).replace('.', ',');
        const activeContract = co.contracts?.[effectiveMaxPhase];

        let totalDocsInScope = 0;
        let deliveredDocsInScope = 0;
        let globalPartialWeightedSum = 0;
        let globalPartialWeightSum = 0;
        const subjectBlocks = [];
        const feedbackNotes = [];

        subOrder.forEach(subj => {
            const cfg = rConf[subj];
            if (!cfg || !Array.isArray(cfg.criteria)) return;
            const gObj = co.grades?.[subj] || {};
            const scores = gObj.scores || {};
            if (gObj.feedback && String(gObj.feedback).trim()) {
                feedbackNotes.push({ subj, name: cfg.name || subj, text: String(gObj.feedback).trim() });
            }

            let subjWeightedSum = 0;
            let subjEvalWeight = 0;
            const rows = [];

            cfg.criteria.forEach(c => {
                const cPhase = typeof this.getCriterionPhase === 'function' ? this.getCriterionPhase(subj, c.id) : 'I';
                const cRank = cPhase === 'I-IV' ? 1 : (phaseRank[cPhase] || 99);
                if (cRank > maxRank) return;

                const docKey = (critToDocMap[subj] && critToDocMap[subj][c.id]) || null;
                let isDelivered = false;
                let isExpired = false;
                if (docKey) {
                    totalDocsInScope++;
                    const rawDoc = docs[docKey];
                    const prPh = lenPrPhaseByKey[docKey] || null;
                    isDelivered = Boolean(
                        (typeof rawDoc === 'string' && rawDoc.trim().length > 0) ||
                        (rawDoc && typeof rawDoc === 'object' && (rawDoc.status || 'DELIVERED_TO_TEACHER') === 'DELIVERED_TO_TEACHER' && (rawDoc.driveUrl || rawDoc.url || rawDoc.dataUrl)) ||
                        (prPh && co.pressReleases?.[prPh]?.driveUrl && co.pressReleases?.[prPh]?.status !== 'RETURNED' && co.pressReleases?.[prPh]?.status !== 'RETURNED_BY_TEACHER')
                    );
                    if (isDelivered) deliveredDocsInScope++;
                    const defObj = defs.find(d => d.key === docKey) || null;
                    const dlTs = (defObj && typeof this.getDeliverableDeadlineTs === 'function') ? this.getDeliverableDeadlineTs(defObj) : 9999999999999;
                    isExpired = now > dlTs;
                }

                const rawScore = scores[c.id];
                const hasScore = rawScore !== undefined && rawScore !== null && rawScore !== '' && !isNaN(Number(rawScore));
                let statusHtml = '';
                if (hasScore) {
                    const num = Number(rawScore);
                    subjWeightedSum += num * Number(c.weight || 0);
                    subjEvalWeight += Number(c.weight || 0);
                    const color = num >= 5 ? '#047857' : '#be123c';
                    if (docKey && !isDelivered && isExpired) {
                        statusHtml = `<span style="display:inline-block;padding:2px 6px;background:#fef2f2;border:1px solid #ef4444;color:#b91c1c;font-weight:700;font-size:10px;border-radius:3px;margin-right:4px;">⚠️ No entregado</span><strong style="color:${color};font-family:monospace;">${num.toFixed(2).replace('.', ',')} / 10</strong>`;
                    } else {
                        statusHtml = `<strong style="color:${color};font-family:monospace;">${num.toFixed(2).replace('.', ',')} / 10</strong>`;
                    }
                } else if (docKey && !isDelivered && isExpired) {
                    statusHtml = `<span style="display:inline-block;padding:2px 6px;background:#fef2f2;border:1px solid #ef4444;color:#b91c1c;font-weight:700;font-size:10px;border-radius:3px;">⚠️ No entregado (Plazo vencido)</span>`;
                } else {
                    statusHtml = `<span style="display:inline-block;padding:2px 6px;background:#f8fafc;border:1px solid #cbd5e1;color:#475569;font-weight:600;font-size:10px;border-radius:3px;">Pendiente de calificar</span>`;
                }

                rows.push(`
                <tr>
                    <td style="font-family:monospace;font-size:10px;color:#475569;white-space:nowrap;">Fase ${this.escapeHTML(cPhase)}</td>
                    <td>${this.escapeHTML(c.name)}</td>
                    <td style="text-align:center;font-family:monospace;">${Number((Number(c.weight || 0) * 100).toFixed(1))}%</td>
                    <td style="text-align:right;white-space:nowrap;">${statusHtml}</td>
                </tr>`);
            });

            if (rows.length > 0) {
                const subjAvgNum = subjEvalWeight > 0 ? (subjWeightedSum / subjEvalWeight) : null;
                const subjAvg = subjAvgNum !== null ? subjAvgNum.toFixed(2).replace('.', ',') : '--';
                const subjGlobalPct = Math.round(Number(globalWeights[subj] || 0) * 100);
                if (subjEvalWeight > 0 && Number(globalWeights[subj] || 0) > 0) {
                    globalPartialWeightedSum += subjWeightedSum * Number(globalWeights[subj] || 0);
                    globalPartialWeightSum += subjEvalWeight * Number(globalWeights[subj] || 0);
                }
                subjectBlocks.push(`
                <div class="subj-block">
                    <div class="subj-hdr">
                        <span><strong>${this.escapeHTML(subj)}</strong> · ${this.escapeHTML(cfg.name || subj)} <span style="color:#64748b;font-weight:400;">(Peso global: ${subjGlobalPct}%)</span></span>
                        <span style="font-family:monospace;font-size:11px;">Media parcial: <strong>${subjAvg}${subjEvalWeight > 0 ? ' / 10' : ''}</strong></span>
                    </div>
                    <table>
                        <thead>
                            <tr>
                                <th style="width:12%;">Fase</th>
                                <th style="width:52%;">Entregable / Criterio Evaluable</th>
                                <th style="width:11%;text-align:center;">Peso</th>
                                <th style="width:25%;text-align:right;">Nota / Estado</th>
                            </tr>
                        </thead>
                        <tbody>${rows.join('')}</tbody>
                    </table>
                </div>`);
            }
        });

        const origin = (typeof window !== 'undefined' && window.location && window.location.origin) ? window.location.origin : '';
        const logoSrc = origin ? `${origin}/logo.jpg` : 'logo.jpg';
        const todayStr = new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const globalAvg = globalPartialWeightSum > 0
            ? (globalPartialWeightedSum / globalPartialWeightSum).toFixed(2).replace('.', ',')
            : '--';

        return `
        <div class="boletin-page">
            <div class="b-header">
                <div style="display:flex;align-items:center;gap:10px;">
                    <img src="${this.escapeAttr(logoSrc)}" alt="MARS-KET" onerror="this.onerror=null;this.style.display='none';" style="width:44px;height:44px;object-fit:cover;border-radius:4px;border:1.5px solid #0f172a;background:#000;">
                    <div>
                        <div style="font-family:monospace;font-size:9.5px;text-transform:uppercase;color:#475569;font-weight:700;">MARS-KET 2.0 · Informe Académico de Seguimiento</div>
                        <h1 style="margin:0;font-size:16px;font-weight:900;text-transform:uppercase;color:#020617;">Boletín de Notas y Entregables · ${this.escapeHTML(co.name || cid)}</h1>
                    </div>
                </div>
                <div style="text-align:right;font-family:monospace;font-size:10.5px;">
                    <div><strong>Clase ${this.escapeHTML(co.classGroup || 'A')}</strong> · Hasta Fase ${this.escapeHTML(effectiveMaxPhase)}</div>
                    <div style="color:#475569;">Emitido: ${this.escapeHTML(todayStr)}</div>
                </div>
            </div>

            <div class="kpi-row">
                <div class="kpi-box"><span>Entregables (Fases ≤ ${this.escapeHTML(effectiveMaxPhase)})</span><strong>${deliveredDocsInScope} / ${totalDocsInScope}</strong></div>
                <div class="kpi-box"><span>Media Parcial Global</span><strong>${globalAvg}${globalAvg !== '--' ? ' / 10' : ''}</strong></div>
                <div class="kpi-box"><span>Tesorería Virtual</span><strong>${this.escapeHTML(balanceVal)} €v</strong></div>
                <div class="kpi-box"><span>Mejor Eficiencia (E)</span><strong>${this.escapeHTML(bestE)}</strong></div>
                <div class="kpi-box"><span>Contrato Fase ${this.escapeHTML(effectiveMaxPhase)}</span><strong>${activeContract ? this.escapeHTML(activeContract.company) : 'Sin contrato'}</strong></div>
            </div>

            ${subjectBlocks.join('')}

            ${feedbackNotes.length > 0 ? `
                <div style="border:1px solid #cbd5e1;background:#f8fafc;padding:7px 10px;margin-top:8px;font-size:10.5px;">
                    <strong style="text-transform:uppercase;font-family:monospace;font-size:10px;color:#0f172a;display:block;margin-bottom:3px;">Observaciones del Claustro Docente:</strong>
                    ${feedbackNotes.map(f => `<div style="margin-bottom:2px;"><strong>${this.escapeHTML(f.subj)}:</strong> ${this.escapeHTML(f.text)}</div>`).join('')}
                </div>
            ` : ''}

            <div class="b-footer">
                <span>MARS-KET OS · Evaluación LOMLOE por Fases</span>
                <span>Revisa las alertas rojas para ponerte al día con tus entregas</span>
            </div>
        </div>`;
    },

    _openProgressReportPrintWindow(title, pagesHtml) {
        const docHtml = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>${this.escapeHTML(title)}</title>
<style>
  @page { size: A4 portrait; margin: 9mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  .subj-block, tr { break-inside: avoid; page-break-inside: avoid; }
  body { margin: 0; padding: 14px; background: #f1f5f9; color: #0f172a; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  .no-print { max-width: 192mm; margin: 0 auto 12px auto; display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 8px 12px; background: #0f172a; color: #fff; border-radius: 6px; font-size: 12px; }
  .no-print button { background: #10b981; color: #000; border: none; padding: 8px 14px; font-weight: 800; text-transform: uppercase; cursor: pointer; border-radius: 4px; font-size: 12px; }
  .boletin-page { width: 192mm; margin: 0 auto 14px auto; background: #fff; border: 1px solid #cbd5e1; padding: 14px 16px; page-break-after: always; }
  .boletin-page:last-child { page-break-after: auto; }
  .b-header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 8px; }
  .kpi-row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; margin-bottom: 10px; }
  .kpi-box { border: 1px solid #cbd5e1; background: #f8fafc; padding: 5px 7px; font-size: 10px; }
  .kpi-box span { display: block; color: #64748b; text-transform: uppercase; font-family: monospace; font-size: 8.5px; }
  .kpi-box strong { display: block; font-size: 11.5px; color: #020617; margin-top: 1px; }
  .subj-block { margin-bottom: 7px; }
  .subj-hdr { display: flex; justify-content: space-between; align-items: center; background: #e2e8f0; color: #0f172a; padding: 4px 8px; font-size: 11px; border: 1px solid #cbd5e1; border-bottom: none; }
  table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
  th, td { border: 1px solid #cbd5e1; padding: 3.5px 6px; text-align: left; }
  th { background: #f8fafc; font-family: monospace; font-size: 9.5px; text-transform: uppercase; color: #334155; }
  .b-footer { margin-top: 8px; padding-top: 5px; border-top: 1px solid #cbd5e1; display: flex; justify-content: space-between; font-family: monospace; font-size: 9px; color: #64748b; }
  @media print {
    body { background: #fff; padding: 0; }
    .no-print { display: none !important; }
    .boletin-page { border: none; width: 100%; margin: 0; padding: 0; }
  }
</style>
</head>
<body>
  <div class="no-print">
    <span>📄 ${this.escapeHTML(title)} (A4 Vertical · Fondo Blanco)</span>
    <button type="button" onclick="window.print()">🖨️ Imprimir / Guardar PDF</button>
  </div>
  ${pagesHtml}
</body>
</html>`;
        const win = typeof window !== 'undefined' ? window.open('', '_blank') : null;
        if (!win) {
            return this.notify("⚠️ Tu navegador bloqueó la ventana emergente. Permite popups para descargar el boletín PDF.", "warning");
        }
        win.document.open();
        win.document.write(docHtml);
        win.document.close();
        try { win.opener = null; } catch (_e) {}
    },

    exportCompanyProgressReportPDF(cid, maxPhaseKey = null) {
        if (!state.user?.admin) return;
        const co = state.data?.companies?.[cid];
        if (!co) return;
        const pageHtml = this._buildCompanyProgressReportPageHtml(cid, maxPhaseKey);
        if (!pageHtml) return;
        this._openProgressReportPrintWindow(`Boletín ${co.name || cid}`, pageHtml);
    },

    exportClassProgressReportsPDF(classFilterOverride = null, maxPhaseKey = null) {
        if (!state.user?.admin) return;
        const cls = classFilterOverride || this.evalClassFilter || this.currentClassFilter || 'ALL';
        const companies = state.data?.companies || {};
        const cids = Object.keys(companies).filter(cid => {
            const co = companies[cid];
            if (!co) return false;
            const isT = Boolean(co.isTestCompany || co.classGroup === 'TEST');
            if (cls === 'ALL') return !isT;
            return (co.classGroup || 'A') === cls;
        }).sort((a, b) => {
            const ca = companies[a];
            const cb = companies[b];
            const cmp = String(ca.classGroup || '').localeCompare(String(cb.classGroup || ''));
            return cmp !== 0 ? cmp : String(ca.name || a).localeCompare(String(cb.name || b));
        });
        if (cids.length === 0) {
            return this.notify(`No hay empresas en el filtro "${cls}" para generar boletines.`, "warning");
        }
        const pagesHtml = cids.map(cid => this._buildCompanyProgressReportPageHtml(cid, maxPhaseKey)).join('');
        this._openProgressReportPrintWindow(`Boletines de Notas · ${cls === 'ALL' ? 'Todas las Clases' : 'Clase ' + cls} (${cids.length} startups)`, pagesHtml);
    },

    modalAssignContractCoord(cid, ph) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const co = state.data?.companies?.[cid];
        if (!co) return;
        if (co.contracts?.[ph]?.contractId) {
            return this.notify(`${co.name} ya tiene un contrato asignado en la Fase ${ph}.`, "warning");
        }
        const catalog = (typeof CONTRACTS_CATALOG_DEF !== 'undefined' ? CONTRACTS_CATALOG_DEF : []).filter(c => c.phase === ph);
        if (catalog.length === 0) {
            return this.notify(`No hay licitaciones definidas para la Fase ${ph}.`, "warning");
        }
        const optionsHtml = catalog.map(c =>
            `<option value="${this.escapeAttr(c.id)}">[${this.escapeHTML(c.id)}] ${this.escapeHTML(c.company)} — ${this.escapeHTML(c.title)} (+${c.reward} / -${c.penalty} €v)</option>`
        ).join('');
        const first = catalog[0];
        const html = `
        <div class="space-y-3 text-xs font-sans">
            <p class="text-slate-200">Asignar directamente el contrato comercial de <strong>Fase ${this.escapeHTML(ph)}</strong> a <strong>${this.escapeHTML(co.name)}</strong> (en sustitución de firma del CEO por urgencia).</p>
            <div>
                <label for="coord-assign-contract-select" class="block text-mars-cyan font-mono font-bold uppercase mb-1">Selecciona Licitación Oficial:</label>
                <select id="coord-assign-contract-select" onchange="ui.onChangeAssignContractSelect(this.value)" class="w-full min-h-[44px] bg-black border border-slate-700 p-2 text-white font-mono text-xs">
                    ${optionsHtml}
                </select>
            </div>
            <div id="coord-assign-contract-preview" class="p-3 bg-slate-950 border border-slate-800 rounded space-y-1.5">
                <div class="font-orbitron font-bold text-white uppercase">${this.escapeHTML(first.company)} — ${this.escapeHTML(first.title)}</div>
                <p class="text-slate-300 leading-relaxed">${this.escapeHTML(typeof gamification !== 'undefined' && gamification.getContractRequirementsText ? gamification.getContractRequirementsText(first, first.requirements) : first.requirements)}</p>
                <p class="text-mars-pink-soft italic text-[11px]">Verificación: ${this.escapeHTML(first.verification)}</p>
                <div class="font-mono font-bold pt-1 flex gap-3">
                    <span class="text-emerald-400">+${first.reward} €v (Éxito)</span>
                    <span class="text-red-300">-${first.penalty} €v (Incumplimiento)</span>
                </div>
            </div>
        </div>`;
        const actions = `<button type="button" onclick="ui.confirmAssignContractCoord('${this.escapeJsArg(cid)}', '${this.escapeJsArg(ph)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-cyan text-black px-5 py-2 text-xs font-black uppercase rounded-sm hover:bg-white">${typeof marsIcon === 'function' ? marsIcon('file-signature', 'w-4 h-4 shrink-0') : ''} Confirmar y Asignar Contrato</button>`;
        this.showModal(`Asignar Contrato Fase ${this.escapeHTML(ph)} — ${this.escapeHTML(co.name)}`, html, actions);
    },

    onChangeAssignContractSelect(contractId) {
        const preview = document.getElementById('coord-assign-contract-preview');
        const c = (typeof CONTRACTS_CATALOG_DEF !== 'undefined' ? CONTRACTS_CATALOG_DEF : []).find(x => x.id === contractId);
        if (!preview || !c) return;
        preview.innerHTML = `
            <div class="font-orbitron font-bold text-white uppercase">${this.escapeHTML(c.company)} — ${this.escapeHTML(c.title)}</div>
            <p class="text-slate-300 leading-relaxed">${this.escapeHTML(typeof gamification !== 'undefined' && gamification.getContractRequirementsText ? gamification.getContractRequirementsText(c, c.requirements) : c.requirements)}</p>
            <p class="text-mars-pink-soft italic text-[11px]">Verificación: ${this.escapeHTML(c.verification)}</p>
            <div class="font-mono font-bold pt-1 flex gap-3">
                <span class="text-emerald-400">+${c.reward} €v (Éxito)</span>
                <span class="text-red-300">-${c.penalty} €v (Incumplimiento)</span>
            </div>`;
    },

    async confirmAssignContractCoord(cid, ph) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const co = state.data?.companies?.[cid];
        if (!co) return;
        if (co.contracts?.[ph]?.contractId) {
            this.closeModal();
            return this.notify(`${co.name} ya tiene un contrato firmado en Fase ${ph}.`, "warning");
        }
        const contractId = document.getElementById('coord-assign-contract-select')?.value;
        const contract = (typeof CONTRACTS_CATALOG_DEF !== 'undefined' ? CONTRACTS_CATALOG_DEF : []).find(c => c.id === contractId && c.phase === ph);
        if (!contract) {
            return this.notify("Selecciona un contrato válido.", "warning");
        }
        if (this.acquireActionLock && !this.acquireActionLock('assign-contract-' + cid + '-' + ph, 2000)) return;

        const now = Date.now();
        co.contracts = co.contracts || {};
        co.contracts[ph] = {
            contractId: contract.id,
            phase: ph,
            company: contract.company,
            title: contract.title,
            requirements: (typeof gamification !== 'undefined' && gamification.getContractRequirementsText ? gamification.getContractRequirementsText(contract, contract.requirements) : contract.requirements),
            reward: contract.reward,
            penalty: contract.penalty,
            verification: contract.verification,
            dept: contract.dept,
            signedAt: now,
            signedDate: new Date(now).toLocaleString(),
            signedBy: `${state.user?.role || 'COORD'} (Asignación Coordinación)`,
            status: 'EN_CURSO',
            settledAt: null,
            settledBy: null,
            settlementNote: null,
            ledgerTxId: null
        };
        co.updatedAt = now;
        const ceoMsg = `✍️ Coordinación ha asignado el contrato comercial de Fase ${ph}: "${contract.company} — ${contract.title}".`;
        this.pushNotification(cid, 'CEO', ceoMsg, 'info', { view: 'contracts' });
        state.save(cid);

        let cloudOk = false;
        if (typeof state.executeAction === 'function') {
            const actRes = await state.executeAction('ASSIGN_CONTRACT_COORD', {
                coId: cid,
                phase: ph,
                contract: {
                    contractId: contract.id,
                    company: contract.company,
                    title: contract.title,
                    requirements: (typeof gamification !== 'undefined' && gamification.getContractRequirementsText ? gamification.getContractRequirementsText(contract, contract.requirements) : contract.requirements),
                    reward: contract.reward,
                    penalty: contract.penalty,
                    verification: contract.verification,
                    dept: contract.dept
                },
                notification: {
                    id: `NOTIF-CTR-${cid}-${ph}-${now}`,
                    message: ceoMsg,
                    type: 'info',
                    date: new Date(now).toLocaleString(),
                    target: { view: 'contracts' }
                }
            });
            cloudOk = Boolean(actRes && actRes.success);
        }
        if (!cloudOk && typeof state.pushToCloud === 'function') {
            cloudOk = Boolean(await state.pushToCloud(false));
        }
        this.closeModal();
        this.render();
        if (cloudOk) {
            this.notify(`✅ Contrato "${contract.company}" asignado a ${co.name} (Fase ${ph}).`, "success");
        } else {
            this.notify(`⚠️ Contrato asignado en local, pero no se pudo confirmar en el servidor.`, "warning");
        }
    },

    modalReopenContractWindow(cid, ph) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const co = state.data.companies?.[cid];
        if (!co) return;
        const defaultUntil = new Date(Date.now() + 48 * 3600 * 1000);
        const pad = (n) => String(n).padStart(2, '0');
        const defaultDtLocal = `${defaultUntil.getFullYear()}-${pad(defaultUntil.getMonth() + 1)}-${pad(defaultUntil.getDate())}T${pad(defaultUntil.getHours())}:${pad(defaultUntil.getMinutes())}`;
        const html = `
        <div class="space-y-3 text-xs font-sans">
            <p class="text-slate-200">Reabrir individualmente la ventana de elección de contrato de <strong>Fase ${this.escapeHTML(ph)}</strong> para <strong>${this.escapeHTML(co.name)}</strong> (p. ej. si el CEO estaba ausente o enfermo).</p>
            <div class="flex flex-wrap gap-2">
                <button type="button" onclick="ui.confirmReopenContractWindow('${this.escapeJsArg(cid)}', '${this.escapeJsArg(ph)}', 24)" class="min-h-[44px] px-3 py-2 bg-mars-cyan text-black font-black uppercase rounded-sm hover:bg-white">+24 horas</button>
                <button type="button" onclick="ui.confirmReopenContractWindow('${this.escapeJsArg(cid)}', '${this.escapeJsArg(ph)}', 48)" class="min-h-[44px] px-3 py-2 bg-mars-yellow text-black font-black uppercase rounded-sm hover:bg-white">+48 horas</button>
                <button type="button" onclick="ui.confirmReopenContractWindow('${this.escapeJsArg(cid)}', '${this.escapeJsArg(ph)}', 72)" class="min-h-[44px] px-3 py-2 bg-emerald-400 text-black font-black uppercase rounded-sm hover:bg-white">+72 horas</button>
            </div>
            <div class="border-t border-slate-800 pt-3 space-y-2">
                <label for="reopen-contract-until" class="block text-mars-cyan font-mono font-bold uppercase">O elige fecha/hora límite exacta:</label>
                <input type="datetime-local" id="reopen-contract-until" value="${defaultDtLocal}" class="w-full min-h-[44px] bg-black border border-slate-700 p-2 text-white font-mono">
                <label class="flex items-center gap-2 text-slate-300 min-h-[44px] cursor-pointer">
                    <input type="checkbox" id="reopen-contract-bypass-budget" ${ph === 'I' ? 'checked' : ''} class="w-5 h-5 accent-amber-400">
                    <span>Permitir firmar aunque falte Presupuesto Inicial (solo excepción Fase I)</span>
                </label>
            </div>
        </div>`;
        const actions = `<button type="button" onclick="ui.confirmReopenContractWindow('${this.escapeJsArg(cid)}', '${this.escapeJsArg(ph)}', null)" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-green text-black px-5 py-2 text-xs font-black uppercase rounded-sm hover:bg-white">${typeof marsIcon === 'function' ? marsIcon('unlock', 'w-4 h-4 shrink-0') : ''} Confirmar Reapertura</button>`;
        this.showModal(`Reabrir Ventana de Contratos — ${this.escapeHTML(co.name)}`, html, actions);
    },

    async confirmReopenContractWindow(cid, ph, presetHours = null) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const co = state.data.companies?.[cid];
        if (!co) return;
        if (this.acquireActionLock && !this.acquireActionLock('reopen-contract-win-' + cid + '-' + ph, 2000)) return;
        const now = Date.now();
        let untilTs = now + 48 * 3600 * 1000;
        if (presetHours) {
            untilTs = now + Number(presetHours) * 3600 * 1000;
        } else {
            const dtVal = document.getElementById('reopen-contract-until')?.value;
            const parsed = dtVal ? new Date(dtVal).getTime() : NaN;
            if (isNaN(parsed) || parsed <= now) {
                return this.notify("Selecciona una fecha y hora futura válida.", "warning");
            }
            untilTs = parsed;
        }
        const bypassBudget = Boolean(document.getElementById('reopen-contract-bypass-budget')?.checked);
        if (!co.contractWindowOverrides || typeof co.contractWindowOverrides !== 'object' || Array.isArray(co.contractWindowOverrides)) {
            co.contractWindowOverrides = {};
        }
        co.contractWindowOverrides[ph] = {
            until: untilTs,
            bypassBudget,
            reopenedAt: now,
            reopenedBy: state.user?.role || 'COORD',
            updatedAt: now
        };
        co.updatedAt = now;
        const untilStr = new Date(untilTs).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        const ceoNotifMsg = `🔓 Coordinación ha reabierto individualmente vuestra ventana de Contratos (Fase ${ph}) hasta ${untilStr}.`;
        this.pushNotification(cid, 'CEO', ceoNotifMsg, 'success', { view: 'contracts' });
        state.save(cid);

        let cloudOk = false;
        if (typeof state.executeAction === 'function') {
            const actRes = await state.executeAction('SET_CONTRACT_WINDOW_OVERRIDE', {
                coId: cid,
                phase: ph,
                until: untilTs,
                bypassBudget,
                notification: {
                    id: `NOTIF-CWO-${cid}-${ph}-${now}`,
                    message: ceoNotifMsg,
                    type: 'success',
                    date: new Date(now).toLocaleString(),
                    target: { view: 'contracts' }
                }
            });
            cloudOk = Boolean(actRes && actRes.success);
        }
        if (!cloudOk && typeof state.pushToCloud === 'function') {
            cloudOk = Boolean(await state.pushToCloud(false));
        }
        this.closeModal();
        this.render();
        if (cloudOk) {
            this.notify(`🔓 Ventana de Contratos Fase ${ph} reabierta para ${co.name} hasta ${untilStr}.`, "success");
        } else {
            this.notify(`⚠️ Prórroga guardada en local, pero no se pudo confirmar en el servidor. Revisa la conexión y vuelve a intentarlo.`, "warning");
        }
    },

    async authorizeContractOverrideBypass(cid, ph) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const co = state.data.companies?.[cid];
        if (!co) return;
        const cwo = (co.contractWindowOverrides && typeof co.contractWindowOverrides === 'object' && !Array.isArray(co.contractWindowOverrides))
            ? co.contractWindowOverrides
            : {};
        const prev = cwo[ph];
        const now = Date.now();
        const prevUntil = prev ? (typeof state._parseSafeTs === 'function' ? state._parseSafeTs(prev.until) : Number(prev.until)) : 0;
        const untilTs = prevUntil > now ? prevUntil : (now + 48 * 3600 * 1000);
        co.contractWindowOverrides = { ...cwo };
        co.contractWindowOverrides[ph] = {
            ...(prev || {}),
            until: untilTs,
            bypassBudget: true,
            reopenedAt: prev?.reopenedAt || now,
            reopenedBy: state.user?.role || prev?.reopenedBy || 'COORD',
            updatedAt: now
        };
        co.updatedAt = now;
        state.save(cid);

        let cloudOk = false;
        if (typeof state.executeAction === 'function') {
            const actRes = await state.executeAction('SET_CONTRACT_WINDOW_OVERRIDE', {
                coId: cid,
                phase: ph,
                until: untilTs,
                bypassBudget: true
            });
            cloudOk = Boolean(actRes && actRes.success);
        }
        if (!cloudOk && typeof state.pushToCloud === 'function') {
            cloudOk = Boolean(await state.pushToCloud(false));
        }
        this.render();
        if (cloudOk) {
            this.notify(`🔓 Excepción de Presupuesto Inicial activada para ${co.name} (Fase ${ph}).`, "success");
        } else {
            this.notify(`⚠️ Cambio guardado en local, pero no se pudo confirmar en el servidor.`, "warning");
        }
    },

    async revokeContractWindowOverride(cid, ph) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const co = state.data.companies?.[cid];
        if (!co || !co.contractWindowOverrides || Array.isArray(co.contractWindowOverrides) || !co.contractWindowOverrides[ph]) return;
        const now = Date.now();
        co.contractWindowOverrides[ph] = { until: 0, bypassBudget: false, updatedAt: now, revokedBy: state.user?.role || 'COORD' };
        co.updatedAt = now;
        state.save(cid);

        let cloudOk = false;
        if (typeof state.executeAction === 'function') {
            const actRes = await state.executeAction('SET_CONTRACT_WINDOW_OVERRIDE', {
                coId: cid,
                phase: ph,
                until: 0,
                revoke: true
            });
            cloudOk = Boolean(actRes && actRes.success);
        }
        if (!cloudOk && typeof state.pushToCloud === 'function') {
            cloudOk = Boolean(await state.pushToCloud(false));
        }
        this.render();
        if (cloudOk) {
            this.notify(`🔒 Prórroga de contratos cerrada para ${co.name} (Fase ${ph}).`, "info");
        } else {
            this.notify(`⚠️ Cierre guardado en local, pero no se pudo confirmar en el servidor.`, "warning");
        }
    },

    async verifyFlightTestTeacher(cid, flightId, verify = true, trigValidated = null, phaseCtx = null, heightInputId = null, skipConfirm = false, overrideHeightRaw = null) {
        if (!state.user || !state.user.admin) {
            return this.notify("Acceso restringido al Claustro Docente.", "error");
        }
        const roleVf = String(state.user?.role || '').toUpperCase();
        const isCoordVf = Boolean(state.user?.isCoordinator || roleVf.startsWith('COORD'));
        if (!isCoordVf && !['FYQ', 'MAT'].includes(roleVf)) {
            return this.notify("Solo FyQ, Matemáticas o Coordinación pueden verificar lanzamientos.", "error");
        }
        if (!cid || !flightId) return;
        const isRevoking = (verify === false && trigValidated !== true) || (trigValidated === false);
        if (isRevoking && !skipConfirm && typeof this.confirmAction === 'function') {
            const hElSnap = heightInputId ? document.getElementById(heightInputId) : null;
            const snapH = hElSnap ? String(hElSnap.value || '') : null;
            const coName = state.data?.companies?.[cid]?.name || cid;
            return this.confirmAction(
                '↩️ Revocar validación de vuelo',
                `¿Seguro que quieres revocar la validación oficial del lanzamiento de ${coName}? Esto actualizará la Liga y posibles récords.`,
                () => this.verifyFlightTestTeacher(cid, flightId, verify, trigValidated, phaseCtx, null, true, snapH),
                'Sí, revocar',
                true
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('verify-flight-' + flightId, 1200)) return;
        const payload = { coId: cid, flightId, verified: Boolean(verify) };
        if (trigValidated !== null) payload.trigValidated = Boolean(trigValidated);
        if (overrideHeightRaw !== null && overrideHeightRaw !== undefined) {
            const parsedH = parseFloat(String(overrideHeightRaw).replace(',', '.'));
            if (Number.isFinite(parsedH) && parsedH > 0) payload.heightVerifiedMm = parsedH;
        } else if (heightInputId) {
            const hEl = document.getElementById(heightInputId);
            if (hEl) {
                const parsedH = parseFloat(String(hEl.value || '').replace(',', '.'));
                if (Number.isFinite(parsedH) && parsedH > 0) {
                    payload.heightVerifiedMm = parsedH;
                } else if (verify === true && trigValidated === null) {
                    if (this.highlightInvalidField) this.highlightInvalidField('', hEl);
                    return this.notify('Introduce una altura oficial válida (> 0 mm).', 'warning');
                }
            }
        }
        const res = await state.executeAction('VERIFY_FLIGHT', payload);
        if (res && (res.ok || res.success)) {
            const unlocked = res.data?.unlockedAchievements || [];
            const stolen = res.data?.stolenAchievements || [];
            let extra = '';
            if (unlocked.length > 0) extra += ` · 🏅 Medallas: ${unlocked.join(', ')}`;
            if (stolen.length > 0) extra += ` · 👑 ¡Nuevo récord absoluto!`;
            const statusMsg = trigValidated !== null && !verify
                ? (trigValidated ? '📐 Trigonometría validada (sin contar en Liga hasta subir vídeo).' : '↩ Validación trigonométrica revocada.')
                : (verify ? '✅ Eficiencia E verificada oficialmente.' : '↩ Verificación revocada.');
            this.notify(statusMsg + extra, verify || trigValidated ? 'success' : 'info');
            this.render();
            if (document.getElementById('modal-overlay') && !document.getElementById('modal-overlay').classList.contains('hidden')) {
                this.modalInspectContractEvidences(cid, phaseCtx || undefined);
            }
        } else {
            this.notify(`⚠️ ${res?.error || 'No se pudo verificar el lanzamiento.'}`, "error");
        }
    },

    renderFlightVerificationPanel() {
        if (!state.user || !state.user.admin) return '';
        const activeFilter = this.currentClassFilter || 'ALL';
        const companies = state.data.companies || {};
        const rows = [];
        const resolvedRows = [];

        Object.keys(companies).forEach(cid => {
            const co = companies[cid];
            if (!co) return;
            const cls = String(co.classGroup || 'A').toUpperCase();
            if (activeFilter === 'ALL' && (co.isTestCompany || cls === 'TEST')) return;
            if (activeFilter !== 'ALL' && cls !== activeFilter) return;
            const bomCost = typeof state.calculateBomCost === 'function' ? state.calculateBomCost(co) : 0;
            const flights = Array.isArray(co.flightTests) ? co.flightTests : [];
            flights.forEach((f, idx) => {
                if (!f) return;
                const safeVideoHref = (this.sanitizeDriveUrl && f.videoUrl)
                    ? this.sanitizeDriveUrl(f.videoUrl)
                    : ((f.videoUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(f.videoUrl)) ? encodeURI(f.videoUrl).replace(/"/g, '&quot;') : '');
                const hasTrig = Number(f.trigH1Mm) > 0 && Number(f.trigH2Mm) > 0;
                if (!safeVideoHref && !hasTrig && !f.verified) return;
                const hRaw = !isNaN(Number(f.heightMm)) ? Number(f.heightMm) : (!isNaN(Number(f.heightM)) ? Number(f.heightM) * 1000 : 0);
                const hShow = (f.verified && f.heightVerifiedMm != null) ? Number(f.heightVerifiedMm) : hRaw;
                const cDecl = !isNaN(Number(f.costEurV)) ? Number(f.costEurV) : 0;
                const verCost = Number(f.costVerifiedEurV) || 0;
                const cEff = f.verified ? (verCost > 0 ? verCost : Math.max(cDecl, bomCost)) : Math.max(cDecl, bomCost);
                const eShow = cEff > 0 ? (hShow / cEff) : (Number(f.efficiency) || 0);
                const inpId = `fyq-ver-h-${cid}-${idx}`;
                const stBadge = (f.stoichDevPct !== undefined && f.stoichDevPct !== null)
                    ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono ${Number(f.stoichDevPct) <= 10 ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40' : 'bg-slate-900 text-slate-400 border border-slate-700'}">⚗️ ±${Number(f.stoichDevPct).toFixed(1)}%</span>`
                    : '';
                const trBadge = (f.trigDevPct !== undefined && f.trigDevPct !== null)
                    ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono ${Number(f.trigDevPct) < 5 ? 'bg-mars-pink/15 text-mars-pink-soft border border-mars-pink/40' : 'bg-slate-900 text-slate-400 border border-slate-700'}">📐 ${Number(f.trigDevPct).toFixed(1)}%</span>`
                    : '';
                const rowHtml = `
                    <tr class="border-b border-slate-800/80 text-xs hover:bg-slate-900/50">
                        <td class="p-2.5 font-bold text-mars-cyan uppercase">${this.escapeHTML(co.name || cid)} <span class="text-[10px] text-slate-400">(${this.escapeHTML(cls)} · F${this.escapeHTML(String(f.phase || 'II'))})</span></td>
                        <td class="p-2.5 font-mono">
                            <div class="flex items-center gap-1.5">
                                <input aria-label="Valor de medición" type="number" id="${this.escapeAttr(inpId)}" value="${Math.round(hShow)}" min="1" step="1" class="w-24 min-h-[44px] bg-slate-950 border border-slate-700 px-2 text-xs text-white font-mono rounded">
                                <span class="text-[11px] text-slate-400">mm</span>
                            </div>
                        </td>
                        <td class="p-2.5 font-mono text-[11px]">
                            <span class="text-white block">Decl: ${cDecl.toFixed(2)} €v</span>
                            <span class="text-cyan-300 block">BOM: ${bomCost.toFixed(2)} €v</span>
                        </td>
                        <td class="p-2.5 font-mono">
                            <span class="font-black text-mars-yellow block">E ${eShow.toFixed(2)}</span>
                            <div class="flex gap-1 mt-1 flex-wrap">${stBadge}${trBadge}</div>
                        </td>
                        <td class="p-2.5">
                            <div class="flex items-center gap-1.5 flex-wrap">
                                ${safeVideoHref ? `<a href="${safeVideoHref}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 bg-slate-900/90 border border-slate-700 text-cyan-300 hover:bg-slate-900/90 rounded text-[11px] font-mono font-bold">${typeof marsIcon === 'function' ? marsIcon('video', 'w-4 h-4 shrink-0') : ''} Vídeo ↗</a>` : '<span class="text-[10px] text-slate-500 italic">Sin vídeo</span>'}
                                ${safeVideoHref && f.verified ? `<button type="button" onclick="ui.verifyFlightTestTeacher('${this.escapeJsArg(cid)}', '${this.escapeJsArg(String(f.id || ''))}', true, null, null, '${this.escapeJsArg(inpId)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-2.5 py-1 text-[11px] font-bold uppercase rounded border bg-slate-900 border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black" title="Corregir altura oficial manteniendo congelado el coste BOM">${typeof marsIcon === 'function' ? marsIcon('save', 'w-4 h-4 shrink-0') : ''} Altura</button>` : ''}
                                ${safeVideoHref ? `<button type="button" onclick="ui.verifyFlightTestTeacher('${this.escapeJsArg(cid)}', '${this.escapeJsArg(String(f.id || ''))}', ${f.verified ? 'false' : 'true'}, null, null, '${this.escapeJsArg(inpId)}')" class="min-h-[44px] px-2.5 py-1 text-[11px] font-black uppercase rounded border ${f.verified ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300' : 'bg-mars-green text-black border-mars-green hover:bg-white'}">${f.verified ? '✓ Oficial (Revocar)' : '✅ Verificar E'}</button>` : ''}
                                ${hasTrig ? `<button type="button" onclick="ui.verifyFlightTestTeacher('${this.escapeJsArg(cid)}', '${this.escapeJsArg(String(f.id || ''))}', ${f.verified ? 'true' : 'false'}, ${f.trigValidated ? 'false' : 'true'})" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-2.5 py-1 text-[11px] font-bold uppercase rounded border ${f.trigValidated ? 'bg-mars-pink text-white border-mars-pink/60' : 'bg-slate-900 border-mars-pink/50 text-mars-pink-soft hover:bg-mars-pink/15'}">${typeof marsIcon === 'function' ? marsIcon('ruler', 'w-4 h-4 shrink-0') : ''} ${f.trigValidated ? 'Trig. Validada' : 'Validar Trig.'}</button>` : ''}
                            </div>
                        </td>
                    </tr>`;
                const isVideoDone = !safeVideoHref || Boolean(f.verified);
                const isTrigDone = !hasTrig || Boolean(f.trigValidated);
                const viewerRoleFlights = String(state.user?.role || '').toUpperCase();
                const isFlightResolvedForRole = viewerRoleFlights === 'FYQ'
                    ? isVideoDone
                    : (viewerRoleFlights === 'MAT' ? isTrigDone : (isVideoDone && isTrigDone));
                if (isFlightResolvedForRole) {
                    resolvedRows.push(rowHtml);
                } else {
                    rows.push(rowHtml);
                }
            });
        });

        const flightTableHead = `<thead class="bg-slate-900 text-slate-400 text-[10px] uppercase font-bold tracking-wider sticky top-0 z-10">
                            <tr>
                                <th class="p-2.5 border-b border-slate-700 sticky top-0 bg-slate-900">Startup</th>
                                <th class="p-2.5 border-b border-slate-700 sticky top-0 bg-slate-900">Altura Verif.</th>
                                <th class="p-2.5 border-b border-slate-700 sticky top-0 bg-slate-900">Coste (Decl. / BOM)</th>
                                <th class="p-2.5 border-b border-slate-700 sticky top-0 bg-slate-900">E &amp; Precisión</th>
                                <th class="p-2.5 border-b border-slate-700 sticky top-0 bg-slate-900">Validación Docente</th>
                            </tr>
                        </thead>`;

        return `
        <div class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-mars-yellow mb-6">
            <div class="flex flex-wrap justify-between items-center gap-2 mb-3 border-b border-slate-800 pb-2">
                <div>
                    <h3 class="font-orbitron text-mars-yellow text-xs sm:text-sm uppercase tracking-wider font-bold flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-4 h-4 shrink-0') : ''}<span>Verificación Oficial de Eficiencia E y Trigonometría (1 Clic)</span></h3>
                    <p class="text-[11px] text-slate-300">Suelo automático por coste BOM. Requiere vídeo Drive válido para contar en Liga y medallas.</p>
                </div>
                <span class="px-2.5 py-1 text-xs font-mono font-bold bg-slate-900 border border-slate-700 text-mars-yellow">${rows.length} pend.</span>
            </div>
            ${rows.length === 0
                ? `<p class="text-xs text-slate-400 font-mono">No hay ensayos con vídeo o mediciones trigonométricas pendientes en la clase seleccionada.</p>`
                : `<div class="overflow-x-auto max-h-72 overflow-y-auto border border-slate-800">
                    <table class="w-full text-left border-separate border-spacing-0 whitespace-nowrap">
                        ${flightTableHead}
                        <tbody>${rows.join('')}</tbody>
                    </table>
                   </div>`}
            ${resolvedRows.length > 0 ? `
            <details class="${rows.length > 0 ? 'mt-3' : 'mt-2'} border border-slate-800 bg-slate-950/70 rounded">
                <summary class="min-h-[44px] px-3 py-2.5 cursor-pointer flex items-center justify-between gap-2 text-xs font-mono text-slate-300 hover:text-mars-yellow select-none">
                    <span>📂 Histórico resuelto (${resolvedRows.length})</span>
                    <span class="text-mars-yellow shrink-0">▼ Ver histórico</span>
                </summary>
                <div class="overflow-x-auto max-h-72 overflow-y-auto border-t border-slate-800">
                    <table class="w-full text-left border-separate border-spacing-0 whitespace-nowrap">
                        ${flightTableHead}
                        <tbody>${resolvedRows.join('')}</tbody>
                    </table>
                </div>
            </details>` : ''}
        </div>`;
    },

    modalInspectContractEvidences(cid, ph) {
        if (!state.user || !state.user.admin) {
            return this.notify("Acceso restringido al Claustro Docente.", "error");
        }
        const co = state.data.companies?.[cid];
        if (!co) return;

        const targetPhase = ph || (typeof this.getCurrentPhaseKey === 'function' ? this.getCurrentPhaseKey() : 'I');
        const signedContract = targetPhase !== 'ALL' ? co.contracts?.[targetPhase] : null;
        const isSigned = Boolean(signedContract && signedContract.contractId);

        const balance = Number(co.balance) || 0;
        const committed = typeof state.getCommittedB2CBalance === 'function' ? Number(state.getCommittedB2CBalance(co) || 0) : 0;
        const freeBalance = balance - committed;

        const bomList = Array.isArray(co.bom) ? co.bom : [];
        const bomCostEv = typeof state.calculateBomCost === 'function' ? state.calculateBomCost(co) : 0;

        const flights = (Array.isArray(co.flightTests) ? co.flightTests : []).map((f, idx) => {
            const rawH = !isNaN(Number(f.heightMm)) ? Number(f.heightMm) : (!isNaN(Number(f.heightM)) ? Number(f.heightM) * 1000 : (Number(f.height) || 0));
            const hVal = (f.verified && f.heightVerifiedMm != null && !isNaN(Number(f.heightVerifiedMm))) ? Number(f.heightVerifiedMm) : rawH;
            const cDecl = !isNaN(Number(f.costEurV)) ? Number(f.costEurV) : (Number(f.cost) || 0);
            const verCost = Number(f.costVerifiedEurV) || 0;
            const cVal = f.verified ? (verCost > 0 ? verCost : Math.max(cDecl, bomCostEv)) : Math.max(cDecl, bomCostEv);
            const eVal = cVal > 0 ? (hVal / cVal) : (!isNaN(Number(f.efficiency)) ? Number(f.efficiency) : 0);
            return { raw: f, idx, rawH, hVal, cDecl, cVal, eVal };
        });
        flights.sort((a, b) => b.eVal - a.eVal);
        const bestE = flights.length > 0 ? Math.max(...flights.map(x => x.eVal)) : null;

        const flightRowsHtml = flights.map(({ raw: f, idx, hVal, cDecl, cVal, eVal }) => {
            const safeVideoHref = (this.sanitizeDriveUrl && f.videoUrl)
                ? this.sanitizeDriveUrl(f.videoUrl)
                : ((f.videoUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(f.videoUrl)) ? encodeURI(f.videoUrl).replace(/"/g, '&quot;') : '');
            const hasVideo = Boolean(safeVideoHref);
            const isVer = Boolean(f.verified);
            const hasTrig = Number(f.trigH1Mm) > 0 && Number(f.trigH2Mm) > 0;
            const hInpId = `modal-ev-ft-h-${cid}-${idx}`;
            const stoichInfo = (f.stoichDevPct !== undefined && f.stoichDevPct !== null)
                ? `<span class="block text-[10px] ${Number(f.stoichDevPct) <= 10 ? 'text-emerald-300' : 'text-slate-400'}">⚗️ ${Number(f.naHCO3 || 0)}g/${Number(f.vinegar || 0)}ml (${Number(f.acidConcPct || 5)}%) · ±${Number(f.stoichDevPct).toFixed(1)}%</span>`
                : '';
            const trigInfo = hasTrig
                ? `<span class="block text-[10px] ${(f.trigDevPct != null && Number(f.trigDevPct) < 5) ? 'text-mars-pink-soft' : 'text-slate-400'}">📐 h1=${Math.round(f.trigH1Mm)} / h2=${Math.round(f.trigH2Mm)} (${f.trigDevPct != null ? Number(f.trigDevPct).toFixed(1) + '%' : '--'})</span>`
                : '';
            const canVerifyEv = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD') || ['FYQ', 'MAT'].includes(String(state.user?.role || '').toUpperCase()));
            const verifyActionHtml = hasVideo
                ? (canVerifyEv
                    ? `${isVer ? `<button type="button" onclick="ui.verifyFlightTestTeacher('${this.escapeJsArg(cid)}', '${this.escapeJsArg(String(f.id || ''))}', true, null, '${this.escapeJsArg(targetPhase)}', '${this.escapeJsArg(hInpId)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-2 py-1 text-[10px] font-bold uppercase rounded border bg-slate-900 border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black" title="Corregir altura oficial manteniendo congelado el coste BOM">${typeof marsIcon === 'function' ? marsIcon('save', 'w-4 h-4 shrink-0') : ''} Altura</button>` : ''}<button type="button" onclick="ui.verifyFlightTestTeacher('${this.escapeJsArg(cid)}', '${this.escapeJsArg(String(f.id || ''))}', ${isVer ? 'false' : 'true'}, null, '${this.escapeJsArg(targetPhase)}', '${this.escapeJsArg(hInpId)}')" class="min-h-[44px] px-2.5 py-1 text-[10px] font-black uppercase rounded border ${isVer ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300' : 'bg-mars-green text-black border-mars-green hover:bg-white'}">${isVer ? '✓ Oficial (Revocar)' : '✅ Verificar E'}</button>`
                    : `<span class="px-2 py-1 text-[10px] font-mono rounded border ${isVer ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300' : 'bg-slate-900 border-slate-700 text-slate-400'}">${isVer ? '✓ Oficial' : 'Pendiente FyQ/MAT'}</span>`)
                : `<span class="text-slate-500 text-[10px]">Requiere vídeo</span>`;
            const trigActionHtml = (hasTrig && canVerifyEv)
                ? `<button type="button" onclick="ui.verifyFlightTestTeacher('${this.escapeJsArg(cid)}', '${this.escapeJsArg(String(f.id || ''))}', ${isVer ? 'true' : 'false'}, ${f.trigValidated ? 'false' : 'true'}, '${this.escapeJsArg(targetPhase)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-2 py-1 text-[10px] font-bold uppercase rounded border ${f.trigValidated ? 'bg-mars-pink text-white border-mars-pink/60' : 'bg-slate-900 border-mars-pink/50 text-mars-pink-soft hover:bg-mars-pink/15'}">${typeof marsIcon === 'function' ? marsIcon('ruler', 'w-4 h-4 shrink-0') : ''} ${f.trigValidated ? 'Trig. OK' : 'Validar Trig.'}</button>`
                : '';
            return `
            <tr class="border-b border-slate-800/80">
                <td class="py-1.5 pr-2 text-slate-300 font-mono text-[11px]">${this.escapeHTML(f.date || '--')}${stoichInfo}${trigInfo}</td>
                <td class="py-1.5 pr-2 font-mono text-white font-bold">
                    <div class="inline-flex items-center gap-1">
                        <input aria-label="Altura calculada" type="number" id="${this.escapeAttr(hInpId)}" value="${Math.round(hVal)}" min="1" step="1" class="w-20 min-h-[44px] bg-slate-950 border border-slate-700 px-1.5 text-xs text-white rounded">
                        <span>mm</span>
                    </div>
                </td>
                <td class="py-1.5 pr-2 font-mono text-[11px]"><span class="text-mars-cyan block">${cVal.toFixed(2)} €v</span>${cDecl < bomCostEv ? `<span class="text-[10px] text-amber-300 block">Decl: ${cDecl.toFixed(2)}</span>` : ''}</td>
                <td class="py-1.5 pr-2 font-mono font-black ${bestE !== null && eVal === bestE && bestE > 0 ? 'text-mars-yellow' : 'text-emerald-300'}">${eVal.toFixed(2)}</td>
                <td class="py-1.5 text-right"><div class="inline-flex items-center gap-1.5 flex-wrap justify-end">${hasVideo ? `<a href="${safeVideoHref}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-2 text-cyan-300 hover:underline font-mono text-[11px]">Vídeo Drive ↗</a>` : '<span class="text-slate-500 italic text-[11px]">Sin vídeo</span>'}${verifyActionHtml}${trigActionHtml}</div></td>
            </tr>`;
        }).join('') || `<tr><td colspan="5" class="py-3 text-center text-slate-400 italic text-xs">Sin lanzamientos registrados en el Banco de Pruebas.</td></tr>`;

        const aiPromptsList = Array.isArray(co.aiPrompts) ? co.aiPrompts : [];
        const canInvalidateAiEv = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD') || String(state.user?.role || '').toUpperCase() === 'LYE');
        const aiPromptsRowsHtml = aiPromptsList.map(p => {
            if (!p) return '';
            const rawUrl = p.bitacoraUrl || p.prompt || '';
            const safeAiHref = (this.sanitizeDriveUrl && rawUrl)
                ? this.sanitizeDriveUrl(rawUrl)
                : ((rawUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(rawUrl)) ? encodeURI(rawUrl).replace(/"/g, '&quot;') : '');
            const stUpper = String(p.status || 'APROBADO').toUpperCase();
            const isLockedStatus = ['ANULADO_DOCENTE', 'RECHAZADO', 'ARCHIVADO_SUBSANADO'].includes(stUpper);
            const aiBadgeCls = stUpper === 'APROBADO'
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                : (stUpper === 'PENDIENTE'
                    ? 'bg-amber-950/60 border-amber-500/40 text-amber-300'
                    : (stUpper === 'ARCHIVADO_SUBSANADO'
                        ? 'bg-slate-900 border-slate-700 text-slate-400'
                        : 'bg-red-950/60 border-mars-magenta/50 text-red-300'));
            return `
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2 border-b border-slate-800/80 last:border-0 text-xs">
                <div class="min-w-0">
                    <span class="px-1.5 py-0.5 text-[10px] font-mono rounded border ${aiBadgeCls}">${this.escapeHTML(stUpper)}</span>
                    <strong class="text-white ml-1">${this.escapeHTML(p.role || 'TEAM')}</strong>
                    <span class="text-slate-400 font-mono ml-1">· ${this.escapeHTML(p.tool || 'IA')} (F${this.escapeHTML(String(p.phase || 'II'))}) · ${this.escapeHTML(p.date || '')}</span>
                    ${p.invalidatedReason ? `<span class="block text-[11px] text-red-300 font-sans mt-0.5">Motivo: ${this.escapeHTML(p.invalidatedReason)}</span>` : ''}
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    ${safeAiHref ? `<a href="${safeAiHref}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-2.5 py-1 bg-cyan-950/40 border border-cyan-500/40 text-cyan-300 rounded font-mono text-[11px]">Drive ↗</a>${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(rawUrl, true) : ''}` : ''}
                    ${(!isLockedStatus && canInvalidateAiEv) ? `<button type="button" onclick="ui.invalidateAIPromptTeacher('${this.escapeJsArg(cid)}', '${this.escapeJsArg(String(p.id || ''))}', '${this.escapeJsArg(targetPhase)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-2.5 py-1 bg-red-950/60 border border-mars-magenta/50 text-red-300 hover:bg-mars-magenta hover:text-white font-bold uppercase text-[10px] rounded">${typeof marsIcon === 'function' ? marsIcon('shield-alert', 'w-4 h-4 shrink-0') : ''} Anular</button>` : ''}
                </div>
            </div>`;
        }).join('') || `<p class="text-xs text-slate-400 italic py-2">Sin registros de Bitácora IA.</p>`;

        const allDefs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const phaseDefs = targetPhase === 'ALL'
            ? allDefs
            : allDefs.filter(d => (typeof this.getDeliverablePhase === 'function' ? this.getDeliverablePhase(d.key) : d.phase) === targetPhase);

        const delivsHtml = phaseDefs.map(def => {
            const rawDoc = co.deliverables?.[def.key];
            const item = (rawDoc && typeof rawDoc === 'object') ? rawDoc : { driveUrl: String(rawDoc || '') };
            const status = rawDoc ? (item.status || 'DELIVERED_TO_TEACHER') : 'PENDING';
            const hasUrl = Boolean(item.driveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(item.driveUrl));
            const safeUrl = hasUrl ? encodeURI(item.driveUrl).replace(/"/g, '&quot;') : '';
            const subjGrade = co.grades?.[def.subject];
            const gradeScore = (subjGrade && subjGrade.final !== null && subjGrade.final !== undefined) ? Number(subjGrade.final) : null;

            let stBadge = `<span class="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-mono text-[10px]">Pendiente</span>`;
            if (status === 'SUBMITTED_TO_CEO') stBadge = `<span class="px-1.5 py-0.5 rounded bg-amber-950/70 border border-amber-500/40 text-amber-300 font-mono text-[10px]">En CEO</span>`;
            else if (status === 'CEO_REVISION') stBadge = `<span class="px-1.5 py-0.5 rounded bg-red-950/70 border border-mars-magenta/40 text-red-300 font-mono text-[10px]">Subsanación</span>`;
            else if (['DRAFT_TECNICO', 'EN_TALLER_OPERARIO', 'DEVUELTO_A_TECNICO'].includes(status)) stBadge = `<span class="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 font-mono text-[10px]">En taller (borrador)</span>`;
            else if (rawDoc) stBadge = `<span class="px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 font-mono text-[10px]">Entregado</span>`;

            return `
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2 border-b border-slate-800/80 last:border-0">
                <div class="min-w-0">
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="text-[10px] font-mono px-1.5 py-0.5 bg-slate-900 border border-slate-700 text-mars-cyan rounded">${this.escapeHTML(def.subject)}</span>
                        <strong class="text-white text-xs">${this.escapeHTML(def.shortName || def.name)}</strong>
                        ${stBadge}
                        ${gradeScore !== null ? `<span class="text-[10px] font-mono font-bold text-mars-yellow px-1.5 py-0.5 bg-amber-950/40 border border-amber-500/40 rounded">${this.escapeHTML(def.subject)}: ${gradeScore.toFixed(2)}</span>` : ''}
                    </div>
                </div>
                <div class="shrink-0 flex items-center gap-1.5 flex-wrap">
                    ${hasUrl
                        ? `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 bg-slate-900/90 border border-slate-700 text-cyan-300 hover:bg-slate-900/90 rounded text-[11px] font-mono font-bold">Abrir Drive ↗</a>${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(item.driveUrl) : ''}`
                        : `<span class="text-[11px] text-slate-500 italic">Sin enlace</span>`}
                </div>
            </div>`;
        }).join('') || `<p class="text-xs text-slate-400 italic py-2">No hay entregables configurados para esta fase.</p>`;

        const prEntry = targetPhase !== 'ALL' ? co.pressReleases?.[targetPhase] : null;
        const prHasUrl = Boolean(prEntry?.driveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(prEntry.driveUrl));
        const safePrUrl = prHasUrl ? encodeURI(prEntry.driveUrl).replace(/"/g, '&quot;') : '';
        const aesaStatus = co.launchLicense?.status || 'SIN_SOLICITAR';

        const html = `
            <div class="space-y-4 font-sans text-xs">
                <div class="bg-slate-900/90 border border-amber-500/50 p-3 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                    <div>
                        <span class="text-[10px] font-mono uppercase text-amber-300 font-bold">Startup · Clase ${this.escapeHTML(co.classGroup || 'A')} · Fase ${this.escapeHTML(targetPhase)}</span>
                        <h4 class="font-orbitron text-sm font-black text-white uppercase">${this.escapeHTML(co.name || cid)}</h4>
                    </div>
                    <span class="text-[10px] font-mono px-2 py-1 bg-black border border-slate-700 rounded text-slate-300">
                        Licencia AESA: <strong class="${aesaStatus.startsWith('APROBADA') ? 'text-emerald-400' : 'text-amber-300'}">${this.escapeHTML(aesaStatus)}</strong>
                    </span>
                </div>

                ${isSigned ? `
                <div class="bg-mars-pink/15 border border-mars-pink/40 p-3 rounded space-y-1">
                    <div class="flex justify-between items-center gap-2 flex-wrap">
                        <span class="text-xs font-orbitron font-bold text-mars-pink-soft uppercase">${this.escapeHTML(signedContract.company)} — ${this.escapeHTML(signedContract.title)}</span>
                        <span class="font-mono text-[11px] font-bold"><span class="text-emerald-400">+${signedContract.reward} €v</span> / <span class="text-red-300">-${signedContract.penalty} €v</span></span>
                    </div>
                    <p class="text-slate-200 leading-snug"><strong class="text-slate-400 uppercase text-[10px]">Requisitos:</strong> ${this.escapeHTML(typeof gamification !== 'undefined' && gamification.getContractRequirementsText ? gamification.getContractRequirementsText(signedContract, signedContract.requirements) : signedContract.requirements)}</p>
                    ${signedContract.verification ? `<p class="text-mars-pink-soft italic text-[11px]"><strong class="not-italic text-slate-400 uppercase text-[10px]">Verificación:</strong> ${this.escapeHTML(signedContract.verification)}</p>` : ''}
                </div>` : ''}

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-center">
                    <div class="bg-black/70 border border-slate-800 p-2.5 rounded">
                        <span class="text-[10px] text-slate-400 uppercase block">Saldo Actual / Libre</span>
                        <strong class="text-sm ${balance <= 0 ? 'text-red-300' : 'text-mars-green'}">${balance.toFixed(2)} €v</strong>
                        ${committed > 0 ? `<span class="block text-[10px] text-slate-400">Libre real: ${freeBalance.toFixed(2)} €v</span>` : ''}
                    </div>
                    <div class="bg-black/70 border border-slate-800 p-2.5 rounded">
                        <span class="text-[10px] text-slate-400 uppercase block">Coste BOM Actual (${bomList.length} uds)</span>
                        <strong class="text-sm text-mars-cyan">${bomCostEv.toFixed(2)} €v</strong>
                    </div>
                    <div class="bg-black/70 border border-slate-800 p-2.5 rounded">
                        <span class="text-[10px] text-slate-400 uppercase block">Mejor Eficiencia E (${flights.length} vuelos)</span>
                        <strong class="text-sm text-mars-yellow">${bestE !== null ? bestE.toFixed(2) : '--'}</strong>
                    </div>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    <div class="terminal-border bg-black/60 border border-slate-800 p-3 rounded">
                        <h5 class="font-orbitron text-[11px] text-mars-cyan uppercase font-bold mb-2">📄 Entregables Curriculares (Fase ${this.escapeHTML(targetPhase)})</h5>
                        <div class="max-h-56 overflow-y-auto pr-1">
                            ${delivsHtml}
                            ${prEntry ? (() => {
                                const prMetaCtr = this.getLenPublicationMeta ? this.getLenPublicationMeta(targetPhase) : { shortName: `Publicación Fase ${targetPhase}` };
                                const prBadgeLbl = String(targetPhase) === 'I' ? 'DOC_15' : 'LEN';
                                return `
                            <div class="flex items-center justify-between gap-2 pt-2 mt-1 border-t border-slate-700/70">
                                <div>
                                    <span class="text-[10px] font-mono px-1.5 py-0.5 bg-mars-pink/15 border border-mars-pink/60 text-mars-pink-soft rounded">${prBadgeLbl}</span>
                                    <strong class="text-white text-xs ml-1">${this.escapeHTML(prMetaCtr.shortName)} (Fase ${this.escapeHTML(targetPhase)})</strong>
                                    <span class="text-[10px] text-slate-400 ml-1">(${this.escapeHTML(prEntry.status || '')})</span>
                                </div>
                                ${prHasUrl ? `<div class="flex items-center gap-1.5 shrink-0"><a href="${safePrUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center text-cyan-300 hover:underline font-mono text-[11px] shrink-0">Abrir Drive ↗</a>${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(prEntry.driveUrl, true) : ''}</div>` : ''}
                            </div>`;
                            })() : ''}
                        </div>
                    </div>

                    <div class="terminal-border bg-black/60 border border-slate-800 p-3 rounded">
                        <h5 class="font-orbitron text-[11px] text-mars-yellow uppercase font-bold mb-2">🚀 Ensayos en Banco de Pruebas (${flights.length})</h5>
                        <div class="overflow-x-auto max-h-56 overflow-y-auto">
                            <table class="w-full text-left text-xs whitespace-nowrap border-separate border-spacing-0">
                                <thead class="text-[10px] text-slate-400 uppercase font-mono sticky top-0 z-10 bg-slate-950">
                                    <tr>
                                        <th class="py-1 pr-2 border-b border-slate-800">Fecha</th>
                                        <th class="py-1 pr-2 border-b border-slate-800">Altura</th>
                                        <th class="py-1 pr-2 border-b border-slate-800">Coste</th>
                                        <th class="py-1 pr-2 border-b border-slate-800">E</th>
                                        <th class="py-1 text-right border-b border-slate-800">Vídeo</th>
                                    </tr>
                                </thead>
                                <tbody>${flightRowsHtml}</tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <div class="terminal-border bg-black/60 border border-slate-800 p-3 rounded">
                    <h5 class="font-orbitron text-[11px] text-cyan-300 uppercase font-bold mb-2">🤖 Bitácora IA (Auditoría Docente · ${aiPromptsList.length})</h5>
                    <div class="max-h-44 overflow-y-auto pr-1">
                        ${aiPromptsRowsHtml}
                    </div>
                </div>
            </div>
        `;

        const actions = `
            <button type="button" onclick="ui.closeModal(); ui.goToCompanyEval('${this.escapeJsArg(cid)}')" class="min-h-[44px] px-4 py-2 bg-mars-cyan text-black font-black uppercase text-xs hover:bg-white transition-colors rounded">
                📝 Ir a Rúbricas ↗
            </button>
        `;
        this.showModal(`🔍 Evidencias In-Situ: ${this.escapeHTML(co.name || cid)}`, html, actions, 'max-w-4xl');
    },

    modalSettleContract(coId, phase, isCompleted) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const co = state.data.companies?.[coId];
        if (!co) return;
        const c = co.contracts?.[phase];
        if (!c) return;

        const options = isCompleted ? [
            "Validación de evidencias curriculares satisfactoria",
            "Objetivo técnico y telemetría superados con éxito",
            "Top 3 en publicaciones oficiales de Lengua / Órbita.",
            "Auditoría contable y de costes sin descuadres",
            "Cumplimiento estricto de tolerancias de taller y calidad"
        ] : [
            "No alcanza la cota mínima o requisitos exigidos",
            "Descuadre presupuestario o desviación de costes > 5%",
            "Falta de metraje fotogramétrico o telemetría continua",
            "Incumplimiento de marcas temporales y plazos oficiales",
            "Devolución no subsanada en entregables curriculares"
        ];

        const delta = isCompleted ? `+${c.reward} €v` : `-${c.penalty} €v`;

        const body = `
        <div class="space-y-4 text-xs">
            <div class="p-3 bg-slate-900 border ${isCompleted ? 'border-emerald-500/50' : 'border-mars-magenta/50'}">
                <span class="text-[10px] font-mono uppercase text-slate-400">Startup Objetivo:</span>
                <h4 class="font-orbitron font-bold text-white text-sm uppercase">${this.escapeHTML(co.name)} [Clase ${this.escapeHTML(co.classGroup || 'A')}]</h4>
                <p class="text-xs text-amber-300 font-bold mt-1">Fase ${this.escapeHTML(phase)}: ${this.escapeHTML(c.company)} — ${this.escapeHTML(c.title)}</p>
            </div>

            <div class="bg-black/70 p-3 border border-slate-800 space-y-1">
                <span class="text-[10px] font-mono text-slate-400 uppercase font-bold">Requisitos Auditados:</span>
                <p class="text-slate-200 font-sans">${this.escapeHTML(typeof gamification !== 'undefined' && gamification.getContractRequirementsText ? gamification.getContractRequirementsText(c, c.requirements) : c.requirements)}</p>
                <span class="text-[10px] font-mono text-slate-400 uppercase font-bold block pt-1">Criterio Oficial de Verificación:</span>
                <p class="text-mars-pink-soft italic">${this.escapeHTML(c.verification)}</p>
            </div>

            <div class="p-3 text-center ${isCompleted ? 'bg-emerald-950/40 border border-emerald-500/50 text-emerald-300' : 'bg-red-950/40 border border-mars-magenta/50 text-red-300'} font-mono text-sm font-bold">
                Impacto en Libro Mayor (Ledger): <span class="text-base ${isCompleted ? 'text-emerald-400' : 'text-red-300'}">${delta}</span>
            </div>

            <div>
                <label for="settle-contract-reason" class="text-slate-300 font-bold uppercase block mb-1">
                    Motivo Tipificado del Dictamen Docente:
                </label>
                <select id="settle-contract-reason" class="w-full min-h-[44px] bg-black border border-slate-700 text-white text-xs p-2.5 outline-none font-sans">
                    ${options.map(opt => `<option value="${this.escapeHTML(opt)}">${this.escapeHTML(opt)}</option>`).join('')}
                </select>
            </div>
        </div>`;

        const actions = `
            <button type="button" onclick="ui.confirmSettleContract('${this.escapeJsArg(coId)}', '${this.escapeJsArg(phase)}', ${isCompleted})" class="min-h-[44px] ${isCompleted ? 'bg-emerald-500 text-black hover:bg-white' : 'bg-mars-magenta text-white hover:bg-white hover:text-mars-magenta'} font-black px-5 py-2 text-xs uppercase font-orbitron transition-all shadow-md">
                ${isCompleted ? 'Aprobar y Abonar (+€v)' : 'Registrar Penalización (-€v)'}
            </button>
        `;
        this.showModal(`AUDITORÍA DOCENTE • CONTRATOS COMERCIALES FASE ${phase}`, body, actions);
    },

    setContractsSearch(val) {
        this.adminContractsSearch = String(val || '');
        const el = document.getElementById('admin-contracts-search');
        const pos = el ? el.selectionStart : null;
        this.render();
        setTimeout(() => {
            const nextEl = document.getElementById('admin-contracts-search');
            if (nextEl) {
                nextEl.focus();
                if (typeof pos === 'number' && typeof nextEl.setSelectionRange === 'function') {
                    const safePos = Math.min(pos, nextEl.value.length);
                    nextEl.setSelectionRange(safePos, safePos);
                }
            }
        }, 0);
    },

    async reconcileAutoContracts() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        if (this.acquireActionLock && !this.acquireActionLock('reconcile-auto-contracts', 2000)) return;
        try {
            const headers = this._getCoordAuthHeaders ? this._getCoordAuthHeaders() : { 'Content-Type': 'application/json' };
            const classFilter = this.currentClassFilter || 'ALL';
            const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/admin/reconcile-contracts', {
                method: 'POST',
                headers,
                body: JSON.stringify({ classFilter })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                return this.notify("❌ " + (data.message || data.error || "Error al revisar contratos automáticos."), "error");
            }
            await state.fetchFromCloud(true);
            this.render();
            const n = Number(data.settledCount || 0);
            if (n > 0) {
                this.notify(`✅ Revisión completada: ${n} contrato(s) automático(s) liquidado(s) en el Ledger.`, "success");
            } else {
                this.notify(`ℹ️ Revisión completada (${data.checkedCompanies || 0} empresas): ningún contrato automático nuevo listo para liquidar.`, "info");
            }
        } catch (e) {
            this.notify("❌ Error de red al revisar contratos automáticos.", "error");
        }
    },

    async confirmSettleContract(coId, phase, isCompleted) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        if (this.acquireActionLock && !this.acquireActionLock(`settle-contract-${coId}-${phase}`, 1500)) return;
        const selectEl = document.getElementById('settle-contract-reason');
        const reason = selectEl ? selectEl.value : '';

        const res = await state.settleCommercialContract(coId, phase, isCompleted, reason);
        if (res && res.ok) {
            this.closeModal();
            this.notify("✅ Dictamen docente ejecutado y liquidado en el Libro Mayor con éxito.", "success");
            this.render();
        } else {
            this.notify("❌ " + (res?.error || "Error al liquidar contrato"), "error");
        }
    },

    modalEditGlobalWeights() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const weights = this.getGlobalWeights();
        const subjects = ['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'];
        const rowsHtml = subjects.map(s => {
            const pct = Math.round((Number(weights[s] || 0)) * 1000) / 10;
            const sName = (typeof RUBRIC_CONFIG !== 'undefined' && RUBRIC_CONFIG[s]?.name) ? RUBRIC_CONFIG[s].name : s;
            return `
            <div class="flex items-center justify-between gap-3 bg-slate-950 border border-slate-800 p-2.5 rounded">
                <label for="gw-input-${s}" class="text-xs text-white font-bold uppercase flex-1">
                    <span class="text-mars-cyan font-mono mr-1.5">${s}</span> ${this.escapeHTML(sName)}
                </label>
                <div class="flex items-center gap-1.5">
                    <input type="number" id="gw-input-${s}" min="0" max="100" step="0.5" value="${pct}" oninput="ui.updateGlobalWeightsSumPreview()" class="min-h-[44px] w-24 bg-black border border-slate-700 text-right text-mars-yellow font-mono font-bold text-sm px-2.5 outline-none focus:border-mars-cyan rounded">
                    <span class="text-xs font-mono text-slate-400 font-bold">%</span>
                </div>
            </div>`;
        }).join('');

        const body = `
        <div class="space-y-3 text-xs font-sans">
            <p class="text-slate-300 leading-relaxed">Ajusta el peso global de cada asignatura en el proyecto (Acta General, Boletines PDF, Dossier y Concurso Final). La suma debe ser exactamente <strong class="text-mars-cyan">100%</strong>.</p>
            <div class="space-y-2">${rowsHtml}</div>
            <div class="flex items-center justify-between bg-black border border-slate-700 p-3 rounded">
                <span class="text-xs font-mono uppercase text-slate-300 font-bold">Suma Total:</span>
                <span id="gw-total-badge" class="text-sm font-mono font-black text-emerald-400">100%</span>
            </div>
        </div>`;

        const actions = `
            <button type="button" onclick="ui.resetGlobalWeightsModalDefaults()" class="min-h-[44px] bg-slate-800 border border-slate-600 text-slate-200 px-3.5 py-2 text-xs font-bold uppercase rounded hover:bg-slate-700">↺ Restaurar (25/40/15/10/5/5)</button>
            <button type="button" onclick="ui.saveGlobalWeights()" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-cyan text-black px-5 py-2 text-xs font-black uppercase rounded hover:bg-white">${typeof marsIcon === 'function' ? marsIcon('save', 'w-4 h-4 shrink-0') : ''} Guardar Ponderaciones</button>`;

        this.showModal('⚖️ Ponderaciones Globales por Asignatura (%)', body, actions);
        this.updateGlobalWeightsSumPreview();
    },

    updateGlobalWeightsSumPreview() {
        const subjects = ['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'];
        let sum = 0;
        subjects.forEach(s => {
            const el = document.getElementById(`gw-input-${s}`);
            const v = el ? parseFloat(el.value) : 0;
            if (Number.isFinite(v) && v >= 0) sum += v;
        });
        const badge = document.getElementById('gw-total-badge');
        if (!badge) return;
        const rounded = Math.round(sum * 10) / 10;
        const ok = Math.abs(rounded - 100) <= 0.01;
        badge.textContent = `${rounded}% ${ok ? '✓' : '(Debe sumar 100%)'}`;
        badge.className = `text-sm font-mono font-black ${ok ? 'text-emerald-400' : 'text-red-300'}`;
    },

    resetGlobalWeightsModalDefaults() {
        const defaults = { FYQ: 25, LYE: 40, LEN: 15, ECO: 10, MAT: 5, ING: 5 };
        Object.entries(defaults).forEach(([s, pct]) => {
            const el = document.getElementById(`gw-input-${s}`);
            if (el) el.value = pct;
        });
        this.updateGlobalWeightsSumPreview();
    },

    async saveGlobalWeights() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const subjects = ['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'];
        const nextWeights = {};
        let sum = 0;
        for (const s of subjects) {
            const el = document.getElementById(`gw-input-${s}`);
            const v = el ? parseFloat(el.value) : NaN;
            if (!Number.isFinite(v) || v < 0 || v > 100) {
                if (el) el.focus();
                return this.notify(`Valor inválido para ${s} (debe ser entre 0 y 100).`, "error");
            }
            nextWeights[s] = Math.round((v / 100) * 10000) / 10000;
            sum += v;
        }
        if (Math.abs(sum - 100) > 0.01) {
            return this.notify(`La suma actual es ${Math.round(sum * 10) / 10}%. Debe sumar exactamente 100%.`, "error");
        }
        if (this.acquireActionLock && !this.acquireActionLock('save-global-weights', 2000)) return;

        try {
            const res = await state.saveConfigPatch({
                subjectWeights: nextWeights
            });
            if (res && res.ok) {
                this.closeModal();
                this.notify("⚖️ Ponderaciones globales actualizadas y sincronizadas.", "success");
            } else {
                this.notify(`❌ ${res?.error || 'No se pudieron guardar las ponderaciones en la nube.'}`, "error");
            }
        } catch (e) {
            console.error("Error al guardar ponderaciones:", e);
            this.notify("❌ Error al guardar ponderaciones en la nube.", "error");
        } finally {
            this.render();
        }
    },

    async saveSubjectRubric(subject) {
        if (!state.user || !state.user.admin) return;
        const isCoord = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD') || String(state.user?.role || '').toLowerCase() === 'coordinador');
        const isOwnerTeacher = state.user.role === subject || state.user.role === 'DOCENTE';
        if (!isCoord && !isOwnerTeacher) {
            return this.notify("Solo el docente de la materia o Coordinación pueden modificar esta rúbrica.", "error");
        }
        const inputEl = document.getElementById(`subject-rubric-url-${subject}`);
        const url = inputEl ? inputEl.value.trim() : '';
        if (url && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && !GOOGLE_DRIVE_REGEX.test(url)) {
            if (inputEl) inputEl.focus();
            return this.notify("La URL de la rúbrica debe ser un enlace válido de Google Drive / Docs.", "error");
        }
        if (this.acquireActionLock && !this.acquireActionLock('save-subj-rubric-' + subject, 2000)) return;

        state.pausePolling = true;
        const nowSr = Date.now();
        state.data.config = state.data.config || {};
        state.data.config.subjectRubrics = state.data.config.subjectRubrics || {};
        state.data.config.subjectRubricsUpdatedAt = state.data.config.subjectRubricsUpdatedAt || {};
        state.data.config.subjectRubrics[subject] = url;
        state.data.config.subjectRubricsUpdatedAt[subject] = nowSr;
        state.data.config.updatedAt = nowSr;
        state.saveLocalOnly();
        try {
            let pushed = await state.pushToCloud(false);
            if (!pushed && state._hasUnsyncedChanges) {
                pushed = await state.pushToCloud(false);
            }
            if (pushed) {
                this.notify(url ? `📋 Rúbrica general de ${subject} guardada.` : `🗑️ Rúbrica general de ${subject} eliminada.`, "success");
            } else {
                this.notify("⚠️ Rúbrica guardada localmente, sin confirmar en la nube.", "warning");
            }
        } catch (e) {
            console.error("Error al guardar rúbrica de asignatura:", e);
            this.notify("❌ Error al guardar rúbrica en la nube.", "error");
        } finally {
            state.pausePolling = false;
            this.render();
        }
    },

    async clearSubjectRubric(subject, skipConfirm = false) {
        const roleUpper = String(state.user?.role || '').toUpperCase();
        const isCoordClear = Boolean(state.user?.isCoordinator || roleUpper.startsWith('COORD'));
        if (!state.user?.admin || (!isCoordClear && roleUpper !== String(subject || '').toUpperCase() && roleUpper !== 'DOCENTE')) {
            return this.notify('No tienes permisos para modificar la rúbrica de esta asignatura.', 'error');
        }
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                '🗑️ Quitar Rúbrica de Asignatura',
                `¿Seguro que quieres quitar el enlace de la rúbrica general de ${subject}? Los demás docentes del departamento dejarán de verlo hasta que se vuelva a guardar.`,
                () => this.clearSubjectRubric(subject, true),
                'Sí, quitar rúbrica',
                true
            );
        }
        const inputEl = document.getElementById(`subject-rubric-url-${subject}`);
        if (inputEl) inputEl.value = '';
        await this.saveSubjectRubric(subject);
    },

    // =========================================================================
    // VISOR SPLIT-SCREEN DE CORRECCIÓN Y RÚBRICAS INTERACTIVAS (v2.0.98)
    // =========================================================================
    _rubricGraderState: null,
    _rubricEditorState: null,
    _rubricCompanionWin: null,

    getCriterionDocKey(subject, critId) {
        const map = {
            FYQ: { c1: 'preliminaryReport', c_ws: 'hoja_taller_fyq', c2: 'technicalReport', c4: 'flightDiary_f2', c5: 'flightDiary_f3' },
            ECO: { c2: 'budgetInitial', c4: 'budgetPostProto', c3: 'balanceSheet', c5: 'incomeStatement' },
            LYE: { c1: 'brandIdentity_dec', c2: 'brandIdentity_apr', c3: 'businessModelDoc', c4: 'businessModelCanvas', c5: 'decisionDiary_dec', c6: 'decisionDiary_apr' },
            LEN: { c2: 'investorDossier', c3: 'lenPressRelease', c4: 'lenAd', c5: 'lenReportage', c6: 'lenNews' },
            MAT: { c1: 'goniometerEvidence', c2: 'mathReportDist', c3: 'mathReportTwoPoints', c4: 'mathReportFinal' },
            ING: {}
        };
        return map[subject]?.[critId] || null;
    },

    getStructuredRubric(subject, critId) {
        if (!subject || !critId) return null;
        const rKey = `${subject}:${critId}`;
        const custom = state.data?.config?.structuredRubrics?.[rKey];
        if (custom && typeof custom === 'object' && Array.isArray(custom.items) && custom.items.length > 0) {
            return custom;
        }
        const preset = typeof STRUCTURED_RUBRICS_PRESETS !== 'undefined' ? STRUCTURED_RUBRICS_PRESETS[rKey] : null;
        if (preset && typeof preset === 'object' && Array.isArray(preset.items) && preset.items.length > 0) {
            return preset;
        }
        return null;
    },

    _isPointsRubricItem(item) {
        return Boolean(item && !item.isBonus && (item.inputMode === 'points' || (Array.isArray(item.customLevels) && item.customLevels.length > 0)));
    },

    _getRubricItemMaxPoints(item) {
        if (item?.isBonus) return Number(item.bonusMaxPts || 1);
        const w = Number(item?.weightPct || 0);
        if (w > 0) return Math.round((w * 10 + Number.EPSILON)) / 100;
        const mp = Number(item?.maxPoints || 0);
        return mp > 0 ? mp : 0;
    },

    _rubricScoreToDisplayPts(item, score10) {
        const maxPts = this._getRubricItemMaxPoints(item);
        if (!(maxPts > 0)) return 0;
        const clamped10 = Math.min(10, Math.max(0, Number(score10) || 0));
        return Math.round(((clamped10 / 10) * maxPts + Number.EPSILON) * 100) / 100;
    },

    _rubricDisplayPtsToScore10(item, pts) {
        const maxPts = this._getRubricItemMaxPoints(item);
        if (!(maxPts > 0)) return 0;
        const clampedPts = Math.min(maxPts, Math.max(0, Number(pts) || 0));
        return Math.min(10, Math.max(0, Math.round(((clampedPts / maxPts) * 10 + Number.EPSILON) * 10000) / 10000));
    },

    _renderRubricGlobalScaleHtml(rubric, totalScore, hasScore) {
        if (!Array.isArray(rubric?.globalScale) || rubric.globalScale.length === 0) return '';
        return `
        <div class="p-3 rounded border border-slate-800 bg-slate-950/90 space-y-2">
            <div class="text-[10px] font-mono font-bold uppercase text-slate-400">📊 Escala de valoración global</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] font-sans">
                ${rubric.globalScale.map(s => {
                    const active = hasScore && Number(totalScore) >= Number(s.min) && Number(totalScore) <= Number(s.max);
                    return `
                    <div class="px-2.5 py-1.5 rounded border transition-colors ${active ? 'border-mars-cyan bg-cyan-950/40 text-white font-semibold' : 'border-slate-800 bg-black/50 text-slate-400'}">
                        <span class="font-mono font-black ${active ? 'text-mars-cyan' : 'text-slate-200'}">${this.escapeHTML(s.label)}:</span>
                        <span> ${this.escapeHTML(s.text)}</span>
                    </div>`;
                }).join('')}
            </div>
        </div>`;
    },

    computeStructuredRubricGrade(rubricDef, selectionsMap) {
        if (!rubricDef || !Array.isArray(rubricDef.items) || rubricDef.items.length === 0) {
            return { baseScore: 0, bonusScore: 0, totalScore: 0, hasAnyScore: false, totalBaseCount: 0, scoredBaseCount: 0, ungradedBaseCount: 0 };
        }
        let baseWeightedSum = 0;
        let baseWeightTotal = 0;
        let bonusTotal = 0;
        let hasAnyScore = false;
        let totalBaseCount = 0;
        let scoredBaseCount = 0;
        const sel = selectionsMap || {};

        rubricDef.items.forEach(item => {
            const entry = sel[item.id];
            const raw = entry && entry.score !== undefined && entry.score !== null && entry.score !== '' ? Number(entry.score) : NaN;
            if (item.isBonus) {
                const maxB = Number(item.bonusMaxPts || 1);
                if (Number.isFinite(raw) && raw >= 0) {
                    hasAnyScore = true;
                    bonusTotal += Math.min(maxB, Math.max(0, raw));
                }
            } else {
                const w = Number(item.weightPct || 0);
                baseWeightTotal += w;
                totalBaseCount++;
                if (Number.isFinite(raw) && raw >= 0) {
                    hasAnyScore = true;
                    scoredBaseCount++;
                    const clamped = Math.min(10, Math.max(0, raw));
                    baseWeightedSum += clamped * (w / 100);
                }
            }
        });

        const baseNormalized = baseWeightTotal > 0 ? (baseWeightedSum * (100 / baseWeightTotal)) : 0;
        const total = Math.min(10, Math.round((baseNormalized + bonusTotal + Number.EPSILON) * 100) / 100);
        return {
            baseScore: Math.round((baseNormalized + Number.EPSILON) * 100) / 100,
            bonusScore: Math.round((bonusTotal + Number.EPSILON) * 100) / 100,
            totalScore: total,
            hasAnyScore,
            totalBaseCount,
            scoredBaseCount,
            ungradedBaseCount: Math.max(0, totalBaseCount - scoredBaseCount)
        };
    },

    _getCriterionDriveUrl(co, subject, critId) {
        const docKey = this.getCriterionDocKey(subject, critId);
        if (!docKey || !co) return { docKey: null, driveUrl: '', status: 'NONE' };
        const lenPrMap = { lenPressRelease: 'I', lenAd: 'II', lenReportage: 'III', lenNews: 'IV' };
        const prPh = lenPrMap[docKey];
        if (prPh) {
            const dObjLen = co.deliverables?.[docKey];
            const dUrlLen = typeof dObjLen === 'string' ? dObjLen : (dObjLen?.driveUrl || dObjLen?.url || '');
            const dStLen = (dObjLen && typeof dObjLen === 'object') ? (dObjLen.status || '') : '';
            const pr = co.pressReleases?.[prPh];
            const prUrl = pr?.driveUrl || '';
            if (dUrlLen && (dStLen === 'DELIVERED_TO_TEACHER' || dObjLen?.returnByTeacher || !prUrl)) {
                return { docKey, driveUrl: dUrlLen, status: dStLen || 'DELIVERED_TO_TEACHER', isPressRelease: true, prPhase: prPh };
            }
            return { docKey, driveUrl: prUrl, status: pr?.status || 'NONE', isPressRelease: true, prPhase: prPh };
        }
        const dObj = co.deliverables?.[docKey];
        const url = typeof dObj === 'string' ? dObj : (dObj?.driveUrl || dObj?.url || '');
        const status = (dObj && typeof dObj === 'object') ? (dObj.status || 'DELIVERED_TO_TEACHER') : (url ? 'DELIVERED_TO_TEACHER' : 'NONE');
        return { docKey, driveUrl: url, status, isPressRelease: false };
    },

    openRubricGrader(cid, subject, critId) {
        if (!state.user || !state.user.admin) return;
        if (String(state.user.role || '').toUpperCase() === 'BIO') {
            return this.notify('El perfil de Biología tiene acceso de solo lectura al Acta General.', 'info');
        }
        const co = state.data?.companies?.[cid];
        if (!co) return;
        const rubric = this.getStructuredRubric(subject, critId);
        const existingScore = co.grades?.[subject]?.scores?.[critId];
        const existingSnap = co.grades?.[subject]?.rubricBreakdowns?.[critId];

        const draftItems = {};
        if (rubric && Array.isArray(rubric.items)) {
            rubric.items.forEach(item => {
                const prev = existingSnap?.items?.[item.id];
                if (prev && typeof prev === 'object') {
                    draftItems[item.id] = { level: prev.level || null, score: prev.score ?? '' };
                } else {
                    draftItems[item.id] = { level: null, score: '' };
                }
            });
        }

        const wasAlreadyOpen = Boolean(this._rubricGraderState);
        const driveInfoInit = typeof this._getCriterionDriveUrl === 'function' ? this._getCriterionDriveUrl(co, subject, critId) : { driveUrl: '' };
        const hasDriveInit = Boolean(driveInfoInit && driveInfoInit.driveUrl);
        const initFeedback = co.grades?.[subject]?.feedback || '';
        const initDirectScore = (existingScore !== undefined && existingScore !== null) ? String(existingScore) : '';
        this._rubricGraderState = {
            cid,
            subject,
            critId,
            openDescId: null,
            wideDoc: Boolean(this._rubricGraderState?.wideDoc),
            mobilePane: hasDriveInit ? 'doc' : 'rubric',
            feedback: initFeedback,
            draftItems,
            directScore: initDirectScore,
            companionMode: false,
            driveAccessRes: null,
            driveAccessLoading: false,
            driveAccessUrl: driveInfoInit?.driveUrl || '',
            initialSnapshot: JSON.stringify({
                items: draftItems,
                directScore: initDirectScore,
                feedback: initFeedback
            })
        };

        state.pausePolling = true;
        if (!wasAlreadyOpen && typeof this._pushFocusOrigin === 'function') {
            this._pushFocusOrigin();
        }
        if (!wasAlreadyOpen && typeof this.pushLayer === 'function') {
            this.pushLayer('rubric_grader', (skipHist) => this.closeRubricGrader(skipHist));
        }
        this.renderRubricGraderOverlay();
        if (typeof this._syncOverlayBackdropLock === 'function') {
            this._syncOverlayBackdropLock();
        }
        if (!wasAlreadyOpen) {
            setTimeout(() => {
                const rg = document.getElementById('rubric-grader-overlay');
                if (rg && rg.classList && !rg.classList.contains('hidden') && typeof rg.querySelector === 'function') {
                    const firstBtn = rg.querySelector('button:not([disabled]), [href], select:not([disabled]), input:not([disabled])');
                    if (firstBtn && typeof firstBtn.focus === 'function') firstBtn.focus();
                }
            }, 40);
        }
        if (hasDriveInit && typeof fetch === 'function' && typeof this.checkDriveAccessRemote === 'function') {
            this.refreshRubricGraderDriveAccess(false);
        }

        // Si la ventana acoplada ya estaba abierta, actualizarla automáticamente al cambiar de empresa
        if (this._rubricCompanionWin && !this._rubricCompanionWin.closed) {
            const { driveUrl } = this._getCriterionDriveUrl(co, subject, critId);
            if (driveUrl) {
                const info = typeof this.getGoogleEmbedUrl === 'function' ? this.getGoogleEmbedUrl(driveUrl) : { openUrl: driveUrl };
                if (info.openUrl) {
                    try { this._rubricCompanionWin.location.href = info.openUrl; } catch (_) {}
                }
            }
        }
    },

    _isRubricGraderDirty() {
        const st = this._rubricGraderState;
        if (!st || !st.initialSnapshot) return false;
        const fbEl = document.getElementById('rubric-grader-feedback');
        const curFeedback = fbEl ? String(fbEl.value ?? '') : String(st.feedback ?? '');
        const curSnap = JSON.stringify({
            items: st.draftItems || {},
            directScore: String(st.directScore ?? ''),
            feedback: curFeedback
        });
        return curSnap !== st.initialSnapshot;
    },

    setRubricMobilePane(pane) {
        const st = this._rubricGraderState;
        if (!st) return;
        st.mobilePane = (pane === 'doc') ? 'doc' : 'rubric';
        const splitEl = document.getElementById('rubric-grader-split');
        if (splitEl) {
            splitEl.classList.toggle('mobile-pane-doc', st.mobilePane === 'doc');
            splitEl.classList.toggle('mobile-pane-rubric', st.mobilePane === 'rubric');
        }
        const btnDoc = document.getElementById('rubric-tab-doc');
        const btnRub = document.getElementById('rubric-tab-rubric');
        if (btnDoc && btnRub) {
            btnDoc.setAttribute('aria-selected', st.mobilePane === 'doc' ? 'true' : 'false');
            btnRub.setAttribute('aria-selected', st.mobilePane === 'rubric' ? 'true' : 'false');
            btnDoc.className = `flex-1 min-h-[44px] px-3 py-2 text-xs font-black uppercase border-b-2 transition-colors ${st.mobilePane === 'doc' ? 'border-mars-cyan text-mars-cyan bg-slate-900' : 'border-transparent text-slate-400 bg-black'}`;
            btnRub.className = `flex-1 min-h-[44px] px-3 py-2 text-xs font-black uppercase border-b-2 transition-colors ${st.mobilePane === 'rubric' ? 'border-mars-yellow text-mars-yellow bg-slate-900' : 'border-transparent text-slate-400 bg-black'}`;
        }
    },

    _renderRubricGraderDriveBadgeHtml() {
        const st = this._rubricGraderState;
        if (!st || !st.driveAccessUrl) return '';
        if (st.driveAccessLoading) {
            return `<span class="min-h-[44px] lg:min-h-[36px] inline-flex items-center px-2.5 py-1 bg-slate-900 border border-slate-700 text-slate-300 text-xs font-mono rounded whitespace-nowrap">⏳ Comprobando...</span>`;
        }
        if (!st.driveAccessRes) {
            if (typeof this.checkDriveAccessRemote !== 'function') return '';
            return `<button type="button" onclick="ui.refreshRubricGraderDriveAccess(true)" class="min-h-[44px] lg:min-h-[36px] inline-flex items-center px-2.5 py-1 bg-slate-900 border border-slate-600 text-slate-200 hover:border-mars-cyan hover:text-mars-cyan text-xs font-mono font-bold rounded whitespace-nowrap transition-colors" title="Comprobar permisos reales en Google Drive">🛡️ Permisos</button>`;
        }
        if (String(st.driveAccessRes.status || '').toUpperCase() === 'DISABLED') return '';
        const info = typeof this.describeDriveAccessStatus === 'function'
            ? this.describeDriveAccessStatus(st.driveAccessRes)
            : { tone: 'slate', icon: '⚪', badgeText: String(st.driveAccessRes.status || 'Drive'), detailText: '' };
        const cls = info.tone === 'green'
            ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-200 hover:border-white'
            : (info.tone === 'amber'
                ? 'bg-amber-950/60 border-amber-500/60 text-amber-200 hover:border-white'
                : (info.tone === 'red'
                    ? 'bg-red-950/60 border-mars-magenta/60 text-red-200 hover:border-white'
                    : 'bg-slate-900 border-slate-600 text-slate-300 hover:border-mars-cyan'));
        const statusUpper = String(st.driveAccessRes.status || '').toUpperCase();
        const isCoordVisor = Boolean(state.user?.admin && (state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD')));
        const isBrokenPerm = ['RESTRICTED', 'TRASHED', 'NOT_FOUND', 'IS_FOLDER'].includes(statusUpper);
        const coVisor = state.data?.companies?.[st.cid];
        const canExpressReturn = Boolean(
            isCoordVisor &&
            isBrokenPerm &&
            typeof this._isCriterionReturnableForDrivePerms === 'function' &&
            this._isCriterionReturnableForDrivePerms(coVisor, st.subject, st.critId)
        );
        const expressBtnHtml = canExpressReturn
            ? `<button type="button" onclick="ui.coordExpressReturnDrivePerms()" class="min-h-[44px] lg:min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 bg-mars-magenta text-white hover:bg-white hover:text-black border border-mars-magenta text-xs font-mono font-black uppercase rounded whitespace-nowrap transition-colors" title="Devolver en 1 clic por permisos de Drive incorrectos">↩️ Devolver por permisos</button>`
            : '';
        return `<button type="button" onclick="ui.refreshRubricGraderDriveAccess(true)" class="min-h-[44px] lg:min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 border text-xs font-mono font-bold rounded whitespace-nowrap transition-colors ${cls}" title="${this.escapeAttr((info.detailText || '') + ' (Pulsa para volver a comprobar)')}">${this.escapeHTML(info.icon)} ${this.escapeHTML(info.badgeText)} ${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''}</button>${expressBtnHtml}`;
    },

    async refreshRubricGraderDriveAccess(force = false) {
        if (!state.user?.admin || String(state.user.role || '').toUpperCase() === 'BIO') return null;
        if (typeof this.checkDriveAccessRemote !== 'function' || typeof fetch !== 'function') return null;
        const st = this._rubricGraderState;
        if (!st || !st.driveAccessUrl) return null;
        const snapCid = st.cid;
        const snapCrit = st.critId;
        const snapUrl = st.driveAccessUrl;
        st.driveAccessLoading = true;
        const slotBefore = document.getElementById('rubric-grader-drive-access-slot');
        if (slotBefore) slotBefore.innerHTML = this._renderRubricGraderDriveBadgeHtml();
        let res = null;
        try {
            res = await this.checkDriveAccessRemote(snapUrl, { force: Boolean(force) });
        } finally {
            const curSt = this._rubricGraderState;
            if (curSt && curSt.cid === snapCid && curSt.critId === snapCrit && curSt.driveAccessUrl === snapUrl) {
                curSt.driveAccessLoading = false;
                curSt.driveAccessRes = res || { ok: true, status: 'UNAVAILABLE', allowSubmit: true };
                const slotAfter = document.getElementById('rubric-grader-drive-access-slot');
                if (slotAfter) slotAfter.innerHTML = this._renderRubricGraderDriveBadgeHtml();
            }
        }
        return res;
    },

    renderTeacherEvalDriveCheckBtnHtml(url) {
        if (!url || !state.user?.admin || String(state.user.role || '').toUpperCase() === 'BIO') return '';
        if (typeof this.checkDriveAccessRemote !== 'function') return '';
        const cleanUrl = String(url).trim();
        const cached = this._teacherDriveBadgeCache?.[cleanUrl] || null;
        let label = '🛡️ Permisos';
        let cls = 'bg-slate-900 border-slate-600 text-slate-200 hover:border-mars-cyan hover:text-mars-cyan';
        if (cached && cached.status && cached.status !== 'DISABLED') {
            const info = typeof this.describeDriveAccessStatus === 'function'
                ? this.describeDriveAccessStatus(cached)
                : { tone: 'slate', icon: '⚪', badgeText: String(cached.status) };
            label = `${info.icon} ${info.badgeText}`;
            cls = info.tone === 'green'
                ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-200'
                : (info.tone === 'amber'
                    ? 'bg-amber-950/60 border-amber-500/60 text-amber-200'
                    : (info.tone === 'red'
                        ? 'bg-red-950/60 border-mars-magenta/60 text-red-200'
                        : 'bg-slate-900 border-slate-600 text-slate-300'));
        }
        return `<button type="button" onclick="ui.checkTeacherEvalDocAccess('${this.escapeJsArg(cleanUrl)}', this)" class="min-h-[44px] lg:min-h-[34px] inline-flex items-center px-2.5 py-1 border rounded font-bold transition-colors ${cls}" title="Comprobar permisos reales en Google Drive">${this.escapeHTML(label)}</button>`;
    },

    async checkTeacherEvalDocAccess(rawUrl, btnEl = null) {
        if (!state.user?.admin || String(state.user.role || '').toUpperCase() === 'BIO') return null;
        if (typeof this.checkDriveAccessRemote !== 'function' || typeof fetch !== 'function') return null;
        const cleanUrl = String(rawUrl || '').trim();
        if (!cleanUrl) return null;
        if (btnEl) {
            btnEl.disabled = true;
            btnEl.textContent = '⏳...';
        }
        try {
            const res = await this.checkDriveAccessRemote(cleanUrl, { force: true });
            if (!this._teacherDriveBadgeCache) this._teacherDriveBadgeCache = {};
            this._teacherDriveBadgeCache[cleanUrl] = res;
            const info = typeof this.describeDriveAccessStatus === 'function'
                ? this.describeDriveAccessStatus(res)
                : { tone: 'slate', icon: '⚪', badgeText: String(res?.status || 'Drive'), detailText: '' };
            if (btnEl) {
                btnEl.textContent = res?.status === 'DISABLED' ? '⚪ Manual' : `${info.icon} ${info.badgeText}`;
                btnEl.className = `min-h-[44px] lg:min-h-[34px] inline-flex items-center px-2.5 py-1 border rounded font-bold transition-colors ${
                    info.tone === 'green' ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-200'
                        : (info.tone === 'amber' ? 'bg-amber-950/60 border-amber-500/60 text-amber-200'
                            : (info.tone === 'red' ? 'bg-red-950/60 border-mars-magenta/60 text-red-200'
                                : 'bg-slate-900 border-slate-600 text-slate-300'))
                }`;
            }
            if (res?.status === 'DISABLED' || res?.allowSubmit === false || res?.isEditableWarning) {
                const nType = res?.allowSubmit === false ? 'error' : (res?.isEditableWarning ? 'warning' : 'info');
                if (typeof this.notify === 'function') this.notify(`${info.icon} ${info.badgeText}: ${info.detailText}`, nType);
            }
            return res;
        } finally {
            if (btnEl) btnEl.disabled = false;
        }
    },

    _isCriterionReturnableForDrivePerms(co, subject, critId) {
        if (!co || !subject || !critId) return null;
        const sc = co.grades?.[subject]?.scores?.[critId];
        if (sc !== undefined && sc !== null && sc !== '') return null;
        const info = typeof this._getCriterionDriveUrl === 'function' ? this._getCriterionDriveUrl(co, subject, critId) : null;
        if (!info || !info.docKey || !info.driveUrl) return null;
        const cleanUrl = String(info.driveUrl).trim();
        const isDriveOk = typeof GOOGLE_DRIVE_REGEX !== 'undefined'
            ? GOOGLE_DRIVE_REGEX.test(cleanUrl)
            : /^https:\/\/(docs|drive)\.google\.com\//i.test(cleanUrl);
        if (!isDriveOk) return null;

        const dObj = co.deliverables?.[info.docKey];
        if (info.isPressRelease && info.prPhase) {
            const pr = co.pressReleases?.[info.prPhase];
            if (dObj && typeof dObj === 'object' && dObj.returnByTeacher === true) return null;
            const prStatus = String(pr?.status || '').toUpperCase();
            if (['RETURNED', 'RETURNED_BY_TEACHER', 'PUBLISHED'].includes(prStatus)) return null;
            const dStatus = (dObj && typeof dObj === 'object') ? String(dObj.status || '').toUpperCase() : '';
            if (dStatus !== '' && dStatus !== 'DELIVERED_TO_TEACHER') return null;
            const infoSt = String(info.status || '').toUpperCase();
            if (infoSt !== 'DELIVERED_TO_TEACHER' && infoSt !== 'PENDING_REVIEW') return null;
            return { ...info, driveUrl: cleanUrl };
        }

        if (dObj && typeof dObj === 'object' && dObj.returnByTeacher === true) return null;
        const isDeliveredStr = (typeof dObj === 'string' && dObj.trim() !== '');
        const isDeliveredObj = Boolean(dObj && typeof dObj === 'object' && String(dObj.status || '').toUpperCase() === 'DELIVERED_TO_TEACHER');
        if (!isDeliveredStr && !isDeliveredObj) return null;
        return { ...info, driveUrl: cleanUrl };
    },

    _collectCoordAuditableDriveDeliverables() {
        const isCoord = Boolean(state.user?.admin && String(state.user?.role || '').startsWith('COORD'));
        if (!isCoord) return [];
        const classFilter = this.evalClassFilter || this.currentClassFilter || 'ALL';
        const companies = state.data?.companies || {};
        const targetCids = Object.keys(companies).filter(cid => {
            const co = companies[cid];
            if (!co) return false;
            const isTest = Boolean(co.isTestCompany || co.classGroup === 'TEST');
            if (classFilter === 'ALL') return !isTest;
            if (classFilter === 'TEST') return isTest;
            return (co.classGroup || 'A') === classFilter;
        }).sort((a, b) => {
            const ca = companies[a];
            const cb = companies[b];
            const cmp = String(ca?.classGroup || 'A').localeCompare(String(cb?.classGroup || 'A'));
            return cmp !== 0 ? cmp : String(ca?.name || a).localeCompare(String(cb?.name || b));
        });

        const allSubjects = ['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'];
        const activeView = String(this.coordEvalView || 'ACTA').toUpperCase();
        const targetSubjects = allSubjects.includes(activeView) ? [activeView] : allSubjects;
        const critFilter = (allSubjects.includes(activeView) && this.evalSelectedCriterion && this.evalSelectedCriterion !== 'ALL')
            ? String(this.evalSelectedCriterion)
            : 'ALL';
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];

        const seen = new Set();
        const items = [];
        for (const cid of targetCids) {
            const co = companies[cid];
            for (const subject of targetSubjects) {
                const crits = (typeof RUBRIC_CONFIG !== 'undefined' && Array.isArray(RUBRIC_CONFIG[subject]?.criteria))
                    ? RUBRIC_CONFIG[subject].criteria
                    : [];
                for (const crit of crits) {
                    if (!crit || !crit.id) continue;
                    if (critFilter !== 'ALL' && String(crit.id) !== critFilter) continue;
                    const retInfo = this._isCriterionReturnableForDrivePerms(co, subject, crit.id);
                    if (!retInfo) continue;
                    const key = `${cid}::${retInfo.docKey}`;
                    if (seen.has(key)) continue;
                    seen.add(key);
                    const def = defs.find(d => d.key === retInfo.docKey);
                    const docLabel = def ? (def.shortName || def.name) : (crit.name || retInfo.docKey);
                    items.push({
                        id: key,
                        cid,
                        companyName: co.name || cid,
                        classGroup: co.classGroup || 'A',
                        subject,
                        critId: crit.id,
                        critName: crit.name || docLabel,
                        docKey: retInfo.docKey,
                        docLabel,
                        driveUrl: retInfo.driveUrl,
                        isPressRelease: Boolean(retInfo.isPressRelease),
                        prPhase: retInfo.prPhase || null
                    });
                }
            }
        }
        return items;
    },

    async _returnDeliverableForDrivePerms(item, subsanacionDays = 3) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) {
            return { ok: false, error: 'Acceso restringido a Coordinación.' };
        }
        if (!item || !item.cid || !item.docKey || typeof state.executeAction !== 'function') {
            return { ok: false, error: 'Acción no disponible en este entorno.' };
        }
        if (typeof this._isCriterionReturnableForDrivePerms === 'function' && item.subject && item.critId) {
            const coCheck = state.data?.companies?.[item.cid];
            if (!this._isCriterionReturnableForDrivePerms(coCheck, item.subject, item.critId)) {
                return { ok: false, error: 'Este entregable ya fue calificado, devuelto o publicado.' };
            }
        }
        const safeSubDays = Math.max(3, Math.min(45, parseInt(subsanacionDays, 10) || 3));
        const subDlStr = typeof state.computeMadridSubsanacionDeadline === 'function'
            ? state.computeMadridSubsanacionDeadline(safeSubDays)
            : '';
        const reasonId = 'PERMISOS_BLOQUEADOS';
        const reasonText = 'Documento sin permisos de acceso/lectura para el equipo docente';
        const teacherRoleLabel = state.user?.role || 'COORD';

        let revRes = null;
        try {
            revRes = await state.executeAction('DOCENTE_REVIEW_DELIVERABLE', {
                coId: item.cid,
                key: item.docKey,
                action: 'RETURN',
                reasonId,
                reasonText,
                returnDriveUrl: '',
                returnByTeacherRole: teacherRoleLabel,
                subsanacionDays: safeSubDays,
                onlyIfUngradedPending: true
            });
        } catch (e) {
            revRes = { ok: false, success: false, error: e?.message || 'Error de conexión' };
        }

        if (!revRes || !(revRes.ok || revRes.success)) {
            return { ok: false, error: revRes?.error || revRes?.message || 'No se pudo devolver en el servidor.' };
        }

        const liveCo = state.data?.companies?.[item.cid];
        const serverSubDl = revRes?.company?.deliverables?.[item.docKey]?.subsanacionDeadline || subDlStr;
        const serverSubDays = Number(revRes?.company?.deliverables?.[item.docKey]?.subsanacionDays) >= 3
            ? Number(revRes.company.deliverables[item.docKey].subsanacionDays)
            : safeSubDays;
        if (liveCo) {
            liveCo.deliverables = liveCo.deliverables || {};
            const prevDoc = liveCo.deliverables[item.docKey];
            const prevMs = (prevDoc && typeof prevDoc === 'object' && prevDoc.updatedAt)
                ? (Date.parse(prevDoc.updatedAt) || 0)
                : 0;
            const prevPr = (item.isPressRelease && item.prPhase) ? liveCo.pressReleases?.[item.prPhase] : null;
            const prevPrMs = prevPr ? Math.max(Number(prevPr.updatedAt) || 0, Number(prevPr.publishedAt) || 0, Number(prevPr.returnedAt) || 0) : 0;
            const monoMs = Math.max(Date.now(), prevMs + 1, prevPrMs + 1);
            liveCo.deliverables[item.docKey] = {
                ...(prevDoc && typeof prevDoc === 'object' ? prevDoc : {}),
                driveUrl: item.driveUrl,
                status: 'CEO_REVISION',
                returnReasonId: reasonId,
                returnReason: reasonText,
                returnDriveUrl: null,
                returnByTeacher: true,
                returnByTeacherRole: teacherRoleLabel,
                resubmittedAfterTeacherReturn: false,
                resubmittedAt: null,
                wasTeacherReturned: false,
                subsanacionDays: serverSubDays,
                ...(serverSubDl ? { subsanacionDeadline: serverSubDl } : {}),
                returnedAt: new Date(monoMs).toISOString(),
                updatedAt: new Date(monoMs).toISOString()
            };
            if (item.isPressRelease && item.prPhase) {
                liveCo.pressReleases = liveCo.pressReleases || {};
                liveCo.pressReleases[item.prPhase] = {
                    ...(prevPr && typeof prevPr === 'object' ? prevPr : { id: `PR-${item.cid}-${item.prPhase}`, phase: item.prPhase }),
                    status: 'RETURNED',
                    driveUrl: item.driveUrl,
                    returnReason: reasonText,
                    returnReasonId: reasonId,
                    returnDriveUrl: null,
                    returnedByTeacher: teacherRoleLabel,
                    resubmittedAfterTeacherReturn: false,
                    subsanacionDays: serverSubDays,
                    ...(serverSubDl ? { subsanacionDeadline: serverSubDl } : {}),
                    returnedAt: monoMs,
                    updatedAt: monoMs
                };
            }
        }

        if (this._teacherDriveBadgeCache && item.driveUrl) delete this._teacherDriveBadgeCache[item.driveUrl];
        if (this._driveAccessClientCache && typeof this._driveAccessClientCache.delete === 'function' && item.driveUrl) {
            this._driveAccessClientCache.delete(item.driveUrl);
        }

        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const def = defs.find(d => d.key === item.docKey);
        const docName = def ? (def.shortName || def.name) : (item.docLabel || item.docKey);
        const targetRole = def ? (def.role === 'OPERACIONES' ? 'OPERACIONES_IA' : def.role) : null;
        if (typeof this.pushNotification === 'function') {
            const driveSubDlLbl = (serverSubDl && typeof state.formatSubsanacionDeadlineLabel === 'function')
                ? state.formatSubsanacionDeadlineLabel(serverSubDl)
                : serverSubDl;
            const driveDeadlineTxt = driveSubDlLbl ? ` Plazo hasta el ${driveSubDlLbl} (${serverSubDays} días).` : '';
            if (targetRole && targetRole !== 'CEO') {
                this.pushNotification(
                    item.cid,
                    targetRole,
                    `Coordinación (${teacherRoleLabel}) ha devuelto "${docName}" para subsanación por permisos de Google Drive incorrectos.${driveDeadlineTxt} Pon acceso «Fomento centros de enseñanza (Lector)» y reenvía.`,
                    'error',
                    { view: 'role_deliverables', section: 'deliverables', docKey: item.docKey }
                );
            }
            this.pushNotification(
                item.cid,
                'CEO',
                `Coordinación (${teacherRoleLabel}) ha devuelto "${docName}" por permisos de Google Drive incorrectos.${driveDeadlineTxt} Revisa que esté en «Fomento centros de enseñanza (Lector)».`,
                'error',
                { view: 'role_deliverables', section: 'deliverables', docKey: item.docKey }
            );
        }
        if (typeof telemetry !== 'undefined' && typeof telemetry.log === 'function') {
            telemetry.log('DOCENTE_DEVOLUCION', `Devolución permisos Drive: ${item.cid} / ${item.docKey} (${reasonId})`);
        }
        return { ok: true };
    },

    async modalCoordAuditDrivePermissions() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const items = this._collectCoordAuditableDriveDeliverables();
        if (items.length === 0) {
            if (typeof this.notify === 'function') {
                this.notify('No hay entregables entregados sin calificar con enlace Drive en esta vista/clase.', 'info');
            }
            return;
        }
        if (this._coordDriveAuditState) this._coordDriveAuditState.cancelled = true;
        const classFilter = this.evalClassFilter || this.currentClassFilter || 'ALL';
        const classLabel = classFilter === 'ALL' ? 'Todas (A–F)' : (classFilter === 'TEST' ? 'TEST' : `Clase ${classFilter}`);
        const allSubjects = ['FYQ', 'LYE', 'LEN', 'ECO', 'MAT', 'ING'];
        const activeView = String(this.coordEvalView || 'ACTA').toUpperCase();
        const subjLabel = allSubjects.includes(activeView)
            ? (this.evalSelectedCriterion && this.evalSelectedCriterion !== 'ALL' ? `${activeView} (${this.evalSelectedCriterion})` : activeView)
            : 'Todas las materias';

        const st = {
            runId: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            cancelled: false,
            running: true,
            returning: false,
            scopeLabel: `${classLabel} · ${subjLabel}`,
            items,
            doneCount: 0,
            total: items.length,
            broken: [],
            warnings: [],
            okList: [],
            unavailable: [],
            disabled: false,
            rateLimited: false,
            remainingAfterLimit: 0,
            selectedIds: new Set(),
            returnReport: null
        };
        this._coordDriveAuditState = st;

        if (typeof this.showModal === 'function') {
            this.showModal(
                '🛡️ Auditoría de Permisos Drive',
                '<div id="coord-drive-audit-body" class="space-y-3 text-xs font-sans"></div>',
                '<div id="coord-drive-audit-actions" class="flex flex-wrap items-center gap-2"></div>'
            );
        }
        this.renderCoordDriveAuditModalBody();

        for (const item of st.items) {
            if (st.cancelled || this._coordDriveAuditState?.runId !== st.runId) break;
            if (typeof document !== 'undefined') {
                const bodyCheck = document.getElementById('coord-drive-audit-body');
                const overlayCheck = document.getElementById('modal-overlay');
                if (!bodyCheck || (overlayCheck && overlayCheck.classList && overlayCheck.classList.contains('hidden'))) {
                    st.cancelled = true;
                    break;
                }
            }
            const res = (typeof this.checkDriveAccessRemote === 'function' && typeof fetch === 'function')
                ? await this.checkDriveAccessRemote(item.driveUrl, { force: true })
                : { ok: true, verifierActive: false, status: 'DISABLED', allowSubmit: true };
            if (st.cancelled || this._coordDriveAuditState?.runId !== st.runId) break;
            if (!this._teacherDriveBadgeCache) this._teacherDriveBadgeCache = {};
            this._teacherDriveBadgeCache[item.driveUrl] = res;

            const status = String(res?.status || 'UNAVAILABLE').toUpperCase();
            if (status === 'DISABLED') {
                st.disabled = true;
                st.running = false;
                this.renderCoordDriveAuditModalBody();
                break;
            }
            if (res && res.rateLimited) {
                st.rateLimited = true;
                st.remainingAfterLimit = Math.max(0, st.total - st.doneCount);
                st.running = false;
                this.renderCoordDriveAuditModalBody();
                break;
            }
            if (['RESTRICTED', 'TRASHED', 'NOT_FOUND', 'IS_FOLDER'].includes(status)) {
                st.broken.push({ ...item, checkRes: res });
                st.selectedIds.add(item.id);
            } else if ((status === 'OK_DOMAIN' && String(res?.perm || '').toUpperCase() === 'EDIT') || status === 'PUBLIC_TOO_OPEN') {
                st.warnings.push({ ...item, checkRes: res });
            } else if (status === 'OK_DOMAIN') {
                st.okList.push({ ...item, checkRes: res });
            } else {
                st.unavailable.push({ ...item, checkRes: res });
            }
            st.doneCount++;
            this.renderCoordDriveAuditModalBody();
        }
        if (this._coordDriveAuditState?.runId === st.runId) {
            st.running = false;
            this.renderCoordDriveAuditModalBody();
        }
    },

    cancelCoordDriveAudit() {
        if (this._coordDriveAuditState) {
            this._coordDriveAuditState.cancelled = true;
            this._coordDriveAuditState.running = false;
            this.renderCoordDriveAuditModalBody();
        }
    },

    toggleCoordDriveAuditItem(itemId, checked) {
        const st = this._coordDriveAuditState;
        if (!st || !st.selectedIds) return;
        if (checked) st.selectedIds.add(String(itemId));
        else st.selectedIds.delete(String(itemId));
        this.renderCoordDriveAuditModalBody();
    },

    selectAllCoordDriveAuditItems(selectAll) {
        const st = this._coordDriveAuditState;
        if (!st) return;
        st.selectedIds = new Set(selectAll ? st.broken.map(it => it.id) : []);
        this.renderCoordDriveAuditModalBody();
    },

    renderCoordDriveAuditModalBody() {
        const bodyEl = typeof document !== 'undefined' ? document.getElementById('coord-drive-audit-body') : null;
        const actionsEl = typeof document !== 'undefined' ? document.getElementById('coord-drive-audit-actions') : null;
        const st = this._coordDriveAuditState;
        if (!bodyEl || !st) return;

        const pct = st.total > 0 ? Math.min(100, Math.round((st.doneCount / st.total) * 100)) : 0;
        const statusLabel = (res) => {
            const info = typeof this.describeDriveAccessStatus === 'function'
                ? this.describeDriveAccessStatus(res)
                : { icon: '🔴', badgeText: String(res?.status || 'Error') };
            return `${info.icon} ${info.badgeText}`;
        };

        let html = `
        <div class="p-2.5 bg-slate-900 border border-slate-700 rounded space-y-1">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="font-bold text-mars-cyan font-mono uppercase text-[11px]">Alcance: ${this.escapeHTML(st.scopeLabel)}</span>
                <span class="font-mono text-slate-300 text-[11px]">${st.doneCount} / ${st.total} revisados</span>
            </div>
            <p class="text-[11px] text-slate-300 font-sans">Solo revisa entregas pendientes <strong>sin nota puesta</strong>. Nunca devuelve por fallos de red ni por permiso «Editor».</p>
        </div>`;

        if (st.running) {
            html += `
            <div class="p-3 bg-black/60 border border-mars-cyan/50 rounded space-y-2">
                <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-mars-cyan font-bold inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Comprobando ${st.doneCount} / ${st.total}...</span></span>
                    <span class="font-mono text-slate-300">${pct}%</span>
                </div>
                <div class="w-full h-2 bg-slate-900 border border-slate-700 rounded overflow-hidden">
                    <div class="h-full bg-mars-cyan transition-all" style="width:${pct}%"></div>
                </div>
            </div>`;
        }

        if (st.disabled) {
            html += `
            <div class="p-3 bg-amber-950/60 border border-amber-500/60 text-amber-200 rounded font-sans leading-relaxed">
                <strong class="inline-flex items-center gap-1.5">${typeof marsDot === 'function' ? marsDot('slate') : ''}<span>Verificador Drive desactivado.</span></strong> Actívalo primero en <strong>Ajustes → 🔐 Verificador Drive</strong> para auditar los permisos automáticamente.
            </div>`;
        } else {
            if (st.rateLimited) {
                html += `
                <div class="p-3 bg-amber-950/60 border border-amber-500/60 text-amber-200 rounded font-sans leading-relaxed">
                    <strong class="inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Límite de cuota alcanzado (180 comprobaciones/minuto).</span></strong> Quedan <strong>${st.remainingAfterLimit}</strong> entregable(s) sin revisar. Ya puedes devolver los bloqueados detectados abajo y esperar 1 minuto para revisar el resto.
                </div>`;
            }
            html += `
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center font-mono">
                <div class="p-2 rounded bg-red-950/60 border border-mars-magenta/60 text-red-200">
                    <div class="text-lg font-black tabular-nums">${st.broken.length}</div>
                    <div class="text-[10px] uppercase">Cerrados/rotos</div>
                </div>
                <div class="p-2 rounded bg-amber-950/60 border border-amber-500/60 text-amber-200">
                    <div class="text-lg font-black tabular-nums">${st.warnings.length}</div>
                    <div class="text-[10px] uppercase">Editor / Abierto</div>
                </div>
                <div class="p-2 rounded bg-emerald-950/60 border border-emerald-500/60 text-emerald-200">
                    <div class="text-lg font-black tabular-nums">${st.okList.length}</div>
                    <div class="text-[10px] uppercase">Correctos</div>
                </div>
                <div class="p-2 rounded bg-slate-900 border border-slate-700 text-slate-300">
                    <div class="text-lg font-black tabular-nums">${st.unavailable.length}</div>
                    <div class="text-[10px] uppercase">Sin respuesta</div>
                </div>
            </div>`;
        }

        if (st.returnReport) {
            const rep = st.returnReport;
            html += `
            <div class="p-3 rounded border font-sans space-y-1 ${rep.failedItems.length > 0 ? 'bg-amber-950/60 border-amber-500/60 text-amber-200' : 'bg-emerald-950/60 border-emerald-500/60 text-emerald-200'}">
                <p class="font-bold flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon(rep.failedItems.length > 0 ? 'alert-triangle' : 'check-circle', 'w-4 h-4 shrink-0') : ''}<span>${rep.okCount} entregable(s) devuelto(s) por permisos (CEO y departamento avisados).</span></p>
                ${rep.failedItems.length > 0 ? `<p class="text-[11px]">No se pudieron devolver ${rep.failedItems.length}: ${rep.failedItems.map(f => this.escapeHTML(`${f.companyName} · ${f.docLabel}`)).join(', ')}.</p>` : ''}
            </div>`;
        }

        if (!st.disabled && st.broken.length > 0 && !st.returnReport) {
            html += `
            <div class="space-y-2">
                ${this.renderSubsanacionDaysPickerHtml ? this.renderSubsanacionDaysPickerHtml('coord-drive-audit-days', 'coord-drive-audit-days-preview', st.subsanacionDays || 3, `<input aria-label="Días de antelación para la auditoría de Drive" type="number" id="coord-drive-audit-days" min="3" max="45" step="1" value="${Math.max(3, Math.min(45, parseInt(st.subsanacionDays, 10) || 3))}" oninput="ui.updateSubsanacionDeadlinePreview('coord-drive-audit-days', 'coord-drive-audit-days-preview')" class="w-20 min-h-[44px] sm:min-h-[36px] bg-black border border-mars-cyan/60 text-white text-center font-mono text-sm font-bold px-2 py-1 rounded outline-none focus:border-white">`) : ''}
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="font-bold text-red-300 uppercase text-[11px] font-mono inline-flex items-center gap-1.5">${typeof marsDot === 'function' ? marsDot('red') : ''}<span>Entregables con permisos bloqueados o enlace roto (${st.broken.length})</span></span>
                    <div class="flex items-center gap-1.5">
                        <button type="button" onclick="ui.selectAllCoordDriveAuditItems(true)" class="min-h-[44px] lg:min-h-[32px] px-2.5 py-1 bg-slate-900 border border-slate-600 text-slate-200 hover:border-mars-cyan text-[11px] font-bold rounded">Marcar todos</button>
                        <button type="button" onclick="ui.selectAllCoordDriveAuditItems(false)" class="min-h-[44px] lg:min-h-[32px] px-2.5 py-1 bg-slate-900 border border-slate-600 text-slate-200 hover:border-mars-cyan text-[11px] font-bold rounded">Desmarcar</button>
                    </div>
                </div>
                <div class="max-h-72 overflow-y-auto space-y-2 pr-1">
                    ${st.broken.map(it => {
                        const checked = st.selectedIds.has(it.id);
                        const safeHref = this.sanitizeDriveUrl ? this.sanitizeDriveUrl(it.driveUrl) : '';
                        return `
                        <div class="p-2.5 rounded bg-black/60 border border-mars-magenta/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <label class="mars-checkbox-label flex items-start gap-2.5 cursor-pointer min-h-[44px] flex-1 min-w-0">
                                <input type="checkbox" class="mars-touch-input" ${checked ? 'checked' : ''} onchange="ui.toggleCoordDriveAuditItem('${this.escapeJsArg(it.id)}', this.checked)">
                                <span class="mars-checkbox-visual mt-0.5 shrink-0"></span>
                                <span class="min-w-0 font-sans text-xs">
                                    <strong class="text-white block truncate">${this.escapeHTML(it.companyName)} <span class="text-slate-400 font-mono text-[10px]">[${this.escapeHTML(it.classGroup)} · ${this.escapeHTML(it.subject)}]</span></strong>
                                    <span class="text-slate-300 block truncate">${this.escapeHTML(it.docLabel)}</span>
                                    <span class="text-[11px] font-mono text-red-300 font-bold">${this.escapeHTML(statusLabel(it.checkRes))}</span>
                                </span>
                            </label>
                            ${safeHref ? `<a href="${safeHref}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] lg:min-h-[34px] shrink-0 inline-flex items-center justify-center px-2.5 py-1 bg-slate-900 border border-slate-600 text-cyan-200 hover:border-mars-cyan text-xs font-mono font-bold rounded">Abrir ↗</a>` : ''}
                        </div>`;
                    }).join('')}
                </div>
            </div>`;
        } else if (!st.disabled && !st.running && st.broken.length === 0 && !st.returnReport) {
            html += `
            <div class="p-3 bg-emerald-950/50 border border-emerald-500/60 text-emerald-200 rounded font-sans text-center">
                🟢 Ningún documento cerrado o roto detectado en esta selección.
            </div>`;
        }

        if (st.warnings.length > 0) {
            html += `
            <details class="bg-slate-900/70 border border-amber-500/50 rounded p-2">
                <summary class="min-h-[44px] cursor-pointer flex items-center justify-between gap-2 text-amber-200 font-bold font-sans text-xs"><span>🟡 Accesibles como Editor / Abierto (${st.warnings.length}) — solo informativo</span><span aria-hidden="true">▾</span></summary>
                <ul class="mt-2 space-y-1 text-[11px] text-slate-300 font-sans pl-2">
                    ${st.warnings.map(it => `<li>• <strong>${this.escapeHTML(it.companyName)}</strong> (${this.escapeHTML(it.classGroup)} · ${this.escapeHTML(it.subject)}): ${this.escapeHTML(it.docLabel)} — <span class="font-mono text-amber-200">${this.escapeHTML(statusLabel(it.checkRes))}</span></li>`).join('')}
                </ul>
            </details>`;
        }
        if (st.unavailable.length > 0) {
            html += `
            <details class="bg-slate-900/70 border border-slate-700 rounded p-2">
                <summary class="min-h-[44px] cursor-pointer flex items-center justify-between gap-2 text-slate-300 font-bold font-sans text-xs"><span>⚪ Sin respuesta de Google (${st.unavailable.length}) — omitidos por seguridad</span><span aria-hidden="true">▾</span></summary>
                <ul class="mt-2 space-y-1 text-[11px] text-slate-400 font-sans pl-2">
                    ${st.unavailable.map(it => `<li>• <strong>${this.escapeHTML(it.companyName)}</strong> (${this.escapeHTML(it.classGroup)} · ${this.escapeHTML(it.subject)}): ${this.escapeHTML(it.docLabel)}</li>`).join('')}
                </ul>
            </details>`;
        }

        bodyEl.innerHTML = html;

        if (actionsEl) {
            const selCount = st.selectedIds ? st.selectedIds.size : 0;
            if (st.running) {
                actionsEl.innerHTML = `<button type="button" onclick="ui.cancelCoordDriveAudit()" class="min-h-[44px] px-4 py-2 bg-slate-900 border border-mars-magenta text-red-300 hover:bg-mars-magenta hover:text-white text-xs font-black uppercase rounded">⏹️ Detener</button>`;
            } else if (!st.disabled && !st.returnReport && st.broken.length > 0) {
                actionsEl.innerHTML = `<button type="button" ${selCount === 0 || st.returning ? 'disabled' : ''} onclick="ui.executeCoordDriveAuditBulkReturn()" class="min-h-[44px] px-4 py-2 bg-mars-magenta text-white hover:bg-white hover:text-black disabled:opacity-50 disabled:cursor-not-allowed text-xs font-black uppercase rounded">${st.returning ? '⏳ Devolviendo...' : `↩️ Devolver ${selCount} por permisos`}</button>`;
            } else {
                actionsEl.innerHTML = '';
            }
        }
    },

    executeCoordDriveAuditBulkReturn(skipConfirm = false) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const st = this._coordDriveAuditState;
        if (!st || st.running || st.returning) return;
        const targets = st.broken.filter(it => st.selectedIds && st.selectedIds.has(it.id));
        if (targets.length === 0) {
            if (typeof this.notify === 'function') this.notify('Selecciona al menos un entregable para devolver.', 'warning');
            return;
        }
        const targetsSnap = [...targets];
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            this.confirmAction(
                '↩️ Devolver por permisos de Drive',
                `Se devolverán ${targetsSnap.length} entregable(s) con el motivo oficial «Documento sin permisos de acceso/lectura para el equipo docente» y se enviará aviso automático al CEO y al departamento responsable de cada startup.`,
                () => this._runCoordDriveAuditBulkReturn(targetsSnap),
                `Sí, Devolver ${targetsSnap.length}`,
                true
            );
            this._pendingConfirmCancelFn = () => {
                setTimeout(() => {
                    if (this._coordDriveAuditState && !this._coordDriveAuditState.cancelled) {
                        if (typeof this.showModal === 'function') {
                            this.showModal(
                                '🛡️ Auditoría de Permisos Drive',
                                '<div id="coord-drive-audit-body" class="space-y-3 text-xs font-sans"></div>',
                                '<div id="coord-drive-audit-actions" class="flex flex-wrap items-center gap-2"></div>'
                            );
                        }
                        this.renderCoordDriveAuditModalBody();
                    }
                }, 0);
            };
            return;
        }
        return this._runCoordDriveAuditBulkReturn(targetsSnap);
    },

    async _runCoordDriveAuditBulkReturn(targetsSnap) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return null;
        if (!Array.isArray(targetsSnap) || targetsSnap.length === 0) return null;
        if (this.acquireActionLock && !this.acquireActionLock('coord-bulk-drive-return', 3000)) return null;
        const st = this._coordDriveAuditState;
        if (st) st.returning = true;
        if (typeof this.showModal === 'function') {
            this.showModal(
                '🛡️ Auditoría de Permisos Drive',
                '<div id="coord-drive-audit-body" class="space-y-3 text-xs font-sans"></div>',
                '<div id="coord-drive-audit-actions" class="flex flex-wrap items-center gap-2"></div>'
            );
        }
        this.renderCoordDriveAuditModalBody();

        const runSnapId = st ? st.runId : null;
        let okCount = 0;
        const failedItems = [];
        const elBulkDays = document.getElementById('coord-drive-audit-days');
        const bulkDaysRaw = elBulkDays ? parseInt(elBulkDays.value, 10) : (st?.subsanacionDays || 3);
        const safeBulkDays = Math.max(3, Math.min(45, Number.isFinite(bulkDaysRaw) ? bulkDaysRaw : 3));
        if (st) st.subsanacionDays = safeBulkDays;
        for (const item of targetsSnap) {
            if (runSnapId && (this._coordDriveAuditState?.runId !== runSnapId || this._coordDriveAuditState?.cancelled)) break;
            const r = await this._returnDeliverableForDrivePerms(item, safeBulkDays);
            if (r && r.ok) okCount++;
            else failedItems.push(item);
        }

        if (typeof state.saveLocalOnly === 'function') state.saveLocalOnly();
        if (st) {
            st.returning = false;
            st.returnReport = { okCount, failedItems };
        }
        this.renderCoordDriveAuditModalBody();
        if (typeof this.render === 'function') this.render();
        if (typeof this.notify === 'function') {
            if (failedItems.length === 0) {
                this.notify(`✅ ${okCount} entregable(s) devueltos por permisos (CEO y departamento avisados).`, 'success');
            } else {
                this.notify(`⚠️ Devueltos ${okCount}; no se pudieron devolver ${failedItems.length}. Revisa tu conexión.`, 'warning');
            }
        }
        return { okCount, failedItems };
    },

    async coordExpressReturnDrivePerms(skipConfirm = false) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return false;
        const st = this._rubricGraderState;
        if (!st) return false;
        const co = state.data?.companies?.[st.cid];
        const retInfo = this._isCriterionReturnableForDrivePerms(co, st.subject, st.critId);
        if (!retInfo) {
            if (typeof this.notify === 'function') {
                this.notify('Este entregable ya tiene nota, fue devuelto o no está pendiente de corrección.', 'info');
            }
            return false;
        }
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const def = defs.find(d => d.key === retInfo.docKey);
        const docLabel = def ? (def.shortName || def.name) : retInfo.docKey;
        const item = {
            id: `${st.cid}::${retInfo.docKey}`,
            cid: st.cid,
            companyName: co.name || st.cid,
            classGroup: co.classGroup || 'A',
            subject: st.subject,
            critId: st.critId,
            docKey: retInfo.docKey,
            docLabel,
            driveUrl: retInfo.driveUrl,
            isPressRelease: Boolean(retInfo.isPressRelease),
            prPhase: retInfo.prPhase || null
        };
        const statusDesc = (st.driveAccessRes && typeof this.describeDriveAccessStatus === 'function')
            ? this.describeDriveAccessStatus(st.driveAccessRes).badgeText
            : 'Permisos bloqueados';
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            const dirtyWarn = (typeof this._isRubricGraderDirty === 'function' && this._isRubricGraderDirty())
                ? '\n⚠️ Se descartarán las puntuaciones o comentarios sin guardar abiertos en el visor.'
                : '';
            return this.confirmAction(
                '↩️ Devolver por permisos de Drive',
                `${item.companyName} · ${item.docLabel} (${statusDesc}).\nSe devolverá con el motivo oficial «Documento sin permisos de acceso/lectura para el equipo docente» (plazo mínimo: 3 días para subsanar) y se avisará al CEO y al departamento.${dirtyWarn}`,
                () => this.coordExpressReturnDrivePerms(true),
                'Sí, Devolver por Permisos',
                true
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('coord-express-drive-return-' + item.id, 3000)) return false;
        const res = await this._returnDeliverableForDrivePerms(item);
        if (!res || !res.ok) {
            if (typeof this.notify === 'function') {
                this.notify(`❌ ${res?.error || 'No se pudo devolver el entregable.'}`, 'error');
            }
            return false;
        }
        if (typeof this.clearEvalDraft === 'function') this.clearEvalDraft(st.cid, st.subject);
        if (this._rubricGraderState && this._rubricGraderState.cid === st.cid && this._rubricGraderState.critId === st.critId) {
            this._rubricGraderState.draftItems = {};
            this._rubricGraderState.directScore = '';
            this._rubricGraderState.feedback = '';
            this._rubricGraderState.initialSnapshot = JSON.stringify({ items: {}, directScore: '', feedback: '' });
        }
        if (typeof state.saveLocalOnly === 'function') state.saveLocalOnly();
        if (typeof this.renderRubricGraderOverlay === 'function' && this._rubricGraderState) {
            this.renderRubricGraderOverlay();
        }
        if (typeof this.render === 'function') this.render();
        if (typeof this.notify === 'function') {
            this.notify('↩️ Entregable devuelto por permisos de Drive (avisado al CEO y departamento).', 'warning');
        }
        return true;
    },

    closeRubricGrader(skipHistory = false, force = false) {
        if (!force && this._isRubricGraderDirty() && typeof this.confirmAction === 'function') {
            const ret = this.confirmAction(
                '⚠️ Cambios sin guardar',
                'Has modificado puntuaciones o comentarios en la rúbrica sin pulsar "Guardar". ¿Seguro que quieres salir y descartar esos cambios?',
                () => this.closeRubricGrader(skipHistory, true),
                'Sí, descartar y salir',
                true
            );
            if (skipHistory) {
                this._pendingConfirmCancelFn = () => {
                    if (this._rubricGraderState && typeof this._repushLayerBypassPopping === 'function') {
                        this._repushLayerBypassPopping('rubric_grader', (sH) => this.closeRubricGrader(sH));
                    } else if (this._rubricGraderState && typeof this.pushLayer === 'function') {
                        this.pushLayer('rubric_grader', (sH) => this.closeRubricGrader(sH));
                    }
                };
            }
            return ret;
        }
        const overlay = document.getElementById('rubric-grader-overlay');
        if (overlay) {
            overlay.classList.add('hidden');
            overlay.innerHTML = '';
            delete overlay.dataset.docSig;
        }
        this._rubricGraderState = null;
        if (this._rubricCompanionWin) {
            try { if (!this._rubricCompanionWin.closed) this._rubricCompanionWin.close(); } catch (_e) {}
            this._rubricCompanionWin = null;
        }
        state.pausePolling = false;
        if (typeof this.closeLayer === 'function') {
            this.closeLayer('rubric_grader', skipHistory);
        }
        if (typeof this._syncOverlayBackdropLock === 'function') {
            this._syncOverlayBackdropLock();
        }
        if (typeof this._popFocusOrigin === 'function') {
            this._popFocusOrigin();
        }
        if (!state.isCloudOnline && typeof state.fetchFromCloud === 'function') {
            state.fetchFromCloud(true).catch(() => {});
        }
        this.render();
    },

    toggleRubricItemDesc(itemId) {
        const st = this._rubricGraderState;
        if (!st) return;
        st.openDescId = (st.openDescId === itemId) ? null : itemId;
        this.renderRubricGraderOverlay();
    },

    toggleRubricGraderWidth() {
        const st = this._rubricGraderState;
        if (!st) return;
        st.wideDoc = !st.wideDoc;
        const splitEl = document.getElementById('rubric-grader-split');
        if (splitEl) {
            splitEl.classList.toggle('wide-doc', st.wideDoc);
        }
        const btnEl = document.getElementById('rubric-width-toggle-btn');
        if (btnEl) {
            btnEl.textContent = st.wideDoc ? '◧ Vista 58/42' : '◧ Ampliar Doc (68%)';
        }
    },

    focusNextRubricScoreInput(idx) {
        const st = this._rubricGraderState;
        if (!st) return;
        const rubric = this.getStructuredRubric(st.subject, st.critId);
        const nextItem = rubric?.items?.[idx + 1];
        if (nextItem) {
            const el = document.getElementById(`rubric-item-score-${nextItem.id}`);
            if (el) { el.focus(); el.select?.(); }
        }
    },

    handleRubricScoreKeydown(ev, idx) {
        if (!ev) return;
        if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
            ev.preventDefault();
            this.saveRubricGraderScore(true);
        } else if (ev.key === 'Enter') {
            ev.preventDefault();
            this.focusNextRubricScoreInput(idx);
        }
    },

    onRubricGraderFeedbackInput(rawVal) {
        if (this._rubricGraderState) {
            this._rubricGraderState.feedback = String(rawVal ?? '');
        }
    },

    openRubricCompanionWindow() {
        const st = this._rubricGraderState;
        if (!st) return;
        const co = state.data?.companies?.[st.cid];
        const { driveUrl } = this._getCriterionDriveUrl(co, st.subject, st.critId);
        if (!driveUrl) return this.notify('Esta entrega no tiene documento Drive adjunto.', 'warning');
        const info = typeof this.getGoogleEmbedUrl === 'function' ? this.getGoogleEmbedUrl(driveUrl) : { openUrl: driveUrl };
        if (!info.openUrl) return this.notify('Enlace Drive no válido.', 'error');
        const w = Math.max(480, Math.floor((window.screen?.availWidth || 1280) * 0.5));
        const h = Math.max(540, (window.screen?.availHeight || 800) - 60);
        this._rubricCompanionWin = window.open(info.openUrl, 'marsket_doc_preview', `width=${w},height=${h},left=0,top=0,resizable=yes,scrollbars=yes`);
        if (this._rubricCompanionWin) {
            st.companionMode = true;
            this.renderRubricGraderOverlay();
        } else {
            this.notify('El navegador bloqueó la ventana emergente. Usa "Abrir en pestaña ↗".', 'warning');
        }
    },

    focusRubricItem(itemId) {
        if (!this._rubricGraderState) return;
        this._rubricGraderState.openDescId = itemId;
        this.renderRubricGraderOverlay();
    },

    selectRubricLevel(itemId, levelKey) {
        const st = this._rubricGraderState;
        if (!st) return;
        const rubric = this.getStructuredRubric(st.subject, st.critId);
        const item = rubric?.items?.find(i => i.id === itemId);
        if (!item) return;

        const cur = st.draftItems[itemId];
        if (cur && cur.level === levelKey && cur.score !== '' && cur.score !== null && cur.score !== undefined) {
            st.draftItems[itemId] = { level: null, score: '' };
            this.renderRubricGraderOverlay();
            return;
        }

        let suggestedScore = 0;
        if (item.isBonus) {
            const maxB = Number(item.bonusMaxPts || 1);
            const bonusMap = { l1: 0, l2: Math.round(maxB * 50) / 100, l3: Math.round(maxB * 75) / 100, l4: maxB };
            suggestedScore = bonusMap[levelKey] ?? 0;
        } else if (Array.isArray(item.customLevels) && item.customLevels.length > 0) {
            const customHit = item.customLevels.find(l => l.key === levelKey);
            if (!customHit) return;
            suggestedScore = this._rubricDisplayPtsToScore10(item, customHit.pts);
        } else {
            const midMap = { l1: 3.5, l2: 6.0, l3: 8.0, l4: 9.5 };
            suggestedScore = midMap[levelKey] ?? 0;
        }
        st.draftItems[itemId] = { level: levelKey, score: suggestedScore };
        this.renderRubricGraderOverlay();
    },

    selectRubricQuickPoints(itemId, pts) {
        const st = this._rubricGraderState;
        if (!st) return;
        const rubric = this.getStructuredRubric(st.subject, st.critId);
        const item = rubric?.items?.find(i => i.id === itemId);
        if (!item) return;

        const targetPts = Number(pts);
        if (!Number.isFinite(targetPts)) return;
        const cur = st.draftItems[itemId];
        if (cur && cur.score !== '' && cur.score !== null && cur.score !== undefined) {
            const curPts = this._rubricScoreToDisplayPts(item, Number(cur.score));
            if (Math.abs(curPts - targetPts) < 0.001) {
                st.draftItems[itemId] = { level: null, score: '' };
                this.renderRubricGraderOverlay();
                return;
            }
        }

        const score10 = this._rubricDisplayPtsToScore10(item, targetPts);
        st.draftItems[itemId] = { level: null, score: score10 };
        this.renderRubricGraderOverlay();
    },

    clearRubricItemScore(itemId) {
        const st = this._rubricGraderState;
        if (!st) return;
        st.draftItems[itemId] = { level: null, score: '' };
        this.renderRubricGraderOverlay();
    },

    onRubricScoreInput(itemId, rawVal) {
        const st = this._rubricGraderState;
        if (!st) return;
        const rubric = this.getStructuredRubric(st.subject, st.critId);
        const item = rubric?.items?.find(i => i.id === itemId);
        if (!item) return;

        const trimmed = String(rawVal ?? '').trim().replace(',', '.');
        if (trimmed === '') {
            st.draftItems[itemId] = { level: null, score: '' };
        } else {
            const num = parseFloat(trimmed);
            if (!Number.isFinite(num)) return;
            if (item.isBonus) {
                const maxB = Number(item.bonusMaxPts || 1);
                const clamped = Math.min(maxB, Math.max(0, num));
                const lvl = clamped === 0 ? 'l1' : (clamped < maxB * 0.65 ? 'l2' : (clamped < maxB * 0.9 ? 'l3' : 'l4'));
                st.draftItems[itemId] = { level: lvl, score: clamped };
            } else if (this._isPointsRubricItem(item)) {
                const maxPts = this._getRubricItemMaxPoints(item);
                const clampedPts = Math.min(maxPts, Math.max(0, num));
                const score10 = this._rubricDisplayPtsToScore10(item, clampedPts);
                let matchedLvl = null;
                if (Array.isArray(item.customLevels)) {
                    const hit = item.customLevels.find(l => Math.abs(Number(l.pts) - clampedPts) < 0.001);
                    if (hit) matchedLvl = hit.key;
                }
                st.draftItems[itemId] = { level: matchedLvl, score: score10 };
            } else {
                const clamped = Math.min(10, Math.max(0, num));
                const lvl = clamped < 5 ? 'l1' : (clamped < 7 ? 'l2' : (clamped < 9 ? 'l3' : 'l4'));
                st.draftItems[itemId] = { level: lvl, score: clamped };
            }
        }

        // Actualizar solo contribución y nota final sin destruir foco del input numérico
        const contribEl = document.getElementById(`rubric-contrib-${itemId}`);
        if (contribEl) {
            const sc = st.draftItems[itemId]?.score;
            const maxPts = this._getRubricItemMaxPoints(item);
            if (sc === '' || sc === null || sc === undefined) {
                contribEl.textContent = this._isPointsRubricItem(item)
                    ? 'Sin evaluar'
                    : `máx. ${item.isBonus ? '+' : ''}${maxPts.toFixed(2).replace('.', ',')} pt`;
            } else if (item.isBonus) {
                contribEl.textContent = `+${Number(sc).toFixed(2).replace('.', ',')} pt`;
            } else if (this._isPointsRubricItem(item)) {
                const dispPts = this._rubricScoreToDisplayPts(item, Number(sc));
                contribEl.textContent = `${dispPts.toFixed(2).replace('.', ',')} / ${maxPts.toFixed(2).replace('.', ',')} pt`;
            } else {
                contribEl.textContent = `+${(Number(sc) * (Number(item.weightPct || 0) / 100)).toFixed(2).replace('.', ',')} / ${maxPts.toFixed(2).replace('.', ',')} pt`;
            }
        }
        const calc = this.computeStructuredRubricGrade(rubric, st.draftItems);
        const penPts = Number(st.pendingPenaltyPts || 0);
        const effScore = calc.hasAnyScore ? Math.max(0, Math.round((calc.totalScore + penPts + Number.EPSILON) * 100) / 100) : null;
        const totalEl = document.getElementById('rubric-grader-live-total');
        if (totalEl) {
            totalEl.textContent = effScore !== null ? `${effScore.toFixed(2).replace('.', ',')} / 10` : '-- / 10';
        }
        const subEl = document.getElementById('rubric-grader-live-sub');
        if (subEl) {
            const penNote = penPts < 0 ? ` · Sanción ${penPts.toFixed(2).replace('.', ',')} pt` : '';
            subEl.textContent = (calc.bonusScore > 0
                ? `Base ${calc.baseScore.toFixed(2).replace('.', ',')} + Extra ${calc.bonusScore.toFixed(2).replace('.', ',')} (tope 10)`
                : `Base ${calc.baseScore.toFixed(2).replace('.', ',')}`) + penNote;
        }
        const scaleEl = document.getElementById('rubric-grader-live-scale');
        if (scaleEl) {
            scaleEl.innerHTML = this._renderRubricGlobalScaleHtml(rubric, effScore ?? 0, effScore !== null);
        }
    },

    onRubricDirectScoreInput(rawVal) {
        if (!this._rubricGraderState) return;
        const normalized = String(rawVal ?? '').replace(',', '.').trim();
        this._rubricGraderState.directScore = normalized;
        const num = parseFloat(normalized);
        const penPts = Number(this._rubricGraderState.pendingPenaltyPts || 0);
        const totalEl = document.getElementById('rubric-grader-live-total');
        if (totalEl) {
            if (Number.isFinite(num)) {
                const eff = Math.max(0, Math.round((Math.min(10, Math.max(0, num)) + penPts + Number.EPSILON) * 100) / 100);
                totalEl.textContent = `${eff.toFixed(2).replace('.', ',')} / 10`;
            } else {
                totalEl.textContent = '-- / 10';
            }
        }
    },

    recalculateRubricSnapshotWithCurrentVersion() {
        const st = this._rubricGraderState;
        if (!st) return;
        const co = state.data?.companies?.[st.cid];
        const rubric = this.getStructuredRubric(st.subject, st.critId);
        if (!co || !rubric) return;
        this.saveRubricGraderScore(false);
    },

    navigateRubricGrader(delta, onlyPending = false, force = false) {
        const st = this._rubricGraderState;
        if (!st) return;
        if (!force && this._isRubricGraderDirty() && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                '⚠️ Cambios sin guardar',
                'Tienes puntuaciones o comentarios sin guardar para esta startup. ¿Quieres cambiar de startup y descartar esos cambios?',
                () => this.navigateRubricGrader(delta, onlyPending, true),
                'Descartar y cambiar',
                true
            );
        }
        const classFilter = this.evalClassFilter || this.currentClassFilter || 'ALL';
        const isCoord = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD'));
        const companies = state.data?.companies || {};
        let cids = Object.keys(companies)
            .filter(cid => {
                const c = companies[cid];
                if (!c) return false;
                if (!isCoord && (c.isTestCompany || c.classGroup === 'TEST')) return false;
                if (classFilter === 'ALL') return !(c.isTestCompany || c.classGroup === 'TEST');
                return (c.classGroup || 'A') === classFilter;
            })
            .sort((a, b) => {
                const ca = companies[a], cb = companies[b];
                const cmp = String(ca?.classGroup || 'A').localeCompare(String(cb?.classGroup || 'A'));
                return cmp !== 0 ? cmp : String(ca?.name || a).localeCompare(String(cb?.name || b));
            });
        if (cids.length === 0) return;

        if (onlyPending) {
            const isUngradedOrResub = (c) => {
                const val = c?.grades?.[st.subject]?.scores?.[st.critId];
                const hasScore = !(val === undefined || val === null || val === '');
                if (!hasScore) return true;
                if (typeof this._getCriterionDriveUrl === 'function') {
                    const { docKey, isPressRelease, prPhase } = this._getCriterionDriveUrl(c, st.subject, st.critId);
                    if (isPressRelease && prPhase) {
                        const pr = c?.pressReleases?.[prPhase];
                        if (pr && (pr.resubmittedAfterTeacherReturn || pr.wasTeacherReturned) && pr.status === 'PENDING_REVIEW') return true;
                    } else if (docKey) {
                        const d = c?.deliverables?.[docKey];
                        if (d && typeof d === 'object' && !d.returnByTeacher && (d.resubmittedAfterTeacherReturn || d.wasTeacherReturned) && d.status === 'DELIVERED_TO_TEACHER') return true;
                    }
                }
                return false;
            };
            const curAllIdx = cids.indexOf(st.cid);
            // Pasada 1: priorizar startups que realmente tienen entrega pendiente o reenviada (excepto ING, que no usa Drive)
            if (st.subject !== 'ING' && typeof this.getCompanyCriterionEvalState === 'function') {
                const deliveredPending = cids.filter(cid => {
                    const ev = this.getCompanyCriterionEvalState(companies[cid], st.subject, st.critId);
                    return ev && (ev.bucket === 'PENDING' || ev.bucket === 'RESUBMITTED');
                });
                const otherDelivered = deliveredPending.filter(cid => cid !== st.cid);
                if (otherDelivered.length > 0) {
                    const curDP = deliveredPending.indexOf(st.cid);
                    const nextCid = deliveredPending[curDP < 0 ? 0 : (curDP + delta + deliveredPending.length) % deliveredPending.length];
                    this.openRubricGrader(nextCid, st.subject, st.critId);
                    return;
                }
            }
            // Pasada 2: fallback a startups sin nota o reenviadas (compatibilidad con flujos sin filtro de entrega)
            const pendingCids = cids.filter(cid => isUngradedOrResub(companies[cid]));
            if (pendingCids.length > 0) {
                const curIdx = pendingCids.indexOf(st.cid);
                const nextCid = pendingCids[curIdx < 0 ? 0 : (curIdx + delta + pendingCids.length) % pendingCids.length];
                if (curAllIdx !== -1 && nextCid !== st.cid && st.subject !== 'ING' && typeof this.getCompanyCriterionEvalState === 'function') {
                    const nextEv = this.getCompanyCriterionEvalState(companies[nextCid], st.subject, st.critId);
                    if (nextEv && nextEv.bucket !== 'PENDING' && nextEv.bucket !== 'RESUBMITTED') {
                        this.notify('ℹ️ No quedan más entregas pendientes: mostrando startup sin entrega.', 'info');
                    }
                }
                this.openRubricGrader(nextCid, st.subject, st.critId);
                return;
            }
            return this.notify('¡No quedan empresas pendientes en esta clase para este criterio!', 'success');
        }

        const idx = cids.indexOf(st.cid);
        const nextCid = cids[idx < 0 ? 0 : (idx + delta + cids.length) % cids.length];
        this.openRubricGrader(nextCid, st.subject, st.critId);
    },

    async saveRubricGraderScore(goNext = false, skipEmptyConfirm = false) {
        if (!state.user || !state.user.admin || String(state.user.role || '').toUpperCase() === 'BIO') return;
        const st = this._rubricGraderState;
        if (!st) return;
        const co = state.data?.companies?.[st.cid];
        const cfg = typeof RUBRIC_CONFIG !== 'undefined' ? RUBRIC_CONFIG[st.subject] : null;
        if (!co || !cfg) return;

        const rubric = this.getStructuredRubric(st.subject, st.critId);
        let critScore = null;
        let breakdownSnap = null;
        let isClearedUngraded = false;

        if (rubric) {
            const calc = this.computeStructuredRubricGrade(rubric, st.draftItems);
            if (!calc.hasAnyScore) {
                if (!skipEmptyConfirm && typeof this.confirmAction === 'function') {
                    this.confirmAction(
                        '⚪ Guardar como «Sin evaluar»',
                        'No hay ninguna puntuación marcada (o has borrado la nota). ¿Deseas dejar este criterio sin evaluar?',
                        () => this.saveRubricGraderScore(goNext, true),
                        'Sí, dejar sin evaluar'
                    );
                    return;
                }
                isClearedUngraded = true;
            } else {
                if (calc.ungradedBaseCount > 0 && !skipEmptyConfirm && typeof this.confirmAction === 'function') {
                    this.confirmAction(
                        '⚠️ Subcriterios sin evaluar',
                        `Quedan ${calc.ungradedBaseCount} de ${calc.totalBaseCount} subcriterios sin puntuar (aportan 0 pt sobre el 100 % → nota actual: ${calc.totalScore.toFixed(2).replace('.', ',')} / 10). ¿Quieres guardarlo así?`,
                        () => this.saveRubricGraderScore(goNext, true),
                        'Sí, guardar así'
                    );
                    return;
                }
                critScore = calc.totalScore;
                const cleanItems = {};
                rubric.items.forEach(it => {
                    const d = st.draftItems[it.id];
                    if (d && d.score !== '' && d.score !== null && d.score !== undefined) {
                        cleanItems[it.id] = { level: d.level || null, score: Number(d.score) };
                    }
                });
                breakdownSnap = {
                    rubricVersion: Number(rubric.version || 1),
                    updatedAt: Date.now(),
                    updatedBy: state.user?.role || 'DOCENTE',
                    totalScore: critScore,
                    items: cleanItems
                };
            }
        } else {
            const rawDirect = String(st.directScore ?? '').trim().replace(',', '.');
            if (rawDirect === '') {
                if (!skipEmptyConfirm && typeof this.confirmAction === 'function') {
                    this.confirmAction(
                        '⚪ Guardar como «Sin evaluar»',
                        'Has dejado la nota en blanco. ¿Deseas guardar este criterio como «Sin evaluar»?',
                        () => this.saveRubricGraderScore(goNext, true),
                        'Sí, dejar sin evaluar'
                    );
                    return;
                }
                isClearedUngraded = true;
            } else {
                const num = parseFloat(rawDirect);
                if (!Number.isFinite(num) || num < 0 || num > 10) {
                    return this.notify('Introduce una nota válida entre 0 y 10.', 'warning');
                }
                critScore = Math.round((num + Number.EPSILON) * 100) / 100;
            }
        }

        if (this.acquireActionLock && !this.acquireActionLock(`save-rubric-${st.subject}-${st.cid}-${st.critId}`, 1200)) return;

        co.grades = co.grades || {};
        const prevSubjGrade = co.grades[st.subject] || {};
        const nextScores = { ...(prevSubjGrade.scores || {}) };
        const nextBreakdowns = { ...(prevSubjGrade.rubricBreakdowns || {}) };
        if (isClearedUngraded) {
            delete nextScores[st.critId];
            delete nextBreakdowns[st.critId];
        } else {
            nextScores[st.critId] = critScore;
            if (breakdownSnap) {
                nextBreakdowns[st.critId] = breakdownSnap;
            }
        }

        // Recalcular nota final de la asignatura usando el mismo criterio ponderado que calcRealtimeGrade
        let weightedSum = 0;
        let evalWeight = 0;
        cfg.criteria.forEach(c => {
            const v = nextScores[c.id];
            if (v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v))) {
                weightedSum += Number(v) * Number(c.weight || 0);
                evalWeight += Number(c.weight || 0);
            }
        });
        const finalGradeVal = evalWeight > 0 ? Math.round((weightedSum + Number.EPSILON) * 100) / 100 : null;

        // Limpiar flags de subsanación solo si el criterio queda realmente evaluado
        let maxDocTs = 0;
        const clearDocKeys = [];
        const { docKey, isPressRelease, prPhase } = this._getCriterionDriveUrl(co, st.subject, st.critId);
        if (docKey && !isClearedUngraded) {
            if (isPressRelease && prPhase && co.pressReleases?.[prPhase]) {
                co.pressReleases[prPhase].resubmittedAfterTeacherReturn = false;
                co.pressReleases[prPhase].wasTeacherReturned = false;
                maxDocTs = Math.max(maxDocTs, Number(co.pressReleases[prPhase].updatedAt) || 0, Number(co.pressReleases[prPhase].publishedAt) || 0);
            }
            if (co.deliverables?.[docKey] && typeof co.deliverables[docKey] === 'object') {
                co.deliverables[docKey].resubmittedAfterTeacherReturn = false;
                co.deliverables[docKey].wasTeacherReturned = false;
                clearDocKeys.push(docKey);
                maxDocTs = Math.max(maxDocTs, Date.parse(co.deliverables[docKey].updatedAt) || Number(co.deliverables[docKey].updatedAt) || 0);
            }
        }

        const prevGradeTs = Number(prevSubjGrade.updatedAt) || 0;
        const monoTs = Math.max(Date.now(), maxDocTs + 1, prevGradeTs + 1);
        const cleanFeedback = this.cleanInput ? this.cleanInput(st.feedback ?? prevSubjGrade.feedback ?? '') : String(st.feedback ?? prevSubjGrade.feedback ?? '').trim();
        co.grades[st.subject] = {
            scores: nextScores,
            feedback: cleanFeedback,
            final: finalGradeVal,
            updatedAt: monoTs,
            gradedBy: state.user?.role || 'DOCENTE',
            rubricBreakdowns: nextBreakdowns
        };
        co.updatedAt = monoTs;

        // Sincronizar el input de la vista clásica si existe en el DOM
        const classicInput = document.getElementById(`grade-${st.critId}`);
        if (classicInput) classicInput.value = isClearedUngraded ? '' : critScore;
        const classicFb = document.getElementById('eval-feedback');
        if (classicFb) classicFb.value = cleanFeedback;

        const critObj = cfg.criteria.find(c => c.id === st.critId);
        const msg = isClearedUngraded
            ? ''
            : `Calificación en ${st.subject} (${critObj?.name || st.critId}): ${critScore.toFixed(2)} / 10`;

        state.saveLocalOnly();
        if (this._savingRubricGrader) return;
        this._savingRubricGrader = true;
        try {
        let cloudOk = false;
        let actErr = '';
        if (typeof state.executeAction === 'function') {
            const actRes = await state.executeAction('SAVE_GRADE', {
                coId: st.cid,
                subject: st.subject,
                grade: co.grades[st.subject],
                clearDocKeys,
                clearPressReleasePhases: (!isClearedUngraded && isPressRelease && prPhase) ? [prPhase] : [],
                notifyMsg: msg
            });
            cloudOk = Boolean(actRes && (actRes.success || actRes.ok));
            if (!cloudOk && actRes?.error) actErr = String(actRes.error);
        }
        if (!cloudOk && typeof state.pushToCloud === 'function') {
            cloudOk = Boolean(await state.pushToCloud(false));
        }

        if (!cloudOk) {
            const detail = actErr ? ` (${actErr})` : '';
            this.notify(`⚠️ Nota guardada localmente, pero NO confirmada en el servidor${detail}. Comprueba tu conexión e inténtalo de nuevo.`, 'error');
            this.renderRubricGraderOverlay();
            return;
        }

        state.isCloudOnline = true;
        this.clearEvalDraft(st.cid, st.subject);
        const fbElAfterSave = typeof document !== 'undefined' ? document.getElementById('rubric-grader-feedback') : null;
        if (fbElAfterSave) st.feedback = String(fbElAfterSave.value ?? '');
        const srvScore = state.data?.companies?.[st.cid]?.grades?.[st.subject]?.scores?.[st.critId];
        const effectiveCritScore = (!isClearedUngraded && srvScore !== undefined && srvScore !== null) ? Number(srvScore) : critScore;
        if (!rubric) {
            st.directScore = isClearedUngraded ? '' : String(effectiveCritScore);
        }
        st.initialSnapshot = JSON.stringify({
            items: st.draftItems || {},
            directScore: String(st.directScore ?? ''),
            feedback: String(st.feedback ?? '')
        });
        if (classicInput) classicInput.value = isClearedUngraded ? '' : effectiveCritScore;
        if (typeof this.updateHUD === 'function') this.updateHUD();
        if (isClearedUngraded) {
            this.notify(`⚪ Criterio guardado como «Sin evaluar» para ${co.name}.`, 'info');
        } else {
            this.notify(`✅ Nota guardada en servidor (${effectiveCritScore.toFixed(2)} / 10) para ${co.name}.`, 'success');
        }
        if (goNext) {
            this.navigateRubricGrader(1, true, true);
        } else {
            this.renderRubricGraderOverlay();
        }
        } finally {
            this._savingRubricGrader = false;
        }
    },

    _syncRubricGraderDirectScoreFromState(cid, subject = null, critId = null) {
        const st = this._rubricGraderState;
        if (!st || String(st.cid) !== String(cid)) return;
        if (subject && String(st.subject) !== String(subject)) return;
        if (critId && String(st.critId) !== String(critId)) return;
        if (typeof this.getStructuredRubric === 'function' && this.getStructuredRubric(st.subject, st.critId)) return;
        const latestSrv = state.data?.companies?.[st.cid]?.grades?.[st.subject]?.scores?.[st.critId];
        const nextVal = (latestSrv !== undefined && latestSrv !== null && latestSrv !== '' && Number.isFinite(Number(latestSrv)))
            ? String(Number(latestSrv))
            : null;
        if (nextVal === null) return;
        st.directScore = nextVal;
        try {
            const snap = st.initialSnapshot ? JSON.parse(st.initialSnapshot) : null;
            if (snap && typeof snap === 'object') {
                snap.directScore = nextVal;
                st.initialSnapshot = JSON.stringify(snap);
            }
        } catch (e) {}
    },

    renderRubricGraderOverlay() {
        const overlay = document.getElementById('rubric-grader-overlay');
        const st = this._rubricGraderState;
        if (!overlay || !st) return;

        const co = state.data?.companies?.[st.cid];
        const cfg = typeof RUBRIC_CONFIG !== 'undefined' ? RUBRIC_CONFIG[st.subject] : null;
        const critObj = cfg?.criteria?.find(c => c.id === st.critId);
        if (!co || !cfg || !critObj) return;

        // Progreso de evaluación en la clase activa (para barra superior)
        const classFilter = this.evalClassFilter || this.currentClassFilter || 'ALL';
        const isCoord = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD'));
        const classCompanies = Object.values(state.data?.companies || {}).filter(c => {
            if (!c) return false;
            if (!isCoord && (c.isTestCompany || c.classGroup === 'TEST')) return false;
            if (classFilter === 'ALL') return !(c.isTestCompany || c.classGroup === 'TEST');
            return (c.classGroup || 'A') === classFilter;
        });
        const evalDoneCount = classCompanies.filter(c => {
            const v = c.grades?.[st.subject]?.scores?.[st.critId];
            return v !== undefined && v !== null && v !== '';
        }).length;

        const rubric = this.getStructuredRubric(st.subject, st.critId);
        const { docKey, driveUrl, isPressRelease, prPhase } = this._getCriterionDriveUrl(co, st.subject, st.critId);
        const embedInfo = driveUrl && typeof this.getGoogleEmbedUrl === 'function'
            ? this.getGoogleEmbedUrl(driveUrl)
            : { embedUrl: '', isFolder: false, openUrl: '' };
        const pdfUrl = driveUrl && typeof this.getGooglePdfExportUrl === 'function' ? this.getGooglePdfExportUrl(driveUrl) : '';
        const hasDriveDoc = Boolean(driveUrl && embedInfo.openUrl);
        const showLeftPane = hasDriveDoc;

        const snap = co.grades?.[st.subject]?.rubricBreakdowns?.[st.critId];
        const versionDrift = Boolean(rubric && snap && Number(snap.rubricVersion || 1) !== Number(rubric.version || 1));

        const critSanctions = (co.sanctions || []).filter(s => s && !s.revoked && s.subject === st.subject && s.critId === st.critId);
        const pendingPenaltyPts = critSanctions
            .filter(s => (rubric ? true : !s.gradePenaltyApplied) && Number(s.gradePenalty) < 0)
            .reduce((acc, s) => acc + Number(s.gradePenalty), 0);
        st.pendingPenaltyPts = pendingPenaltyPts;

        const calc = rubric ? this.computeStructuredRubricGrade(rubric, st.draftItems) : null;
        const directNum = parseFloat(String(st.directScore ?? '').replace(',', '.'));
        const rawTotalNum = rubric
            ? (calc.hasAnyScore ? calc.totalScore : null)
            : (Number.isFinite(directNum) ? Math.min(10, Math.max(0, directNum)) : null);
        const effectiveTotalNum = rawTotalNum !== null
            ? Math.max(0, Math.round((rawTotalNum + pendingPenaltyPts + Number.EPSILON) * 100) / 100)
            : null;
        const totalStr = effectiveTotalNum !== null
            ? `${effectiveTotalNum.toFixed(2).replace('.', ',')} / 10`
            : '-- / 10';
        const penaltyNote = pendingPenaltyPts < 0 ? ` · Sanción ${pendingPenaltyPts.toFixed(2).replace('.', ',')} pt` : '';
        const subStr = (rubric
            ? (calc.bonusScore > 0 ? `Base ${calc.baseScore.toFixed(2).replace('.', ',')} + Extra ${calc.bonusScore.toFixed(2).replace('.', ',')} (tope 10)` : `Base ${calc.baseScore.toFixed(2).replace('.', ',')}`)
            : 'Nota directa de criterio') + penaltyNote;

        const isCoordGrader = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD'));
        const critSanctionsHtml = critSanctions.length > 0 ? `
            <div class="p-2.5 bg-red-950/45 border border-mars-magenta/60 rounded space-y-1.5">
                <div class="text-[11px] font-mono font-black text-red-300 uppercase">⚖️ Sanciones activas en este entregable (${critSanctions.length})</div>
                ${critSanctions.map(s => {
                    const penVal = Number(s.gradePenalty || 0);
                    const penBadge = penVal < 0
                        ? `<span class="px-1.5 py-0.5 rounded bg-red-950/70 text-red-300 border border-mars-magenta/50">${penVal.toFixed(2).replace('.', ',')} pt ${s.gradePenaltyApplied ? '(aplicada)' : '(al guardar)'}</span>`
                        : '';
                    const reqSt = s.withdrawalRequest?.status === 'PENDIENTE'
                        ? `<span class="px-1.5 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-500/50">📩 Retirada solicitada</span>`
                        : '';
                    const actionBtn = isCoordGrader
                        ? `<button type="button" onclick="ui.confirmRevokeSanction('${this.escapeJsArg(st.cid)}', '${this.escapeJsArg(s.id)}')" class="min-h-[44px] lg:min-h-[36px] px-2 py-0.5 bg-emerald-950/80 border border-emerald-400/70 text-emerald-200 hover:bg-emerald-400 hover:text-black rounded text-[10px] font-bold uppercase">↩️ Retirar</button>`
                        : (s.withdrawalRequest?.status === 'PENDIENTE'
                            ? ''
                            : `<button type="button" onclick="ui.modalRequestSanctionWithdrawal('${this.escapeJsArg(st.cid)}', '${this.escapeJsArg(s.id)}')" class="min-h-[44px] lg:min-h-[36px] inline-flex items-center justify-center gap-1 px-2 py-0.5 bg-amber-950/80 border border-amber-400/70 text-amber-200 hover:bg-amber-400 hover:text-black rounded text-[10px] font-bold uppercase">${typeof marsIcon === 'function' ? marsIcon('inbox', 'w-4 h-4 shrink-0') : ''} Solicitar retirada</button>`);
                    return `
                    <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono bg-black/40 p-1.5 rounded border border-mars-magenta/60">
                        <div class="flex flex-wrap items-center gap-1.5 text-slate-200">
                            <span class="font-bold text-red-300">${Number(s.amount || 0)} €v</span>
                            ${penBadge}
                            <span class="text-slate-300 truncate max-w-[220px]">${this.escapeHTML(s.reason || s.article || '')}</span>
                            ${reqSt}
                        </div>
                        ${actionBtn}
                    </div>`;
                }).join('')}
            </div>` : '';

        const levelMeta = [
            { key: 'l1', label: '0–5', cls: 'border-mars-magenta/60 text-red-300 bg-red-950/40', activeCls: 'border-mars-magenta/60 bg-mars-magenta text-black' },
            { key: 'l2', label: '5–7', cls: 'border-amber-500/60 text-amber-300 bg-amber-950/40', activeCls: 'border-amber-400 bg-amber-400 text-black' },
            { key: 'l3', label: '7–9', cls: 'border-cyan-500/60 text-cyan-300 bg-cyan-950/40', activeCls: 'border-cyan-400 bg-mars-cyan text-black' },
            { key: 'l4', label: '9–10', cls: 'border-emerald-500/60 text-emerald-300 bg-emerald-950/40', activeCls: 'border-emerald-400 bg-mars-green text-black' }
        ];

        let rubricBodyHtml = '';
        if (rubric) {
            let lastSection = '';
            const customLevelStyle = {
                l1: { cls: 'border-mars-magenta/60 text-red-300 bg-red-950/40', activeCls: 'border-mars-magenta/60 bg-mars-magenta text-black' },
                l2: { cls: 'border-amber-500/60 text-amber-300 bg-amber-950/40', activeCls: 'border-amber-400 bg-amber-400 text-black' },
                l3: { cls: 'border-cyan-500/60 text-cyan-300 bg-cyan-950/40', activeCls: 'border-cyan-400 bg-mars-cyan text-black' },
                l4: { cls: 'border-emerald-500/60 text-emerald-300 bg-emerald-950/40', activeCls: 'border-emerald-400 bg-mars-green text-black' }
            };
            rubricBodyHtml = rubric.items.map((item, idx) => {
                let sectionHtml = '';
                if (item.section && item.section !== lastSection) {
                    lastSection = item.section;
                    sectionHtml = `
                        <div class="pt-1 first:pt-0">
                            <div class="text-[11px] font-mono font-black uppercase tracking-wider px-2.5 py-1.5 rounded bg-slate-800/90 text-mars-cyan border border-slate-700">${this.escapeHTML(item.section)}</div>
                        </div>`;
                }

                const cur = st.draftItems[item.id] || { level: null, score: '' };
                const isDescOpen = st.openDescId === item.id;
                const isPointsMode = this._isPointsRubricItem(item);
                const maxPts = this._getRubricItemMaxPoints(item);
                const hasItemScore = cur.score !== '' && cur.score !== null && cur.score !== undefined && Number.isFinite(Number(cur.score));
                const displayVal = hasItemScore
                    ? (isPointsMode ? this._rubricScoreToDisplayPts(item, Number(cur.score)) : cur.score)
                    : '';
                const contribText = !hasItemScore
                    ? (isPointsMode ? 'Sin evaluar' : `máx. ${item.isBonus ? '+' : ''}${maxPts.toFixed(2).replace('.', ',')} pt`)
                    : (item.isBonus
                        ? `+${Number(cur.score).toFixed(2).replace('.', ',')} pt`
                        : (isPointsMode
                            ? `${Number(displayVal).toFixed(2).replace('.', ',')} / ${maxPts.toFixed(2).replace('.', ',')} pt`
                            : `+${(Number(cur.score) * (Number(item.weightPct || 0) / 100)).toFixed(2).replace('.', ',')} / ${maxPts.toFixed(2).replace('.', ',')} pt`));

                const hasCustomLevels = isPointsMode && Array.isArray(item.customLevels) && item.customLevels.length > 0;
                const hasQuickPoints = isPointsMode && !hasCustomLevels && Array.isArray(item.quickPoints) && item.quickPoints.length > 0;

                const pillsHtml = item.isBonus
                    ? [
                        { lvl: 'l1', label: '0', val: 0 },
                        { lvl: 'l2', label: `+${(Number(item.bonusMaxPts || 1) * 0.5).toFixed(2).replace(/\.?0+$/, '')}`, val: Number(item.bonusMaxPts || 1) * 0.5 },
                        { lvl: 'l4', label: `+${Number(item.bonusMaxPts || 1)}`, val: Number(item.bonusMaxPts || 1) }
                    ].map(b => {
                        const active = cur.level === b.lvl;
                        return `<button type="button" onclick="ui.selectRubricLevel('${this.escapeJsArg(item.id)}', '${b.lvl}')" class="min-h-[44px] lg:min-h-[36px] px-3 py-1 border rounded text-xs font-mono font-black transition-colors ${active ? 'border-mars-yellow bg-mars-yellow text-black' : 'border-amber-500/50 bg-amber-950/30 text-amber-200 hover:border-mars-yellow'}">${b.label}</button>`;
                    }).join('')
                    : (hasCustomLevels
                        ? item.customLevels.map(lv => {
                            const active = cur.level === lv.key;
                            const stCls = customLevelStyle[lv.key] || customLevelStyle.l2;
                            return `<button type="button" onclick="ui.selectRubricLevel('${this.escapeJsArg(item.id)}', '${this.escapeJsArg(lv.key)}')" class="min-h-[44px] lg:min-h-[36px] px-2.5 py-1 border rounded text-xs font-mono font-black transition-colors ${active ? stCls.activeCls : `${stCls.cls} hover:border-white`}">${this.escapeHTML(lv.label)} · ${String(lv.pts).replace('.', ',')}</button>`;
                        }).join('')
                        : (hasQuickPoints
                            ? item.quickPoints.map(p => {
                                const active = hasItemScore && Math.abs(Number(displayVal) - Number(p)) < 0.001;
                                return `<button type="button" onclick="ui.selectRubricQuickPoints('${this.escapeJsArg(item.id)}', ${Number(p)})" class="min-h-[44px] lg:min-h-[36px] px-2.5 py-1 border rounded text-xs font-mono font-black transition-colors ${active ? 'border-mars-cyan bg-mars-cyan text-black' : 'border-slate-600 bg-black text-slate-200 hover:border-mars-cyan hover:text-mars-cyan'}">${String(p).replace('.', ',')}</button>`;
                            }).join('')
                            : levelMeta.map(m => {
                                const active = cur.level === m.key;
                                return `<button type="button" onclick="ui.selectRubricLevel('${this.escapeJsArg(item.id)}', '${m.key}')" class="min-h-[44px] lg:min-h-[36px] px-2.5 py-1 border rounded text-xs font-mono font-black transition-colors ${active ? m.activeCls : `${m.cls} hover:border-white`}">${m.label}</button>`;
                            }).join('')));

                const lv = item.levels || {};
                const activeDrawerHtml = isDescOpen ? (hasCustomLevels ? `
                    <div class="mt-2.5 pt-2.5 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[11px] font-sans">
                        ${item.customLevels.map(cl => {
                            const sel = cur.level === cl.key;
                            return `
                            <button type="button" onclick="ui.selectRubricLevel('${this.escapeJsArg(item.id)}', '${this.escapeJsArg(cl.key)}')" class="flex flex-col min-h-[44px] text-left p-2 rounded border transition-colors ${sel ? 'border-mars-cyan bg-cyan-950/40 text-white' : 'border-slate-800 bg-black/50 text-slate-300 hover:border-slate-600'}">
                                <span class="font-mono font-black uppercase text-[10px] block mb-0.5 ${sel ? 'text-mars-cyan' : 'text-slate-400'}">${this.escapeHTML(cl.label)} (${String(cl.pts).replace('.', ',')} pt)</span>
                                <span class="leading-snug block">${this.escapeHTML(cl.desc || 'Sin descripción')}</span>
                            </button>`;
                        }).join('')}
                    </div>` : `
                    <div class="mt-2.5 pt-2.5 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] font-sans">
                        ${levelMeta.map(m => {
                            const sel = cur.level === m.key;
                            const txt = lv[m.key] || 'Sin descripción';
                            return `
                            <button type="button" onclick="ui.selectRubricLevel('${this.escapeJsArg(item.id)}', '${m.key}')" class="flex flex-col min-h-[44px] text-left p-2 rounded border transition-colors ${sel ? 'border-mars-cyan bg-cyan-950/40 text-white' : 'border-slate-800 bg-black/50 text-slate-300 hover:border-slate-600'}">
                                <span class="font-mono font-black uppercase text-[10px] block mb-0.5 ${sel ? 'text-mars-cyan' : 'text-slate-400'}">${m.label}</span>
                                <span class="leading-snug block">${this.escapeHTML(txt)}</span>
                            </button>`;
                        }).join('')}
                    </div>`) : '';

                const showLevelsBtn = !isPointsMode || hasCustomLevels;
                const weightPillText = item.isBonus
                    ? `⭐ BONUS +${Number(item.bonusMaxPts || 1)} pt`
                    : (isPointsMode
                        ? `${Number(item.weightPct || 0)}% · máx. ${maxPts.toFixed(2).replace('.', ',')} pt`
                        : `${Number(item.weightPct || 0)}%`);

                return `
                ${sectionHtml}
                <div class="p-3 rounded border transition-colors ${isDescOpen ? 'border-mars-cyan bg-slate-900/95' : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'}">
                    <div class="flex items-start justify-between gap-2 mb-2">
                        <div class="min-w-0 flex-1">
                            <div class="text-xs font-bold text-white uppercase leading-snug break-words">${this.escapeHTML(item.title)}</div>
                            <div class="flex items-center gap-2 mt-1 flex-wrap">
                                <span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded ${item.isBonus ? 'bg-amber-950/80 text-amber-300 border border-amber-500/50' : 'bg-slate-800 text-mars-cyan border border-slate-700'}">${weightPillText}</span>
                                <span id="rubric-contrib-${this.escapeAttr(item.id)}" class="text-[11px] font-mono font-bold text-emerald-300">${this.escapeHTML(contribText)}</span>
                            </div>
                            ${isPointsMode && !hasCustomLevels && item.description ? `<p class="mt-2 p-2 rounded bg-black/50 border border-slate-800 text-[11px] font-sans text-slate-200 leading-snug">${this.escapeHTML(item.description)}</p>` : ''}
                        </div>
                        ${showLevelsBtn ? `<button type="button" onclick="ui.toggleRubricItemDesc('${this.escapeJsArg(item.id)}')" class="min-h-[44px] lg:min-h-[36px] px-2 py-1 rounded border text-[10px] font-mono font-bold uppercase shrink-0 transition-colors ${isDescOpen ? 'border-mars-cyan bg-cyan-950/60 text-mars-cyan' : 'border-slate-700 bg-black text-slate-300 hover:border-mars-cyan hover:text-mars-cyan'}" title="Ver descripciones de los niveles">
                            ${isDescOpen ? '▲ Ocultar' : 'ℹ️ Niveles'}
                        </button>` : ''}
                    </div>
                    <div class="flex items-center gap-1.5 flex-wrap">
                        ${pillsHtml}
                        ${hasItemScore ? `<button type="button" onclick="ui.clearRubricItemScore('${this.escapeJsArg(item.id)}')" class="min-h-[44px] lg:min-h-[36px] px-2 py-1 border border-slate-700 bg-black text-slate-300 hover:border-mars-magenta/60 hover:text-red-300 rounded text-xs font-mono font-bold" title="Dejar este subcriterio sin evaluar">✕</button>` : ''}
                        <input aria-label="Puntuación del subcriterio" type="text" inputmode="decimal" id="rubric-item-score-${this.escapeAttr(item.id)}" value="${displayVal !== '' && displayVal !== undefined ? displayVal : ''}" oninput="ui.onRubricScoreInput('${this.escapeJsArg(item.id)}', this.value)" onkeydown="ui.handleRubricScoreKeydown(event, ${idx})" class="min-h-[44px] lg:min-h-[36px] w-20 ml-auto bg-black border border-slate-600 text-center text-mars-cyan font-mono font-bold text-base sm:text-xs px-1.5 outline-none focus:border-mars-cyan rounded" placeholder="${isPointsMode ? `0–${String(maxPts).replace('.', ',')}` : (item.isBonus ? `0-${Number(item.bonusMaxPts || 1)}` : '0-10')}">
                    </div>
                    ${activeDrawerHtml}
                </div>`;
            }).join('') + `<div id="rubric-grader-live-scale">${this._renderRubricGlobalScaleHtml(rubric, effectiveTotalNum ?? 0, effectiveTotalNum !== null)}</div>`;
        } else {
            rubricBodyHtml = `
            <div class="p-5 bg-slate-900/80 border border-slate-700 rounded space-y-4">
                <p class="text-xs text-slate-300 leading-relaxed">Este criterio aún no tiene rúbrica interactiva configurada. Puedes poner la nota directa abajo o crear/pegar su rúbrica ahora.</p>
                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <label for="rubric-direct-score" class="text-xs font-mono font-bold text-mars-cyan uppercase">Nota Directa (0–10):</label>
                    <input type="text" inputmode="decimal" id="rubric-direct-score" value="${this.escapeAttr(st.directScore)}" oninput="ui.onRubricDirectScoreInput(this.value)" class="min-h-[44px] w-32 bg-black border border-mars-cyan text-center text-mars-cyan font-mono font-bold text-base sm:text-sm p-2 rounded outline-none" placeholder="0-10">
                    <button type="button" onclick="ui.openRubricEditorModal('${this.escapeJsArg(st.subject)}', '${this.escapeJsArg(st.critId)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-amber-950/70 border border-amber-400 text-amber-200 hover:bg-amber-400 hover:text-black px-4 py-2 text-xs font-black uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''} Crear / Pegar Rúbrica</button>
                </div>
            </div>`;
        }

        const coGrader = state.data?.companies?.[st.cid];
        const canReturnGrader = docKey && (isPressRelease
            ? Boolean(coGrader?.pressReleases?.[prPhase]?.driveUrl && coGrader.pressReleases[prPhase].status !== 'RETURNED' && coGrader.pressReleases[prPhase].status !== 'RETURNED_BY_TEACHER')
            : Boolean(coGrader?.deliverables?.[docKey] && (typeof coGrader.deliverables[docKey] === 'string' || coGrader.deliverables[docKey].status === 'DELIVERED_TO_TEACHER')));
        const returnActionHtml = canReturnGrader
            ? (isPressRelease
                ? `<button type="button" onclick="ui.modalTeacherReturnPressRelease('${this.escapeJsArg(st.cid)}', '${this.escapeJsArg(prPhase)}')" class="min-h-[44px] lg:min-h-[36px] px-2.5 py-1 bg-red-950/70 border border-mars-magenta/60 text-red-300 hover:bg-mars-magenta hover:text-white text-xs font-mono font-bold uppercase rounded">↩ Subsanar</button>`
                : `<button type="button" onclick="ui.modalTeacherReturnDeliverable('${this.escapeJsArg(st.cid)}', '${this.escapeJsArg(docKey)}')" class="min-h-[44px] lg:min-h-[36px] px-2.5 py-1 bg-red-950/70 border border-mars-magenta/60 text-red-300 hover:bg-mars-magenta hover:text-white text-xs font-mono font-bold uppercase rounded">↩ Subsanar</button>`)
            : '';

        const leftPaneHtml = showLeftPane ? `
            <section class="mars-grader-doc-pane">
                <div class="px-3 py-2 bg-black/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-1.5 shrink-0">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <a href="${(typeof this.sanitizeDriveUrl === 'function' ? this.sanitizeDriveUrl(embedInfo.openUrl) : encodeURI(embedInfo.openUrl).replace(/"/g, '&quot;')) || '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] lg:min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 bg-cyan-950/60 border border-cyan-500/50 text-cyan-200 hover:bg-cyan-500 hover:text-black text-xs font-mono font-bold rounded">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} Abrir ↗</a>
                        ${pdfUrl ? `<a href="${(typeof this.sanitizeDriveUrl === 'function' ? this.sanitizeDriveUrl(pdfUrl) : encodeURI(pdfUrl).replace(/"/g, '&quot;')) || '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] lg:min-h-[36px] inline-flex items-center px-2.5 py-1 bg-slate-900 border border-slate-600 text-slate-200 hover:text-white text-xs font-mono font-bold rounded">⬇️ PDF</a>` : ''}
                        <button type="button" id="rubric-width-toggle-btn" onclick="ui.toggleRubricGraderWidth()" class="min-h-[44px] lg:min-h-[36px] inline-flex items-center px-2.5 py-1 bg-mars-pink/15 border border-mars-pink/60 text-mars-pink-soft hover:bg-mars-pink hover:text-white text-xs font-mono font-bold rounded" title="Ampliar documento para hojas de cálculo anchas">${st.wideDoc ? '◧ Vista 58/42' : '◧ Ampliar Doc (68%)'}</button>
                        <span id="rubric-grader-drive-access-slot" class="inline-flex flex-wrap items-center gap-1.5">${typeof this._renderRubricGraderDriveBadgeHtml === 'function' ? this._renderRubricGraderDriveBadgeHtml() : ''}</span>
                    </div>
                    ${returnActionHtml}
                </div>
                ${embedInfo.embedUrl ? `
                    <iframe src="${this.escapeAttr(embedInfo.embedUrl)}" class="w-full flex-1 bg-white border-0" title="Visor de documento Google Drive"></iframe>
                    <div class="px-3 py-1 bg-slate-950 text-[11px] font-mono text-slate-400 border-t border-slate-800 shrink-0">
                        💡 Si Google pide iniciar sesión en este marco, pulsa <strong class="text-cyan-300">📄 Abrir ↗</strong> arriba.
                    </div>
                ` : `
                    <div class="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
                        <p class="text-xs font-mono text-amber-300">${embedInfo.isFolder ? '📁 Este enlace apunta a una carpeta de Drive y no se puede previsualizar dentro del marco.' : '📄 Vista previa integrada no disponible para este tipo de enlace.'}</p>
                        <a href="${(typeof this.sanitizeDriveUrl === 'function' ? this.sanitizeDriveUrl(embedInfo.openUrl) : encodeURI(embedInfo.openUrl).replace(/"/g, '&quot;')) || '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-4 py-2 bg-mars-cyan text-black font-black text-xs uppercase rounded">Abrir Documento en Nueva Pestaña ↗</a>
                    </div>
                `}
            </section>` : '';

        const activeMobilePane = (showLeftPane && st.mobilePane === 'doc') ? 'doc' : 'rubric';
        const splitCls = showLeftPane ? (st.wideDoc ? `mars-grader-split wide-doc mobile-pane-${activeMobilePane}` : `mars-grader-split mobile-pane-${activeMobilePane}`) : 'mars-grader-split single-pane mobile-pane-rubric';
        const rubricInnerWrapCls = showLeftPane ? '' : 'max-w-4xl mx-auto w-full';
        const hasSavedGraderScore = Boolean((co.grades?.[st.subject]?.scores?.[st.critId] !== undefined && co.grades?.[st.subject]?.scores?.[st.critId] !== '') || co.grades?.[st.subject]?.rubricBreakdowns?.[st.critId]);
        const isDocReturned = Boolean(docKey && (isPressRelease
            ? (coGrader?.pressReleases?.[prPhase]?.status === 'RETURNED' || coGrader?.pressReleases?.[prPhase]?.status === 'RETURNED_BY_TEACHER')
            : (typeof coGrader?.deliverables?.[docKey] === 'object' && coGrader.deliverables[docKey]?.returnByTeacher)));
        const docSig = `${st.cid}|${st.subject}|${st.critId}|${showLeftPane ? '1' : '0'}|${isDocReturned ? '1' : '0'}|${embedInfo.embedUrl || ''}|${embedInfo.openUrl || ''}`;
        const rightBodyContentHtml = `
                        ${!hasDriveDoc && docKey ? `<div class="p-2.5 bg-slate-900 border border-slate-700 text-xs font-mono text-slate-400 rounded">⚪ Esta empresa no ha adjuntado documento Drive para este entregable.</div>` : ''}
                        <div class="px-2.5 py-1.5 bg-slate-900/80 border border-slate-800 rounded text-[11px] font-sans text-slate-300">
                            💡 Pulsa un tramo o escribe la nota (<strong class="text-mars-cyan">Enter</strong> salta · <strong class="text-emerald-300">Ctrl+Enter</strong> guarda y pasa). Pulsa <strong class="text-white">ℹ️ Niveles</strong> para consultar qué exige cada tramo.
                        </div>
                        ${versionDrift ? `
                            <div class="p-2.5 bg-amber-950/60 border border-amber-400/70 rounded flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-amber-200">
                                <span>⚠️ Evaluada con rúbrica v${Number(snap.rubricVersion || 1)} (actual v${Number(rubric.version || 1)}).</span>
                                <button type="button" onclick="ui.recalculateRubricSnapshotWithCurrentVersion()" class="min-h-[44px] lg:min-h-[36px] px-2.5 py-1 bg-amber-400 text-black font-black uppercase rounded text-[11px]">Recalcular con v${Number(rubric.version || 1)}</button>
                            </div>` : ''}
                        ${critSanctionsHtml}
                        ${rubricBodyHtml}`;

        if (!overlay.classList.contains('hidden') && overlay.dataset.docSig === docSig) {
            const rightScroll = document.getElementById('rubric-grader-right-scroll');
            if (rightScroll) {
                const prevScroll = rightScroll.scrollTop;
                rightScroll.innerHTML = rightBodyContentHtml;
                const liveSubEl = document.getElementById('rubric-grader-live-sub');
                if (liveSubEl) liveSubEl.textContent = subStr;
                const liveTotalEl = document.getElementById('rubric-grader-live-total');
                if (liveTotalEl) liveTotalEl.textContent = totalStr;
                const doneCountEl = document.getElementById('rubric-grader-done-count');
                if (doneCountEl) doneCountEl.textContent = `${evalDoneCount} / ${classCompanies.length} evaluadas`;
                const pdfWrapEl = document.getElementById('rubric-grader-pdf-wrap');
                if (pdfWrapEl) {
                    pdfWrapEl.innerHTML = hasSavedGraderScore
                        ? `<button type="button" onclick="ui.exportCriterionCorrectionPDF('${this.escapeJsArg(st.cid)}', '${this.escapeJsArg(st.subject)}', '${this.escapeJsArg(st.critId)}')" class="w-full min-h-[44px] px-2.5 py-1 text-left bg-emerald-950/70 border border-emerald-400/70 text-emerald-200 hover:bg-emerald-400 hover:text-black text-xs font-mono font-bold uppercase rounded" title="Descargar informe de corrección en PDF (A4 blanco)">⬇️ PDF Nota</button>`
                        : '';
                }
                rightScroll.scrollTop = prevScroll;
                return;
            }
        }

        const isBrandCriterion = (st.subject === 'LYE' && (st.critId === 'c1' || st.critId === 'c2'));
        const canEditBrandHere = isBrandCriterion && (typeof this._canEditStartupBrandIdentity === 'function' ? this._canEditStartupBrandIdentity() : false);
        const canShowCatalogPdfHere = (st.subject === 'FYQ' || st.subject === 'ECO');

        overlay.dataset.docSig = docSig;
        overlay.innerHTML = `
            <div class="px-3 sm:px-4 py-2 bg-black border-b border-mars-cyan/50 space-y-2 shrink-0">
                <div class="flex items-center justify-between gap-2 w-full">
                    <div class="min-w-0 flex-1 flex items-center gap-1.5 sm:gap-2 flex-wrap">
                        <span id="rubric-grader-title" class="font-orbitron font-black text-xs sm:text-sm text-white uppercase truncate max-w-full">🚀 ${this.escapeHTML(co.name)}</span>
                        <span class="text-[10px] sm:text-[11px] font-mono px-1.5 sm:px-2 py-0.5 bg-slate-800 text-mars-cyan border border-slate-700 rounded">Clase ${this.escapeHTML(co.classGroup || 'A')}</span>
                        <span class="text-[10px] sm:text-[11px] font-mono text-amber-300 font-bold uppercase truncate max-w-full">${this.escapeHTML(st.subject)} · ${this.escapeHTML(critObj.name)}</span>
                        <span id="rubric-grader-done-count" class="text-[10px] sm:text-[11px] font-mono px-1.5 sm:px-2 py-0.5 bg-emerald-950/70 text-emerald-300 border border-emerald-500/40 rounded">${evalDoneCount} / ${classCompanies.length} evaluadas</span>
                    </div>
                    <button type="button" onclick="ui.closeRubricGrader()" class="shrink-0 min-h-[44px] lg:min-h-[36px] px-3 py-1 bg-red-950/80 border border-mars-magenta/60 text-red-100 hover:bg-mars-magenta hover:text-white text-xs font-mono font-black uppercase rounded">✕ Cerrar</button>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 w-full">
                    <button type="button" onclick="ui.navigateRubricGrader(-1, false)" class="min-h-[44px] lg:min-h-[36px] px-2.5 sm:px-3 py-1 bg-slate-900 border border-slate-600 text-slate-200 hover:border-mars-cyan text-[11px] sm:text-xs font-mono font-bold uppercase rounded">◀ Anterior</button>
                    <button type="button" onclick="ui.navigateRubricGrader(1, true)" class="min-h-[44px] lg:min-h-[36px] px-2.5 sm:px-3 py-1 bg-mars-green text-black hover:bg-white text-[11px] sm:text-xs font-mono font-black uppercase rounded">Siguiente Pendiente ▶</button>
                    <details id="rubric-grader-tools-details" class="relative ml-auto">
                        <summary class="min-h-[44px] lg:min-h-[36px] list-none cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 bg-slate-900 border border-slate-600 text-slate-200 hover:border-mars-cyan text-[11px] sm:text-xs font-mono font-bold uppercase rounded select-none">${typeof marsIcon === 'function' ? marsIcon('wrench', 'w-4 h-4 shrink-0') : ''} Herramientas ▾</summary>
                        <div class="absolute right-0 mt-1 w-64 bg-slate-950 border border-mars-cyan/60 rounded shadow-2xl p-1.5 space-y-1 z-50">
                            <span id="rubric-grader-pdf-wrap" class="block">${hasSavedGraderScore ? `<button type="button" onclick="this.closest('details')?.removeAttribute('open'); ui.exportCriterionCorrectionPDF('${this.escapeJsArg(st.cid)}', '${this.escapeJsArg(st.subject)}', '${this.escapeJsArg(st.critId)}')" class="w-full min-h-[44px] px-2.5 py-1 text-left bg-emerald-950/70 border border-emerald-400/70 text-emerald-200 hover:bg-emerald-400 hover:text-black text-xs font-mono font-bold uppercase rounded" title="Descargar informe de corrección en PDF (A4 blanco)">⬇️ PDF Nota</button>` : ''}</span>
                            ${canEditBrandHere ? `<button type="button" onclick="this.closest('details')?.removeAttribute('open'); ui.modalEditStartupLogo('${this.escapeJsArg(st.cid)}')" class="w-full min-h-[44px] flex items-center gap-1 px-2.5 py-1 text-left bg-slate-900 border border-amber-400/70 text-amber-300 hover:bg-amber-400 hover:text-black text-xs font-mono font-bold uppercase rounded" title="Añadir o editar logotipo y eslogan oficial de esta startup">${typeof marsIcon === 'function' ? marsIcon('image', 'w-4 h-4 shrink-0') : ''} Logo y Eslogan</button>` : ''}
                            ${canShowCatalogPdfHere ? `<button type="button" onclick="this.closest('details')?.removeAttribute('open'); ui.exportOfficialCatalogPDF()" class="w-full min-h-[44px] flex items-center gap-1 px-2.5 py-1 text-left bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-mono font-bold uppercase rounded" title="Abrir Catálogo Oficial de Suministros en PDF (precios base iniciales)">${typeof marsIcon === 'function' ? marsIcon('package', 'w-4 h-4 shrink-0') : ''} Catálogo PDF</button>` : ''}
                            <button type="button" onclick="this.closest('details')?.removeAttribute('open'); ui.openRubricEditorModal('${this.escapeJsArg(st.subject)}', '${this.escapeJsArg(st.critId)}')" class="w-full min-h-[44px] flex items-center gap-1 px-2.5 py-1 text-left bg-slate-900 border border-amber-500/60 text-amber-200 hover:bg-amber-400 hover:text-black text-xs font-mono font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''} Rúbrica</button>
                            ${hasDriveDoc ? `<button type="button" onclick="this.closest('details')?.removeAttribute('open'); ui.openRubricCompanionWindow()" class="w-full min-h-[44px] flex items-center gap-1 px-2.5 py-1 text-left bg-slate-900 border border-cyan-500/50 text-cyan-200 hover:bg-mars-cyan hover:text-black text-xs font-mono font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('eye', 'w-4 h-4 shrink-0') : ''} Ventana acoplada</button>` : ''}
                            <button type="button" onclick="this.closest('details')?.removeAttribute('open'); ui.modalAEEFine('${this.escapeJsArg(st.cid)}', { subject: '${this.escapeJsArg(st.subject)}', critId: '${this.escapeJsArg(st.critId)}', critName: '${this.escapeJsArg(critObj.name)}', docKey: '${this.escapeJsArg(docKey || '')}' })" class="w-full min-h-[44px] flex items-center gap-1 px-2.5 py-1 text-left bg-red-950/80 border border-mars-magenta/70 text-red-300 hover:bg-white hover:text-black text-xs font-mono font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('scale', 'w-4 h-4 shrink-0') : ''} Sancionar</button>
                        </div>
                    </details>
                </div>
            </div>
            ${showLeftPane ? `
            <div class="rubric-mobile-tabs bg-black border-b border-slate-800 shrink-0" role="tablist" aria-label="Vista móvil del corrector">
                <button type="button" id="rubric-tab-doc" role="tab" aria-selected="${activeMobilePane === 'doc' ? 'true' : 'false'}" onclick="ui.setRubricMobilePane('doc')" class="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-black uppercase border-b-2 transition-colors ${activeMobilePane === 'doc' ? 'border-mars-cyan text-mars-cyan bg-slate-900' : 'border-transparent text-slate-400 bg-black'}">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} Documento</button>
                <button type="button" id="rubric-tab-rubric" role="tab" aria-selected="${activeMobilePane === 'rubric' ? 'true' : 'false'}" onclick="ui.setRubricMobilePane('rubric')" class="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-black uppercase border-b-2 transition-colors ${activeMobilePane === 'rubric' ? 'border-mars-yellow text-mars-yellow bg-slate-900' : 'border-transparent text-slate-400 bg-black'}">${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''} Rúbrica</button>
            </div>` : ''}
            <div id="rubric-grader-split" class="${splitCls}">
                ${leftPaneHtml}
                <section class="mars-grader-rubric-pane">
                    <div id="rubric-grader-right-scroll" class="flex-1 overflow-y-auto overscroll-contain p-3.5 space-y-2.5 ${rubricInnerWrapCls}">
                        ${rightBodyContentHtml}
                    </div>
                    <div class="p-3 bg-black border-t border-mars-border space-y-2 shrink-0 ${rubricInnerWrapCls}">
                        <input aria-label="Observación opcional para la startup" type="text" id="rubric-grader-feedback" value="${this.escapeAttr(st.feedback || '')}" oninput="ui.onRubricGraderFeedbackInput(this.value)" class="w-full min-h-[44px] lg:min-h-[36px] bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs text-white rounded outline-none focus:border-mars-cyan" placeholder="Observación breve opcional para la startup (p. ej. Falta detallar sanciones)...">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <div class="text-[11px] font-mono uppercase text-slate-400" id="rubric-grader-live-sub">${this.escapeHTML(subStr)}</div>
                                <div class="text-lg font-orbitron font-black text-mars-yellow tabular-nums" id="rubric-grader-live-total">${this.escapeHTML(totalStr)}</div>
                            </div>
                            <div class="flex flex-wrap items-center gap-2">
                                <button type="button" onclick="ui.saveRubricGraderScore(false)" class="min-h-[44px] lg:min-h-[36px] inline-flex items-center justify-center gap-1 bg-mars-cyan text-black px-4 py-1.5 text-xs font-black uppercase rounded hover:bg-white">${typeof marsIcon === 'function' ? marsIcon('save', 'w-4 h-4 shrink-0') : ''} Guardar</button>
                                <button type="button" onclick="ui.saveRubricGraderScore(true)" class="min-h-[44px] lg:min-h-[36px] inline-flex items-center justify-center gap-1 bg-mars-green text-black px-4 py-1.5 text-xs font-black uppercase rounded hover:bg-white">${typeof marsIcon === 'function' ? marsIcon('save', 'w-4 h-4 shrink-0') : ''} Guardar y Siguiente ▶</button>
                            </div>
                        </div>
                    </div>
                </section>
            </div>`;
        overlay.classList.remove('hidden');
    },

    // =========================================================================
    // EDITOR VISUAL + IMPORTADOR TSV/CSV DESDE GOOGLE SHEETS / EXCEL
    // =========================================================================
    openRubricEditorModal(subject, critId) {
        if (!state.user || !state.user.admin) return;
        const isCoord = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD'));
        const isOwner = state.user.role === subject || state.user.role === 'DOCENTE';
        if (!isCoord && !isOwner) {
            return this.notify('Solo el profesorado de esta asignatura o Coordinación pueden editar su rúbrica.', 'error');
        }

        const existing = this.getStructuredRubric(subject, critId);
        const cfg = typeof RUBRIC_CONFIG !== 'undefined' ? RUBRIC_CONFIG[subject] : null;
        const critName = cfg?.criteria?.find(c => c.id === critId)?.name || critId;
        const itemsCopy = existing && Array.isArray(existing.items)
            ? JSON.parse(JSON.stringify(existing.items))
            : [{
                id: 'it_1',
                title: 'Criterio 1',
                weightPct: 100,
                isBonus: false,
                levels: { l1: '', l2: '', l3: '', l4: '' }
            }];

        this._rubricEditorState = {
            subject,
            critId,
            title: existing?.title || `Rúbrica — ${critName}`,
            version: Number(existing?.version || 1),
            globalScale: Array.isArray(existing?.globalScale) ? JSON.parse(JSON.stringify(existing.globalScale)) : undefined,
            items: itemsCopy
        };
        this._renderRubricEditorModalBody();
    },

    _renderRubricEditorModalBody() {
        const ed = this._rubricEditorState;
        if (!ed) return;
        const hasPreset = Boolean(typeof STRUCTURED_RUBRICS_PRESETS !== 'undefined' && STRUCTURED_RUBRICS_PRESETS[`${ed.subject}:${ed.critId}`]);

        let baseSum = 0;
        ed.items.forEach(it => { if (!it.isBonus) baseSum += Number(it.weightPct || 0); });
        const sumOk = Math.abs(baseSum - 100) <= 0.01;

        const rowsHtml = ed.items.map((it, idx) => `
            <div class="p-3 bg-slate-950 border border-slate-800 rounded space-y-2">
                <div class="flex flex-wrap items-center gap-2">
                    <span class="text-[10px] font-mono text-slate-400 font-bold">#${idx + 1}</span>
                    <input aria-label="Nombre del criterio..." type="text" value="${this.escapeAttr(it.title)}" oninput="ui._rubricEditorState.items[${idx}].title=this.value" class="min-h-[44px] flex-1 min-w-[180px] bg-black border border-slate-700 text-white text-xs px-2.5 rounded outline-none focus:border-mars-cyan" placeholder="Nombre del criterio...">
                    ${it.isBonus ? `
                        <span class="text-[10px] font-mono px-2 py-1 bg-amber-950/70 border border-amber-500/60 text-amber-300 rounded font-bold">⭐ BONUS +</span>
                        <input aria-label="Puntos extra máximos" type="number" min="0.5" max="10" step="0.5" value="${Number(it.bonusMaxPts || 1)}" oninput="ui._rubricEditorState.items[${idx}].bonusMaxPts=parseFloat(this.value)||1" class="min-h-[44px] w-20 bg-black border border-amber-500/60 text-center text-amber-300 font-mono font-bold text-xs rounded" title="Puntos extra máximos">
                    ` : `
                        <input aria-label="% sobre 100" type="number" min="0" max="100" step="0.5" value="${Number(it.weightPct || 0)}" oninput="ui._rubricEditorState.items[${idx}].weightPct=parseFloat(this.value)||0; ui._updateRubricEditorSum();" class="min-h-[44px] w-20 bg-black border border-slate-700 text-center text-mars-cyan font-mono font-bold text-xs rounded" title="% sobre 100">
                        <span class="text-xs font-mono text-slate-400 font-bold">%</span>
                    `}
                    <button type="button" onclick="ui.removeRubricEditorRow(${idx})" class="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-2.5 bg-red-950/50 border border-red-500/60 text-red-300 hover:bg-red-800 text-xs font-bold rounded" title="Eliminar fila">${typeof marsIcon === 'function' ? marsIcon('trash', 'w-4 h-4 shrink-0') : ''}</button>
                </div>
                ${Array.isArray(it.customLevels) && it.customLevels.length > 0 ? `
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                    ${it.customLevels.map((cl, ci) => `
                        <input aria-label="Campo de entrada" type="text" value="${this.escapeAttr(cl.desc || '')}" oninput="const it=ui._rubricEditorState.items[${idx}]; it.customLevels[${ci}].desc=this.value; it.levels=it.levels||{}; it.levels['${this.escapeJsArg(cl.key)}']=this.value;" class="min-h-[44px] lg:min-h-[38px] bg-black border border-slate-700 text-slate-200 text-[11px] px-2 rounded" placeholder="${this.escapeAttr(`${cl.label || cl.key} (${String(cl.pts ?? '').replace('.', ',')} pt)`)}">
                    `).join('')}
                </div>` : (it.inputMode === 'points' ? `
                <div>
                    <textarea aria-label="Descripción específica del bloque..." rows="2" oninput="ui._rubricEditorState.items[${idx}].description=this.value" class="w-full bg-black border border-slate-700 text-slate-200 text-[11px] p-2 rounded outline-none focus:border-mars-cyan" placeholder="Descripción específica del bloque...">${this.escapeHTML(it.description || '')}</textarea>
                </div>` : `
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5">
                    <input aria-label="Nivel 0–5" type="text" value="${this.escapeAttr(it.levels?.l1 || '')}" oninput="ui._rubricEditorState.items[${idx}].levels.l1=this.value" class="min-h-[44px] lg:min-h-[38px] bg-black border border-mars-magenta/40 text-slate-200 text-[11px] px-2 rounded" placeholder="Nivel 0–5">
                    <input aria-label="Nivel 5–7" type="text" value="${this.escapeAttr(it.levels?.l2 || '')}" oninput="ui._rubricEditorState.items[${idx}].levels.l2=this.value" class="min-h-[44px] lg:min-h-[38px] bg-black border border-amber-500/40 text-slate-200 text-[11px] px-2 rounded" placeholder="Nivel 5–7">
                    <input aria-label="Nivel 7–9" type="text" value="${this.escapeAttr(it.levels?.l3 || '')}" oninput="ui._rubricEditorState.items[${idx}].levels.l3=this.value" class="min-h-[44px] lg:min-h-[38px] bg-black border border-cyan-500/40 text-slate-200 text-[11px] px-2 rounded" placeholder="Nivel 7–9">
                    <input aria-label="Nivel 9–10" type="text" value="${this.escapeAttr(it.levels?.l4 || '')}" oninput="ui._rubricEditorState.items[${idx}].levels.l4=this.value" class="min-h-[44px] lg:min-h-[38px] bg-black border border-emerald-500/40 text-slate-200 text-[11px] px-2 rounded" placeholder="Nivel 9–10">
                </div>`)}
            </div>`).join('');

        const body = `
        <div class="space-y-3 text-xs font-sans">
            <div class="p-2.5 bg-amber-950/40 border border-amber-500/50 text-amber-200 rounded text-[11px]">
                ⚠️ Rúbrica compartida por todo el departamento de <strong>${this.escapeHTML(ed.subject)}</strong> (Clases A–F). Las empresas ya corregidas conservan su foto fija.
            </div>
            <details class="bg-slate-900 border border-mars-pink/50 rounded">
                <summary class="min-h-[44px] px-3 py-2 cursor-pointer text-xs font-mono font-bold text-mars-pink-soft uppercase flex items-center justify-between select-none">
                    <span>📋 Importar / Pegar tabla desde Google Sheets o Excel</span>
                    <span class="text-slate-400">▼</span>
                </summary>
                <div class="p-3 pt-2 border-t border-slate-800 space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <p class="text-[11px] text-slate-300">Columnas: <code class="text-mars-cyan">Criterio | % (o +1 para bonus) | 0-5 | 5-7 | 7-9 | 9-10</code></p>
                        <div class="flex flex-wrap items-center gap-1">
                            <button type="button" onclick="ui.downloadRubricCsvTemplate()" class="min-h-[44px] px-3 py-1.5 bg-emerald-950/70 border border-emerald-400/70 text-emerald-200 hover:bg-emerald-400 hover:text-black text-[11px] font-mono font-bold uppercase rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4') : ''}<span>Descargar plantilla CSV</span></button>
                            <button type="button" onclick="document.getElementById('rubric-csv-file-input')?.click()" class="min-h-[44px] px-3 py-1.5 bg-mars-pink/15 border border-mars-pink/70 text-mars-pink-soft hover:bg-mars-pink hover:text-white text-[11px] font-mono font-bold uppercase rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('folder', 'w-4 h-4') : ''}<span>Subir archivo CSV</span></button>
                            <input aria-label="Subir archivo CSV o TSV de rúbrica" type="file" id="rubric-csv-file-input" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" class="hidden" onchange="ui.importRubricFromCsvFile(this)">
                        </div>
                    </div>
                    <textarea aria-label="Pegar tabla de rúbrica en formato TSV" id="rubric-tsv-import" rows="4" class="w-full bg-black border border-slate-700 text-slate-100 text-[11px] font-mono p-2 rounded outline-none focus:border-mars-cyan" placeholder="Bloque Técnico completo&#9;25&#9;Falta bloque...&#9;Básico...&#9;Completo...&#9;Excelente..."></textarea>
                    <button type="button" onclick="ui.importRubricFromTsv()" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-pink text-white px-4 py-1.5 text-xs font-black uppercase rounded hover:bg-white hover:text-black">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-4 h-4 shrink-0') : ''} Cargar filas desde tabla</button>
                </div>
            </details>
            <div class="space-y-2 max-h-[42dvh] overflow-y-auto pr-1">${rowsHtml}</div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div class="flex flex-wrap gap-1.5">
                    <button type="button" onclick="ui.addRubricEditorRow(false)" class="min-h-[44px] px-3 py-1.5 bg-slate-800 border border-mars-cyan/60 text-mars-cyan text-xs font-bold uppercase rounded hover:bg-mars-cyan hover:text-black">+ Criterio (%)</button>
                    <button type="button" onclick="ui.addRubricEditorRow(true)" class="min-h-[44px] px-3 py-1.5 bg-amber-950/60 border border-amber-500/60 text-amber-300 text-xs font-bold uppercase rounded hover:bg-amber-400 hover:text-black">+ Extra Bonus (+pt)</button>
                </div>
                <span id="rubric-editor-sum-badge" class="font-mono font-black text-xs ${sumOk ? 'text-emerald-400' : 'text-red-300'}">Suma base: ${Math.round(baseSum * 10) / 10}% ${sumOk ? '✓' : '(Debe sumar 100%)'}</span>
            </div>
        </div>`;

        const actions = `
            <button type="button" onclick="ui.copyRubricDefinitionToSheets('${this.escapeJsArg(ed.subject)}', '${this.escapeJsArg(ed.critId)}')" class="min-h-[44px] bg-slate-900 border border-emerald-500/60 text-emerald-200 px-3 py-2 text-xs font-bold uppercase rounded hover:bg-emerald-500 hover:text-black inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4') : ''}<span>Copiar a Sheets</span></button>
            <button type="button" onclick="ui.exportRubricDefinitionCSV('${this.escapeJsArg(ed.subject)}', '${this.escapeJsArg(ed.critId)}')" class="min-h-[44px] bg-slate-900 border border-cyan-500/60 text-cyan-200 px-3 py-2 text-xs font-bold uppercase rounded hover:bg-mars-cyan hover:text-black inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4') : ''}<span>Descargar CSV</span></button>
            ${hasPreset ? `<button type="button" onclick="ui.restoreRubricPresetInEditor()" class="min-h-[44px] bg-slate-800 border border-slate-600 text-slate-200 px-3 py-2 text-xs font-bold uppercase rounded hover:bg-slate-700 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4') : ''}<span>Restaurar Preset</span></button>` : ''}
            <button type="button" onclick="ui.saveRubricFromEditor()" class="min-h-[44px] bg-mars-cyan text-black px-5 py-2 text-xs font-black uppercase rounded hover:bg-white inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('save', 'w-4 h-4') : ''}<span>Guardar Rúbrica</span></button>`;

        this.showModal(`✏️ Editor de Rúbrica · ${this.escapeHTML(ed.title)}`, body, actions, 'max-w-5xl');
    },

    _updateRubricEditorSum() {
        const ed = this._rubricEditorState;
        const badge = document.getElementById('rubric-editor-sum-badge');
        if (!ed || !badge) return;
        let baseSum = 0;
        ed.items.forEach(it => { if (!it.isBonus) baseSum += Number(it.weightPct || 0); });
        const rounded = Math.round(baseSum * 10) / 10;
        const ok = Math.abs(rounded - 100) <= 0.01;
        badge.textContent = `Suma base: ${rounded}% ${ok ? '✓' : '(Debe sumar 100%)'}`;
        badge.className = `font-mono font-black text-xs ${ok ? 'text-emerald-400' : 'text-red-300'}`;
    },

    addRubricEditorRow(isBonus = false) {
        if (!this._rubricEditorState) return;
        const n = this._rubricEditorState.items.length + 1;
        this._rubricEditorState.items.push({
            id: `${isBonus ? 'bonus' : 'it'}_${Date.now()}_${n}`,
            title: isBonus ? 'Criterio Extra (Bonus)' : `Criterio ${n}`,
            weightPct: isBonus ? 0 : 0,
            isBonus: Boolean(isBonus),
            bonusMaxPts: isBonus ? 1 : undefined,
            levels: { l1: '', l2: '', l3: '', l4: '' }
        });
        this._renderRubricEditorModalBody();
    },

    removeRubricEditorRow(idx) {
        if (!this._rubricEditorState || this._rubricEditorState.items.length <= 1) return;
        this._rubricEditorState.items.splice(idx, 1);
        this._renderRubricEditorModalBody();
    },

    restoreRubricPresetInEditor() {
        const ed = this._rubricEditorState;
        if (!ed || typeof STRUCTURED_RUBRICS_PRESETS === 'undefined') return;
        const preset = STRUCTURED_RUBRICS_PRESETS[`${ed.subject}:${ed.critId}`];
        if (!preset) return;
        ed.items = JSON.parse(JSON.stringify(preset.items));
        ed.globalScale = Array.isArray(preset.globalScale) ? JSON.parse(JSON.stringify(preset.globalScale)) : undefined;
        this._renderRubricEditorModalBody();
    },

    _splitDelimitedRow(line, sep) {
        const out = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (ch === '"') {
                if (inQuotes && line[i + 1] === '"') {
                    cur += '"';
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (ch === sep && !inQuotes) {
                out.push(cur.trim());
                cur = '';
            } else {
                cur += ch;
            }
        }
        out.push(cur.trim());
        return out;
    },

    parseRubricTsvText(rawText) {
        const cleanRaw = String(rawText || '').replace(/^\uFEFF/, '');
        const lines = cleanRaw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        const parsed = [];
        lines.forEach((line, idx) => {
            const sep = line.includes('\t') ? '\t' : (line.includes(';') ? ';' : ',');
            const cols = this._splitDelimitedRow(line, sep);
            if (cols.length < 2) return;
            const title = cols[0].trim();
            if (!title) return;
            const rawWeight = cols[1].trim().replace(/^'/, '').replace(',', '.').replace('%', '');
            if (idx === 0 && /peso|criterio|bloque/i.test(title) && Number.isNaN(parseFloat(rawWeight))) return;
            const bonusMatch = rawWeight.match(/^(?:bonus\s*)?\+\s*([0-9]+(?:\.[0-9]+)?)(?:\s*pts?)?$/i);
            const isBonus = Boolean(bonusMatch) || /^bonus/i.test(rawWeight);
            const numW = bonusMatch ? parseFloat(bonusMatch[1]) : parseFloat(rawWeight.replace(/[^0-9.]/g, ''));
            parsed.push({
                id: `${isBonus ? 'bonus' : 'it'}_${idx + 1}`,
                title: title.slice(0, 120),
                weightPct: isBonus ? 0 : (Number.isFinite(numW) ? Math.max(0, Math.min(100, numW)) : 0),
                isBonus,
                bonusMaxPts: isBonus ? (Number.isFinite(numW) ? Math.max(0.5, Math.min(10, numW)) : 1) : undefined,
                levels: {
                    l1: (cols[2] || '').trim().slice(0, 400),
                    l2: (cols[3] || '').trim().slice(0, 400),
                    l3: (cols[4] || '').trim().slice(0, 400),
                    l4: (cols[5] || '').trim().slice(0, 400)
                }
            });
        });
        return parsed;
    },

    downloadRubricCsvTemplate() {
        const rows = [
            ['Criterio', 'Peso (% o +pt)', 'Nivel 0-5', 'Nivel 5-7', 'Nivel 7-9', 'Nivel 9-10'],
            ['Presentación y estructura', '25', 'Faltan apartados clave o es ilegible', 'Estructura básica, faltan detalles', 'Clara, ordenada y bien maquetada', 'Impecable, profesional y sin errores'],
            ['Rigor técnico / contenido', '50', 'Errores conceptuales graves', 'Cumple mínimos con lagunas', 'Correcto y bien justificado', 'Exhaustivo y con análisis propio'],
            ['Uso de fuentes y evidencias', '25', 'Sin evidencias ni cálculos', 'Evidencias parciales', 'Bien documentado y coherente', 'Evidencias completas y verificables'],
            ['Extra: Gráfico o anexo visual', '+1', '', '', '', 'Gráfico claro que aporta valor (+1 pt)']
        ];
        const csv = '\uFEFF' + rows.map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(';')).join('\r\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'plantilla_rubrica_marsket.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        this.notify('📥 Plantilla CSV descargada (plantilla_rubrica_marsket.csv).', 'success');
    },

    _sanitizeSpreadsheetCell(val) {
        const s = String(val ?? '').replace(/\r\n|\r|\n/g, ' ').replace(/\t/g, ' ').trim();
        if (!s) return '';
        return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
    },

    _buildRubricDefinitionRows(subject, critId = null) {
        const subj = String(subject || '').toUpperCase().trim();
        if (!subj) return [];
        if (critId) {
            const cId = String(critId).trim();
            const ed = this._rubricEditorState;
            let items = [];
            if (ed && String(ed.subject || '').toUpperCase() === subj && String(ed.critId || '') === cId && Array.isArray(ed.items)) {
                items = ed.items;
            } else if (typeof this.getStructuredRubric === 'function') {
                const rub = this.getStructuredRubric(subj, cId);
                items = Array.isArray(rub?.items) ? rub.items : [];
            }
            const rows = [['Criterio', 'Peso (% o +pt)', 'Nivel 0-5', 'Nivel 5-7', 'Nivel 7-9', 'Nivel 9-10']];
            items.forEach(it => {
                if (!it) return;
                const wLabel = it.isBonus
                    ? `Bonus +${Number(it.bonusMaxPts || 1)} pt`
                    : String(it.weightPct ?? 0);
                const lv = it.levels || {};
                rows.push([it.title || '', wLabel, lv.l1 || '', lv.l2 || '', lv.l3 || '', lv.l4 || '']);
            });
            return rows;
        }
        const cfg = (typeof RUBRIC_CONFIG !== 'undefined' && RUBRIC_CONFIG[subj]) ? RUBRIC_CONFIG[subj] : null;
        if (!cfg || !Array.isArray(cfg.criteria)) return [];
        const rows = [['Entregable / Bloque', 'Peso Entregable (%)', 'Criterio', 'Peso Criterio (% o +pt)', 'Nivel 0-5', 'Nivel 5-7', 'Nivel 7-9', 'Nivel 9-10']];
        cfg.criteria.forEach(crit => {
            if (!crit) return;
            const critWeight = crit.weight !== undefined ? String(Math.round(Number(crit.weight) * 1000) / 10) : '';
            const rub = typeof this.getStructuredRubric === 'function' ? this.getStructuredRubric(subj, crit.id) : null;
            const items = Array.isArray(rub?.items) ? rub.items : [];
            if (items.length === 0) {
                rows.push([crit.name || crit.id, critWeight, crit.name || crit.id, '100', '', '', '', '']);
                return;
            }
            items.forEach(it => {
                if (!it) return;
                const wLabel = it.isBonus
                    ? `Bonus +${Number(it.bonusMaxPts || 1)} pt`
                    : String(it.weightPct ?? 0);
                const lv = it.levels || {};
                rows.push([crit.name || crit.id, critWeight, it.title || '', wLabel, lv.l1 || '', lv.l2 || '', lv.l3 || '', lv.l4 || '']);
            });
        });
        return rows;
    },

    _canExportRubricDefinition(subject) {
        if (!state.user?.admin) {
            this.notify('Solo el profesorado puede exportar rúbricas.', 'error');
            return false;
        }
        const role = String(state.user?.role || '');
        const isCoord = role.startsWith('COORD');
        if (!isCoord && role === 'BIO' && String(subject || '').toUpperCase().trim() !== 'BIO') {
            this.notify('Tu perfil de consulta no tiene permisos para exportar esta rúbrica.', 'error');
            return false;
        }
        return true;
    },

    async copyRubricDefinitionToSheets(subject, critId = null) {
        if (!this._canExportRubricDefinition(subject)) return false;
        const rows = this._buildRubricDefinitionRows(subject, critId);
        if (rows.length <= 1) {
            this.notify('No hay criterios definidos para copiar en esta rúbrica.', 'warning');
            return false;
        }
        const tsv = rows.map(r => r.map(v => this._sanitizeSpreadsheetCell(v)).join('\t')).join('\r\n');
        let copied = false;
        try {
            if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                await navigator.clipboard.writeText(tsv);
                copied = true;
            }
        } catch (_err) {}
        if (!copied && typeof document !== 'undefined' && document.createElement) {
            try {
                const ta = document.createElement('textarea');
                ta.value = tsv;
                ta.setAttribute('readonly', 'true');
                if (ta.style) { ta.style.position = 'fixed'; ta.style.opacity = '0'; }
                document.body.appendChild(ta);
                if (typeof ta.select === 'function') ta.select();
                if (typeof document.execCommand === 'function') copied = Boolean(document.execCommand('copy'));
                document.body.removeChild(ta);
            } catch (_err2) {}
        }
        if (copied) {
            this.notify('Rúbrica copiada para Google Sheets (pega con Ctrl+V).', 'success');
        } else {
            this.notify('No se pudo copiar automáticamente al portapapeles. Usa Descargar CSV.', 'warning');
        }
        return copied;
    },

    exportRubricDefinitionCSV(subject, critId = null) {
        if (!this._canExportRubricDefinition(subject)) return false;
        const rows = this._buildRubricDefinitionRows(subject, critId);
        if (rows.length <= 1) {
            this.notify('No hay criterios definidos para exportar en esta rúbrica.', 'warning');
            return false;
        }
        const csv = '\uFEFF' + rows.map(r => r.map(v => '"' + this._sanitizeSpreadsheetCell(v).replace(/"/g, '""') + '"').join(';')).join('\r\n');
        const safeSubj = String(subject || 'rubrica').toLowerCase().replace(/[^a-z0-9_-]/g, '');
        const safeCrit = critId ? '_' + String(critId).toLowerCase().replace(/[^a-z0-9_-]/g, '') : '_completa';
        const fileName = `rubrica_${safeSubj}${safeCrit}.csv`;
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        this.notify(`Rúbrica descargada (${fileName}).`, 'success');
        return true;
    },

    _getDriveDirectPdfOrDownloadUrl(rawUrl) {
        const safe = typeof this.sanitizeDriveUrl === 'function' ? this.sanitizeDriveUrl(rawUrl) : '';
        if (!safe) return '';
        const pdfUrl = typeof this.getGooglePdfExportUrl === 'function' ? this.getGooglePdfExportUrl(safe) : '';
        if (pdfUrl) return pdfUrl;
        const fileMatch = safe.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i)
            || safe.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/i);
        if (fileMatch && fileMatch[1]) {
            return `https://drive.google.com/uc?export=download&id=${fileMatch[1]}`;
        }
        return safe;
    },

    _collectDeliverableBatchRows(docKey, classFilter = 'ALL') {
        const defs = (typeof DELIVERABLES_DEF !== 'undefined' && Array.isArray(DELIVERABLES_DEF)) ? DELIVERABLES_DEF : [];
        const docDef = defs.find(d => d && d.key === docKey) || null;
        const cls = String(classFilter || 'ALL').toUpperCase().trim() || 'ALL';
        const companies = Object.values(state.data?.companies || {}).filter(co => {
            if (!co) return false;
            const isT = Boolean(co.isTestCompany || co.classGroup === 'TEST');
            if (cls === 'ALL') return !isT;
            if (cls === 'TEST') return isT;
            return String(co.classGroup || 'A').toUpperCase() === cls;
        });
        companies.sort((a, b) => {
            const ca = String(a.classGroup || 'A');
            const cb = String(b.classGroup || 'A');
            if (ca !== cb) return ca.localeCompare(cb, 'es');
            return String(a.name || a.id || '').localeCompare(String(b.name || b.id || ''), 'es');
        });
        const rows = companies.map(co => {
            const d = co.deliverables?.[docKey] || null;
            const rawUrl = (d && typeof d.driveUrl === 'string') ? d.driveUrl.trim() : '';
            const safeUrl = (rawUrl && typeof this.sanitizeDriveUrl === 'function') ? this.sanitizeDriveUrl(rawUrl) : '';
            const pdfUrl = safeUrl ? this._getDriveDirectPdfOrDownloadUrl(safeUrl) : '';
            const status = d?.status || 'PENDIENTE';
            const deliveredAt = d?.deliveredAt || d?.firstDeliveredAt || '';
            return {
                coId: co.id,
                name: co.name || co.id,
                classGroup: co.classGroup || 'A',
                status,
                deliveredAt,
                safeUrl,
                pdfUrl,
                hasFile: Boolean(safeUrl)
            };
        });
        const withFileCount = rows.filter(r => r.hasFile).length;
        return { docDef, docKey, classFilter: cls, rows, withFileCount, totalCount: rows.length };
    },

    _refreshCoordDeliverableBatchPreview() {
        const docSel = document.getElementById('coord-batch-doc-select');
        const clsSel = document.getElementById('coord-batch-class-select');
        const box = document.getElementById('coord-batch-preview');
        if (!docSel || !clsSel || !box) return;
        const info = this._collectDeliverableBatchRows(docSel.value, clsSel.value);
        const rowsHtml = info.rows.map(r => {
            const stBadge = r.hasFile
                ? `<span class="px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold">${this.escapeHTML(String(r.status).replace(/_/g, ' '))}</span>`
                : `<span class="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-400 text-[10px]">Sin enlace</span>`;
            const linksHtml = r.hasFile
                ? `<div class="inline-flex items-center gap-1">
                    <a href="${this.escapeAttr(r.safeUrl)}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-2 py-1 rounded bg-cyan-950/60 border border-cyan-500/50 text-cyan-200 hover:bg-mars-cyan hover:text-black text-[11px] font-bold">Abrir ↗</a>
                    <a href="${this.escapeAttr(r.pdfUrl)}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-2.5 py-1 rounded bg-emerald-950/60 border border-emerald-500/50 text-emerald-200 hover:bg-emerald-500 hover:text-black text-[11px] font-bold">PDF</a>
                   </div>`
                : '<span class="text-[11px] text-slate-500">—</span>';
            return `
            <tr class="border-t border-slate-800/80">
                <td class="py-1.5 px-2 font-bold text-slate-200">${this.escapeHTML(r.classGroup)}</td>
                <td class="py-1.5 px-2 text-white font-semibold">${this.escapeHTML(r.name)}</td>
                <td class="py-1.5 px-2">${stBadge}</td>
                <td class="py-1.5 px-2 text-right whitespace-nowrap">${linksHtml}</td>
            </tr>`;
        }).join('');
        box.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
                <span class="text-slate-300">Entregables con enlace: <strong class="text-mars-green">${info.withFileCount}</strong> / ${info.totalCount} startups</span>
                <span class="text-[11px] text-slate-400">Usa tu sesión de Google abierta (permiso Lector escolar).</span>
            </div>
            <div class="max-h-[42dvh] overflow-y-auto overflow-x-auto border border-slate-800 rounded">
                <table class="w-full text-xs text-left border-separate border-spacing-0">
                    <thead class="sticky top-0 z-10 bg-slate-950 text-slate-400 uppercase text-[10px]">
                        <tr>
                            <th class="py-2 px-2 border-b border-slate-800">Clase</th>
                            <th class="py-2 px-2 border-b border-slate-800">Startup</th>
                            <th class="py-2 px-2 border-b border-slate-800">Estado</th>
                            <th class="py-2 px-2 text-right border-b border-slate-800">Enlaces</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml || '<tr><td colspan="4" class="py-4 text-center text-slate-400">Sin empresas en este filtro.</td></tr>'}</tbody>
                </table>
            </div>`;
    },

    modalCoordDeliverableBatch(defaultDocKey = '', defaultClass = null) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const defs = (typeof DELIVERABLES_DEF !== 'undefined' && Array.isArray(DELIVERABLES_DEF)) ? DELIVERABLES_DEF.slice() : [];
        const phaseRank = { I: 1, II: 2, III: 3, IV: 4, V: 5 };
        defs.sort((a, b) => (phaseRank[a.phase] || 9) - (phaseRank[b.phase] || 9));
        const activeDocKey = (defaultDocKey && defs.some(d => d.key === defaultDocKey))
            ? defaultDocKey
            : (defs[0]?.key || '');
        const activeCls = String(defaultClass || this.currentClassFilter || 'ALL').toUpperCase();
        const docOptions = defs.map(d => `<option value="${this.escapeAttr(d.key)}" ${d.key === activeDocKey ? 'selected' : ''}>Fase ${this.escapeHTML(d.phase || '?')} · ${this.escapeHTML(d.subject || '')} — ${this.escapeHTML(d.shortName || d.name || d.key)}</option>`).join('');
        const clsOptions = [
            { k: 'ALL', l: 'Todas las clases (A–F)' },
            { k: 'A', l: 'Clase A' }, { k: 'B', l: 'Clase B' }, { k: 'C', l: 'Clase C' },
            { k: 'D', l: 'Clase D' }, { k: 'E', l: 'Clase E' }, { k: 'F', l: 'Clase F' },
            { k: 'TEST', l: 'Pruebas (TEST)' }
        ].map(c => `<option value="${c.k}" ${c.k === activeCls ? 'selected' : ''}>${c.l}</option>`).join('');
        const body = `
            <div class="space-y-3 font-sans">
                <p class="text-xs text-slate-300 leading-relaxed">Por seguridad de Google Drive, los documentos restringidos al colegio no se pueden fusionar en un único archivo desde el servidor. Desde aquí puedes generar un <strong>PDF índice recopilatorio (A4)</strong> con los enlaces directos o lanzar la <strong>descarga secuencial del lote</strong> usando tu sesión de Google.</p>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label class="block text-xs text-slate-300">
                        <span class="font-bold uppercase text-[10px] text-mars-cyan block mb-1">Entregable</span>
                        <select aria-label="Seleccionar entregable para lote PDF" id="coord-batch-doc-select" onchange="ui._refreshCoordDeliverableBatchPreview()" class="min-h-[44px] w-full bg-black border border-slate-700 text-white text-xs p-2 rounded outline-none focus:border-mars-cyan">${docOptions}</select>
                    </label>
                    <label class="block text-xs text-slate-300">
                        <span class="font-bold uppercase text-[10px] text-mars-cyan block mb-1">Clase</span>
                        <select aria-label="Filtrar clase para lote PDF" id="coord-batch-class-select" onchange="ui._refreshCoordDeliverableBatchPreview()" class="min-h-[44px] w-full bg-black border border-slate-700 text-white text-xs p-2 rounded outline-none focus:border-mars-cyan">${clsOptions}</select>
                    </label>
                </div>
                <div id="coord-batch-preview"></div>
            </div>`;
        const actions = `
            <button type="button" onclick="ui.exportDeliverableBatchIndexPDF()" class="min-h-[44px] bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black px-4 py-2 text-xs font-black uppercase rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('printer', 'w-4 h-4') : ''}<span>PDF Índice (A4)</span></button>
            <button type="button" onclick="ui.downloadDeliverableBatchPdfs()" class="min-h-[44px] bg-mars-green text-black hover:bg-white px-4 py-2 text-xs font-black uppercase rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4') : ''}<span>Descargar lote (PDFs)</span></button>`;
        this.showModal('Lote de Entregables · Coordinación', body, actions, 'max-w-3xl');
        this._refreshCoordDeliverableBatchPreview();
    },

    exportDeliverableBatchIndexPDF(docKeyArg = null, classFilterArg = null) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return false;
        const docKey = docKeyArg || document.getElementById('coord-batch-doc-select')?.value || '';
        const cls = classFilterArg || document.getElementById('coord-batch-class-select')?.value || this.currentClassFilter || 'ALL';
        const info = this._collectDeliverableBatchRows(docKey, cls);
        const docTitle = info.docDef ? `${info.docDef.name || info.docDef.shortName || info.docKey}` : info.docKey;
        const clsLabel = info.classFilter === 'ALL' ? 'Todas las clases (A–F)' : (info.classFilter === 'TEST' ? 'Pruebas (TEST)' : `Clase ${info.classFilter}`);
        const nowStr = new Date().toLocaleString('es-ES', { timeZone: 'Europe/Madrid' });
        const trs = info.rows.map(r => `
            <tr>
                <td>${this.escapeHTML(r.classGroup)}</td>
                <td><strong>${this.escapeHTML(r.name)}</strong></td>
                <td>${this.escapeHTML(r.hasFile ? String(r.status).replace(/_/g, ' ') : 'Sin entregar')}</td>
                <td>${r.hasFile ? `<a href="${this.escapeAttr(r.safeUrl)}" target="_blank" rel="noopener noreferrer">Abrir Drive</a> · <a href="${this.escapeAttr(r.pdfUrl)}" target="_blank" rel="noopener noreferrer">Descargar PDF</a>` : '—'}</td>
            </tr>`).join('');
        const htmlDoc = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Índice Lote · ${this.escapeHTML(docTitle)}</title>
            <style>
                @page{size:A4 portrait;margin:12mm;}
                *{-webkit-print-color-adjust:exact !important;print-color-adjust:exact !important;}
                tr{break-inside:avoid;page-break-inside:avoid;}
                body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0f172a;background:#fff;margin:20px;font-size:12px;}
                h1{font-size:18px;margin:0 0 4px;} .meta{color:#475569;margin-bottom:14px;}
                table{width:100%;border-collapse:collapse;} th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left;}
                th{background:#f1f5f9;text-transform:uppercase;font-size:10px;} a{color:#0369a1;text-decoration:none;font-weight:600;}
                .no-print{margin-bottom:12px;} @media print{.no-print{display:none;}}
            </style></head><body>
            <div class="no-print"><button onclick="window.print()" style="padding:8px 14px;font-weight:700;cursor:pointer;">Imprimir / Guardar PDF</button></div>
            <h1>Índice de Entregables: ${this.escapeHTML(docTitle)}</h1>
            <div class="meta">${this.escapeHTML(clsLabel)} · ${info.withFileCount}/${info.totalCount} entregables con enlace · Generado: ${this.escapeHTML(nowStr)} (Europe/Madrid)</div>
            <table><thead><tr><th>Clase</th><th>Startup</th><th>Estado</th><th>Enlaces directos</th></tr></thead><tbody>${trs}</tbody></table>
            </body></html>`;
        const win = typeof window !== 'undefined' && typeof window.open === 'function' ? window.open('', '_blank') : null;
        if (!win) {
            this.notify('El navegador bloqueó la ventana emergente. Permite popups para abrir el PDF índice.', 'warning');
            return false;
        }
        win.document.open();
        win.document.write(htmlDoc);
        win.document.close();
        try { win.opener = null; } catch (_e) {}
        return true;
    },

    downloadDeliverableBatchPdfs(docKeyArg = null, classFilterArg = null, confirmed = false) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return false;
        const docKey = docKeyArg || document.getElementById('coord-batch-doc-select')?.value || '';
        const cls = classFilterArg || document.getElementById('coord-batch-class-select')?.value || this.currentClassFilter || 'ALL';
        const info = this._collectDeliverableBatchRows(docKey, cls);
        const urls = info.rows.map(r => r.pdfUrl).filter(Boolean);
        if (urls.length === 0) {
            this.notify('No hay entregables con enlace Drive en este filtro.', 'warning');
            return false;
        }
        if (!confirmed && urls.length > 1) {
            const docLabel = info.docDef?.shortName || info.docDef?.name || info.docKey;
            return this.confirmAction(
                `Descargar lote (${urls.length} PDFs)`,
                `Se abrirán ${urls.length} descargas directas de "${docLabel}" usando tu sesión de Google.\n\nSi el navegador bloquea ventanas emergentes, permite los popups para este sitio y vuelve a pulsar.`,
                () => this.downloadDeliverableBatchPdfs(docKey, cls, true),
                'Sí, descargar lote',
                false
            );
        }
        if (typeof window !== 'undefined' && typeof window.open === 'function') {
            window.open(urls[0], '_blank', 'noopener,noreferrer');
            urls.slice(1).forEach((u, idx) => {
                setTimeout(() => {
                    try { window.open(u, '_blank', 'noopener,noreferrer'); } catch (_e) {}
                }, (idx + 1) * 450);
            });
        }
        this.notify(`Lanzada la descarga de ${urls.length} entregable(s).`, 'success');
        return true;
    },

    importRubricFromCsvFile(inputEl) {
        const file = inputEl?.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const text = String(reader.result || '');
            const ed = this._rubricEditorState;
            if (!ed) return;
            const parsed = this.parseRubricTsvText(text);
            if (parsed.length === 0) {
                this.notify('No se detectaron filas válidas en el CSV. Usa la plantilla oficial.', 'warning');
                inputEl.value = '';
                return;
            }
            ed.items = parsed;
            this._renderRubricEditorModalBody();
            this.notify(`✅ Cargadas ${parsed.length} fila(s) desde "${file.name}". Revisa y pulsa Guardar.`, 'success');
            inputEl.value = '';
        };
        reader.onerror = () => {
            this.notify('❌ No se pudo leer el archivo CSV.', 'error');
            inputEl.value = '';
        };
        reader.readAsText(file, 'UTF-8');
    },

    triggerCronogramaCsvUpload(docKey) {
        this._pendingCronogramaRubricDocKey = docKey;
        const inp = document.getElementById('cronograma-rubric-csv-input');
        if (inp) {
            inp.value = '';
            inp.click();
        }
    },

    handleCronogramaCsvUpload(inputEl) {
        const docKey = this._pendingCronogramaRubricDocKey;
        const file = inputEl?.files?.[0];
        if (!file || !docKey) return;
        const critInfo = typeof this.getCriterionForDocKey === 'function' ? this.getCriterionForDocKey(docKey) : null;
        if (!critInfo) {
            this.notify('Este entregable no tiene un criterio estructurado asignado.', 'warning');
            inputEl.value = '';
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            const parsed = this.parseRubricTsvText(String(reader.result || ''));
            if (parsed.length === 0) {
                this.notify('No se detectaron filas válidas en el CSV. Usa la plantilla oficial.', 'warning');
                inputEl.value = '';
                return;
            }
            this.openRubricEditorModal(critInfo.subject, critInfo.critId);
            if (this._rubricEditorState) {
                this._rubricEditorState.items = parsed;
                this._renderRubricEditorModalBody();
                this.notify(`✅ Cargadas ${parsed.length} fila(s) desde "${file.name}". Revisa y pulsa Guardar Rúbrica.`, 'success');
            }
            inputEl.value = '';
        };
        reader.onerror = () => {
            this.notify('❌ No se pudo leer el archivo CSV.', 'error');
            inputEl.value = '';
        };
        reader.readAsText(file, 'UTF-8');
    },

    _buildCriterionCorrectionData(cid, subject, critId) {
        const co = state.data?.companies?.[cid];
        const cfg = typeof RUBRIC_CONFIG !== 'undefined' ? RUBRIC_CONFIG[subject] : null;
        const critObj = cfg?.criteria?.find(c => c.id === critId);
        if (!co || !cfg || !critObj) return null;

        const gradeObj = co.grades?.[subject] || {};
        const rawScore = gradeObj.scores?.[critId];
        const hasScore = rawScore !== undefined && rawScore !== null && rawScore !== '' && Number.isFinite(Number(rawScore));
        const finalCritScore = hasScore ? Number(rawScore) : null;
        const snap = gradeObj.rubricBreakdowns?.[critId] || null;
        const rubric = this.getStructuredRubric ? this.getStructuredRubric(subject, critId) : null;
        const ts = Number(snap?.updatedAt || gradeObj.updatedAt || 0);
        const dateStr = ts > 0 ? new Date(ts).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Sin fecha';
        const grader = snap?.updatedBy || gradeObj.gradedBy || 'DOCENTE';
        const levelLabels = { l1: '0–5', l2: '5–7', l3: '7–9', l4: '9–10' };

        const rows = [];
        if (rubric && Array.isArray(rubric.items)) {
            rubric.items.forEach(item => {
                const itSnap = snap?.items?.[item.id] || null;
                const lvlKey = itSnap?.level || null;
                const itScore = (itSnap && itSnap.score !== undefined && itSnap.score !== null && itSnap.score !== '') ? Number(itSnap.score) : null;
                const isPts = this._isPointsRubricItem(item);
                const maxPts = this._getRubricItemMaxPoints(item);
                const customHit = (isPts && Array.isArray(item.customLevels) && lvlKey)
                    ? item.customLevels.find(cl => cl.key === lvlKey)
                    : null;
                const desc = customHit
                    ? (customHit.desc || '')
                    : (isPts ? (item.description || '') : (lvlKey ? (item.levels?.[lvlKey] || '') : ''));
                const displayPts = (isPts && itScore !== null) ? this._rubricScoreToDisplayPts(item, itScore) : null;
                rows.push({
                    title: item.title || 'Criterio',
                    weightLabel: item.isBonus ? `+${Number(item.bonusMaxPts || 1)} pt` : `${Number(item.weightPct || 0)}%`,
                    isBonus: Boolean(item.isBonus),
                    levelKey: lvlKey,
                    levelLabel: item.isBonus
                        ? (lvlKey ? 'Bonus' : '—')
                        : (customHit ? customHit.label : (isPts ? 'Puntos' : (lvlKey ? (levelLabels[lvlKey] || lvlKey) : 'Manual'))),
                    desc,
                    score: itScore,
                    displayScoreText: (isPts && displayPts !== null) ? `${displayPts.toFixed(2).replace('.', ',')} / ${maxPts.toFixed(2).replace('.', ',')} pt` : null
                });
            });
        } else if (snap && snap.items && typeof snap.items === 'object') {
            Object.entries(snap.items).forEach(([k, itSnap]) => {
                const lvlKey = itSnap?.level || null;
                rows.push({
                    title: k,
                    weightLabel: '—',
                    isBonus: false,
                    levelKey: lvlKey,
                    levelLabel: lvlKey ? (levelLabels[lvlKey] || lvlKey) : 'Manual',
                    desc: '',
                    score: (itSnap?.score !== undefined && itSnap?.score !== null) ? Number(itSnap.score) : null
                });
            });
        }

        const globalWeights = typeof this.getGlobalWeights === 'function' ? this.getGlobalWeights() : {};
        const subjWeightPct = Math.round(Number(globalWeights[subject] || 0) * 100);
        return {
            co,
            subject,
            cfg,
            critObj,
            critWeightPct: Number((Number(critObj.weight || 0) * 100).toFixed(1)),
            subjWeightPct,
            finalCritScore,
            feedback: gradeObj.feedback || '',
            grader,
            dateStr,
            rubricVersion: snap?.rubricVersion || rubric?.version || null,
            globalScale: Array.isArray(rubric?.globalScale) ? rubric.globalScale : null,
            rows
        };
    },

    openTeacherCorrectionModal(cid, subject, critId) {
        if (!state.user || !state.user.admin) return;
        const d = this._buildCriterionCorrectionData(cid, subject, critId);
        if (!d) return this.notify('No se encontró la corrección solicitada.', 'warning');

        const lvlBadgeCls = (lvlKey, isBonus) => {
            if (isBonus) return 'bg-amber-950/80 border-amber-500/60 text-amber-200';
            if (lvlKey === 'l4') return 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300';
            if (lvlKey === 'l3') return 'bg-cyan-950/80 border-cyan-500/60 text-cyan-300';
            if (lvlKey === 'l2') return 'bg-amber-950/80 border-amber-500/60 text-amber-300';
            if (lvlKey === 'l1') return 'bg-red-950/80 border-mars-magenta/60 text-red-300';
            return 'bg-slate-900 border-slate-600 text-slate-300';
        };

        const rowsHtml = d.rows.length > 0
            ? d.rows.map(r => `
                <div class="p-3 bg-slate-900/80 border ${r.isBonus ? 'border-amber-500/40' : 'border-slate-800'} rounded space-y-1">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-xs font-bold text-white">${this.escapeHTML(r.title)} <span class="text-[11px] font-mono text-mars-cyan">(${this.escapeHTML(r.weightLabel)})</span></span>
                        <span class="px-2 py-0.5 rounded border text-[11px] font-mono font-bold ${lvlBadgeCls(r.levelKey, r.isBonus)}">
                            ${this.escapeHTML(r.levelLabel)} · ${r.displayScoreText ? this.escapeHTML(r.displayScoreText) : (r.score !== null ? (r.isBonus ? `+${r.score.toFixed(2)} pt` : r.score.toFixed(2)) : '—')}
                        </span>
                    </div>
                    ${r.desc ? `<p class="text-[11px] text-slate-300 leading-snug">${this.escapeHTML(r.desc)}</p>` : ''}
                </div>`).join('')
            : `<div class="p-3 bg-slate-900/70 border border-slate-800 rounded text-xs text-slate-300 font-mono">Calificación numérica directa registrada sin desglose por subcriterios de rúbrica.</div>`;

        const body = `
        <div class="space-y-3 text-xs font-sans">
            <div class="p-3 bg-black border border-slate-800 rounded flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div class="text-sm font-orbitron font-black text-white uppercase">${this.escapeHTML(d.co.name || cid)} <span class="text-mars-yellow font-mono text-xs">· Clase ${this.escapeHTML(d.co.classGroup || 'A')}</span></div>
                    <div class="text-[11px] font-mono text-slate-400 mt-0.5">Corrector: <strong class="text-mars-cyan">${this.escapeHTML(d.grader)}</strong> · ${this.escapeHTML(d.dateStr)}${d.rubricVersion ? ` · Rúbrica v${Number(d.rubricVersion)}` : ''}</div>
                </div>
                <div class="text-right">
                    <div class="text-[10px] font-mono uppercase text-slate-400">Nota Criterio</div>
                    <div class="text-2xl font-orbitron font-black text-mars-green">${d.finalCritScore !== null ? d.finalCritScore.toFixed(2) : '—'} <span class="text-xs text-slate-400">/ 10</span></div>
                </div>
            </div>
            <div class="space-y-2 max-h-[45dvh] overflow-y-auto pr-1">${rowsHtml}</div>
            <div class="p-3 bg-slate-950 border border-slate-800 rounded">
                <div class="text-[10px] font-mono font-bold uppercase text-mars-cyan mb-1">Observaciones docentes</div>
                <div class="text-xs text-slate-200 whitespace-pre-wrap">${d.feedback ? this.escapeHTML(d.feedback) : '<span class="text-slate-500 italic">Sin observaciones registradas.</span>'}</div>
            </div>
            ${Array.isArray(d.globalScale) && d.globalScale.length > 0 ? `<div class="p-2.5 bg-slate-950 border border-slate-800 rounded text-[11px] font-sans text-slate-300"><strong class="text-mars-cyan font-mono uppercase text-[10px]">Escala de valoración global:</strong> ${d.globalScale.map(s => `<span class="font-mono text-white">${this.escapeHTML(s.label)}</span>: ${this.escapeHTML(s.text)}`).join(' · ')}</div>` : ''}
        </div>`;

        const actions = `
            <button type="button" onclick="ui.closeModal(); ui.openRubricGrader('${this.escapeJsArg(cid)}', '${this.escapeJsArg(subject)}', '${this.escapeJsArg(critId)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-800 border border-slate-600 text-slate-200 hover:border-mars-cyan hover:text-mars-cyan px-4 py-2 text-xs font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('target', 'w-4 h-4 shrink-0') : ''} Editar en Visor</button>
            <button type="button" onclick="ui.exportCriterionCorrectionPDF('${this.escapeJsArg(cid)}', '${this.escapeJsArg(subject)}', '${this.escapeJsArg(critId)}')" class="min-h-[44px] bg-emerald-500 text-black hover:bg-white px-5 py-2 text-xs font-black uppercase rounded">⬇️ Descargar PDF</button>`;

        this.showModal(`👁️ Corrección · ${this.escapeHTML(d.critObj.name)} (${this.escapeHTML(subject)})`, body, actions, 'max-w-3xl');
    },

    exportCriterionCorrectionPDF(cid, subject, critId) {
        if (!state.user || !state.user.admin) return;
        const d = this._buildCriterionCorrectionData(cid, subject, critId);
        if (!d) return this.notify('No se encontró la corrección para exportar.', 'warning');

        const win = window.open('', '_blank');
        if (!win) {
            return this.notify('Tu navegador bloqueó la ventana emergente del PDF. Permite pop-ups para este sitio.', 'warning');
        }

        const logoAbs = new URL('logo.jpg', window.location.href).href;
        const rowsHtml = d.rows.length > 0
            ? d.rows.map(r => `
                <tr${r.isBonus ? ' style="background:#fffbeb;"' : ''}>
                    <td>
                        <strong>${this.escapeHTML(r.title)}</strong>
                        ${r.desc ? `<br><span style="color:#475569;font-size:9.5pt;">${this.escapeHTML(r.desc)}</span>` : ''}
                    </td>
                    <td style="text-align:center;font-family:monospace;">${this.escapeHTML(r.weightLabel)}</td>
                    <td style="text-align:center;">${this.escapeHTML(r.levelLabel)}</td>
                    <td style="text-align:right;font-weight:700;font-family:monospace;">${r.displayScoreText ? this.escapeHTML(r.displayScoreText) : (r.score !== null ? (r.isBonus ? `+${r.score.toFixed(2)}` : r.score.toFixed(2)) : '—')}</td>
                </tr>`).join('')
            : `<tr>
                    <td><strong>${this.escapeHTML(d.critObj.name)}</strong><br><span style="color:#475569;font-size:9.5pt;">Evaluación numérica directa sin desglose de rúbrica estructurada.</span></td>
                    <td style="text-align:center;font-family:monospace;">${d.critWeightPct}%</td>
                    <td style="text-align:center;">Directa</td>
                    <td style="text-align:right;font-weight:700;font-family:monospace;">${d.finalCritScore !== null ? d.finalCritScore.toFixed(2) : '—'}</td>
                </tr>`;

        const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Corrección ${this.escapeHTML(d.co.name || cid)} — ${this.escapeHTML(d.critObj.name)}</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #0f172a; background: #fff; font-size: 10.5pt; line-height: 1.4; }
  .no-print { background: #0f172a; color: #fff; padding: 10px 16px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
  .no-print button { background: #10b981; color: #000; border: none; padding: 8px 14px; font-weight: 800; border-radius: 4px; cursor: pointer; font-size: 10pt; }
  .sheet { max-width: 190mm; margin: 0 auto; }
  .hdr { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 12px; gap: 12px; }
  .hdr-left { display: flex; align-items: center; gap: 10px; }
  .hdr-left img { width: 42px; height: 42px; object-fit: contain; border-radius: 4px; }
  .brand { font-size: 13pt; font-weight: 900; letter-spacing: 0.03em; }
  .sub { font-size: 9pt; color: #475569; }
  .score-box { border: 2px solid #0f172a; padding: 6px 12px; text-align: right; border-radius: 4px; min-width: 95px; }
  .score-box .lbl { font-size: 8pt; font-weight: 700; color: #475569; text-transform: uppercase; }
  .score-box .val { font-size: 16pt; font-weight: 900; color: #0369a1; font-family: monospace; }
  .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; background: #f8fafc; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 4px; margin-bottom: 12px; font-size: 9.5pt; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
  th { background: #f1f5f9; border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; font-size: 9pt; text-transform: uppercase; color: #334155; }
  td { border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top; }
  .obs { border: 1px solid #cbd5e1; background: #f8fafc; padding: 8px 10px; border-radius: 4px; font-size: 9.5pt; }
  @media print { .no-print { display: none !important; } }
</style>
</head>
<body>
  <div class="no-print">
    <span>Vista lista para imprimir o guardar como PDF (A4 fondo blanco)</span>
    <button onclick="window.print()">🖨️ Imprimir / Guardar PDF</button>
  </div>
  <div class="sheet">
    <div class="hdr">
      <div class="hdr-left">
        <img src="${this.escapeAttr(logoAbs)}" alt="Logo MARS-KET" onerror="this.style.display='none'">
        <div>
          <div class="brand">MARS-KET 2.0 · INFORME DE CORRECCIÓN</div>
          <div class="sub">Evaluación detallada por criterio y rúbrica oficial</div>
        </div>
      </div>
      <div class="score-box">
        <div class="lbl">Calificación</div>
        <div class="val">${d.finalCritScore !== null ? d.finalCritScore.toFixed(2) : '—'} / 10</div>
      </div>
    </div>
    <div class="meta">
      <div><strong>Startup:</strong> ${this.escapeHTML(d.co.name || cid)} (Clase ${this.escapeHTML(d.co.classGroup || 'A')})</div>
      <div><strong>Asignatura:</strong> ${this.escapeHTML(d.cfg.name || d.subject)} (${d.subjWeightPct}% global)</div>
      <div><strong>Criterio:</strong> ${this.escapeHTML(d.critObj.name)} (${d.critWeightPct}% asig.)</div>
      <div><strong>Corrector / Fecha:</strong> ${this.escapeHTML(d.grader)} · ${this.escapeHTML(d.dateStr)}</div>
    </div>
    <table>
      <thead>
        <tr>
          <th>Criterio de la Rúbrica</th>
          <th style="width:65px;text-align:center;">Peso</th>
          <th style="width:80px;text-align:center;">Nivel</th>
          <th style="width:65px;text-align:right;">Nota</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div class="obs">
      <strong>Observaciones del docente:</strong> ${d.feedback ? this.escapeHTML(d.feedback) : 'Sin observaciones adicionales.'}
    </div>
    ${Array.isArray(d.globalScale) && d.globalScale.length > 0 ? `<div class="obs" style="margin-top:8px;"><strong>Escala de valoración global:</strong> ${d.globalScale.map(s => `${this.escapeHTML(s.label)}: ${this.escapeHTML(s.text)}`).join(' | ')}</div>` : ''}
  </div>
  <script>window.addEventListener('load', () => { setTimeout(() => { try { window.print(); } catch(_) {} }, 250); });</script>
</body>
</html>`;
        win.document.open();
        win.document.write(html);
        win.document.close();
        try { win.opener = null; } catch (_e) {}
    },

    importRubricFromTsv() {
        const ed = this._rubricEditorState;
        const ta = document.getElementById('rubric-tsv-import');
        if (!ed || !ta) return;
        const parsed = this.parseRubricTsvText(ta.value);
        if (parsed.length === 0) {
            return this.notify('No se detectaron filas válidas (usa tabulador o ";" entre columnas).', 'warning');
        }
        ed.items = parsed;
        ed.globalScale = undefined;
        this._renderRubricEditorModalBody();
        this.notify(`✅ Cargadas ${parsed.length} fila(s) en el editor. Revisa y pulsa Guardar.`, 'success');
    },

    async saveRubricFromEditor() {
        const ed = this._rubricEditorState;
        if (!ed) return;
        let baseSum = 0;
        for (const it of ed.items) {
            if (!String(it.title || '').trim()) {
                return this.notify('Todos los criterios deben tener título.', 'error');
            }
            if (!it.isBonus) baseSum += Number(it.weightPct || 0);
        }
        if (Math.abs(baseSum - 100) > 0.01) {
            return this.notify(`Los criterios base suman ${Math.round(baseSum * 10) / 10}%. Deben sumar exactamente 100%.`, 'error');
        }
        if (this.acquireActionLock && !this.acquireActionLock('save-rubric-editor', 2000)) return;

        const normalizedItems = JSON.parse(JSON.stringify(ed.items)).map(it => {
            if (!it.isBonus && it.inputMode === 'points') {
                const oldMax = Number(it.maxPoints || 0);
                const newMax = Math.round((Number(it.weightPct || 0) * 10 + Number.EPSILON)) / 100;
                it.maxPoints = newMax;
                if (oldMax > 0 && Math.abs(newMax - oldMax) > 0.001) {
                    if (Array.isArray(it.customLevels)) {
                        it.customLevels.forEach(cl => {
                            cl.pts = Math.round(((Number(cl.pts || 0) / oldMax) * newMax + Number.EPSILON) * 100) / 100;
                        });
                    }
                    if (Array.isArray(it.quickPoints)) {
                        delete it.quickPoints;
                    }
                }
            }
            return it;
        });

        const rKey = `${ed.subject}:${ed.critId}`;
        const prev = state.data?.config?.structuredRubrics?.[rKey];
        const nextVersion = prev ? (Number(prev.version || 1) + 1) : 1;
        const now = Date.now();
        const rubricPayload = {
            subject: ed.subject,
            critId: ed.critId,
            version: nextVersion,
            title: ed.title,
            ...(Array.isArray(ed.globalScale) ? { globalScale: JSON.parse(JSON.stringify(ed.globalScale)) } : {}),
            items: normalizedItems
        };

        state.pausePolling = true;
        try {
            const token = state.user?.authToken || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('marsket_token') : '') || '';
            let savedAtomic = false;
            let fallbackNeeded = false;
            try {
                const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/config/structured-rubric', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Marsket-Auth': token
                    },
                    body: JSON.stringify(rubricPayload)
                });
                const json = await res.json().catch(() => null);
                if (res.ok && json && (json.ok || json.success) && json.rubric) {
                    state.data.config = state.data.config || {};
                    state.data.config.structuredRubrics = state.data.config.structuredRubrics || {};
                    state.data.config.structuredRubrics[rKey] = json.rubric;
                    state.data.config.updatedAt = json.configUpdatedAt || now;
                    state.applyPartialServerVersion(json.version, json.sharedUpdatedAt);
                    state.saveLocalOnly();
                    savedAtomic = true;
                } else if (res.status === 404) {
                    fallbackNeeded = true;
                } else {
                    const errMsg = (json && (json.message || json.error)) || `HTTP ${res.status}`;
                    this.notify(`❌ No se pudo guardar la rúbrica en el servidor: ${errMsg}`, 'error');
                    return;
                }
            } catch (netErr) {
                fallbackNeeded = true;
            }

            if (fallbackNeeded && !savedAtomic) {
                state.data.config = state.data.config || {};
                state.data.config.structuredRubrics = state.data.config.structuredRubrics || {};
                state.data.config.structuredRubrics[rKey] = {
                    version: nextVersion,
                    title: ed.title,
                    updatedAt: now,
                    updatedBy: state.user?.role || 'DOCENTE',
                    ...(Array.isArray(ed.globalScale) ? { globalScale: JSON.parse(JSON.stringify(ed.globalScale)) } : {}),
                    items: normalizedItems
                };
                state.data.config.updatedAt = now;
                state.saveLocalOnly();
                const pushed = await state.pushToCloud(false);
                if (!pushed) {
                    this.notify('⚠️ Rúbrica guardada solo en local (servidor no alcanzable).', 'warning');
                    this.closeModal();
                    this._rubricEditorState = null;
                    return;
                }
            }

            const finalVer = state.data?.config?.structuredRubrics?.[rKey]?.version || nextVersion;
            this.closeModal();
            this._rubricEditorState = null;
            this.notify(`💾 Rúbrica v${finalVer} guardada y confirmada en el servidor.`, 'success');
        } catch (e) {
            console.error('Error al guardar rúbrica estructurada:', e);
            this.notify('❌ Error inesperado al guardar rúbrica.', 'error');
        } finally {
            if (this._rubricGraderState) {
                this.renderRubricGraderOverlay();
            } else {
                state.pausePolling = false;
                this.render();
            }
        }
    },

    _getDefaultAdminPeerEvalPhase() {
        const cfgPh = String(state.data?.config?.peerEvalPhase || 'OFF').trim().toUpperCase();
        if (['I', 'II', 'III', 'IV'].includes(cfgPh)) return cfgPh;
        const curPh = typeof this.getCurrentPhaseKey === 'function' ? String(this.getCurrentPhaseKey() || 'I').trim().toUpperCase() : 'I';
        return ['I', 'II', 'III', 'IV'].includes(curPh) ? curPh : 'I';
    },

    setAdminPeerEvalPhaseView(phase) {
        const ph = String(phase || 'I').trim().toUpperCase();
        if (!['I', 'II', 'III', 'IV'].includes(ph)) return;
        this._adminPeerEvalPhase = ph;
        this.render();
        this.loadAdminPeerEvalReport(ph, false);
    },

    async loadAdminPeerEvalReport(phase = null, force = false) {
        if (!state.user?.admin || typeof state.fetchPeerEvalReport !== 'function') return;
        const ph = String(phase || this._adminPeerEvalPhase || this._getDefaultAdminPeerEvalPhase()).trim().toUpperCase();
        if (!['I', 'II', 'III', 'IV'].includes(ph)) return;
        this._peerEvalReportCache = this._peerEvalReportCache || {};
        this._peerEvalReportLoading = this._peerEvalReportLoading || {};
        this._peerEvalReportError = this._peerEvalReportError || {};
        if (!force && this._peerEvalReportCache[ph]) return;
        if (this._peerEvalReportLoading[ph]) return;
        const myEpoch = state._sessionEpoch;
        this._peerEvalReportLoading[ph] = true;
        delete this._peerEvalReportError[ph];
        if (force) this.render();
        try {
            const res = await state.fetchPeerEvalReport(ph);
            if (state._sessionEpoch !== myEpoch || !state.user?.admin) return;
            this._peerEvalReportCache = this._peerEvalReportCache || {};
            this._peerEvalReportError = this._peerEvalReportError || {};
            const rep = res && res.ok ? (res.report || res.data || null) : null;
            if (rep && rep.ok) {
                this._peerEvalReportCache[ph] = rep;
                delete this._peerEvalReportError[ph];
            } else {
                const errMsg = res?.error || 'No se pudo cargar el informe de coevaluación.';
                this._peerEvalReportError[ph] = errMsg;
                if (force) {
                    this.notify(`⚠️ ${errMsg}`, 'warning');
                }
            }
        } catch (e) {
            if (state._sessionEpoch !== myEpoch || !state.user?.admin) return;
            this._peerEvalReportError = this._peerEvalReportError || {};
            this._peerEvalReportError[ph] = 'Error de red al consultar el informe de coevaluación.';
            if (force) {
                this.notify('⚠️ Error de red al consultar el informe de coevaluación.', 'warning');
            }
        } finally {
            if (state._sessionEpoch === myEpoch && this._peerEvalReportLoading) {
                this._peerEvalReportLoading[ph] = false;
            }
            if (state._sessionEpoch === myEpoch && state.user?.admin && this.current === 'admin' && this.adminTab === 'peer_eval') {
                this.render();
            }
        }
    },

    async setPeerEvalPhaseCoord(nextPhase = null) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const sel = document.getElementById('coord-peer-eval-phase-select');
        const rawPh = nextPhase !== null ? nextPhase : (sel ? sel.value : 'OFF');
        const phase = ['OFF', 'I', 'II', 'III', 'IV'].includes(String(rawPh || 'OFF').trim().toUpperCase())
            ? String(rawPh).trim().toUpperCase()
            : 'OFF';
        if (this.acquireActionLock && !this.acquireActionLock('coord-peer-eval-phase', 1500)) return;
        const token = state.user?.authToken || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('marsket_token') : '') || '';
        try {
            const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/config/update', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Marsket-Auth': token
                },
                body: JSON.stringify({ peerEvalPhase: phase })
            });
            const json = await res.json().catch(() => null);
            if (!res.ok || !json || !json.ok) {
                return this.notify(`❌ ${(json && (json.message || json.error)) || `HTTP ${res.status}`}`, 'error');
            }
            state.data.config = state.data.config || {};
            state.data.config.peerEvalPhase = json.config?.peerEvalPhase || phase;
            state.data.config.peerEvalPhaseUpdatedAt = json.config?.peerEvalPhaseUpdatedAt || Date.now();
            if (typeof state.applyPartialServerVersion === 'function') {
                state.applyPartialServerVersion(json.version, json.sharedUpdatedAt);
            }
            state.saveLocalOnly();
            if (phase !== 'OFF') {
                this._adminPeerEvalPhase = phase;
                this.loadAdminPeerEvalReport(phase, true);
            }
            this.notify(phase === 'OFF' ? '🔒 Coevaluación cerrada para el alumnado.' : `🚦 Coevaluación de Fase ${phase} abierta para todo el alumnado.`, 'success');
            this.render();
        } catch (e) {
            this.notify('❌ Error de red al actualizar el estado de coevaluación.', 'error');
        }
    },

    confirmReopenPeerEvalRole(companyId, phase, raterRole) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const co = state.data?.companies?.[companyId];
        const coName = co?.name || companyId;
        const roleDisp = this.getDeptDisplayName ? this.getDeptDisplayName(raterRole) : raterRole;
        const doReopen = async () => {
            if (this.acquireActionLock && !this.acquireActionLock(`reopen-peer-${companyId}-${phase}-${raterRole}`, 2000)) return;
            const res = await state.reopenPeerEvalRole(companyId, phase, raterRole);
            if (res && res.ok) {
                this.notify(`🔓 Envío de ${roleDisp} (${coName} · Fase ${phase}) reabierto.`, 'success');
                await this.loadAdminPeerEvalReport(phase, true);
            } else {
                this.notify(`❌ ${res?.error || 'No se pudo reabrir el envío.'}`, 'error');
            }
        };
        if (typeof this.confirmAction === 'function') {
            return this.confirmAction(
                '🔓 Reabrir coevaluación de un puesto',
                `Se borrará el envío de ${roleDisp} en ${coName} (Fase ${phase}) para que pueda volver a enviarlo si se equivocó al pulsar.\n¿Confirmas?`,
                doReopen,
                'Sí, Reabrir puesto'
            );
        }
        return doReopen();
    },

    exportPeerEvalCSV() {
        if (!state.user?.admin) return;
        const ph = this._adminPeerEvalPhase || this._getDefaultAdminPeerEvalPhase();
        const report = this._peerEvalReportCache?.[ph];
        if (!report || !report.companies) {
            return this.notify('Primero carga los datos de la fase antes de exportar CSV.', 'warning');
        }
        const esc = (v) => (typeof this.escapeCSVCell === 'function')
            ? this.escapeCSVCell(v)
            : `"${String(v ?? '').replace(/"/g, '""')}"`;
        const isCoord = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD'));
        const allCos = state.data?.companies || {};
        const visibleCids = Object.keys(allCos).filter(cid => {
            const co = allCos[cid];
            if (!co) return false;
            const isT = Boolean(co.isTestCompany || co.classGroup === 'TEST');
            if (!isCoord && isT) return false;
            return this.matchesClassFilter ? this.matchesClassFilter(co, this.currentClassFilter || 'ALL') : true;
        }).sort((a, b) => {
            const ca = allCos[a];
            const cb = allCos[b];
            const cmp = String(ca.classGroup || '').localeCompare(String(cb.classGroup || ''));
            return cmp !== 0 ? cmp : String(ca.name || a).localeCompare(String(cb.name || b));
        });

        const roleCols = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR'];
        const headers = [
            'Fase', 'Clase', 'Startup', 'ID', 'Participacion',
            ...roleCols.flatMap(r => [`${r}_MediaRobusta`, `${r}_Auto`, `${r}_MVP`, `${r}_Rojos`]),
            'Alertas_2_Rojos', 'Senales_Orientativas'
        ];
        const rows = [headers.map(esc).join(';')];
        const reasonLabels = { PUNTUALIDAD: 'Plazos', CALIDAD: 'Calidad', APOYO: 'Apoyo' };

        visibleCids.forEach(cid => {
            const co = allCos[cid];
            const entry = report.companies[cid] || null;
            const expectedN = entry ? Number(entry.expectedCount || 5) : 5;
            const subN = entry ? Number(entry.submittedCount || 0) : 0;
            const roleVals = roleCols.flatMap(r => {
                const rm = entry?.roles?.[r];
                if (!rm) return ['--', '--', '0', '0'];
                const meanStr = (rm.robustPeerMean !== null && rm.robustPeerMean !== undefined)
                    ? String(rm.robustPeerMean).replace('.', ',')
                    : (rm.vacantCount > 0 ? 'Vacante' : '--');
                const selfStr = (rm.selfScore !== null && rm.selfScore !== undefined) ? String(rm.selfScore) : '--';
                return [meanStr, selfStr, String(rm.mvpVotes || 0), String(rm.redPeerCount || 0)];
            });
            const redRoles = Array.isArray(entry?.redAlertRoles) ? entry.redAlertRoles.join(', ') : '';
            const signals = [];
            if (Array.isArray(entry?.selfGapAlerts)) {
                entry.selfGapAlerts.forEach(a => signals.push(`${a.type === 'HIGH_GAP' ? 'Brecha alta' : 'Modesto'}:${a.role}`));
            }
            if (Array.isArray(entry?.outlierRaters)) {
                entry.outlierRaters.forEach(o => signals.push(`Emisor atipico:${o.raterRole}`));
            }
            if (entry?.silencePact) {
                signals.push('Revisar pacto de silencio');
            }
            roleCols.forEach(r => {
                const topR = entry?.roles?.[r]?.topReason;
                if (topR && reasonLabels[topR]) {
                    signals.push(`Motivo ${r}:${reasonLabels[topR]}`);
                }
            });
            rows.push([
                `Fase ${ph}`,
                co.classGroup || 'A',
                co.name || cid,
                cid,
                `${subN}/${expectedN}`,
                ...roleVals,
                redRoles,
                signals.join(' | ')
            ].map(esc).join(';'));
        });

        const csvContent = '\uFEFF' + rows.join('\r\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `marsket_coevaluacion_fase_${ph}_${(this.currentClassFilter || 'ALL')}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.notify(`📊 CSV de coevaluación Fase ${ph} descargado (${visibleCids.length} startups).`, 'success');
    },

    renderAdminPeerEval() {
        if (!state.user?.admin) return '';
        const isCoord = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD'));
        const activeCfgPhase = ['I', 'II', 'III', 'IV'].includes(String(state.data?.config?.peerEvalPhase || 'OFF').trim().toUpperCase())
            ? String(state.data.config.peerEvalPhase).trim().toUpperCase()
            : 'OFF';
        const selectedPhase = ['I', 'II', 'III', 'IV'].includes(String(this._adminPeerEvalPhase || '').toUpperCase())
            ? String(this._adminPeerEvalPhase).toUpperCase()
            : this._getDefaultAdminPeerEvalPhase();
        this._adminPeerEvalPhase = selectedPhase;

        this._peerEvalReportCache = this._peerEvalReportCache || {};
        this._peerEvalReportLoading = this._peerEvalReportLoading || {};
        this._peerEvalReportError = this._peerEvalReportError || {};
        const report = this._peerEvalReportCache[selectedPhase] || null;
        const isLoading = Boolean(this._peerEvalReportLoading[selectedPhase]);
        const reportError = this._peerEvalReportError[selectedPhase] || '';

        if (!report && !isLoading && !reportError) {
            setTimeout(() => this.loadAdminPeerEvalReport(selectedPhase, false), 0);
        }

        const allCos = state.data?.companies || {};
        const visibleCids = Object.keys(allCos).filter(cid => {
            const co = allCos[cid];
            if (!co) return false;
            const isT = Boolean(co.isTestCompany || co.classGroup === 'TEST');
            if (!isCoord && isT) return false;
            return this.matchesClassFilter ? this.matchesClassFilter(co, this.currentClassFilter || 'ALL') : true;
        }).sort((a, b) => {
            const ca = allCos[a];
            const cb = allCos[b];
            const cmp = String(ca.classGroup || '').localeCompare(String(cb.classGroup || ''));
            return cmp !== 0 ? cmp : String(ca.name || a).localeCompare(String(cb.name || b));
        });

        let totalSubmittedRoles = 0;
        let totalExpectedRoles = 0;
        let redAlertCompanies = 0;
        let trizSignalCompanies = 0;
        visibleCids.forEach(cid => {
            const entry = report?.companies?.[cid];
            if (!entry) {
                totalExpectedRoles += (allCos[cid]?.hasActiveAuxiliar ? 6 : 5);
                return;
            }
            totalSubmittedRoles += Number(entry.submittedCount || 0);
            totalExpectedRoles += Number(entry.expectedCount || 5);
            if (Array.isArray(entry.redAlertRoles) && entry.redAlertRoles.length > 0) redAlertCompanies++;
            if ((Array.isArray(entry.selfGapAlerts) && entry.selfGapAlerts.length > 0)
                || (Array.isArray(entry.outlierRaters) && entry.outlierRaters.length > 0)
                || entry.silencePact) {
                trizSignalCompanies++;
            }
        });

        const roleHeaders = [
            { key: 'CEO', short: '👑 CEO' },
            { key: 'TECNICO', short: '🛠️ Téc.' },
            { key: 'FINANZAS', short: '💰 Fin.' },
            { key: 'MARKETING', short: '📢 Mkt.' },
            { key: 'OPERACIONES_IA', short: '📦 Ops.' },
            { key: 'AUXILIAR', short: '🤝 Aux.' }
        ];
        const reasonShort = { PUNTUALIDAD: 'Plazos', CALIDAD: 'Calidad', APOYO: 'Apoyo' };

        const coordControlHtml = isCoord ? `
        <div class="terminal-border bg-slate-950/90 border border-mars-cyan/40 p-3.5 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="space-y-0.5 min-w-0">
                <div class="text-xs font-orbitron font-bold text-mars-cyan uppercase">🎛️ Control de Apertura (Solo Coordinación)</div>
                <p class="text-[11px] text-slate-300 font-sans">Estado actual en aula: <strong class="${activeCfgPhase === 'OFF' ? 'text-slate-300' : 'text-mars-green'}">${activeCfgPhase === 'OFF' ? '🔒 Cerrada (OFF)' : `🟢 Abierta · Fase ${this.escapeHTML(activeCfgPhase)}`}</strong></p>
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
                <select id="coord-peer-eval-phase-select" aria-label="Fase activa de coevaluación" class="min-h-[44px] bg-slate-900 border border-slate-600 rounded px-3 py-2 text-base sm:text-xs font-mono text-white">
                    <option value="OFF" ${activeCfgPhase === 'OFF' ? 'selected' : ''}>🔒 Cerrada (OFF)</option>
                    <option value="I" ${activeCfgPhase === 'I' ? 'selected' : ''}>🟢 Abrir Fase I</option>
                    <option value="II" ${activeCfgPhase === 'II' ? 'selected' : ''}>🟢 Abrir Fase II</option>
                    <option value="III" ${activeCfgPhase === 'III' ? 'selected' : ''}>🟢 Abrir Fase III</option>
                    <option value="IV" ${activeCfgPhase === 'IV' ? 'selected' : ''}>🟢 Abrir Fase IV</option>
                </select>
                <button type="button" onclick="ui.setPeerEvalPhaseCoord()" class="min-h-[44px] px-4 py-2 rounded bg-mars-cyan text-black hover:bg-white text-xs font-black uppercase transition-colors">
                    Aplicar
                </button>
            </div>
        </div>` : '';

        const phaseButtonsHtml = ['I', 'II', 'III', 'IV'].map(ph => {
            const isSel = (selectedPhase === ph);
            const isLive = (activeCfgPhase === ph);
            return `<button type="button" onclick="ui.setAdminPeerEvalPhaseView('${ph}')" class="shrink-0 whitespace-nowrap min-h-[44px] px-3.5 py-2 rounded border text-xs font-bold uppercase transition-colors flex items-center gap-1.5 ${isSel ? 'bg-mars-cyan text-black border-mars-cyan' : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-mars-cyan'}">
                <span>Fase ${ph}</span>
                ${isLive ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono font-black ${isSel ? 'bg-black text-mars-green' : 'bg-emerald-500 text-black'}">ABIERTA</span>` : ''}
            </button>`;
        }).join('');

        const tableRowsHtml = visibleCids.map(cid => {
            const co = allCos[cid];
            const entry = report?.companies?.[cid] || null;
            const subCount = entry ? Number(entry.submittedCount || 0) : 0;
            const expCount = entry ? Number(entry.expectedCount || (co.hasActiveAuxiliar ? 6 : 5)) : (co.hasActiveAuxiliar ? 6 : 5);
            const hasRedAlert = Boolean(entry && Array.isArray(entry.redAlertRoles) && entry.redAlertRoles.length > 0);
            const submittedRaters = Array.isArray(entry?.submittedRaters) ? entry.submittedRaters : [];

            const roleCellsHtml = roleHeaders.map(rh => {
                const rm = entry?.roles?.[rh.key];
                if (!rm) {
                    return `<td class="px-2.5 py-2.5 text-center text-[11px] font-mono text-slate-600">${rh.key === 'AUXILIAR' ? '—' : '--'}</td>`;
                }
                const mean = rm.robustPeerMean;
                const hasMean = (mean !== null && mean !== undefined);
                const isRed2 = Number(rm.redPeerCount || 0) >= 2;
                let pillCls = 'bg-slate-900 border-slate-700 text-slate-400';
                let dot = '⬜';
                if (hasMean) {
                    if (mean >= 2.5) {
                        pillCls = 'bg-emerald-950/60 border-emerald-500/60 text-emerald-200';
                        dot = '🟢';
                    } else if (mean >= 1.75) {
                        pillCls = 'bg-amber-950/60 border-amber-400/60 text-amber-200';
                        dot = '🟡';
                    } else {
                        pillCls = 'bg-red-950/70 border-red-500 text-red-200';
                        dot = '🔴';
                    }
                }
                const mainVal = hasMean
                    ? `${dot} ${Number(mean).toFixed(1).replace('.', ',')}`
                    : (Number(rm.vacantCount || 0) > 0 ? '⬜ Vac.' : '--');
                const subParts = [];
                if (rm.selfScore !== null && rm.selfScore !== undefined) subParts.push(`Auto:${rm.selfScore}`);
                if (Number(rm.mvpVotes || 0) > 0) subParts.push(`⭐${rm.mvpVotes}`);
                if (isRed2) subParts.push(`🚨${rm.redPeerCount}R`);
                const reasonTag = (rm.topReason && reasonShort[rm.topReason]) ? reasonShort[rm.topReason] : '';

                return `
                <td class="px-2 py-2 text-center align-top">
                    <div class="inline-flex flex-col items-center gap-0.5 w-20 px-2 py-1 rounded border ${pillCls} ${isRed2 ? 'ring-1 ring-red-500/60' : ''}">
                        <span class="text-xs font-mono font-bold whitespace-nowrap">${mainVal}</span>
                        ${subParts.length ? `<span class="text-[10px] font-mono opacity-90 whitespace-nowrap">${this.escapeHTML(subParts.join(' · '))}</span>` : ''}
                        ${reasonTag ? `<span class="text-[10px] font-sans text-amber-300">${this.escapeHTML(reasonTag)}</span>` : ''}
                    </div>
                </td>`;
            }).join('');

            const badges = [];
            if (hasRedAlert) {
                entry.redAlertRoles.forEach(r => {
                    badges.push(`<span class="inline-block px-2 py-0.5 rounded text-[10px] font-mono font-black bg-red-950/80 border border-red-500 text-red-200">🚨 ≥2 rojos: ${this.escapeHTML(r)}</span>`);
                });
            }
            if (Array.isArray(entry?.selfGapAlerts)) {
                entry.selfGapAlerts.forEach(a => {
                    if (a.type === 'HIGH_GAP') {
                        badges.push(`<span class="inline-block px-2 py-0.5 rounded text-[10px] font-mono bg-amber-950/70 border border-amber-400/60 text-amber-200" title="Autoevaluación muy superior a la media del equipo">🪞 Brecha alta: ${this.escapeHTML(a.role)}</span>`);
                    } else {
                        badges.push(`<span class="inline-block px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950/70 border border-mars-cyan/50 text-cyan-200" title="Se puntúa por debajo de lo que le valora su equipo">💎 Modesto: ${this.escapeHTML(a.role)}</span>`);
                    }
                });
            }
            if (Array.isArray(entry?.outlierRaters)) {
                entry.outlierRaters.forEach(o => {
                    badges.push(`<span class="inline-block px-2 py-0.5 rounded text-[10px] font-mono bg-amber-950/60 border border-amber-500/50 text-amber-300" title="Emisor atípico: sus notas se han ponderado al 50% en la media robusta">⚠️ Atípico: ${this.escapeHTML(o.raterRole)}</span>`);
                });
            }
            if (entry?.silencePact) {
                badges.push(`<span class="inline-block px-2 py-0.5 rounded text-[10px] font-mono bg-slate-900 border border-slate-500 text-slate-200" title="Todos 🟢 pero hay avisos HR pendientes, entregas retrasadas o un socio sin accesos puntuado 3">🤝 Revisar pacto silencio</span>`);
            }

            const reopenHtml = (isCoord && submittedRaters.length > 0) ? `
            <details class="mt-1.5">
                <summary class="min-h-[44px] flex items-center gap-2 text-[11px] font-mono text-mars-cyan cursor-pointer select-none hover:underline">${typeof marsIcon === 'function' ? marsIcon('unlock', 'w-4 h-4 shrink-0') : ''} Reabrir puesto (${submittedRaters.length})</summary>
                <div class="flex flex-wrap gap-1 mt-1">
                    ${submittedRaters.map(rr => `<button type="button" onclick="ui.confirmReopenPeerEvalRole('${this.escapeJsArg(cid)}', '${this.escapeJsArg(selectedPhase)}', '${this.escapeJsArg(rr)}')" class="min-h-[44px] px-2 py-1 rounded bg-slate-900 border border-slate-700 hover:border-amber-400 text-[10px] font-mono text-slate-200">${this.escapeHTML(rr)} ↺</button>`).join('')}
                </div>
            </details>` : '';

            return `
            <tr class="border-b border-slate-800/90 hover:bg-slate-900/50 ${hasRedAlert ? 'bg-red-950/20' : ''}">
                <td class="px-3 py-2.5 align-top sticky left-0 z-10 bg-slate-950 border-r border-mars-border/60 max-w-[140px] sm:max-w-[200px]">
                    <div class="font-bold text-xs text-white truncate" title="${this.escapeAttr(co.name || cid)}">${this.escapeHTML(co.name || cid)}</div>
                    <div class="text-[10px] font-mono text-slate-400 truncate">Clase ${this.escapeHTML(co.classGroup || 'A')} · ${this.escapeHTML(cid)}</div>
                    ${reopenHtml}
                </td>
                <td class="px-2.5 py-2.5 text-center align-top font-mono text-xs ${subCount >= expCount ? 'text-mars-green font-bold' : (subCount > 0 ? 'text-amber-300' : 'text-slate-500')}">
                    ${subCount}/${expCount}
                </td>
                ${roleCellsHtml}
                <td class="px-3 py-2.5 align-top min-w-[200px]">
                    <div class="flex flex-wrap gap-1">
                        ${badges.length > 0 ? badges.join('') : (subCount > 0 ? '<span class="text-[11px] font-mono text-emerald-300">✅ Sin incidencias</span>' : '<span class="text-[11px] font-mono text-slate-500">Sin envíos aún</span>')}
                    </div>
                </td>
            </tr>`;
        }).join('');

        return `
        <div class="space-y-4">
            <div class="terminal-border bg-mars-card p-4 border-t-4 border-t-mars-cyan space-y-3">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <h3 class="font-orbitron text-mars-cyan text-sm sm:text-base font-bold uppercase tracking-wide flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('traffic-light', 'w-4 h-4 shrink-0') : ''}<span>Coevaluación de Equipo · Mapa de Calor</span></h3>
                        <p class="text-xs text-slate-300 font-sans mt-0.5">Herramienta <strong>orientativa de tutoría</strong> (Zero-Text · confidencial). <strong>No modifica automáticamente el Acta ni el IGE.</strong></p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <button type="button" onclick="ui.loadAdminPeerEvalReport('${this.escapeJsArg(selectedPhase)}', true)" class="min-h-[44px] px-3 py-2 rounded bg-slate-900 border border-slate-700 hover:border-mars-cyan text-xs font-bold text-slate-200">
                            🔄 Actualizar
                        </button>
                        <button type="button" onclick="ui.exportPeerEvalCSV()" class="min-h-[44px] px-3.5 py-2 rounded bg-mars-green text-black hover:bg-white text-xs font-black uppercase">
                            📊 Exportar CSV
                        </button>
                    </div>
                </div>

                ${coordControlHtml}

                <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible items-center gap-2 pt-1">
                    ${phaseButtonsHtml}
                </div>
            </div>

            <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div class="terminal-border bg-mars-card p-3">
                    <div class="text-[10px] font-mono uppercase text-slate-400">Startups en vista</div>
                    <div class="text-lg font-orbitron font-black text-white mt-0.5">${visibleCids.length}</div>
                </div>
                <div class="terminal-border bg-mars-card p-3">
                    <div class="text-[10px] font-mono uppercase text-slate-400">Participación F-${this.escapeHTML(selectedPhase)}</div>
                    <div class="text-lg font-orbitron font-black text-mars-cyan mt-0.5">${totalSubmittedRoles}/${totalExpectedRoles}</div>
                </div>
                <div class="terminal-border bg-mars-card p-3">
                    <div class="text-[10px] font-mono uppercase text-slate-400">Alertas 🚨 ≥2 rojos</div>
                    <div class="text-lg font-orbitron font-black ${redAlertCompanies > 0 ? 'text-red-400' : 'text-mars-green'} mt-0.5">${redAlertCompanies}</div>
                </div>
                <div class="terminal-border bg-mars-card p-3">
                    <div class="text-[10px] font-mono uppercase text-slate-400">Señales tutoría (TRIZ)</div>
                    <div class="text-lg font-orbitron font-black ${trizSignalCompanies > 0 ? 'text-amber-300' : 'text-slate-300'} mt-0.5">${trizSignalCompanies}</div>
                </div>
            </div>

            <div class="terminal-border bg-mars-card overflow-hidden">
                ${isLoading && !report ? `
                    <div class="p-8 text-center text-xs font-mono text-mars-cyan">⏳ Cargando mapa de calor de Fase ${this.escapeHTML(selectedPhase)}...</div>
                ` : (reportError && !report ? `
                    <div class="p-6 text-center space-y-3">
                        <div class="text-xs font-mono text-red-300">⚠️ ${this.escapeHTML(reportError)}</div>
                        <button type="button" onclick="ui.loadAdminPeerEvalReport('${this.escapeJsArg(selectedPhase)}', true)" class="min-h-[44px] px-4 py-2 rounded bg-slate-900 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-bold uppercase">
                            🔄 Reintentar
                        </button>
                    </div>
                ` : (visibleCids.length === 0 ? `
                    <div class="p-6 text-center text-xs text-slate-400">No hay startups en el filtro de clase actual.</div>
                ` : `
                    <div class="table-responsive-container overflow-x-auto overflow-y-auto max-h-[70dvh]">
                        <table class="w-full text-left border-separate border-spacing-0">
                            <thead class="sticky top-0 z-20 bg-slate-950 text-[11px] font-mono uppercase text-slate-300">
                                <tr>
                                    <th class="px-3 py-2.5 sticky top-0 left-0 z-30 bg-slate-950 border-r border-b border-mars-border/60">Startup</th>
                                    <th class="px-2.5 py-2.5 text-center sticky top-0 z-20 bg-slate-950 border-b border-mars-border">Part.</th>
                                    ${roleHeaders.map(rh => `<th class="px-2 py-2.5 text-center whitespace-nowrap sticky top-0 z-20 bg-slate-950 border-b border-mars-border">${rh.short}</th>`).join('')}
                                    <th class="px-3 py-2.5 sticky top-0 z-20 bg-slate-950 border-b border-mars-border">Diagnóstico orientativo</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${tableRowsHtml}
                            </tbody>
                        </table>
                    </div>
                `))}
            </div>
        </div>`;
    }
});
