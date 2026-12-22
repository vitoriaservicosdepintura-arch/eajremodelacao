/* EAJ Remodelações — Hero interativo (imagens estáticas + animações), baseado no modelo "Palm Villas".
   Estados: chegada (fachada) → planta por piso → cartão da divisão. Sem WebGL. */
(function () {
    'use strict';
    var root = document.querySelector('[data-vh]'); if (!root) return;
    var $ = function (s, r) { return (r || root).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || root).querySelectorAll(s)); };
    var IMG = 'assets/img/hero/';
    var HOT = null;
    var ROOMS = {
        entrada: ['Hall de entrada', 'Porta em madeira maciça · Acesso à sala', 'Piso 0', 8],
        sala: ['Sala de estar', 'Painel ripado · TV 75″ · Zona de jantar', 'Piso 0', 188],
        cozinha: ['Cozinha', 'Ilha em mármore · Zona de refeições', 'Piso 0', 262],
        escada: ['Escada', 'Degraus flutuantes em madeira', 'Piso 0', 120],
        banho: ['Casa de banho social', 'Mármore · Duche walk-in', 'Piso 0', 75],
        garagem: ['Garagem', 'Duas viaturas · Portão seccionado', 'Piso 0', 330],
        ginasio: ['Ginásio', 'Paredes de vidro · Cortinas elétricas', 'Piso 0', 215],
        jardim: ['Piscina e jardim', 'Deck em madeira · Iluminação exterior', 'Exterior', 98],
        suite: ['Suite principal', 'Cama king · Acesso à varanda', 'Piso 1', 245],
        banhosuite: ['Casa de banho da suite', 'Banheira de hidromassagem · Duche', 'Piso 1', 305],
        quarto2: ['Quarto 2', 'Cama de casal · Secretária · WC privativo', 'Piso 1', 160],
        quarto3: ['Quarto 3', 'Cama de casal · WC privativo', 'Piso 1', 40]
    };
    var ORDER = { 0: ['entrada', 'sala', 'cozinha', 'escada', 'banho', 'garagem', 'ginasio', 'jardim'], 1: ['suite', 'banhosuite', 'quarto2', 'quarto3', 'jardim'] };
    var FIXED = { entrada: [48.6, 69] };
    var st = { view: 'chegada', floor: 0, t: 58, room: null, busy: false };
    var CARDS = { 1: ['Piso 1', 'Suites e quartos', 'plan1-d'], 0: ['Piso 0', 'Sala, cozinha e piscina', 'plan0-d'] };

    function dir(v, n) { return Math.abs(((v % 360) + 360) % 360); }
    function cardinal(a) { var n = ['NORTE', 'NORDESTE', 'ESTE', 'SUDESTE', 'SUL', 'SUDOESTE', 'OESTE', 'NOROESTE']; return n[Math.round(a / 45) % 8]; }
    function timeLabel(t) { var m = Math.round(12 * 60 + t / 100 * (20.7 * 60 - 12 * 60)); var h = Math.floor(m / 60), mm = m % 60; return h + ':' + (mm < 10 ? '0' : '') + mm; }

    /* ── noite/dia: opacidade das camadas noturnas ── */
    function applyTime() {
        var o = Math.max(0, Math.min(1, (st.t - 25) / 60));
        root.style.setProperty('--vh-night', o.toFixed(3));
        var lab = $('[data-vh-time-l]'); if (lab) lab.textContent = timeLabel(st.t);
        var r = $('[data-vh-time]'); if (r && +r.value !== st.t) r.value = st.t;
    }

    /* ── estados ── */
    function setView(v, floor) {
        if (st.busy) return;
        var from = st.view, pf = st.floor;
        if (v === 'plano') st.floor = floor == null ? st.floor : floor;
        if (v === from && (v === 'chegada' || st.floor === pf)) return;
        st.busy = true;
        root.dataset.view = v;
        if (v === 'plano') {
            root.dataset.floor = String(st.floor);
            $$('.vh-plan-pane').forEach(function (p) { p.classList.toggle('on', +p.dataset.floor === st.floor); });
            drawHots();
            var pl = $('.vh-plan'); if (pl) setTimeout(function () { pl.scrollLeft = (pl.scrollWidth - pl.clientWidth) * 0.42; }, 30);
        }
        $$('[data-vh-tab]').forEach(function (b) {
            var on = (v === 'chegada' && b.dataset.vhTab === 'c') || (v === 'plano' && b.dataset.vhTab === String(st.floor));
            b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        buildList();
        setTimeout(function () { st.busy = false; }, 650);
    }

    function drawHots() {
        var pane = $('.vh-plan-pane[data-floor="' + st.floor + '"] .vh-hots');
        if (!pane || pane.childElementCount || !HOT) return;
        ORDER[st.floor].forEach(function (k, i) {
            var p = FIXED[k] || (HOT['plan' + st.floor] || {})[k]; if (!p) return;
            var b = document.createElement('button');
            b.type = 'button'; b.className = 'vh-hot'; b.dataset.room = k; b.style.left = p[0] + '%'; b.style.top = p[1] + '%';
            b.setAttribute('aria-label', ROOMS[k][0]);
            b.innerHTML = '<i>' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</i>' +
                '<span class="vh-prev"><img alt="" loading="lazy" src="' + IMG + k + '-d.webp"><b>' + (i + 1 < 10 ? '0' : '') + (i + 1) + ' ' + ROOMS[k][0] + '</b><small>' + ROOMS[k][1].split(' · ')[0] + '</small><em>CLIQUE PARA EXPLORAR</em></span>';
            b.addEventListener('click', function () { openRoom(k); });
            pane.appendChild(b);
        });
    }

    function buildList() {
        var ul = $('[data-vh-list]'); if (!ul) return;
        var f = st.view === 'plano' ? st.floor : 0;
        ul.innerHTML = '';
        ORDER[f].forEach(function (k, i) {
            var li = document.createElement('li'), b = document.createElement('button');
            b.type = 'button'; b.innerHTML = '<i>' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</i>' + ROOMS[k][0];
            b.addEventListener('click', function () { if (st.view !== 'plano') { st.floor = f; setView('plano', f); } closeSel(); openRoom(k); });
            li.appendChild(b); ul.appendChild(li);
        });
    }
    function closeSel() { var s = $('[data-vh-sel]'); if (s) s.classList.remove('open'); var t = $('[data-vh-sel-b]'); if (t) t.setAttribute('aria-expanded', 'false'); }

    /* ── cartão da divisão ── */
    var pan = { x: 0, drag: false, sx: 0, sx0: 0, auto: true, raf: 0, last: 0 };
    function openRoom(k) {
        var m = $('[data-vh-modal]'); if (!m) return;
        var R = ROOMS[k], idx = ORDER[st.floor].indexOf(k); if (idx < 0) { st.floor = k === 'jardim' ? st.floor : st.floor; idx = ORDER[st.floor].indexOf(k); }
        st.room = k;
        var da = $('[data-vh-ma]'), na = $('[data-vh-mb]');
        da.src = IMG + k + '-d.webp'; na.src = IMG + k + '-n.webp';
        $('[data-vh-mt]').textContent = R[0]; $('[data-vh-ms]').textContent = R[1];
        $('[data-vh-mc]').textContent = ('MODELO EAJ · ' + R[2] + ' · DIVISÃO ' + (idx + 1 < 10 ? '0' : '') + (idx + 1)).toUpperCase();
        pan.x = 0; pan.base = R[3]; paintPan();
        m.hidden = false; requestAnimationFrame(function () { m.classList.add('on'); });
        root.classList.add('is-modal');
        $('[data-vh-x]').focus({ preventScroll: true });
        pan.auto = true; pan.last = 0; cancelAnimationFrame(pan.raf); pan.raf = requestAnimationFrame(tick);
    }
    function closeRoom() {
        var m = $('[data-vh-modal]'); if (!m || m.hidden) return;
        m.classList.remove('on'); root.classList.remove('is-modal'); cancelAnimationFrame(pan.raf);
        setTimeout(function () { m.hidden = true; }, 380);
    }
    function step(d) {
        var o = ORDER[st.floor], i = o.indexOf(st.room); if (i < 0) return;
        openRoom(o[(i + d + o.length) % o.length]);
    }
    function paintPan() {
        var w = $('[data-vh-pan]'); if (!w) return;
        var span = 14; var x = Math.max(-span, Math.min(span, pan.x));
        pan.x = x;
        w.style.setProperty('--px', x.toFixed(2) + '%');
        var h = dir(pan.base + x * 5);
        $('[data-vh-deg]').textContent = Math.round(h) + '°';
        $('[data-vh-card]').textContent = cardinal(h);
        $('[data-vh-needle]').style.transform = 'rotate(' + h.toFixed(1) + 'deg)';
    }
    function tick(ts) {
        if (pan.auto && !pan.drag) { var dt = pan.last ? Math.min(60, ts - pan.last) : 0; pan.t = (pan.t || 0) + dt / 1000; pan.x = Math.sin(pan.t * 0.45) * 11; paintPan(); }
        pan.last = ts; pan.raf = requestAnimationFrame(tick);
    }
    function bindPan() {
        var w = $('[data-vh-pan]'); if (!w) return;
        w.addEventListener('pointerdown', function (e) { pan.drag = true; pan.auto = false; pan.sx = e.clientX; pan.sx0 = pan.x; w.setPointerCapture(e.pointerId); w.classList.add('drag'); });
        w.addEventListener('pointermove', function (e) { if (!pan.drag) return; pan.x = pan.sx0 + (e.clientX - pan.sx) / w.clientWidth * 56; paintPan(); });
        function up() { pan.drag = false; w.classList.remove('drag'); }
        w.addEventListener('pointerup', up); w.addEventListener('pointercancel', up);
    }

    /* ── ligações ── */
    function bind() {
        $$('[data-vh-tab]').forEach(function (b) { b.addEventListener('click', function () { var v = b.dataset.vhTab; if (v === 'c') setView('chegada'); else { st.floor = +v; setView('plano', +v); } }); });
        $$('[data-vh-band]').forEach(function (b) {
            b.addEventListener('click', function () { st.floor = +b.dataset.vhBand; setView('plano', st.floor); });
        });
        var r = $('[data-vh-time]'); if (r) r.addEventListener('input', function () { st.t = +r.value; applyTime(); });
        $$('[data-vh-sun],[data-vh-moon]').forEach(function (b) { b.addEventListener('click', function () { st.t = b.hasAttribute('data-vh-sun') ? 0 : 100; applyTime(); }); });
        var sb = $('[data-vh-sel-b]'), sel = $('[data-vh-sel]');
        if (sb) sb.addEventListener('click', function (e) { e.stopPropagation(); var o = sel.classList.toggle('open'); sb.setAttribute('aria-expanded', o ? 'true' : 'false'); });
        document.addEventListener('click', function (e) { if (sel && !sel.contains(e.target)) closeSel(); });
        $('[data-vh-x]').addEventListener('click', closeRoom);
        $('[data-vh-modal]').addEventListener('click', function (e) { if (e.target === e.currentTarget) closeRoom(); });
        $('[data-vh-prev]').addEventListener('click', function () { step(-1); });
        $('[data-vh-next]').addEventListener('click', function () { step(1); });
        document.addEventListener('keydown', function (e) {
            var m = $('[data-vh-modal]');
            if (e.key === 'Escape') { if (m && !m.hidden) closeRoom(); else if (st.view === 'plano') setView('chegada'); }
            if (m && !m.hidden) { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); }
        });
        bindPan();
    }

    fetch(IMG + 'hot.json').then(function (r) { return r.json(); }).then(function (j) { HOT = j; if (st.view === 'plano') drawHots(); }).catch(function () { });
    bind(); applyTime(); buildList();
    root.dataset.view = 'chegada'; root.dataset.floor = '0';
    root.classList.add('is-ready');
})();
