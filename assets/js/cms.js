/* EAJ Remodelações — conteúdo editável pelo painel /admin
   Lê /api/content e aplica textos, imagens, contactos, cores e fontes.
   Em pré-visualização (?preview=1 dentro do painel) aplica o rascunho recebido por postMessage. */
(function () {
    'use strict';
    var CACHE = 'eaj-cms-cache';
    var isFile = location.protocol === 'file:';
    var isPreview = /[?&]preview=1/.test(location.search) && window.parent !== window;
    var defaults = new WeakMap();

    var DEFAULT_TONES = { branco: '#ffffff', laranja: '#f5a66a', preto: '#0a0a0a', cinza: '#c5c8cd' };
    var SYSTEM_SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
    var SYSTEM_SERIF = 'ui-serif, Georgia, serif';

    function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
    function textNodes(el) {
        return Array.prototype.filter.call(el.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim(); });
    }
    function getOwnText(el) { return textNodes(el).map(function (n) { return n.nodeValue.trim(); }).join(' '); }
    function remember(el, kind, value) {
        var d = defaults.get(el) || {};
        if (!(kind in d)) { d[kind] = value; defaults.set(el, d); }
        return d[kind];
    }
    function setOwnText(el, val) {
        var nodes = textNodes(el);
        if (!nodes.length) { el.appendChild(document.createTextNode(val)); return; }
        nodes[0].nodeValue = val;
        for (var i = 1; i < nodes.length; i++) nodes[i].nodeValue = '';
        if (el.hasAttribute('data-count')) {
            var n = parseInt(String(val).replace(/\D/g, ''), 10);
            if (!isNaN(n)) el.setAttribute('data-count', String(n));
        }
    }
    function digits(s) { return String(s || '').replace(/[^\d+]/g, ''); }
    function shortPhone(p) { return String(p || '').replace(/^\+351\s*/, ''); }

    /* ── CSS de cores e fontes (também guardado em cache para aplicar antes de desenhar) ── */
    function buildCSS(c) {
        var css = '', links = [];
        var th = (c && c.theme) || {}, tones = th.tones || {};
        Object.keys(tones).forEach(function (k) {
            var t = tones[k] || {};
            if (!t.bg && !t.text && !t.accent) return;
            var sel = k === 'branco' ? 'html:not([data-tone])' : 'html[data-tone="' + k + '"]';
            var v = '';
            if (t.bg) v += '--bg:' + t.bg + ';--surface:color-mix(in srgb,' + t.bg + ' 94%,' + (t.text || '#000') + ');--raised:color-mix(in srgb,' + t.bg + ' 88%,' + (t.text || '#000') + ');';
            if (t.text) v += '--text:' + t.text + ';--text-2:color-mix(in srgb,' + t.text + ' 78%,' + (t.bg || '#fff') + ');--muted:color-mix(in srgb,' + t.text + ' 64%,' + (t.bg || '#fff') + ');';
            if (t.accent) v += '--accent:' + t.accent + ';--accent-ink:' + t.accent + ';--brand-2:' + t.accent + ';';
            css += sel + '{' + v + '}';
        });
        var f = (c && c.fonts) || {};
        ['sans', 'serif'].forEach(function (slot) {
            var x = f[slot];
            if (!x || !x.name || x.source === 'default') return;
            var fam = x.name.replace(/["\\]/g, '');
            if (x.source === 'upload' && x.url) css += '@font-face{font-family:"' + fam + '";src:url("' + x.url + '");font-display:swap;}';
            if (x.source === 'google') links.push('https://fonts.googleapis.com/css2?family=' + encodeURIComponent(fam).replace(/%20/g, '+') + (slot === 'sans' ? ':wght@400;500;600;700' : '') + '&display=swap');
            css += ':root{--' + slot + ':"' + fam + '",' + (slot === 'sans' ? SYSTEM_SANS : SYSTEM_SERIF) + ';}';
        });
        return { css: css, links: links };
    }
    function applyCSS(built) {
        var st = document.getElementById('cms-style');
        if (!st) { st = document.createElement('style'); st.id = 'cms-style'; document.head.appendChild(st); }
        st.textContent = built.css;
        $$('link[data-cms-font]').forEach(function (l) { if (built.links.indexOf(l.href) < 0) l.remove(); });
        built.links.forEach(function (href) {
            if (document.querySelector('link[data-cms-font][href="' + href + '"]')) return;
            var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.setAttribute('data-cms-font', '');
            document.head.appendChild(l);
        });
    }

    /* ── cartões que se podem repetir: o painel acrescenta cópias e esconde originais ── */
    var REPEAT = { ba: '.ba-pair > .ba', done: '.done-grid > .done', job: '.ongoing > .job', svc: '.services > .svc', value: '.values > .value', step: '.steps > .step', team: '.team-grid > .team-cat' };
    var REPEAT_ALL = Object.keys(REPEAT).map(function (k) { return REPEAT[k]; }).join(',');
    function syncCards(c) {
        $$('.cms-added').forEach(function (n) { n.remove(); });
        $$('.cms-hidden').forEach(function (n) { n.classList.remove('cms-hidden'); n.style.display = ''; });
        (Array.isArray(c.added) ? c.added : []).forEach(function (item) {
            var sel = REPEAT[item.type]; if (!sel || !/^[a-z0-9]{4,12}$/.test(item.id || '')) return;
            var tpl = document.querySelector(sel + ':not(.cms-added)'); if (!tpl) return;
            var clone = tpl.cloneNode(true);
            clone.classList.add('cms-added'); clone.removeAttribute('id');
            $$('[id]', clone).forEach(function (e) { e.removeAttribute('id'); });
            [['data-cms', 't'], ['data-cms-img', 'i'], ['data-cms-icon', 'c']].forEach(function (a) {
                var src = $$('[' + a[0] + ']', tpl), dst = $$('[' + a[0] + ']', clone);
                dst.forEach(function (el, i) {
                    el.setAttribute(a[0], 'add.' + item.id + '.' + a[1] + i);
                    var d = defaults.get(src[i]); if (d) defaults.set(el, JSON.parse(JSON.stringify(d)));
                });
            });
            var sibs = $$(sel, tpl.parentNode), last = sibs[sibs.length - 1];
            last.parentNode.insertBefore(clone, last.nextSibling);
            if (window.EAJInit) window.EAJInit(clone);
        });
        (Array.isArray(c.hidden) ? c.hidden : []).forEach(function (key) {
            var el = document.querySelector('[data-cms="' + String(key).replace(/"/g, '') + '"]');
            var card = el && el.closest(REPEAT_ALL);
            if (card) { card.classList.add('cms-hidden'); card.style.display = 'none'; }
        });
    }

    /* ── aplica um documento de conteúdo inteiro (repõe primeiro o original) ── */
    function apply(c) {
        c = c || {};
        /* guarda o texto original dos cartões antes de copiar */
        $$('[data-cms]').forEach(function (el) { remember(el, 'text', getOwnText(el)); });
        $$('[data-cms-img]').forEach(function (el) { remember(el, 'src', el.getAttribute('src')); });
        syncCards(c);
        var texts = c.texts || {}, images = c.images || {}, contacts = c.contacts || {};

        $$('[data-cms]').forEach(function (el) {
            var def = remember(el, 'text', getOwnText(el));
            var v = texts[el.getAttribute('data-cms')];
            setOwnText(el, (typeof v === 'string' && v.trim()) ? v : def);
        });
        $$('[data-cms-img]').forEach(function (el) {
            var def = remember(el, 'src', el.getAttribute('src'));
            var v = images[el.getAttribute('data-cms-img')];
            var next = v || def;
            if (el.getAttribute('src') !== next) {
                el.removeAttribute('srcset');
                el.setAttribute('src', next);
                if (v) { var fig = el.closest('.media-missing'); if (fig) fig.classList.remove('media-missing'); }
            }
        });
        $$('[data-cms-icon]').forEach(function (el) {
            var v = images[el.getAttribute('data-cms-icon')];
            el.classList.toggle('is-custom', !!v);
            if (v) el.style.backgroundImage = 'url("' + v + '")';
            else if (el.classList.contains('was-custom')) el.style.backgroundImage = 'url("assets/icons/' + el.getAttribute('data-icon') + '.webp")';
            if (v) el.classList.add('was-custom');
        });
        /* contactos */
        $$('[data-cms-c]').forEach(function (el) {
            var k = el.getAttribute('data-cms-c'), def = remember(el, 'c', getOwnText(el));
            var v = k === 'phoneShort' ? (contacts.phone ? shortPhone(contacts.phone) : '') : contacts[k];
            setOwnText(el, v || def);
        });
        $$('[data-cms-href]').forEach(function (el) {
            var k = el.getAttribute('data-cms-href'), def = remember(el, 'href', el.getAttribute('href'));
            var v = '';
            if (k === 'tel' && contacts.phone) v = 'tel:' + digits(contacts.phone);
            if (k === 'mailto' && contacts.email) v = 'mailto:' + contacts.email;
            if (k === 'instagram' && contacts.instagram) v = contacts.instagram;
            if (k === 'facebook' && contacts.facebook) v = contacts.facebook;
            if (k === 'googleReviews' && contacts.googleReviews) v = contacts.googleReviews;
            el.setAttribute('href', v || def);
        });
        renderReviews((c.reviews && c.reviews.length) ? c.reviews : DEFAULT_REVIEWS, contacts.googleReviews);

        /* título e descrição da página */
        var seo = c.seo || {};
        remember(document.documentElement, 'title', document.title);
        document.title = seo.title || defaults.get(document.documentElement).title;
        var md = document.querySelector('meta[name="description"]');
        if (md) { var dd = remember(md, 'd', md.getAttribute('content')); md.setAttribute('content', seo.description || dd); }

        /* cores e fontes */
        var built = buildCSS(c);
        applyCSS(built);
        var tones = (c.theme && c.theme.tones) || {}, map = {};
        Object.keys(DEFAULT_TONES).forEach(function (k) { map[k] = (tones[k] && tones[k].bg) || DEFAULT_TONES[k]; });
        window.__eajToneColors = map;
        $$('.swatch[data-tone] i').forEach(function (i) { i.style.background = map[i.parentNode.getAttribute('data-tone')]; });

        /* casa 3D: textos dos painéis das divisões */
        window.__eajCMS = c;
        try { document.dispatchEvent(new CustomEvent('eaj:cms')); } catch (e) {}
        if (!isPreview) {
            try { localStorage.setItem(CACHE, JSON.stringify({ built: built, defaultTone: c.theme && c.theme.defaultTone, content: c })); } catch (e) {}
            var dt = c.theme && c.theme.defaultTone, chosen = null;
            try { chosen = localStorage.getItem('eaj-tone'); } catch (e) {}
            if (dt && !chosen && window.EAJSetTone) window.EAJSetTone(dt, true);
        }
    }

    /* ── avaliações reais (coladas no painel) em carrossel ── */
    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }
    var DEFAULT_REVIEWS = [];
    try { DEFAULT_REVIEWS = JSON.parse((document.getElementById('reviews-default') || {}).textContent || '[]'); } catch (e) {}
    function renderReviews(list, url) {
        var box = document.querySelector('[data-reviews]');
        if (!box) return;
        var link = url || (box.querySelector('[data-cms-href="googleReviews"]') || {}).href || '#';
        list = (list || []).filter(function (r) { return r && r.texto && r.nome; });
        box.classList.toggle('has-reviews', list.length > 0);
        var score = box.querySelector('[data-reviews-score]');
        if (score) {
            if (list.length) {
                var avg = list.reduce(function (a, r) { return a + (Number(r.estrelas) || 5); }, 0) / list.length;
                var fontes = list.map(function (r) { return r.fonte || 'Google'; }).filter(function (f, i, a) { return a.indexOf(f) === i; });
                score.innerHTML = '<b>' + avg.toFixed(1).replace('.', ',') + '</b>média de ' + list.length + (list.length === 1 ? ' avaliação' : ' avaliações') + ' no ' + fontes.join(' e no ');
            } else score.textContent = '';
        }
        var track = box.querySelector('.reviews-track');
        if (!track) return;
        var star = '<svg class="ico"><use href="#i-star" /></svg>';
        var cards;
        if (!list.length) {
            /* sem avaliações coladas: cartões de convite, sem nomes nem opiniões inventadas */
            var INVITES = [
                ['Veja o que dizem os nossos clientes', 'As avaliações da EAJ Remodelações estão publicadas no Google.', 'Ler avaliações'],
                ['Já fez obra connosco?', 'Conte como correu. A sua opinião ajuda outras famílias a escolher.', 'Deixar avaliação'],
                ['Opiniões verdadeiras, num só sítio', 'Leia as avaliações no Google antes de pedir o seu orçamento.', 'Abrir no Google']
            ];
            cards = INVITES.map(function (v) {
                return '<a class="review is-invite" href="' + esc(link) + '" target="_blank" rel="noopener">' +
                    '<div class="review-top"><span class="review-src" style="margin-left:0">Avaliações no Google</span></div>' +
                    '<blockquote>' + esc(v[0]) + '</blockquote><p style="margin-top:10px;font-size:15px;color:var(--text-2)">' + esc(v[1]) + '</p>' +
                    '<span class="review-cta">' + esc(v[2]) + '<svg class="ico"><use href="#i-arrow-up-right" /></svg></span></a>';
            });
        } else cards = list.map(function (r) {
            var n = Math.max(1, Math.min(5, Number(r.estrelas) || 5));
            var ini = r.nome.trim().split(/\s+/).map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase();
            var fonte = r.fonte || 'Google', href = r.link || (fonte === 'Google' ? link : link);
            return '<a class="review" href="' + esc(href) + '" target="_blank" rel="noopener" aria-label="Avaliação de ' + esc(r.nome) + ' no ' + esc(fonte) + '">' +
                '<div class="review-top"><div class="stars" aria-label="' + n + ' de 5">' + new Array(n + 1).join(star) + '</div><span class="review-src">' + esc(fonte) + ' · ' + n + '/5</span></div>' +
                '<blockquote>' + esc(r.texto) + '</blockquote>' +
                '<div class="who"><span class="avatar">' + esc(ini) + '</span><span><b>' + esc(r.nome) + '</b><small>' + esc([r.local, r.data].filter(Boolean).join(' · ')) + '</small></span></div></a>';
        });
        var loop = cards.slice();
        while (loop.length < 6) loop = loop.concat(cards);
        track.innerHTML = loop.concat(loop).join('');
        track.style.setProperty('--dur', (loop.length * 8) + 's');
        Array.prototype.forEach.call(track.children, function (el, i) { if (i >= loop.length) { el.setAttribute('aria-hidden', 'true'); el.tabIndex = -1; } });
    }

    window.EAJCMS = { apply: apply, contacts: function () { return (window.__eajCMS && window.__eajCMS.contacts) || {}; } };

    /* 1) cache: aplica já o último conteúdo conhecido para não piscar */
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch (e) {}
    renderReviews(DEFAULT_REVIEWS);
    if (cached && cached.content && !isPreview) apply(cached.content);

    /* 2) servidor */
    if (!isFile && !isPreview) {
        fetch('/api/content', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (c) {
            if (c && typeof c === 'object') apply(c);
        }).catch(function () {});
    }

    /* 3) pré-visualização dentro do painel */
    if (isPreview) {
        document.documentElement.classList.add('is-preview');
        window.addEventListener('message', function (e) {
            if (e.origin !== location.origin || !e.data || e.data.type !== 'eaj-cms') return;
            apply(e.data.content || {});
            if (e.data.focus) {
                var f = document.querySelector(e.data.focus);
                if (f) {
                    f.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    var box = f.closest(REPEAT_ALL) || f;
                    $$('.cms-flash').forEach(function (n) { n.classList.remove('cms-flash'); });
                    box.classList.add('cms-flash'); f.classList.add('cms-flash');
                    clearTimeout(window.__cmsFlash); window.__cmsFlash = setTimeout(function () { $$('.cms-flash').forEach(function (n) { n.classList.remove('cms-flash'); }); }, 1600);
                }
            } else if (e.data.scrollTo) { var t = document.querySelector(e.data.scrollTo); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        });
        window.parent.postMessage({ type: 'eaj-cms-ready' }, location.origin);
    }
})();
