// js/ui-orbita.js
// --- PERIÓDICO ESCOLAR «ÓRBITA.» (EDICIÓN DIGITAL, HEMEROTECA, TOP 10, BORRADORES Y TELETIPO) ---

Object.assign(ui, {
    getOrbitaIcon(key) {
        if (typeof ORBITA_ICONS !== 'undefined' && ORBITA_ICONS[key]) {
            return ORBITA_ICONS[key];
        }
        return '';
    },

    getOrbitaSections() {
        return (typeof ORBITA_SECTIONS !== 'undefined' && Array.isArray(ORBITA_SECTIONS)) ? ORBITA_SECTIONS : [];
    },

    getOrbitaSectionMeta(sectionId) {
        const list = this.getOrbitaSections();
        return list.find(s => s.id === sectionId) || list[0] || {
            id: 'portada',
            shortLabelEs: 'Portada',
            shortLabelEn: 'Front Page',
            titleEs: 'Portada',
            titleEn: 'Front Page',
            subtitleEs: '',
            subtitleEn: '',
            kind: 'front',
            wireQuery: null,
            iconKey: 'portada'
        };
    },

    getOrbitaEditionNumber() {
        const raw = Number(state?.data?.config?.orbita?.currentEditionNumber);
        return (Number.isFinite(raw) && raw >= 0) ? Math.floor(raw) : 0;
    },

    formatOrbitaParagraphs(text, pClass = 'mb-3') {
        const clean = String(text || '').trim();
        if (!clean) return '';
        const formatInline = (txt) => {
            let safe = this.escapeHTML(txt);
            safe = safe.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>');
            safe = safe.replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>');
            return safe;
        };
        const lines = clean.replace(/\r\n/g, '\n').split('\n');
        const blocks = [];
        let listItems = [];
        let paraLines = [];
        const flushPara = () => {
            if (paraLines.length > 0) {
                blocks.push(`<p class="${pClass}">${paraLines.map(l => formatInline(l)).join('<br>')}</p>`);
                paraLines = [];
            }
        };
        const flushList = () => {
            if (listItems.length > 0) {
                blocks.push(`<ul class="list-disc pl-6 space-y-1.5 ${pClass}">${listItems.map(it => `<li>${it}</li>`).join('')}</ul>`);
                listItems = [];
            }
        };
        lines.forEach(line => {
            const trimmed = line.trim();
            if (/^##\s+/.test(trimmed)) {
                flushPara();
                flushList();
                blocks.push(`<h3 class="font-orbita-serif font-bold text-lg text-[#111111] mt-4 mb-1.5 border-b border-stone-200 pb-1">${formatInline(trimmed.replace(/^##\s+/, ''))}</h3>`);
            } else if (/^>\s+/.test(trimmed)) {
                flushPara();
                flushList();
                blocks.push(`<blockquote class="border-l-4 border-[#8B0000] bg-stone-100/80 pl-3.5 pr-3 py-2 italic text-stone-700 my-2.5 text-sm">${formatInline(trimmed.replace(/^>\s+/, ''))}</blockquote>`);
            } else if (/^[-•]\s+/.test(trimmed)) {
                flushPara();
                listItems.push(formatInline(trimmed.replace(/^[-•]\s+/, '')));
            } else if (trimmed === '') {
                flushPara();
                flushList();
            } else {
                flushList();
                paraLines.push(trimmed);
            }
        });
        flushPara();
        flushList();
        return blocks.join('');
    },

    insertOrbitaBodyFormat(textareaId, mode) {
        const ta = document.getElementById(textareaId);
        if (!ta) return;
        const start = ta.selectionStart ?? ta.value.length;
        const end = ta.selectionEnd ?? ta.value.length;
        const val = ta.value || '';
        const selected = val.slice(start, end);
        let insert = '';
        let cursorOffset = 0;
        if (mode === 'bold') {
            const inner = selected || 'texto en negrita';
            insert = `**${inner}**`;
            cursorOffset = selected ? insert.length : 2;
        } else if (mode === 'italic') {
            const inner = selected || 'texto en cursiva';
            insert = `*${inner}*`;
            cursorOffset = selected ? insert.length : 1;
        } else if (mode === 'heading') {
            const prefix = (start > 0 && val[start - 1] !== '\n') ? '\n## ' : '## ';
            const inner = selected || 'Subtítulo de sección';
            insert = `${prefix}${inner}`;
            cursorOffset = insert.length;
        } else if (mode === 'quote') {
            const prefix = (start > 0 && val[start - 1] !== '\n') ? '\n> ' : '> ';
            const inner = selected || 'Cita destacada';
            insert = `${prefix}${inner}`;
            cursorOffset = insert.length;
        } else if (mode === 'list') {
            if (selected) {
                insert = selected.split('\n').map(l => l.trim() ? (l.trim().startsWith('- ') ? l.trim() : `- ${l.trim()}`) : '').join('\n');
                cursorOffset = insert.length;
            } else {
                const prefix = (start > 0 && val[start - 1] !== '\n') ? '\n- ' : '- ';
                insert = `${prefix}Elemento de lista`;
                cursorOffset = insert.length;
            }
        }
        ta.value = val.slice(0, start) + insert + val.slice(end);
        ta.focus();
        const pos = start + cursorOffset;
        ta.setSelectionRange(pos, pos);
        ta.dispatchEvent(new Event('input', { bubbles: true }));
    },

    renderOrbitaFormatToolbar(textareaId) {
        const idJs = this.escapeJsArg(textareaId);
        return `
            <div class="flex flex-wrap items-center gap-1.5 mb-1.5">
                <button type="button" onclick="ui.insertOrbitaBodyFormat('${idJs}', 'bold')" class="min-h-[44px] px-3 py-1 bg-slate-800 border border-slate-600 text-white hover:bg-amber-500 hover:text-black text-[11px] font-bold rounded transition-colors" title="Negrita (Ctrl+B): **texto**">**B** Negrita</button>
                <button type="button" onclick="ui.insertOrbitaBodyFormat('${idJs}', 'italic')" class="min-h-[44px] px-3 py-1 bg-slate-800 border border-slate-600 text-white hover:bg-amber-500 hover:text-black text-[11px] italic rounded transition-colors" title="Cursiva (Ctrl+I): *texto*">*I* Cursiva</button>
                <button type="button" onclick="ui.insertOrbitaBodyFormat('${idJs}', 'heading')" class="min-h-[44px] px-3 py-1 bg-slate-800 border border-slate-600 text-white hover:bg-amber-500 hover:text-black text-[11px] font-mono font-bold rounded transition-colors" title="Subtítulo: ## texto">H2 Subtítulo</button>
                <button type="button" onclick="ui.insertOrbitaBodyFormat('${idJs}', 'quote')" class="min-h-[44px] px-3 py-1 bg-slate-800 border border-slate-600 text-white hover:bg-amber-500 hover:text-black text-[11px] font-serif rounded transition-colors" title="Cita destacada: > texto">❝ Cita</button>
                <button type="button" onclick="ui.insertOrbitaBodyFormat('${idJs}', 'list')" class="min-h-[44px] px-3 py-1 bg-slate-800 border border-slate-600 text-white hover:bg-amber-500 hover:text-black text-[11px] font-mono rounded transition-colors" title="Lista: - elemento">- Lista</button>
                <span class="text-[10px] font-mono text-slate-400 ml-1 hidden sm:inline">Ctrl+B · Ctrl+I · ## subtítulo · &gt; cita · - lista</span>
            </div>
        `;
    },

    modalViewNewsImage(imageUrl, caption, sourceLabel = '') {
        if (!imageUrl) return;
        const srcText = String(sourceLabel || '').trim() || 'Archivo gráfico · Órbita.';
        const html = `
            <div class="flex flex-col items-center">
                <div class="relative max-h-[75dvh] w-full flex items-center justify-center bg-black/90 p-2 rounded border border-slate-700 overflow-hidden">
                    <img src="${this.escapeAttr(imageUrl)}" alt="${this.escapeAttr(caption || 'Imagen de Órbita')}" class="max-h-[70dvh] max-w-full object-contain rounded shadow-2xl">
                </div>
                ${caption ? `<p class="mt-3 text-xs sm:text-sm font-orbita-serif text-slate-100 text-center font-bold">${this.escapeHTML(caption)}</p>` : ''}
                <div class="mt-2 flex items-center gap-1.5 text-[11px] text-slate-300 font-mono">
                    <span>Fuente: ${this.escapeHTML(srcText)}</span>
                </div>
            </div>
        `;
        this.showModal("Visor de Fotografía // Órbita.", html, "");
    },

    isNewsCoordinator() {
        if (!state.user || !state.user.admin) return false;
        const r = String(state.user.role || '').toUpperCase();
        return r.startsWith('COORD') || r === 'COORDINADOR';
    },

    canModeratePressReleases() {
        if (!state.user || !state.user.admin) return false;
        const r = String(state.user.role || '').toUpperCase();
        return r === 'LEN' || r.startsWith('COORD') || r === 'COORDINADOR';
    },

    canEditOrbitaDraft(news) {
        if (this.isNewsCoordinator()) return true;
        if (!this.canModeratePressReleases() || !news) return false;
        if (String(news.status || '').toUpperCase() !== 'DRAFT') return false;
        const authorRole = String(news.authorRole || '').toUpperCase();
        return authorRole === 'LEN';
    },

    getNewsLang() {
        return (this.newsLang === 'EN') ? 'EN' : 'ES';
    },

    setNewsLang(lang) {
        this.newsLang = (lang === 'EN') ? 'EN' : 'ES';
        this.render();
    },

    getLocalizedNewsField(art, fieldBase) {
        if (!art) return '';
        const lang = this.getNewsLang();
        if (lang === 'EN') {
            const enVal = art[`${fieldBase}En`];
            if (enVal && String(enVal).trim() !== '') return String(enVal);
        }
        return String(art[fieldBase] || '');
    },

    getNewsImageSrc(rawUrl) {
        const raw = String(rawUrl || '').trim();
        if (!raw) return '';
        if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(raw)) return raw;
        if (/^(data:|javascript:|vbscript:|file:|blob:)/i.test(raw)) return '';
        const driveMatch = raw.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i)
            || raw.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/i);
        if (driveMatch && driveMatch[1]) {
            return `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w1600`;
        }
        if (/^https?:\/\//i.test(raw)) {
            return `/api/news/image?url=${encodeURIComponent(raw)}`;
        }
        if (raw.startsWith('/api/media/') || raw.startsWith('./') || raw.startsWith('/logo')) {
            return raw;
        }
        return '';
    },

    scrollToOrbitaColophon() {
        const wasReaderOpen = Boolean(this.activeFullArticleReader);
        if (wasReaderOpen) {
            this.activeFullArticleReader = null;
            this.viewNewsBoard();
        }
        setTimeout(() => {
            const target = document.getElementById('orbita-colophon');
            if (target) {
                if (typeof this.scrollToElement === 'function') {
                    this.scrollToElement(target, { behavior: 'smooth', highlight: false });
                } else if (typeof target.scrollIntoView === 'function') {
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            }
        }, wasReaderOpen ? 60 : 10);
    },

    getOrbitaAuthToken() {
        try {
            if (typeof auth !== 'undefined' && typeof auth.getSessionToken === 'function') {
                const tok = auth.getSessionToken();
                if (tok) return String(tok);
            }
        } catch (e) {}
        if (state?.user?.authToken) return String(state.user.authToken);
        try {
            const stored = sessionStorage.getItem('marsket_token');
            if (stored) return String(stored);
        } catch (e) {}
        return '';
    },

    getSpaceflightWireFallback(sec = 'lanzamientos') {
        const common = [
            {
                id: 'fallback-artemis-ii',
                section: 'nasa',
                title: 'NASA Completes Core Integration Checks for Artemis Lunar Architecture',
                titleEs: 'La NASA completa nuevas comprobaciones de integración para el programa lunar Artemis',
                summary: 'NASA engineers advanced life-support and cryogenic propellant verification ahead of upcoming lunar flight milestones.',
                summaryEs: 'Ingenieros de la NASA completaron verificaciones del sistema de soporte vital y propelentes criogénicos de cara a las próximas misiones lunares.',
                news_site: 'Spaceflight Archive',
                published_at: '2026-11-20T09:00:00Z',
                url: 'https://www.nasa.gov/artemis',
                image_url: ''
            },
            {
                id: 'fallback-ariane-6',
                section: 'lanzamientos',
                title: 'European Ariane 6 Campaign Prepares Multi-Payload Deployment from Kourou',
                titleEs: 'La campaña europea del Ariane 6 prepara un nuevo despliegue orbital desde Kourou',
                summary: 'Arianespace and ESA teams completed upper-stage Vinci checks for upcoming orbital missions from French Guiana.',
                summaryEs: 'Equipos de Arianespace y la ESA concluyeron las pruebas de la etapa superior Vinci para los próximos lanzamientos desde la Guayana Francesa.',
                news_site: 'ESA Launch Wire',
                published_at: '2026-11-19T14:30:00Z',
                url: 'https://www.esa.int',
                image_url: ''
            },
            {
                id: 'fallback-optical-tech',
                section: 'tecnologia',
                title: 'Optical Laser Relays Boost Deep-Space and LEO Telemetry Bandwidth',
                titleEs: 'Los enlaces láser ópticos multiplican el ancho de banda de telemetría espacial',
                summary: 'Next-generation optical terminals allow spacecraft to transmit high-rate telemetry using narrow infrared beams.',
                summaryEs: 'Los terminales ópticos de nueva generación permiten transmitir telemetría de alta capacidad mediante haces infrarrojos de precisión.',
                news_site: 'Aerospace Tech Wire',
                published_at: '2026-11-18T11:15:00Z',
                url: 'https://www.jpl.nasa.gov',
                image_url: ''
            },
            {
                id: 'fallback-newspace-ind',
                section: 'industria',
                title: 'European Aerospace Supply Chain Expands Milestone Contracts for Small Satellites',
                titleEs: 'La cadena industrial aeroespacial europea amplía los contratos por hitos para pequeños satélites',
                summary: 'Specialized avionics, propulsion, and structure suppliers report steady B2B growth across European missions.',
                summaryEs: 'Proveedores especializados de aviónica, propulsión y estructuras registran crecimiento B2B sostenido en misiones europeas.',
                news_site: 'Space Economy Wire',
                published_at: '2026-11-17T16:00:00Z',
                url: 'https://www.esa.int',
                image_url: ''
            },
            {
                id: 'fallback-toys-lego',
                section: 'juguetes',
                title: 'Scale Rocket Models and LEGO Artemis Sets Inspire Classroom Aerospace Engineering',
                titleEs: 'Las maquetas de cohetes y los sets espaciales de LEGO inspiran la ingeniería aeroespacial en el aula',
                summary: 'Educational rocket kits, LEGO space architectures, and scale launchpad models help students grasp staging and stability.',
                summaryEs: 'Las maquetas educativas, los sets espaciales de LEGO y los modelos a escala ayudan a comprender la aerodinámica y las etapas de un cohete.',
                news_site: 'Space Education Wire',
                published_at: '2026-11-16T10:00:00Z',
                url: 'https://www.nasa.gov/learning-resources/',
                image_url: ''
            }
        ];
        const filtered = common.filter(it => it.section === sec);
        return filtered.length > 0 ? filtered : common;
    },

    async autoTranslateText(text, from = 'es', to = 'en') {
        const clean = String(text || '').trim();
        if (!clean || from === to) return clean;
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeoutId = controller ? setTimeout(() => controller.abort(), 12000) : null;
        try {
            const token = state?.user?.authToken || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('marsket_token') : '') || '';
            const resp = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/news/translate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-Marsket-Auth': token },
                body: JSON.stringify({ text: clean, from, to }),
                signal: controller ? controller.signal : undefined
            });
            if (resp.ok) {
                const data = await resp.json();
                if (data && typeof data.translatedText === 'string' && data.translatedText.trim() !== '') {
                    this._lastTranslateFailed = false;
                    return data.translatedText.trim();
                }
            }
        } catch (e) {} finally {
            if (timeoutId) clearTimeout(timeoutId);
        }
        this._lastTranslateFailed = true;
        return clean;
    },

    async translateOrbitaEditorToEnglish(prefix) {
        if (this.acquireActionLock && !this.acquireActionLock(`orbita-translate-${prefix}`, 2000)) return;
        const title = (document.getElementById(`${prefix}-title`)?.value || '').trim();
        const subtitle = (document.getElementById(`${prefix}-subtitle`)?.value || '').trim();
        const body = (document.getElementById(`${prefix}-body`)?.value || '').trim();
        if (!title && !body) return this.notify("Escribe primero el titular o cuerpo en español para traducir.", "warning");
        const btn = document.getElementById(`${prefix}-btn-translate`);
        if (btn) { btn.disabled = true; btn.textContent = '⏳ Traduciendo ES → EN...'; }
        try {
            this._lastTranslateFailed = false;
            const [tEn, sEn, bEn] = await Promise.all([
                title ? this.autoTranslateText(title, 'es', 'en') : Promise.resolve(''),
                subtitle ? this.autoTranslateText(subtitle, 'es', 'en') : Promise.resolve(''),
                body ? this.autoTranslateText(body, 'es', 'en') : Promise.resolve('')
            ]);
            const elT = document.getElementById(`${prefix}-title-en`);
            const elS = document.getElementById(`${prefix}-subtitle-en`);
            const elB = document.getElementById(`${prefix}-body-en`);
            if (elT && tEn) elT.value = tEn;
            if (elS && sEn) elS.value = sEn;
            if (elB && bEn) elB.value = bEn;
            this.updateOrbitaEditorMetrics(prefix);
            if (this._lastTranslateFailed) {
                this.notify("⚠️ La traducción automática falló o expiró. Revisa la pestaña English antes de publicar.", "warning");
            } else {
                this.notify("✅ Traducción ES → EN completada. Puedes revisarla en la pestaña English.", "success");
            }
        } finally {
            if (btn) { btn.disabled = false; btn.textContent = '🌐 Traducir ES → EN'; }
        }
    },

    switchOrbitaEditorTab(prefix, tab) {
        ['es', 'en', 'preview'].forEach(t => {
            const pane = document.getElementById(`${prefix}-tab-${t}`);
            const btn = document.getElementById(`${prefix}-tabbtn-${t}`);
            if (pane) pane.classList.toggle('hidden', t !== tab);
            if (btn) {
                btn.className = t === tab
                    ? 'min-h-[44px] px-4 py-1.5 bg-amber-400 text-black font-black text-xs uppercase rounded-t'
                    : 'min-h-[44px] px-4 py-1.5 bg-slate-900 text-slate-300 border border-slate-700 font-bold text-xs uppercase rounded-t hover:text-white';
            }
        });
        if (tab === 'preview') {
            const prevEl = document.getElementById(`${prefix}-tab-preview`);
            if (!prevEl) return;
            const cat = (document.getElementById(`${prefix}-category`)?.value || 'ÓRBITA.').trim();
            const title = (document.getElementById(`${prefix}-title`)?.value || '').trim() || 'Sin titular';
            const sub = (document.getElementById(`${prefix}-subtitle`)?.value || '').trim();
            const body = (document.getElementById(`${prefix}-body`)?.value || '').trim();
            const imgData = (document.getElementById(`${prefix}-img-data`)?.value || '').trim();
            const imgUrl = (document.getElementById(`${prefix}-img-url`)?.value || '').trim();
            const imgFit = (document.getElementById(`${prefix}-img-fit`)?.value || 'cover') === 'contain' ? 'contain' : 'cover';
            const clearChk = Boolean(document.getElementById(`${prefix}-clear-img`)?.checked);
            const rawImg = clearChk ? '' : (imgData || imgUrl);
            const imgSrc = rawImg ? this.getNewsImageSrc(rawImg) : '';
            const fitCls = imgFit === 'contain' ? 'object-contain bg-stone-100' : 'object-cover';
            prevEl.innerHTML = `
                <article data-preserve-theme="true" class="bg-[#FAF8F5] text-stone-900 p-5 sm:p-7 rounded border border-stone-300 max-h-[55dvh] overflow-y-auto space-y-3">
                    <span class="text-[10px] font-mono font-bold uppercase tracking-widest text-[#8B0000]">${this.escapeHTML(cat)}</span>
                    <h2 class="font-orbita-serif font-black text-2xl sm:text-3xl leading-tight text-[#111111]">${this.escapeHTML(title)}</h2>
                    ${sub ? `<p class="font-orbita-serif italic text-base text-stone-700 leading-snug border-l-2 border-stone-400 pl-3">${this.escapeHTML(sub)}</p>` : ''}
                    ${imgSrc ? `<img src="${this.escapeAttr(imgSrc)}" alt="" class="w-full max-h-64 ${fitCls} border border-stone-300 my-2">` : ''}
                    <div class="font-orbita-serif text-[15px] leading-relaxed text-stone-800 space-y-3">
                        ${this.formatOrbitaParagraphs(body, 'text-stone-800') || '<p class="italic text-stone-400">Escribe el cuerpo del artículo para ver la vista previa...</p>'}
                    </div>
                </article>
            `;
        }
    },

    updateOrbitaEditorMetrics(prefix) {
        const title = (document.getElementById(`${prefix}-title`)?.value || '').trim();
        const sub = (document.getElementById(`${prefix}-subtitle`)?.value || '').trim();
        const body = (document.getElementById(`${prefix}-body`)?.value || '').trim();
        const words = body ? body.split(/\s+/).filter(Boolean).length : 0;
        const mins = Math.max(1, Math.round(words / 200));
        const el = document.getElementById(`${prefix}-metrics`);
        if (el) {
            el.textContent = `Titular: ${title.length} car. · Entradilla: ${sub.length} car. · Cuerpo: ${words} palabras (${body.length} car., ~${mins} min lectura)`;
        }
        if (prefix === 'offnews') {
            try {
                if (title || sub || body) {
                    sessionStorage.setItem('orbita_editor_autosave_offnews', JSON.stringify({
                        title, subtitle: sub, body,
                        titleEn: document.getElementById('offnews-title-en')?.value || '',
                        subtitleEn: document.getElementById('offnews-subtitle-en')?.value || '',
                        bodyEn: document.getElementById('offnews-body-en')?.value || '',
                        savedAt: Date.now()
                    }));
                }
            } catch (e) {}
        }
    },

    restoreOrbitaAutosave() {
        try {
            const raw = sessionStorage.getItem('orbita_editor_autosave_offnews');
            if (!raw) return;
            const d = JSON.parse(raw);
            if (!d) return;
            const setVal = (id, v) => { const el = document.getElementById(id); if (el && v) el.value = v; };
            setVal('offnews-title', d.title);
            setVal('offnews-subtitle', d.subtitle);
            setVal('offnews-body', d.body);
            setVal('offnews-title-en', d.titleEn);
            setVal('offnews-subtitle-en', d.subtitleEn);
            setVal('offnews-body-en', d.bodyEn);
            this.updateOrbitaEditorMetrics('offnews');
            const banner = document.getElementById('offnews-autosave-banner');
            if (banner) banner.classList.add('hidden');
            this.notify("💾 Borrador temporal restaurado.", "success");
        } catch (e) {}
    },

    discardOrbitaAutosave() {
        try { sessionStorage.removeItem('orbita_editor_autosave_offnews'); } catch (e) {}
        const banner = document.getElementById('offnews-autosave-banner');
        if (banner) banner.classList.add('hidden');
    },

    handleOrbitaEditorKeydown(e, textareaId) {
        if ((e.ctrlKey || e.metaKey) && !e.altKey) {
            const k = String(e.key || '').toLowerCase();
            if (k === 'b') { e.preventDefault(); this.insertOrbitaBodyFormat(textareaId, 'bold'); }
            else if (k === 'i') { e.preventDefault(); this.insertOrbitaBodyFormat(textareaId, 'italic'); }
        }
    },

    syncOrbitaSectionKicker(sectionId, prefix) {
        const meta = this.getOrbitaSectionMeta(sectionId);
        const catEl = document.getElementById(`${prefix}-category`);
        const catEnEl = document.getElementById(`${prefix}-category-en`);
        if (catEl && meta?.titleEs) catEl.value = meta.titleEs.toUpperCase();
        if (catEnEl && meta?.titleEn) catEnEl.value = meta.titleEn.toUpperCase();
    },

    clearOrbitaEditorImage(prefix) {
        const d = document.getElementById(`${prefix}-img-data`);
        const u = document.getElementById(`${prefix}-img-url`);
        const p = document.getElementById(`${prefix}-img-preview`);
        const c = document.getElementById(`${prefix}-clear-img`);
        if (d) d.value = '';
        if (u) u.value = '';
        if (p) { p.innerHTML = ''; p.classList.add('hidden'); }
        if (c) c.checked = true;
    },

    async fetchSpaceflightWire(section = 'lanzamientos', force = false) {
        const sec = ['nasa', 'lanzamientos', 'tecnologia', 'industria', 'juguetes'].includes(section) ? section : 'lanzamientos';
        const cacheKey = `orbita_snapi_wire_v3_${sec}`;
        const TTL_MS = 15 * 60 * 1000;
        this._snapiWireBySection = this._snapiWireBySection || {};
        this._snapiWireReqSeq = (this._snapiWireReqSeq || 0) + 1;
        const reqId = this._snapiWireReqSeq;

        if (!force && this._snapiWireBySection[sec]?.items?.length > 0) {
            this.renderSpaceflightWireIntoDom(sec);
            return this._snapiWireBySection[sec].items;
        }
        if (!force) {
            try {
                const raw = sessionStorage.getItem(cacheKey);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0 && (Date.now() - (parsed.ts || 0)) < TTL_MS) {
                        this._snapiWireBySection[sec] = {
                            items: parsed.items,
                            cachedAt: parsed.cachedAt || Math.floor((parsed.ts || Date.now()) / 1000),
                            source: 'cache',
                            isFallback: false
                        };
                        this.renderSpaceflightWireIntoDom(sec);
                        return parsed.items;
                    }
                }
            } catch (e) {}
        }

        const listEl = document.getElementById('orbital-wire-list');
        if (listEl) {
            const lang = this.getNewsLang();
            listEl.innerHTML = `<p class="text-xs font-mono text-stone-600 p-3 col-span-full">${lang === 'EN' ? 'Refreshing aerospace wire...' : 'Actualizando cables internacionales...'}</p>`;
        }

        let loaded = false;
        let payloadMeta = { cachedAt: Math.floor(Date.now() / 1000), source: 'live' };
        try {
            const headers = {};
            const authToken = this.getOrbitaAuthToken();
            if (authToken) {
                headers['X-Marsket-Auth'] = authToken;
            }
            const resp = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)(`/api/news/wire?section=${encodeURIComponent(sec)}&force=${force ? '1' : '0'}`, {
                method: 'GET',
                headers
            });
            if (resp.status === 429) {
                const errData = await resp.json().catch(() => ({}));
                this.notify(`Espera ${errData.retryAfterSec || 60} s antes de volver a forzar la recarga.`, 'info');
                if (this._snapiWireBySection[sec]?.items?.length > 0) {
                    this.renderSpaceflightWireIntoDom(sec);
                    return this._snapiWireBySection[sec].items;
                }
            } else if (resp.ok) {
                const data = await resp.json();
                const items = Array.isArray(data?.results) ? data.results : [];
                if (items.length > 0) {
                    payloadMeta = {
                        cachedAt: Number(data.cachedAt) || Math.floor(Date.now() / 1000),
                        source: String(data.source || 'live')
                    };
                    this._snapiWireBySection[sec] = {
                        items,
                        cachedAt: payloadMeta.cachedAt,
                        source: payloadMeta.source,
                        isFallback: false
                    };
                    loaded = true;
                    try {
                        sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), cachedAt: payloadMeta.cachedAt, items }));
                    } catch (e) {}
                    if (force) {
                        this.notify('Teletipo actualizado desde redacción.', 'success');
                    }
                }
            }
        } catch (e) {}

        if (!loaded) {
            this._snapiWireBySection[sec] = {
                items: this.getSpaceflightWireFallback(sec),
                cachedAt: Math.floor(Date.now() / 1000),
                source: 'offline_fallback',
                isFallback: true
            };
        }

        if (reqId === this._snapiWireReqSeq && this.newsSectionTab === sec) {
            this.renderSpaceflightWireIntoDom(sec);
        }
        return this._snapiWireBySection[sec].items;
    },

    renderSpaceflightWireIntoDom(sec) {
        const el = document.getElementById('orbital-wire-list');
        if (!el) return;
        const activeSec = sec || this.newsSectionTab || 'lanzamientos';
        const entry = (this._snapiWireBySection && this._snapiWireBySection[activeSec]) || { items: [], isFallback: false, cachedAt: 0 };
        const items = Array.isArray(entry.items) ? entry.items : [];
        const isCoord = this.isNewsCoordinator();
        const lang = this.getNewsLang();

        const tsEl = document.getElementById('orbital-wire-updated-at');
        if (tsEl && entry.cachedAt) {
            const hhmm = new Date(entry.cachedAt * 1000).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
            tsEl.textContent = `${lang === 'EN' ? 'Updated' : 'Actualizado'} ${hhmm}`;
        }

        if (items.length === 0) {
            el.innerHTML = `<p class="text-xs text-stone-600 font-orbita-serif p-2 col-span-full">${lang === 'EN' ? 'No live dispatches available.' : 'Sin teletipos disponibles en este momento.'}</p>`;
            return;
        }

        el.innerHTML = `
            ${entry.isFallback ? `
                <div class="col-span-full mb-1 px-2.5 py-1 bg-amber-50 border border-amber-300 text-[10px] font-mono text-amber-900">
                    ${lang === 'EN' ? 'Offline Archive · Curated Aerospace Dispatches' : 'Edición de Respaldo · Cables Aeroespaciales'}
                </div>
            ` : ''}
            ${items.map((art, idx) => {
                const imgSrc = art.proxy_image_url || this.getNewsImageSrc(art.image_url);
                const dateStr = art.published_at ? new Date(art.published_at).toLocaleDateString(lang === 'EN' ? 'en-GB' : 'es-ES', { day: '2-digit', month: 'short' }) : '';
                const displayTitle = (lang === 'ES' && art.titleEs) ? art.titleEs : (art.title || '');
                return `
                <article class="py-3 border-b border-stone-300 bg-white">
                    <div class="flex gap-3 items-start">
                        ${imgSrc ? `<img src="${this.escapeAttr(imgSrc)}" alt="${this.escapeAttr(displayTitle)}" loading="lazy" role="button" tabindex="0" onclick="ui.openWireArticleFullReader(${idx}, '${this.escapeJsArg(activeSec)}')" class="w-20 h-14 object-cover border border-stone-300 shrink-0 bg-stone-200 cursor-pointer">` : ''}
                        <div class="min-w-0 flex-1">
                            <div class="flex items-center justify-between gap-2 text-[10px] font-mono text-[#8B0000] uppercase mb-1 font-bold">
                                <span class="truncate">${this.escapeHTML(art.news_site || 'Aerospace Wire')}</span>
                                <span class="text-stone-500 shrink-0">${this.escapeHTML(dateStr)}</span>
                            </div>
                            <button type="button" onclick="ui.openWireArticleFullReader(${idx}, '${this.escapeJsArg(activeSec)}')" class="justify-start text-left w-full text-sm font-orbita-serif font-bold text-[#111111] hover:text-[#8B0000] leading-snug mb-2 break-words transition-colors">
                                ${this.escapeHTML(displayTitle)}
                            </button>
                            <div class="flex items-center gap-1.5 flex-wrap">
                                <button type="button" onclick="ui.openWireArticleFullReader(${idx}, '${this.escapeJsArg(activeSec)}')" class="min-h-[44px] inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-stone-400 hover:border-[#111111] hover:bg-[#111111] hover:text-white text-[#111111] text-[11px] font-mono font-bold uppercase transition-colors">
                                    ${this.getOrbitaIcon('book')}
                                    <span>${lang === 'EN' ? 'Read Full' : 'Leer Completa'}</span>
                                </button>
                                ${isCoord ? `
                                    <button type="button" onclick="ui.quickPublishSnapiToBoard(${idx}, '${this.escapeJsArg(activeSec)}')" class="min-h-[44px] inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#111111] text-white hover:bg-[#8B0000] text-[11px] font-mono font-bold uppercase transition-colors">
                                        ${this.getOrbitaIcon('star')}
                                        <span>Incorporar a Órbita</span>
                                    </button>
                                ` : ''}
                            </div>
                        </div>
                    </div>
                </article>`;
            }).join('')}
        `;
    },

    openEditorFromSnapiIndex(idx, sec) {
        if (!this.isNewsCoordinator()) return this.notify("Acceso restringido a Coordinación.", "error");
        const activeSec = sec || this.newsSectionTab || 'lanzamientos';
        const items = this._snapiWireBySection?.[activeSec]?.items || [];
        const art = items[idx] || null;
        this.modalPublishOfficialNews(art, activeSec);
    },

    async loadSnapiImporterList() {
        const listEl = document.getElementById('snapi-importer-results');
        const qEl = document.getElementById('snapi-importer-query');
        if (!listEl) return;
        const q = qEl ? qEl.value.trim() : 'rocket';
        listEl.innerHTML = `<p class="text-[11px] font-mono text-mars-cyan p-2">Conectando con Spaceflight News API v4 vía servidor...</p>`;
        try {
            const url = `/api/news/wire?q=${encodeURIComponent(q || 'rocket')}`;
            const wireToken = this.getOrbitaAuthToken();
            const resp = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)(url, {
                headers: wireToken ? { 'X-Marsket-Auth': wireToken } : {}
            });
            if (!resp.ok) throw new Error('HTTP_' + resp.status);
            const data = await resp.json();
            const items = Array.isArray(data?.results) ? data.results : [];
            this._snapiImporterItems = items;
            if (items.length === 0) {
                listEl.innerHTML = `<p class="text-[11px] font-mono text-slate-400 p-2">Sin resultados para "${this.escapeHTML(q)}". Prueba con "rocket", "SpaceX" o "NASA".</p>`;
                return;
            }
            listEl.innerHTML = items.map((a, i) => `
                <div class="p-2 bg-slate-900 border border-slate-700 flex items-center justify-between gap-2 flex-wrap">
                    <div class="min-w-0 flex-1">
                        <span class="text-[10px] font-mono text-mars-cyan uppercase block">${this.escapeHTML(a.news_site || 'SNAPI')}</span>
                        <span class="text-xs text-white font-bold line-clamp-2">${this.escapeHTML(a.titleEs || a.title || '')}</span>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <button type="button" onclick="ui.quickPublishSnapiToBoard(${i}, 'importer')" class="min-h-[44px] px-3 py-1.5 bg-amber-400 text-black font-black text-[11px] uppercase hover:bg-white transition-colors">
                            Incorporar
                        </button>
                        <button type="button" onclick="ui.applySnapiImporterItem(${i})" class="min-h-[44px] px-3 py-1.5 bg-slate-800 border border-slate-600 text-slate-200 font-bold text-[11px] uppercase hover:bg-slate-700 transition-colors">
                            Al editor
                        </button>
                    </div>
                </div>
            `).join('');
        } catch (e) {
            listEl.innerHTML = `<p class="text-[11px] font-mono text-amber-400 p-2">Error conectando con el servidor de noticias.</p>`;
        }
    },

    applySnapiImporterItem(idx) {
        const items = Array.isArray(this._snapiImporterItems) ? this._snapiImporterItems : [];
        const art = items[idx];
        if (!art) return;
        const tEl = document.getElementById('offnews-title');
        const subEl = document.getElementById('offnews-subtitle');
        const bodyEl = document.getElementById('offnews-body');
        const tEnEl = document.getElementById('offnews-title-en');
        const subEnEl = document.getElementById('offnews-subtitle-en');
        const bodyEnEl = document.getElementById('offnews-body-en');
        const srcEl = document.getElementById('offnews-source-name');
        const urlEl = document.getElementById('offnews-source-url');
        const imgUrlEl = document.getElementById('offnews-img-url');
        if (tEl) tEl.value = art.titleEs || art.title || '';
        if (tEnEl) tEnEl.value = art.title || '';
        if (subEl) subEl.value = art.summaryEs || art.summary || '';
        if (subEnEl) subEnEl.value = art.summary || '';
        if (bodyEl) bodyEl.value = art.summaryEs || art.summary || '';
        if (bodyEnEl) bodyEnEl.value = art.summary || '';
        if (srcEl) srcEl.value = art.news_site || 'Spaceflight News';
        if (urlEl) urlEl.value = art.url || '';
        if (imgUrlEl) imgUrlEl.value = art.image_url || '';
        this.previewNanoBananaUrl(art.image_url || '', 'offnews-img-preview');
        if (art.image_url && /^https?:\/\//i.test(art.image_url) && typeof this.fetchRemoteImageToMediaInput === 'function') {
            this.fetchRemoteImageToMediaInput(art.image_url, 'offnews-img-data', 'offnews-img-preview', 'offnews-img-url');
        }
        this.notify("Datos cargados en el editor. Revisa y guarda como borrador o publicado.", "success");
    },

    async fetchRemoteImageToMediaInput(remoteUrl, targetHiddenId, previewContainerId, clearUrlId = null) {
        if (!remoteUrl || !/^https?:\/\//i.test(remoteUrl) || !state.user?.admin) return null;
        const token = (typeof state.getAuthToken === 'function' ? state.getAuthToken(state.user, state.data) : '')
            || this.getOrbitaAuthToken?.()
            || '';
        if (!token) return null;
        const reqSeq = (this._remoteImgFetchSeq = (Number(this._remoteImgFetchSeq) || 0) + 1);
        const hiddenEl = document.getElementById(targetHiddenId);
        if (hiddenEl) hiddenEl.dataset.uploading = '1';
        try {
            const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const tId = ctrl ? setTimeout(() => ctrl.abort(), 12000) : null;
            const resp = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/media/fetch-remote', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-Marsket-Auth': token },
                body: JSON.stringify({ url: remoteUrl }),
                signal: ctrl ? ctrl.signal : undefined
            });
            if (tId) clearTimeout(tId);
            if (reqSeq !== this._remoteImgFetchSeq || document.getElementById(targetHiddenId) !== hiddenEl) return null;
            if (resp.ok) {
                const res = await resp.json().catch(() => null);
                if (reqSeq !== this._remoteImgFetchSeq || document.getElementById(targetHiddenId) !== hiddenEl) return null;
                if (res && res.success && res.url) {
                    if (hiddenEl) hiddenEl.value = res.url;
                    if (clearUrlId) {
                        const urlEl = document.getElementById(clearUrlId);
                        if (urlEl) urlEl.value = '';
                    }
                    const previewEl = document.getElementById(previewContainerId);
                    if (previewEl) {
                        previewEl.innerHTML = `<div class="mt-2 border border-emerald-500/50 rounded overflow-hidden max-h-48 bg-black flex items-center justify-center relative"><img src="${this.escapeAttr(res.url)}" alt="Foto teletipo" class="max-h-48 w-full object-contain"><span class="absolute bottom-1 right-1 bg-black/80 text-[10px] text-emerald-300 font-mono px-1.5 py-0.5 rounded border border-emerald-500/40">☁️ Guardada en servidor</span></div>`;
                        previewEl.classList.remove('hidden');
                    }
                    return res.url;
                }
            }
        } catch (e) {}
        finally {
            if (hiddenEl && reqSeq === this._remoteImgFetchSeq) delete hiddenEl.dataset.uploading;
        }
        return null;
    },

    async quickPublishSnapiToBoard(idx, sourceType = 'lanzamientos') {
        if (!this.isNewsCoordinator()) return this.notify("Solo Coordinación puede incorporar noticias a Órbita.", "error");
        if (this._publishingSnapiLock) return;
        this._publishingSnapiLock = true;
        try {
            const list = sourceType === 'importer'
                ? (Array.isArray(this._snapiImporterItems) ? this._snapiImporterItems : [])
                : (this._snapiWireBySection?.[sourceType]?.items || []);
            const art = list[idx];
            if (!art || !art.url) {
                return this.notify("Artículo sin enlace de origen válido.", "error");
            }
            const targetSection = ['nasa', 'lanzamientos', 'tecnologia', 'industria', 'juguetes'].includes(sourceType)
                ? sourceType
                : (['nasa', 'lanzamientos', 'tecnologia', 'industria', 'juguetes'].includes(this.newsSectionTab) ? this.newsSectionTab : 'lanzamientos');

            const existingList = Array.isArray(state.data.news) ? state.data.news : [];
            const alreadySaved = existingList.find(n => n && n.sourceUrl && n.sourceUrl === art.url);
            if (alreadySaved) {
                return this.notify("Esta noticia ya está incorporada en Órbita.", "info");
            }

            this.notify("Descargando y traduciendo artículo completo en el servidor...", "info");
            const qs = new URLSearchParams({
                url: art.url,
                title: art.title || '',
                summary: art.summary || '',
                site: art.news_site || 'Aerospace Press',
                img: art.image_url || ''
            });
            const artToken = state?.user?.authToken || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('marsket_token') : '') || '';
            const resp = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/news/article?' + qs.toString(), {
                headers: artToken ? { 'X-Marsket-Auth': artToken } : {}
            });
            if (!resp.ok) throw new Error('HTTP_' + resp.status);
            const data = await resp.json();

            const titleEn = String(data.titleEn || art.title || '').trim();
            const titleEs = String(data.titleEs || art.titleEs || titleEn).trim();
            const subtitleEn = String(data.subtitleEn || art.summary || '').trim();
            const subtitleEs = String(data.subtitleEs || art.summaryEs || subtitleEn).trim();
            const bodyEn = String(data.bodyEn || subtitleEn).trim();
            const bodyEs = String(data.bodyEs || subtitleEs).trim();

            const curEd = this.getOrbitaEditionNumber();
            const nowTs = Date.now();
            const newId = 'NEWS-' + nowTs;
            const secMeta = this.getOrbitaSectionMeta(targetSection);

            let resolvedImg = data.savedImageUrl || data.imageUrl || art.image_url || null;
            if (resolvedImg && /^https?:\/\//i.test(resolvedImg)) {
                const token = (typeof state.getAuthToken === 'function' ? state.getAuthToken(state.user, state.data) : '')
                    || this.getOrbitaAuthToken?.()
                    || '';
                if (token) {
                    try {
                        const imgResp = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/media/fetch-remote', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', 'X-Marsket-Auth': token },
                            body: JSON.stringify({ url: resolvedImg })
                        });
                        if (imgResp.ok) {
                            const imgJson = await imgResp.json().catch(() => null);
                            if (imgJson && imgJson.success && imgJson.url) {
                                resolvedImg = imgJson.url;
                            }
                        }
                    } catch (e) {}
                }
            }
            if (!resolvedImg && art.image_url && /^https?:\/\//i.test(art.image_url)) {
                resolvedImg = art.image_url;
            }

            state.data.news = state.data.news || [];
            const item = state.normalizeNewsItem({
                id: newId,
                userEdited: true,
                section: targetSection,
                origin: 'REAL',
                status: 'PUBLISHED',
                editionNumber: curEd,
                category: String(secMeta.titleEs || 'ACTUALIDAD').toUpperCase(),
                categoryEn: String(secMeta.titleEn || 'NEWS').toUpperCase(),
                title: titleEs,
                subtitle: subtitleEs,
                body: bodyEs,
                titleEn,
                subtitleEn,
                bodyEn,
                imageUrl: resolvedImg,
                sourceName: data.sourceName || art.news_site || 'Aerospace Press',
                sourceUrl: art.url,
                publishedAt: nowTs,
                updatedAt: nowTs,
                placementUpdatedAt: nowTs,
                publishedDate: new Date(nowTs).toLocaleDateString('es-ES'),
                placement: 'archive',
                featured: false,
                phase: 'ALL',
                classGroup: 'ALL',
                author: state.user?.name || 'Coordinación AEE'
            });
            if (item) {
                const beforeSnap = this._snapshotOrbitaNewsFlags ? this._snapshotOrbitaNewsFlags(state.data.news) : null;
                state.data.news.unshift(item);
                state.data.news = state.resolveFeaturedNews(state.data.news);
                const changedItems = this._collectModifiedOrbitaNews
                    ? this._collectModifiedOrbitaNews(beforeSnap, state.data.news, [item.id])
                    : [item];
                this.newsSectionTab = targetSection;
                this.render();
                await this._persistOrbitaDigital(
                    `Artículo incorporado a «${secMeta.titleEs}» (Edición N.º ${curEd}).`,
                    'success',
                    changedItems.length === 1 ? { upsertNewsItem: changedItems[0] } : { upsertNewsItems: changedItems }
                );
            } else {
                this.newsSectionTab = targetSection;
                this.render();
            }
        } catch (err) {
            this.notify("No se pudo extraer el artículo completo. Prueba con otro o usa el editor manual.", "error");
        } finally {
            this._publishingSnapiLock = false;
        }
    },

    modalPublishOfficialNews(prefillSnapi = null, defaultSection = null) {
        if (!this.canModeratePressReleases()) return this.notify("Acceso restringido a Coordinación y Lengua.", "error");
        const isCoordOnly = this.isNewsCoordinator();
        const curEd = this.getOrbitaEditionNumber();
        const articleSections = this.getOrbitaSections().filter(s => s.kind === 'articles');
        const initSec = isCoordOnly
            ? (articleSections.some(s => s.id === defaultSection)
                ? defaultSection
                : (articleSections.some(s => s.id === this.newsSectionTab) ? this.newsSectionTab : 'industria'))
            : 'marsket';

        const pTitleEs = prefillSnapi ? (prefillSnapi.titleEs || prefillSnapi.title || '') : '';
        const pTitleEn = prefillSnapi ? (prefillSnapi.title || '') : '';
        const pSubEs = prefillSnapi ? (prefillSnapi.summaryEs || prefillSnapi.summary || '') : '';
        const pSubEn = prefillSnapi ? (prefillSnapi.summary || '') : '';
        const pSrcName = prefillSnapi ? (prefillSnapi.news_site || 'Spaceflight News') : 'Consejo Editorial AEE';
        const pSrcUrl = prefillSnapi ? (prefillSnapi.url || '') : '';
        const pImgUrl = prefillSnapi ? (prefillSnapi.image_url || '') : '';
        let hasAutosave = false;
        try { hasAutosave = Boolean(sessionStorage.getItem('orbita_editor_autosave_offnews')); } catch (e) {}

        const html = `
            <div class="space-y-4">
                ${hasAutosave && !prefillSnapi ? `
                    <div id="offnews-autosave-banner" class="p-2.5 bg-amber-950/60 border border-amber-400 rounded flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span class="text-amber-200 font-bold">💾 Tienes un borrador temporal guardado de tu última redacción.</span>
                        <div class="flex gap-2">
                            <button type="button" onclick="ui.restoreOrbitaAutosave()" class="min-h-[44px] px-3 py-1 bg-amber-400 text-black font-black uppercase text-[11px] rounded">Restaurar</button>
                            <button type="button" onclick="ui.discardOrbitaAutosave()" class="min-h-[44px] px-3 py-1 bg-slate-800 text-slate-300 font-bold uppercase text-[11px] rounded">Descartar</button>
                        </div>
                    </div>
                ` : ''}

                ${isCoordOnly ? `
                <details class="bg-slate-900/90 border border-slate-700 p-3 rounded">
                    <summary class="cursor-pointer text-[11px] font-mono text-mars-cyan font-bold uppercase select-none">🌐 Importador de Noticias Reales (Spaceflight News API v4)</summary>
                    <div class="mt-2.5 space-y-2">
                        <div class="flex gap-2">
                            <input aria-label="Buscar noticias aeroespaciales" type="text" id="snapi-importer-query" value="rocket" placeholder="Ej: SpaceX, Artemis, NASA, ESA..." class="min-h-[44px] flex-1 bg-black border border-slate-700 p-2 text-xs text-white font-mono">
                            <button type="button" onclick="ui.loadSnapiImporterList()" class="min-h-[44px] px-4 py-1 bg-cyan-950 border border-cyan-500/50 text-cyan-300 text-[11px] font-bold uppercase hover:bg-cyan-900 shrink-0">Buscar en API</button>
                        </div>
                        <div id="snapi-importer-results" class="space-y-1.5 max-h-40 overflow-y-auto"></div>
                    </div>
                </details>` : ''}

                ${!isCoordOnly ? `<div class="px-3 py-2 bg-cyan-950/40 border border-cyan-500/40 text-xs text-cyan-200">✍️ Como docente de <strong>Lengua (LEN)</strong>, tus artículos se envían a <strong>MARS-KET 2.0</strong> en modo <strong>Borrador</strong> para revisión editorial de Coordinación.</div>` : ''}

                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                        <label class="text-[11px] font-mono text-amber-300 uppercase block mb-1 font-bold">Sección de Órbita *</label>
                        <select aria-label="Sección de la noticia" id="offnews-section" ${!isCoordOnly ? 'disabled' : ''} onchange="ui.syncOrbitaSectionKicker(this.value, 'offnews')" class="min-h-[44px] w-full bg-slate-950 border border-amber-500/40 p-2.5 text-sm text-white disabled:opacity-60">
                            ${articleSections.map(s => `<option value="${this.escapeAttr(s.id)}" ${initSec === s.id ? 'selected' : ''}>${this.escapeHTML(s.titleEs)}</option>`).join('')}
                        </select>
                    </div>
                    <div>
                        <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Estado y Edición *</label>
                        <select aria-label="Modo de publicación de la noticia" id="offnews-publish-mode" ${!isCoordOnly ? 'disabled' : ''} class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2.5 text-sm text-white disabled:opacity-60">
                            <option value="DRAFT" selected>BORRADOR (Oculto · Ed. N.º ${Math.max(1, Number(curEd) || 0)})</option>
                            ${isCoordOnly ? `<option value="PUBLISHED">PUBLICAR AHORA (Visible · Ed. N.º ${Math.max(1, Number(curEd) || 0)})</option>` : ''}
                        </select>
                    </div>
                    <div>
                        <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Origen *</label>
                        <select aria-label="Origen de la noticia" id="offnews-origin" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2.5 text-sm text-white">
                            <option value="REAL" selected>ACTUALIDAD REAL</option>
                            <option value="SIMULATION">SIMULACIÓN MARS-KET</option>
                        </select>
                    </div>
                    <div>
                        <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Ubicación en Portada</label>
                        <select aria-label="Posición en portada" id="offnews-placement" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2.5 text-sm text-white">
                            <option value="archive" selected>Artículo de su sección</option>
                            <option value="front">Noticia Principal de Portada</option>
                            <option value="sub">Sub-portada destacada (Nivel 2)</option>
                        </select>
                    </div>
                </div>
                <div class="bg-slate-900/70 border border-slate-800 p-3 rounded">
                    <label for="offnews-company-id" class="text-[11px] font-mono text-mars-cyan uppercase block mb-1 font-bold">Startup Protagonista (Opcional · Vincula a Liga y Medallas)</label>
                    <select id="offnews-company-id" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-white font-mono">
                        <option value="">-- Sin empresa vinculada (noticia general) --</option>
                        ${Object.entries(state.data.companies || {})
                            .filter(([, c]) => Boolean(c) && (isCoordOnly || !(c.isTestCompany || String(c.classGroup || '').toUpperCase() === 'TEST')))
                            .sort((a, b) => String(a[1].classGroup || 'A').localeCompare(String(b[1].classGroup || 'A')) || String(a[1].name || a[0]).localeCompare(String(b[1].name || b[0])))
                            .map(([cId, cObj]) => `<option value="${this.escapeAttr(cId)}">[${this.escapeHTML(cObj.classGroup || 'A')}] ${this.escapeHTML(cObj.name || cId)}</option>`)
                            .join('')}
                    </select>
                    <input type="hidden" id="offnews-source-type" value="">
                    <input type="hidden" id="offnews-doc15-phase" value="">
                    <input type="hidden" id="offnews-mkt-camp-id" value="">
                    <input type="hidden" id="offnews-mkt-act-id" value="">
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 pt-1">
                    <div class="flex flex-wrap gap-1.5">
                        <button type="button" id="offnews-tabbtn-es" onclick="ui.switchOrbitaEditorTab('offnews', 'es')" class="min-h-[44px] px-4 py-1.5 bg-amber-400 text-black font-black text-xs uppercase rounded-t">🇪🇸 Español</button>
                        <button type="button" id="offnews-tabbtn-en" onclick="ui.switchOrbitaEditorTab('offnews', 'en')" class="min-h-[44px] px-4 py-1.5 bg-slate-900 text-slate-300 border border-slate-700 font-bold text-xs uppercase rounded-t hover:text-white">🇬🇧 English</button>
                        <button type="button" id="offnews-tabbtn-preview" onclick="ui.switchOrbitaEditorTab('offnews', 'preview')" class="min-h-[44px] px-4 py-1.5 bg-slate-900 text-slate-300 border border-slate-700 font-bold text-xs uppercase rounded-t hover:text-white">👁️ Vista Previa</button>
                    </div>
                    <button type="button" id="offnews-btn-translate" onclick="ui.translateOrbitaEditorToEnglish('offnews')" class="min-h-[44px] px-3 py-1 bg-cyan-950 border border-cyan-500/60 text-cyan-200 hover:bg-cyan-800 text-xs font-bold uppercase rounded mb-1">🌐 Traducir ES → EN</button>
                </div>

                <div id="offnews-tab-es" class="space-y-3">
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Antetítulo (ES)</label>
                            <input aria-label="Categoría de la noticia en español" type="text" id="offnews-category" value="${this.escapeAttr(this.getOrbitaSectionMeta(initSec).titleEs.toUpperCase())}" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-amber-300 uppercase font-mono">
                        </div>
                        <div class="sm:col-span-2">
                            <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Titular (Español) *</label>
                            <input aria-label="Titular de la noticia en español" type="text" id="offnews-title" value="${this.escapeAttr(pTitleEs)}" oninput="ui.updateOrbitaEditorMetrics('offnews')" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2.5 text-sm text-white font-bold">
                        </div>
                    </div>
                    <div>
                        <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Entradilla (Español)</label>
                        <textarea aria-label="Entradilla de la noticia en español" id="offnews-subtitle" rows="2" oninput="ui.updateOrbitaEditorMetrics('offnews')" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-sm text-slate-200">${this.escapeHTML(pSubEs)}</textarea>
                    </div>
                    <div>
                        <div class="flex flex-wrap justify-between items-center gap-2 mb-1">
                            <label class="text-[11px] font-mono text-slate-300 uppercase font-bold">Cuerpo del Artículo (Español) *</label>
                            <span id="offnews-metrics" class="text-[11px] font-mono text-slate-400"></span>
                        </div>
                        ${this.renderOrbitaFormatToolbar('offnews-body')}
                        <textarea aria-label="Cuerpo de la noticia en español" id="offnews-body" rows="11" oninput="ui.updateOrbitaEditorMetrics('offnews')" onkeydown="ui.handleOrbitaEditorKeydown(event, 'offnews-body')" class="min-h-[240px] resize-y w-full bg-slate-950 border border-slate-700 p-3 text-sm text-white leading-relaxed">${this.escapeHTML(pSubEs)}</textarea>
                    </div>
                </div>

                <div id="offnews-tab-en" class="hidden space-y-3">
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label class="text-[11px] font-mono text-cyan-300 uppercase block mb-1">Kicker (EN)</label>
                            <input aria-label="Categoría de la noticia en inglés" type="text" id="offnews-category-en" value="${this.escapeAttr(this.getOrbitaSectionMeta(initSec).titleEn.toUpperCase())}" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-cyan-300 uppercase font-mono">
                        </div>
                        <div class="sm:col-span-2">
                            <label class="text-[11px] font-mono text-cyan-300 uppercase block mb-1">Headline (English)</label>
                            <input aria-label="Titular de la noticia en inglés" type="text" id="offnews-title-en" value="${this.escapeAttr(pTitleEn)}" oninput="ui.updateOrbitaEditorMetrics('offnews')" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2.5 text-sm text-white font-bold">
                        </div>
                    </div>
                    <div>
                        <label class="text-[11px] font-mono text-cyan-300 uppercase block mb-1">Subheadline (English)</label>
                        <textarea aria-label="Entradilla de la noticia en inglés" id="offnews-subtitle-en" rows="2" oninput="ui.updateOrbitaEditorMetrics('offnews')" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-sm text-slate-200">${this.escapeHTML(pSubEn)}</textarea>
                    </div>
                    <div>
                        <label class="text-[11px] font-mono text-cyan-300 uppercase block mb-1">Article Body (English — auto si queda vacío al guardar)</label>
                        ${this.renderOrbitaFormatToolbar('offnews-body-en')}
                        <textarea aria-label="Cuerpo de la noticia en inglés" id="offnews-body-en" rows="11" oninput="ui.updateOrbitaEditorMetrics('offnews')" onkeydown="ui.handleOrbitaEditorKeydown(event, 'offnews-body-en')" class="min-h-[240px] resize-y w-full bg-slate-950 border border-slate-700 p-3 text-sm text-white leading-relaxed">${this.escapeHTML(pSubEn)}</textarea>
                    </div>
                </div>

                <div id="offnews-tab-preview" class="hidden"></div>

                <div class="bg-slate-900 border border-slate-700 p-3 space-y-2 rounded">
                    <div class="flex items-center justify-between gap-2">
                        <label class="text-[11px] font-mono text-amber-300 uppercase font-bold">Imagen / Portada</label>
                        <button type="button" onclick="ui.clearOrbitaEditorImage('offnews')" class="min-h-[44px] px-2.5 py-1 bg-red-950/60 border border-mars-magenta/40 text-red-300 hover:bg-mars-magenta text-[11px] font-bold uppercase rounded">🗑️ Quitar foto</button>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input aria-label="Seleccionar archivo de imagen" type="file" accept="image/*" onchange="ui.processNanoBananaImageFile(this, 'offnews-img-data', 'offnews-img-preview', 'offnews-img-url')" class="min-h-[44px] w-full text-xs text-slate-300 bg-slate-950 border border-slate-700 p-2">
                        <input aria-label="Enlace URL de imagen de la noticia" type="url" id="offnews-img-url" value="${this.escapeAttr(pImgUrl)}" oninput="if(this.value.trim()){const d=document.getElementById('offnews-img-data');if(d)d.value='';} ui.previewNanoBananaUrl(this.value, 'offnews-img-preview')" placeholder="O pega enlace https://..." class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-white font-mono">
                        <select id="offnews-img-fit" aria-label="Encuadre de imagen" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-white font-mono">
                            <option value="cover">Encuadre: Rellenar / Recortar</option>
                            <option value="contain">Encuadre: Imagen real completa</option>
                        </select>
                    </div>
                    <input type="hidden" id="offnews-img-data" value="">
                    <div id="offnews-img-preview" class="hidden"></div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Fuente / Autor</label>
                        <input aria-label="Nombre de la fuente" type="text" id="offnews-source-name" value="${this.escapeAttr(pSrcName)}" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-white">
                    </div>
                    <div>
                        <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Enlace externo de referencia</label>
                        <input aria-label="Enlace URL de la fuente" type="url" id="offnews-source-url" value="${this.escapeAttr(pSrcUrl)}" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-white font-mono">
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label class="text-[11px] font-mono text-amber-300 uppercase block mb-1">Conexión MARS-KET (ES)</label>
                        <textarea aria-label="Conexión MARS-KET" id="offnews-impact" rows="2" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-slate-200"></textarea>
                    </div>
                    <div>
                        <label class="text-[11px] font-mono text-cyan-300 uppercase block mb-1">Pregunta Debate (ES)</label>
                        <textarea aria-label="Pregunta de debate" id="offnews-debate" rows="2" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-slate-200"></textarea>
                    </div>
                </div>
            </div>
        `;
        const actions = `
            <button type="button" id="offnews-submit-btn" onclick="ui.submitOfficialNews()" class="min-h-[44px] px-6 py-2 bg-amber-500 text-black hover:bg-white text-xs font-black uppercase transition-colors">Guardar Artículo en Órbita</button>
        `;
        this.showModal("Redacción «Órbita.» // Nuevo Artículo", html, actions, 'max-w-5xl');
        this.updateOrbitaEditorMetrics('offnews');
        if (pImgUrl) {
            setTimeout(() => {
                this.previewNanoBananaUrl(pImgUrl, 'offnews-img-preview');
                if (/^https?:\/\//i.test(pImgUrl) && typeof this.fetchRemoteImageToMediaInput === 'function') {
                    this.fetchRemoteImageToMediaInput(pImgUrl, 'offnews-img-data', 'offnews-img-preview', 'offnews-img-url');
                }
            }, 30);
        }
    },

    openOrbitaDraftFromDoc15(coId, phase) {
        if (!this.canModeratePressReleases()) return this.notify("Solo Lengua o Coordinación pueden redactar borradores desde publicaciones de Lengua en Órbita.", "error");
        const co = state.data.companies?.[coId];
        const phUp = String(phase || '').toUpperCase();
        const meta = this.getLenPublicationMeta ? this.getLenPublicationMeta(phUp) : { shortName: `Publicación Fase ${phUp}`, definite: `la publicación de Fase ${phUp}` };
        const lenPrMap = { I: 'lenPressRelease', II: 'lenAd', III: 'lenReportage', IV: 'lenNews' };
        const dKey = lenPrMap[phUp];
        const delivPr = dKey ? co?.deliverables?.[dKey] : null;
        const pr = co?.pressReleases?.[phase] || null;
        this.modalPublishOfficialNews(null, 'marsket');
        setTimeout(() => {
            const originEl = document.getElementById('offnews-origin');
            const catEl = document.getElementById('offnews-category');
            const titleEl = document.getElementById('offnews-title');
            const subEl = document.getElementById('offnews-subtitle');
            const srcEl = document.getElementById('offnews-source-name');
            const srcUrlEl = document.getElementById('offnews-source-url');
            const coSelEl = document.getElementById('offnews-company-id');
            const srcTypeEl = document.getElementById('offnews-source-type');
            const doc15PhEl = document.getElementById('offnews-doc15-phase');
            if (originEl) originEl.value = 'SIMULATION';
            if (coSelEl && coId) coSelEl.value = coId;
            if (srcTypeEl) srcTypeEl.value = 'DOC_15';
            if (doc15PhEl && phase) doc15PhEl.value = phUp;
            if (catEl) catEl.value = `MARS-KET 2.0 · FASE ${phase}`;
            if (titleEl && co) titleEl.value = `${meta.shortName} de ${co.name} (Fase ${phase})`;
            if (subEl && co) subEl.value = `Resumen editorial redactado a partir de ${meta.definite} entregado/a por ${co.name} en Fase ${phase}.`;
            if (srcEl && co) srcEl.value = `Órbita. / Dossier ${co.name}`;
            const prUrl = pr?.driveUrl || pr?.docUrl || delivPr?.driveUrl || delivPr?.url || '';
            if (srcUrlEl && prUrl) srcUrlEl.value = prUrl;
        }, 40);
    },

    openOrbitaDraftFromMktAction(coId, campId, actId) {
        if (!this.canModeratePressReleases()) return this.notify("Solo Lengua o Coordinación pueden redactar borradores en Órbita.", "error");
        const co = state.data.companies?.[coId];
        const camp = (co?.marketingCampaigns || []).find(c => String(c.id) === String(campId));
        const act = (camp?.executedActions || []).find(a => String(a.id) === String(actId));
        if (!co || !camp || !act) return this.notify("Acción publicitaria no encontrada.", "warning");
        this.modalPublishOfficialNews(null, 'marsket');
        setTimeout(() => {
            const originEl = document.getElementById('offnews-origin');
            const catEl = document.getElementById('offnews-category');
            const titleEl = document.getElementById('offnews-title');
            const subEl = document.getElementById('offnews-subtitle');
            const srcEl = document.getElementById('offnews-source-name');
            const srcUrlEl = document.getElementById('offnews-source-url');
            const coSelEl = document.getElementById('offnews-company-id');
            const srcTypeEl = document.getElementById('offnews-source-type');
            const mCampEl = document.getElementById('offnews-mkt-camp-id');
            const mActEl = document.getElementById('offnews-mkt-act-id');
            if (originEl) originEl.value = 'SIMULATION';
            if (coSelEl) coSelEl.value = coId;
            if (srcTypeEl) srcTypeEl.value = 'MKT_ACTION';
            if (mCampEl) mCampEl.value = campId;
            if (mActEl) mActEl.value = actId;
            if (catEl) catEl.value = `MARS-KET 2.0 · MARKETING`;
            if (titleEl) titleEl.value = `${co.name} lanza campaña: ${act.title}`;
            if (subEl) subEl.value = act.desc ? `Acción publicitaria (${camp.packageName || 'MKT'}): ${act.desc}` : `Acción publicitaria destacada dentro del paquete ${camp.packageName || 'Marketing'}.`;
            if (srcEl) srcEl.value = `Órbita. / MKT ${co.name}`;
            const rawActUrl = act.driveUrl || act.url || '';
            if (srcUrlEl && rawActUrl && this.safeHref(rawActUrl) !== '#') srcUrlEl.value = rawActUrl;
        }, 40);
    },

    async submitOfficialNews() {
        if (!this.canModeratePressReleases()) return;
        if (this.acquireActionLock && !this.acquireActionLock('submit-orbita-news', 3000)) return;
        const getVal = (id) => (document.getElementById(id)?.value || '').trim();
        const title = getVal('offnews-title');
        const body = getVal('offnews-body');
        if (!title || !body) return this.notify("El titular y el cuerpo del artículo en español son obligatorios.", "error");
        const rawSourceUrlNew = getVal('offnews-source-url');
        if (rawSourceUrlNew && this.safeHref(rawSourceUrlNew) === '#') {
            return this.notify("La URL de la fuente original debe comenzar por https:// o http://.", "error");
        }

        const submitBtn = document.getElementById('offnews-submit-btn');
        const prevBtnText = submitBtn ? submitBtn.textContent : 'Guardar Artículo en Órbita';
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = '⏳ Guardando...';
        }
        try {
            const isCoordOnly = this.isNewsCoordinator();
            const section = isCoordOnly ? (getVal('offnews-section') || 'industria') : 'marsket';
            const publishMode = isCoordOnly ? (getVal('offnews-publish-mode') === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT') : 'DRAFT';
            const origin = getVal('offnews-origin') === 'SIMULATION' ? 'SIMULATION' : 'REAL';
            const placementChoice = getVal('offnews-placement') || 'archive';
            const subtitle = getVal('offnews-subtitle');
            if (typeof this.waitForMediaUpload === 'function') {
                await this.waitForMediaUpload('offnews-img-data');
            }
            const imgUrl = getVal('offnews-img-url');
            const imgData = getVal('offnews-img-data');
            const finalImg = imgData || imgUrl || null;

            let titleEn = getVal('offnews-title-en');
            let subtitleEn = getVal('offnews-subtitle-en');
            let bodyEn = getVal('offnews-body-en');
            if (!titleEn || !bodyEn) {
                if (submitBtn) submitBtn.textContent = '⏳ Traduciendo y guardando...';
                this.notify("Generando traducción automática al inglés...", "info");
                this._lastTranslateFailed = false;
                const [tEn, sEn, bEn] = await Promise.all([
                    !titleEn ? this.autoTranslateText(title, 'es', 'en') : Promise.resolve(titleEn),
                    (!subtitleEn && subtitle) ? this.autoTranslateText(subtitle, 'es', 'en') : Promise.resolve(subtitleEn),
                    !bodyEn ? this.autoTranslateText(body, 'es', 'en') : Promise.resolve(bodyEn)
                ]);
                titleEn = tEn;
                subtitleEn = sEn;
                bodyEn = bEn;
                if (this._lastTranslateFailed) {
                    this.notify("⚠️ No se pudo completar la traducción automática al inglés; se guardó el borrador con el texto base.", "warning");
                }
            }

            const curEd = this.getOrbitaEditionNumber();
            const nowTs = Date.now();
            const linkedCoId = getVal('offnews-company-id') || null;
            const linkedCo = linkedCoId ? state.data.companies?.[linkedCoId] : null;
            const sourceType = getVal('offnews-source-type') || null;
            const doc15Phase = getVal('offnews-doc15-phase') || null;
            const mktCampId = getVal('offnews-mkt-camp-id') || null;
            const mktActId = getVal('offnews-mkt-act-id') || null;
            const item = state.normalizeNewsItem({
                id: 'NEWS-' + nowTs,
                userEdited: true,
                section,
                origin,
                status: publishMode,
                editionNumber: isCoordOnly ? Math.max(1, curEd) : null,
                category: getVal('offnews-category') || 'ÓRBITA.',
                categoryEn: getVal('offnews-category-en') || 'ORBITA',
                title,
                subtitle,
                body,
                titleEn,
                subtitleEn,
                bodyEn,
                imageUrl: finalImg,
                imageFit: getVal('offnews-img-fit') === 'contain' ? 'contain' : 'cover',
                sourceName: getVal('offnews-source-name') || 'Consejo Editorial AEE',
                sourceUrl: getVal('offnews-source-url'),
                marsketImpact: getVal('offnews-impact'),
                debateQuestion: getVal('offnews-debate'),
                publishedAt: nowTs,
                updatedAt: nowTs,
                placementUpdatedAt: nowTs,
                publishedDate: (typeof state._formatMadridDate === 'function') ? state._formatMadridDate(nowTs) : new Date(nowTs).toLocaleDateString('es-ES', { timeZone: 'Europe/Madrid' }),
                placement: placementChoice,
                featured: publishMode === 'PUBLISHED' && placementChoice === 'front',
                phase: 'ALL',
                classGroup: 'ALL',
                coId: linkedCoId,
                companyName: linkedCo ? (linkedCo.name || linkedCoId) : null,
                sourceType,
                ...(doc15Phase ? { doc15Phase } : {}),
                mktCampId,
                mktActId,
                authorRole: state.user?.role || 'COORD',
                author: state.user?.name || 'Coordinación AEE'
            });

            state.data.news = state.data.news || [];
            let changedItems = [];
            if (item) {
                const beforeSnap = this._snapshotOrbitaNewsFlags ? this._snapshotOrbitaNewsFlags(state.data.news) : null;
                state.data.news.unshift(item);
                state.data.news = state.resolveFeaturedNews(state.data.news);
                changedItems = this._collectModifiedOrbitaNews
                    ? this._collectModifiedOrbitaNews(beforeSnap, state.data.news, [item.id])
                    : [item];
            }
            try { sessionStorage.removeItem('orbita_editor_autosave_offnews'); } catch (e) {}
            this.newsSectionTab = section;
            this.closeModal();
            this.render();
            const saveOpts = changedItems.length === 1
                ? { upsertNewsItem: changedItems[0] }
                : { upsertNewsItems: changedItems.length > 0 ? changedItems : (item ? [item] : []) };
            const saveRes = await state.saveOrbitaToCloud('digital', saveOpts);
            if (saveRes.ok) {
                if (publishMode === 'DRAFT') {
                    this.notify(`Borrador guardado en redacción (oculto al alumnado y VIP-0000).`, "success");
                } else {
                    ui.pushNotification('ALL', 'ALL', `📰 Órbita: 1 nueva noticia publicada en el periódico ("${title}").`, 'info', { view: 'news', groupKey: 'orbita_news', count: 1 });
                    this.notify(`Artículo publicado y confirmado en el servidor.`, "success");
                    if (linkedCoId && typeof state.fetchFromCloud === 'function') {
                        await state.fetchFromCloud(true);
                        this.render();
                    }
                }
            } else {
                this.notify(`⚠️ Guardado en local, pero no confirmado en el servidor: ${saveRes.error || 'Sin red'}`, "warning");
            }
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = prevBtnText;
            }
        }
    },

    publishOrbitaDraftEdition() {
        if (!this.isNewsCoordinator()) return this.notify("Acceso restringido a Coordinación.", "error");
        const list = Array.isArray(state.data.news) ? state.data.news : [];
        const drafts = list.filter(n => n && n.status === 'DRAFT');
        if (drafts.length === 0) {
            return this.notify("No hay artículos en borrador pendientes de publicar.", "info");
        }
        const curEd = this.getOrbitaEditionNumber();
        const nextEd = curEd + 1;
        this.confirmAction(
            `Publicar borrador en Órbita Digital.`,
            `Se publicarán ${drafts.length} artículo(s) en borrador y pasarán a ser visibles en la Edición Digital para alumnado, profesorado y acceso invitado VIP-0000.`,
            async () => {
                const nowTs = Date.now();
                const isoDate = state._toMadridIsoDate(nowTs);
                const dateLabel = new Date(nowTs).toLocaleDateString('es-ES');
                const beforeSnap = this._snapshotOrbitaNewsFlags ? this._snapshotOrbitaNewsFlags(list) : null;
                const publishedIds = drafts.map(d => d && d.id).filter(Boolean);
                state.data.news = list.map(n => {
                    if (!n || n.status !== 'DRAFT') return n;
                    return {
                        ...n,
                        status: 'PUBLISHED',
                        editionNumber: nextEd,
                        publishedAt: nowTs,
                        updatedAt: nowTs,
                        publishedDate: dateLabel,
                        publishedIsoDate: isoDate
                    };
                });
                state.data.config = state.data.config || {};
                state.data.config.orbita = { ...(state.data.config.orbita || {}), currentEditionNumber: nextEd };
                state.data.news = state.resolveFeaturedNews(state.data.news);
                const changedItems = this._collectModifiedOrbitaNews
                    ? this._collectModifiedOrbitaNews(beforeSnap, state.data.news, publishedIds)
                    : state.data.news.filter(n => n && publishedIds.includes(n.id));
                this.orbitaDraftPreview = false;
                this.render();
                const saveRes = await state.saveOrbitaToCloud('digital', {
                    upsertNewsItems: changedItems,
                    orbitaConfig: state.data.config.orbita
                });
                if (saveRes.ok) {
                    ui.pushNotification('ALL', 'ALL', `📰 Órbita: ${drafts.length} ${drafts.length === 1 ? 'nueva noticia publicada' : 'nuevas noticias publicadas'} en el periódico.`, 'info', { view: 'news', groupKey: 'orbita_news', count: drafts.length });
                    this.notify(`Publicados ${drafts.length} artículo(s) y confirmados en el servidor.`, "success");
                    if (drafts.some(d => d && d.coId) && typeof state.fetchFromCloud === 'function') {
                        await state.fetchFromCloud(true);
                        this.render();
                    }
                } else {
                    this.notify(`⚠️ Publicado en local, pero falló el guardado en servidor: ${saveRes.error || 'Sin red'}`, "warning");
                }
            }
        );
    },

    _snapshotOrbitaNewsFlags(list) {
        const map = new Map();
        (Array.isArray(list) ? list : []).forEach(n => {
            if (!n || !n.id) return;
            map.set(String(n.id), `${n.placement || ''}|${n.featured ? 1 : 0}|${Number(n.subOrder) || 0}|${n.status || ''}|${Number(n.updatedAt) || 0}`);
        });
        return map;
    },

    _collectModifiedOrbitaNews(beforeMap, afterList, primaryIds = []) {
        const primarySet = new Set((Array.isArray(primaryIds) ? primaryIds : [primaryIds]).filter(Boolean).map(String));
        const changed = [];
        const nowTs = Date.now();
        (Array.isArray(afterList) ? afterList : []).forEach(n => {
            if (!n || !n.id) return;
            const idStr = String(n.id);
            const sig = `${n.placement || ''}|${n.featured ? 1 : 0}|${Number(n.subOrder) || 0}|${n.status || ''}|${Number(n.updatedAt) || 0}`;
            if (primarySet.has(idStr)) {
                changed.push(n);
            } else if (!beforeMap || beforeMap.get(idStr) !== sig) {
                n.updatedAt = Math.max(Number(n.updatedAt) || 0, nowTs);
                changed.push(n);
            }
        });
        return changed;
    },

    async _persistOrbitaDigital(okMsg, okType = 'success', atomicOpts = null) {
        if (typeof state.saveOrbitaToCloud === 'function') {
            const res = await state.saveOrbitaToCloud('digital', atomicOpts);
            if (res.ok) {
                if (okMsg) this.notify(okMsg, okType);
            } else {
                this.notify(`⚠️ Guardado en local, pero no confirmado en el servidor: ${res.error || 'Sin red'}`, 'warning');
            }
            return res;
        }
        state.save();
        if (okMsg) this.notify(okMsg, okType);
        return { ok: true };
    },

    deleteOfficialNews(newsId) {
        if (!this.isNewsCoordinator()) return this.notify("Solo Coordinación puede retirar artículos.", "error");
        this.confirmAction(
            "¿Retirar artículo de Órbita?",
            "Se eliminará el artículo de todas las sesiones y se añadirá a la lista de borrados para evitar que vuelva a aparecer.",
            async () => {
                const beforeSnap = this._snapshotOrbitaNewsFlags ? this._snapshotOrbitaNewsFlags(state.data.news) : null;
                state.data.deletedNewsIds = Array.from(new Set([...(state.data.deletedNewsIds || []), String(newsId)]));
                state.data.deletedOfficialNewsIds = state.data.deletedNewsIds;
                state.data.news = (state.data.news || []).filter(n => String(n.id) !== String(newsId));
                state.data.news = state.resolveFeaturedNews(state.data.news);
                const changedByResolve = this._collectModifiedOrbitaNews
                    ? this._collectModifiedOrbitaNews(beforeSnap, state.data.news, [])
                    : [];
                if (this.activeFullArticleReader && String(this.activeFullArticleReader.id) === String(newsId)) {
                    this.activeFullArticleReader = null;
                }
                this.render();
                const delOpts = { deleteNewsId: String(newsId) };
                if (changedByResolve.length > 0) delOpts.upsertNewsItems = changedByResolve;
                await this._persistOrbitaDigital("Artículo retirado de Órbita.", "info", delOpts);
            }
        );
    },

    modalEditOfficialNews(newsId) {
        if (!this.canModeratePressReleases()) return this.notify("Acceso restringido a Lengua y Coordinación.", "error");
        const news = (state.data.news || []).find(n => String(n.id) === String(newsId));
        if (!news) return this.notify("Artículo no encontrado.", "error");
        if (!this.canEditOrbitaDraft(news)) return this.notify("Solo Coordinación puede editar artículos ya publicados o ajenos.", "error");
        const isCoordOnly = this.isNewsCoordinator();
        const articleSections = this.getOrbitaSections().filter(s => s.kind === 'articles');
        const curSec = isCoordOnly ? (articleSections.some(s => s.id === news.section) ? news.section : 'industria') : 'marsket';
        const curStatus = (!isCoordOnly || news.status === 'DRAFT') ? 'DRAFT' : 'PUBLISHED';
        const curOrigin = news.origin === 'SIMULATION' ? 'SIMULATION' : 'REAL';
        const curPlacement = news.placement === 'front' ? 'front' : (news.placement === 'sub' ? 'sub' : 'archive');
        const curPreviewSrc = news.imageUrl ? this.getNewsImageSrc(news.imageUrl) : '';

        const html = `
            <div class="space-y-3">
                <div class="px-3 py-2 bg-slate-900 border border-slate-700 text-xs font-mono text-slate-300">
                    ${curStatus === 'PUBLISHED' ? `Editando artículo publicado (corrige in-situ sin cambiar de edición).` : `Editando borrador (oculto al alumnado hasta publicar).`}
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                        <label class="text-[11px] font-mono text-amber-300 uppercase block mb-1 font-bold">Sección</label>
                        <select aria-label="Sección de la noticia" id="offnews-edit-section" onchange="ui.syncOrbitaSectionKicker(this.value, 'offnews-edit')" ${isCoordOnly ? '' : 'disabled'} class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-sm text-white disabled:opacity-70">
                            ${articleSections.filter(s => isCoordOnly || s.id === 'marsket').map(s => `<option value="${this.escapeAttr(s.id)}" ${curSec === s.id ? 'selected' : ''}>${this.escapeHTML(s.titleEs)}</option>`).join('')}
                        </select>
                    </div>
                    <div>
                        <label class="text-[11px] font-mono text-cyan-300 uppercase block mb-1 font-bold">Ubicación</label>
                        <select aria-label="Posición en portada" id="offnews-edit-placement" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-sm text-white">
                            <option value="front" ${curPlacement === 'front' ? 'selected' : ''}>Portada Principal</option>
                            <option value="sub" ${curPlacement === 'sub' ? 'selected' : ''}>Sub-portada</option>
                            <option value="archive" ${curPlacement === 'archive' ? 'selected' : ''}>Solo en su Sección</option>
                        </select>
                    </div>
                    <div>
                        <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Estado</label>
                        <select aria-label="Estado de publicación" id="offnews-edit-status" ${isCoordOnly ? '' : 'disabled'} class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-sm text-white disabled:opacity-70">
                            ${isCoordOnly ? `<option value="PUBLISHED" ${curStatus === 'PUBLISHED' ? 'selected' : ''}>PUBLICADO</option>` : ''}
                            <option value="DRAFT" ${curStatus === 'DRAFT' ? 'selected' : ''}>BORRADOR (Oculto)</option>
                        </select>
                    </div>
                    <div>
                        <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Origen</label>
                        <select aria-label="Origen de la noticia" id="offnews-edit-origin" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-sm text-white">
                            <option value="REAL" ${curOrigin === 'REAL' ? 'selected' : ''}>ACTUALIDAD REAL</option>
                            <option value="SIMULATION" ${curOrigin === 'SIMULATION' ? 'selected' : ''}>SIMULACIÓN MARS-KET</option>
                        </select>
                    </div>
                </div>
                <div class="bg-slate-900/70 border border-slate-800 p-3 rounded">
                    <label for="offnews-edit-company-id" class="text-[11px] font-mono text-mars-cyan uppercase block mb-1 font-bold">Startup Protagonista (Opcional · Vincula a Liga y Medallas)</label>
                    <select id="offnews-edit-company-id" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-white font-mono">
                        <option value="">-- Sin empresa vinculada (noticia general) --</option>
                        ${Object.entries(state.data.companies || {})
                            .filter(([, c]) => Boolean(c) && (isCoordOnly || !(c.isTestCompany || String(c.classGroup || '').toUpperCase() === 'TEST')))
                            .sort((a, b) => String(a[1].classGroup || 'A').localeCompare(String(b[1].classGroup || 'A')) || String(a[1].name || a[0]).localeCompare(String(b[1].name || b[0])))
                            .map(([cId, cObj]) => `<option value="${this.escapeAttr(cId)}" ${String(news.coId || '') === String(cId) ? 'selected' : ''}>[${this.escapeHTML(cObj.classGroup || 'A')}] ${this.escapeHTML(cObj.name || cId)}</option>`)
                            .join('')}
                    </select>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 pt-1">
                    <div class="flex flex-wrap gap-1.5">
                        <button type="button" id="offnews-edit-tabbtn-es" onclick="ui.switchOrbitaEditorTab('offnews-edit', 'es')" class="min-h-[44px] px-4 py-1.5 bg-amber-400 text-black font-black text-xs uppercase rounded-t">🇪🇸 Español</button>
                        <button type="button" id="offnews-edit-tabbtn-en" onclick="ui.switchOrbitaEditorTab('offnews-edit', 'en')" class="min-h-[44px] px-4 py-1.5 bg-slate-900 text-slate-300 border border-slate-700 font-bold text-xs uppercase rounded-t hover:text-white">🇬🇧 English</button>
                        <button type="button" id="offnews-edit-tabbtn-preview" onclick="ui.switchOrbitaEditorTab('offnews-edit', 'preview')" class="min-h-[44px] px-4 py-1.5 bg-slate-900 text-slate-300 border border-slate-700 font-bold text-xs uppercase rounded-t hover:text-white">👁️ Vista Previa</button>
                    </div>
                    <button type="button" id="offnews-edit-btn-translate" onclick="ui.translateOrbitaEditorToEnglish('offnews-edit')" class="min-h-[44px] px-3 py-1 bg-cyan-950 border border-cyan-500/60 text-cyan-200 hover:bg-cyan-800 text-xs font-bold uppercase rounded mb-1">🌐 Traducir ES → EN</button>
                </div>

                <div id="offnews-edit-tab-es" class="space-y-3">
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Antetítulo (ES)</label>
                            <input aria-label="Categoría de la noticia en español" type="text" id="offnews-edit-category" value="${this.escapeAttr(news.category || '')}" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-amber-300 uppercase font-mono">
                        </div>
                        <div class="sm:col-span-2">
                            <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Titular (ES) *</label>
                            <input aria-label="Titular de la noticia en español" type="text" id="offnews-edit-title" value="${this.escapeAttr(news.title || '')}" oninput="ui.updateOrbitaEditorMetrics('offnews-edit')" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2.5 text-sm text-white font-bold">
                        </div>
                    </div>
                    <div>
                        <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Entradilla (ES)</label>
                        <textarea aria-label="Entradilla de la noticia en español" id="offnews-edit-subtitle" rows="2" oninput="ui.updateOrbitaEditorMetrics('offnews-edit')" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-sm text-slate-200">${this.escapeHTML(news.subtitle || '')}</textarea>
                    </div>
                    <div>
                        <div class="flex flex-wrap justify-between items-center gap-2 mb-1">
                            <label class="text-[11px] font-mono text-slate-300 uppercase font-bold">Cuerpo (ES) *</label>
                            <span id="offnews-edit-metrics" class="text-[11px] font-mono text-slate-400"></span>
                        </div>
                        ${this.renderOrbitaFormatToolbar('offnews-edit-body')}
                        <textarea aria-label="Cuerpo de la noticia en español" id="offnews-edit-body" rows="11" oninput="ui.updateOrbitaEditorMetrics('offnews-edit')" onkeydown="ui.handleOrbitaEditorKeydown(event, 'offnews-edit-body')" class="min-h-[240px] resize-y w-full bg-slate-950 border border-slate-700 p-3 text-sm text-white leading-relaxed">${this.escapeHTML(news.body || '')}</textarea>
                    </div>
                </div>

                <div id="offnews-edit-tab-en" class="hidden space-y-3">
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label class="text-[11px] font-mono text-cyan-300 uppercase block mb-1">Kicker (EN)</label>
                            <input aria-label="Categoría de la noticia en inglés" type="text" id="offnews-edit-category-en" value="${this.escapeAttr(news.categoryEn || '')}" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-cyan-300 uppercase font-mono">
                        </div>
                        <div class="sm:col-span-2">
                            <label class="text-[11px] font-mono text-cyan-300 uppercase block mb-1">Headline (EN)</label>
                            <input aria-label="Titular de la noticia en inglés" type="text" id="offnews-edit-title-en" value="${this.escapeAttr(news.titleEn || '')}" oninput="ui.updateOrbitaEditorMetrics('offnews-edit')" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2.5 text-sm text-white font-bold">
                        </div>
                    </div>
                    <div>
                        <label class="text-[11px] font-mono text-cyan-300 uppercase block mb-1">Subheadline (EN)</label>
                        <textarea aria-label="Entradilla de la noticia en inglés" id="offnews-edit-subtitle-en" rows="2" oninput="ui.updateOrbitaEditorMetrics('offnews-edit')" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-sm text-slate-200">${this.escapeHTML(news.subtitleEn || '')}</textarea>
                    </div>
                    <div>
                        <label class="text-[11px] font-mono text-cyan-300 uppercase block mb-1">Body (EN)</label>
                        ${this.renderOrbitaFormatToolbar('offnews-edit-body-en')}
                        <textarea aria-label="Cuerpo de la noticia en inglés" id="offnews-edit-body-en" rows="11" oninput="ui.updateOrbitaEditorMetrics('offnews-edit')" onkeydown="ui.handleOrbitaEditorKeydown(event, 'offnews-edit-body-en')" class="min-h-[240px] resize-y w-full bg-slate-950 border border-slate-700 p-3 text-sm text-white leading-relaxed">${this.escapeHTML(news.bodyEn || '')}</textarea>
                    </div>
                </div>

                <div id="offnews-edit-tab-preview" class="hidden"></div>

                <div class="bg-slate-900 border border-slate-700 p-3 space-y-2 rounded">
                    <div class="flex items-center justify-between gap-2">
                        <label class="text-[11px] font-mono text-amber-300 uppercase font-bold">Imagen</label>
                        <div class="flex items-center gap-3">
                            ${curPreviewSrc ? `<label class="mars-checkbox-label inline-flex items-center gap-1.5 text-xs text-red-300 font-mono cursor-pointer"><input type="checkbox" id="offnews-edit-clear-img" class="mars-touch-input"><span class="mars-checkbox-visual"></span><span>Quitar foto</span></label>` : ''}
                            <button type="button" onclick="ui.clearOrbitaEditorImage('offnews-edit')" class="min-h-[44px] px-2.5 py-1 bg-red-950/60 border border-mars-magenta/40 text-red-300 hover:bg-mars-magenta text-[11px] font-bold uppercase rounded">🗑️ Limpiar</button>
                        </div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input aria-label="Seleccionar archivo de imagen" type="file" accept="image/*" onchange="const c=document.getElementById('offnews-edit-clear-img'); if(c) c.checked=false; ui.processNanoBananaImageFile(this, 'offnews-edit-img-data', 'offnews-edit-img-preview', 'offnews-edit-img-url')" class="min-h-[44px] w-full text-xs text-slate-300 bg-slate-950 border border-slate-700 p-2">
                        <input aria-label="Enlace URL de imagen de la noticia" type="url" id="offnews-edit-img-url" value="${this.escapeAttr(news.imageUrl && !String(news.imageUrl).startsWith('data:') ? news.imageUrl : '')}" oninput="const c=document.getElementById('offnews-edit-clear-img'); if(c) c.checked=false; if(this.value.trim()){const d=document.getElementById('offnews-edit-img-data');if(d)d.value='';} ui.previewNanoBananaUrl(this.value, 'offnews-edit-img-preview')" placeholder="O pega enlace https://..." class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-white font-mono">
                        <select id="offnews-edit-img-fit" aria-label="Encuadre de imagen" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-white font-mono">
                            <option value="cover" ${(news.imageFit || 'cover') === 'cover' ? 'selected' : ''}>Encuadre: Rellenar / Recortar</option>
                            <option value="contain" ${news.imageFit === 'contain' ? 'selected' : ''}>Encuadre: Imagen real completa</option>
                        </select>
                    </div>
                    <input type="hidden" id="offnews-edit-img-data" value="${this.escapeAttr(news.imageUrl && String(news.imageUrl).startsWith('data:') ? news.imageUrl : '')}">
                    <div id="offnews-edit-img-preview" class="${curPreviewSrc ? '' : 'hidden'}">
                        ${curPreviewSrc ? `<img src="${this.escapeAttr(curPreviewSrc)}" alt="Vista previa de imagen" class="max-h-36 object-contain mt-1 border border-slate-700">` : ''}
                    </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Conexión MARS-KET (Opcional)</label>
                        <textarea aria-label="Conexión MARS-KET" id="offnews-edit-impact" rows="2" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-slate-200">${this.escapeHTML(news.marsketImpact || '')}</textarea>
                    </div>
                    <div>
                        <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Pregunta Debate (Opcional)</label>
                        <textarea aria-label="Pregunta de debate" id="offnews-edit-debate" rows="2" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-slate-200">${this.escapeHTML(news.debateQuestion || '')}</textarea>
                    </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Fuente</label>
                        <input aria-label="Nombre de la fuente" type="text" id="offnews-edit-source" value="${this.escapeAttr(news.sourceName || '')}" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-white">
                    </div>
                    <div>
                        <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Enlace Fuente</label>
                        <input aria-label="Enlace URL de la fuente" type="url" id="offnews-edit-source-url" value="${this.escapeAttr(news.sourceUrl || '')}" class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-white font-mono">
                    </div>
                </div>
            </div>
        `;
        const actions = `<button type="button" onclick="ui.submitEditOfficialNews('${this.escapeJsArg(newsId)}')" class="min-h-[44px] px-6 py-2 bg-amber-500 text-black hover:bg-white text-xs font-black uppercase">Guardar Cambios</button>`;
        this.showModal("Corregir Artículo // Órbita.", html, actions, 'max-w-5xl');
        this.updateOrbitaEditorMetrics('offnews-edit');
    },

    async submitEditOfficialNews(newsId) {
        if (!this.canModeratePressReleases()) return;
        const news = (state.data.news || []).find(n => String(n.id) === String(newsId));
        if (!news || !this.canEditOrbitaDraft(news)) return;
        const isCoordOnly = this.isNewsCoordinator();
        if (this.acquireActionLock && !this.acquireActionLock('edit-orbita-news-' + newsId, 2000)) return;
        if (typeof this.waitForMediaUpload === 'function') {
            await this.waitForMediaUpload('offnews-edit-img-data');
        }
        const getVal = (id) => (document.getElementById(id)?.value || '').trim();
        const title = getVal('offnews-edit-title');
        const body = getVal('offnews-edit-body');
        if (!title || !body) return this.notify("Titular y cuerpo obligatorios.", "error");
        const rawEditSourceUrl = getVal('offnews-edit-source-url');
        if (rawEditSourceUrl && this.safeHref(rawEditSourceUrl) === '#') {
            return this.notify("La URL de la fuente original debe comenzar por https:// o http://.", "error");
        }

        const prevNewsSnap = JSON.parse(JSON.stringify(state.data.news || []));
        const wasDraft = String(news.status || '').toUpperCase() === 'DRAFT';
        const nextStatus = isCoordOnly ? (getVal('offnews-edit-status') === 'DRAFT' ? 'DRAFT' : 'PUBLISHED') : 'DRAFT';
        const prevCoId = news.coId || null;

        news.userEdited = true;
        news.section = isCoordOnly ? (getVal('offnews-edit-section') || news.section || 'industria') : 'marsket';
        if (!isCoordOnly) news.authorRole = 'LEN';
        const nextPlacement = getVal('offnews-edit-placement') || 'archive';
        news.placement = nextPlacement;
        news.featured = (nextStatus === 'PUBLISHED' && nextPlacement === 'front');
        news.placementUpdatedAt = Date.now();
        news.category = getVal('offnews-edit-category') || news.category || '';
        news.categoryEn = getVal('offnews-edit-category-en');
        news.marsketImpact = getVal('offnews-edit-impact');
        news.debateQuestion = getVal('offnews-edit-debate');
        news.status = nextStatus;
        if (wasDraft && nextStatus === 'PUBLISHED') {
            const pubNowTs = Date.now();
            news.publishedAt = pubNowTs;
            news.editionNumber = Math.max(1, typeof this.getOrbitaEditionNumber === 'function' ? this.getOrbitaEditionNumber() : (Number(state.data?.config?.orbita?.currentEditionNumber) || 1));
            news.publishedDate = (typeof state._formatMadridDate === 'function')
                ? state._formatMadridDate(pubNowTs)
                : new Date(pubNowTs).toLocaleDateString('es-ES', { timeZone: 'Europe/Madrid' });
            news.publishedIsoDate = (typeof state._toMadridIsoDate === 'function')
                ? state._toMadridIsoDate(pubNowTs)
                : new Date(pubNowTs).toISOString().slice(0, 10);
        }
        news.origin = getVal('offnews-edit-origin') === 'SIMULATION' ? 'SIMULATION' : 'REAL';
        news.title = title;
        news.titleEn = getVal('offnews-edit-title-en');
        news.subtitle = getVal('offnews-edit-subtitle');
        news.subtitleEn = getVal('offnews-edit-subtitle-en');
        news.body = body;
        news.bodyEn = getVal('offnews-edit-body-en');
        news.sourceName = getVal('offnews-edit-source') || news.sourceName || 'Órbita.';
        news.sourceUrl = getVal('offnews-edit-source-url');
        const nextEditCoId = getVal('offnews-edit-company-id') || null;
        const nextEditCo = nextEditCoId ? state.data.companies?.[nextEditCoId] : null;
        news.coId = nextEditCoId;
        news.companyName = nextEditCo ? (nextEditCo.name || nextEditCoId) : null;
        const clearImg = Boolean(document.getElementById('offnews-edit-clear-img')?.checked);
        const imgUrl = getVal('offnews-edit-img-url');
        const imgData = getVal('offnews-edit-img-data');
        if (clearImg) {
            news.imageUrl = '';
        } else if (imgUrl) {
            news.imageUrl = imgUrl;
        } else if (imgData) {
            news.imageUrl = imgData;
        }
        news.imageFit = getVal('offnews-edit-img-fit') === 'contain' ? 'contain' : 'cover';
        news.updatedAt = Date.now();

        const beforeSnap = this._snapshotOrbitaNewsFlags ? this._snapshotOrbitaNewsFlags(prevNewsSnap) : null;
        state.data.news = state.resolveFeaturedNews(state.data.news);
        const changedItems = this._collectModifiedOrbitaNews
            ? this._collectModifiedOrbitaNews(beforeSnap, state.data.news, [news.id])
            : [news];
        const persistRes = await this._persistOrbitaDigital(
            "Artículo actualizado y confirmado en el servidor.",
            "success",
            changedItems.length === 1 ? { upsertNewsItem: changedItems[0] } : { upsertNewsItems: changedItems }
        );
        if (!persistRes || !persistRes.ok) {
            state.data.news = prevNewsSnap;
            state.saveLocalOnly();
            this.render();
            return;
        }
        this.closeModal();
        if (wasDraft && nextStatus === 'PUBLISHED' && typeof ui.pushNotification === 'function') {
            ui.pushNotification('ALL', 'ALL', `📰 Nueva publicación en «Órbita.»: ${news.title}`, 'info', { view: 'news', groupKey: 'orbita_news', count: 1 });
        }
        if (nextEditCoId && (nextEditCoId !== prevCoId || (wasDraft && nextStatus === 'PUBLISHED')) && typeof state.fetchFromCloud === 'function') {
            await state.fetchFromCloud(true).catch(() => {});
        }
        this.render();
    },

    modalOrbitaDraftsList() {
        if (!this.canModeratePressReleases()) return;
        const isCoordOnly = this.isNewsCoordinator();
        const drafts = (state.data.news || []).filter(n => n && n.status === 'DRAFT' && this.canEditOrbitaDraft(n));
        const rows = drafts.map(d => `
            <div class="bg-slate-900 border border-slate-700 p-3 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <div class="min-w-0 flex-1">
                    <span class="text-[10px] font-mono uppercase text-amber-300 font-bold">${this.escapeHTML(d.section || 'industria')}</span>
                    <h4 class="text-white font-bold text-xs sm:text-sm truncate">${this.escapeHTML(d.title || 'Sin titular')}</h4>
                </div>
                <div class="flex flex-wrap gap-1.5 shrink-0">
                    <button type="button" onclick="ui.modalEditOfficialNews('${this.escapeJsArg(d.id)}')" class="min-h-[44px] px-3 py-1.5 bg-slate-800 border border-slate-600 text-white hover:border-mars-cyan text-xs font-bold uppercase rounded-sm">✏️ Editar</button>
                    ${isCoordOnly ? `
                    <button type="button" onclick="ui.publishSingleOrbitaDraft('${this.escapeJsArg(d.id)}')" class="min-h-[44px] px-3 py-1.5 bg-mars-green text-black hover:bg-white text-xs font-black uppercase rounded-sm">✓ Publicar</button>
                    <button type="button" onclick="ui.deleteOfficialNews('${this.escapeJsArg(d.id)}')" class="min-h-[44px] px-3 py-1.5 bg-red-950/70 border border-mars-magenta/60 text-red-300 hover:bg-mars-magenta text-xs font-bold uppercase rounded-sm" title="Eliminar borrador">🗑️</button>
                    ` : ''}
                </div>
            </div>`).join('') || '<p class="text-xs text-slate-400 italic">No hay borradores pendientes.</p>';
        this.showModal(`Borradores en Preparación (${drafts.length})`, `<div class="space-y-2.5 max-h-[60vh] overflow-y-auto">${rows}</div>`, '', 'max-w-3xl');
    },

    async publishSingleOrbitaDraft(newsId) {
        if (!this.isNewsCoordinator()) return;
        if (this.acquireActionLock && !this.acquireActionLock('pub-draft-' + newsId, 2000)) return;
        const n = (state.data.news || []).find(x => String(x.id) === String(newsId));
        if (!n) return;
        const nowTs = Date.now();
        n.status = 'PUBLISHED';
        n.publishedAt = nowTs;
        n.updatedAt = nowTs;
        n.editionNumber = Math.max(1, this.getOrbitaEditionNumber());
        n.publishedDate = (typeof state._formatMadridDate === 'function') ? state._formatMadridDate(nowTs) : new Date(nowTs).toLocaleDateString('es-ES', { timeZone: 'Europe/Madrid' });
        n.publishedIsoDate = (typeof state._toMadridIsoDate === 'function') ? state._toMadridIsoDate(nowTs) : new Date(nowTs).toISOString().slice(0, 10);
        const beforeSnap = this._snapshotOrbitaNewsFlags ? this._snapshotOrbitaNewsFlags(state.data.news) : null;
        state.data.news = state.resolveFeaturedNews(state.data.news);
        const changedItems = this._collectModifiedOrbitaNews
            ? this._collectModifiedOrbitaNews(beforeSnap, state.data.news, [n.id])
            : [n];
        this.closeModal();
        this.render();
        const res = await state.saveOrbitaToCloud(
            'digital',
            changedItems.length === 1 ? { upsertNewsItem: changedItems[0] } : { upsertNewsItems: changedItems }
        );
        if (res.ok) {
            if (typeof ui.pushNotification === 'function') {
                ui.pushNotification('ALL', 'ALL', `📰 Nueva publicación en «Órbita.»: ${n.title}`, 'info', { view: 'news', groupKey: 'orbita_news', count: 1 });
            }
            this.notify(`📰 "${n.title}" publicado y confirmado en el servidor.`, "success");
            if (n.coId && typeof state.fetchFromCloud === 'function') {
                await state.fetchFromCloud(true);
                this.render();
            }
        } else {
            this.notify(`⚠️ Guardado en local, pero no confirmado en el servidor: ${res.error || 'Sin red'}`, "warning");
        }
    },

    modalEditNewsImage(newsId) {
        if (!this.isNewsCoordinator()) return this.notify("Solo Coordinación puede cambiar la imagen.", "error");
        const news = (state.data.news || []).find(n => String(n.id) === String(newsId));
        if (!news) return;
        const html = `
            <div class="space-y-3">
                <p class="text-xs text-slate-300 font-mono">Sube una imagen o pega una URL (incluyendo Google Drive) para <strong>${this.escapeHTML(news.title)}</strong>.</p>
                <input aria-label="Seleccionar archivo de imagen" type="file" accept="image/*" onchange="ui.processNanoBananaImageFile(this, 'imgonly-data', 'imgonly-preview', 'imgonly-url')" class="min-h-[44px] w-full text-xs text-slate-300 bg-slate-950 border border-slate-700 p-2">
                <input aria-label="Enlace URL de la imagen" type="url" id="imgonly-url" value="${this.escapeAttr(news.imageUrl && !String(news.imageUrl).startsWith('data:') ? news.imageUrl : '')}" oninput="ui.previewNanoBananaUrl(this.value, 'imgonly-preview')" placeholder="https://..." class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-white font-mono">
                <input type="hidden" id="imgonly-data" value="${this.escapeAttr(news.imageUrl && String(news.imageUrl).startsWith('data:') ? news.imageUrl : '')}">
                <div id="imgonly-preview" class="hidden"></div>
            </div>
        `;
        const actions = `
            <button type="button" onclick="ui.clearNewsImageOnly('${this.escapeJsArg(newsId)}')" class="min-h-[44px] px-4 py-2 bg-red-950 border border-red-600 text-red-200 text-xs font-bold uppercase">Quitar Foto</button>
            <button type="button" onclick="ui.saveNewsImageOnly('${this.escapeJsArg(newsId)}')" class="min-h-[44px] px-6 py-2 bg-amber-500 text-black text-xs font-black uppercase">Guardar Foto</button>
        `;
        this.showModal("Cambiar Imagen // Órbita.", html, actions);
    },

    async saveNewsImageOnly(newsId) {
        if (!this.isNewsCoordinator()) return;
        const news = (state.data.news || []).find(n => String(n.id) === String(newsId));
        if (!news) return;
        if (typeof this.waitForMediaUpload === 'function') {
            await this.waitForMediaUpload('imgonly-data');
        }
        const urlVal = (document.getElementById('imgonly-url')?.value || '').trim();
        const dataVal = (document.getElementById('imgonly-data')?.value || '').trim();
        news.imageUrl = urlVal || dataVal || null;
        news.userEdited = true;
        news.updatedAt = Date.now();
        this.closeModal();
        this.render();
        await this._persistOrbitaDigital("Imagen actualizada en Órbita.", "success", { upsertNewsItem: news });
    },

    clearNewsImageOnly(newsId) {
        if (!this.isNewsCoordinator()) return;
        const news = (state.data.news || []).find(n => String(n.id) === String(newsId));
        if (!news) return;
        news.imageUrl = null;
        news.userEdited = true;
        news.updatedAt = Date.now();
        this.closeModal();
        this.render();
        this._persistOrbitaDigital("Imagen eliminada.", "info", { upsertNewsItem: news });
    },

    setNewsFeatured(newsId) {
        if (!this.isNewsCoordinator()) return;
        const news = (state.data.news || []).find(n => String(n.id) === String(newsId));
        if (!news || news.status === 'DRAFT') return this.notify("Publica primero el artículo antes de fijarlo en portada.", "info");
        const beforeSnap = this._snapshotOrbitaNewsFlags ? this._snapshotOrbitaNewsFlags(state.data.news) : null;
        news.placement = 'front';
        news.featured = true;
        news.placementUpdatedAt = Date.now();
        news.updatedAt = Date.now();
        state.data.news = state.resolveFeaturedNews(state.data.news);
        const changedItems = this._collectModifiedOrbitaNews
            ? this._collectModifiedOrbitaNews(beforeSnap, state.data.news, [news.id])
            : [news];
        this.render();
        this._persistOrbitaDigital(
            "Noticia fijada en Portada.",
            "success",
            changedItems.length === 1 ? { upsertNewsItem: changedItems[0] } : { upsertNewsItems: changedItems }
        );
    },

    promoteNewsToSubCover(newsId) {
        if (!this.isNewsCoordinator()) return;
        const news = (state.data.news || []).find(n => String(n.id) === String(newsId));
        if (!news || news.status === 'DRAFT') return this.notify("Publica primero el artículo antes de destacarlo.", "info");
        const beforeSnap = this._snapshotOrbitaNewsFlags ? this._snapshotOrbitaNewsFlags(state.data.news) : null;
        news.placement = 'sub';
        news.featured = false;
        news.placementUpdatedAt = Date.now();
        news.updatedAt = Date.now();
        state.data.news = state.resolveFeaturedNews(state.data.news);
        const changedItems = this._collectModifiedOrbitaNews
            ? this._collectModifiedOrbitaNews(beforeSnap, state.data.news, [news.id])
            : [news];
        this.render();
        this._persistOrbitaDigital(
            "Noticia movida a Sub-portada.",
            "success",
            changedItems.length === 1 ? { upsertNewsItem: changedItems[0] } : { upsertNewsItems: changedItems }
        );
    },

    demoteNewsToArchive(newsId) {
        if (!this.isNewsCoordinator()) return;
        const news = (state.data.news || []).find(n => String(n.id) === String(newsId));
        if (!news) return;
        const beforeSnap = this._snapshotOrbitaNewsFlags ? this._snapshotOrbitaNewsFlags(state.data.news) : null;
        news.placement = 'archive';
        news.featured = false;
        news.placementUpdatedAt = Date.now();
        news.updatedAt = Date.now();
        state.data.news = state.resolveFeaturedNews(state.data.news);
        const changedItems = this._collectModifiedOrbitaNews
            ? this._collectModifiedOrbitaNews(beforeSnap, state.data.news, [news.id])
            : [news];
        this.render();
        this._persistOrbitaDigital(
            "Noticia devuelta a su sección.",
            "info",
            changedItems.length === 1 ? { upsertNewsItem: changedItems[0] } : { upsertNewsItems: changedItems }
        );
    },

    recordOrbitaArticleView(articleId) {
        if (this._orbitaReadTimer) {
            clearTimeout(this._orbitaReadTimer);
            this._orbitaReadTimer = null;
        }
        const id = String(articleId || '').trim();
        if (!id || !/^[A-Za-z0-9_.-]{3,80}$/.test(id)) return;
        const authToken = this.getOrbitaAuthToken();
        if (!authToken) return;
        const seenKey = 'orbita_viewed_ids_v2';
        try {
            const raw = sessionStorage.getItem(seenKey);
            const list = raw ? JSON.parse(raw) : [];
            const seenSet = new Set(Array.isArray(list) ? list : []);
            if (seenSet.has(id)) return;
        } catch (e) {}
        this._orbitaInFlightViews = this._orbitaInFlightViews || new Set();
        if (this._orbitaInFlightViews.has(id)) return;

        this._orbitaReadTimer = setTimeout(() => {
            this._orbitaReadTimer = null;
            if (this.current !== 'news') return;
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
            if (!this.activeFullArticleReader || String(this.activeFullArticleReader.id || '') !== id) return;
            if (this._orbitaInFlightViews.has(id)) return;
            this._orbitaInFlightViews.add(id);

            fetch('/api/news/view', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Marsket-Auth': authToken
                },
                body: JSON.stringify({ articleId: id })
            }).then(r => r.ok ? r.json() : null).then(data => {
                if (data && data.ok && typeof data.views === 'number') {
                    try {
                        const rawCur = sessionStorage.getItem(seenKey);
                        const listCur = rawCur ? JSON.parse(rawCur) : [];
                        const curSet = new Set(Array.isArray(listCur) ? listCur : []);
                        curSet.add(id);
                        sessionStorage.setItem(seenKey, JSON.stringify(Array.from(curSet)));
                    } catch (e) {}
                    this._orbitaTopViewCounts = Array.isArray(this._orbitaTopViewCounts) ? this._orbitaTopViewCounts : [];
                    const idx = this._orbitaTopViewCounts.findIndex(x => String(x.articleId) === id);
                    if (idx >= 0) {
                        this._orbitaTopViewCounts[idx].views = data.views;
                        this._orbitaTopViewCounts[idx].updatedAt = Math.floor(Date.now() / 1000);
                    } else {
                        this._orbitaTopViewCounts.push({ articleId: id, views: data.views, updatedAt: Math.floor(Date.now() / 1000) });
                    }
                    this._orbitaTopViewCounts.sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0));
                    this.renderOrbitaTopReadsIntoDom();
                    if (state.user && !state.user.admin && !state.user.isVip && state.user.coId && typeof document !== 'undefined') {
                        const badgeEl = document.getElementById('orbita-read-ige-badge');
                        if (badgeEl && String(this.activeFullArticleReader?.id || '') === id) {
                            const lang = (this.newsLang === 'EN') ? 'EN' : 'ES';
                            badgeEl.textContent = lang === 'EN' ? '✓ Read recorded · Counts toward Brand (IGE)' : '✓ Lectura registrada · Suma a Marca (IGE)';
                            badgeEl.className = 'min-h-[28px] inline-flex items-center px-2.5 py-1 bg-emerald-50 border border-emerald-600 text-emerald-900 text-[11px] font-mono font-bold rounded-sm';
                        }
                    }
                }
            }).catch(() => {}).finally(() => {
                if (this._orbitaInFlightViews) this._orbitaInFlightViews.delete(id);
            });
        }, 15000);
    },

    async loadOrbitaTopReads() {
        const box = document.getElementById('orbita-top-reads-list');
        if (!box) return;
        try {
            const resp = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)(`/api/news/top?limit=20&t=${Date.now()}`, { method: 'GET', cache: 'no-store' });
            if (resp.ok) {
                const data = await resp.json();
                this._orbitaTopViewCounts = Array.isArray(data?.items) ? data.items : [];
                this.renderOrbitaTopReadsIntoDom();
            }
        } catch (e) {}
    },

    renderOrbitaTopReadsIntoDom() {
        const box = document.getElementById('orbita-top-reads-list');
        if (!box) return;
        const lang = this.getNewsLang();
        const published = (Array.isArray(state.data.news) ? state.data.news : [])
            .filter(n => n && n.status !== 'DRAFT');
        const byId = new Map(published.map(n => [String(n.id), n]));

        const counts = Array.isArray(this._orbitaTopViewCounts) ? this._orbitaTopViewCounts : [];
        const ranked = [];
        const seen = new Set();
        counts.forEach(entry => {
            const art = byId.get(String(entry.articleId));
            if (art && Number(entry.views) > 0 && !seen.has(String(art.id))) {
                seen.add(String(art.id));
                ranked.push({ art, views: Number(entry.views) });
            }
        });

        let finalItems = [];
        let isRandomFallback = false;
        if (ranked.length >= 3) {
            finalItems = ranked.slice(0, 10).map(r => r.art);
        } else {
            isRandomFallback = true;
            // Selección aleatoria estable durante la sesión para evitar saltos cada 20 s
            const randKey = 'orbita_top_rand_order_v1';
            let savedIds = [];
            try {
                const raw = sessionStorage.getItem(randKey);
                if (raw) savedIds = JSON.parse(raw);
            } catch (e) {}
            const validSaved = Array.isArray(savedIds) ? savedIds.map(id => byId.get(String(id))).filter(Boolean) : [];
            if (validSaved.length >= Math.min(10, published.length)) {
                finalItems = validSaved.slice(0, 10);
            } else {
                const pool = [...published];
                for (let i = pool.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [pool[i], pool[j]] = [pool[j], pool[i]];
                }
                finalItems = pool.slice(0, 10);
                try {
                    sessionStorage.setItem(randKey, JSON.stringify(finalItems.map(a => a.id)));
                } catch (e) {}
            }
        }

        const noteEl = document.getElementById('orbita-top-reads-note');
        if (noteEl) {
            noteEl.textContent = isRandomFallback
                ? (lang === 'EN' ? 'Editorial selection · This edition' : 'Selección de lectura · Esta edición')
                : (lang === 'EN' ? 'Most opened in Órbita' : 'Artículos más leídos en Órbita');
        }

        const expanded = Boolean(this._orbitaTop10Expanded);
        const visibleMobileCount = expanded ? 10 : 5;
        const viewsById = new Map(ranked.map(r => [String(r.art.id), r.views]));

        box.innerHTML = finalItems.map((art, idx) => {
            const title = this.getLocalizedNewsField(art, 'title');
            const secMeta = this.getOrbitaSectionMeta(art.section);
            const secLabel = lang === 'EN' ? secMeta.shortLabelEn : secMeta.shortLabelEs;
            const vCount = viewsById.get(String(art.id)) || 0;
            const viewsBadge = (!isRandomFallback && vCount > 0)
                ? ` <span class="text-stone-400">&bull;</span> <span class="text-[#8B0000] font-bold">${vCount} ${lang === 'EN' ? (vCount === 1 ? 'read' : 'reads') : (vCount === 1 ? 'lectura' : 'lecturas')}</span>`
                : '';
            const hiddenMobileCls = idx >= visibleMobileCount ? 'hidden md:flex' : 'flex';
            return `
                <button type="button" onclick="ui.openSavedArticleFullReader('${this.escapeJsArg(art.id)}')" class="${hiddenMobileCls} items-start gap-3 py-2.5 border-b border-stone-200 last:border-b-0 text-left w-full group min-h-[44px]">
                    <span class="font-orbita-serif font-black text-lg leading-none text-[#8B0000] w-5 shrink-0 pt-0.5">${idx + 1}</span>
                    <div class="min-w-0 flex-1">
                        <span class="block text-[10px] font-mono uppercase tracking-wider text-stone-500">${this.escapeHTML(secLabel)}${viewsBadge}</span>
                        <span class="block text-sm font-orbita-serif font-bold text-[#111111] group-hover:text-[#8B0000] leading-snug">${this.escapeHTML(title)}</span>
                    </div>
                </button>
            `;
        }).join('') + (finalItems.length > 5 ? `
            <div class="pt-2 md:hidden">
                <button type="button" onclick="ui.toggleOrbitaTop10Mobile()" class="w-full min-h-[44px] border border-stone-400 text-[#111111] hover:bg-[#111111] hover:text-white text-xs font-mono font-bold uppercase transition-colors">
                    ${expanded ? (lang === 'EN' ? 'Show Top 5' : 'Ver Top 5') : (lang === 'EN' ? 'Show up to 10' : 'Ver hasta 10')}
                </button>
            </div>
        ` : '');
    },

    toggleOrbitaTop10Mobile() {
        this._orbitaTop10Expanded = !this._orbitaTop10Expanded;
        this.renderOrbitaTopReadsIntoDom();
    },

    openSavedArticleFullReader(newsId) {
        const news = (state.data.news || []).find(n => String(n.id) === String(newsId));
        if (!news) return;
        this._orbitaLastScrollTop = window.scrollY || document.documentElement.scrollTop || 0;
        if (news.status !== 'DRAFT') {
            this.recordOrbitaArticleView(news.id);
        }
        this.activeFullArticleReader = {
            kind: 'official',
            id: String(news.id)
        };
        this.viewNewsBoard();
        const vp = document.getElementById('viewport');
        if (vp) vp.scrollTop = 0;
        window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    async openWireArticleFullReader(idx, sourceType = 'lanzamientos') {
        const list = sourceType === 'importer'
            ? (Array.isArray(this._snapiImporterItems) ? this._snapiImporterItems : [])
            : (this._snapiWireBySection?.[sourceType]?.items || []);
        const art = list[idx];
        if (!art) return;

        this.activeFullArticleReader = {
            kind: 'wire',
            sourceType,
            idx,
            loading: true,
            titleEn: art.title || '',
            titleEs: art.titleEs || art.title || '',
            subtitleEn: art.summary || '',
            subtitleEs: art.summaryEs || art.summary || '',
            bodyEn: art.summary || '',
            bodyEs: art.summaryEs || art.summary || '',
            imageUrl: art.proxy_image_url || this.getNewsImageSrc(art.image_url),
            sourceName: art.news_site || 'Aerospace Press',
            sourceUrl: art.url || '',
            publishedAt: art.published_at || ''
        };
        this.viewNewsBoard();
        window.scrollTo({ top: 0, behavior: 'smooth' });

        if (!art.url) {
            if (this.activeFullArticleReader?.kind === 'wire') {
                this.activeFullArticleReader.loading = false;
                this.viewNewsBoard();
            }
            return;
        }
        try {
            const qs = new URLSearchParams({
                url: art.url,
                title: art.title || '',
                summary: art.summary || '',
                site: art.news_site || 'Aerospace Press',
                img: art.image_url || ''
            });
            const artToken = state?.user?.authToken || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('marsket_token') : '') || '';
            const resp = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/news/article?' + qs.toString(), {
                headers: artToken ? { 'X-Marsket-Auth': artToken } : {}
            });
            if (resp.ok) {
                const data = await resp.json();
                if (this.activeFullArticleReader?.kind === 'wire' && this.activeFullArticleReader.sourceUrl === art.url) {
                    this.activeFullArticleReader = {
                        ...this.activeFullArticleReader,
                        loading: false,
                        titleEn: data.titleEn || art.title || '',
                        titleEs: data.titleEs || art.titleEs || art.title || '',
                        subtitleEn: data.subtitleEn || art.summary || '',
                        subtitleEs: data.subtitleEs || art.summaryEs || art.summary || '',
                        bodyEn: data.bodyEn || art.summary || '',
                        bodyEs: data.bodyEs || art.summaryEs || art.summary || '',
                        imageUrl: data.imageUrl ? this.getNewsImageSrc(data.imageUrl) : this.activeFullArticleReader.imageUrl,
                        sourceName: data.sourceName || art.news_site || 'Aerospace Press'
                    };
                    this.viewNewsBoard();
                }
                return;
            }
        } catch (e) {}
        if (this.activeFullArticleReader?.kind === 'wire') {
            this.activeFullArticleReader.loading = false;
            this.viewNewsBoard();
        }
    },

    closeFullArticleReader() {
        if (this._orbitaReadTimer) {
            clearTimeout(this._orbitaReadTimer);
            this._orbitaReadTimer = null;
        }
        const prevScroll = Number(this._orbitaLastScrollTop || 0);
        this.activeFullArticleReader = null;
        this.viewNewsBoard();
        if (prevScroll > 0 && typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => window.scrollTo({ top: prevScroll, behavior: 'instant' }));
        }
    },

    renderFullArticleReaderHtml(lang) {
        const reader = this.activeFullArticleReader;
        if (!reader) return '';
        const isCoord = this.isNewsCoordinator();
        const isLenTeacher = String(state.user?.role || '').toUpperCase() === 'LEN';
        let title = '';
        let subtitle = '';
        let body = '';
        let category = '';
        let imageUrl = '';
        let imageFit = 'cover';
        let sourceName = '';
        let sourceUrl = '';
        let dateStr = '';
        let marsketImpact = '';
        let debateQuestion = '';
        let origin = 'REAL';
        let isDraft = false;
        let officialId = '';
        let officialSection = '';

        if (reader.kind === 'official') {
            const art = (state.data.news || []).find(n => String(n.id) === String(reader.id));
            if (!art) {
                this.activeFullArticleReader = null;
                return '';
            }
            const canEditDraft = typeof this.canEditOrbitaDraft === 'function' ? this.canEditOrbitaDraft(art) : isCoord;
            if (art.status === 'DRAFT' && !canEditDraft) {
                this.activeFullArticleReader = null;
                return '';
            }
            officialId = String(art.id);
            officialSection = String(art.section || '');
            isDraft = art.status === 'DRAFT';
            origin = art.origin === 'SIMULATION' ? 'SIMULATION' : 'REAL';
            category = this.getLocalizedNewsField(art, 'category') || 'ÓRBITA.';
            title = this.getLocalizedNewsField(art, 'title');
            subtitle = this.getLocalizedNewsField(art, 'subtitle');
            body = this.getLocalizedNewsField(art, 'body') || subtitle;
            imageUrl = art.imageUrl ? this.getNewsImageSrc(art.imageUrl) : '';
            imageFit = art.imageFit === 'contain' ? 'contain' : 'cover';
            sourceName = art.sourceName || art.author || 'Órbita.';
            sourceUrl = art.sourceUrl || '';
            dateStr = art.publishedDate || '--';
            marsketImpact = this.getLocalizedNewsField(art, 'marsketImpact');
            debateQuestion = this.getLocalizedNewsField(art, 'debateQuestion');
        } else {
            category = lang === 'EN' ? 'INTERNATIONAL AEROSPACE PRESS' : 'PRENSA AEROESPACIAL INTERNACIONAL';
            title = lang === 'EN' ? reader.titleEn : (reader.titleEs || reader.titleEn);
            subtitle = lang === 'EN' ? reader.subtitleEn : (reader.subtitleEs || reader.subtitleEn);
            body = lang === 'EN' ? reader.bodyEn : (reader.bodyEs || reader.bodyEn);
            imageUrl = reader.imageUrl || '';
            sourceName = reader.sourceName || 'Aerospace Press';
            sourceUrl = reader.sourceUrl || '';
            dateStr = reader.publishedAt ? new Date(reader.publishedAt).toLocaleDateString(lang === 'EN' ? 'en-GB' : 'es-ES', { day: '2-digit', month: 'short', year: 'numeric' }) : '--';
        }

        const originBadge = origin === 'SIMULATION'
            ? `<span class="px-2 py-0.5 border border-[#8B0000] text-[#8B0000] text-[11px] font-mono font-bold uppercase">${lang === 'EN' ? 'MARS-KET SIMULATION' : 'SIMULACIÓN MARS-KET'}</span>`
            : `<span class="px-2 py-0.5 border border-[#111111] text-[#111111] text-[11px] font-mono font-bold uppercase">${lang === 'EN' ? 'REAL JOURNALISM' : 'ACTUALIDAD REAL'}</span>`;

        const isStudentIgeReader = Boolean(officialId && state.user && !state.user.admin && !state.user.isVip && state.user.coId);
        let isAlreadyViewedIge = false;
        if (isStudentIgeReader) {
            try {
                const rawSeen = sessionStorage.getItem('orbita_viewed_ids_v2');
                const arrSeen = rawSeen ? JSON.parse(rawSeen) : [];
                isAlreadyViewedIge = Array.isArray(arrSeen) && arrSeen.includes(String(officialId));
            } catch (e) {}
        }

        return `
            <article class="bg-white border border-stone-300 p-3.5 sm:p-10 max-w-4xl mx-auto shadow-sm">
                <div class="sticky sticky-below-hud z-20 bg-white -mx-3.5 sm:-mx-10 px-3.5 sm:px-10 -mt-3.5 sm:-mt-10 pt-3 pb-3 sm:pb-4 mb-5 sm:mb-6 flex flex-nowrap items-center justify-between gap-1.5 sm:gap-3 border-b border-stone-300">
                    <button type="button" onclick="ui.closeFullArticleReader()" class="min-h-[44px] px-3 sm:px-4 py-2 bg-[#111111] text-white hover:bg-[#8B0000] text-xs font-mono font-bold uppercase transition-colors whitespace-nowrap shrink-0">
                        &larr; ${lang === 'EN' ? 'Back' : 'Volver'}
                    </button>
                    <div class="flex items-center gap-1.5 sm:gap-2 flex-nowrap shrink-0">
                        ${isDraft ? `<span class="hidden sm:inline-block px-2 py-0.5 bg-amber-100 border border-amber-600 text-amber-900 text-[10px] font-mono font-bold uppercase">BORRADOR</span>` : ''}
                        <span class="hidden sm:inline-flex">${originBadge}</span>
                        <button type="button" onclick="ui.setNewsLang('ES')" class="min-h-[44px] px-2.5 sm:px-3 py-1 text-xs font-mono font-bold border ${lang === 'ES' ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#111111] border-stone-400'}">ES</button>
                        <button type="button" onclick="ui.setNewsLang('EN')" class="min-h-[44px] px-2.5 sm:px-3 py-1 text-xs font-mono font-bold border ${lang === 'EN' ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#111111] border-stone-400'}">EN</button>
                    </div>
                </div>
                ${isStudentIgeReader ? `
                <div class="mb-3 flex flex-wrap items-center gap-2 min-h-[28px]">
                    <span id="orbita-read-ige-badge" class="min-h-[28px] inline-flex items-center px-2.5 py-1 border text-[11px] font-mono font-bold rounded-sm ${isAlreadyViewedIge ? 'bg-emerald-50 border-emerald-600 text-emerald-900' : 'bg-stone-100 border-stone-300 text-stone-700'}">
                        ${isAlreadyViewedIge
                            ? (lang === 'EN' ? '✓ Read recorded · Counts toward your Brand' : '✓ Lectura registrada · Suma a tu Marca')
                            : (lang === 'EN' ? '📖 Read 15s to boost your Brand visibility' : '📖 Lee 15 s para sumar visibilidad a tu Marca')}
                    </span>
                </div>` : ''}

                ${reader.loading ? `
                    <div class="mb-5 px-4 py-2.5 bg-amber-50 border border-amber-300 text-xs font-mono text-amber-900">
                        ${lang === 'EN' ? 'Fetching full article text...' : 'Descargando y traduciendo el reportaje completo...'}
                    </div>
                ` : ''}

                <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs font-mono uppercase tracking-wider sm:tracking-widest mb-2.5 sm:mb-3">
                    <span class="text-[#8B0000] font-bold">${this.escapeHTML(category)}</span>
                    <span class="text-stone-500 break-words">${this.escapeHTML(sourceName)} &bull; ${this.escapeHTML(dateStr)}</span>
                </div>

                <h2 class="text-2xl sm:text-5xl font-orbita-serif font-black text-[#111111] leading-[1.12] sm:leading-[1.08] tracking-tight mb-3 sm:mb-4 break-words">
                    ${this.escapeHTML(title)}
                </h2>

                ${subtitle ? `
                    <p class="text-base sm:text-xl font-orbita-serif text-stone-700 leading-relaxed mb-5 sm:mb-6 border-l-2 border-[#8B0000] pl-3 sm:pl-4 break-words">
                        ${this.escapeHTML(subtitle)}
                    </p>
                ` : ''}

                ${imageUrl ? `
                    <figure class="mb-7 border border-stone-300 bg-stone-100">
                        <img src="${this.escapeAttr(imageUrl)}" alt="${this.escapeAttr(title)}" loading="lazy" decoding="async" role="button" tabindex="0" class="w-full min-h-[180px] max-h-[460px] ${imageFit === 'contain' ? 'object-contain bg-stone-100' : 'object-cover'} cursor-pointer" onclick="ui.modalViewNewsImage('${this.escapeJsArg(imageUrl)}', '${this.escapeJsArg(title)}', '${this.escapeJsArg(sourceName)}')">
                        <figcaption class="px-3 py-1.5 text-[11px] font-mono text-stone-600 border-t border-stone-200">
                            ${lang === 'EN' ? 'Source:' : 'Fuente:'} ${this.escapeHTML(sourceName)}
                        </figcaption>
                    </figure>
                ` : ''}

                <div class="font-orbita-serif text-base sm:text-lg text-[#1a1a1a] leading-relaxed">
                    ${this.formatOrbitaParagraphs(body, 'mb-4')}
                </div>

                ${(marsketImpact || debateQuestion) ? `
                    <div class="mt-8 bg-[#f3efe6] border border-stone-400 p-5 space-y-3">
                        <span class="block text-[11px] font-mono font-bold uppercase tracking-widest text-[#8B0000]">
                            ${lang === 'EN' ? 'MARS-KET Mission Context & Council Debate' : 'Conexión MARS-KET & Debate en Aula'}
                        </span>
                        ${marsketImpact ? `<p class="text-sm font-orbita-serif text-[#111111]"><strong>${lang === 'EN' ? 'Mission impact:' : 'Impacto en misión:'}</strong> ${this.escapeHTML(marsketImpact)}</p>` : ''}
                        ${debateQuestion ? `<p class="text-sm font-orbita-serif italic text-stone-800 border-t border-stone-300 pt-2"><strong>${lang === 'EN' ? 'Debate:' : 'Pregunta:'}</strong> ${this.escapeHTML(debateQuestion)}</p>` : ''}
                    </div>
                ` : ''}

                <div class="mt-8 pt-4 border-t border-stone-300 flex flex-wrap items-center justify-between gap-3">
                    <div class="flex items-center gap-2 flex-wrap">
                        ${(() => {
                            const safeSourceUrl = sourceUrl ? this.safeHref(sourceUrl) : '#';
                            return safeSourceUrl !== '#' ? `
                            <a href="${safeSourceUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-4 py-2 border border-stone-400 text-[#111111] hover:bg-[#111111] hover:text-white text-xs font-mono font-bold uppercase transition-colors">
                                ${lang === 'EN' ? 'Original Source' : 'Fuente Original'} &nearr;
                            </a>
                        ` : '';
                        })()}
                        ${(() => {
                            const officialArt = officialId && Array.isArray(state.data?.news)
                                ? state.data.news.find(n => n && String(n.id) === String(officialId))
                                : null;
                            const canEditArt = Boolean(officialId && (isCoord || (officialArt && typeof this.canEditOrbitaDraft === 'function' && this.canEditOrbitaDraft(officialArt))));
                            return canEditArt ? `
                            <button type="button" onclick="ui.modalEditOfficialNews('${this.escapeJsArg(officialId)}')" class="min-h-[44px] px-4 py-2 border border-stone-500 text-[#111111] hover:bg-[#111111] hover:text-white text-xs font-mono font-bold uppercase">
                                Corregir Artículo
                            </button>` : '';
                        })()}
                        ${(isCoord && officialId) ? `
                            <button type="button" onclick="ui.deleteOfficialNews('${this.escapeJsArg(officialId)}')" class="min-h-[44px] px-4 py-2 border border-[#8B0000] text-[#8B0000] hover:bg-[#8B0000] hover:text-white text-xs font-mono font-bold uppercase">
                                Retirar
                            </button>
                        ` : ''}
                    </div>
                    ${(() => {
                        if (!officialId) return '';
                        const poolNext = (Array.isArray(state.data?.news) ? state.data.news : []).filter(n => n && n.status !== 'DRAFT' && (!officialSection || n.section === officialSection) && String(n.id) !== String(officialId));
                        const nextArt = poolNext[0] || null;
                        return nextArt ? `<button type="button" onclick="ui.openSavedArticleFullReader('${this.escapeJsArg(nextArt.id)}')" class="min-h-[44px] px-4 py-2 border border-[#111111] bg-white text-[#111111] hover:bg-[#111111] hover:text-white text-xs font-mono font-bold uppercase">${lang === 'EN' ? 'Next article ➔' : 'Siguiente artículo ➔'}</button>` : '';
                    })()}
                    <button type="button" onclick="ui.closeFullArticleReader()" class="min-h-[44px] px-5 py-2 bg-[#111111] text-white hover:bg-[#8B0000] text-xs font-mono font-bold uppercase">
                        ${lang === 'EN' ? 'Close Reader' : 'Cerrar Lectura'}
                    </button>
                </div>
            </article>
        `;
    },

    setNewsSectionTab(tabKey) {
        if (this._orbitaReadTimer) {
            clearTimeout(this._orbitaReadTimer);
            this._orbitaReadTimer = null;
        }
        const validIds = this.getOrbitaSections().map(s => s.id);
        this.newsSectionTab = validIds.includes(tabKey) ? tabKey : 'portada';
        try { sessionStorage.setItem('marsket_orbita_tab', this.newsSectionTab); } catch (e) {}
        this.activeFullArticleReader = null;
        this.viewNewsBoard();
        setTimeout(() => {
            const activeTab = typeof document !== 'undefined' ? document.querySelector(`[data-orbita-tab="${this.newsSectionTab}"]`) : null;
            if (activeTab) {
                const nav = typeof activeTab.closest === 'function' ? activeTab.closest('nav') : null;
                if (nav && nav.scrollWidth > nav.clientWidth) {
                    const targetLeft = Math.max(0, (activeTab.offsetLeft || 0) - ((nav.clientWidth - (activeTab.offsetWidth || 0)) / 2));
                    if (typeof nav.scrollTo === 'function') {
                        try { nav.scrollTo({ left: targetLeft, behavior: 'smooth' }); } catch (e) { nav.scrollLeft = targetLeft; }
                    } else {
                        nav.scrollLeft = targetLeft;
                    }
                }
            }
            const anchor = typeof document !== 'undefined' ? document.getElementById('orbita-sections-anchor') : null;
            if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
                const curY = Number(window.scrollY) || 0;
                if (anchor && typeof anchor.getBoundingClientRect === 'function') {
                    const anchorRect = anchor.getBoundingClientRect();
                    let hudH = 0;
                    if (typeof getComputedStyle === 'function') {
                        try {
                            const hudEl = document.getElementById('hud-header');
                            const hudHidden = hudEl && hudEl.classList && typeof hudEl.classList.contains === 'function' && hudEl.classList.contains('hidden');
                            const hudPos = hudEl && !hudHidden ? getComputedStyle(hudEl).position : '';
                            if (hudPos === 'sticky' || hudPos === 'fixed') {
                                hudH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud-h')) || Number(hudEl.getBoundingClientRect().height) || 0;
                            }
                        } catch (e) {}
                    }
                    const anchorTopDoc = Math.max(0, Math.round(curY + anchorRect.top - hudH - 8));
                    if (curY > anchorTopDoc + 12) {
                        try { window.scrollTo({ top: anchorTopDoc, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, anchorTopDoc); }
                    }
                } else if (curY > 220) {
                    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
                }
            }
        }, 20);
    },

    setOrbitaLeagueClassFilter(cls) {
        const clean = String(cls || 'ALL').toUpperCase();
        this.orbitaLeagueClassFilter = ['ALL', 'A', 'B', 'C', 'D', 'E', 'F'].includes(clean) ? clean : 'ALL';
        const slot = typeof document !== 'undefined' ? document.getElementById('orbita-portada-league-slot') : null;
        if (slot) {
            slot.innerHTML = this.renderOrbitaPortadaLeagueBlock(this.newsLang === 'EN' ? 'EN' : 'ES');
            return;
        }
        this.viewNewsBoard();
    },

    toggleOrbitaLeagueExpanded() {
        this.orbitaLeagueExpanded = !Boolean(this.orbitaLeagueExpanded);
        const slot = typeof document !== 'undefined' ? document.getElementById('orbita-portada-league-slot') : null;
        if (slot) {
            slot.innerHTML = this.renderOrbitaPortadaLeagueBlock(this.newsLang === 'EN' ? 'EN' : 'ES');
            return;
        }
        this.viewNewsBoard();
    },

    isOrbitaLeagueVisible() {
        const isVipMode = Boolean(state.user && (state.user.isVip || state.user.isStockGuest || state.user.role === 'VIP_READER'));
        if (isVipMode) {
            return String(state.data?.config?.featureFlags?.league || 'off') === 'all';
        }
        if (state.user?.admin) {
            const flags = (typeof gamification !== 'undefined' && gamification.getFeatureFlags)
                ? gamification.getFeatureFlags(state.data?.config)
                : (state.data?.config?.featureFlags || {});
            return String(flags?.league || 'off') !== 'off';
        }
        const viewerCo = state.user?.coId ? state.data?.companies?.[state.user.coId] : null;
        return Boolean(viewerCo && typeof gamification !== 'undefined' && gamification.isFeatureEnabled && gamification.isFeatureEnabled('league', state.data?.config, viewerCo, state.user.coId));
    },

    isOrbitaDuelsVisible() {
        const isVipMode = Boolean(state.user && (state.user.isVip || state.user.isStockGuest || state.user.role === 'VIP_READER'));
        if (isVipMode) {
            return String(state.data?.config?.featureFlags?.duels || 'off') === 'all';
        }
        if (state.user?.admin) {
            const flags = (typeof gamification !== 'undefined' && gamification.getFeatureFlags)
                ? gamification.getFeatureFlags(state.data?.config)
                : (state.data?.config?.featureFlags || {});
            return String(flags?.duels || 'off') !== 'off';
        }
        const viewerCo = state.user?.coId ? state.data?.companies?.[state.user.coId] : null;
        return Boolean(viewerCo && typeof gamification !== 'undefined' && gamification.isFeatureEnabled && gamification.isFeatureEnabled('duels', state.data?.config, viewerCo, state.user.coId));
    },

    renderOrbitaDuelsBlock(lang = 'ES') {
        if (!this.isOrbitaDuelsVisible()) return '';
        const isVipMode = Boolean(state.user && (state.user.isVip || state.user.isStockGuest || state.user.role === 'VIP_READER'));
        const viewerCo = (!isVipMode && state.user?.coId) ? state.data?.companies?.[state.user.coId] : null;
        const viewerIsTest = Boolean(!isVipMode && viewerCo && typeof gamification !== 'undefined' && gamification.isTestCompany && gamification.isTestCompany(viewerCo, state.user?.coId));
        const scopeKey = viewerIsTest ? 'test' : 'promo';
        const scopeObj = state.data?.duels?.scopes?.[scopeKey] || { windows: [] };
        const settledWins = (Array.isArray(scopeObj.windows) ? scopeObj.windows : [])
            .filter(w => w && String(w.status || '').toUpperCase() === 'SETTLED')
            .sort((a, b) => Number(b.settledAt || 0) - Number(a.settledAt || 0));
        if (settledWins.length === 0) return '';

        const latest = settledWins[0];
        const groups = Array.isArray(latest.groups) ? latest.groups : [];
        const results = (latest.results && typeof latest.results === 'object') ? latest.results : {};
        const nameLookup = {};
        if (isVipMode && Array.isArray(state.data?.vipStartups)) {
            state.data.vipStartups.forEach(vs => {
                if (vs && vs.id) nameLookup[String(vs.id)] = String(vs.name || vs.id);
            });
        } else {
            Object.entries(state.data?.companies || {}).forEach(([cid, coItem]) => {
                if (!coItem) return;
                const itemIsTest = (typeof gamification !== 'undefined' && gamification.isTestCompany)
                    ? gamification.isTestCompany(coItem, cid)
                    : Boolean(coItem.isTestCompany || cid === 'sandbox_master' || cid === 'sandbox_student' || String(coItem.classGroup || '').toUpperCase() === 'TEST');
                if (viewerIsTest !== itemIsTest) return;
                nameLookup[String(cid)] = String(coItem.name || cid);
            });
        }

        const winnersHtml = groups.map(grp => {
            const divNum = Number(grp.division || 1);
            const members = Array.isArray(grp.memberIds) ? grp.memberIds.map(String) : [];
            const champId = members.find(mid => {
                if (mid === 'AEE_INDEX_VIRTUAL' || !results[mid] || Number(results[mid].rank) !== 1 || results[mid].retired) return false;
                const isQual = results[mid].qualified !== undefined
                    ? Boolean(results[mid].qualified)
                    : (Number(results[mid].totalPts || 0) > 0 || Number(results[mid].bonusPts || 0) >= 1);
                return isQual;
            }) || null;
            if (!champId) return '';
            const champRes = results[champId] || {};
            const champName = nameLookup[champId] || champId;
            const ptsNum = Number(champRes.totalPts || 0);
            const ptsStr = (typeof gamification !== 'undefined' && gamification.formatSignedDeltaIge) ? gamification.formatSignedDeltaIge(ptsNum) : ptsNum.toFixed(1);
            const upIcon = String(champRes.movement || '').toUpperCase() === 'UP' ? '⬆️' : '🏆';
            return `
            <div class="flex items-center justify-between gap-2 py-1.5 border-b border-stone-200 last:border-b-0 text-xs">
                <div class="min-w-0 flex items-center gap-1.5">
                    <span class="font-mono font-bold text-[#8B0000] shrink-0">D${divNum}</span>
                    <span class="font-bold text-[#111111] truncate">${this.escapeHTML(champName)}</span>
                </div>
                <span class="font-mono text-stone-700 shrink-0 whitespace-nowrap">${upIcon} ${this.escapeHTML(ptsStr)} pt</span>
            </div>`;
        }).filter(Boolean).join('');

        if (!winnersHtml) return '';
        return `
        <div class="bg-white border-2 border-[#111111] p-4 space-y-2.5">
            <div class="border-b-2 border-[#111111] pb-2 flex items-start justify-between gap-2">
                <div>
                    <h2 class="font-orbita-serif font-black text-lg text-[#111111] uppercase tracking-tight">
                        ⚔️ ${lang === 'EN' ? 'Duels · Division Winners' : 'Duelos · Campeones'}
                    </h2>
                    <span class="text-[10px] font-mono uppercase text-stone-500">${this.escapeHTML(latest.label || '')}</span>
                </div>
                <span class="px-1.5 py-0.5 bg-[#111111] text-white text-[10px] font-mono font-bold uppercase shrink-0">${lang === 'EN' ? 'Final' : 'Cierre'}</span>
            </div>
            <div>${winnersHtml}</div>
        </div>`;
    },

    buildOrbitaLeagueEntries(classFilter = 'ALL') {
        const isVipMode = Boolean(state.user && (state.user.isVip || state.user.isStockGuest || state.user.role === 'VIP_READER'));
        const viewerCo = (!isVipMode && state.user?.coId) ? state.data?.companies?.[state.user.coId] : null;
        const viewerIsTest = Boolean(!isVipMode && viewerCo && typeof gamification !== 'undefined' && gamification.isTestCompany(viewerCo, state.user?.coId));
        const clsFilter = String(classFilter || 'ALL').toUpperCase();

        let rows = [];
        if (isVipMode && Array.isArray(state.data?.vipStartups)) {
            rows = state.data.vipStartups.map(vs => {
                const cm = vs.cardMetrics || {};
                const cls = String(vs.classGroup || 'A').toUpperCase();
                return {
                    id: vs.id,
                    name: vs.name || vs.id,
                    classGroup: cls,
                    ige: Number(cm.igePublic ?? cm.ige ?? 0),
                    bestE: Number(cm.bestE ?? vs.bestE ?? 0),
                    maxH: Number(cm.maxHeightMm ?? vs.maxHeight ?? 0),
                    tier: Number(cm.tierPublic ?? cm.tier ?? 1)
                };
            });
        } else {
            rows = Object.entries(state.data?.companies || {})
                .filter(([cid, co]) => {
                    if (!co) return false;
                    const itemIsTest = typeof gamification !== 'undefined' && gamification.isTestCompany
                        ? gamification.isTestCompany(co, cid)
                        : Boolean(co.isTestCompany || cid === 'sandbox_master' || cid === 'sandbox_student' || String(co.classGroup || '').toUpperCase() === 'TEST');
                    if (viewerIsTest) return itemIsTest;
                    return !itemIsTest;
                })
                .map(([cid, co]) => {
                    const cm = co.cardMetrics || {};
                    return {
                        id: cid,
                        name: co.name || cid.toUpperCase(),
                        classGroup: String(co.classGroup || 'A').toUpperCase(),
                        ige: Number(cm.igePublic ?? cm.ige ?? 0),
                        bestE: Number(cm.bestE || 0),
                        maxH: Number(cm.maxHeightMm || 0),
                        tier: Number(cm.tierPublic ?? cm.tier ?? 1)
                    };
                });
        }

        if (clsFilter !== 'ALL') {
            rows = rows.filter(r => r.classGroup === clsFilter);
        }

        return rows.sort((a, b) =>
            (b.ige - a.ige) ||
            (b.bestE - a.bestE) ||
            (b.maxH - a.maxH) ||
            String(a.name || a.id).localeCompare(String(b.name || b.id), 'es')
        );
    },

    renderOrbitaPortadaLeagueBlock(lang = 'ES') {
        if (!this.isOrbitaLeagueVisible()) return '';
        const isVipMode = Boolean(state.user && (state.user.isVip || state.user.isStockGuest || state.user.role === 'VIP_READER'));
        const viewerCo = (!isVipMode && state.user?.coId) ? state.data?.companies?.[state.user.coId] : null;
        const cardsEnabled = isVipMode
            ? (state.data?.config?.featureFlags?.cards === 'all')
            : Boolean(state.user?.admin || (viewerCo && typeof gamification !== 'undefined' && gamification.isFeatureEnabled && gamification.isFeatureEnabled('cards', state.data?.config, viewerCo, state.user?.coId || '')));

        const activeFilter = String(this.orbitaLeagueClassFilter || 'ALL').toUpperCase();
        const allEntries = this.buildOrbitaLeagueEntries(activeFilter);
        const expanded = Boolean(this.orbitaLeagueExpanded);
        const visibleEntries = expanded ? allEntries : allEntries.slice(0, 10);
        const classes = ['ALL', 'A', 'B', 'C', 'D', 'E', 'F'];

        const ownIdx = state.user?.coId ? allEntries.findIndex(r => String(r.id) === String(state.user.coId)) : -1;
        const ownOutsideTop10 = (!expanded && ownIdx >= 10) ? allEntries[ownIdx] : null;
        return `
        <div class="bg-white border-2 border-[#111111] p-4 space-y-3">
            <div class="border-b-2 border-[#111111] pb-2 flex items-start justify-between gap-2">
                <div>
                    <h2 class="font-orbita-serif font-black text-lg text-[#111111] uppercase tracking-tight">
                        🏆 ${lang === 'EN' ? 'Aerospace League · IGE' : 'Clasificación · Liga IGE'}
                    </h2>
                    <span class="text-[11px] font-mono uppercase text-stone-500">
                        ${activeFilter === 'ALL'
                            ? (lang === 'EN' ? `Full cohort (${allEntries.length} startups)` : `Promoción completa (${allEntries.length} startups)`)
                            : (lang === 'EN' ? `Class ${this.escapeHTML(activeFilter)} (${allEntries.length})` : `Clase ${this.escapeHTML(activeFilter)} (${allEntries.length})`)}
                    </span>
                </div>
                <span class="px-1.5 py-0.5 bg-[#8B0000] text-white text-[11px] font-mono font-bold uppercase shrink-0">IGE 0–100</span>
            </div>
            <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible gap-1 pb-1 sm:pb-0">
                ${classes.map(cls => {
                    const active = activeFilter === cls;
                    return `<button type="button" onclick="ui.setOrbitaLeagueClassFilter('${this.escapeJsArg(cls)}')" class="shrink-0 whitespace-nowrap min-h-[44px] min-w-[44px] px-2.5 py-1.5 text-[11px] font-mono font-bold uppercase border transition-colors ${active ? 'bg-[#111111] text-white border-[#111111]' : 'bg-[#FAF8F5] text-[#111111] border-stone-300 hover:border-[#111111]'}">${cls === 'ALL' ? (lang === 'EN' ? 'All' : 'Prom.') : cls}</button>`;
                }).join('')}
            </div>
            ${cardsEnabled ? `<p class="text-[11px] font-mono text-stone-500">🃏 ${lang === 'EN' ? 'Tap any startup to open its Card' : 'Toca una startup para ver su Carta'}</p>` : ''}
            <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse text-xs">
                    <thead>
                        <tr class="border-b border-[#111111] text-[11px] font-mono uppercase text-stone-600">
                            <th class="py-1.5 pr-1.5">#</th>
                            <th class="py-1.5 pr-2">Startup</th>
                            <th class="py-1.5 pr-2 text-center">${lang === 'EN' ? 'Cl.' : 'Cl.'}</th>
                            <th class="py-1.5 text-right">IGE</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-stone-200">
                        ${visibleEntries.length === 0 ? `
                            <tr><td colspan="4" class="py-4 text-center text-xs font-mono text-stone-500">${lang === 'EN' ? 'No startups in this filter.' : 'Sin startups en este filtro.'}</td></tr>
                        ` : visibleEntries.map((row, idx) => {
                            const isOwn = Boolean(state.user?.coId && String(row.id) === String(state.user.coId));
                            const canOpen = Boolean(cardsEnabled);
                            const allowBack = Boolean(state.user?.admin || isOwn);
                            const medal = idx === 0 ? '🥇' : (idx === 1 ? '🥈' : (idx === 2 ? '🥉' : ''));
                            return `
                            <tr ${canOpen ? `role="button" tabindex="0" aria-label="Ver carta de ${this.escapeAttr(row.name)}" onclick="ui.openCompanyCardModal('${this.escapeJsArg(row.id)}', ${allowBack})"` : ''} class="${canOpen ? 'cursor-pointer hover:bg-stone-100' : ''} ${isOwn ? 'bg-amber-50/90' : ''} transition-colors">
                                <td class="py-2.5 pr-1.5 font-mono font-bold text-[#111111] whitespace-nowrap">${medal ? `${medal}` : `${idx + 1}.`}</td>
                                <td class="py-2.5 pr-2 font-orbita-serif font-bold text-[#111111] truncate max-w-[140px]" title="${this.escapeAttr(row.name)}">${this.escapeHTML(row.name)}${isOwn ? ` <span class="text-[11px] font-mono text-[#8B0000]">(${lang === 'EN' ? 'You' : 'Tú'})</span>` : ''}</td>
                                <td class="py-2.5 pr-2 text-center font-mono text-[11px] text-stone-600">${this.escapeHTML(row.classGroup)}</td>
                                <td class="py-2.5 text-right font-mono font-black text-[#8B0000] tabular-nums whitespace-nowrap">${row.ige.toFixed(1)}</td>
                            </tr>`;
                        }).join('')}
                        ${ownOutsideTop10 ? `
                            <tr ${cardsEnabled ? `role="button" tabindex="0" aria-label="Ver carta de ${this.escapeAttr(ownOutsideTop10.name)}" onclick="ui.openCompanyCardModal('${this.escapeJsArg(ownOutsideTop10.id)}', true)"` : ''} class="${cardsEnabled ? 'cursor-pointer hover:bg-amber-100' : ''} bg-amber-50/90 border-t-2 border-[#8B0000] transition-colors">
                                <td class="py-2.5 pr-1.5 font-mono font-bold text-[#8B0000] whitespace-nowrap">${ownIdx + 1}.</td>
                                <td class="py-2.5 pr-2 font-orbita-serif font-bold text-[#111111] truncate max-w-[140px]">${this.escapeHTML(ownOutsideTop10.name)} <span class="text-[11px] font-mono text-[#8B0000]">(${lang === 'EN' ? 'You' : 'Tú'})</span></td>
                                <td class="py-2.5 pr-2 text-center font-mono text-[11px] text-stone-600">${this.escapeHTML(ownOutsideTop10.classGroup)}</td>
                                <td class="py-2.5 text-right font-mono font-black text-[#8B0000] tabular-nums whitespace-nowrap">${ownOutsideTop10.ige.toFixed(1)}</td>
                            </tr>` : ''}
                    </tbody>
                </table>
            </div>
            ${allEntries.length > 10 ? `
                <button type="button" onclick="ui.toggleOrbitaLeagueExpanded()" class="min-h-[44px] w-full py-2 px-3 bg-[#FAF8F5] border border-[#111111] text-[#111111] hover:bg-[#111111] hover:text-white text-[11px] font-mono font-bold uppercase transition-colors">
                    ${expanded
                        ? (lang === 'EN' ? '▴ Show Top 10' : '▴ Mostrar Top 10')
                        : (lang === 'EN' ? `▾ View all ${allEntries.length} startups` : `▾ Ver las ${allEntries.length} startups`)}
                </button>
            ` : ''}
        </div>`;
    },

    renderBrandLogoBadge(company, small = false) {
        const sizeCls = small ? 'w-9 h-9 text-[10px]' : 'w-12 h-12 text-xs';
        const customRaw = String(state.data?.realCompanyLogos?.[company?.id] || '').trim();
        const customLogo = (customRaw && (/^https?:\/\//i.test(customRaw) || /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(customRaw) || customRaw.startsWith('/api/media/')))
            ? (typeof this.getDirectDriveImageUrl === 'function' ? this.getDirectDriveImageUrl(customRaw) : customRaw)
            : '';
        const monogram = String(company?.monogram || (company?.name || 'SP').slice(0, 3)).toUpperCase();
        const accent = company?.accentColor || '#0f172a';
        return `
        <div class="${sizeCls} shrink-0 bg-white border border-stone-300 flex items-center justify-center overflow-hidden p-1">
            ${customLogo ? `
                <img src="${this.escapeAttr(customLogo)}" alt="${this.escapeAttr(company?.name || '')}" loading="lazy"
                    onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.classList.remove('hidden');"
                    class="w-full h-full object-contain">
                <span class="hidden w-full h-full flex items-center justify-center font-mono font-black text-white" style="background:${this.escapeAttr(accent)}">${this.escapeHTML(monogram)}</span>
            ` : `
                <span class="w-full h-full flex items-center justify-center font-mono font-black text-white" style="background:${this.escapeAttr(accent)}">${this.escapeHTML(monogram)}</span>
            `}
        </div>`;
    },

    modalEditRealCompanyLogo(presetId) {
        if (!this.isNewsCoordinator()) return this.notify("Solo Coordinación puede editar logos reales.", "error");
        const presets = (typeof this.getWhoIsWhoRealPresets === 'function') ? this.getWhoIsWhoRealPresets() : [];
        const preset = presets.find(p => p.id === presetId);
        if (!preset) return;
        const current = String(state.data?.realCompanyLogos?.[presetId] || '');
        const curPreview = current ? this.getNewsImageSrc(current) : '';
        const html = `
            <div class="space-y-3">
                <p class="text-xs text-slate-300 font-mono">Logo oficial para <strong>${this.escapeHTML(preset.name)}</strong>.</p>
                <div>
                    <label for="reallogo-file" class="text-[11px] font-mono text-amber-300 uppercase block mb-1 font-bold">Adjuntar imagen desde el ordenador</label>
                    <input type="file" id="reallogo-file" accept="image/*" onchange="ui.processNanoBananaImageFile(this, 'reallogo-data', 'reallogo-preview', 'reallogo-url')" class="min-h-[44px] w-full text-xs text-slate-300 bg-slate-950 border border-slate-700 p-2 file:mr-2 file:py-1.5 file:px-3 file:border-0 file:text-xs file:font-black file:uppercase file:bg-amber-400 file:text-black cursor-pointer">
                </div>
                <div>
                    <label for="reallogo-url" class="text-[11px] font-mono text-slate-300 uppercase block mb-1">O pegar enlace de imagen (https://...)</label>
                    <input type="url" id="reallogo-url" value="${this.escapeAttr(current && !current.startsWith('data:') ? current : '')}" oninput="ui.previewNanoBananaUrl(this.value, 'reallogo-preview')" placeholder="https://..." class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-white font-mono">
                </div>
                <input type="hidden" id="reallogo-data" value="${this.escapeAttr(current && current.startsWith('data:') ? current : '')}">
                <div id="reallogo-preview" class="${curPreview ? '' : 'hidden'} bg-white p-2 border border-slate-600 rounded flex items-center justify-center">
                    ${curPreview ? `<img src="${this.escapeAttr(curPreview)}" alt="${this.escapeAttr(preset.name)}" class="max-h-24 object-contain">` : ''}
                </div>
            </div>
        `;
        const actions = `
            <button type="button" onclick="ui.clearRealCompanyLogo('${this.escapeJsArg(presetId)}')" class="min-h-[44px] px-4 py-2 bg-red-950 border border-red-600 text-red-200 text-xs font-bold uppercase">Quitar</button>
            <button type="button" onclick="ui.saveRealCompanyLogo('${this.escapeJsArg(presetId)}')" class="min-h-[44px] px-6 py-2 bg-amber-500 text-black text-xs font-black uppercase">Guardar</button>
        `;
        this.showModal(`Logo // ${preset.name}`, html, actions);
    },

    async saveRealCompanyLogo(presetId) {
        if (!this.isNewsCoordinator()) return;
        if (typeof this.waitForMediaUpload === 'function') {
            await this.waitForMediaUpload('reallogo-data');
        }
        const urlVal = (document.getElementById('reallogo-url')?.value || '').trim();
        const dataVal = (document.getElementById('reallogo-data')?.value || '').trim();
        const finalLogoVal = urlVal || dataVal || '';
        state.data.realCompanyLogos = state.data.realCompanyLogos || {};
        state.data.realCompanyLogos[presetId] = finalLogoVal;
        state.data.realCompanyLogosUpdatedAt = Date.now();
        this.closeModal();
        this.render();
        if (typeof state.saveOrbitaToCloud === 'function') {
            const saveRes = await state.saveOrbitaToCloud('logo', { setRealCompanyLogo: { presetId, url: finalLogoVal } });
            if (saveRes && saveRes.ok) {
                this.notify("Logo de empresa real guardado y confirmado en el servidor.", "success");
            } else {
                this.notify(`⚠️ Guardado en local, pero falló la subida al servidor: ${saveRes?.error || 'Error de red'}`, "warning");
            }
        } else {
            state.save();
            this.notify("Logo de empresa real guardado en local.", "info");
        }
    },

    async clearRealCompanyLogo(presetId) {
        if (!this.isNewsCoordinator()) return;
        state.data.realCompanyLogos = state.data.realCompanyLogos || {};
        state.data.realCompanyLogos[presetId] = '';
        state.data.realCompanyLogosUpdatedAt = Date.now();
        this.closeModal();
        this.render();
        if (typeof state.saveOrbitaToCloud === 'function') {
            const saveRes = await state.saveOrbitaToCloud('logo', { setRealCompanyLogo: { presetId, url: '' } });
            if (saveRes && saveRes.ok) {
                this.notify("Logo eliminado y confirmado en el servidor.", "info");
            } else {
                this.notify(`⚠️ Eliminado en local, pero falló la confirmación en el servidor: ${saveRes?.error || 'Error de red'}`, "warning");
            }
        } else {
            state.save();
            this.notify("Logo eliminado en local.", "info");
        }
    },

    renderOrbitaBrentBlock(lang) {
        if (typeof gamification === 'undefined' || !gamification.getBrentInfo) return '';
        const isVip = Boolean(state.user && (state.user.isVip || state.user.isStockGuest || state.user.role === 'VIP_READER'));
        const isTeacherAdmin = Boolean(state.user && state.user.admin);
        const brentMode = gamification.getFeatureFlags
            ? gamification.getFeatureFlags(state.data?.config).brent
            : String(state.data?.config?.featureFlags?.brent || 'off').toLowerCase();
        const co = (!isVip && !isTeacherAdmin && state.user?.coId) ? state.data?.companies?.[state.user.coId] : null;
        const cid = co?.id || state.user?.coId || '';
        let info;
        if (isVip) {
            info = brentMode === 'all' ? gamification.getBrentInfo(state.data?.config, null, '') : { active: false };
        } else if (isTeacherAdmin) {
            info = (brentMode === 'test' || brentMode === 'all')
                ? gamification.getBrentInfo(state.data?.config, { isTestCompany: true }, 'sandbox_master')
                : { active: false };
        } else {
            info = gamification.getBrentInfo(state.data?.config, co, cid);
        }
        if (!info.active) return '';
        const isUp = info.deltaPct > 0.05;
        const isDown = info.deltaPct < -0.05;
        const sign = isUp ? '+' : '';
        const nextSess = gamification.getNextBrentSessionLabel ? gamification.getNextBrentSessionLabel() : 'L/X/V 08:00';
        const svg = gamification.renderBrentChartSvg
            ? gamification.renderBrentChartSvg(info.history, info.baseUsd, 144, info.prePhaseHistory || [], { theme: 'light', deltaPct: info.deltaPct })
            : '';
        const badgeCls = isUp
            ? 'bg-red-100 text-red-900 border border-mars-magenta/60'
            : (isDown ? 'bg-emerald-100 text-emerald-900 border border-emerald-300' : 'bg-stone-100 text-stone-800 border border-stone-300');
        const impactCopy = isDown
            ? (lang === 'EN'
                ? `Official catalog ${Math.abs(info.deltaPct).toFixed(1)}% cheaper than baseline`
                : `Catálogo oficial un ${Math.abs(info.deltaPct).toFixed(1)}% más barato que la base`)
            : (isUp
                ? (lang === 'EN'
                    ? `Official catalog +${info.deltaPct.toFixed(1)}% above baseline`
                    : `Catálogo oficial un +${info.deltaPct.toFixed(1)}% más caro que la base`)
                : (lang === 'EN'
                    ? 'Official catalog prices at baseline level (no surcharge)'
                    : 'Precios del catálogo oficial en nivel base (sin recargo)'));
        const histVals = [
            ...(Array.isArray(info.prePhaseHistory) ? info.prePhaseHistory : []),
            ...(Array.isArray(info.history) ? info.history : [])
        ].map(p => Number(p && p.usd)).filter(v => Number.isFinite(v) && v > 0);
        if (info.currentUsd > 0) histVals.push(info.currentUsd);
        const minRange = histVals.length > 0 ? Math.min(...histVals) : info.minUsd;
        const maxRange = histVals.length > 0 ? Math.max(...histVals) : info.maxUsd;

        return `
        <div class="bg-white border-t-4 border-[#111111] border-x border-b border-[#D6D3CD] p-4 space-y-3 shadow-sm">
            <div class="flex flex-wrap items-start justify-between gap-2 border-b border-stone-200 pb-2.5">
                <div class="min-w-0 flex-1">
                    <span class="font-mono text-[11px] font-bold uppercase tracking-widest text-[#8B0000]">${lang === 'EN' ? 'ENERGY INDEX · BRENT' : 'ÍNDICE ENERGÉTICO · BRENT'}</span>
                    <h4 class="font-orbita-serif font-black text-lg text-[#111111] leading-tight mt-0.5">${lang === 'EN' ? 'Official Supply Market' : 'Mercado de Suministros Oficial'}</h4>
                </div>
                <span class="shrink-0 font-mono text-[11px] px-2 py-0.5 bg-[#F7F5F0] border border-stone-300 text-stone-700 whitespace-nowrap">
                    ${lang === 'EN' ? 'Next' : 'Corte'}: ${this.escapeHTML(nextSess)}
                </span>
            </div>
            <div class="flex flex-wrap items-baseline justify-between gap-2">
                <div class="flex items-baseline gap-2">
                    <span class="font-orbita-serif font-black text-3xl text-[#111111] tabular-nums">${info.currentUsd.toFixed(2)}</span>
                    <span class="font-mono text-xs text-stone-600 font-bold">$/bbl</span>
                </div>
                <span class="font-mono text-xs font-bold px-2.5 py-1 rounded-sm tabular-nums ${badgeCls}">
                    ${sign}${info.deltaPct.toFixed(1)}% ${lang === 'EN' ? 'vs base' : 'vs base'}
                </span>
            </div>
            <p class="text-xs font-orbita-serif italic text-stone-700 bg-[#F7F5F0] border-l-2 border-[#8B0000] px-2.5 py-1.5">
                ${this.escapeHTML(impactCopy)}
            </p>
            <div class="pt-1">${svg}</div>
            <div class="grid grid-cols-3 gap-2 border-t border-stone-200 pt-2.5 text-center font-mono text-[11px]">
                <div>
                    <div class="text-stone-500">Base</div>
                    <div class="font-bold text-[#111111] tabular-nums">${info.baseUsd.toFixed(2)} $</div>
                </div>
                <div class="border-x border-stone-200">
                    <div class="text-stone-500">${lang === 'EN' ? 'Min / Max' : 'Mín / Máx'}</div>
                    <div class="font-bold text-[#111111] tabular-nums">${minRange.toFixed(1)}–${maxRange.toFixed(1)}</div>
                </div>
                <div>
                    <div class="text-stone-500">${lang === 'EN' ? 'Schedule' : 'Frecuencia'}</div>
                    <div class="font-bold text-[#111111]">L·X·V 08:00</div>
                </div>
            </div>
        </div>`;
    },

    generateWeeklyOrbitaDraft() {
        if (!this.isNewsCoordinator()) return this.notify("Solo Coordinación puede generar el borrador semanal.", "error");
        const promoList = Object.entries(state.data?.companies || {})
            .filter(([cid, co]) => co && !(typeof gamification !== 'undefined' && gamification.isTestCompany(co, cid)))
            .map(([cid, co]) => {
                const cm = co.cardMetrics || {};
                return {
                    cid,
                    name: co.name || cid,
                    cls: co.classGroup || 'A',
                    ige: Number(cm.igePublic ?? cm.ige ?? 0),
                    bestE: Number(cm.bestE || 0),
                    maxH: Number(cm.maxHeightMm || 0),
                    flights: (Array.isArray(co.flightTests) ? co.flightTests : []).filter(ft => ft && ft.verified).length
                };
            });

        const topIge = [...promoList].sort((a, b) => (b.ige - a.ige) || (b.bestE - a.bestE)).slice(0, 5);
        const topHeight = [...promoList].filter(x => x.maxH > 0).sort((a, b) => b.maxH - a.maxH)[0] || null;
        const totalVerifiedFlights = promoList.reduce((acc, x) => acc + x.flights, 0);
        const dateStr = new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });

        const topLines = topIge.map((s, idx) => `- #${idx + 1} **${s.name}** (Clase ${s.cls}): IGE ${s.ige.toFixed(1)} · Mejor E ${s.bestE > 0 ? s.bestE.toFixed(2) : '--'}`).join('\n');
        const recordLine = topHeight
            ? `El récord provisional de altitud verificada corresponde a **${topHeight.name}** (Clase ${topHeight.cls}) con **${(topHeight.maxH / 1000).toFixed(2)} m** (${Math.round(topHeight.maxH)} mm).`
            : 'Todavía no se han validado lanzamientos oficiales con récord de altura esta semana.';

        const titleEs = `Pulso Aeroespacial MARS-KET 2.0: balance semanal (${dateStr})`;
        const subEs = `Repaso a los movimientos de la Liga IGE y los lanzamientos verificados de la promoción.`;
        const bodyEs = `La competición aeroespacial suma ya **${totalVerifiedFlights} lanzamientos verificados** en el banco de pruebas.\n\n**Top 5 actual en la Liga (IGE):**\n${topLines || '- Pendiente de activación de la Liga.'}\n\n**Récord de Altura:**\n${recordLine}\n\n*(Borrador generado automáticamente — edita o añade detalles antes de publicar en Órbita).*`;

        this.modalPublishOfficialNews(null, 'marsket');
        setTimeout(() => {
            const tEl = document.getElementById('offnews-title');
            const sEl = document.getElementById('offnews-subtitle');
            const bEl = document.getElementById('offnews-body');
            const oEl = document.getElementById('offnews-origin');
            if (oEl) oEl.value = 'SIMULATION';
            if (tEl) tEl.value = titleEs;
            if (sEl) sEl.value = subEs;
            if (bEl) bEl.value = bodyEs;
            if (typeof this.updateOrbitaEditorMetrics === 'function') this.updateOrbitaEditorMetrics('offnews');
        }, 40);
    },

    async generateStockPulseOrbitaDraft() {
        if (!this.isNewsCoordinator()) return this.notify("Solo Coordinación puede generar el borrador de Bolsa.", "error");
        const flagMode = String(state.data?.config?.featureFlags?.stockMarket || 'off').toLowerCase();
        if (flagMode === 'off') return this.notify("Activa primero el módulo de Bolsa en Módulos Activos.", "info");
        if (this.acquireActionLock && !this.acquireActionLock('orbita-stock-pulse', 800)) return;
        const targetScope = flagMode === 'test' ? 'test' : 'promo';
        const res = typeof state.fetchStockOverview === 'function'
            ? await state.fetchStockOverview(targetScope)
            : { ok: false, error: 'Servicio de Bolsa no disponible.' };
        if (!res || !res.ok || !res.data) {
            return this.notify(res?.error || 'No se pudieron obtener los datos de la Bolsa.', 'error');
        }
        const ov = res.data;
        const stocks = Array.isArray(ov.stocks) ? [...ov.stocks] : [];
        const studentsRank = Array.isArray(ov.rankings?.students) ? ov.rankings.students : [];

        const fmtUsd = (v) => (Number(v) || 0).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' $';
        const fmtPct = (v) => {
            const n = Number(v) || 0;
            return (n > 0 ? '+' : '') + n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' %';
        };

        const topGainers = [...stocks].sort((a, b) => Number(b.changePct || 0) - Number(a.changePct || 0)).slice(0, 5);
        const topFund = [...stocks].sort((a, b) => (Number(b.igePublic || 0) - Number(a.igePublic || 0)) || (Number(b.verifiedFlights || 0) - Number(a.verifiedFlights || 0))).slice(0, 3);
        const topInvestors = studentsRank.filter(r => r && Number(r.returnPct || 0) > 0).slice(0, 5);

        const dateStr = new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const scopeTag = targetScope === 'test' ? ' (TEST)' : '';

        const fmtCoLabel = (s) => {
            const fullName = typeof this.getStockCompanyLabel === 'function'
                ? this.getStockCompanyLabel(s)
                : String(s?.name || s?.ticker || s?.cid || '').trim();
            const rawTicker = String(s?.ticker || '').trim();
            if (rawTicker && !/^\d{5,}$/.test(rawTicker) && rawTicker.toUpperCase() !== fullName.toUpperCase()) {
                return `**${fullName}** (${rawTicker})`;
            }
            return `**${fullName}**`;
        };

        const gainersLines = topGainers.length > 0
            ? topGainers.map((s, idx) => `- #${idx + 1} ${fmtCoLabel(s)}: **${fmtUsd(s.price)}** (${fmtPct(s.changePct)}) · ${String(s.reason || 'Sesión estable')}`).join('\n')
            : '- Todavía no hay cotizaciones registradas en este ciclo.';

        const fundLines = topFund.length > 0
            ? topFund.map((s, idx) => `- #${idx + 1} ${fmtCoLabel(s)}: IGE **${(Number(s.igePublic) || 0).toFixed(1)}** · ${Number(s.verifiedFlights || 0)} vuelo(s) verificado(s)`).join('\n')
            : '- Pendiente de actualización de fundamentales.';

        const investorLines = topInvestors.length > 0
            ? topInvestors.map((r, idx) => `- #${idx + 1} **${String(r.label || 'INVERSOR')}** (${r.classGroup === 'TEST' ? 'TEST' : `4º ${String(r.classGroup || '')}`}): **${fmtPct(r.returnPct)}** · Patrimonio ${fmtUsd(r.netWorthUsd)}`).join('\n')
            : '- Todavía no hay inversores elegibles en positivo (mínimo de actividad aún por alcanzar).';

        const titleEs = `Pulso de Wall Street${scopeTag}: top 5 del parqué (${dateStr})`;
        const subEs = `Resumen interno de la Bolsa Escolar MARS-KET: mayores subidas, fundamentales IGE y carteras destacadas (sin nombres reales).`;
        const bodyEs = `**Top 5 subidas del parqué (%):**\n${gainersLines}\n\n**Radar de Fundamentales (IGE y Vuelos):**\n${fundLines}\n\n**Top 5 Inversores de la Promoción:**\n${investorLines}\n\n*(Borrador generado con datos 100 % internos y pseudónimos EMPRESA-ROL — revisa el texto antes de publicar en Órbita).*`;

        this.modalPublishOfficialNews(null, 'marsket');
        setTimeout(() => {
            const tEl = document.getElementById('offnews-title');
            const sEl = document.getElementById('offnews-subtitle');
            const bEl = document.getElementById('offnews-body');
            const cEl = document.getElementById('offnews-category');
            const ceEl = document.getElementById('offnews-category-en');
            const oEl = document.getElementById('offnews-origin');
            if (tEl) tEl.value = titleEs;
            if (sEl) sEl.value = subEs;
            if (bEl) bEl.value = bodyEs;
            if (cEl) cEl.value = 'BOLSA ESCOLAR';
            if (ceEl) ceEl.value = 'STOCK MARKET';
            if (oEl) oEl.value = 'SIMULATION';
            if (typeof this.updateOrbitaEditorMetrics === 'function') this.updateOrbitaEditorMetrics('offnews');
        }, 40);
    },

    renderWhoIsWhoDirectoryView(lang) {
        const isCoord = this.isNewsCoordinator();
        const presets = (typeof this.getWhoIsWhoRealPresets === 'function') ? this.getWhoIsWhoRealPresets() : [];
        const customLogos = (state.data && state.data.realCompanyLogos) || {};
        const isVipMode = Boolean(state.user && (state.user.isVip || state.user.isStockGuest || state.user.role === 'VIP_READER'));
        const viewerCo = (!isVipMode && state.user?.coId) ? state.data?.companies?.[state.user.coId] : null;
        const cardsEnabledForWho = isVipMode
            ? (state.data?.config?.featureFlags?.cards === 'all')
            : Boolean(state.user?.admin || (typeof gamification !== 'undefined' && gamification.isFeatureEnabled('cards', state.data?.config, viewerCo, state.user?.coId || '')));
        let startups = [];
        if (isVipMode && Array.isArray(state.data.vipStartups)) {
            startups = state.data.vipStartups.map(vs => {
                const classGrp = vs.classGroup || '';
                return {
                    id: vs.id,
                    name: vs.name,
                    slogan: vs.slogan || '',
                    logo: vs.logo || '',
                    classGroup: classGrp,
                    bestE: Number(vs.bestE) || 0,
                    maxHeight: Number(vs.maxHeight) || 0,
                    flightCount: Number(vs.flightCount) || 0,
                    cardMetrics: vs.cardMetrics || null
                };
            });
        } else {
            startups = Object.entries(state.data.companies || {})
                .filter(([cid, co]) => co && !co.isTestCompany && cid !== 'sandbox_master' && cid !== 'sandbox_student' && String(co.classGroup || '').toUpperCase() !== 'TEST')
                .map(([cid, co]) => {
                    const flights = (Array.isArray(co.flightTests) ? co.flightTests : []).filter(ft => {
                        if (!ft || !ft.verified) return false;
                        const vUrl = String(ft.videoUrl || '').trim();
                        if (!vUrl) return ft.hasVideo === true;
                        return (typeof gamification !== 'undefined' && typeof gamification._isValidDriveUrl === 'function')
                            ? gamification._isValidDriveUrl(vUrl)
                            : (typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(vUrl));
                    });
                    let maxH = 0;
                    let bestE = 0;
                    const bomFloorOrb = typeof state.calculateBomCost === 'function' ? state.calculateBomCost(co) : 0;
                    flights.forEach(ft => {
                        const h = Number(ft.heightVerifiedMm ?? ft.heightMm ?? ft.height ?? ft.apogee) || 0;
                        const verC = Number(ft.costVerifiedEurV) || 0;
                        const c = verC > 0 ? verC : Math.max(Number(ft.costEurV ?? ft.cost ?? ft.flightCost) || 0, bomFloorOrb);
                        const eVal = c > 0 ? h / c : (ft.efficiency !== undefined ? Number(ft.efficiency) : 0);
                        if (h > maxH) maxH = h;
                        if (eVal > bestE) bestE = eVal;
                    });
                    return {
                        id: cid,
                        name: co.name || cid.toUpperCase(),
                        slogan: co.slogan || '',
                        logo: co.logo || '',
                        classGroup: co.classGroup || 'A',
                        bestE,
                        maxHeight: maxH,
                        flightCount: flights.length
                    };
                });
        }
        startups.sort((a, b) => (b.bestE - a.bestE) || a.name.localeCompare(b.name));
        const meta = this.getOrbitaSectionMeta('quien');

        const whoClassFilter = String(this.whoIsWhoClassFilter || 'ALL').toUpperCase();
        const rawMyClassGroup = (!isVipMode && state.user?.coId && state.data?.companies?.[state.user.coId]?.classGroup)
            ? String(state.data.companies[state.user.coId].classGroup).toUpperCase()
            : '';
        const myClassGroup = rawMyClassGroup === 'TEST' ? '' : rawMyClassGroup;
        const filteredStartupsWho = whoClassFilter === 'ALL'
            ? startups
            : startups.filter(st => String(st.classGroup || '').toUpperCase() === whoClassFilter);
        return `
            <section class="space-y-8" aria-label="Quién es quién">
                <div class="border-b-2 border-[#111111] pb-3 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div>
                        <span class="text-[11px] font-mono font-bold uppercase tracking-widest text-[#8B0000]">${lang === 'EN' ? 'SECTION // DIRECTORY' : 'SECCIÓN // DIRECTORIO'}</span>
                        <h3 class="text-2xl sm:text-3xl font-orbita-serif font-black text-[#111111] mt-0.5">${this.escapeHTML(lang === 'EN' ? meta.titleEn : meta.titleEs)}</h3>
                        <p class="text-xs sm:text-sm font-orbita-serif text-stone-700 mt-1">${this.escapeHTML(lang === 'EN' ? meta.subtitleEn : meta.subtitleEs)}</p>
                    </div>
                    <div class="w-full sm:w-72 bg-[#FAF8F5] py-1 sm:py-0">
                        <input aria-label="Buscar startup en Quién es Quién" type="search" id="orbita-who-search" value="${this.escapeAttr(this.whoIsWhoSearchQuery || '')}" oninput="ui.whoIsWhoSearchQuery=this.value; ui.filterWhoIsWhoDirectory(this.value)" placeholder="${lang === 'EN' ? '🔍 Search startup, agency or class...' : '🔍 Buscar startup, agencia o clase...'}" class="w-full min-h-[44px] bg-white border border-stone-400 px-3 py-2 text-base sm:text-xs text-[#111111] font-mono outline-none focus:border-[#8B0000]">
                    </div>
                </div>

                <div id="orbita-who-startups-section">
                    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-stone-400 pb-1.5 mb-3">
                        <h4 class="font-orbita-serif font-black text-lg text-[#111111]">${lang === 'EN' ? 'Navarra Classroom Startups (MARS-KET)' : 'Startups Navarras (MARS-KET)'}</h4>
                        <span id="orbita-who-startups-count" class="text-[11px] font-mono text-stone-600">${filteredStartupsWho.length}</span>
                    </div>
                    <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible gap-1.5 mb-4 pb-1 sm:pb-0">
                        ${[
                            { k: 'ALL', lbl: lang === 'EN' ? 'All' : 'Todas' },
                            ...(myClassGroup ? [{ k: myClassGroup, lbl: lang === 'EN' ? `My class (${myClassGroup})` : `Mi clase (${myClassGroup})` }] : []),
                            ...['A', 'B', 'C', 'D', 'E', 'F'].filter(c => c !== myClassGroup).map(c => ({ k: c, lbl: c }))
                        ].map(opt => `
                            <button type="button" onclick="ui.whoIsWhoClassFilter='${this.escapeJsArg(opt.k)}'; ui.viewNewsBoard()" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1.5 text-[11px] font-mono font-bold uppercase border transition-colors ${whoClassFilter === opt.k ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#111111] border-stone-300 hover:border-[#111111]'}">${this.escapeHTML(opt.lbl)}</button>
                        `).join('')}
                    </div>
                    ${filteredStartupsWho.length === 0 ? `
                        <div class="bg-white border border-stone-300 p-6 text-center text-sm font-orbita-serif text-stone-600">
                            ${lang === 'EN' ? 'No startups in this class filter.' : 'No hay startups en este filtro de clase.'}
                        </div>
                    ` : `
                        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            ${filteredStartupsWho.map(st => {
                                const logoSrc = st.logo ? this.getNewsImageSrc(st.logo) : '';
                                const initials = st.name.split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase();
                                const isOwnWho = !isVipMode && Boolean(state.user?.coId && String(st.id) === String(state.user.coId));
                                const searchTokens = `${st.name} ${st.slogan || ''} ${st.classGroup || ''}`.toLowerCase();
                                return `
                                <article data-who-card="${this.escapeAttr(searchTokens)}" data-who-group="startups" class="${isOwnWho ? 'bg-[#FFFDF8] border-2 border-[#8B0000] ring-1 ring-[#8B0000]/30' : 'bg-white border border-stone-300'} p-4 flex flex-col justify-between gap-2.5">
                                    <div class="flex items-start gap-3">
                                        ${logoSrc
                                            ? `<img src="${this.escapeAttr(logoSrc)}" alt="${this.escapeAttr(st.name)}" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.classList.remove('hidden');" class="w-11 h-11 object-contain border border-stone-200 bg-white p-0.5 shrink-0"><div class="hidden w-11 h-11 border border-stone-400 bg-[#FAF8F5] flex items-center justify-center font-orbita-serif font-black text-xs text-[#111111] shrink-0">${this.escapeHTML(initials)}</div>`
                                            : `<div class="w-11 h-11 border border-stone-400 bg-[#FAF8F5] flex items-center justify-center font-orbita-serif font-black text-xs text-[#111111] shrink-0">${this.escapeHTML(initials)}</div>`}
                                        <div class="min-w-0 flex-1">
                                            <div class="flex items-center gap-1.5 flex-wrap">
                                                <span class="text-[11px] font-mono font-bold uppercase text-[#8B0000]">${st.sector ? this.escapeHTML(st.sector) : 'MARS-KET'}${st.classGroup ? ` · ${this.escapeHTML(st.classGroup)}` : ''} · Navarra</span>
                                                ${isOwnWho ? `<span class="px-1.5 py-0.5 text-[11px] font-mono font-black uppercase bg-[#8B0000] text-white rounded-sm">${lang === 'EN' ? 'YOUR STARTUP' : 'TU STARTUP'}</span>` : ''}
                                            </div>
                                            <h5 class="text-base font-orbita-serif font-bold text-[#111111] leading-snug break-words">${this.escapeHTML(st.name)}</h5>
                                            ${st.slogan ? `<p class="text-xs font-orbita-serif italic text-stone-600 line-clamp-2 mt-0.5">${this.escapeHTML(st.slogan)}</p>` : ''}
                                        </div>
                                    </div>
                                    <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-stone-600 border-t border-stone-200 pt-2">
                                        <span>${lang === 'EN' ? 'Flights' : 'Vuelos'}: <strong>${st.flightCount}</strong></span>
                                        <span>${lang === 'EN' ? 'Max E' : 'Mejor E'}: <strong>${st.bestE > 0 ? st.bestE.toFixed(2) : '--'}</strong></span>
                                        ${cardsEnabledForWho ? `<button type="button" onclick="ui.openCompanyCardModal('${this.escapeJsArg(st.id)}', ${Boolean(state.user?.admin) || String(st.id) === String(state.user?.coId || '')})" class="min-h-[44px] px-2.5 py-1 border border-[#111111] bg-[#FAF8F5] text-[#111111] hover:bg-[#111111] hover:text-white font-bold uppercase transition-colors">🃏 ${lang === 'EN' ? 'Card' : 'Carta'}</button>` : ''}
                                    </div>
                                </article>`;
                            }).join('')}
                        </div>
                    `}
                </div>

                <div id="orbita-who-agencies-section">
                    <div class="flex items-center justify-between gap-2 border-b border-stone-400 pb-1.5 mb-4">
                        <h4 class="font-orbita-serif font-black text-lg text-[#111111]">${lang === 'EN' ? 'Real Aerospace Agencies & Companies' : 'Agencias y Empresas Aeroespaciales Reales'}</h4>
                        <span id="orbita-who-agencies-count" class="text-[11px] font-mono text-stone-600">${presets.length}</span>
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        ${presets.map(p => {
                            const customUrl = customLogos[p.id] ? this.getNewsImageSrc(customLogos[p.id]) : '';
                            const initials = p.monogram || p.name.split(/\s+/).map(w => w[0] || '').join('').slice(0, 3).toUpperCase();
                            const countryLabel = p.country || p.countryEs || '';
                            const descLabel = p.summary || p.roleEs || '';
                            return `
                            <article data-who-card="${this.escapeAttr((p.name + ' ' + countryLabel + ' ' + descLabel).toLowerCase())}" data-who-group="agencies" class="bg-white border border-stone-300 p-4 flex flex-col justify-between gap-3">
                                <div class="flex items-start gap-3">
                                    ${customUrl
                                        ? `<img src="${this.escapeAttr(customUrl)}" alt="${this.escapeAttr(p.name)}" onerror="this.style.display='none';" class="w-12 h-12 object-contain border border-stone-200 bg-white p-1 shrink-0">`
                                        : `<div class="w-12 h-12 border border-[#111111] bg-[#FAF8F5] flex items-center justify-center font-orbita-serif font-black text-sm text-[#111111] shrink-0">${this.escapeHTML(initials)}</div>`}
                                    <div class="min-w-0 flex-1">
                                        <span class="text-[11px] font-mono font-bold uppercase text-[#8B0000]">${this.escapeHTML(countryLabel)}</span>
                                        <h5 class="text-base font-orbita-serif font-bold text-[#111111] leading-snug">${this.escapeHTML(p.name)}</h5>
                                    </div>
                                </div>
                                <p class="text-xs font-orbita-serif text-stone-700 leading-relaxed">${this.escapeHTML(descLabel)}</p>
                                <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-200">
                                    <a href="https://${this.escapeAttr(p.domain)}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center text-[11px] font-mono text-stone-600 hover:text-[#8B0000] underline">${this.escapeHTML(p.domain)}</a>
                                    ${isCoord ? `<button type="button" onclick="ui.modalEditRealCompanyLogo('${this.escapeJsArg(p.id)}')" class="min-h-[44px] px-2.5 py-1 border border-stone-400 text-[11px] font-mono font-bold text-[#111111] hover:bg-[#111111] hover:text-white uppercase">Logo</button>` : ''}
                                </div>
                            </article>`;
                        }).join('')}
                    </div>
                </div>
                <p id="orbita-who-empty" class="hidden bg-white border border-stone-300 p-6 text-center text-sm font-orbita-serif text-stone-600 mt-3">
                    ${lang === 'EN' ? 'No startups or agencies match that search.' : 'No se encontraron startups ni agencias para esa búsqueda.'}
                </p>
            </section>
        `;
    },

    filterWhoIsWhoDirectory(query) {
        if (typeof document === 'undefined') return;
        const q = String(query || '').trim().toLowerCase();
        let visibleStartups = 0;
        let totalStartups = 0;
        let visibleAgencies = 0;
        let totalAgencies = 0;
        document.querySelectorAll('[data-who-card]').forEach(card => {
            const grp = card.getAttribute('data-who-group') || 'startups';
            const hay = String(card.getAttribute('data-who-card') || '');
            const show = (!q || hay.includes(q));
            card.style.display = show ? '' : 'none';
            if (grp === 'agencies') {
                totalAgencies++;
                if (show) visibleAgencies++;
            } else {
                totalStartups++;
                if (show) visibleStartups++;
            }
        });
        const sSec = document.getElementById('orbita-who-startups-section');
        const aSec = document.getElementById('orbita-who-agencies-section');
        const sCnt = document.getElementById('orbita-who-startups-count');
        const aCnt = document.getElementById('orbita-who-agencies-count');
        if (sCnt) sCnt.textContent = q ? `${visibleStartups}/${totalStartups}` : `${totalStartups}`;
        if (aCnt) aCnt.textContent = q ? `${visibleAgencies}/${totalAgencies}` : `${totalAgencies}`;
        if (sSec) sSec.style.display = (q && visibleStartups === 0) ? 'none' : '';
        if (aSec) aSec.style.display = (q && visibleAgencies === 0) ? 'none' : '';
        const emptyEl = document.getElementById('orbita-who-empty');
        if (emptyEl) emptyEl.classList.toggle('hidden', (visibleStartups + visibleAgencies) > 0);
    },

    renderNewsSectionArticlesGrid(articles, sectionKey, isCoord, lang) {
        const meta = this.getOrbitaSectionMeta(sectionKey);
        const headingTitle = lang === 'EN' ? meta.titleEn : meta.titleEs;
        const headingSub = lang === 'EN' ? meta.subtitleEn : meta.subtitleEs;

        if (!articles || articles.length === 0) {
            return `
                <section class="space-y-4">
                    <div class="border-b-2 border-[#111111] pb-3 flex items-end justify-between gap-2">
                        <div>
                            <span class="text-[11px] font-mono font-bold uppercase tracking-widest text-[#8B0000]">${lang === 'EN' ? 'SECTION' : 'SECCIÓN'}</span>
                            <h3 class="text-2xl sm:text-3xl font-orbita-serif font-black text-[#111111] mt-0.5">${this.escapeHTML(headingTitle)}</h3>
                            ${headingSub ? `<p class="text-xs sm:text-sm font-orbita-serif text-stone-700 mt-1">${this.escapeHTML(headingSub)}</p>` : ''}
                        </div>
                    </div>
                    <div class="bg-white border border-stone-300 p-8 text-center space-y-2">
                        <p class="text-base font-orbita-serif font-bold text-[#111111]">
                            ${sectionKey === 'entrevistas'
                                ? (lang === 'EN' ? 'Upcoming section: Mission Interviews' : 'Próximamente: Entrevistas de la misión')
                                : (lang === 'EN' ? 'No articles published in this section yet.' : 'Todavía no hay artículos publicados en esta sección.')}
                        </p>
                        <p class="text-xs font-orbita-serif text-stone-600 max-w-lg mx-auto">
                            ${sectionKey === 'entrevistas'
                                ? (lang === 'EN' ? 'This space starts empty and will be populated progressively with interviews conducted during the school year.' : 'Esta sección arranca vacía por diseño y se irá completando a lo largo del curso con conversaciones a protagonistas de la misión.')
                                : (lang === 'EN' ? 'Check back in the next digital edition.' : 'Vuelve en las próximas ediciones digitales.')}
                        </p>
                    </div>
                </section>
            `;
        }

        return `
            <section class="space-y-4">
                <div class="border-b-2 border-[#111111] pb-3 flex items-end justify-between gap-2">
                    <div>
                        <span class="text-[11px] font-mono font-bold uppercase tracking-widest text-[#8B0000]">${lang === 'EN' ? 'SECTION' : 'SECCIÓN'}</span>
                        <h3 class="text-2xl sm:text-3xl font-orbita-serif font-black text-[#111111] mt-0.5">${this.escapeHTML(headingTitle)}</h3>
                        ${headingSub ? `<p class="text-xs sm:text-sm font-orbita-serif text-stone-700 mt-1">${this.escapeHTML(headingSub)}</p>` : ''}
                    </div>
                    <span class="text-xs font-mono font-bold text-stone-600 shrink-0">${articles.length}</span>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    ${articles.map(art => {
                        const title = this.getLocalizedNewsField(art, 'title');
                        const sub = this.getLocalizedNewsField(art, 'subtitle');
                        const cat = this.getLocalizedNewsField(art, 'category') || headingTitle;
                        const imgSrc = art.imageUrl ? this.getNewsImageSrc(art.imageUrl) : '';
                        const isDraft = art.status === 'DRAFT';
                        const originBadge = art.origin === 'SIMULATION'
                            ? `<span class="px-1.5 py-0.5 border border-[#8B0000] text-[#8B0000] text-[11px] font-mono font-bold uppercase">${lang === 'EN' ? 'SIMULATION' : 'SIMULACIÓN MARS-KET'}</span>`
                            : `<span class="px-1.5 py-0.5 border border-stone-400 text-stone-700 text-[11px] font-mono font-bold uppercase">${lang === 'EN' ? 'REAL' : 'ACTUALIDAD REAL'}</span>`;
                        return `
                        <article class="bg-white border ${isDraft ? 'border-amber-500 ring-1 ring-amber-400' : 'border-stone-300'} p-4 flex flex-col justify-between gap-3">
                            <div>
                                ${imgSrc ? `<img src="${this.escapeAttr(imgSrc)}" alt="${this.escapeAttr(title)}" loading="lazy" onerror="this.style.display='none';" role="button" tabindex="0" onclick="ui.openSavedArticleFullReader('${this.escapeJsArg(art.id)}')" class="w-full h-40 ${art.imageFit === 'contain' ? 'object-contain bg-stone-100' : 'object-cover'} border border-stone-300 mb-3 cursor-pointer">` : ''}
                                <div class="flex items-center justify-between gap-2 text-[11px] font-mono mb-1.5 flex-wrap">
                                    <span class="text-[#8B0000] font-bold uppercase truncate">${this.escapeHTML(cat)}</span>
                                    <span class="text-stone-500 shrink-0">${this.escapeHTML(art.publishedDate || '--')}</span>
                                </div>
                                <div class="flex items-center gap-1.5 mb-2 flex-wrap">
                                    ${originBadge}
                                    ${isDraft ? `<span class="px-1.5 py-0.5 bg-amber-100 border border-amber-600 text-amber-900 text-[11px] font-mono font-bold uppercase">${art.editionNumber ? `BORRADOR · ED. N.º ${art.editionNumber}` : 'BORRADOR'}</span>` : ''}
                                </div>
                                <button type="button" onclick="ui.openSavedArticleFullReader('${this.escapeJsArg(art.id)}')" class="min-h-[44px] justify-start text-left w-full text-lg font-orbita-serif font-bold text-[#111111] hover:text-[#8B0000] leading-snug mb-2">
                                    ${this.escapeHTML(title)}
                                </button>
                                ${sub ? `<p class="text-xs font-orbita-serif text-stone-700 leading-relaxed line-clamp-3">${this.escapeHTML(sub)}</p>` : ''}
                            </div>
                            <div class="pt-3 border-t border-stone-200 flex items-center justify-between gap-2 flex-wrap">
                                <button type="button" onclick="ui.openSavedArticleFullReader('${this.escapeJsArg(art.id)}')" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#111111] text-white hover:bg-[#8B0000] text-xs font-mono font-bold uppercase transition-colors">
                                    ${this.getOrbitaIcon('book')}
                                    <span>${lang === 'EN' ? 'Read Report' : 'Leer Completo'}</span>
                                </button>
                                ${isCoord ? `
                                    <div class="flex items-center gap-1">
                                        ${!isDraft && !art.featured ? `<button type="button" onclick="ui.setNewsFeatured('${this.escapeJsArg(art.id)}')" class="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-2 bg-stone-100 border border-stone-400 text-[#111111] hover:bg-[#111111] hover:text-white" title="Fijar en Portada">${this.getOrbitaIcon('star')}</button>` : ''}
                                        <button type="button" onclick="ui.modalEditOfficialNews('${this.escapeJsArg(art.id)}')" class="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-2 bg-stone-100 border border-stone-400 text-[#111111] hover:bg-[#111111] hover:text-white" title="Editar">${this.getOrbitaIcon('edit')}</button>
                                    </div>
                                ` : ''}
                            </div>
                        </article>`;
                    }).join('')}
                </div>
            </section>
        `;
    },

    renderHemerotecaCalendarView(allPublished, lang) {
        const selectedEd = this.orbitaArchiveEdition ?? 'ALL';
        const byIso = new Map();
        const monthsSet = new Set();
        const editionsSet = new Set([0]);
        allPublished.forEach(art => {
            const iso = String(art.publishedIsoDate || state._toMadridIsoDate(art.publishedAt, art.publishedDate));
            const artEd = Number(art.editionNumber) || 0;
            editionsSet.add(artEd);
            monthsSet.add(iso.slice(0, 7));
            if (selectedEd === 'ALL' || artEd === Number(selectedEd)) {
                if (!byIso.has(iso)) byIso.set(iso, []);
                byIso.get(iso).push(art);
            }
        });
        const sortedMonths = Array.from(monthsSet).sort();
        const defaultMonth = sortedMonths.length > 0 ? sortedMonths[sortedMonths.length - 1] : '2026-11';
        if (!this.orbitaArchiveMonth || !/^\d{4}-\d{2}$/.test(this.orbitaArchiveMonth)) {
            this.orbitaArchiveMonth = defaultMonth;
        }
        const [yrStr, moStr] = this.orbitaArchiveMonth.split('-');
        const yr = parseInt(yrStr, 10);
        const mo = parseInt(moStr, 10);
        const firstDayJs = new Date(Date.UTC(yr, mo - 1, 1));
        const startOffset = (firstDayJs.getUTCDay() + 6) % 7; // Lunes = 0
        const daysInMonth = new Date(Date.UTC(yr, mo, 0)).getUTCDate();
        const monthLabel = firstDayJs.toLocaleDateString(lang === 'EN' ? 'en-GB' : 'es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' });

        const selectedDay = this.orbitaArchiveDay || '';
        const filteredList = allPublished.filter(art => {
            const iso = String(art.publishedIsoDate || state._toMadridIsoDate(art.publishedAt, art.publishedDate));
            if (selectedDay && iso !== selectedDay) return false;
            if (!selectedDay && !iso.startsWith(this.orbitaArchiveMonth)) return false;
            if (selectedEd !== 'ALL' && Number(art.editionNumber || 0) !== Number(selectedEd)) return false;
            return true;
        });

        const dayHeaders = lang === 'EN' ? ['M', 'T', 'W', 'T', 'F', 'S', 'S'] : ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
        const cells = [];
        for (let i = 0; i < startOffset; i++) cells.push(`<div></div>`);
        for (let d = 1; d <= daysInMonth; d++) {
            const iso = `${yrStr}-${moStr}-${String(d).padStart(2, '0')}`;
            const count = (byIso.get(iso) || []).length;
            const isSelected = selectedDay === iso;
            if (count === 0) {
                cells.push(`<button type="button" disabled class="orbita-cal-day min-h-[44px] w-full flex flex-col items-center justify-center text-xs font-mono text-stone-400 bg-stone-50 border border-stone-200 cursor-default">${d}</button>`);
            } else {
                cells.push(`
                    <button type="button" onclick="ui.setOrbitaArchiveDay('${iso}')" class="orbita-cal-day min-h-[44px] w-full flex flex-col items-center justify-center text-xs font-mono font-bold border transition-colors ${isSelected ? 'bg-[#8B0000] text-white border-[#8B0000]' : 'bg-white text-[#111111] border-[#111111] hover:bg-[#111111] hover:text-white'}">
                        <span>${d}</span>
                        <span class="w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-[#8B0000]'} mt-0.5"></span>
                    </button>
                `);
            }
        }

        const editionsSorted = Array.from(editionsSet).sort((a, b) => b - a);
        const meta = this.getOrbitaSectionMeta('hemeroteca');

        return `
            <section class="space-y-6" aria-label="Hemeroteca">
                <div class="border-b-2 border-[#111111] pb-3 flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <span class="text-[11px] font-mono font-bold uppercase tracking-widest text-[#8B0000]">${lang === 'EN' ? 'SECTION // ARCHIVE' : 'SECCIÓN // HEMEROTECA'}</span>
                        <h3 class="text-2xl sm:text-3xl font-orbita-serif font-black text-[#111111] mt-0.5">${this.escapeHTML(lang === 'EN' ? meta.titleEn : meta.titleEs)}</h3>
                        <p class="text-xs sm:text-sm font-orbita-serif text-stone-700 mt-1">${this.escapeHTML(lang === 'EN' ? meta.subtitleEn : meta.subtitleEs)}</p>
                    </div>
                    <div class="flex items-center gap-2 flex-wrap">
                        <select onchange="ui.setOrbitaArchiveEdition(this.value)" aria-label="Filtrar por edición" class="min-h-[44px] bg-white border border-stone-400 px-3 py-1.5 text-base sm:text-xs font-mono font-bold text-[#111111]">
                            <option value="ALL" ${selectedEd === 'ALL' ? 'selected' : ''}>${lang === 'EN' ? 'All Editions' : 'Todas las ediciones'}</option>
                            ${editionsSorted.map(edNum => `<option value="${edNum}" ${String(selectedEd) === String(edNum) ? 'selected' : ''}>${edNum === 0 ? (lang === 'EN' ? 'Initial Edition' : 'Edición Inicial') : (lang === 'EN' ? `Edition #${edNum}` : `Edición N.º ${edNum}`)}</option>`).join('')}
                        </select>
                    </div>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div class="lg:col-span-5 bg-white border border-stone-300 p-4 space-y-3">
                        <div class="flex items-center justify-between gap-2">
                            <button type="button" onclick="ui.shiftOrbitaArchiveMonth(-1)" class="min-h-[44px] min-w-[44px] px-3 border border-stone-400 text-xs font-mono font-bold text-[#111111] hover:bg-[#111111] hover:text-white">&larr;</button>
                            <span class="font-orbita-serif font-black text-base uppercase text-[#111111]">${this.escapeHTML(monthLabel)}</span>
                            <button type="button" onclick="ui.shiftOrbitaArchiveMonth(1)" class="min-h-[44px] min-w-[44px] px-3 border border-stone-400 text-xs font-mono font-bold text-[#111111] hover:bg-[#111111] hover:text-white">&rarr;</button>
                        </div>
                        <div class="grid grid-cols-7 gap-1 text-center text-[10px] font-mono font-bold text-stone-500">
                            ${dayHeaders.map(d => `<div class="py-1">${d}</div>`).join('')}
                        </div>
                        <div class="grid grid-cols-7 gap-1">
                            ${cells.join('')}
                        </div>
                        <div class="flex items-center justify-between gap-2 pt-2 border-t border-stone-200 text-[11px] font-mono">
                            <button type="button" onclick="ui.setOrbitaArchiveDay('')" class="min-h-[44px] px-2.5 border border-stone-400 text-[#111111] hover:bg-[#111111] hover:text-white uppercase font-bold">
                                ${lang === 'EN' ? 'Whole month' : 'Todo el mes'}
                            </button>
                            <button type="button" onclick="ui.jumpOrbitaArchiveMonth('${defaultMonth}')" class="min-h-[44px] px-2.5 border border-[#8B0000] text-[#8B0000] hover:bg-[#8B0000] hover:text-white uppercase font-bold">
                                ${lang === 'EN' ? 'Latest active' : 'Último activo'}
                            </button>
                        </div>
                    </div>

                    <div class="lg:col-span-7 space-y-3">
                        <div class="flex items-center justify-between border-b border-stone-300 pb-2 text-xs font-mono text-stone-600">
                            <span>${selectedDay ? `${lang === 'EN' ? 'Published on' : 'Publicadas el'} <strong>${this.escapeHTML(selectedDay)}</strong>` : `${lang === 'EN' ? 'Month' : 'Mes'} <strong>${this.escapeHTML(monthLabel)}</strong>`}</span>
                            <span>${filteredList.length} ${lang === 'EN' ? 'articles' : 'artículos'}</span>
                        </div>
                        ${filteredList.length === 0 ? `
                            <div class="bg-white border border-stone-300 p-6 text-center text-sm font-orbita-serif text-stone-600">
                                ${lang === 'EN' ? 'No published articles match this date.' : 'No hay artículos publicados en la fecha seleccionada.'}
                            </div>
                        ` : filteredList.map(art => {
                            const title = this.getLocalizedNewsField(art, 'title');
                            const secMeta = this.getOrbitaSectionMeta(art.section);
                            return `
                            <article class="bg-white border border-stone-300 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                                <div class="min-w-0 flex-1">
                                    <div class="text-[10px] font-mono text-[#8B0000] font-bold uppercase mb-1">
                                        ${this.escapeHTML(lang === 'EN' ? secMeta.shortLabelEn : secMeta.shortLabelEs)} &bull; ${art.origin === 'SIMULATION' ? (lang === 'EN' ? 'MARS-KET' : 'SIMULACIÓN') : (lang === 'EN' ? 'REAL' : 'ACTUALIDAD')} &bull; ${this.escapeHTML(art.publishedDate || '')}
                                    </div>
                                    <button type="button" onclick="ui.openSavedArticleFullReader('${this.escapeJsArg(art.id)}')" class="min-h-[44px] justify-start text-left text-base font-orbita-serif font-bold text-[#111111] hover:text-[#8B0000] leading-snug break-words">
                                        ${this.escapeHTML(title)}
                                    </button>
                                </div>
                                <div class="flex items-center justify-end gap-1.5 shrink-0">
                                    ${this.isNewsCoordinator() ? `<button type="button" onclick="ui.modalEditOfficialNews('${this.escapeJsArg(art.id)}')" class="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-2.5 bg-stone-100 border border-stone-400 text-[#111111] hover:bg-[#111111] hover:text-white" title="Editar artículo">${this.getOrbitaIcon('edit')}</button>` : ''}
                                    <button type="button" onclick="ui.openSavedArticleFullReader('${this.escapeJsArg(art.id)}')" class="min-h-[44px] px-3 py-1.5 bg-[#111111] text-white hover:bg-[#8B0000] text-xs font-mono font-bold uppercase shrink-0">
                                        ${lang === 'EN' ? 'Read' : 'Leer'}
                                    </button>
                                </div>
                            </article>`;
                        }).join('')}
                    </div>
                </div>
            </section>
        `;
    },

    setOrbitaArchiveDay(iso) {
        this.orbitaArchiveDay = (this.orbitaArchiveDay === iso) ? '' : iso;
        this.viewNewsBoard();
    },

    setOrbitaArchiveEdition(val) {
        this.orbitaArchiveEdition = val === 'ALL' ? 'ALL' : parseInt(val, 10);
        this.orbitaArchiveDay = '';
        if (this.orbitaArchiveEdition !== 'ALL' && Array.isArray(state.data?.news)) {
            const matchingMonths = state.data.news
                .filter(art => art && String(art.status || 'PUBLISHED').toUpperCase() === 'PUBLISHED' && Number(art.editionNumber || 0) === Number(this.orbitaArchiveEdition))
                .map(art => String(art.publishedIsoDate || (state._toMadridIsoDate ? state._toMadridIsoDate(art.publishedAt, art.publishedDate) : '')).slice(0, 7))
                .filter(ym => /^\d{4}-\d{2}$/.test(ym))
                .sort();
            if (matchingMonths.length > 0 && (!this.orbitaArchiveMonth || !matchingMonths.includes(this.orbitaArchiveMonth))) {
                this.orbitaArchiveMonth = matchingMonths[matchingMonths.length - 1];
            }
        }
        this.viewNewsBoard();
    },

    jumpOrbitaArchiveMonth(ym) {
        this.orbitaArchiveMonth = ym;
        this.orbitaArchiveDay = '';
        this.viewNewsBoard();
    },

    shiftOrbitaArchiveMonth(delta) {
        const cur = this.orbitaArchiveMonth || '2026-11';
        const [y, m] = cur.split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
        this.orbitaArchiveMonth = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
        this.orbitaArchiveDay = '';
        this.viewNewsBoard();
    },

    viewNewsBoard(targetEl = null) {
        const el = targetEl || (state.user?.admin && this.current === 'admin' && this.adminTab === 'orbita' && document.getElementById('admin-subtab-container')) || document.getElementById('viewport');
        if (!el) return;
        el.innerHTML = '';

        const isCoord = this.isNewsCoordinator();
        const canModPr = this.canModeratePressReleases();
        if (this.printStudioActive && isCoord && typeof this.renderPrintEditionStudio === 'function') {
            return this.renderPrintEditionStudio(el);
        }
        const lang = this.getNewsLang();
        const curEdition = this.getOrbitaEditionNumber();

        const rawAll = Array.isArray(state.data.news) ? state.data.news : [];
        const visibleNews = rawAll
            .filter(n => n && (isCoord || n.status !== 'DRAFT' || this.canEditOrbitaDraft(n)))
            .sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0));
        const publishedOnly = visibleNews.filter(n => n.status !== 'DRAFT');
        const draftsList = canModPr ? visibleNews.filter(n => n.status === 'DRAFT' && this.canEditOrbitaDraft(n)) : [];

        const validTabs = this.getOrbitaSections().map(s => s.id);
        if (!this.newsSectionTab) {
            try {
                const savedOrbitaTab = sessionStorage.getItem('marsket_orbita_tab');
                if (savedOrbitaTab && validTabs.includes(savedOrbitaTab)) {
                    this.newsSectionTab = savedOrbitaTab;
                }
            } catch (e) {}
        }
        const activeTab = validTabs.includes(this.newsSectionTab) ? this.newsSectionTab : 'portada';
        this.newsSectionTab = activeTab;

        if (this.activeFullArticleReader) {
            const readerHtml = this.renderFullArticleReaderHtml(lang);
            if (readerHtml) {
                const wrap = document.createElement('div');
                wrap.setAttribute('data-preserve-theme', 'true');
                wrap.className = 'fade-in w-full min-w-0 bg-[#FAF8F5] text-[#111111] border border-stone-300 shadow-xl p-3 sm:p-8 max-w-6xl mx-auto my-0 sm:my-2 space-y-5 sm:space-y-6 overflow-x-clip';
                wrap.innerHTML = readerHtml;
                el.appendChild(wrap);
                return;
            }
        }

        const todayLabel = new Date().toLocaleDateString(lang === 'EN' ? 'en-GB' : 'es-ES', {
            weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
        });

        const frontPool = publishedOnly;
        const coverArticle = frontPool.find(n => n.placement === 'front' || n.featured) || frontPool[0] || null;
        const subCovers = frontPool.filter(n => n !== coverArticle && n.placement === 'sub').slice(0, 3);
        const usedFrontIds = new Set([coverArticle?.id, ...subCovers.map(s => s.id)].filter(Boolean).map(String));

        const articlesBySec = {};
        ['nasa', 'lanzamientos', 'tecnologia', 'industria', 'marsket', 'inventos', 'historia', 'juguetes', 'entrevistas'].forEach(sec => {
            articlesBySec[sec] = visibleNews.filter(n => n.section === sec);
        });

        const contestShowcaseHtml = typeof ui.renderContestNewsShowcase === 'function'
            ? ui.renderContestNewsShowcase({ noEmoji: true })
            : '';

        const sections = this.getOrbitaSections();
        const activeMeta = this.getOrbitaSectionMeta(activeTab);

        const wrapper = document.createElement('div');
        wrapper.setAttribute('data-preserve-theme', 'true');
        wrapper.className = 'fade-in w-full min-w-0 bg-[#FAF8F5] text-[#111111] border border-stone-300 shadow-2xl p-3 sm:p-8 max-w-6xl mx-auto my-0 sm:my-2 space-y-5 sm:space-y-6 overflow-x-clip';
        wrapper.innerHTML = `
            ${canModPr && draftsList.length > 0 ? `
                <div class="bg-amber-100 border-2 border-amber-700 px-3 sm:px-4 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                    <div class="text-xs font-mono text-amber-950">
                        <strong>BORRADOR EN PREPARACIÓN (Edición Digital):</strong> ${draftsList.length} artículo(s) ocultos para alumnado y VIP-0000.
                    </div>
                    <div class="flex flex-wrap gap-2 w-full sm:w-auto">
                        <button type="button" onclick="ui.modalOrbitaDraftsList()" class="min-h-[44px] flex-1 sm:flex-initial px-3.5 py-2 bg-white border border-[#111111] text-[#111111] hover:bg-stone-200 text-xs font-mono font-bold uppercase transition-colors">
                            📋 Ver Borradores (${draftsList.length})
                        </button>
                        ${isCoord ? `<button type="button" onclick="ui.publishOrbitaDraftEdition()" class="min-h-[44px] flex-1 sm:flex-initial px-4 py-2 bg-[#111111] text-white hover:bg-[#8B0000] text-xs font-mono font-bold uppercase transition-colors">
                            Publicar Todos
                        </button>` : ''}
                    </div>
                </div>
            ` : ''}

            <header class="border-b-4 border-double border-[#111111] pb-3 sm:pb-4 space-y-3">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px] sm:text-[11px] font-mono text-stone-700 border-b border-stone-300 pb-2">
                    <span class="uppercase tracking-wider font-bold leading-snug">
                        ${lang === 'EN' ? 'Digital Edition' : 'Edición Digital'}
                        &bull; MIRAVALLES-EL REDÍN &bull; ${this.escapeHTML(todayLabel)}
                    </span>
                    <div class="flex items-center justify-between sm:justify-end gap-3">
                        <button type="button" onclick="ui.scrollToOrbitaColophon()" class="min-h-[44px] px-1 sm:px-2 text-xs font-mono font-bold underline text-[#111111] hover:text-[#8B0000]">
                            ${lang === 'EN' ? 'About this edition' : 'Sobre esta edición'}
                        </button>
                        <div class="inline-flex border border-[#111111]" role="group" aria-label="Idioma">
                            <button type="button" onclick="ui.setNewsLang('ES')" class="min-h-[44px] px-3 text-xs font-mono font-bold ${lang === 'ES' ? 'bg-[#111111] text-white' : 'bg-white text-[#111111]'}">ES</button>
                            <button type="button" onclick="ui.setNewsLang('EN')" class="min-h-[44px] px-3 text-xs font-mono font-bold border-l border-[#111111] ${lang === 'EN' ? 'bg-[#111111] text-white' : 'bg-white text-[#111111]'}">EN</button>
                        </div>
                    </div>
                </div>

                <div class="flex flex-col md:flex-row md:items-end justify-between gap-3">
                    <div>
                        <h1 class="text-4xl sm:text-6xl font-orbita-serif font-black tracking-tight text-[#111111] leading-none">Órbita<span class="text-[#8B0000]">.</span></h1>
                        <p class="text-[10px] sm:text-xs font-mono uppercase tracking-[0.12em] sm:tracking-[0.2em] text-stone-600 mt-1.5">
                            ${lang === 'EN' ? 'THE AEROSPACE DAILY · Launches, science & industry' : 'EL DIARIO AEROESPACIAL · Lanzamientos, ciencia e industria'}
                        </p>
                    </div>
                    ${isCoord ? `
                        <div class="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2">
                            <button type="button" onclick="ui.modalPublishOfficialNews()" class="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 bg-[#111111] text-white hover:bg-[#8B0000] text-xs font-mono font-bold uppercase transition-colors">
                                ${this.getOrbitaIcon('edit')}
                                <span>Nuevo Artículo</span>
                            </button>
                            <button type="button" onclick="ui.generateWeeklyOrbitaDraft()" class="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 bg-amber-100 border border-[#111111] text-[#111111] hover:bg-[#111111] hover:text-white text-xs font-mono font-bold uppercase transition-colors">
                                <span>📰 Borrador Semanal</span>
                            </button>
                            ${(() => {
                                const hasStockPulseBtn = String(state.data?.config?.featureFlags?.stockMarket || 'off').toLowerCase() !== 'off';
                                return `
                            ${hasStockPulseBtn ? `
                            <button type="button" onclick="ui.generateStockPulseOrbitaDraft()" class="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 bg-emerald-100 border border-[#111111] text-[#111111] hover:bg-[#111111] hover:text-white text-xs font-mono font-bold uppercase transition-colors">
                                <span>📈 Pulso Wall Street</span>
                            </button>` : ''}
                            <button type="button" onclick="ui.openPrintEditionStudio()" class="${hasStockPulseBtn ? '' : 'col-span-2 sm:col-span-1 '}min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 bg-white border border-[#111111] text-[#111111] hover:bg-[#111111] hover:text-white text-xs font-mono font-bold uppercase transition-colors">`;
                            })()}
                                ${this.getOrbitaIcon('portada')}
                                <span>Estudio A3</span>
                            </button>
                        </div>
                    ` : ''}
                </div>
            </header>

            <div id="orbita-sections-anchor" aria-hidden="true"></div>
            <div id="orbita-sections-bar" class="sticky sticky-below-hud z-20 bg-[#FAF8F5] border-b border-stone-300 -mx-3 px-3 sm:-mx-8 sm:px-8 pt-2 pb-1">
                <div class="relative">
                    <nav class="relative pr-10 sm:pr-0 overflow-x-auto sm:overflow-visible scrollbar-hide snap-x snap-mandatory" aria-label="Secciones de Órbita">
                        <div class="flex items-center gap-1.5 min-w-max sm:min-w-0 sm:flex-wrap pb-1">
                            ${sections.map(sec => {
                                const isActive = activeTab === sec.id;
                                const label = lang === 'EN' ? sec.shortLabelEn : sec.shortLabelEs;
                                return `
                                <button type="button" data-orbita-tab="${this.escapeAttr(sec.id)}" onclick="ui.setNewsSectionTab('${this.escapeJsArg(sec.id)}')" class="snap-start min-h-[44px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-mono font-bold uppercase whitespace-nowrap border transition-colors ${isActive ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#111111] border-stone-300 hover:border-[#111111]'}">
                                    ${this.getOrbitaIcon(sec.iconKey)}
                                    <span>${this.escapeHTML(label)}</span>
                                </button>`;
                            }).join('')}
                        </div>
                    </nav>
                    <span aria-hidden="true" class="sm:hidden pointer-events-none absolute right-0 top-0 bottom-1 w-7 bg-gradient-to-l from-[#FAF8F5] via-[#FAF8F5]/90 to-transparent flex items-center justify-end pr-0.5 text-stone-500 font-mono font-black text-sm">›</span>
                </div>
            </div>

            ${contestShowcaseHtml ? `<div class="bg-[#0b1120] text-white p-4 border border-stone-400">${contestShowcaseHtml}</div>` : ''}

            ${(() => {
                const isStudentOrbita = Boolean(state.user && !state.user.admin && !state.user.isVip && !state.user.isStockGuest && String(state.user.coId || '').toUpperCase() !== 'VIP-0000');
                if (!isStudentOrbita || activeTab !== 'portada') return '';
                const coOrb = state.data?.companies?.[state.user.coId];
                const effOrbRole = coOrb && this.getEffectiveRole ? this.getEffectiveRole(coOrb) : state.user.role;
                const leagueOn = this.isOrbitaLeagueVisible && this.isOrbitaLeagueVisible();
                return `
                <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible gap-2 pb-1 sm:pb-0">
                    <button type="button" onclick="ui.setNewsSectionTab('marsket')" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1.5 bg-white border border-[#111111] text-[#111111] hover:bg-[#111111] hover:text-white text-xs font-mono font-bold uppercase transition-colors">🏫 MARS-KET 2.0</button>
                    ${leagueOn ? `<button type="button" onclick="ui.scrollToAnchor('orbita-portada-league-slot')" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1.5 bg-white border border-[#8B0000] text-[#8B0000] hover:bg-[#8B0000] hover:text-white text-xs font-mono font-bold uppercase transition-colors">🏆 ${lang === 'EN' ? 'View League' : 'Ver Liga'}</button>` : ''}
                    ${effOrbRole === 'CEO' ? `<button type="button" onclick="ui.navigate('dashboard')" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1.5 bg-[#FAF8F5] border border-stone-400 text-[#111111] hover:bg-[#111111] hover:text-white text-xs font-mono font-bold uppercase transition-colors">✍️ ${lang === 'EN' ? 'My Publications' : 'Mis Publicaciones'}</button>` : ''}
                    ${effOrbRole === 'MARKETING' ? `<button type="button" onclick="ui.navigate('campaigns')" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1.5 bg-[#FAF8F5] border border-stone-400 text-[#111111] hover:bg-[#111111] hover:text-white text-xs font-mono font-bold uppercase transition-colors">📢 ${lang === 'EN' ? 'My Campaigns' : 'Mis Campañas'}</button>` : ''}
                </div>`;
            })()}

            ${activeTab === 'portada' ? `
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
                    <div class="lg:col-span-8 space-y-6">
                        ${coverArticle ? (() => {
                            const cTitle = this.getLocalizedNewsField(coverArticle, 'title');
                            const cSub = this.getLocalizedNewsField(coverArticle, 'subtitle');
                            const cCat = this.getLocalizedNewsField(coverArticle, 'category') || 'PORTADA';
                            const cImg = coverArticle.imageUrl ? this.getNewsImageSrc(coverArticle.imageUrl) : '';
                            const originBadge = coverArticle.origin === 'SIMULATION'
                                ? `<span class="px-1.5 py-0.5 border border-[#8B0000] text-[#8B0000] text-[10px] font-mono font-bold uppercase">${lang === 'EN' ? 'SIMULATION' : 'SIMULACIÓN MARS-KET'}</span>`
                                : `<span class="px-1.5 py-0.5 border border-[#111111] text-[#111111] text-[10px] font-mono font-bold uppercase">${lang === 'EN' ? 'REAL JOURNALISM' : 'ACTUALIDAD REAL'}</span>`;
                            return `
                            <article class="bg-white border border-stone-300 p-5 sm:p-7 space-y-4">
                                <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase">
                                    <span class="text-[#8B0000] font-bold tracking-wider">${this.escapeHTML(cCat)}</span>
                                    ${originBadge}
                                </div>
                                <button type="button" onclick="ui.openSavedArticleFullReader('${this.escapeJsArg(coverArticle.id)}')" class="justify-start text-left block w-full text-2xl sm:text-4xl font-orbita-serif font-black text-[#111111] hover:text-[#8B0000] leading-[1.08] tracking-tight">
                                    ${this.escapeHTML(cTitle)}
                                </button>
                                ${cSub ? `<p class="text-base font-orbita-serif text-stone-700 leading-relaxed">${this.escapeHTML(cSub)}</p>` : ''}
                                ${cImg ? `<img src="${this.escapeAttr(cImg)}" alt="${this.escapeAttr(cTitle)}" loading="lazy" decoding="async" onerror="this.style.display='none';" role="button" tabindex="0" onclick="ui.openSavedArticleFullReader('${this.escapeJsArg(coverArticle.id)}')" class="w-full aspect-video max-h-80 ${coverArticle.imageFit === 'contain' ? 'object-contain bg-stone-100' : 'object-cover'} border border-stone-300 cursor-pointer">` : ''}
                                <div class="flex items-center justify-between gap-2 pt-2 border-t border-stone-200 flex-wrap">
                                    <span class="text-[11px] font-mono text-stone-500">${this.escapeHTML(coverArticle.sourceName || 'Órbita.')} &bull; ${this.escapeHTML(coverArticle.publishedDate || '')}</span>
                                    <div class="flex items-center gap-1.5">
                                        ${isCoord ? `<button type="button" aria-label="Editar artículo" onclick="ui.modalEditOfficialNews('${this.escapeJsArg(coverArticle.id)}')" class="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-3 py-2 bg-stone-100 border border-stone-400 text-[#111111] hover:bg-[#111111] hover:text-white" title="Editar">${this.getOrbitaIcon('edit')}</button>` : ''}
                                        <button type="button" onclick="ui.openSavedArticleFullReader('${this.escapeJsArg(coverArticle.id)}')" class="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 bg-[#111111] text-white hover:bg-[#8B0000] text-xs font-mono font-bold uppercase">
                                            ${this.getOrbitaIcon('book')}
                                            <span>${lang === 'EN' ? 'Read Lead Story' : 'Leer Portada'}</span>
                                        </button>
                                    </div>
                                </div>
                            </article>`;
                        })() : `
                            <div class="bg-white border border-stone-300 p-6 text-center space-y-2">
                                <p class="font-orbita-serif font-bold text-base text-[#111111]">${lang === 'EN' ? 'No published stories in this edition yet.' : 'No hay artículos publicados todavía en esta edición.'}</p>
                                <p class="text-xs font-mono text-stone-600">${lang === 'EN' ? 'Explore the sections above or check back soon.' : 'Explora las secciones superiores o vuelve a consultar pronto.'}</p>
                            </div>
                        `}

                        ${subCovers.length > 0 ? `
                            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                                ${subCovers.map(sc => {
                                    const sTitle = this.getLocalizedNewsField(sc, 'title');
                                    const sSec = this.getOrbitaSectionMeta(sc.section);
                                    const scImg = sc.imageUrl ? this.getNewsImageSrc(sc.imageUrl) : '';
                                    return `
                                    <article class="bg-white border border-stone-300 p-4 flex flex-col justify-between gap-2">
                                        <div class="space-y-2">
                                            ${scImg ? `<img src="${this.escapeAttr(scImg)}" alt="${this.escapeAttr(sTitle)}" loading="lazy" decoding="async" onerror="this.style.display='none';" role="button" tabindex="0" onclick="ui.openSavedArticleFullReader('${this.escapeJsArg(sc.id)}')" class="w-full h-28 ${sc.imageFit === 'contain' ? 'object-contain bg-stone-100' : 'object-cover'} border border-stone-200 cursor-pointer">` : ''}
                                            <span class="block text-[10px] font-mono font-bold uppercase text-[#8B0000]">${this.escapeHTML(lang === 'EN' ? sSec.shortLabelEn : sSec.shortLabelEs)}</span>
                                            <button type="button" onclick="ui.openSavedArticleFullReader('${this.escapeJsArg(sc.id)}')" class="min-h-[44px] justify-start text-left block w-full text-base font-orbita-serif font-bold text-[#111111] hover:text-[#8B0000] leading-snug">
                                                ${this.escapeHTML(sTitle)}
                                            </button>
                                        </div>
                                        <div class="flex items-center justify-between gap-2 pt-1">
                                            <span class="text-[10px] font-mono text-stone-500">${this.escapeHTML(sc.publishedDate || '')}</span>
                                            ${isCoord ? `<button type="button" aria-label="Editar artículo" onclick="ui.modalEditOfficialNews('${this.escapeJsArg(sc.id)}')" class="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-2 bg-stone-100 border border-stone-400 text-[#111111] hover:bg-[#111111] hover:text-white" title="Editar">${this.getOrbitaIcon('edit')}</button>` : ''}
                                        </div>
                                    </article>`;
                                }).join('')}
                            </div>
                        ` : ''}

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            ${['marsket', 'lanzamientos', 'nasa', 'juguetes'].map(secKey => {
                                const pool = (articlesBySec[secKey] || []).filter(a => !usedFrontIds.has(String(a.id)) && a.status !== 'DRAFT');
                                if (pool.length === 0) return '';
                                const pick = pool[0];
                                const sm = this.getOrbitaSectionMeta(secKey);
                                const pickTitle = this.getLocalizedNewsField(pick, 'title');
                                const pickImg = pick.imageUrl ? this.getNewsImageSrc(pick.imageUrl) : '';
                                return `
                                <div class="bg-white border border-stone-300 p-4 space-y-2">
                                    <div class="flex items-center justify-between border-b border-stone-200 pb-1.5">
                                        <span class="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase text-[#8B0000]">
                                            ${this.getOrbitaIcon(sm.iconKey)}
                                            <span>${this.escapeHTML(lang === 'EN' ? sm.shortLabelEn : sm.shortLabelEs)}</span>
                                        </span>
                                        <div class="flex items-center gap-1">
                                            ${isCoord ? `<button type="button" aria-label="Editar artículo" onclick="ui.modalEditOfficialNews('${this.escapeJsArg(pick.id)}')" class="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-2 bg-stone-100 border border-stone-400 text-[#111111] hover:bg-[#111111] hover:text-white" title="Editar">${this.getOrbitaIcon('edit')}</button>` : ''}
                                            <button type="button" onclick="ui.setNewsSectionTab('${secKey}')" class="min-h-[44px] px-2 text-[11px] font-mono underline text-stone-600 hover:text-[#111111]">
                                                ${lang === 'EN' ? 'See all' : 'Ver sección'}
                                            </button>
                                        </div>
                                    </div>
                                    <div class="flex items-start gap-3">
                                        ${pickImg ? `<img src="${this.escapeAttr(pickImg)}" alt="${this.escapeAttr(pickTitle)}" loading="lazy" decoding="async" onerror="this.style.display='none';" role="button" tabindex="0" onclick="ui.openSavedArticleFullReader('${this.escapeJsArg(pick.id)}')" class="w-20 h-20 ${pick.imageFit === 'contain' ? 'object-contain bg-stone-100' : 'object-cover'} border border-stone-200 shrink-0 cursor-pointer">` : ''}
                                        <div class="min-w-0 flex-1 space-y-1">
                                            <button type="button" onclick="ui.openSavedArticleFullReader('${this.escapeJsArg(pick.id)}')" class="min-h-[44px] justify-start text-left block w-full text-base font-orbita-serif font-bold text-[#111111] hover:text-[#8B0000] leading-snug">
                                                ${this.escapeHTML(pickTitle)}
                                            </button>
                                            <p class="text-xs font-orbita-serif text-stone-600 line-clamp-2">${this.escapeHTML(this.getLocalizedNewsField(pick, 'subtitle'))}</p>
                                        </div>
                                    </div>
                                </div>`;
                            }).join('')}
                        </div>
                    </div>

                    <aside class="lg:col-span-4 space-y-6" aria-label="Las 10 más leídas">
                        <div class="bg-white border-2 border-[#111111] p-4 space-y-2">
                            <div class="border-b-2 border-[#111111] pb-2">
                                <h2 class="font-orbita-serif font-black text-lg text-[#111111] uppercase tracking-tight">
                                    ${lang === 'EN' ? 'Top 10 Most Read' : 'Las 10 más leídas'}
                                </h2>
                                <span id="orbita-top-reads-note" class="text-[10px] font-mono uppercase text-stone-500">
                                    ${lang === 'EN' ? 'Órbita editorial ranking' : 'Lecturas destacadas · Esta edición'}
                                </span>
                            </div>
                            <div id="orbita-top-reads-list" class="divide-y divide-stone-200 min-h-[300px]">
                                <p class="text-xs font-mono text-stone-500 py-2">${lang === 'EN' ? 'Loading ranking...' : 'Cargando ranking...'}</p>
                            </div>
                        </div>
                        <div id="orbita-portada-league-slot">${this.renderOrbitaPortadaLeagueBlock(lang)}</div>
                        ${this.renderOrbitaDuelsBlock(lang)}
                    </aside>
                </div>
            ` : activeTab === 'quien' ? `
                ${this.renderWhoIsWhoDirectoryView(lang)}
            ` : activeTab === 'hemeroteca' ? `
                ${this.renderHemerotecaCalendarView(publishedOnly, lang)}
            ` : (() => {
                const studentPressStatusHtml = (() => {
                    if (activeTab !== 'marsket') return '';
                    const isSt = Boolean(state.user && !state.user.admin && !state.user.isVip && !state.user.isStockGuest && String(state.user.coId || '').toUpperCase() !== 'VIP-0000');
                    if (!isSt) return '';
                    const coPr = state.data?.companies?.[state.user.coId];
                    if (!coPr) return '';
                    const curPh = this.getCurrentPhaseKey ? this.getCurrentPhaseKey() : 'I';
                    if (curPh === 'V' || !['I', 'II', 'III', 'IV'].includes(curPh)) return '';
                    const prObj = coPr.pressReleases?.[curPh] || null;
                    const effR = this.getEffectiveRole ? this.getEffectiveRole(coPr) : state.user.role;
                    const prMeta = this.getLenPublicationMeta ? this.getLenPublicationMeta(curPh) : { shortName: 'Nota de prensa', pieceEn: 'Press Release', role: curPh === 'II' ? 'MARKETING' : 'CEO' };
                    const isPhase2Ad = curPh === 'II';
                    const ownerRolePr = prMeta.role || (isPhase2Ad ? 'MARKETING' : 'CEO');
                    const ownerLabelEs = isPhase2Ad ? 'Marketing' : 'el CEO';
                    const ownerLabelEn = isPhase2Ad ? 'Marketing' : 'CEO';
                    const pieceTitleEs = `Tu ${prMeta.shortName} (Fase ${curPh})`;
                    const pieceTitleEn = `Your ${prMeta.pieceEn} (Phase ${curPh})`;
                    const isPrRet = prObj?.status === 'RETURNED' || prObj?.status === 'RETURNED_BY_TEACHER';
                    const stLbl = prObj?.status === 'PUBLISHED'
                        ? (lang === 'EN' ? '✅ Published in Órbita.' : '✅ Publicada en Órbita.')
                        : (prObj?.status === 'PENDING_REVIEW'
                            ? (lang === 'EN' ? '⏳ In editorial review' : '⏳ En redacción')
                            : (isPrRet
                                ? (lang === 'EN' ? '⚠️ Teacher revision required' : '⚠️ Subsanación docente requerida')
                                : (lang === 'EN' ? `⏳ Pending submission by ${ownerLabelEn}` : `⏳ Pendiente de enviar por ${ownerLabelEs}`)));
                    const isPend = !prObj || !['PUBLISHED', 'PENDING_REVIEW'].includes(prObj.status);
                    const sendNavJs = isPhase2Ad
                        ? "ui.navigate('role_deliverables', { section: 'deliverables', phase: 'II', docKey: 'lenAd' })"
                        : "ui.navigate('dashboard')";
                    return `
                    <div class="bg-white border border-stone-300 p-3.5 text-xs space-y-2">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <span class="font-mono font-bold text-[#111111]">📰 ${lang === 'EN' ? pieceTitleEn : pieceTitleEs}: <span class="text-[#8B0000]">${stLbl}</span></span>
                            ${(effR === ownerRolePr && isPend) ? `<button type="button" onclick="${sendNavJs}" class="min-h-[44px] px-3 py-1 bg-[#111111] text-white hover:bg-[#8B0000] text-xs font-mono font-bold uppercase">${isPrRet ? (lang === 'EN' ? 'Fix & resend' : 'Corregir y reenviar') : (lang === 'EN' ? 'Go to send' : 'Ir a enviar')}</button>` : ''}
                        </div>
                        ${(effR !== ownerRolePr && isPend) ? `
                        <details class="bg-[#FAF8F5] border border-stone-300 p-2 rounded">
                            <summary class="min-h-[44px] flex items-center cursor-pointer text-[#8B0000] font-mono font-bold select-none">🤝 ${lang === 'EN' ? `${ownerLabelEn} absent or delayed?` : `¿${isPhase2Ad ? 'Marketing' : 'El CEO'} aún no lo ha enviado?`}</summary>
                            <div class="mt-2 pt-2 border-t border-stone-200 text-stone-700 font-sans space-y-2">
                                <p>${lang === 'EN' ? 'You can notify the teacher confidentially if needed.' : `Si falta ${ownerLabelEs} y bloquea el envío, puedes avisar confidencialmente al profesorado.`}</p>
                                <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] px-3 py-1.5 bg-[#8B0000] text-white hover:bg-[#111111] text-xs font-bold uppercase">🚨 ${lang === 'EN' ? 'Notify teacher' : 'Avisar al profesor'}</button>
                            </div>
                        </details>` : ''}
                    </div>`;
                })();
                const sectionMainHtml = `
                    ${studentPressStatusHtml}
                    ${this.renderNewsSectionArticlesGrid(articlesBySec[activeTab] || [], activeTab, isCoord, lang)}
                    ${activeMeta.wireQuery ? `
                        <div class="bg-white border border-stone-300 p-4 space-y-3">
                            <div class="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#111111] pb-2">
                                <div>
                                    <h3 class="font-orbita-serif font-black text-base uppercase text-[#111111]">
                                        ${lang === 'EN' ? `International Wire · ${activeMeta.titleEn}` : `Teletipo Internacional · ${activeMeta.titleEs}`}
                                    </h3>
                                    <span id="orbital-wire-updated-at" class="text-[11px] font-mono text-stone-600 uppercase">${lang === 'EN' ? 'International aerospace press' : 'Prensa aeroespacial internacional'}</span>
                                </div>
                                ${isCoord ? `
                                    <button type="button" onclick="ui.fetchSpaceflightWire('${activeTab}', true)" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#111111] hover:bg-[#111111] hover:text-white text-xs text-[#111111] font-mono font-bold uppercase transition-colors" title="Actualizar cables internacionales">
                                        ${this.getOrbitaIcon('refresh')}
                                        <span>Actualizar Actualidad</span>
                                    </button>
                                ` : `
                                    <button type="button" onclick="ui.fetchSpaceflightWire('${activeTab}', false)" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-stone-400 hover:border-[#111111] text-xs text-[#111111] font-mono font-bold uppercase transition-colors">
                                        ${this.getOrbitaIcon('refresh')}
                                        <span>${lang === 'EN' ? 'Sync Wire' : 'Sincronizar'}</span>
                                    </button>
                                `}
                            </div>
                            <div id="orbital-wire-list" class="grid grid-cols-1 md:grid-cols-2 gap-4 min-h-[300px]">
                                <p class="text-xs font-mono text-stone-600 p-2 col-span-full">${lang === 'EN' ? 'Loading wire...' : 'Cargando cables internacionales...'}</p>
                            </div>
                        </div>
                    ` : ''}
                `;
                const marsketBrentHtml = (activeTab === 'marsket') ? this.renderOrbitaBrentBlock(lang) : '';
                if (marsketBrentHtml) {
                    return `
                    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <div class="lg:col-span-8 space-y-7">${sectionMainHtml}</div>
                        <aside class="order-first lg:order-none lg:col-span-4 space-y-4" aria-label="Índice Energético Brent">
                            ${marsketBrentHtml}
                        </aside>
                    </div>`;
                }
                return `<div class="space-y-7">${sectionMainHtml}</div>`;
            })()}

            <footer id="orbita-colophon" class="scroll-mt-24 border-t-4 border-double border-[#111111] pt-6 mt-8 bg-white border border-stone-300 p-5 sm:p-7 space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-stone-300 pb-2">
                    <h2 class="font-orbita-serif font-black text-xl text-[#111111]">
                        ${lang === 'EN' ? 'About this edition' : 'Sobre esta edición'}
                    </h2>
                    <span class="text-xs font-mono font-bold uppercase text-[#8B0000]">
                        Órbita. &bull; ${lang === 'EN' ? 'Digital Edition' : 'Edición Digital'}
                    </span>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs sm:text-sm font-orbita-serif text-stone-700 leading-relaxed">
                    <div>
                        <h3 class="font-mono font-bold uppercase text-[11px] text-[#111111] mb-1">
                            ${lang === 'EN' ? 'What you are reading' : 'Qué estás leyendo'}
                        </h3>
                        <p>
                            ${lang === 'EN'
                                ? 'Órbita is the digital and printed A3 newspaper of the 4º ESO MARS-KET aerospace project. It combines verified aerospace reporting with simulated news from student startups.'
                                : 'Órbita es el periódico digital e impreso en A3 del proyecto educativo MARS-KET (4º ESO). Combina divulgación aeroespacial verificada con la cobertura informativa de las empresas simuladas del aula.'}
                        </p>
                    </div>
                    <div>
                        <h3 class="font-mono font-bold uppercase text-[11px] text-[#111111] mb-1">
                            ${lang === 'EN' ? 'Real vs. Simulated' : 'Realidad frente a simulación'}
                        </h3>
                        <p>
                            ${lang === 'EN'
                                ? 'Every article displays its origin tag: REAL JOURNALISM covers NASA, launches, technology, and history; MARS-KET SIMULATION covers classroom startups and virtual-euro (€v) contracts.'
                                : 'Cada noticia indica su procedencia: ACTUALIDAD REAL agrupa noticias reales de ciencia, lanzamientos e historia; SIMULACIÓN MARS-KET cubre crónicas del instituto en euros virtuales (€v).'}
                        </p>
                    </div>
                </div>
            </footer>
        `;

        el.appendChild(wrapper);
        if (activeTab === 'quien' && this.whoIsWhoSearchQuery) {
            this.filterWhoIsWhoDirectory(this.whoIsWhoSearchQuery);
        }
        if (activeTab === 'portada') {
            this.renderOrbitaTopReadsIntoDom();
            this.loadOrbitaTopReads();
        }
        if (activeMeta.wireQuery && document.getElementById('orbital-wire-list')) {
            this.fetchSpaceflightWire(activeTab, false);
        }
    }
});
