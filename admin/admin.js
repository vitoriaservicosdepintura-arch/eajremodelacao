/* EAJ Remodelações · painel do site
   Conteúdo (textos, imagens, contactos, cores, fontes, casa 3D) + gestor de pedidos de orçamento. */
(function () {
    'use strict';

    /* ───────────────────────── utilidades ───────────────────────── */
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function ico(id) { return '<svg class="ico"><use href="#i-' + id + '" /></svg>'; }
    function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
    function clone(o) { return JSON.parse(JSON.stringify(o || {})); }
    var MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    var WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
    function fmtDate(iso) {
        var d = new Date(iso);
        return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear() + ', ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    }
    function ago(iso) {
        var s = (Date.now() - new Date(iso).getTime()) / 1000;
        if (s < 60) return 'agora';
        if (s < 3600) return 'há ' + Math.floor(s / 60) + ' min';
        if (s < 86400) return 'há ' + Math.floor(s / 3600) + ' h';
        if (s < 86400 * 7) { var d = Math.floor(s / 86400); return d === 1 ? 'ontem' : 'há ' + d + ' dias'; }
        var x = new Date(iso); return x.getDate() + ' ' + MONTHS[x.getMonth()];
    }

    /* ───────────────────────── estado ───────────────────────── */
    var S = {
        token: null,
        published: {}, draft: {},
        fields: null, roomDefaults: {},
        leads: [], leadFilter: 'todos', leadQuery: '', openId: null,
        section: 'topo', view: 'painel', tone: 'formal',
        seen: null, firstLoad: true
    };
    try { S.token = localStorage.getItem('eaj-admin-token'); } catch (e) {}

    function api(path, opts) {
        opts = opts || {};
        var headers = { 'Content-Type': 'application/json' };
        if (S.token) headers.Authorization = 'Bearer ' + S.token;
        return fetch('/api/' + path, { method: opts.method || 'GET', headers: headers, body: opts.body ? JSON.stringify(opts.body) : undefined, cache: 'no-store' })
            .then(function (r) {
                return r.json().catch(function () { return {}; }).then(function (j) {
                    if (r.status === 401 && path !== 'login') { logout(true); }
                    if (!r.ok) { var e = new Error(j.error || ('Erro ' + r.status)); e.status = r.status; throw e; }
                    return j;
                });
            });
    }

    /* ───────────────────────── avisos ───────────────────────── */
    function toast(title, text, opts) {
        opts = opts || {};
        var el = document.createElement('div');
        el.className = 'toast' + (opts.lead ? ' is-lead' : '') + (opts.err ? ' is-err' : '');
        el.innerHTML = '<span class="t-ico">' + ico(opts.icon || (opts.err ? 'x' : 'check')) + '</span><div><b>' + esc(title) + '</b>' + (text ? '<span>' + esc(text) + '</span>' : '') + '</div>';
        if (opts.onClick) el.addEventListener('click', function () { opts.onClick(); close(); });
        $('#toasts').appendChild(el);
        function close() { el.classList.add('out'); setTimeout(function () { el.remove(); }, 260); }
        setTimeout(close, opts.lead ? 9000 : 3800);
    }
    function ding() {
        try {
            var AC = window.AudioContext || window.webkitAudioContext, ac = new AC();
            [880, 1320].forEach(function (f, i) {
                var o = ac.createOscillator(), g = ac.createGain();
                o.type = 'sine'; o.frequency.value = f;
                g.gain.setValueAtTime(0.0001, ac.currentTime + i * 0.14);
                g.gain.exponentialRampToValueAtTime(0.18, ac.currentTime + i * 0.14 + 0.02);
                g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + i * 0.14 + 0.5);
                o.connect(g).connect(ac.destination); o.start(ac.currentTime + i * 0.14); o.stop(ac.currentTime + i * 0.14 + 0.55);
            });
        } catch (e) {}
    }

    /* ───────────────────────── entrada ───────────────────────── */
    function showLogin(msg) {
        $('#app').hidden = true; $('#login').hidden = false;
        $('#login-err').textContent = msg || '';
        setTimeout(function () { ($('#login-email').value ? $('#login-pw') : $('#login-email')).focus(); }, 50);
    }
    $('#login-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var btn = $('#login-form button'); btn.disabled = true;
        $('#login-err').textContent = '';
        api('login', { method: 'POST', body: { email: $('#login-email').value, password: $('#login-pw').value } }).then(function (r) {
            S.token = r.token;
            try { localStorage.setItem('eaj-admin-token', r.token); } catch (e) {}
            $('#login-pw').value = '';
            start();
        }).catch(function (err) {
            $('#login-err').textContent = err.status === 404 ? 'O painel só funciona com o site publicado na Vercel (ou com o servidor local de testes).' : err.message;
        }).then(function () { btn.disabled = false; });
    });
    function logout(expired) {
        S.token = null;
        try { localStorage.removeItem('eaj-admin-token'); } catch (e) {}
        clearInterval(S.poll);
        showLogin(expired ? 'A sessão terminou. Entre de novo.' : '');
    }
    $('#logout').addEventListener('click', function () {
        if (isDirty() && !confirm('Tem alterações por publicar. Sair na mesma?')) return;
        logout(false);
    });

    /* ───────────────────────── arranque ───────────────────────── */
    function boot() {
        if (!S.token) return showLogin();
        api('login').then(function (r) { if (r.ok) start(); else showLogin(); }).catch(function () { showLogin(); });
    }
    function start() {
        $('#login').hidden = true; $('#app').hidden = false;
        try { S.seen = JSON.parse(localStorage.getItem('eaj-admin-seen') || 'null'); } catch (e) {}
        Promise.all([
            api('content').catch(function () { return {}; }),
            fetch('/index.html', { cache: 'no-store' }).then(function (r) { return r.text(); }),
            fetch('/assets/js/mansion.js', { cache: 'no-store' }).then(function (r) { return r.text(); }).catch(function () { return ''; }),
            fetch('/assets/js/tour.js', { cache: 'no-store' }).then(function (r) { return r.text(); }).catch(function () { return ''; })
        ]).then(function (res) {
            S.published = normalize(res[0]);
            S.draft = clone(S.published);
            var docSite = new DOMParser().parseFromString(res[1], 'text/html');
            S.fields = extract(docSite);
            try { S.defaultReviews = JSON.parse((docSite.getElementById('reviews-default') || {}).textContent || '[]'); } catch (e) { S.defaultReviews = []; }
            if (!S.published.reviews.length && S.defaultReviews.length) { S.published.reviews = clone(S.defaultReviews); S.draft.reviews = clone(S.defaultReviews); }
            S.roomDefaults = parseRooms(res[2]);
            S.tourScenes = (function (js) { var m = js.match(/var SCENES = (\{[\s\S]*?\n\s{4}\});/); if (!m) return {}; try { return new Function('return ' + m[1])(); } catch (e) { return {}; } })(res[3] || '');
            renderAll();
            route();
        });
        loadLeads();
        clearInterval(S.poll);
        S.poll = setInterval(loadLeads, 25000);
    }
    function normalize(c) {
        c = clone(c);
        ['texts', 'images', 'contacts', 'rooms', 'fonts', 'tour'].forEach(function (k) { if (!c[k] || typeof c[k] !== 'object') c[k] = {}; }); if (!c.tour.scenes || typeof c.tour.scenes !== 'object') c.tour.scenes = {};
        c.seo = c.seo || { title: '', description: '' };
        if (!Array.isArray(c.reviews)) c.reviews = [];
        if (!Array.isArray(c.added)) c.added = [];
        if (!Array.isArray(c.hidden)) c.hidden = [];
        c.theme = c.theme || {}; c.theme.tones = c.theme.tones || {}; c.theme.defaultTone = c.theme.defaultTone || '';
        delete c.updatedAt; delete c.version;
        return c;
    }

    /* ───────────────────────── campos do site (lidos do index.html) ───────────────────────── */
    var SECTIONS = [
        ['menu', 'Menu', '#nav'], ['topo', 'Topo', '#topo'], ['sobre', 'Sobre nós', '#sobre'], ['servicos', 'Serviços', '#servicos'],
        ['antes-depois', 'Antes e depois', '#antes-depois'], ['em-andamento', 'Em andamento', '#em-andamento'], ['concluidos', 'Concluídos', '#concluidos'],
        ['equipa', 'Nossa equipa', '#equipa'], ['clientes', 'Clientes', '#clientes'], ['contacto', 'Contacto', '#contacto'], ['rodape', 'Rodapé', '.footer']
    ];
    var SEC_NAME = {}; SECTIONS.forEach(function (s) { SEC_NAME[s[0]] = s[1]; });
    var TAG_LABEL = { h1: 'Título principal', h2: 'Título da secção', h3: 'Título', h4: 'Título', p: 'Texto', li: 'Item da lista', a: 'Ligação ou botão', button: 'Botão', span: 'Texto curto', small: 'Legenda', b: 'Destaque', strong: 'Destaque', blockquote: 'Testemunho', label: 'Nome do campo', option: 'Opção da lista' };
    var REPEAT = { ba: '.ba-pair > .ba', done: '.done-grid > .done', job: '.ongoing > .job', svc: '.services > .svc', value: '.values > .value', step: '.steps > .step', team: '.team-grid > .team-cat' };
    var REPEAT_NAME = { ba: 'projeto antes e depois', done: 'projeto concluído', job: 'obra em andamento', svc: 'serviço', value: 'valor', step: 'passo', team: 'categoria da equipa' };
    /* campos dos cartões acrescentados no painel */
    function addedTexts() {
        var out = [], n = {};
        (S.draft.added || []).forEach(function (it) {
            var tp = S.fields.tpl[it.type]; if (!tp) return;
            n[it.type] = (n[it.type] || 0) + 1;
            tp.texts.forEach(function (t, i) {
                out.push({ key: 'add.' + it.id + '.t' + i, sec: tp.sec, tag: t.tag, label: t.label, def: t.def, group: 'add-' + it.id, groupTitle: 'Novo ' + REPEAT_NAME[it.type] + ' ' + n[it.type], type: it.type, added: it.id });
            });
        });
        return out;
    }
    function addedImages() {
        var out = [], n = {};
        (S.draft.added || []).forEach(function (it) {
            var tp = S.fields.tpl[it.type]; if (!tp) return;
            n[it.type] = (n[it.type] || 0) + 1;
            var g = 'Novo ' + REPEAT_NAME[it.type] + ' ' + n[it.type];
            tp.images.forEach(function (m, i) { out.push({ key: 'add.' + it.id + '.i' + i, sec: tp.sec, label: m.label, group: g, def: m.def, kind: 'img' }); });
            tp.icons.forEach(function (m, i) { out.push({ key: 'add.' + it.id + '.c' + i, sec: tp.sec, label: m.label, group: g, def: m.def, kind: 'icon' }); });
        });
        return out;
    }
    function allTexts() { return S.fields.texts.concat(addedTexts()); }
    function allImages() { return S.fields.images.concat(addedImages()); }
    var CARD_SEL = '.hm-head, .hm-cta, .hm-strip, .m-rooms, .m-smart, .house-pins, .house-ctrl, article, figure, .fact, .step, .founder, .area, .channel, .footer-col, .field, .sec-head, .hero-copy, .nav-links, .nav-end, .hero-foot, .hero-hint, form, .filters';
    var CARD_NAME = { 'team-cat': 'Equipa', 'hm-head': 'Topo: painel azul', 'hm-cta': 'Topo: botões', 'hm-strip': 'Topo: serviços', 'm-rooms': 'Mansão: lista de divisões', 'm-smart': 'Mansão: casa inteligente', svc: 'Serviço', job: 'Obra em andamento', done: 'Projeto concluído', quote: 'Testemunho', ba: 'Antes e depois', value: 'Valor', step: 'Passo', fact: 'Número', founder: 'Fundador', channel: 'Contacto', 'footer-col': 'Coluna', field: 'Campo do formulário', 'sec-head': 'Cabeçalho da secção', 'hero-copy': 'Texto do topo', 'nav-links': 'Ligações do menu', 'nav-end': 'Botões do menu', 'hero-foot': 'Números do topo', area: 'Zona de trabalho', 'house-pins': 'Etiquetas da casa 3D', 'house-ctrl': 'Ajuda da casa 3D' };

    function ownText(el) {
        return Array.prototype.filter.call(el.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim(); }).map(function (n) { return n.nodeValue.trim(); }).join(' ');
    }
    function extract(doc) {
        var out = { texts: [], images: [], seo: {} };
        var groups = new Map(), gi = 0;
        function groupFor(el) {
            var card = el.closest('.team-cat') || el.closest(CARD_SEL);
            if (!card) return { id: 'geral', title: 'Geral' };
            if (!groups.has(card)) {
                gi++;
                var cls = (card.className || '').split(/\s+/).filter(function (c) { return CARD_NAME[c]; })[0];
                var head = card.querySelector('h3[data-cms], h4[data-cms], b[data-cms], blockquote[data-cms]');
                var name = cls ? CARD_NAME[cls] : (card.tagName === 'FORM' ? 'Formulário' : 'Bloco');
                var t = head ? ownText(head) : '';
                if (t.length > 42) t = t.slice(0, 40) + '…';
                var type = null; Object.keys(REPEAT).forEach(function (k) { if (card.matches(REPEAT[k])) type = k; });
                var anchor = type ? (card.querySelector('[data-cms]') || {}).getAttribute && card.querySelector('[data-cms]').getAttribute('data-cms') : null;
                groups.set(card, { id: 'g' + gi, title: name + (t && t !== name ? ' · ' + t : ''), type: type, anchor: anchor });
            }
            return groups.get(card);
        }
        $$('[data-cms]', doc).forEach(function (el) {
            var key = el.getAttribute('data-cms'), sec = key.split('.')[0], g = groupFor(el);
            out.texts.push({ key: key, sec: sec, tag: el.tagName.toLowerCase(), label: TAG_LABEL[el.tagName.toLowerCase()] || 'Texto', def: ownText(el), group: g.id, groupTitle: g.title, type: g.type, anchor: g.anchor });
        });
        $$('[data-cms-img]', doc).forEach(function (el) {
            var key = el.getAttribute('data-cms-img'), sec = key.split('.')[0], g = groupFor(el);
            var cls = el.className || '';
            var label = /logo-claro/.test(cls) ? 'Logótipo (versão clara, para fundos escuros)' : /logo/.test(cls) ? 'Logótipo' : (el.getAttribute('alt') || 'Imagem');
            out.images.push({ key: key, sec: sec, label: label, group: g.title, def: el.getAttribute('src'), kind: 'img' });
        });
        $$('[data-cms-icon]', doc).forEach(function (el) {
            var key = el.getAttribute('data-cms-icon'), g = groupFor(el);
            out.images.push({ key: key, sec: key.split('.')[0], label: 'Ícone · ' + (el.getAttribute('aria-label') || ''), group: g.title, def: 'assets/icons/' + el.getAttribute('data-icon') + '.webp', kind: 'icon' });
        });
        /* modelos para os cartões acrescentados: o primeiro cartão de cada tipo */
        out.tpl = {};
        Object.keys(REPEAT).forEach(function (k) {
            var card = doc.querySelector(REPEAT[k]); if (!card) return;
            var sec = ((card.querySelector('[data-cms]') || card).getAttribute('data-cms') || 'x.').split('.')[0];
            out.tpl[k] = {
                sec: sec,
                texts: $$('[data-cms]', card).map(function (el) { return { tag: el.tagName.toLowerCase(), label: TAG_LABEL[el.tagName.toLowerCase()] || 'Texto', def: ownText(el) }; }),
                images: $$('[data-cms-img]', card).map(function (el) { return { label: el.getAttribute('alt') || 'Imagem', def: el.getAttribute('src'), kind: 'img' }; }),
                icons: $$('[data-cms-icon]', card).map(function (el) { return { label: 'Ícone', def: 'assets/icons/' + el.getAttribute('data-icon') + '.webp', kind: 'icon' }; })
            };
        });
        out.seo.title = (doc.querySelector('title') || {}).textContent || '';
        var md = doc.querySelector('meta[name="description"]'); out.seo.description = md ? md.getAttribute('content') : '';
        return out;
    }
    function parseRooms(js) {
        var m = js.match(/var info = (\{[\s\S]*?\n\s{4}\});/);
        if (!m) return {};
        try { return new Function('return ' + m[1])(); } catch (e) { return {}; }
    }

    /* ───────────────────────── rascunho e publicação ───────────────────────── */
    function stripEmpty(o) {
        if (Array.isArray(o)) return o.length ? o : undefined;
        if (o && typeof o === 'object') {
            var r = {}; Object.keys(o).sort().forEach(function (k) { var v = stripEmpty(o[k]); if (v !== undefined && v !== '') r[k] = v; });
            return Object.keys(r).length ? r : undefined;
        }
        return o;
    }
    function isDirty() { return JSON.stringify(stripEmpty(S.draft) || {}) !== JSON.stringify(stripEmpty(S.published) || {}); }
    function changed() {
        var d = isDirty();
        $('#publish').hidden = !d;
        sendPreview();
        markSecTabs();
    }
    $('#save').addEventListener('click', function () {
        var b = $('#save'); b.disabled = true; $('#publish-state').textContent = 'A publicar…';
        api('content', { method: 'PUT', body: S.draft }).then(function (c) {
            S.published = normalize(c); S.draft = clone(S.published);
            S.lastPublished = c.updatedAt;
            toast('Alterações publicadas', 'O site já mostra a nova versão.');
            renderAll(); changed();
        }).catch(function (err) { toast('Não foi possível publicar', err.message, { err: true }); })
            .then(function () { b.disabled = false; $('#publish-state').textContent = 'Alterações por publicar'; });
    });
    $('#discard').addEventListener('click', function () {
        if (!confirm('Descartar todas as alterações que ainda não publicou?')) return;
        S.draft = clone(S.published); renderAll(); changed();
    });
    window.addEventListener('beforeunload', function (e) { if (S.fields && isDirty()) { e.preventDefault(); e.returnValue = ''; } });

    /* ───────────────────────── pré-visualização ───────────────────────── */
    var pv = document.createElement('div');
    pv.innerHTML = '<div class="pv-bar"><b>' + ico('eye') + 'Pré-visualização</b><span class="hint">mostra o rascunho, antes de publicar</span>' +
        '<div class="seg"><button type="button" class="is-on" data-dev="desktop" aria-label="Computador">' + ico('monitor') + '</button><button type="button" data-dev="mobile" aria-label="Telemóvel">' + ico('mobile') + '</button></div></div>' +
        '<div class="pv-frame"><iframe title="Pré-visualização do site" src="about:blank"></iframe></div>';
    var pvFrame = $('iframe', pv), pvReady = false, pvScroll = null, pvFocus = null;
    $$('[data-dev]', pv).forEach(function (b) {
        b.addEventListener('click', function () {
            $$('[data-dev]', pv).forEach(function (x) { x.classList.toggle('is-on', x === b); });
            $('.pv-frame', pv).classList.toggle('is-mobile', b.getAttribute('data-dev') === 'mobile');
        });
    });
    window.addEventListener('message', function (e) {
        if (e.origin !== location.origin || !e.data) return;
        if (e.data.type === 'eaj-cms-ready') { pvReady = true; sendPreview(true); }
    });
    var sendPreview = debounce(function () {
        if (!pvReady || !pvFrame.contentWindow) return;
        pvFrame.contentWindow.postMessage({ type: 'eaj-cms', content: S.draft, scrollTo: pvScroll, focus: pvFocus }, location.origin);
        pvScroll = null; pvFocus = null;
    }, 180);
    function mountPreview(view) {
        var host = $('.view[data-view="' + view + '"] [data-preview]');
        if (!host) return;
        if (pv.parentNode !== host) host.appendChild(pv);
        if (pvFrame.getAttribute('src') === 'about:blank') pvFrame.setAttribute('src', '/?preview=1');
    }
    function scrollPreview(sel) { pvScroll = sel; sendPreview(); }
    function focusPreview(sel) { pvFocus = sel; sendPreview(); }

    /* ───────────────────────── navegação ───────────────────────── */
    var VIEW_META = {
        painel: ['Visão geral', 'Pedidos de orçamento e estado do site'],
        pedidos: ['Pedidos', 'Mensagens enviadas pelo formulário do site'],
        orcamentos: ['Orçamentos', 'Propostas preparadas com IA, revistas por si antes de enviar'],
        conteudo: ['Textos', 'Escolha uma secção e altere os textos. Veja o resultado à direita.'],
        imagens: ['Imagens', 'Logótipo, fotografias e ícones de cada secção'],
        aparencia: ['Cores e fontes', 'As quatro cores do site e as letras dos títulos e do texto'],
        avaliacoes: ['Avaliações', 'Avaliações reais do Google, mostradas em carrossel no site'],
        contactos: ['Contactos e Google', 'Telefone, email, morada, redes sociais e como o site aparece no Google'],
        casa: ['Mansão 3D', 'Textos das 9 divisões da mansão interativa'],
        visita: ['Visita 360', 'Fotografias reais de cada divisão para a visita virtual']
    };
    function route() {
        var h = (location.hash || '#painel').slice(1);
        var m = h.match(/^pedido\/(.+)$/);
        if (m) { show('pedidos'); openLead(m[1]); return; }
        show(VIEW_META[h] ? h : 'painel');
    }
    function show(view) {
        S.view = view;
        $$('.view').forEach(function (v) { v.hidden = v.getAttribute('data-view') !== view; });
        $$('.side-nav a').forEach(function (a) { a.classList.toggle('is-on', a.getAttribute('data-view') === view); });
        $('#view-title').textContent = VIEW_META[view][0];
        $('#view-sub').textContent = VIEW_META[view][1];
        if (['conteudo', 'imagens', 'aparencia'].indexOf(view) >= 0) mountPreview(view);
        if (view === 'orcamentos') { renderOrcList(); loadPrecos(); }
        if (view !== 'pedidos' && S.openId) closeLead();
        $('#side').classList.remove('is-open');
        if (view === 'conteudo') { var s = SECTIONS.filter(function (x) { return x[0] === S.section; })[0]; if (s) scrollPreview(s[2]); }
    }
    window.addEventListener('hashchange', route);
    $('#side-btn').addEventListener('click', function () { $('#side').classList.toggle('is-open'); });

    function renderAll() {
        renderOrcList();
        if (!S.fields) return;
        renderSecTabs(); renderTexts(); renderImages(); renderLook(); renderContacts(); renderRooms(); renderTour(); renderReviews(); renderDash();
    }

    /* ───────────────────────── textos ───────────────────────── */
    function secChanges(sec) {
        var n = 0;
        allTexts().forEach(function (f) { if (f.sec === sec && S.draft.texts[f.key] !== undefined) n++; });
        allImages().forEach(function (f) { if (f.sec === sec && S.draft.images[f.key] !== undefined) n++; });
        return n;
    }
    function renderSecTabs() {
        $('#sec-tabs').innerHTML = SECTIONS.map(function (s) {
            var n = S.fields.texts.filter(function (f) { return f.sec === s[0]; }).length;
            if (!n) return '';
            return '<button type="button" data-sec="' + s[0] + '" class="' + (s[0] === S.section ? 'is-on' : '') + (secChanges(s[0]) ? ' has-changes' : '') + '">' + esc(s[1]) + ' <small>' + n + '</small></button>';
        }).join('');
    }
    function markSecTabs() { $$('#sec-tabs [data-sec]').forEach(function (b) { b.classList.toggle('has-changes', !!secChanges(b.getAttribute('data-sec'))); }); }
    $('#sec-tabs').addEventListener('click', function (e) {
        var b = e.target.closest('[data-sec]'); if (!b) return;
        S.section = b.getAttribute('data-sec');
        $$('#sec-tabs [data-sec]').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        renderTexts();
        var s = SECTIONS.filter(function (x) { return x[0] === S.section; })[0];
        scrollPreview(s[2]);
    });
    function renderTexts() {
        var fields = allTexts().filter(function (f) { return f.sec === S.section; });
        var groups = [], byId = {};
        fields.forEach(function (f) {
            if (!byId[f.group]) { byId[f.group] = { id: f.group, title: f.groupTitle, items: [], type: f.type, anchor: f.anchor, added: f.added }; groups.push(byId[f.group]); }
            byId[f.group].items.push(f);
        });
        /* cartões acrescentados aparecem logo a seguir aos do mesmo tipo */
        var base = groups.filter(function (g) { return !g.added; });
        groups.filter(function (g) { return g.added; }).forEach(function (g) {
            var last = -1; base.forEach(function (x, i) { if (x.type === g.type) last = i; });
            base.splice(last + 1, 0, g);
        });
        groups = base;
        $('#text-fields').innerHTML = groups.map(function (g, gi) {
            var count = {};
            var hid = g.anchor && S.draft.hidden.indexOf(g.anchor) >= 0;
            var tools = g.type ? '<div class="group-tools">' +
                '<button type="button" class="btn btn-soft btn-sm" data-add-card="' + g.type + '">' + ico('plus') + 'Adicionar outro ' + REPEAT_NAME[g.type] + '</button>' +
                (g.added ? '<button type="button" class="btn btn-danger btn-sm" data-rm-added="' + g.added + '">' + ico('trash') + 'Remover</button>'
                    : '<button type="button" class="btn btn-ghost btn-sm" data-hide-card="' + esc(g.anchor) + '">' + ico(hid ? 'eye' : 'x') + (hid ? 'Mostrar no site' : 'Esconder do site') + '</button>') + '</div>' : '';
            return '<details class="group' + (hid ? ' is-hidden' : '') + (g.added ? ' is-added' : '') + '" data-group="' + g.id + '"' + (gi < 4 || g.added ? ' open' : '') + '><summary>' + esc(g.title) + (hid ? ' <span class="chip">Escondido</span>' : '') + (g.added ? ' <span class="chip st-novo">Novo</span>' : '') + ' <small>' + g.items.length + (g.items.length === 1 ? ' texto' : ' textos') + '</small></summary><div class="group-body">' + tools +
                g.items.map(function (f) {
                    count[f.label] = (count[f.label] || 0) + 1;
                    var v = S.draft.texts[f.key], val = v !== undefined ? v : f.def, long = f.def.length > 70 || f.tag === 'blockquote';
                    var input = long
                        ? '<textarea class="inp" data-key="' + f.key + '" rows="' + Math.min(6, Math.max(2, Math.ceil(f.def.length / 60))) + '">' + esc(val) + '</textarea>'
                        : '<input class="inp" data-key="' + f.key + '" value="' + esc(val) + '" />';
                    return '<div class="tf' + (v !== undefined ? ' is-changed' : '') + '"><div class="tf-top">' + esc(f.label) + (g.items.filter(function (x) { return x.label === f.label; }).length > 1 ? ' ' + count[f.label] : '') +
                        '<button type="button" class="reset" data-reset="' + f.key + '">' + ico('reset') + 'Repor original</button></div>' + input + '</div>';
                }).join('') + '</div></details>';
        }).join('');
    }
    $('#text-fields').addEventListener('focusin', function (e) {
        var k = e.target.getAttribute && e.target.getAttribute('data-key'); if (k) focusPreview('[data-cms="' + k + '"]');
    });
    $('#text-fields').addEventListener('input', function (e) {
        var k = e.target.getAttribute('data-key'); if (!k) return;
        pvFocus = '[data-cms="' + k + '"]';
        var f = allTexts().filter(function (x) { return x.key === k; })[0];
        var v = e.target.value;
        if (!v.trim() || v === f.def) delete S.draft.texts[k]; else S.draft.texts[k] = v;
        e.target.closest('.tf').classList.toggle('is-changed', S.draft.texts[k] !== undefined);
        changed();
    });
    function newId() { return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-2); }
    $('#text-fields').addEventListener('click', function (e) {
        var add = e.target.closest('[data-add-card]');
        if (add) {
            e.preventDefault();
            var id = newId(); S.draft.added.push({ id: id, type: add.getAttribute('data-add-card') });
            renderTexts(); renderImages(); changed();
            var g = $('[data-group="add-' + id + '"]'); if (g) { g.open = true; g.scrollIntoView({ behavior: 'smooth', block: 'start' }); var i = $('.inp', g); if (i) i.focus({ preventScroll: true }); }
            focusPreview('[data-cms="add.' + id + '.t0"]');
            toast('Cartão novo acrescentado', 'Altere os textos e as imagens e carregue em Publicar.');
            return;
        }
        var rm = e.target.closest('[data-rm-added]');
        if (rm) {
            e.preventDefault();
            if (!confirm('Remover este cartão novo?')) return;
            var rid = rm.getAttribute('data-rm-added');
            S.draft.added = S.draft.added.filter(function (x) { return x.id !== rid; });
            ['texts', 'images'].forEach(function (k) { Object.keys(S.draft[k]).forEach(function (key) { if (key.indexOf('add.' + rid + '.') === 0) delete S.draft[k][key]; }); });
            renderTexts(); renderImages(); changed();
            return;
        }
        var hd = e.target.closest('[data-hide-card]');
        if (hd) {
            e.preventDefault();
            var anc = hd.getAttribute('data-hide-card'), at = S.draft.hidden.indexOf(anc);
            if (at >= 0) S.draft.hidden.splice(at, 1); else S.draft.hidden.push(anc);
            renderTexts(); changed();
            if (at >= 0) focusPreview('[data-cms="' + anc + '"]');
            return;
        }
        var b = e.target.closest('[data-reset]'); if (!b) return;
        var k = b.getAttribute('data-reset'), f = allTexts().filter(function (x) { return x.key === k; })[0];
        delete S.draft.texts[k];
        var inp = b.closest('.tf').querySelector('.inp'); inp.value = f.def;
        b.closest('.tf').classList.remove('is-changed');
        changed();
    });

    /* ───────────────────────── imagens ───────────────────────── */
    function siteUrl(u) { return /^(\/|https?:)/.test(u) ? u : '/' + u; }
    function renderImages() {
        var bySec = {};
        allImages().forEach(function (f) { (bySec[f.sec] = bySec[f.sec] || []).push(f); });
        $('#image-fields').innerHTML = SECTIONS.filter(function (s) { return bySec[s[0]]; }).map(function (s) {
            return '<details class="group" open><summary>' + esc(s[1]) + ' <small>' + bySec[s[0]].length + (bySec[s[0]].length === 1 ? ' imagem' : ' imagens') + '</small></summary><div class="group-body"><div class="img-grid">' +
                bySec[s[0]].map(imageCard).join('') + '</div></div></details>';
        }).join('');
    }
    function imageCard(f) {
        var v = S.draft.images[f.key], src = siteUrl(v || f.def);
        var pic = f.kind === 'icon' && !v
            ? '<div style="width:112px;height:112px;background:url(\'' + esc(src) + '\') 0 0/2400% 100% no-repeat"></div>'
            : '<img src="' + esc(src) + '" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement(\'span\'),{className:\'miss\',textContent:\'Sem imagem. Carregue uma fotografia.\'}))" />';
        return '<div class="imf' + (v ? ' is-changed' : '') + '" data-img="' + f.key + '"><div class="imf-pic">' + pic + '</div>' +
            '<div class="imf-label">' + esc(f.label) + '<small>' + esc(f.group) + '</small></div>' +
            '<div class="imf-btns"><label class="btn btn-soft btn-sm">' + ico('upload') + (v ? 'Trocar' : 'Carregar') + '<input type="file" accept="image/*" hidden /></label>' +
            (v ? '<button type="button" class="btn btn-ghost btn-sm" data-img-reset>' + ico('reset') + 'Original</button>' : '') + '</div></div>';
    }
    function fileToBase64(blob) {
        return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1]); }; r.onerror = rej; r.readAsDataURL(blob); });
    }
    function shrinkImage(file, max) {
        if (file.type === 'image/svg+xml' || file.type === 'image/gif') return Promise.resolve(file);
        return new Promise(function (resolve) {
            var img = new Image(), url = URL.createObjectURL(file);
            img.onload = function () {
                var k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
                var c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                URL.revokeObjectURL(url);
                c.toBlob(function (b) {
                    if (b && b.type === 'image/webp') return resolve(b);
                    c.toBlob(function (j) { resolve(j || file); }, 'image/jpeg', 0.86);
                }, 'image/webp', 0.86);
            };
            img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
            img.src = url;
        });
    }
    function upload(file, kind) {
        var prep = kind === 'font' ? Promise.resolve(file) : shrinkImage(file, kind === 'pano' ? 4096 : 1920);
        return prep.then(function (blob) {
            var type = blob.type;
            if (kind === 'font') { var ext = (file.name.split('.').pop() || '').toLowerCase(); type = { woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf' }[ext] || ''; }
            if (blob.size > 3.1e6) throw new Error('O ficheiro tem mais de 3 MB, mesmo depois de reduzido.');
            return fileToBase64(blob).then(function (data) { return api('upload', { method: 'POST', body: { name: file.name, type: type, data: data } }); });
        });
    }
    function handleImageFile(card, file) {
        if (!file || !/^image\//.test(file.type)) { toast('Escolha uma imagem', 'JPG, PNG, WEBP ou SVG.', { err: true }); return; }
        var key = card.getAttribute('data-img');
        $('.imf-pic', card).classList.add('is-busy');
        upload(file, 'image').then(function (r) {
            S.draft.images[key] = r.url;
            var f = allImages().filter(function (x) { return x.key === key; })[0];
            card.outerHTML = imageCard(f);
            changed(); focusPreview(f.kind === 'icon' ? '[data-cms-icon="' + key + '"]' : '[data-cms-img="' + key + '"]');
            toast('Imagem carregada', 'Carregue em Publicar para a pôr no site.');
        }).catch(function (err) { $('.imf-pic', card).classList.remove('is-busy'); toast('Não foi possível carregar', err.message, { err: true }); });
    }
    $('#image-fields').addEventListener('click', function (e) {
        var card = e.target.closest('[data-img]'); if (!card) return;
        var k = card.getAttribute('data-img'), f = allImages().filter(function (x) { return x.key === k; })[0];
        focusPreview(f && f.kind === 'icon' ? '[data-cms-icon="' + k + '"]' : '[data-cms-img="' + k + '"]');
    }, true);
    $('#image-fields').addEventListener('change', function (e) {
        if (e.target.type !== 'file') return;
        handleImageFile(e.target.closest('[data-img]'), e.target.files[0]);
    });
    $('#image-fields').addEventListener('click', function (e) {
        var b = e.target.closest('[data-img-reset]'); if (!b) return;
        var card = b.closest('[data-img]'), key = card.getAttribute('data-img');
        delete S.draft.images[key];
        card.outerHTML = imageCard(allImages().filter(function (x) { return x.key === key; })[0]);
        changed();
    });
    ['dragover', 'dragleave', 'drop'].forEach(function (ev) {
        $('#image-fields').addEventListener(ev, function (e) {
            var card = e.target.closest && e.target.closest('[data-img]'); if (!card) return;
            e.preventDefault();
            card.classList.toggle('drop', ev === 'dragover');
            if (ev === 'drop' && e.dataTransfer.files[0]) handleImageFile(card, e.dataTransfer.files[0]);
        });
    });

    /* ───────────────────────── cores e fontes ───────────────────────── */
    var TONE_DEF = {
        branco: { name: 'Branco', bg: '#ffffff', text: '#111111', accent: '#ff6a00' },
        laranja: { name: 'Laranja', bg: '#f5a66a', text: '#1e0f05', accent: '#1e0f05' },
        preto: { name: 'Preto', bg: '#0a0a0a', text: '#f7f7f7', accent: '#ff6a00' },
        cinza: { name: 'Cinza', bg: '#c5c8cd', text: '#0f1114', accent: '#ff6a00' }
    };
    var GOOGLE_SANS = ['Inter', 'Manrope', 'DM Sans', 'Plus Jakarta Sans', 'Outfit', 'Poppins', 'Montserrat', 'Work Sans', 'Nunito Sans', 'Raleway', 'Lato', 'Open Sans', 'Roboto', 'Source Sans 3', 'Figtree', 'Sora'];
    var GOOGLE_SERIF = ['Playfair Display', 'DM Serif Display', 'Cormorant Garamond', 'Fraunces', 'Libre Baskerville', 'Lora', 'Merriweather', 'EB Garamond', 'Bodoni Moda', 'Spectral', 'Young Serif', 'Gloock'];
    function lum(hex) {
        var m = hex.replace('#', ''); if (m.length === 3) m = m.split('').map(function (c) { return c + c; }).join('');
        var rgb = [0, 2, 4].map(function (i) { var v = parseInt(m.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
        return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    }
    function contrast(a, b) { try { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); } catch (e) { return 0; } }
    function toneVal(k, f) { return ((S.draft.theme.tones[k] || {})[f]) || TONE_DEF[k][f]; }
    function loadFontInAdmin(slot) {
        var f = S.draft.fonts[slot]; if (!f || !f.name) return;
        if (f.source === 'google') {
            var href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(f.name).replace(/%20/g, '+') + '&display=swap';
            if (!$('link[href="' + href + '"]')) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); }
        } else if (f.source === 'upload' && f.url) {
            var id = 'ff-' + slot, st = document.getElementById(id) || document.head.appendChild(Object.assign(document.createElement('style'), { id: id }));
            st.textContent = '@font-face{font-family:"' + f.name + '";src:url("' + f.url + '")}';
        }
    }
    function fontFamily(slot) {
        var f = S.draft.fonts[slot];
        if (!f || !f.name || f.source === 'default') return slot === 'sans' ? 'var(--sans)' : 'var(--serif)';
        return '"' + f.name + '", ' + (slot === 'sans' ? 'sans-serif' : 'serif');
    }
    function renderLook() {
        var t = S.draft.theme;
        var tones = Object.keys(TONE_DEF).map(function (k) {
            var bg = toneVal(k, 'bg'), tx = toneVal(k, 'text'), c = contrast(bg, tx);
            var sw = function (f, label) {
                var v = toneVal(k, f), ch = (t.tones[k] || {})[f];
                return '<label class="sw">' + label + '<span class="sw-row"><input type="color" value="' + v + '" data-tone="' + k + '" data-f="' + f + '" /><input type="text" value="' + v + '" data-tone="' + k + '" data-f="' + f + '" maxlength="7" />' +
                    (ch ? '<button type="button" class="reset" style="display:inline-flex" data-tone-reset="' + k + '" data-f="' + f + '" title="Repor">' + ico('reset') + '</button>' : '') + '</span></label>';
            };
            return '<div class="tone"><div class="tone-head"><i style="background:' + bg + '"></i>' + TONE_DEF[k].name +
                '<span class="contrast ' + (c >= 4.5 ? 'ok' : 'bad') + '" title="Contraste entre o texto e o fundo">' + (c >= 4.5 ? 'Texto legível' : 'Pouco contraste') + ' · ' + c.toFixed(1) + ':1</span></div>' +
                '<div class="swatches">' + sw('bg', 'Fundo') + sw('text', 'Texto') + sw('accent', 'Destaque') + '</div></div>';
        }).join('');
        var fontBlock = function (slot, title, list) {
            var f = S.draft.fonts[slot] || { source: 'default', name: '' };
            var opts = '<option value="default"' + (f.source === 'default' || !f.name ? ' selected' : '') + '>Predefinida (Instrument ' + (slot === 'sans' ? 'Sans' : 'Serif') + ')</option>' +
                '<optgroup label="Google Fonts">' + list.map(function (n) { return '<option value="g:' + n + '"' + (f.source === 'google' && f.name === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</optgroup>' +
                '<option value="other"' + (f.source === 'google' && list.indexOf(f.name) < 0 && f.name ? ' selected' : '') + '>Outra do Google Fonts…</option>' +
                '<option value="upload"' + (f.source === 'upload' ? ' selected' : '') + '>Carregar ficheiro de fonte…</option>';
            var other = f.source === 'google' && list.indexOf(f.name) < 0 && f.name;
            return '<div class="font-pick"><div class="tone-head">' + ico('type') + title + '</div>' +
                '<label class="fld"><span>Fonte</span><select data-font="' + slot + '">' + opts + '</select></label>' +
                '<div class="row" data-font-other="' + slot + '"' + (other ? '' : ' hidden') + '><input class="inp" placeholder="Nome exato no Google Fonts, ex.: Syne" value="' + esc(other ? f.name : '') + '" /><button type="button" class="btn btn-soft">Usar</button></div>' +
                '<div class="row" data-font-up="' + slot + '"' + (f.source === 'upload' ? '' : ' hidden') + '><input class="inp" placeholder="Nome da fonte" value="' + esc(f.source === 'upload' ? f.name : '') + '" /><label class="btn btn-soft">' + ico('upload') + 'Ficheiro<input type="file" accept=".woff2,.woff,.ttf,.otf" hidden /></label></div>' +
                '<div class="font-sample" style="font-family:' + esc(fontFamily(slot)) + '"><div class="big">A casa inteira, remodelada</div><div class="small">Casas de banho, cozinhas, pintura e pladur em todo o país. 0123456789</div></div></div>';
        };
        $('#look').innerHTML =
            '<div class="card"><div class="card-head"><div><h2>Cores do site</h2><p>O visitante escolhe entre estas quatro cores no botão do rolo. Aqui define cada uma.</p></div></div><div class="tones">' + tones + '</div>' +
            '<label class="fld" style="margin-top:16px"><span>Cor com que o site abre</span><select id="default-tone"><option value="">Branco (predefinido)</option>' +
            Object.keys(TONE_DEF).filter(function (k) { return k !== 'branco'; }).map(function (k) { return '<option value="' + k + '"' + (t.defaultTone === k ? ' selected' : '') + '>' + TONE_DEF[k].name + '</option>'; }).join('') + '</select></label></div>' +
            '<div class="card"><div class="card-head"><div><h2>Fontes</h2><p>Escolha uma fonte do Google Fonts ou carregue a sua.</p></div></div><div class="stack">' +
            fontBlock('serif', 'Títulos', GOOGLE_SERIF) + fontBlock('sans', 'Texto e botões', GOOGLE_SANS) + '</div></div>';
        loadFontInAdmin('sans'); loadFontInAdmin('serif');
    }
    function setTone(k, f, v) {
        if (!/^#[0-9a-f]{6}$/i.test(v)) return;
        S.draft.theme.tones[k] = S.draft.theme.tones[k] || {};
        if (v.toLowerCase() === TONE_DEF[k][f].toLowerCase()) delete S.draft.theme.tones[k][f]; else S.draft.theme.tones[k][f] = v;
        if (!Object.keys(S.draft.theme.tones[k]).length) delete S.draft.theme.tones[k];
        changed();
    }
    var lookRender = debounce(function () { var y = window.scrollY; renderLook(); window.scrollTo(0, y); }, 500);
    $('#look').addEventListener('input', function (e) {
        var el = e.target;
        if (el.hasAttribute('data-tone')) {
            var k = el.getAttribute('data-tone'), f = el.getAttribute('data-f'), v = el.value.trim();
            if (el.type === 'text' && v && v[0] !== '#') v = '#' + v;
            var twin = $('input[data-tone="' + k + '"][data-f="' + f + '"][type="' + (el.type === 'color' ? 'text' : 'color') + '"]', $('#look'));
            if (/^#[0-9a-f]{6}$/i.test(v)) { if (twin) twin.value = v; setTone(k, f, v); lookRender(); }
        }
    });
    $('#look').addEventListener('change', function (e) {
        var el = e.target;
        if (el.id === 'default-tone') { S.draft.theme.defaultTone = el.value; changed(); return; }
        if (el.hasAttribute('data-font')) {
            var slot = el.getAttribute('data-font'), v = el.value;
            $('[data-font-other="' + slot + '"]').hidden = v !== 'other';
            $('[data-font-up="' + slot + '"]').hidden = v !== 'upload';
            if (v === 'default') delete S.draft.fonts[slot];
            else if (v.indexOf('g:') === 0) S.draft.fonts[slot] = { source: 'google', name: v.slice(2), url: '' };
            else return;
            changed(); renderLook();
        }
        if (el.type === 'file' && el.closest('[data-font-up]')) {
            var box = el.closest('[data-font-up]'), slot2 = box.getAttribute('data-font-up'), file = el.files[0];
            if (!file) return;
            var name = $('input.inp', box).value.trim() || file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ');
            upload(file, 'font').then(function (r) {
                S.draft.fonts[slot2] = { source: 'upload', name: name, url: r.url };
                changed(); renderLook(); toast('Fonte carregada', name);
            }).catch(function (err) { toast('Não foi possível carregar a fonte', err.message, { err: true }); });
        }
    });
    $('#look').addEventListener('click', function (e) {
        var r = e.target.closest('[data-tone-reset]');
        if (r) { setTone(r.getAttribute('data-tone-reset'), r.getAttribute('data-f'), TONE_DEF[r.getAttribute('data-tone-reset')][r.getAttribute('data-f')]); renderLook(); return; }
        var use = e.target.closest('[data-font-other] .btn');
        if (use) {
            var box = use.closest('[data-font-other]'), name = $('input', box).value.trim();
            if (!name) return;
            S.draft.fonts[box.getAttribute('data-font-other')] = { source: 'google', name: name, url: '' };
            changed(); renderLook();
        }
    });

    /* ───────────────────────── contactos e google ───────────────────────── */
    var CONTACT_DEF = [
        ['phone', 'Telefone', '+351 911 103 256', 'Aparece no menu, no contacto e no rodapé.'],
        ['email', 'Email', 'geral@eajremodelacoes.com', 'Também é o email usado quando o formulário não consegue enviar.'],
        ['address', 'Morada', 'Rua 2, 31, 2440-474 Batalha', ''],
        ['nif', 'NIF da empresa', '', 'Aparece nos orçamentos.'],
        ['instagram', 'Instagram (endereço)', 'https://www.instagram.com/eaj_remodelacoes', ''],
        ['instagramHandle', 'Instagram (nome)', '@eaj_remodelacoes', ''],
        ['facebook', 'Facebook (endereço)', 'https://www.facebook.com/EAJRemodelacoes', '']
    ];
    function renderContacts() {
        var c = S.draft.contacts;
        $('#contact-form').innerHTML =
            '<div class="card"><div class="card-head"><div><h2>Contactos da empresa</h2><p>Mudam em todos os sítios do site ao mesmo tempo.</p></div></div><div class="stack">' +
            CONTACT_DEF.map(function (d) {
                return '<label class="fld"><span>' + d[1] + (d[3] ? '<small>' + esc(d[3]) + '</small>' : '') + '</span><input data-contact="' + d[0] + '" value="' + esc(c[d[0]] || '') + '" placeholder="' + esc(d[2]) + '" /></label>';
            }).join('') + '</div></div>' +
            '<div class="card"><div class="card-head"><div><h2>No Google</h2><p>Título e descrição que aparecem nos resultados de pesquisa.</p></div></div><div class="stack">' +
            '<label class="fld"><span>Título da página<small id="seo-t-n"></small></span><input data-seo="title" maxlength="120" value="' + esc(S.draft.seo.title) + '" placeholder="' + esc(S.fields.seo.title) + '" /></label>' +
            '<label class="fld"><span>Descrição<small id="seo-d-n"></small></span><textarea data-seo="description" maxlength="320" rows="4" placeholder="' + esc(S.fields.seo.description) + '">' + esc(S.draft.seo.description) + '</textarea></label>' +
            '<div class="font-sample" id="serp"></div></div></div>';
        serp();
    }
    function serp() {
        var t = S.draft.seo.title || S.fields.seo.title, d = S.draft.seo.description || S.fields.seo.description;
        $('#seo-t-n').textContent = t.length + ' / 60 recomendados';
        $('#seo-d-n').textContent = d.length + ' / 155 recomendados';
        $('#serp').innerHTML = '<div style="font-size:12px;color:#4d5156">eajremodelacoes.com</div><div style="font-size:19px;color:#1a0dab;line-height:1.3;margin:2px 0">' + esc(t.length > 62 ? t.slice(0, 60) + '…' : t) + '</div><div style="font-size:13px;color:#4d5156">' + esc(d.length > 158 ? d.slice(0, 155) + '…' : d) + '</div>';
    }
    $('#contact-form').addEventListener('input', function (e) {
        var k = e.target.getAttribute('data-contact'), s = e.target.getAttribute('data-seo');
        if (k) { var v = e.target.value.trim(); if (v) S.draft.contacts[k] = v; else delete S.draft.contacts[k]; changed(); }
        if (s) { S.draft.seo[s] = e.target.value; serp(); changed(); }
    });

    /* ───────────────────────── avaliações ───────────────────────── */
    var G_DEFAULT = 'https://www.google.com/search?q=EAJ+-+Remodela%C3%A7%C3%B5es+Cr%C3%ADticas&hl=pt-PT';
    function renderReviews() {
        $('#g-reviews').value = S.draft.contacts.googleReviews || '';
        var R = S.draft.reviews;
        $('#reviews').innerHTML = R.length ? R.map(function (r, i) {
            return '<div class="card" data-rev="' + i + '"><div class="card-head"><h2>Avaliação ' + (i + 1) + '</h2><div class="row" style="flex:0 0 auto">' +
                '<button type="button" class="icon-btn" data-rev-move="-1" aria-label="Subir"' + (i === 0 ? ' disabled' : '') + '>' + ico('up') + '</button>' +
                '<button type="button" class="icon-btn" data-rev-move="1" aria-label="Descer"' + (i === R.length - 1 ? ' disabled' : '') + '>' + ico('down') + '</button>' +
                '<button type="button" class="btn btn-danger btn-sm" data-rev-del>' + ico('trash') + 'Remover</button></div></div>' +
                '<div class="stack"><div class="grid-2" style="gap:12px"><label class="fld"><span>Nome no Google</span><input data-f="nome" value="' + esc(r.nome) + '" /></label>' +
                '<label class="fld"><span>Estrelas</span><select data-f="estrelas">' + [5, 4, 3, 2, 1].map(function (n) { return '<option value="' + n + '"' + (Number(r.estrelas) === n ? ' selected' : '') + '>' + n + ' ' + (n === 1 ? 'estrela' : 'estrelas') + '</option>'; }).join('') + '</select></label>' +
                '<label class="fld"><span>Localidade<small>opcional</small></span><input data-f="local" value="' + esc(r.local) + '" placeholder="ex.: Batalha" /></label>' +
                '<label class="fld"><span>Quando<small>como aparece no Google</small></span><input data-f="data" value="' + esc(r.data) + '" placeholder="ex.: há 2 semanas" /></label>' +
                '<label class="fld"><span>Onde foi publicada</span><input data-f="fonte" value="' + esc(r.fonte || 'Google') + '" placeholder="Google" /></label>' +
                '<label class="fld"><span>Link<small>opcional; vazio abre o Google</small></span><input data-f="link" value="' + esc(r.link || '') + '" placeholder="https://…" /></label></div>' +
                '<label class="fld"><span>Texto da avaliação</span><textarea data-f="texto" rows="3">' + esc(r.texto) + '</textarea></label></div></div>';
        }).join('') : '<div class="card empty-state">Ainda não há avaliações. Enquanto estiver vazio, o site mostra um convite para ver as avaliações no Google.</div>';
    }
    $('#g-reviews').addEventListener('input', function (e) {
        var v = e.target.value.trim();
        if (v) S.draft.contacts.googleReviews = v; else delete S.draft.contacts.googleReviews;
        changed();
    });
    $('#add-review').addEventListener('click', function () {
        S.draft.reviews.push({ nome: '', local: '', data: '', estrelas: 5, texto: '', fonte: 'Google', link: '' });
        renderReviews(); changed();
        var last = $$('#reviews [data-rev]').pop(); if (last) { last.scrollIntoView({ behavior: 'smooth', block: 'center' }); $('input', last).focus(); }
    });
    $('#reviews').addEventListener('input', function (e) {
        var card = e.target.closest('[data-rev]'), f = e.target.getAttribute('data-f'); if (!card || !f) return;
        S.draft.reviews[+card.getAttribute('data-rev')][f] = f === 'estrelas' ? Number(e.target.value) : e.target.value;
        changed();
    });
    $('#reviews').addEventListener('change', function (e) { if (e.target.getAttribute('data-f') === 'estrelas') { var card = e.target.closest('[data-rev]'); S.draft.reviews[+card.getAttribute('data-rev')].estrelas = Number(e.target.value); changed(); } });
    $('#reviews').addEventListener('click', function (e) {
        var card = e.target.closest('[data-rev]'); if (!card) return;
        var i = +card.getAttribute('data-rev'), R = S.draft.reviews;
        if (e.target.closest('[data-rev-del]')) { if (!confirm('Remover esta avaliação?')) return; R.splice(i, 1); renderReviews(); changed(); return; }
        var mv = e.target.closest('[data-rev-move]');
        if (mv) { var j = i + Number(mv.getAttribute('data-rev-move')); if (j < 0 || j >= R.length) return; var t = R[i]; R[i] = R[j]; R[j] = t; renderReviews(); changed(); }
    });

    /* ───────────────────────── casa 3d ───────────────────────── */
    var ROOM_NAME = { sala: 'Sala principal', cozinha: 'Cozinha gourmet', escada: 'Escadaria', banho: 'Casa de banho social', suite: 'Suíte principal', banhosuite: 'Casa de banho da suíte', quarto2: 'Segundo quarto', quarto3: 'Terceiro quarto', jardim: 'Exterior e jardim' };
    var ROOM_LISTS = [['f', 'Acabamentos'], ['m', 'Materiais'], ['e', 'Equipamentos'], ['x', 'Tecnologia inteligente'], ['w', 'Trabalhos da EAJ']];
    function renderRooms() {
        $('#rooms').innerHTML = Object.keys(ROOM_NAME).map(function (k) {
            var d = S.roomDefaults[k] || { t: '', d: '' }, o = S.draft.rooms[k] || {};
            return '<div class="card"><div class="card-head"><h2>' + ROOM_NAME[k] + '</h2></div><div class="stack">' +
                '<label class="fld"><span>Título</span><input data-room="' + k + '" data-f="t" value="' + esc(o.t || '') + '" placeholder="' + esc(d.t || '') + '" /></label>' +
                '<label class="fld"><span>Descrição</span><textarea data-room="' + k + '" data-f="d" rows="3" placeholder="' + esc(d.d || '') + '">' + esc(o.d || '') + '</textarea></label>' +
                ROOM_LISTS.map(function (l) {
                    return '<label class="fld"><span>' + l[1] + '<small>separados por vírgulas</small></span><input data-room="' + k + '" data-f="' + l[0] + '" value="' + esc((o[l[0]] || []).join(', ')) + '" placeholder="' + esc((d[l[0]] || []).join(', ')) + '" /></label>';
                }).join('') +
                '</div></div>';
        }).join('');
    }
    $('#rooms').addEventListener('input', function (e) {
        var k = e.target.getAttribute('data-room'), f = e.target.getAttribute('data-f'); if (!k) return;
        var r = S.draft.rooms[k] = S.draft.rooms[k] || {}, v = e.target.value;
        if (f !== 't' && f !== 'd') { var arr = v.split(',').map(function (x) { return x.trim(); }).filter(Boolean); if (arr.length) r[f] = arr; else delete r[f]; }
        else if (v.trim()) r[f] = v; else delete r[f];
        if (!Object.keys(r).length) delete S.draft.rooms[k];
        changed();
    });


    /* ───────────────────────── visita 360 ───────────────────────── */
    function renderTour() {
        var box = $('#tour-scenes'); if (!box) return;
        var SC = S.tourScenes || {}, D = S.draft.tour.scenes;
        box.innerHTML = Object.keys(SC).map(function (id) {
            var d = SC[id], o = D[id] || {}, src = o.src || d.src || '', type = o.type || d.type || '360';
            var pic = src ? '<img src="' + esc(src.indexOf('/api/') === 0 ? src : '/' + src.replace(/^\//, '')) + '" alt="" />' : '<span>Sem imagem</span>';
            return '<div class="card" data-scene="' + id + '"><div class="card-head"><h2>' + esc(d.t) + '</h2>' + (src ? '<span class="chip st-ganho">Pronta</span>' : '<span class="chip">Por carregar</span>') + '</div><div class="stack">' +
                '<div class="tour-pic">' + pic + '</div>' +
                '<div class="row"><label class="btn btn-soft btn-sm">' + ico('upload') + (src ? 'Trocar imagem' : 'Carregar imagem') + '<input type="file" accept="image/jpeg,image/png,image/webp" hidden data-tour-file /></label>' +
                (o.src ? '<button type="button" class="btn btn-ghost btn-sm" data-tour-clear>Remover</button>' : '') + '</div>' +
                '<label class="fld"><span>Tipo de imagem</span><select data-tf="type"><option value="360"' + (type === '360' ? ' selected' : '') + '>Panorâmica 360° (2:1)</option><option value="flat"' + (type === 'flat' ? ' selected' : '') + '>Fotografia normal</option></select></label>' +
                '<label class="fld"><span>Título</span><input data-tf="t" value="' + esc(o.t || '') + '" placeholder="' + esc(d.t) + '" /></label>' +
                d.links.map(function (l, i) { var v = o.yaw && o.yaw[i] != null ? o.yaw[i] : ''; return '<label class="fld"><span>Direção do ponto «' + esc(l[2]) + '»<small>graus</small></span><input type="number" step="5" min="-180" max="360" data-tyaw="' + i + '" value="' + esc(v) + '" placeholder="' + l[1] + '" /></label>'; }).join('') +
                '</div></div>';
        }).join('');
    }
    (function () {
        var box = $('#tour-scenes'); if (!box) return;
        function sc(el) { var c = el.closest('[data-scene]'); var id = c.getAttribute('data-scene'); return S.draft.tour.scenes[id] = S.draft.tour.scenes[id] || {}; }
        function tidy(el) { var c = el.closest('[data-scene]'), id = c.getAttribute('data-scene'), o = S.draft.tour.scenes[id]; if (o && o.yaw && !o.yaw.some(function (x) { return x != null; })) delete o.yaw; if (o && !Object.keys(o).length) delete S.draft.tour.scenes[id]; }
        box.addEventListener('input', function (e) {
            var t = e.target, o = sc(t);
            if (t.hasAttribute('data-tf')) { var f = t.getAttribute('data-tf'); if (t.value.trim() && !(f === 'type' && t.value === '360')) o[f] = t.value.trim(); else delete o[f]; }
            else if (t.hasAttribute('data-tyaw')) { o.yaw = o.yaw || []; var i = +t.getAttribute('data-tyaw'); o.yaw[i] = t.value === '' ? null : Number(t.value); }
            tidy(t); changed();
        });
        box.addEventListener('change', function (e) {
            var t = e.target; if (!t.hasAttribute('data-tour-file')) return;
            var file = t.files && t.files[0]; if (!file) return;
            var card = t.closest('[data-scene]'); card.classList.add('is-busy');
            upload(file, 'pano').then(function (r) {
                var o = sc(t); o.src = r.url;
                var img = new Image(); img.onload = function () { if (Math.abs(img.naturalWidth / img.naturalHeight - 2) > 0.15 && !o.type) o.type = 'flat'; renderTour(); changed(); }; img.src = r.url;
                toast('Imagem carregada', 'Publique para a ver no site.');
            }).catch(function (err) { toast('Não foi possível carregar', err.message || '', { err: true }); }).then(function () { card.classList.remove('is-busy'); });
        });
        box.addEventListener('click', function (e) { var b = e.target.closest('[data-tour-clear]'); if (!b) return; var o = sc(b); delete o.src; tidy(b); renderTour(); changed(); });
    })();

    /* ───────────────────────── pedidos ───────────────────────── */
    var STATES = [['novo', 'Novo'], ['contactado', 'Contactado'], ['orcamento', 'Orçamento enviado'], ['ganho', 'Ganho'], ['perdido', 'Perdido']];
    var STATE_NAME = {}; STATES.forEach(function (s) { STATE_NAME[s[0]] = s[1]; });
    function chip(st) { return '<span class="chip st-' + st + '">' + (STATE_NAME[st] || st) + '</span>'; }

    function loadLeads() {
        return api('leads').then(function (r) {
            var leads = r.leads || [];
            var ids = leads.map(function (l) { return l.id; });
            if (!S.seen) { S.seen = ids.slice(); }
            var fresh = leads.filter(function (l) { return S.seen.indexOf(l.id) < 0; });
            S.seen = ids;
            try { localStorage.setItem('eaj-admin-seen', JSON.stringify(ids.slice(0, 500))); } catch (e) {}
            S.leads = leads;
            renderLeads(); renderBell(); renderDash(); renderOrcList();
            if (fresh.length) notify(fresh);
            if (S.openId) { var cur = leadById(S.openId); if (cur && !$('#drawer').contains(document.activeElement)) renderDrawer(cur); }
        }).catch(function (err) {
            if (err.status === 503) S.storageMissing = err.message;
            renderDash();
        });
    }
    function leadById(id) { return S.leads.filter(function (l) { return l.id === id; })[0]; }
    function notify(fresh) {
        ding();
        var b = $('#bell'); b.classList.remove('ring'); void b.offsetWidth; b.classList.add('ring');
        fresh.slice(0, 3).forEach(function (l) {
            toast('Novo pedido de ' + l.nome, l.servico + ' · ' + l.telefone, { lead: true, icon: 'inbox', onClick: function () { location.hash = '#pedido/' + l.id; } });
            if ('Notification' in window && Notification.permission === 'granted') {
                try {
                    var n = new Notification('Novo pedido de orçamento', { body: l.nome + ' · ' + l.servico, icon: '/assets/img/logo-eaj.png', tag: l.id });
                    n.onclick = function () { window.focus(); location.hash = '#pedido/' + l.id; n.close(); };
                } catch (e) {}
            }
        });
    }
    function unread() { return S.leads.filter(function (l) { return !l.lido; }); }
    function renderBell() {
        var u = unread();
        $('#bell-count').hidden = !u.length; $('#bell-count').textContent = u.length;
        $('#nav-count').hidden = !u.length; $('#nav-count').textContent = u.length;
        document.title = (u.length ? '(' + u.length + ') ' : '') + 'Painel · EAJ Remodelações';
        $('#bell-list').innerHTML = u.slice(0, 12).map(function (l) {
            return '<button type="button" class="bell-item" data-lead="' + l.id + '"><i></i><div><b>' + esc(l.nome) + '</b><span>' + esc(l.servico) + '</span></div><time>' + ago(l.criadoEm) + '</time></button>';
        }).join('');
        var perm = $('#notif-perm');
        perm.hidden = !('Notification' in window) || Notification.permission !== 'default';
    }
    $('#bell').addEventListener('click', function (e) {
        e.stopPropagation();
        var p = $('#bell-pop'), open = p.hidden; p.hidden = !open; $('#bell').setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('.bell-wrap')) $('#bell-pop').hidden = true; });
    $('#bell-list').addEventListener('click', function (e) {
        var b = e.target.closest('[data-lead]'); if (!b) return;
        $('#bell-pop').hidden = true; location.hash = '#pedido/' + b.getAttribute('data-lead');
    });
    $('#notif-perm').addEventListener('click', function () {
        Notification.requestPermission().then(function (p) { renderBell(); if (p === 'granted') toast('Avisos ativados', 'Vai receber um aviso no computador a cada novo pedido.'); });
    });

    function renderLeads() {
        var counts = { todos: S.leads.length };
        STATES.forEach(function (s) { counts[s[0]] = S.leads.filter(function (l) { return l.estado === s[0]; }).length; });
        $('#lead-tabs').innerHTML = [['todos', 'Todos']].concat(STATES).map(function (s) {
            return '<button type="button" role="tab" class="tab' + (S.leadFilter === s[0] ? ' is-on' : '') + '" data-filter="' + s[0] + '">' + s[1] + ' <small>' + counts[s[0]] + '</small></button>';
        }).join('');
        var q = S.leadQuery.toLowerCase();
        var list = S.leads.filter(function (l) {
            if (S.leadFilter !== 'todos' && l.estado !== S.leadFilter) return false;
            if (!q) return true;
            return [l.nome, l.telefone, l.email, l.servico, l.mensagem].join(' ').toLowerCase().indexOf(q) >= 0;
        });
        S.sel = S.sel || new Set();
        var ids = list.map(function (l) { return l.id; });
        S.sel.forEach(function (id) { if (!leadById(id)) S.sel.delete(id); });
        var allOn = ids.length && ids.every(function (id) { return S.sel.has(id); });
        var bar = '<div class="lead-bar"><label class="lead-check"><input type="checkbox" data-sel-all' + (allOn ? ' checked' : '') + (ids.length ? '' : ' disabled') + ' /><span>Selecionar todos</span></label>' +
            (S.sel.size ? '<span class="lead-count">' + S.sel.size + (S.sel.size === 1 ? ' selecionado' : ' selecionados') + '</span><button type="button" class="btn btn-danger btn-sm" data-del-sel>' + ico('trash') + 'Excluir selecionados</button>' : '') + '</div>';
        $('#lead-list').innerHTML = (list.length ? bar : '') + list.map(function (l) {
            return '<div role="button" tabindex="0" class="lead' + (l.lido ? '' : ' is-unread') + (l.id === S.openId ? ' is-active' : '') + (S.sel.has(l.id) ? ' is-sel' : '') + '" data-lead="' + l.id + '">' +
                '<label class="lead-check" data-stop><input type="checkbox" data-sel="' + l.id + '"' + (S.sel.has(l.id) ? ' checked' : '') + ' aria-label="Selecionar ' + esc(l.nome) + '" /></label><i></i>' +
                '<span><span class="l-name">' + esc(l.nome) + (l.fotos && l.fotos.length ? ' <span class="ph-count">' + ico('image') + l.fotos.length + '</span>' : '') + '</span><span class="l-sub">' + esc((l.mensagem || 'Sem descrição').replace(/\s+/g, ' ')) + '</span></span>' +
                '<span class="l-col-3"><span class="l-name" style="font-weight:500">' + esc(l.servico) + '</span><span class="l-sub">' + esc(l.canal === 'assistente' ? 'Assistente do site' : (l.origem && l.origem.cidade ? l.origem.cidade : '')) + '</span></span>' +
                '<span class="l-col-4 num"><span class="l-name" style="font-weight:400">' + esc(l.telefone) + '</span><span class="l-sub">' + esc(l.email || '') + '</span></span>' +
                chip(l.estado) + '<span class="l-time">' + ago(l.criadoEm) + '</span>' +
                '<button type="button" class="lead-del" data-del="' + l.id + '" aria-label="Excluir pedido de ' + esc(l.nome) + '" title="Excluir">' + ico('trash') + '</button></div>';
        }).join('');
    }
    function deleteLeads(ids) {
        return Promise.all(ids.map(function (id) { return api('leads?id=' + encodeURIComponent(id), { method: 'DELETE' }).then(function () { return id; }).catch(function () { return null; }); }))
            .then(function (done) {
                done = done.filter(Boolean);
                S.leads = S.leads.filter(function (x) { return done.indexOf(x.id) < 0; });
                done.forEach(function (id) { S.sel.delete(id); });
                if (S.openId && done.indexOf(S.openId) >= 0) closeLead();
                renderLeads(); renderBell(); renderDash();
                if (done.length) toast(done.length === 1 ? 'Pedido excluído' : done.length + ' pedidos excluídos');
                if (done.length < ids.length) toast('Alguns pedidos não foram excluídos', 'Tente de novo.', { err: true });
            });
    }
    $('#lead-tabs').addEventListener('click', function (e) { var b = e.target.closest('[data-filter]'); if (!b) return; S.leadFilter = b.getAttribute('data-filter'); renderLeads(); });
    $('#lead-q').addEventListener('input', function (e) { S.leadQuery = e.target.value; renderLeads(); });
    $('#lead-list').addEventListener('click', function (e) {
        var del = e.target.closest('[data-del]');
        if (del) {
            e.stopPropagation();
            var l = leadById(del.getAttribute('data-del'));
            if (l && confirm('Excluir o pedido de ' + l.nome + '? Não é possível desfazer.')) deleteLeads([l.id]);
            return;
        }
        if (e.target.closest('[data-del-sel]')) {
            var ids = Array.from(S.sel);
            if (ids.length && confirm('Excluir ' + ids.length + (ids.length === 1 ? ' pedido' : ' pedidos') + '? Não é possível desfazer.')) deleteLeads(ids);
            return;
        }
        if (e.target.closest('[data-stop], .lead-bar')) return;
        var b = e.target.closest('[data-lead]'); if (b) location.hash = '#pedido/' + b.getAttribute('data-lead');
    });
    $('#lead-list').addEventListener('change', function (e) {
        var t = e.target;
        if (t.hasAttribute('data-sel')) { if (t.checked) S.sel.add(t.getAttribute('data-sel')); else S.sel.delete(t.getAttribute('data-sel')); renderLeads(); }
        if (t.hasAttribute('data-sel-all')) { $$('[data-sel]', $('#lead-list')).forEach(function (c) { if (t.checked) S.sel.add(c.getAttribute('data-sel')); else S.sel.delete(c.getAttribute('data-sel')); }); renderLeads(); }
    });
    $('#lead-list').addEventListener('keydown', function (e) {
        if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.lead')) { e.preventDefault(); location.hash = '#pedido/' + e.target.getAttribute('data-lead'); }
    });
    $('#dash-leads').addEventListener('click', function (e) { var b = e.target.closest('[data-lead]'); if (b) location.hash = '#pedido/' + b.getAttribute('data-lead'); });

    function patchLead(id, body) {
        return api('leads?id=' + encodeURIComponent(id), { method: 'PATCH', body: body }).then(function (l) {
            S.leads = S.leads.map(function (x) { return x.id === id ? l : x; });
            renderLeads(); renderBell(); renderDash();
            return l;
        });
    }

    /* quadro lateral */
    function openLead(id) {
        var l = leadById(id);
        if (!l) {
            if (!S.leadsTried) { S.leadsTried = true; loadLeads().then(function () { if (leadById(id)) openLead(id); }); }
            return;
        }
        S.openId = id; S.tone = l.estado === 'orcamento' ? 'seguimento' : 'formal';
        renderDrawer(l);
        $('#drawer-bg').hidden = false;
        requestAnimationFrame(function () { $('#drawer').classList.add('is-open'); $('#drawer').setAttribute('aria-hidden', 'false'); });
        renderLeads();
        if (!l.lido) patchLead(id, { lido: true }).then(function (x) { if (S.openId === id) renderDrawer(x); }).catch(function () {});
    }
    function closeLead() {
        S.openId = null;
        $('#drawer').classList.remove('is-open'); $('#drawer').setAttribute('aria-hidden', 'true');
        setTimeout(function () { $('#drawer-bg').hidden = true; }, 300);
        renderLeads();
        if (/^#pedido\//.test(location.hash)) history.replaceState(null, '', '#pedidos');
    }
    $('#drawer-bg').addEventListener('click', closeLead);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.openId) closeLead(); });

    function waNumber(t) {
        var d = String(t || '').replace(/\D/g, '');
        if (d.indexOf('00') === 0) d = d.slice(2);
        if (d.length === 9 && /^[29]/.test(d)) d = '351' + d;
        return d;
    }
    function renderDrawer(l) {
        var email = l.email, tel = l.telefone, wa = waNumber(tel);
        var o = l.origem || {};
        $('#drawer').innerHTML =
            '<div class="dr-head"><div><h2>' + esc(l.nome) + '</h2><p>' + ico('clock') + 'Recebido ' + ago(l.criadoEm) + ' · ' + fmtDate(l.criadoEm) + '</p></div>' +
            '<button type="button" class="icon-btn" data-close aria-label="Fechar">' + ico('x') + '</button></div>' +
            '<div class="dr-body">' +
            '<div class="dr-actions"><a href="tel:' + esc(tel.replace(/[^\d+]/g, '')) + '">' + ico('phone') + 'Ligar</a>' +
            '<a href="https://wa.me/' + wa + '" target="_blank" rel="noopener" class="' + (wa.length < 9 ? 'is-off' : '') + '" data-send="whatsapp-open">' + ico('wa') + 'WhatsApp</a>' +
            '<a href="' + (email ? 'mailto:' + esc(email) : '#') + '" class="' + (email ? '' : 'is-off') + '">' + ico('mail') + 'Email</a></div>' +
            '<div class="dr-sec"><h3>Estado</h3><div class="dr-state">' + STATES.map(function (s) { return '<button type="button" class="chip st-' + s[0] + (l.estado === s[0] ? ' is-on' : '') + '" data-state="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div></div>' +
            '<div class="dr-sec"><h3>Mensagem do cliente</h3><div class="dr-msg' + (l.mensagem ? '' : ' empty') + '">' + esc(l.mensagem || 'O cliente não escreveu descrição.') + '</div></div>' +
            (l.fotos && l.fotos.length ? '<div class="dr-sec"><h3>Fotografias do cliente</h3><div class="photos" data-photos>' + l.fotos.map(function (p) { return '<a class="ph" data-ph="' + esc(p) + '" href="#" aria-label="Abrir fotografia"><span>A carregar…</span></a>'; }).join('') + '</div></div>' : '') +
            (l.analiseIA ? '<div class="dr-sec"><h3>Análise preliminar da IA</h3><div class="ai-box"><p>' + esc(l.analiseIA) + '</p><small>Gerada automaticamente a partir das fotografias. Confirme na visita antes de orçamentar.</small></div></div>' : '') +
            (l.conversa && l.conversa.length ? '<div class="dr-sec"><h3>Conversa com o assistente do site</h3><div class="convo">' + l.conversa.map(function (m) { return '<p class="' + (m.role === 'user' ? 'c-user' : 'c-bot') + '"><b>' + (m.role === 'user' ? esc(l.nome.split(' ')[0] || 'Cliente') : 'Assistente') + '</b>' + esc(m.content) + '</p>'; }).join('') + '</div></div>' : '') +
            '<div class="dr-sec"><h3>' + (l.canal === 'assistente' ? 'Dados recolhidos pelo assistente' : 'Dados do formulário') + '</h3><dl class="dl">' +
            '<dt>Origem</dt><dd>' + (l.canal === 'assistente' ? 'Assistente do site (chat)' : 'Formulário do site') + '</dd>' +
            '<dt>Nome</dt><dd>' + esc(l.nome) + '</dd>' +
            '<dt>Telefone</dt><dd class="num"><a href="tel:' + esc(tel.replace(/[^\d+]/g, '')) + '">' + esc(tel) + '</a></dd>' +
            '<dt>Email</dt><dd>' + (email ? '<a href="mailto:' + esc(email) + '">' + esc(email) + '</a>' : '—') + '</dd>' +
            '<dt>Tipo de obra</dt><dd>' + esc(l.servico) + '</dd>' +
            '<dt>Recebido em</dt><dd>' + fmtDate(l.criadoEm) + '</dd>' +
            (o.cidade || o.pais ? '<dt>Localização</dt><dd>' + esc([o.cidade, o.pais].filter(Boolean).join(', ')) + ' <small style="color:var(--muted)">(aproximada)</small></dd>' : '') +
            '<dt>Dispositivo</dt><dd>' + esc(device(o.navegador)) + '</dd>' +
            '<dt>Referência</dt><dd class="num" style="color:var(--muted)">' + esc(l.id) + '</dd>' +
            '</dl></div>' +
            '<div class="orc-cta"><div><b>' + (l.orcamento ? 'Orçamento ' + esc(l.orcamento.numero) : 'Orçamento') + '</b><span>' + (l.orcamento ? esc(ORC_STATE[l.orcamento.estado] || '') + ' · ' + eur(orcTotals(l.orcamento).total) : 'A IA analisa o pedido' + (l.fotos && l.fotos.length ? ' e as fotografias' : '') + ' e prepara uma proposta com preços.') + '</span></div>' +
            '<button type="button" class="btn btn-accent btn-sm" data-orc>' + ico(l.orcamento ? 'calc' : 'sparkle') + (l.orcamento ? 'Abrir orçamento' : 'Criar orçamento com IA') + '</button></div>' +
            '<div class="approach"><div class="ap-head"><b>' + ico('sparkle') + 'Abordagem ao cliente</b></div>' +
            '<div class="ap-tones">' + TONES.map(function (t) { return '<button type="button" data-tone="' + t[0] + '" class="' + (S.tone === t[0] ? 'is-on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>' +
            '<div class="ap-body"><textarea class="inp" id="ap-text"></textarea><div class="ap-btns">' +
            '<button type="button" class="btn btn-soft btn-sm" data-copy>' + ico('copy') + 'Copiar</button>' +
            '<a class="btn btn-accent btn-sm' + (email ? '' : ' is-off') + '" data-send="email" href="#">' + ico('mail') + 'Enviar por email</a>' +
            '<a class="btn btn-primary btn-sm' + (wa.length < 9 ? ' is-off' : '') + '" data-send="whatsapp" href="#" target="_blank" rel="noopener">' + ico('wa') + 'Enviar por WhatsApp</a>' +
            '</div></div></div>' +
            '<div class="dr-sec"><h3>Notas internas</h3><textarea class="inp" id="lead-notes" rows="3" placeholder="Visita marcada, medidas, valores, o que ficou combinado…">' + esc(l.notas || '') + '</textarea></div>' +
            '<div class="dr-sec"><h3>Histórico</h3><ul class="timeline">' + (l.historico || []).slice().reverse().map(function (h) { return '<li><div>' + esc(h.acao) + '<time>' + fmtDate(h.em) + '</time></div></li>'; }).join('') + '</ul></div>' +
            '</div>' +
            '<div class="dr-foot"><button type="button" class="btn btn-danger btn-sm" data-del>' + ico('trash') + 'Excluir pedido</button><button type="button" class="btn btn-ghost btn-sm" data-unread>Marcar como não lido</button></div>';
        $('#ap-text').value = approach(l, S.tone);
        loadPhotos();
    }
    /* as fotografias são privadas: pedem-se com a sessão e mostram-se como blob */
    var photoCache = {};
    function loadPhotos() {
        $$('[data-ph]', $('#drawer')).forEach(function (a) {
            var p = a.getAttribute('data-ph');
            function show(url) { a.innerHTML = '<img alt="" src="' + url + '">'; a.href = url; a.target = '_blank'; a.rel = 'noopener'; }
            if (photoCache[p]) return show(photoCache[p]);
            fetch('/api/lead-file?p=' + encodeURIComponent(p), { headers: { Authorization: 'Bearer ' + S.token } })
                .then(function (r) { if (!r.ok) throw 0; return r.blob(); })
                .then(function (b) { photoCache[p] = URL.createObjectURL(b); show(photoCache[p]); })
                .catch(function () { a.innerHTML = '<span>Indisponível</span>'; });
        });
    }
    function device(ua) {
        ua = ua || '';
        var os = /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '—';
        var br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '';
        return os + (br ? ' · ' + br : '');
    }
    var saveNotes = debounce(function (id, v) { patchLead(id, { notas: v }).then(function () { toast('Notas guardadas'); }).catch(function (e) { toast('Notas não guardadas', e.message, { err: true }); }); }, 900);
    $('#drawer').addEventListener('input', function (e) { if (e.target.id === 'lead-notes' && S.openId) saveNotes(S.openId, e.target.value); });
    $('#drawer').addEventListener('click', function (e) {
        var l = leadById(S.openId); if (!l) return;
        if (e.target.closest('[data-close]')) return closeLead();
        if (e.target.closest('[data-orc]')) { openQuote(l.id, !l.orcamento); return; }
        var st = e.target.closest('[data-state]');
        if (st) { patchLead(l.id, { estado: st.getAttribute('data-state') }).then(renderDrawer); return; }
        var tn = e.target.closest('[data-tone]');
        if (tn) { S.tone = tn.getAttribute('data-tone'); $$('[data-tone]', $('#drawer')).forEach(function (b) { b.classList.toggle('is-on', b === tn); }); $('#ap-text').value = approach(l, S.tone); return; }
        if (e.target.closest('[data-copy]')) {
            navigator.clipboard.writeText($('#ap-text').value).then(function () { toast('Texto copiado'); }, function () { $('#ap-text').select(); document.execCommand('copy'); toast('Texto copiado'); });
            return;
        }
        var sd = e.target.closest('[data-send]');
        if (sd && sd.getAttribute('data-send') !== 'whatsapp-open') {
            e.preventDefault();
            var text = $('#ap-text').value, kind = sd.getAttribute('data-send');
            if (kind === 'email') {
                location.href = 'mailto:' + l.email + '?subject=' + encodeURIComponent(subjectFor(l)) + '&body=' + encodeURIComponent(text);
            } else {
                window.open('https://wa.me/' + waNumber(l.telefone) + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
            }
            var body = { registo: 'Abordagem enviada por ' + (kind === 'email' ? 'email' : 'WhatsApp') + ' (' + (TONES.filter(function (t) { return t[0] === S.tone; })[0] || [0, ''])[1].toLowerCase() + ')' };
            if (l.estado === 'novo') body.estado = 'contactado';
            patchLead(l.id, body).then(renderDrawer);
            return;
        }
        if (e.target.closest('[data-unread]')) { patchLead(l.id, { lido: false }).then(function () { closeLead(); toast('Marcado como não lido'); }); return; }
        if (e.target.closest('[data-del]')) {
            if (!confirm('Apagar o pedido de ' + l.nome + '? Não é possível desfazer.')) return;
            api('leads?id=' + encodeURIComponent(l.id), { method: 'DELETE' }).then(function () {
                S.leads = S.leads.filter(function (x) { return x.id !== l.id; });
                closeLead(); renderLeads(); renderBell(); renderDash(); toast('Pedido apagado');
            }).catch(function (err) { toast('Não foi possível apagar', err.message, { err: true }); });
        }
    });

    /* ───────────────────────── abordagem (modelos) ───────────────────────── */
    var TONES = [['formal', 'Primeiro contacto'], ['proximo', 'Mais próximo'], ['whatsapp', 'WhatsApp curto'], ['seguimento', 'Seguimento do orçamento'], ['ia', 'Prompt para IA']];
    var SVC_PHRASE = { 'Remodelação geral': 'uma remodelação geral', 'Casa de banho': 'a casa de banho', 'Cozinha': 'a cozinha', 'Pintura e pladur': 'os trabalhos de pintura e pladur', 'Pintura': 'os trabalhos de pintura', 'Instalação elétrica': 'a instalação elétrica', 'Canalização': 'os trabalhos de canalização', 'Carpintaria': 'os trabalhos de carpintaria', 'Alvenaria': 'os trabalhos de alvenaria' };
    var SVC_LINE = {
        'Remodelação geral': 'Numa remodelação completa coordenamos todas as frentes, da demolição aos acabamentos, com uma só equipa e um único responsável.',
        'Casa de banho': 'Numa casa de banho tratamos de tudo: canalização, eletricidade, revestimentos, louças e base de duche ou banheira, sem ter de juntar vários empreiteiros.',
        'Cozinha': 'Na cozinha tratamos dos pontos de água e eletricidade, revestimentos e montagem dos móveis, para que a obra fique fechada num só prazo.',
        'Pintura e pladur': 'Em pintura e pladur preparamos bem as superfícies antes de pintar e fazemos paredes, divisórias e tetos falsos com acabamento limpo.',
        'Instalação elétrica': 'Na parte elétrica tratamos do quadro, tomadas e iluminação, sempre com certificação.',
        'Canalização': 'Em canalização resolvemos fugas, substituímos tubagens e fazemos novas instalações de água e esgotos.',
        'Carpintaria': 'Em carpintaria fazemos roupeiros, portas e móveis por medida, ajustados ao seu espaço.',
        'Alvenaria': 'Em alvenaria tratamos de paredes, reboco, pavimentos e pequenas reconstruções.'
    };
    function nextWeekdays(n) {
        var out = [], d = new Date();
        while (out.length < n) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0 && d.getDay() !== 6) out.push(WEEKDAYS[d.getDay()]); }
        return out;
    }
    function contactsNow() {
        var c = {}; CONTACT_DEF.forEach(function (d) { c[d[0]] = S.published.contacts[d[0]] || d[2]; }); return c;
    }
    function subjectFor(l) { return 'Pedido de orçamento' + (l.servico && l.servico !== 'Por definir' ? ' · ' + l.servico : '') + ' | EAJ Remodelações'; }
    function approach(l, tone) {
        var first = (l.nome || '').trim().split(/\s+/)[0] || '';
        var h = new Date().getHours(), greet = h < 12 ? 'Bom dia' : h < 20 ? 'Boa tarde' : 'Boa noite';
        var svc = SVC_PHRASE[l.servico] || 'a sua obra', line = SVC_LINE[l.servico] || '';
        var days = nextWeekdays(2), c = contactsNow();
        var msg = (l.mensagem || '').replace(/\s+/g, ' ').trim();
        var excerpt = msg ? (msg.length > 140 ? msg.slice(0, 137).replace(/\s+\S*$/, '') + '…' : msg.replace(/[.!?;,]+$/, '')) : '';
        var sig = 'Com os melhores cumprimentos,\nÉrica, Alexandre e Jéssica\nEAJ Remodelações\n' + c.phone + ' · ' + c.email;
        if (tone === 'formal') {
            return greet + ' ' + first + ',\n\n' +
                'Obrigado pelo seu pedido de orçamento para ' + svc + '.' + (excerpt ? ' Lemos com atenção o que nos descreveu: «' + excerpt + '».' : '') + '\n\n' +
                (line ? line + '\n\n' : '') +
                'Para lhe darmos um orçamento rigoroso, gostaríamos de visitar o espaço e tirar medidas. A visita não tem qualquer custo nem compromisso. ' +
                'Teria disponibilidade na ' + days[0] + ' ou na ' + days[1] + ', ao fim da tarde? Se preferir outro dia, diga-nos qual.\n\n' +
                'Ficamos a aguardar a sua resposta.\n\n' + sig;
        }
        if (tone === 'proximo') {
            return 'Olá ' + first + ',\n\n' +
                'Daqui é a equipa da EAJ Remodelações. Recebemos o seu pedido para ' + svc + ' e ficámos com vontade de ajudar.' + (excerpt ? ' Pelo que nos contou («' + excerpt + '»), parece-nos perfeitamente possível.' : '') + '\n\n' +
                'O próximo passo é simples: passamos aí, vemos o espaço consigo e saímos com tudo o que precisamos para o orçamento. Demora cerca de meia hora e não paga nada.\n\n' +
                'Dá-lhe jeito na ' + days[0] + ' ou na ' + days[1] + '? Também pode ligar-nos para o ' + c.phone + '.\n\nAté breve,\nÉrica, Alexandre e Jéssica\nEAJ Remodelações';
        }
        if (tone === 'whatsapp') {
            return 'Olá ' + first + ', fala a EAJ Remodelações. Recebemos o seu pedido para ' + svc + '. ' +
                'Podemos marcar uma visita gratuita para ver o espaço e preparar o orçamento? Temos disponibilidade na ' + days[0] + ' ou na ' + days[1] + ' ao fim da tarde. Qual lhe dá mais jeito?';
        }
        if (tone === 'seguimento') {
            return 'Olá ' + first + ',\n\n' +
                'Esperamos que esteja tudo bem. Há uns dias enviámos-lhe o orçamento para ' + svc + ' e queríamos saber se ficou com alguma dúvida.\n\n' +
                'Se for útil, podemos ajustar materiais, prazos ou fazer a obra por fases para caber no que tem em mente.\n\n' +
                'Quer que lhe liguemos 5 minutos para falarmos? Diga-nos a melhor hora.\n\n' + sig;
        }
        /* prompt para colar no ChatGPT ou no Claude */
        return 'Escreve, em português de Portugal, uma resposta a um pedido de orçamento recebido pelo site da EAJ Remodelações, ' +
            'uma empresa de remodelações com sede na Batalha que faz obras em todo o país, fundada em 2026 pelos irmãos Érica, Alexandre e Jéssica. ' +
            'Tom: profissional, próximo e confiante, sem exageros nem emojis. Objetivo: marcar uma visita gratuita ao local para preparar o orçamento. ' +
            'Propõe ' + days[0] + ' ou ' + days[1] + ' ao fim da tarde. Responde ao que o cliente escreveu e mostra que percebemos o pedido. Máximo 150 palavras. Inclui assinatura com ' + c.phone + ' e ' + c.email + '.\n\n' +
            'Dados do pedido:\n- Nome: ' + l.nome + '\n- Tipo de obra: ' + l.servico + '\n- Telefone: ' + l.telefone + '\n- Email: ' + (l.email || 'não indicou') + '\n- Recebido: ' + fmtDate(l.criadoEm) + '\n- Mensagem: ' + (msg || '(sem descrição)') +
            (l.notas ? '\n- Notas internas: ' + l.notas : '') + (l.analiseIA ? '\n- Análise preliminar das fotografias: ' + l.analiseIA : '');
    }


    /* ───────────────────────── gestor de orçamentos ───────────────────────── */
    var ORC_STATE = { rascunho: 'Rascunho', enviado: 'Enviado ao cliente', aceite: 'Aceite', recusado: 'Recusado' };
    function eur(v) { return (Math.round((v || 0) * 100) / 100).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' }); }
    function orcTotals(o) {
        var sub = (o.itens || []).reduce(function (a, i) { return a + (Number(i.quantidade) || 0) * (Number(i.preco) || 0); }, 0);
        var desc = sub * (Number(o.desconto) || 0) / 100, base = sub - desc, iva = base * (Number(o.iva) || 0) / 100;
        return { sub: sub, desc: desc, base: base, iva: iva, total: base + iva };
    }
    function renderOrcList() {
        var box = $('#orc-list'); if (!box) return;
        var L = S.leads.filter(function (l) { return l.orcamento; });
        box.innerHTML = L.length ? '<div class="orc-row orc-headrow"><span>Número</span><span>Cliente</span><span>Obra</span><span>Total</span><span>Estado</span><span>Atualizado</span></div>' + L.map(function (l) {
            var o = l.orcamento;
            return '<button type="button" class="orc-row" data-orc-open="' + l.id + '"><span class="num"><b>' + esc(o.numero) + '</b></span><span>' + esc(l.nome) + '</span><span>' + esc(l.servico) + '</span><span class="num"><b>' + eur(orcTotals(o).total) + '</b></span><span><span class="chip orc-' + o.estado + '">' + ORC_STATE[o.estado] + '</span></span><span class="l-time">' + ago(o.atualizadoEm) + '</span></button>';
        }).join('') : '<div class="empty-state">Ainda não há orçamentos. Abra um pedido em <a class="link" href="#pedidos">Pedidos</a> e carregue em "Criar orçamento com IA".</div>';
    }
    document.addEventListener('click', function (e) { var b = e.target.closest('[data-orc-open]'); if (b) openQuote(b.getAttribute('data-orc-open'), false); });

    /* tabela de preços */
    function loadPrecos() {
        if (S.precos) return renderPrecos();
        api('quote?precos=1').then(function (r) { S.precos = r.precos; S.precosBase = r.base; renderPrecos(); }).catch(function (err) { $('#precos').innerHTML = '<p class="hint">' + esc(err.message) + '</p>'; });
    }
    function renderPrecos() {
        $('#precos').innerHTML = (S.precosBase ? '<div class="banner" style="margin-bottom:12px"><div><b>Valores de referência</b>Estes preços são uma base inicial. Ajuste-os aos preços da EAJ e carregue em Guardar tabela.</div></div>' : '') +
            '<div class="pr-row pr-head"><span>Trabalho</span><span>Unidade</span><span>Mín. (€)</span><span>Máx. (€)</span><span></span></div>' +
            S.precos.map(function (r, i) {
                return '<div class="pr-row" data-pr="' + i + '"><input class="inp" data-f="servico" value="' + esc(r.servico) + '" /><input class="inp" data-f="unidade" value="' + esc(r.unidade) + '" /><input class="inp num" data-f="min" inputmode="decimal" value="' + r.min + '" /><input class="inp num" data-f="max" inputmode="decimal" value="' + r.max + '" /><button type="button" class="lead-del" data-pr-del aria-label="Remover linha">' + ico('trash') + '</button></div>';
            }).join('');
    }
    $('#precos').addEventListener('input', function (e) { var row = e.target.closest('[data-pr]'); if (!row) return; var f = e.target.getAttribute('data-f'); S.precos[+row.getAttribute('data-pr')][f] = f === 'min' || f === 'max' ? Number(String(e.target.value).replace(',', '.')) || 0 : e.target.value; });
    $('#precos').addEventListener('click', function (e) { if (e.target.closest('[data-pr-del]')) { S.precos.splice(+e.target.closest('[data-pr]').getAttribute('data-pr'), 1); renderPrecos(); } });
    $('#precos-add').addEventListener('click', function () { S.precos.push({ servico: '', unidade: 'm²', min: 0, max: 0 }); renderPrecos(); var r = $$('#precos [data-pr]').pop(); if (r) $('input', r).focus(); });
    $('#precos-save').addEventListener('click', function () {
        api('quote?precos=1', { method: 'PUT', body: { precos: S.precos } }).then(function (r) { S.precos = r.precos; S.precosBase = false; renderPrecos(); toast('Tabela de preços guardada', 'Os próximos orçamentos usam estes valores.'); })
            .catch(function (err) { toast('Não foi possível guardar', err.message, { err: true }); });
    });

    /* editor */
    var Q = { id: null, orc: null, dirty: false };
    function blankOrc() { return { numero: '', data: new Date().toISOString().slice(0, 10), validade: 30, itens: [{ descricao: '', quantidade: 1, unidade: 'un', preco: 0 }], iva: 23, desconto: 0, prazo: '', resumo: '', condicoes: 'Orçamento sujeito a confirmação após visita ao local. Inclui mão de obra e materiais correntes, salvo indicação em contrário. Pagamento faseado a combinar.', notas: '', pressupostos: '', estado: 'rascunho' }; }
    function openQuote(id, generate) {
        var l = leadById(id); if (!l) return;
        Q.id = id; Q.orc = clone(l.orcamento || blankOrc()); Q.dirty = false;
        $('#qe').hidden = false; document.body.style.overflow = 'hidden';
        renderQuote();
        if (generate) generateQuote();
    }
    function closeQuote() {
        if (Q.dirty && !confirm('Tem alterações por guardar no orçamento. Fechar na mesma?')) return;
        $('#qe').hidden = true; document.body.style.overflow = ''; Q.id = null;
    }
    $('#qe-close').addEventListener('click', closeQuote);
    function qeLead() { return leadById(Q.id); }
    function renderQuote() {
        var l = qeLead(), o = Q.orc, t = orcTotals(o);
        $('#qe-title').textContent = 'Orçamento ' + (o.numero || '(novo)') + ' · ' + l.nome;
        $('#qe-sub').textContent = l.servico + (o.geradoPorIA ? ' · proposta da IA, reveja antes de enviar' : '');
        $('#qe-form').innerHTML =
            '<div class="qe-sec"><h3>Estado</h3><div class="dr-state">' + Object.keys(ORC_STATE).map(function (k) { return '<button type="button" class="chip orc-' + k + (o.estado === k ? ' is-on' : '') + '" data-qstate="' + k + '">' + ORC_STATE[k] + '</button>'; }).join('') + '</div></div>' +
            '<div class="qe-sec"><h3>Para a IA</h3><label class="fld"><span>Notas para gerar ou refazer<small>opcional</small></span><textarea class="inp" id="qe-notas-ia" rows="2" placeholder="ex.: área de 6 m², cliente quer base de duche de 120 cm, sem trocar o pavimento">' + esc(Q.notasIA || '') + '</textarea></label></div>' +
            (o.analiseFotos ? '<div class="qe-sec"><h3>O que a IA viu nas fotografias</h3><div class="ai-box"><p>' + esc(o.analiseFotos) + '</p><small>Uso interno: não aparece no documento.</small></div></div>' : '') +
            '<div class="qe-sec"><h3>Resumo para o cliente</h3><textarea class="inp" data-q="resumo" rows="3">' + esc(o.resumo) + '</textarea></div>' +
            '<div class="qe-sec"><h3>Trabalhos <span style="font-weight:400">· quantidade, unidade e preço unitário sem IVA</span></h3>' +
            o.itens.map(function (i, k) {
                return '<div class="qi" data-qi="' + k + '"><textarea class="inp" data-qf="descricao" rows="1" placeholder="Descrição do trabalho">' + esc(i.descricao) + '</textarea><input class="inp num" data-qf="quantidade" inputmode="decimal" value="' + i.quantidade + '" title="Quantidade" aria-label="Quantidade" /><input class="inp" data-qf="unidade" value="' + esc(i.unidade) + '" title="Unidade" aria-label="Unidade" /><input class="inp num" data-qf="preco" inputmode="decimal" value="' + i.preco + '" title="Preço unitário (€)" aria-label="Preço unitário" /><span class="num qi-total">' + eur(i.quantidade * i.preco) + '</span><button type="button" class="lead-del" data-qi-del aria-label="Remover">' + ico('trash') + '</button></div>';
            }).join('') +
            '<button type="button" class="btn btn-soft btn-sm" id="qi-add" style="margin-top:8px">' + ico('plus') + 'Adicionar trabalho</button></div>' +
            '<div class="qe-sec qe-grid"><label class="fld"><span>Desconto (%)</span><input class="inp num" data-q="desconto" inputmode="decimal" value="' + o.desconto + '" /></label>' +
            '<label class="fld"><span>IVA</span><select data-q="iva">' + [23, 13, 6, 0].map(function (v) { return '<option value="' + v + '"' + (Number(o.iva) === v ? ' selected' : '') + '>' + v + '%' + (v === 6 ? ' (reabilitação em habitação, se aplicável)' : v === 0 ? ' (isento / autoliquidação)' : '') + '</option>'; }).join('') + '</select></label>' +
            '<label class="fld"><span>Validade (dias)</span><input class="inp num" data-q="validade" inputmode="numeric" value="' + o.validade + '" /></label>' +
            '<label class="fld"><span>Prazo de execução</span><input class="inp" data-q="prazo" value="' + esc(o.prazo) + '" placeholder="ex.: 2 a 3 semanas" /></label></div>' +
            '<div class="qe-totals"><div><span>Subtotal</span><b class="num">' + eur(t.sub) + '</b></div>' + (t.desc ? '<div><span>Desconto</span><b class="num">− ' + eur(t.desc) + '</b></div>' : '') + '<div><span>IVA ' + o.iva + '%</span><b class="num">' + eur(t.iva) + '</b></div><div class="qt-total"><span>Total</span><b class="num">' + eur(t.total) + '</b></div></div>' +
            '<div class="qe-sec"><h3>Pressupostos e o que confirmar na visita</h3><textarea class="inp" data-q="pressupostos" rows="3">' + esc(o.pressupostos) + '</textarea></div>' +
            '<div class="qe-sec"><h3>Condições</h3><textarea class="inp" data-q="condicoes" rows="3">' + esc(o.condicoes) + '</textarea></div>' +
            '<div class="qe-sec"><h3>Notas internas</h3><textarea class="inp" data-q="notas" rows="2" placeholder="Não aparecem no documento">' + esc(o.notas) + '</textarea></div>';
        $$('#qe-form textarea[data-qf]').forEach(autoRows);
        drawDoc();
    }
    function autoRows(t) { t.style.height = 'auto'; t.style.height = Math.max(38, t.scrollHeight) + 'px'; }
    function refreshTotals() {
        var o = Q.orc, t = orcTotals(o);
        $$('#qe-form [data-qi]').forEach(function (row) { var i = o.itens[+row.getAttribute('data-qi')]; $('.qi-total', row).textContent = eur(i.quantidade * i.preco); });
        var box = $('.qe-totals');
        box.innerHTML = '<div><span>Subtotal</span><b class="num">' + eur(t.sub) + '</b></div>' + (t.desc ? '<div><span>Desconto</span><b class="num">− ' + eur(t.desc) + '</b></div>' : '') + '<div><span>IVA ' + o.iva + '%</span><b class="num">' + eur(t.iva) + '</b></div><div class="qt-total"><span>Total</span><b class="num">' + eur(t.total) + '</b></div>';
    }
    var drawDocSoon = debounce(function () { drawDoc(); }, 250);
    $('#qe-form').addEventListener('input', function (e) {
        var el = e.target, o = Q.orc;
        if (el.id === 'qe-notas-ia') { Q.notasIA = el.value; return; }
        var f = el.getAttribute('data-q'), qf = el.getAttribute('data-qf');
        if (f) o[f] = (f === 'desconto' || f === 'iva' || f === 'validade') ? Number(String(el.value).replace(',', '.')) || 0 : el.value;
        if (qf) { var i = o.itens[+el.closest('[data-qi]').getAttribute('data-qi')]; i[qf] = (qf === 'quantidade' || qf === 'preco') ? Number(String(el.value).replace(',', '.')) || 0 : el.value; if (el.tagName === 'TEXTAREA') autoRows(el); }
        Q.dirty = true; refreshTotals(); drawDocSoon();
    });
    $('#qe-form').addEventListener('change', function (e) { if (e.target.getAttribute('data-q') === 'iva') { Q.orc.iva = Number(e.target.value); Q.dirty = true; refreshTotals(); drawDoc(); } });
    $('#qe-form').addEventListener('click', function (e) {
        var o = Q.orc;
        if (e.target.closest('#qi-add')) { o.itens.push({ descricao: '', quantidade: 1, unidade: 'un', preco: 0 }); Q.dirty = true; renderQuote(); var r = $$('#qe-form [data-qi]').pop(); if (r) $('textarea', r).focus(); return; }
        if (e.target.closest('[data-qi-del]')) { o.itens.splice(+e.target.closest('[data-qi]').getAttribute('data-qi'), 1); Q.dirty = true; renderQuote(); return; }
        var st = e.target.closest('[data-qstate]');
        if (st) { o.estado = st.getAttribute('data-qstate'); Q.dirty = true; $$('[data-qstate]').forEach(function (b) { b.classList.toggle('is-on', b === st); }); }
    });
    function generateQuote() {
        var b = $('#qe-ai'); b.disabled = true; b.innerHTML = ico('sparkle') + 'A analisar o pedido' + ((qeLead().fotos || []).length ? ' e as fotografias…' : '…');
        $('#qe-form').classList.add('is-busy');
        api('quote?id=' + encodeURIComponent(Q.id), { method: 'POST', body: { notas: Q.notasIA || '' } }).then(function (r) {
            var keep = { numero: Q.orc.numero, estado: Q.orc.estado, notas: Q.orc.notas, desconto: Q.orc.desconto };
            Q.orc = Object.assign(r.orcamento, keep); Q.dirty = true;
            renderQuote(); toast('Proposta preparada pela IA', 'Reveja os trabalhos e os preços antes de enviar.');
        }).catch(function (err) { toast('A IA não conseguiu preparar o orçamento', err.message, { err: true }); })
            .then(function () { b.disabled = false; b.innerHTML = ico('sparkle') + 'Gerar com IA'; $('#qe-form').classList.remove('is-busy'); });
    }
    $('#qe-ai').addEventListener('click', function () {
        if ((Q.orc.itens || []).some(function (i) { return i.descricao; }) && !confirm('A IA vai preparar uma proposta nova e substituir os trabalhos atuais. Continuar?')) return;
        generateQuote();
    });
    function saveQuote(extra) {
        Object.assign(Q.orc, extra || {});
        return api('quote?id=' + encodeURIComponent(Q.id), { method: 'PUT', body: { orcamento: Q.orc } }).then(function (l) {
            S.leads = S.leads.map(function (x) { return x.id === l.id ? l : x; });
            Q.orc = clone(l.orcamento); Q.dirty = false;
            renderQuote(); renderLeads(); renderDash(); renderOrcList();
            if (S.openId === l.id) renderDrawer(l);
            return l;
        });
    }
    $('#qe-save').addEventListener('click', function () { saveQuote().then(function () { toast('Orçamento guardado'); }).catch(function (err) { toast('Não foi possível guardar', err.message, { err: true }); }); });

    /* documento com o logótipo (para PDF e envio) */
    function docHTML(forPrint) {
        var l = qeLead(), o = Q.orc, t = orcTotals(o), c = contactsNow(), origin = location.origin;
        var nif = S.published.contacts.nif || '';
        var d = o.data ? new Date(o.data + 'T12:00:00') : new Date(), val = new Date(d.getTime() + (o.validade || 30) * 86400000);
        var fd = function (x) { return x.toLocaleDateString('pt-PT', { day: '2-digit', month: 'long', year: 'numeric' }); };
        var p = function (txt) { return esc(txt || '').replace(/\n/g, '<br>'); };
        return '<!DOCTYPE html><html lang="pt-PT"><head><meta charset="utf-8"><title>Orçamento ' + esc(o.numero || '') + ' · EAJ Remodelações</title><style>' +
            '@page{size:A4;margin:16mm 14mm}*{box-sizing:border-box}body{margin:0;font:13px/1.5 "Helvetica Neue",Arial,sans-serif;color:#1d1a16;background:' + (forPrint ? '#fff' : '#e9e5df') + '}' +
            '.sheet{max-width:800px;margin:' + (forPrint ? '0 auto' : '18px auto') + ';background:#fff;padding:' + (forPrint ? '0' : '36px 40px') + ';' + (forPrint ? '' : 'box-shadow:0 10px 40px rgba(0,0,0,.12);border-radius:6px') + '}' +
            'header{display:flex;justify-content:space-between;align-items:flex-start;gap:24px;padding-bottom:18px;border-bottom:3px solid #ff6a00}header img{height:86px}' +
            '.co{text-align:right;font-size:12px;color:#4a443c;line-height:1.6}.co b{font-size:15px;color:#1d1a16}' +
            'h1{margin:22px 0 4px;font:400 30px/1.1 Georgia,serif}.meta{display:flex;gap:28px;color:#7a7268;font-size:12px}.meta b{color:#1d1a16}' +
            '.cli{margin:18px 0;padding:14px 16px;background:#f6f4f1;border-radius:8px;display:grid;grid-template-columns:1fr 1fr;gap:4px 24px;font-size:12.5px}.cli span{color:#7a7268}' +
            '.res{margin:14px 0 6px}table{width:100%;border-collapse:collapse;margin-top:10px}th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#7a7268;border-bottom:1px solid #d6cfc6;padding:8px 6px}' +
            'td{padding:9px 6px;border-bottom:1px solid #ece7e0;vertical-align:top}.r{text-align:right;white-space:nowrap}' +
            '.tot{margin-left:auto;width:300px;margin-top:12px}.tot div{display:flex;justify-content:space-between;padding:5px 6px}.tot .g{margin-top:6px;padding:10px 12px;background:#1d1a16;color:#fff;border-radius:8px;font-size:16px;font-weight:700}' +
            'h3{margin:20px 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:#ff6a00}.small{font-size:12px;color:#4a443c}' +
            '.sign{display:flex;justify-content:space-between;gap:40px;margin-top:38px}.sign div{flex:1;border-top:1px solid #1d1a16;padding-top:6px;font-size:11.5px;color:#4a443c}' +
            'footer{margin-top:26px;padding-top:10px;border-top:1px solid #ece7e0;font-size:10.5px;color:#7a7268;text-align:center}' +
            '</style></head><body><div class="sheet">' +
            '<header><img src="' + origin + '/assets/img/logo-eaj.png" alt="EAJ Remodelações"><div class="co"><b>EAJ Remodelações</b><br>' + esc(c.address) + '<br>' + esc(c.phone) + ' · ' + esc(c.email) + (nif ? '<br>NIF ' + esc(nif) : '') + '<br>Obras em todo o país</div></header>' +
            '<h1>Orçamento</h1><div class="meta"><span>N.º <b>' + esc(o.numero || 'a atribuir') + '</b></span><span>Data <b>' + fd(d) + '</b></span><span>Válido até <b>' + fd(val) + '</b></span></div>' +
            '<div class="cli"><div><span>Cliente</span><br><b>' + esc(l.nome) + '</b></div><div><span>Tipo de obra</span><br><b>' + esc(l.servico) + '</b></div><div><span>Telefone</span><br>' + esc(l.telefone) + '</div><div><span>Email</span><br>' + esc(l.email || '—') + '</div></div>' +
            (o.resumo ? '<p class="res">' + p(o.resumo) + '</p>' : '') +
            '<table><thead><tr><th>Descrição</th><th class="r">Qtd.</th><th>Un.</th><th class="r">Preço un.</th><th class="r">Total</th></tr></thead><tbody>' +
            (o.itens || []).filter(function (i) { return i.descricao; }).map(function (i) { return '<tr><td>' + esc(i.descricao) + '</td><td class="r">' + String(i.quantidade).replace('.', ',') + '</td><td>' + esc(i.unidade) + '</td><td class="r">' + eur(i.preco) + '</td><td class="r">' + eur(i.quantidade * i.preco) + '</td></tr>'; }).join('') +
            '</tbody></table><div class="tot"><div><span>Subtotal</span><b>' + eur(t.sub) + '</b></div>' + (t.desc ? '<div><span>Desconto ' + o.desconto + '%</span><b>− ' + eur(t.desc) + '</b></div>' : '') +
            '<div><span>IVA ' + o.iva + '%</span><b>' + eur(t.iva) + '</b></div><div class="g"><span>Total</span><span>' + eur(t.total) + '</span></div></div>' +
            (o.prazo ? '<h3>Prazo de execução</h3><p class="small">' + p(o.prazo) + '</p>' : '') +
            (o.pressupostos ? '<h3>Notas e pressupostos</h3><p class="small">' + p(o.pressupostos) + '</p>' : '') +
            (o.condicoes ? '<h3>Condições</h3><p class="small">' + p(o.condicoes) + '</p>' : '') +
            '<div class="sign"><div>Pela EAJ Remodelações</div><div>Aceito o orçamento (nome, data e assinatura)</div></div>' +
            '<footer>EAJ Remodelações · ' + esc(c.phone) + ' · ' + esc(c.email) + ' · Valores em euros. Orçamento sujeito a confirmação após visita ao local.</footer>' +
            '</div>' + (forPrint ? '<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script>' : '') + '</body></html>';
    }
    function drawDoc() { $('#qe-frame').srcdoc = docHTML(false); }
    $('#qe-print').addEventListener('click', function () {
        var w = window.open('', '_blank'); if (!w) { toast('O navegador bloqueou a janela', 'Permita janelas deste site para imprimir.', { err: true }); return; }
        w.document.open(); w.document.write(docHTML(true)); w.document.close();
    });
    function summaryText() {
        var l = qeLead(), o = Q.orc, t = orcTotals(o), c = contactsNow(), first = (l.nome || '').split(' ')[0];
        return 'Olá ' + first + ',\n\nConforme combinado, enviamos o orçamento ' + (o.numero || '') + ' para ' + (l.servico || 'a sua obra').toLowerCase() + '.\n\n' +
            (o.resumo ? o.resumo + '\n\n' : '') +
            (o.itens || []).filter(function (i) { return i.descricao; }).map(function (i) { return '• ' + i.descricao + ': ' + eur(i.quantidade * i.preco); }).join('\n') +
            '\n\nTotal com IVA (' + o.iva + '%): ' + eur(t.total) + (o.prazo ? '\nPrazo estimado: ' + o.prazo : '') + '\nVálido por ' + o.validade + ' dias.\n\n' +
            'Segue em anexo o orçamento em PDF. Qualquer dúvida, estamos ao dispor.\n\nCom os melhores cumprimentos,\nÉrica, Alexandre e Jéssica\nEAJ Remodelações\n' + c.phone + ' · ' + c.email;
    }
    function markSent() { if (Q.orc.estado === 'rascunho') return saveQuote({ estado: 'enviado' }); return Q.dirty ? saveQuote() : Promise.resolve(); }
    $('#qe-mail').addEventListener('click', function () {
        var l = qeLead(); if (!l.email) { toast('O cliente não deixou email', 'Use o WhatsApp ou ligue.', { err: true }); return; }
        location.href = 'mailto:' + l.email + '?subject=' + encodeURIComponent('Orçamento ' + (Q.orc.numero || '') + ' · EAJ Remodelações') + '&body=' + encodeURIComponent(summaryText());
        markSent().then(function () { toast('Marcado como enviado', 'Lembre-se de anexar o PDF (botão PDF / imprimir).'); });
    });
    $('#qe-wa').addEventListener('click', function () {
        window.open('https://wa.me/' + waNumber(qeLead().telefone) + '?text=' + encodeURIComponent(summaryText().replace('Segue em anexo o orçamento em PDF. ', 'Envio a seguir o orçamento em PDF. ')), '_blank', 'noopener');
        markSent().then(function () { toast('Marcado como enviado'); });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && Q.id && !$('#qe').hidden) closeQuote(); });

    /* ───────────────────────── visão geral ───────────────────────── */
    function renderDash() {
        if ($('#app').hidden) return;
        var L = S.leads, now = new Date();
        var month = L.filter(function (l) { var d = new Date(l.criadoEm); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }).length;
        var won = L.filter(function (l) { return l.estado === 'ganho'; }).length, lost = L.filter(function (l) { return l.estado === 'perdido'; }).length;
        var novos = L.filter(function (l) { return l.estado === 'novo'; }).length;
        $('#stats').innerHTML =
            '<div class="stat' + (unread().length ? ' is-hot' : '') + '"><span>Por ler</span><b class="num">' + unread().length + '</b><small>' + novos + ' por contactar</small></div>' +
            '<div class="stat"><span>Este mês</span><b class="num">' + month + '</b><small>pedidos recebidos</small></div>' +
            '<div class="stat"><span>Total</span><b class="num">' + L.length + '</b><small>desde o início</small></div>' +
            '<div class="stat"><span>Obras ganhas</span><b class="num">' + won + '</b><small>' + (won + lost ? Math.round(won / (won + lost) * 100) + '% dos pedidos fechados' : 'ainda sem pedidos fechados') + '</small></div>';
        $('#dash-leads').innerHTML = L.slice(0, 6).map(function (l) {
            return '<div class="mini" data-lead="' + l.id + '"><b>' + esc(l.nome) + '</b>' + chip(l.estado) + '<span>' + esc(l.servico) + ' · ' + esc(l.telefone) + '</span><span>' + ago(l.criadoEm) + '</span></div>';
        }).join('');
        if (!S.fields) return;
        var nt = Object.keys(S.published.texts || {}).length, ni = Object.keys(S.published.images || {}).length;
        $('#dash-site').innerHTML =
            (S.storageMissing ? '' : '') +
            '<dt>Última publicação</dt><dd>' + (S.lastPublished ? fmtDate(S.lastPublished) : (S.publishedAt || '—')) + '</dd>' +
            '<dt>Textos alterados</dt><dd>' + nt + ' de ' + S.fields.texts.length + '</dd>' +
            '<dt>Imagens trocadas</dt><dd>' + ni + ' de ' + S.fields.images.length + '</dd>' +
            '<dt>Armazenamento</dt><dd>' + (S.storageMissing ? '<span style="color:var(--bad)">Por ligar</span>' : 'Ligado') + '</dd>';
        var host = $('.view[data-view="painel"]'), old = $('.banner', host);
        if (S.storageMissing && !old) host.insertAdjacentHTML('afterbegin', '<div class="banner"><div><b>Falta ligar o armazenamento</b>' + esc(S.storageMissing) + ' Na Vercel: Storage → Create → Blob → ligar a este projeto, e depois fazer Redeploy.</div></div>');
    }

    api('content').then(function (c) { if (c && c.updatedAt) S.lastPublished = c.updatedAt; }).catch(function () {});
    boot();
})();
