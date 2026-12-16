/* EAJ Remodelações · idiomas do site (Português, English, Español)
   Mesmo funcionamento do seletor do MkonPay: o texto da página é trocado por traduções feitas com IA
   (/api/translate), guardadas no servidor e no navegador. Números ficam de fora ({0}, {1}…). */
(function () {
    'use strict';
    if (window.EAJI18N) return;
    var TR_URL = '/api/translate';
    var ATRS = ['placeholder', 'title', 'aria-label', 'alt'];
    var LETRA = /\p{L}/u, NUM = /\d+(?:[.,:\/]\d+)*/g;
    var ORIG = new WeakMap(), FEITO = new WeakMap(), ATR = new WeakMap(), DIC = {}, PEND = {}, TENT = {};
    var LANGS = [
        { code: 'pt', nome: 'Português', pais: 'pt', curto: 'PT' },
        { code: 'en', nome: 'English', pais: 'gb', curto: 'EN' },
        { code: 'es', nome: 'Español', pais: 'es', curto: 'ES' }
    ];
    var IDIOMA = LANGS[0], aplicar = false, T = null, aviso = null, pedido = 0;
    var isFile = location.protocol === 'file:';

    function flag(p) { return '<img class="lang-flag" src="assets/img/flags/' + p + '.svg" alt="" width="20" height="15">'; }
    function molde(txt) {
        var nums = [], m = txt.replace(NUM, function (x) { nums.push(x); return '{' + (nums.length - 1) + '}'; });
        return { m: m, vals: nums };
    }
    function repor(t, vals) {
        var ok = true, r = t.replace(/\{(\d+)\}/g, function (x, i) { if (vals[+i] === undefined) { ok = false; return x; } return vals[+i]; });
        return ok ? r : null;
    }
    function temTexto(m) { return /\p{L}{2}/u.test(m.replace(/\{\d+\}/g, '')); }
    function ignora(el) {
        for (var e = el; e && e !== document.documentElement; e = e.parentElement) {
            if (e.nodeType !== 1) continue;
            var t = e.tagName;
            if (t === 'SCRIPT' || t === 'STYLE' || t === 'NOSCRIPT' || t === 'svg' || t === 'SVG' || t === 'TEXTAREA' || t === 'CODE') return true;
            if (e.hasAttribute('data-notr') || e.isContentEditable) return true;
        }
        return false;
    }
    function recolher() {
        var textos = [], atrs = [];
        var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: function (n) {
            if (!LETRA.test(n.data) || n.data.trim().length < 2) return NodeFilter.FILTER_REJECT;
            return ignora(n.parentElement) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
        } });
        for (var n; (n = w.nextNode());) { if (!ORIG.has(n) || (n.data !== FEITO.get(n) && n.data !== ORIG.get(n))) ORIG.set(n, n.data); textos.push(n); }
        document.querySelectorAll('[' + ATRS.join('],[') + ']').forEach(function (el) {
            if (ignora(el)) return;
            var m = ATR.get(el); if (!m) { m = {}; ATR.set(el, m); }
            ATRS.forEach(function (a) {
                var v = el.getAttribute(a); if (v == null || !LETRA.test(v)) return;
                if (!m[a] || (v !== m[a].tr && v !== m[a].pt)) m[a] = { pt: v, tr: null };
                atrs.push([el, a]);
            });
        });
        return { textos: textos, atrs: atrs };
    }
    function traduzirTexto(pt, D, falta) {
        var nu = pt.trim(); if (!nu) return null;
        var mm = molde(nu); if (!temTexto(mm.m)) return null;
        var t = D[mm.m]; if (!t) { falta.add(mm.m); return null; }
        var r = repor(t, mm.vals); return r == null ? null : pt.replace(nu, r);
    }
    function aplicarTudo(code) {
        var r = recolher(), D = DIC[code] || {}, falta = new Set();
        aplicar = true;
        r.textos.forEach(function (n) {
            var pt = ORIG.get(n);
            if (code === 'pt') { if (n.data !== pt) n.data = pt; FEITO.delete(n); return; }
            var novo = traduzirTexto(pt, D, falta);
            if (novo != null) { if (n.data !== novo) n.data = novo; FEITO.set(n, novo); } else { if (n.data !== pt) n.data = pt; FEITO.delete(n); }
        });
        r.atrs.forEach(function (x) {
            var el = x[0], a = x[1], m = ATR.get(el)[a];
            if (code === 'pt') { if (el.getAttribute(a) !== m.pt) el.setAttribute(a, m.pt); m.tr = null; return; }
            var novo = traduzirTexto(m.pt, D, falta);
            if (novo != null) { el.setAttribute(a, novo); m.tr = novo; } else if (el.getAttribute(a) !== m.pt) { el.setAttribute(a, m.pt); m.tr = null; }
        });
        setTimeout(function () { aplicar = false; }, 0);
        return Array.from(falta);
    }
    function mostrarAviso(on, txt) {
        if (on && !aviso) { aviso = document.createElement('div'); aviso.className = 'lang-aviso'; aviso.setAttribute('data-notr', ''); aviso.setAttribute('role', 'status'); document.body.appendChild(aviso); }
        if (aviso) { if (on) aviso.textContent = txt; else { aviso.remove(); aviso = null; } }
    }
    function carregarDic(code) {
        if (DIC[code]) return Promise.resolve();
        try { DIC[code] = JSON.parse(localStorage.getItem('eaj_tr_' + code) || '{}'); } catch (e) { DIC[code] = {}; }
        if (isFile) return Promise.resolve();
        return fetch(TR_URL + '?lang=' + code).then(function (r) { return r.ok ? r.json() : {}; }).then(function (d) { Object.assign(DIC[code], d || {}); }).catch(function () {});
    }
    function guardar(code) { try { localStorage.setItem('eaj_tr_' + code, JSON.stringify(DIC[code])); } catch (e) {} }
    var A_TRADUZIR = { en: 'Translating…', es: 'Traduciendo…' };
    function traduzirPagina(code) {
        var meu = ++pedido;
        if (code === 'pt') { aplicarTudo('pt'); mostrarAviso(false); return Promise.resolve(); }
        return carregarDic(code).then(function () {
            if (meu !== pedido || IDIOMA.code !== code) return;
            var P = PEND[code] || (PEND[code] = new Set());
            var falta = aplicarTudo(code).filter(function (t) { return !P.has(t); });
            if (!falta.length || isFile) { if (!P.size) mostrarAviso(false); return; }
            falta.forEach(function (t) { P.add(t); });
            mostrarAviso(true, A_TRADUZIR[code] || '…');
            var lotes = []; for (var i = 0; i < falta.length; i += 100) lotes.push(falta.slice(i, i + 100));
            var semResposta = 0;
            return Promise.all(lotes.map(function (l) {
                return fetch(TR_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang: code, texts: l }) })
                    .then(function (r) { return r.json(); })
                    .then(function (d) { (d.out || []).forEach(function (t, k) { if (t) DIC[code][l[k]] = t; else semResposta++; }); })
                    .catch(function () { semResposta += l.length; })
                    .then(function () { l.forEach(function (t) { P.delete(t); }); if (IDIOMA.code === code) aplicarTudo(code); });
            })).then(function () {
                guardar(code);
                if (!P.size) mostrarAviso(false);
                if (semResposta && (TENT[code] = (TENT[code] || 0) + 1) <= 3) setTimeout(function () { if (IDIOMA.code === code) traduzirPagina(code); }, 6000 * TENT[code]);
            });
        });
    }

    /* ── seletor (igual ao do MkonPay: bandeira + código, menu com os três idiomas) ── */
    var seletores = [];
    function montar(el) {
        el.classList.add('lang'); el.setAttribute('data-notr', '');
        el.innerHTML = '<button type="button" class="lang-bt" aria-haspopup="true" aria-expanded="false" aria-label="Idioma · Language · Idioma"><span class="lang-cur"></span><b></b><svg class="ico lang-chev" aria-hidden="true"><use href="#i-chevron" /></svg></button>' +
            '<div class="lang-menu" role="menu" hidden>' + LANGS.map(function (l) {
                return '<button type="button" role="menuitemradio" class="lang-op" data-lang="' + l.code + '">' + flag(l.pais) + '<span>' + l.nome + '</span><svg class="ico lang-tick" aria-hidden="true"><use href="#i-check" /></svg></button>';
            }).join('') + '</div>';
        var bt = el.querySelector('.lang-bt'), menu = el.querySelector('.lang-menu');
        function fechar() { menu.hidden = true; bt.setAttribute('aria-expanded', 'false'); }
        bt.addEventListener('click', function (e) { e.stopPropagation(); menu.hidden = !menu.hidden; bt.setAttribute('aria-expanded', String(!menu.hidden)); });
        document.addEventListener('click', function (e) { if (!menu.hidden && !el.contains(e.target)) fechar(); });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { fechar(); bt.focus(); } });
        menu.addEventListener('click', function (e) { var b = e.target.closest('[data-lang]'); if (!b) return; fechar(); escolher(b.getAttribute('data-lang'), true); });
        seletores.push(el); desenhar();
    }
    function desenhar() {
        seletores.forEach(function (el) {
            el.querySelector('.lang-cur').innerHTML = flag(IDIOMA.pais);
            el.querySelector('.lang-bt b').textContent = IDIOMA.curto;
            el.querySelectorAll('[data-lang]').forEach(function (b) { var on = b.getAttribute('data-lang') === IDIOMA.code; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', String(on)); });
        });
    }
    function escolher(code, explicito) {
        var l = LANGS.filter(function (x) { return x.code === code; })[0] || LANGS[0];
        IDIOMA = l; window.EAJ_LANG = l.code;
        if (explicito) { try { localStorage.setItem('eaj_lang', l.code); } catch (e) {} }
        document.documentElement.lang = l.code === 'pt' ? 'pt-PT' : l.code;
        TENT[l.code] = 0; desenhar(); traduzirPagina(l.code);
        document.dispatchEvent(new CustomEvent('eaj:lang', { detail: l.code }));
    }
    function init() {
        document.querySelectorAll('[data-lang-select]').forEach(montar);
        var proprio = function (m) { var n = m.target.nodeType === 1 ? m.target : m.target.parentElement; return !n || !!(n.closest && n.closest('[data-notr]')); };
        new MutationObserver(function (ms) {
            if (aplicar || IDIOMA.code === 'pt' || ms.every(proprio)) return;
            clearTimeout(T); T = setTimeout(function () { traduzirPagina(IDIOMA.code); }, 180);
        }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATRS });
        var g = null; try { g = localStorage.getItem('eaj_lang'); } catch (e) {}
        if (/[?&]preview=1/.test(location.search)) g = 'pt';   /* pré-visualização do painel: sempre em português */
        if (!g) { var n = (navigator.language || 'pt').toLowerCase(); if (n.indexOf('en') === 0) g = 'en'; else if (n.indexOf('es') === 0) g = 'es'; }
        if (g && g !== 'pt') escolher(g, false); else desenhar();
    }
    window.EAJI18N = { escolher: escolher, atual: function () { return IDIOMA.code; } };
    window.EAJ_LANG = 'pt';
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
