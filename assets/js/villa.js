/* EAJ Remodelações — Hero «Casa Modelo»
   Imagens e voos pré-renderizados + visor 360° leve. Sem motor 3D.
   Estados: villas → chegada → piso 0 → piso 1, ligados por vídeos curtos nos dois sentidos. */
(function () {
    'use strict';
    var root = document.querySelector('[data-vx]'); if (!root) return;
    var P = 'assets/img/villa/', V = '?v=24';
    var $ = function (s, r) { return (r || root).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || root).querySelectorAll(s)); };
    var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var touch = window.matchMedia('(hover: none)').matches;
    var DATA = window.EAJ_VILLA, ROOMS = DATA.rooms, HOT = DATA.hot, TOOLS = DATA.tools, QUADS = DATA.quads;
    var ORDER = ['villas', 'chegada', '0', '1'], CLIP = ['intro', 'lift', 'first'];
    var NAMES = { villas: 'Vista geral', chegada: 'Fachada', 0: 'Piso 0', 1: 'Piso 1' };
    var stage = $('.vx-stage'), frame = $('.vx-frame'), modal = $('.vx-modal'), svg = $('.vx-wire');
    var state = null, busy = false, time = 100, geo = {};
    document.body.appendChild(modal);
    function pad(n) { return n < 10 ? '0' + n : '' + n; }
    function el(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
    function clamp(a, b, c) { return Math.max(a, Math.min(b, c)); }
    function smooth(a, b, x) { x = clamp(0, 1, (x - a) / (b - a)); return x * x * (3 - 2 * x); }

    /* ── enquadramento: o quadro é 3:2; as plantas encolhem para caberem entre o topo e o slider ── */
    function fit(s) {
        var W = root.clientWidth, H = root.clientHeight, plan = s === '0' || s === '1', w, h, y, cover = Math.max(W, H * 1.5), narrow = W < 820;
        if (!plan) { w = narrow ? Math.max(W / .8, Math.min(cover, W / .74)) : cover; h = w / 1.5; y = narrow ? H * .40 - h * .46 : (H - h) * (H - h < 0 ? .98 : .5); }
        else {
            var top = narrow ? 128 : 86, bot = narrow ? 92 : 88; h = (H - top - bot) / .9; w = h * 1.5;
            if (narrow) { w = Math.min(w, W / .72); h = w / 1.5; y = top + (H - top - bot - h * .9) / 2 - h * .05; } else y = top - h * .05;
        }
        return { w: w, h: h, x: (W - w) / 2, y: y, soft: w < W - 2 || h < H - 2 };
    }
    function layout(s, ms) {
        var b = fit('chegada'), g = fit(s), k = g.w / b.w; geo = { b: b, g: g, k: k };
        frame.style.width = b.w + 'px'; frame.style.height = b.h + 'px';
        frame.style.transition = ms ? 'transform ' + ms + 'ms cubic-bezier(.5,0,.2,1)' : 'none';
        frame.style.transform = 'translate3d(' + g.x + 'px,' + g.y + 'px,0) scale(' + k + ')';
        frame.style.setProperty('--k', 1 / k); frame.classList.toggle('soft', g.soft); root.classList.toggle('fits', !g.soft);
        wire(null);
    }

    /* ── luz: dia → fim de tarde → noite ── */
    function light(v) {
        time = v; root.style.setProperty('--g', smooth(8, 58, v).toFixed(3)); root.style.setProperty('--n', smooth(56, 96, v).toFixed(3)); root.style.setProperty('--t', v / 100);
        var m = Math.round((12 * 60 + v / 100 * 405) / 5) * 5; $('.vx-clock').textContent = Math.floor(m / 60) + ':' + pad(m % 60);
        var r = $('.vx-light input'); if (+r.value !== v) r.value = v; r.setAttribute('aria-valuetext', $('.vx-clock').textContent);
        root.classList.toggle('is-day', v < 50 && (state === '0' || state === '1'));
        /* mesma luz na fachada, nas voltas e nos vídeos (as imagens são de fim de tarde) */
        var d = clamp(0, 1, (55 - v) / 45), nt = clamp(0, 1, (v - 60) / 35);
        root.style.setProperty('--amb-d', d.toFixed(3)); root.style.setProperty('--amb-n', nt.toFixed(3)); root.style.setProperty('--amb', d || nt ? 'brightness(' + (1 + .24 * d - .3 * nt).toFixed(3) + ') saturate(' + (1 - .14 * d - .12 * nt).toFixed(3) + ') hue-rotate(' + (-12 * d + 10 * nt).toFixed(1) + 'deg)' : 'none');
    }
    function lightTo(v, ms) {
        return new Promise(function (ok) {
            var a = time, t0 = 0; if (Math.abs(a - v) < 1 || calm) { light(v); return ok(); }
            (function f(t) { t0 = t0 || t; var k = clamp(0, 1, (t - t0) / ms); light(a + (v - a) * k * (2 - k)); if (k < 1) requestAnimationFrame(f); else ok(); })(performance.now());
        });
    }

    /* ── obra ↔ concluído: uma linha que se arrasta, igual na fachada, nas plantas e nas divisões ── */
    var MODES = { obra: 100, comparar: 55, pronto: 0 }, mode = 'comparar', cut = 0, cutT = 0, cutR = 0;
    function setCut(v) { cut = v; root.style.setProperty('--cut', v.toFixed(2) + '%'); root.classList.toggle('has-obra', v > .2); root.classList.toggle('all-obra', v > 99.5); var g = $('.vx-grip'); g.setAttribute('aria-valuenow', Math.round(v)); $$('.vx-work').forEach(function (e) { e.classList.toggle('on', state === 'chegada' && !busy && +e.dataset.x < v - 2); }); }
    function cutTo(v, ms) {
        cancelAnimationFrame(cutR); if (calm || !ms) { setCut(v); return Promise.resolve(); }
        return new Promise(function (ok) { var a = cut, t0 = 0; (function f(t) { t0 = t0 || t; var k = clamp(0, 1, (t - t0) / ms); setCut(a + (v - a) * k * k * (3 - 2 * k)); if (k < 1) cutR = requestAnimationFrame(f); else ok(); })(performance.now()); });
    }
    function edge(v) { var g = fit(state), W = root.clientWidth; return v <= 0 ? 0 : v >= 100 ? 100 : clamp(0, 100, (v / 100 * W - g.x) / g.w * 100); }
    function markMode() { [root, modal].forEach(function (r) { $$('.vx-mode button', r).forEach(function (b) { var on = b.dataset.m === mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); }); }
    function setMode(m) { mode = m; markMode(); if (!busy && state !== 'villas') cutTo(edge(MODES[m]), 900); if (!modal.hidden) roomCut(MODES[m] / 100, 900); chips(); }
    var grip = $('.vx-grip'); grip.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); cancelAnimationFrame(cutR); grip.setPointerCapture(e.pointerId); grip.classList.add('on'); });
    grip.addEventListener('pointermove', function (e) { if (!grip.classList.contains('on')) return; var r = frame.getBoundingClientRect(); setCut(clamp(0, 100, (clamp(24, root.clientWidth - 24, e.clientX) - r.left) / r.width * 100)); mode = 'comparar'; markMode(); });
    ['pointerup', 'pointercancel'].forEach(function (n) { grip.addEventListener(n, function () { grip.classList.remove('on'); }); });
    grip.addEventListener('keydown', function (e) { var d = e.key === 'ArrowLeft' ? -4 : e.key === 'ArrowRight' ? 4 : 0; if (d) { e.preventDefault(); setCut(clamp(0, 100, cut + d)); } });
    (TOOLS.fachada || []).forEach(function (t) { var b = el('button', 'vx-work', '<i></i><span><b>' + t[0] + '</b><small>' + t[1] + '</small></span>'); b.type = 'button'; b.dataset.x = t[2]; b.style.left = t[2] + '%'; b.style.top = t[3] + '%'; if (t[2] > 60) b.classList.add('l'); $('.vx-in').appendChild(b); });
    $$('.vx-sw button').forEach(function (b) { if ((DATA.fac || '').indexOf(b.dataset.k) < 0) b.hidden = true; });
    $('.vx-sw').hidden = !DATA.fac;
    $$('.vx-sw button').forEach(function (b) { b.addEventListener('click', function () { var k = b.dataset.k, off = b.getAttribute('aria-pressed') === 'true', ov = $('.vx-ov[data-k="' + k + '"]'); if (!ov.src) ov.src = P + 'fac-' + k + '.webp' + V; b.setAttribute('aria-pressed', off ? 'false' : 'true'); var act = k === 'b' ? !off : off; (ov.decode ? ov.decode().catch(function () { }) : Promise.resolve()).then(function () { ov.classList.toggle('on', act); }); $('em', b).textContent = k === 'b' ? (act ? 'Fechadas' : 'Abertas') : (act ? 'Apagada' : 'Acesa'); if (mode === 'obra') setMode('comparar'); }); });

    /* ── vídeos de transição ── */
    var vids = {};
    function vid(n) {
        if (vids[n]) return vids[n];
        var v = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1; v.preload = 'auto'; v.src = P + n + '.mp4' + V; v.className = 'vx-vid';
        $('.vx-vids').appendChild(v); return (vids[n] = v);
    }
    function play(n, rate) {
        return new Promise(function (ok) {
            var v = vid(n), done = false, wd;
            function end() { if (done) return; done = true; clearTimeout(wd); ok(v); }
            if (calm) return end();
            try { v.currentTime = 0; } catch (e) { }
            v.playbackRate = rate || 1; v.onended = end; v.onerror = end;
            v.onplaying = function () { clearTimeout(wd); wd = setTimeout(end, 6000 / (rate || 1)); $$('.vx-vid').forEach(function (o) { o.classList.toggle('on', o === v); }); root.classList.add('is-film'); };
            wd = setTimeout(end, 4500); var p = v.play(); if (p) p.catch(end);
        });
    }
    function still(s) { $$('.vx-still').forEach(function (e) { e.classList.toggle('on', e.dataset.s === s); }); $$('.vx-back i').forEach(function (e) { e.classList.toggle('on', e.dataset.s === s); }); }
    function mark(s) {
        root.dataset.state = s; var c = document.querySelector('[data-vx-crumb]'); if (c) c.textContent = 'Remodelação · ' + NAMES[s];
        $$('[data-go]', $('.vx-tabs')).forEach(function (b) { var on = b.dataset.go === s; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'true' : 'false'); });
        var a = $('.vx-tabs .on'), i = $('.vx-tabs em'); if (a) { i.style.width = a.offsetWidth + 'px'; i.style.transform = 'translateX(' + a.offsetLeft + 'px)'; }
    }
    /* ── rodar a casa (fachada e pisos) e pintar a fachada ── */
    var SPIN = DATA.spin || {}, SKEY = { chegada: 'f', 0: 'p0', 1: 'p1' }, NF = 24, spinK = 0, spinMode = null, spinImgs = {}, FC = null, facPaint = null, fpT = 0;
    var vin = $('.vx-in'), spinEl = el('img', 'vx-spin'), fcv = el('canvas', 'vx-fpaint'); spinEl.alt = ''; fcv.width = 1440; fcv.height = 960; vin.insertBefore(spinEl, $('.vx-vids')); vin.insertBefore(fcv, $('.vx-vids'));
    function pic(src) { var i = spinImgs[src]; if (!i) { i = spinImgs[src] = new Image(); i.src = P + src + '.webp' + V; i.ready = new Promise(function (ok) { i.onload = i.onerror = ok; }); } return i; }
    function fname(key, k) { return 'spin-' + key + '-' + pad(k); }
    function preSpin(key) { for (var i = 1; i < NF; i++) pic(fname(key, i)); }
    function spinTo(k) {
        var key = SKEY[state]; if (!key || !SPIN[key] || busy) return;
        k = (k % NF + NF) % NF; var im = k ? pic(fname(key, k)) : null; spinK = k; preSpin(key);
        (im ? im.ready : Promise.resolve()).then(function () {
            if (spinK !== k || SKEY[state] !== key) return;
            if (k && spinMode === null) { spinMode = mode; cancelAnimationFrame(cutR); setCut(0); }
            if (k) spinEl.src = im.src;
            root.classList.toggle('is-spun', !!k);
            $$('.vx-hot').forEach(function (b) { var q = k ? SPIN[key][k][b.dataset.k] : HOT[state === 'chegada' ? 'fac' : key][b.dataset.k]; if (!q) return; b.style.left = q[0] + '%'; b.style.top = q[1] + '%'; b.hidden = !!k && ((key === 'f' && k > 4 && k < 20) || q[0] < 2 || q[0] > 98 || q[1] < 4 || q[1] > 94); });
            if (!k && spinMode !== null) { var m = spinMode; spinMode = null; if (mode === m) cutTo(edge(MODES[mode]), 600); }
            paintFac();
        });
    }
    /* botão discreto: uma volta completa, devagar */
    var gira = $('.vx-gira'), giraT = 0;
    function giraStop() { clearInterval(giraT); giraT = 0; gira.classList.remove('on'); $('span', gira).textContent = 'Girar casa'; }
    gira.addEventListener('click', function () {
        if (giraT) return giraStop(); var key = SKEY[state]; if (!key || !SPIN[key] || busy) return;
        preSpin(key); gira.classList.add('on'); $('span', gira).textContent = 'Parar';
        var id = giraT = setInterval(function () { }, 1e6);
        Promise.all(Array.apply(null, Array(NF - 1)).map(function (_, i) { return pic(fname(key, i + 1)).ready; })).then(function () {
            if (giraT !== id) return; clearInterval(id);
            giraT = setInterval(function () { if (SKEY[state] !== key || busy) return giraStop(); spinTo(spinK + 1); if (spinK === 0) giraStop(); }, 170);
        });
    });
    root.addEventListener('pointerdown', function (e) { if (giraT && !e.target.closest('.vx-gira')) giraStop(); });
    function spinReset() { giraStop(); spinK = 0; spinMode = null; root.classList.remove('is-spun'); fcv.classList.remove('on'); if (facPaint) facPaint.close(); }
    var sd = null;
    root.addEventListener('pointerdown', function (e) { sd = null; if (busy || !SKEY[state] || e.button > 0 || !e.target.closest('.vx-stage') || e.target.closest('button,.vx-grip')) return; sd = { x: e.clientX, y: e.clientY, k: spinK, on: false }; });
    window.addEventListener('pointermove', function (e) { if (!sd) return; var dx = e.clientX - sd.x; if (!sd.on) { if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(e.clientY - sd.y)) return; sd.on = true; preSpin(SKEY[state]); } var k = sd.k - Math.round(dx / 26); if (((k % NF) + NF) % NF !== spinK) spinTo(k); });
    ['pointerup', 'pointercancel'].forEach(function (n) { window.addEventListener(n, function () { sd = null; }); });
    var FW = 1440, FH = 960, fref = 0, work = document.createElement('canvas'); work.width = FW; work.height = FH;
    function pixels(img) { var c = work.getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0, FW, FH); return c.getImageData(0, 0, FW, FH).data; }
    function paintFac() {
        var token = ++fpT, k = spinK; if (!FC || state !== 'chegada') return fcv.classList.remove('on');
        var base = k ? pic(fname('f', k)) : $('.vx-still[data-s="chegada"] img'), m = pic('fm-' + pad(k)), m0 = pic('fm-00'), b0 = $('.vx-still[data-s="chegada"] img');
        fcv.classList.remove('on');
        Promise.all([m.ready, m0.ready, base.decode ? base.decode().catch(function () { }) : base.ready, b0.decode ? b0.decode().catch(function () { }) : 0]).then(function () {
            if (token !== fpT) return; var i, l;
            if (!fref) { var M0 = pixels(m0).slice(), B0 = pixels(b0), h = [], n = 0; for (i = 0; i < M0.length; i += 16) if (M0[i] > 200) { l = .299 * B0[i] + .587 * B0[i + 1] + .114 * B0[i + 2]; h.push(l); n++; } h.sort(function (a, b) { return a - b; }); fref = n ? h[n * .7 | 0] : 150; }
            var mk = pixels(m).slice(), px = pixels(base), out = fcv.getContext('2d').createImageData(FW, FH), o = out.data, col = FC, tint = [1.04, .98, .9], hi = [255, 245, 224];
            for (i = 0; i < o.length; i += 4) {
                if (mk[i] < 90) continue; l = (.299 * px[i] + .587 * px[i + 1] + .114 * px[i + 2]) / fref;
                var s = Math.pow(l, .85), w = clamp(0, 1, (l - 1.35) / .95);
                for (var j = 0; j < 3; j++) { var v = col[j] * s * tint[j]; v = v + (hi[j] - v) * w; o[i + j] = v > 255 ? 255 : v; }
                o[i + 3] = Math.min(255, (mk[i] - 90) * 1.7);
            }
            fcv.getContext('2d').putImageData(out, 0, 0); fcv.classList.add('on');
        });
    }
    function go(s) {
        if (!busy && s === state && spinK) spinTo(0);
        if (busy || s === state) return Promise.resolve();
        clean(false); spinReset();
        var a = ORDER.indexOf(state), b = ORDER.indexOf(s), steps = [], i; busy = true; menu(false); band(null);
        for (i = a; i < b; i++) steps.push([CLIP[i], ORDER[i + 1]]); for (i = a; i > b; i--) steps.push([CLIP[i - 1] + '-r', ORDER[i - 1]]);
        root.classList.add('is-moving'); mark(s); steps.forEach(function (x) { vid(x[0]); });
        var rate = steps.length > 1 ? 1.35 : 1, chain = Promise.all([cutTo(0, cut > 1 ? 450 : 0)]); root.classList.add('no-ov');
        steps.forEach(function (x) { chain = chain.then(function () { layout(x[1], calm ? 0 : 1700 / rate); still(x[1]); return play(x[0], rate); }); });
        return chain.then(function () {
            state = s; light(time); root.classList.remove('is-film'); layout(s, 0); hots(s); floorSel(s); paintFac();
            setTimeout(function () { $$('.vx-vid').forEach(function (v) { v.classList.remove('on'); }); root.classList.remove('is-moving', 'no-ov'); busy = false; preload(); if (s !== 'villas') cutTo(edge(MODES[mode]), 1300); }, calm ? 0 : 260);
        });
    }
    function preload() { var i = ORDER.indexOf(state); if (navigator.connection && navigator.connection.saveData) return; if (i < 3) vid(CLIP[i]); if (i > 0) setTimeout(function () { vid(CLIP[i - 1] + '-r'); }, 1200); }

    /* ── pontos numerados ── */
    function hots(s) {
        var box = $('.vx-hots'), key = s === 'chegada' ? 'fac' : s === '0' ? 'p0' : s === '1' ? 'p1' : null; box.innerHTML = ''; if (!key) return;
        var set = HOT[key], n = 0;
        Object.keys(ROOMS).forEach(function (k) {
            var p = set[k]; if (!p) return; var r = ROOMS[k], b = el('button', 'vx-hot'); b.type = 'button'; b.dataset.k = k; b.style.left = p[0] + '%'; b.style.top = p[1] + '%'; b.style.animationDelay = (n++ * 45) + 'ms'; b.setAttribute('aria-label', r.t + ' — ver obra e resultado em 360°');
            b.innerHTML = '<b>' + pad(r.n) + '</b>';
            if (key !== 'fac') { var c = el('span', 'vx-tip' + (p[0] > 62 ? ' l' : '') + (p[1] > 60 ? ' u' : p[1] < 25 ? ' d' : ''), '<img src="' + P + 't-' + k + '.webp' + V + '" alt="" width="640" height="360"><strong><i>' + pad(r.n) + '</i>' + r.t + '</strong><small>' + r.s + '</small><em>Obra e resultado &nbsp;·&nbsp; 360°</em>'); b.appendChild(c); }
            b.addEventListener('click', function () { open(k, b); }); b.addEventListener('mouseenter', function () { glow(k); }); b.addEventListener('mouseleave', function () { glow(null); });
            box.appendChild(b);
        });
    }
    function glow(k) { $$('.vx-hot,.vx-card,.vx-list button').forEach(function (e) { e.classList.toggle('hi', !!k && e.dataset.k === k); }); }

    /* ── pisos na fachada: faixa dourada + cartão + linha de ligação ── */
    var bands = {}, pre = ['0', '1'].map(function (f) { var i = new Image(); i.src = P + 'm-p' + f + '.webp' + V; return i; });
    ['1', '0'].forEach(function (f) {
        var a = HOT.fac['a' + f], b = HOT.fac['b' + f], e = el('button', 'vx-band'); e.type = 'button'; e.setAttribute('aria-label', 'Abrir ' + NAMES[f]);
        e.style.cssText = 'left:' + a[0] + '%;width:' + (b[0] - a[0]) + '%;top:' + b[1] + '%;height:' + (a[1] - b[1]) + '%';
        e.addEventListener('mouseenter', function () { band(f); }); e.addEventListener('mouseleave', function (ev) { if (!ev.relatedTarget || !ev.relatedTarget.closest || !ev.relatedTarget.closest('.vx-floor')) band(null); });
        e.addEventListener('focus', function () { if (!touch) band(f); }); e.addEventListener('blur', function () { band(null); }); e.addEventListener('click', function () { go(f); });
        $('.vx-bands').appendChild(e); bands[f] = e;
    });
    var fl = $('.vx-floor'); fl.addEventListener('click', function () { if (fl.dataset.f) go(fl.dataset.f); }); fl.addEventListener('mouseleave', function () { band(null); });
    function band(f) {
        if (f !== null && (state !== 'chegada' || busy)) return;
        Object.keys(bands).forEach(function (k) { bands[k].classList.toggle('on', k === f); }); fl.classList.toggle('on', f !== null);
        if (f === null) return wire(null);
        if (fl.dataset.f !== f) { fl.dataset.f = f; $('img', fl).src = P + 'm-p' + f + '.webp' + V; $('strong', fl).textContent = f === '1' ? 'Suites privadas' : 'Sala e piscina'; $('small', fl).textContent = f === '1' ? 'Suite principal e quartos' : 'Sala, jantar, cozinha e terraço'; }
        wire(f);
    }
    function wire(f) {
        svg.innerHTML = ''; if (f === null || touch) return; var R = root.getBoundingClientRect(), b = bands[f].getBoundingClientRect(), c = fl.getBoundingClientRect();
        var x = Math.min(b.right, R.right - 46) - R.left, y = Math.max(b.top + b.height / 2 - R.top, 84 + fl.offsetHeight + 34), cx = Math.min(c.right - R.left - 34, Math.max(x + 26, c.left - R.left + 60)), cy = 84 + fl.offsetHeight;
        svg.innerHTML = '<path pathLength="1" d="M' + x + ' ' + y + 'H' + (cx - 8) + 'Q' + cx + ' ' + y + ' ' + cx + ' ' + (y - 8) + 'V' + cy + '"/><circle cx="' + x + '" cy="' + y + '" r="3.5"/>';
    }

    /* ── cartões da chegada ── */
    ['sala', 'suite', 'piscina'].forEach(function (k) {
        var r = ROOMS[k], b = el('button', 'vx-card', '<img src="' + P + 't-' + k + '.webp' + V + '" alt="" width="640" height="360"><span><strong>' + r.t + '</strong><small>' + r.c + '</small></span>'); b.type = 'button'; b.dataset.k = k;
        b.addEventListener('mouseenter', function () { glow(k); }); b.addEventListener('mouseleave', function () { glow(null); }); b.addEventListener('click', function () { open(k, b); }); $('.vx-cards').appendChild(b);
    });

    /* ── menu lateral em acordeão ── */
    var mn = $('.vx-menu'), list = $('.vx-list');
    ['0', '1'].forEach(function (f) {
        var g = el('div', 'vx-grp'); g.dataset.f = f; var h = el('button', 'vx-fl', '<i>' + f + '</i><span>' + NAMES[f] + '</span><u></u>'); h.type = 'button'; h.addEventListener('click', function () { if (state !== f) go(f); else g.classList.toggle('open'); }); g.appendChild(h);
        var ul = el('div', 'vx-items'), inn = el('div'); Object.keys(ROOMS).forEach(function (k) {
            var r = ROOMS[k]; if (r.f !== f) return; var b = el('button', '', '<i>' + pad(r.n) + '</i>' + r.t); b.type = 'button'; b.dataset.k = k;
            b.addEventListener('mouseenter', function () { glow(k); }); b.addEventListener('mouseleave', function () { glow(null); }); b.addEventListener('click', function () { menu(false); open(k, $('.vx-pick')); }); inn.appendChild(b);
        }); ul.appendChild(inn); g.appendChild(ul); list.appendChild(g);
    });
    function floorSel(s) { $('.vx-pick span').textContent = (NAMES[s] || ''); $('.vx-pick i').textContent = s; $$('.vx-grp').forEach(function (g) { var on = g.dataset.f === s; g.classList.toggle('open', on); g.classList.toggle('cur', on); }); }
    function menu(o) { mn.classList.toggle('open', o); root.classList.toggle('is-menu', o); $('.vx-pick').setAttribute('aria-expanded', o ? 'true' : 'false'); if (!o) glow(null); }
    $('.vx-pick').addEventListener('click', function () { menu(!mn.classList.contains('open')); });
    document.addEventListener('click', function (e) { if (!mn.contains(e.target)) menu(false); });

    /* ── visor 360°: um retângulo e um shader; mistura obra, casa pronta e cada módulo ── */
    var cv = $('canvas', modal), gl = null, U = {}, texs = {}, cur = null, yaw = 0, pit = 0, vy = 0, vp = 0, auto = true, raf = 0, drag = null, lastF = null, alive = 0, fov = 80, turn = null, mv = 0, mvS = null, adT = 0, adOn = false, tvc = null;
    var down = null, SFX = window.EAJ_SFX, PT = [null, null, null, null, null], paint = null, pick = null, bathT = 0, chT = 0, moved = 0, small = window.innerWidth < 820, rcut = 0, rT = null, W8 = {}, ON = {}, temp = 22, tv = null, tvN = 0, T0 = performance.now();
    var MOD = {
        l: ['Luzes', 'bulb', 1, 'Acesas', 'Apagadas'], i: ['Luz interior', 'home', 1, 'Acesa', 'Apagada'], x: ['Luz exterior', 'bulb', 1, 'Acesa', 'Apagada'], w: ['Luz da piscina', 'wave', 1, 'Acesa', 'Apagada'],
        b: ['Estores', 'blinds', 0, 'Fechados', 'Abertos'], ct: ['Cortinas', 'curtain', 0, 'Fechadas', 'Abertas'], tv: ['Televisão', 'tv', 0, 'Ligada', 'Desligada'], ac: ['Climatização', 'snow', 0, '', 'Desligada'], sh: ['Chuveiro', 'shower', 0, 'Aberto', 'Fechado'],
        t: ['Banheira', 'bath', 1, 'Cheia', 'Vazia'], f: ['Lareira', 'flame', 1, 'Acesa', 'Apagada'],
        hb: ['Placa', 'flame', 0, 'A cozinhar', 'Desligada'], tp: ['Torneira', 'bath', 0, 'Aberta', 'Fechada'], fo: ['Forno', 'home', 0, 'Ligado', 'Desligado'], ex: ['Exaustor', 'snow', 0, 'Ligado', 'Desligado'],
        es: ['Luz da escada', 'bulb', 0, 'Acesa', 'Apagada'],
        c1: ['Carro vermelho', 'car', 0, 'Faróis ligados', 'Recolhido'], c2: ['Carro azul', 'car', 0, 'Faróis ligados', 'Recolhido'], ch: ['Carregador', 'plug', 0, 'A carregar', 'Parado']
    };
    var FS = 'precision highp float;varying vec2 q;uniform vec2 f;uniform float y,p,cut,T,ws,wt,wa,hot,wp,fk;uniform vec3 w;uniform vec3 md;uniform sampler2D t,o,a,b,c,m,v,wl,sm;uniform float sh,zc,wf,kh,ko,kx,wr;uniform vec4 p0,p1,p2,p3,p4;uniform float cr,es,stf,gd,tod,ou,hm;uniform vec2 kar;uniform sampler2D kt,ft;uniform float cc,cn,lf,dy,hk;uniform vec4 jw[11];uniform vec2 jz[11];uniform vec3 fo,fu,fv,ho,hu,hv,eo,eu,ev,vo,vu,vv;uniform float wb;uniform vec3 to,tu,tw,ao,au,av,so,su,sv,po,pu,pv,bo,bu,bv;' +
        'float h(vec2 x){return fract(sin(dot(x,vec2(41.3,289.1)))*43758.5);}float n(vec2 x){vec2 i=floor(x),r=fract(x);r=r*r*(3.-2.*r);return mix(mix(h(i),h(i+vec2(1.,0.)),r.x),mix(h(i+vec2(0.,1.)),h(i+1.),r.x),r.y);}' +
        'vec3 pl(vec3 d,vec3 k,vec3 u,vec3 e){vec3 g=cross(u,e);float z=dot(d,g),s=dot(k,g)/(abs(z)<1e-5?1e-5:z);vec3 r=d*s-k;return vec3(dot(r,u)/dot(u,u),dot(r,e)/dot(e,e),s);}' +
        'float dn(float k,float la){return smoothstep(-.05,.05,la-mix(1.05,-1.05,k));}' +
        'float fb(vec2 x){return n(x)*.55+n(x*2.1+7.)*.3+n(x*4.3+3.)*.15;}' +
        'bool in1(vec3 r){return r.z>0.&&abs(r.x)<1.&&abs(r.y)<1.;}' +
        /* persiana: a lâmina desce com as réguas; o resto da sala escurece em proporção */
        'vec3 amb(vec3 c,vec2 uv,float la){float dk=smoothstep(.52,.1,tod),nk=smoothstep(.6,.96,tod);if(dk+nk<=0.)return c;' +
        'float L=dot(c,vec3(.299,.587,.114));float win=ou>.5?1.:(hm>.5?step(.5,texture2D(sm,uv).r):0.);' +
        'float sky=win*max(smoothstep(-.01,.07,c.b-c.g),smoothstep(.08,.16,c.r-c.g)*step(abs(la-.07),.17)*smoothstep(.3,.45,L))*(1.-smoothstep(1.25,1.45,c.g/(c.r+.001)));' +
        'vec3 dsky=la>0.?mix(vec3(.80,.88,.97),vec3(.33,.56,.90),smoothstep(0.,.55,la)):mix(vec3(.52,.68,.80),vec3(.20,.42,.58),smoothstep(0.,.25,-la));dsky+=(L-.5)*(la>0.?.45:.3);' +
        'vec3 nsky=mix(vec3(.05,.075,.15),vec3(.008,.018,.055),smoothstep(0.,.5,la))*(la>0.?1.:.75)+(L-.45)*.05;' +
        'vec2 g=uv*vec2(520.,190.),id=floor(g);float h=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453);if(la>.04&&h>.988)nsky+=smoothstep(.45,.05,length(fract(g)-.5))*.8;' +
        'vec3 dc=win>.5?pow(max(c,0.),vec3(.78))*vec3(1.08,1.12,1.16):pow(max(c,0.),vec3(.9))*1.07;' +
        'vec3 nc=c*(win>.5?mix(vec3(.30,.38,.62),vec3(1.),smoothstep(.55,.92,L)):mix(vec3(.72,.72,.80),vec3(1.),smoothstep(.65,.95,L)));' +
        'c=mix(c,mix(dc,dsky,sky),dk);return mix(c,mix(nc,nsky,sky),nk);}' +
        'vec3 sv2(sampler2D s2,float k,float bl,vec2 uv,vec3 B,vec3 c0,float la){if(k<=0.)return c0;vec3 V=texture2D(s2,uv).rgb;vec3 R=min((V+.018)/(B+.018),vec3(5.));' +
        'if(bl<.5)return c0*mix(vec3(1.),R,k);if(hk>.5){if(sh<.5||texture2D(sm,uv).r<.5)R=min(R,vec3(1.15));return c0*mix(vec3(1.),R,k);}if(sh<.5)return c0*mix(vec3(1.),R,dn(k,la));vec3 M=texture2D(sm,uv).rgb;if(M.r<.5)return c0*mix(vec3(1.),R,k);float z=M.g*3.3,zb=(1.-k)*3.12,mo=smoothstep(.0,.03,k)*smoothstep(1.,.97,k);if(z<zb)return c0*(1.-.34*smoothstep(.2,0.,zb-z)*mo*step(gd,.5));' +
        'if(gd>.5){float u=fract((z-zb)/.52);vec3 G=vec3(.55,.53,.50)*mix(.82,1.08,smoothstep(0.,2.6,z))*(1.-.82*w.x);' +
        'G*=mix(.9,1.08,smoothstep(.08,.95,u));G*=1.-.65*smoothstep(.07,.035,u);G*=1.+.28*smoothstep(.14,.1,u)*step(.07,u);G*=1.-.28*(smoothstep(.04,.02,abs(u-.42))+smoothstep(.04,.02,abs(u-.72)));G*=1.+.2*(smoothstep(.035,.015,abs(u-.47))+smoothstep(.035,.015,abs(u-.77)));G*=1.-.4*smoothstep(2.65,3.05,z);return z-zb<.08?vec3(.02):G;}' +
        'float dv=.072/max(M.b*16.,.6)/1.885;vec3 A=(V+texture2D(s2,uv+vec2(0.,dv*.33)).rgb+texture2D(s2,uv-vec2(0.,dv*.33)).rgb)/3.;float ph=fract((z-zb)/.075);float pr=mix(.75,1.14,smoothstep(.0,.8,ph))*mix(.72,1.,smoothstep(.0,.3,ph))*(1.-.22*smoothstep(.8,1.,ph));' +
        'vec3 X=mix(A*pr,V,smoothstep(.93,1.,k));float bz=(z-zb)/.085;if(bz<1.&&k<.999){float L=dot(X,vec3(.299,.587,.114));vec3 bar=mix(vec3(L),X,.35)*(.5+.62*smoothstep(.1,.62,bz)-.22*smoothstep(.72,.95,bz));return mix(vec3(.04),bar,smoothstep(.0,.12,bz));}return X;}' +
        /* estore de enrolar (caixa, calhas, lâminas com ranhuras) e cortinas de cetim */
        'vec3 drape(vec3 c,vec2 uv,vec3 D){' +
        'if(cc<=0.&&cn<=0.)return c;vec4 K=texture2D(kt,uv);if(K.a<.004)return c;' +
        'float best=1e5,a=0.,u=0.,v=0.,W=1.,H=1.;for(int i=0;i<11;i++){vec4 q_=jw[i];float den=q_.x<.5?D.y:D.x,t=q_.y/(abs(den)<1e-4?1e-4:den);if(t>0.&&t<best){float al=(q_.x<.5?D.x:D.y)*t,z=D.z*t;' +
        'if(al>q_.z-.07&&al<q_.w+.07&&z>jz[i].x-.07&&z<jz[i].y+.07){best=t;a=al;W=q_.w-q_.z;H=jz[i].y-jz[i].x;u=clamp((al-q_.z)/W,0.,1.);v=clamp((z-jz[i].x)/H,0.,1.);}}}' +
        'if(best>9e4)return c;float x=u*W,y=v*H,top=(1.-v)*H,e=min(x,W-x);vec3 o=c;float aa=best*.0022;' +
        'if(cc>0.){float on=smoothstep(0.,.05,cc),BOX=.2,vb=(1.-BOX/H+.01)*(1.-cc)-.02*cc,dd=(v-vb)*H;' +
        'if(dd>=0.){float P=.062,s=fract(dd/P),id=floor(dd/P),far=smoothstep(.6,.2,aa/P);' +
        'float cur=.80+.22*sin(3.14159*clamp((s-.13)/.87,0.,1.));cur+=.09*smoothstep(.12,0.,abs(s-.80));cur-=.07*smoothstep(.07,0.,abs(s-.47));' +
        'float gap=1.-smoothstep(.10,.16,s);cur=mix(cur,.42,gap);cur=mix(.86,cur,far);' +
        'vec3 col=vec3(.815,.805,.775)*cur*(.985+.03*h(vec2(id,3.)))*(.90+.12*v)*(1.+(n(vec2(x*90.,y*90.))-.5)*.035);' +
        'float cl=smoothstep(.82,1.,cc)*(H+.3),open=smoothstep(cl-.25,cl,dd)*step(P*.5,dd);' +
        'float fx=fract(x/.085),dash=smoothstep(.10,.18,fx)*(1.-smoothstep(.62,.70,fx))*smoothstep(.015,.045,s)*(1.-smoothstep(.12,.16,s));' +
        'vec3 sky=mix(vec3(.07,.10,.19),vec3(1.,.97,.90),dy);' +
        'col=mix(col,sky,mix(.16*gap,dash,far)*open*.95);' +
        'col+=vec3(.09,.075,.05)*dy*open*smoothstep(.45,.16,s)*.6;' +
        'col*=1.-.30*smoothstep(.22,0.,H-BOX-y);' +
        'if(dd<.085){float t=dd/.085;col=vec3(.80,.79,.765)*(.62+.34*t+.16*exp(-pow((t-.72)*7.,2.))-.14*smoothstep(.05,0.,abs(t-.45)));if(t<.14)col=vec3(.06);}' +
        'o=mix(o,col*lf,on);}else o*=1.-.40*smoothstep(.22,0.,-dd)*on;' +
        'if(e<.075){float t=e/.075;vec3 col=vec3(.76,.75,.73)*(.78+.3*exp(-pow((t-.28)*5.,2.)));col=mix(col,vec3(.10),smoothstep(.66,.72,t)*(1.-smoothstep(.86,.92,t)));col*=mix(1.,.8,smoothstep(.92,1.,t));o=mix(o,col*lf,on);}' +
        'if(top<BOX){float t=top/BOX;vec3 col=vec3(.835,.825,.80)*(.99-.17*t*t);col+=.11*exp(-pow((t-.07)*22.,2.));col*=1.-.30*smoothstep(.035,0.,abs(t-.80));col=mix(col,vec3(.30,.29,.27),smoothstep(.93,.99,t));col*=1.-.18*smoothstep(.02,0.,abs(e-.075));o=mix(o,col*lf,on);}}' +
        'if(cn>0.){float on=smoothstep(0.,.04,cn),wd=W*.5+.02,mo=4.*cn*(1.-cn);' +
        'float lead=cn*wd+mo*.06*sin(y*2.1+cn*11.)*(1.-v*.85)-.05*mo*(1.-v)+.012*sin(y*5.+1.)*(1.-cn);' +
        'if(e<lead){float f=e/max(lead,.001),sg=step(.5,u);' +
        'float tu=f*wd/1.55+sg*.43+mo*.025*sin(y*1.7+f*9.+sg*2.)*(1.-v*.6);' +
        'vec3 F=texture2D(ft,vec2(tu,clamp(1.-v,.003,.997))).rgb;' +
        'vec3 col=mix(vec3(dot(F,vec3(.299,.587,.114))),F,.80)*vec3(1.12,1.10,1.06);col+=vec3(.10,.08,.04)*dy*smoothstep(.45,.75,F.r)*.5;' +
        'col*=1.-.28*smoothstep(.95,1.,f)+.12*smoothstep(.035,0.,abs(f-.945));' +
        'col*=1.-.25*smoothstep(.0,.09,.09-y);' +
        'o=mix(o,col*lf,on*smoothstep(0.,.03,lead-e+.012));}else o*=1.-.42*smoothstep(.2,0.,e-lead)*on*step(.02,lead);' +
        'if(top<.11){float t=top/.11;vec3 col=vec3(.90,.88,.84)*(1.-.12*t);col+=.08*exp(-pow((t-.66)*10.,2.));col*=1.-.35*smoothstep(.82,.88,t);o=mix(o,col*lf,on);}else o*=1.-.45*smoothstep(.34,.11,top)*on;}' +
        'return mix(c,o,K.a);}' +
        'void main(){vec3 d=normalize(vec3(q.x*f.x,q.y*f.y,1.));float C=cos(p),S=sin(p);d=vec3(d.x,d.y*C+d.z*S,d.z*C-d.y*S);float lo=atan(d.x,d.z)+y,la=asin(clamp(d.y,-1.,1.));vec3 D=vec3(sin(lo)*cos(la),cos(lo)*cos(la),sin(la));vec2 uv=vec2(fract(lo/6.2831853+.5),.5-la/1.88495559);' +
        'if((q.x*.5+.5)<cut){gl_FragColor=vec4(amb(texture2D(o,uv).rgb,uv,la),1.);return;}vec3 P=vec3(9.);if(wp>0.){P=pl(D,po,pu,pv);if(P.z>0.&&abs(P.x)<1.&&abs(P.y)<1.){vec2 g=vec2(P.x*7.2,P.y*1.9)*2.2;uv+=vec2(n(g+T*.7)-.5,n(g.yx*1.3-T*.6)-.5)*.0035/max(1.,P.z*.45);}}' +
        'vec3 B=texture2D(t,uv).rgb,c0=B,e=vec3(.018),k=vec3(md.x>.5?dn(w.x,la):w.x,md.y>.5?dn(w.y,la):w.y,md.z>.5?dn(w.z,la):w.z);' +
        'c0=sv2(a,w.x,md.x,uv,B,c0,la);c0=sv2(b,w.y,md.y,uv,B,c0,la);c0=sv2(c,w.z,md.z,uv,B,c0,la);if(fk>0.)c0+=max(B-texture2D(c,uv).rgb,0.)*(n(vec2(T*7.,lo*9.))-.45)*.55*(1.-w.z);' +
        /* carros: espelhos a meio curso e depois abertos com os faróis acesos */
        'if(kar.x+kar.y>0.){float kc=mix(kar.x,kar.y,smoothstep(.44,.56,uv.x));vec3 Hf=texture2D(c,uv).rgb,Fu=texture2D(m,uv).rgb;vec3 V=kc<.5?mix(B,Hf,kc*2.):mix(Hf,Fu,kc*2.-1.);c0+=(V-B)*smoothstep(.015,.07,length(V-B));}' +
        /* tinta nas paredes: mantém a luz e a textura */
        'if(wr+cr>0.){vec3 W=texture2D(wl,uv).rgb;vec4 pc=vec4(0.);float ref=wr;if(min(W.r,min(W.g,W.b))>.5){pc=p4;ref=cr;}else if(W.r>.5&&W.g>.5)pc=p3;else if(W.r>.5)pc=p0;else if(W.g>.5)pc=p1;else if(W.b>.5)pc=p2;if(pc.a>0.&&ref>0.){float L=dot(c0,vec3(.299,.587,.114))/ref;vec3 pt=pc.rgb*pow(max(L,0.),.85)*vec3(1.04,.98,.9);pt=mix(pt,vec3(1.,.96,.88),smoothstep(1.35,2.3,L));c0=mix(c0,clamp(pt,0.,1.),smoothstep(.0,1.,max(W.r,max(W.g,W.b))*2.-1.)*pc.a);}}' +
        /* escada: os degraus acendem um a um, de baixo para cima */
        'if(stf>.5){vec3 M=texture2D(sm,uv).rgb;if(M.b>.12&&M.b>M.r*2.2){float al=min(1.,M.b*1.3),z=M.g/M.b*3.3,on=smoothstep(z-.04,z+.04,es*3.5);float fr=exp(-pow((z-es*3.5)*5.,2.))*step(es,.999)*step(.001,es);c0=mix(c0,mix(c0*.1,c0*1.12,on),al)+vec3(1.,.66,.3)*fr*.8*al;}}' +
        /* lareira: chamas vivas */
        'if(wf>0.){vec3 r=pl(D,fo,fu,fv);if(in1(r)){float hh=r.y*.5+.5,X=r.x*7.;float wob=fb(vec2(X*.9,hh*2.-T*2.2))-.5;float tg=fb(vec2(X*1.6+wob*1.4,T*.9))*.75+fb(vec2(X*3.3-wob,hh*3.5-T*4.2))*.55;float fl=smoothstep(.0,.45,tg-hh*1.05-.12)*smoothstep(1.,.86,abs(r.x))*smoothstep(0.,.08,hh);vec3 fc=mix(vec3(1.,.2,.02),vec3(1.,.62,.08),smoothstep(.02,.4,fl));fc=mix(fc,vec3(1.,.93,.66),smoothstep(.45,.95,fl)*(1.-hh));c0=c0*(1.-fl*.55*wf)+fc*(fl*1.25+exp(-hh*9.)*.22*(.8+.2*n(vec2(T*8.,X))))*wf;' +
        'float sp=step(.985,h(floor(vec2(X*9.,hh*22.-T*9.))))*(1.-hh);c0+=vec3(1.,.6,.2)*sp*wf;}}' +
        /* placa, vapor, forno */
        'if(kh>0.){vec3 r=pl(D,ho,hu,hv);float R=length(r.xy);if(r.z>0.&&R<1.25){float g=smoothstep(.09,.0,abs(R-.92))+smoothstep(.07,.0,abs(R-.72))*.5;c0+=vec3(1.,.22,.04)*g*(.9+.1*sin(T*9.))*kh;}' +
        'vec3 e2=pl(D,eo,eu,ev);if(in1(e2)){float hh=e2.y*.5+.5;float sx=e2.x*(1.6-hh*mix(.8,-.1,kx))+sin(hh*6.-T*2.)*.25*hh;float st=fb(vec2(sx*2.4,hh*3.2-T*mix(1.1,2.6,kx)))*fb(vec2(sx*4.+5.,hh*5.-T*1.7));c0=mix(c0,vec3(.93,.9,.86),clamp(smoothstep(.16,.5,st)*smoothstep(1.,.3,abs(sx))*smoothstep(0.,.15,hh)*smoothstep(1.,.45,hh)*.8,0.,1.)*kh);}}' +
        'if(ko>0.){vec3 r=pl(D,vo,vu,vv);if(in1(r)){float g=smoothstep(1.,.7,abs(r.x))*smoothstep(1.,.6,abs(r.y));vec3 gc=vec3(1.,.5,.12)*(.32+.5*exp(-(r.y+1.)*1.4))*(.93+.07*n(vec2(T*3.,r.x*4.)));c0=mix(c0,c0*.5+gc,g*ko*.85);c0+=vec3(1.,.35,.05)*smoothstep(.06,0.,abs(abs(r.y)-.82))*g*ko*.6;}}' +
        'if(wp>0.&&P.z>0.&&abs(P.x)<1.&&abs(P.y)<1.){vec2 g=vec2(P.x*7.2,P.y*1.9)*1.5;float r=1.-abs(n(g+vec2(T*.5,T*.3))-n(g*1.1-vec2(T*.4,-T*.35)))*7.;c0+=vec3(.55,.95,1.)*pow(max(r,0.),3.)*.16*wp/max(1.,P.z*.3);}' +
        'if(wt>0.){float M=texture2D(m,uv).r;vec3 r=pl(D,to,tu,tw);bool I=r.z>0.&&abs(r.x)<1.&&abs(r.y)<1.;vec3 A=(texture2D(v,vec2(.25,.5)).rgb+texture2D(v,vec2(.5,.5)).rgb+texture2D(v,vec2(.75,.4)).rgb)/3.;if(I)c0=mix(c0,texture2D(v,vec2(r.x*.5+.5,.5-r.y*.5)).rgb,smoothstep(.5,.8,M)*wt*step(abs(r.y),wt));else c0+=min(M,.3)*A*1.5*wt;}' +
        'if(wa>0.){vec3 r=pl(D,ao,au,av);float X=r.x/(1.+.35*r.y);if(r.z>0.&&r.y>0.&&r.y<1.&&abs(X)<1.){float s=n(vec2(X*16.+sin(r.y*5.+T)*.35,r.y*2.4-T*1.5))*n(vec2(X*7.,r.y*1.2-T*.8));c0+=mix(vec3(.62,.86,1.),vec3(1.,.66,.36),hot)*s*(1.-r.y)*smoothstep(0.,.06,r.y)*smoothstep(1.,.7,abs(X))*.85*wa;}}' +
        'if(ws>0.){vec3 r=pl(D,so,su,sv);if(r.z>0.&&abs(r.y)<1.){float X=r.x*mix(.62,1.,.5-r.y*.5);if(abs(r.x)<1.&&(1.-r.y)*.5<ws*1.02){float col=floor(X*26.),s=step(.42,h(vec2(col,3.)))*smoothstep(.5,.12,abs(fract(X*26.)-.5))*smoothstep(.25,.9,fract((r.y*.5)*(2.2+h(vec2(col,1.)))+T*(2.1+h(vec2(col,7.)))));c0+=vec3(.86,.94,1.)*s*.42;}float z=n(vec2(r.x*1.1+T*.12,r.y*1.6-T*.35))*n(vec2(r.x*2.3-T*.1,r.y*3.-T*.5));c0=mix(c0,vec3(.92,.88,.83),z*smoothstep(2.6,.2,abs(r.x))*smoothstep(1.,.4,abs(r.y))*.55*ws);}else if(r.z>0.){}}' +
        'if(wb>0.){vec3 r=pl(D,bo,bu,bv);if(r.z>0.&&abs(r.y)<1.){float X=(r.x+.12*sin(r.y*5.-T*9.))/(1.-.25*(.5-r.y*.5));if(abs(X)<1.)c0=mix(c0,vec3(.85,.93,.97)*(.62+.38*n(vec2(X*3.,r.y*3.+T*9.))),smoothstep(1.,.35,abs(X))*.72*wb);}}' +
        'gl_FragColor=vec4(drape(amb(c0,uv,la),uv,D),1.);}';
    function glInit() {
        if (gl !== null) return; gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }) || false; if (!gl) return;
        function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && window.console) console.warn('visor', gl.getShaderInfoLog(o)); return o; }
        var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 q;void main(){q=a;gl_Position=vec4(a,0.,1.);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
        gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); var L = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(L); gl.vertexAttribPointer(L, 2, gl.FLOAT, false, 0, 0);
        'kt ft cc cn lf dy hk jw jz tod ou hm p4 cr es stf gd kar f y p cut T ws wt wa hot wp fk w md to tu tw ao au av so su sv po pu pv wb bo bu bv t o a b c m v wl sm sh zc wf kh ko kx wr p0 p1 p2 p3 fo fu fv ho hu hv eo eu ev vo vu vv'.split(' ').forEach(function (n) { U[n] = gl.getUniformLocation(p, n); });
        ['t', 'o', 'a', 'b', 'c', 'm', 'v', 'wl', 'sm', 'kt', 'ft'].forEach(function (n, i) { gl.uniform1i(U[n], i); });
        var e = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, e); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0])); par4(); gl.vazio = e;
        cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); gl = null; texs = {}; tvN = 0; });
    }
    function par4() { [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); }); }
    /* cada imagem é carregada só quando faz falta */
    function tex(name) {
        if (texs[name]) return texs[name].p; var e = texs[name] = { t: null };
        e.p = new Promise(function (ok) {
            var im = new Image(); im.decoding = 'async'; im.onerror = function () { delete texs[name]; ok(false); };
            im.onload = function () {
                if (!gl || texs[name] !== e) return ok(false); var src = im, mx = gl.getParameter(gl.MAX_TEXTURE_SIZE); if (im.width > mx) { src = document.createElement('canvas'); src.width = mx; src.height = Math.round(im.height * mx / im.width); src.getContext('2d').drawImage(im, 0, 0, src.width, src.height); }
                e.t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, e.t); var fm = name.indexOf('k-') === 0 ? gl.RGBA : gl.RGB; gl.texImage2D(gl.TEXTURE_2D, 0, fm, fm, gl.UNSIGNED_BYTE, src); par4();
                /* o cetim repete-se na horizontal e usa mipmaps (1024×1024) */
                if (name === 'sat') { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
                ok(true);
            }; im.src = P + name + (small && name.indexOf('mask') < 0 && !/^([wsk]-|sat)/.test(name) ? '-m' : '') + '.webp' + V;
        }); return e.p;
    }
    function bind(i, name) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, texs[name] && texs[name].t || gl.vazio); }
    function has(n) { return !!(texs[n] && texs[n].t); }
    /* estore de enrolar e cortinas de cetim: o botão Estores fecha os dois em sincronia; Cortinas mexe só no tecido */
    var DRAPE = { sala: 1, suite: 1, cozinha: 1, jantar: 1, lounge: 1, banho: 1, closet: 1, quarto2: 1, quarto3: 1, patamar: 1 };
    function ease(x) { return x * x * (3 - 2 * x); }
    /* os vãos envidraçados da casa (eixo, início, fim, plano, base, topo) e o ponto de vista de cada divisão */
    var WIN = [[0, -9.8, -4.85, .08, .02, 3.2], [0, -4.35, 2.15, .08, .02, 3.2], [0, 2.65, 9.8, .08, .02, 3.2], [0, -9, -5, 11.78, 1, 2.6],
        [0, -3.75, 3.75, .08, 3.55, 6.55], [0, 4.25, 9.8, .08, 3.55, 6.55], [0, -9.8, -4.25, .08, 3.55, 6.55],
        [0, -8.6, -5, 11.78, 4.45, 6.15], [0, -1.4, 1.4, 11.78, 3.85, 6.25], [0, 5.2, 8.8, 11.78, 4.45, 6.15], [1, 1.4, 4.2, 9.78, 4.65, 6.05]];
    var EYE = { sala: [4.3, 1.45, 1.62], suite: [1.5, 2.5, 5.05], cozinha: [-5.2, 7.2, 1.5], banho: [6.9, 2.9, 5.05], jantar: [-4.6, 1.8, 1.5], lounge: [-1, 1.6, 1.4], closet: [-5.3, 2.9, 5.05], quarto2: [-5, 10.6, 5.05], quarto3: [5.2, 10.5, 5.05], patamar: [-1.2, 8, 5.05] };
    var WA = new Float32Array(44), WZ = new Float32Array(22), eyeK = null;
    function windows() {
        if (eyeK !== cur) { eyeK = cur; var e = EYE[cur]; WIN.forEach(function (w, i) { var x = w[0] === 0; WA.set([w[0], w[3] - e[x ? 1 : 0], w[1] - e[x ? 0 : 1], w[2] - e[x ? 0 : 1]], i * 4); WZ.set([w[4] - e[2], w[5] - e[2]], i * 2); }); }
        gl.uniform4fv(U.jw, WA); gl.uniform2fv(U.jz, WZ);
    }
    function ready() { return !!DRAPE[cur] && has('k-' + cur) && has('sat'); }
    function drapes(v, ct) {
        var on = ready(); gl.uniform1f(U.hk, on ? 1 : 0); gl.uniform1f(U.cc, on ? v : 0); gl.uniform1f(U.cn, on ? ct : 0); if (!on) return;
        var s = slots(), off = s.indexOf('l') >= 0 ? W8.l || 0 : 0, n = smooth(.6, .96, time / 100);
        bind(9, 'k-' + cur); bind(10, 'sat'); windows(); gl.uniform1f(U.lf, (1 - .48 * off) * (1 - .26 * n)); gl.uniform1f(U.dy, 1 - smooth(.3, .75, time / 100));
    }
    function slots() { return (ROOMS[cur].v || '').split(''); }
    function goal(k) { var on = !!ON[k]; return MOD[k][2] ? (on ? 0 : 1) : (on ? 1 : 0); }
    function draw(dt) {
        var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(small ? 1.5 : 2, window.devicePixelRatio || 1); if (!w) return; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
        var hf = Math.tan((w / h < 1 ? 56 : fov) * Math.PI / 360), vf = hf * h / w, lim = .92 - Math.atan(vf); pit = clamp(-Math.max(0, lim), Math.max(0, lim), pit);
        Object.keys(ON).forEach(function (k) { var a = W8[k] || 0, b = goal(k); if ('lixwbtf'.indexOf(k) >= 0 && k.length === 1 && b && !has('v-' + cur + '-' + k)) return; var sp0 = k === 'b' ? (cur === 'garagem' ? .00025 : .00027) : k === 'ct' ? .00027 : 0; if (k === 'b' && !calm && a !== b && mv !== b) { if (mvS) mvS.stop(); mv = b; mvS = SFX.play(cur === 'garagem' ? 'gate' : 'shutter', { d: Math.abs(b - a) / sp0 / 1000, down: b === 1 }); } var sp = (k === 'b' || k === 'ct' ? sp0 : k === 'es' ? .0006 : k === 't' ? (b ? .0005 : .00019) : k === 'sh' ? .0016 : k === 'c1' || k === 'c2' ? .0009 : .0022) * (dt || 16); W8[k] = calm ? b : a < b ? Math.min(b, a + sp) : Math.max(b, a - sp); });
        if (gl && has('pano-' + cur)) {
            var s = slots(), qd = QUADS[cur] || {}, W = [0, 0, 0], M = [0, 0, 0]; bind(0, 'pano-' + cur); bind(1, 'obra-' + cur); s.forEach(function (k, i) { bind(2 + i, 'v-' + cur + '-' + k); W[i] = has('v-' + cur + '-' + k) ? W8[k] || 0 : 0; M[i] = k === 'b' ? 1 : 0; if (M[i] && cur !== 'garagem') W[i] = ease(W[i]); });
            drapes(s.indexOf('b') >= 0 && has('v-' + cur + '-b') ? ease(W8.b || 0) : 0, ease(W8.ct || 0));
            gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.f, hf, vf); gl.uniform1f(U.y, yaw); gl.uniform1f(U.p, pit); gl.uniform1f(U.cut, has('obra-' + cur) ? rcut : 0); gl.uniform1f(U.T, ((performance.now() - T0) / 1000) % 600); gl.uniform3fv(U.w, W.slice(0, 3)); gl.uniform3fv(U.md, M.slice(0, 3)); var car = has('v-' + cur + '-c') && has('v-' + cur + '-h') && cur === 'garagem'; gl.uniform2f(U.kar, car ? W8.c1 || 0 : 0, car ? W8.c2 || 0 : 0);
            function q3(a, b, c, Q) { if (Q) { gl.uniform3fv(U[a], Q[0]); gl.uniform3fv(U[b], Q[1]); gl.uniform3fv(U[c], Q[2]); } }
            q3('to', 'tu', 'tw', qd.tv); q3('ao', 'au', 'av', qd.ac); q3('so', 'su', 'sv', qd.sh); q3('po', 'pu', 'pv', qd.pool); q3('bo', 'bu', 'bv', qd.tap); var tapk = ROOMS[cur].m.indexOf('tp') >= 0 ? W8.tp || 0 : (ON.t ? smooth(.01, .06, W8.t || 0) : 0); gl.uniform1f(U.wb, qd.tap ? tapk : 0);
            q3('fo', 'fu', 'fv', qd.fire); q3('ho', 'hu', 'hv', qd.hob); q3('eo', 'eu', 'ev', qd.steam); q3('vo', 'vu', 'vv', qd.oven);
            gl.uniform1f(U.wf, qd.fire && !calm ? 1 - (W8.f || 0) : 0); gl.uniform1f(U.kh, qd.hob ? W8.hb || 0 : 0); gl.uniform1f(U.kx, W8.ex || 0); gl.uniform1f(U.ko, qd.oven ? W8.fo || 0 : 0);
            var shm = has('s-' + cur); if (shm) bind(8, 's-' + cur); gl.uniform1f(U.tod, time / 100); gl.uniform1f(U.ou, /terraco|piscina|varanda/.test(cur) ? 1 : 0); gl.uniform1f(U.hm, shm ? 1 : 0); gl.uniform1i(U.sm, shm ? 8 : 0); gl.uniform1f(U.sh, shm && (DATA.sm || []).indexOf(cur) >= 0 ? 1 : 0); gl.uniform1f(U.zc, DATA.zc && DATA.zc[cur] || 1.5);
            var wm = has('w-' + cur) && PT.some(Boolean), wr = wm && DATA.wl && DATA.wl[cur] || 0, cr = wm && DATA.cl && DATA.cl[cur] || 0; if (wm) bind(7, 'w-' + cur); gl.uniform1f(U.wr, wr); gl.uniform1f(U.cr, cr); var stf = shm && (DATA.st || []).indexOf(cur) >= 0; gl.uniform1f(U.stf, stf ? 1 : 0); gl.uniform1f(U.es, W8.es || 0); gl.uniform1f(U.gd, cur === 'garagem' ? 1 : 0); PT.forEach(function (c, i) { gl.uniform4f(U['p' + i], c ? c[0] / 255 : 0, c ? c[1] / 255 : 0, c ? c[2] / 255 : 0, c ? 1 : 0); });
            gl.uniform1f(U.wa, qd.ac ? W8.ac || 0 : 0); gl.uniform1f(U.hot, smooth(21, 26, temp)); gl.uniform1f(U.ws, qd.sh ? W8.sh || 0 : 0); gl.uniform1f(U.wp, qd.pool ? 1 - .7 * (W8.w || 0) : 0); gl.uniform1f(U.fk, s[2] === 'f' && has('v-' + cur + '-f') && !calm ? 1 : 0);
            var tw = qd.tv && has('mask-' + cur) ? W8.tv || 0 : 0; gl.uniform1f(U.wt, tw);
            if (tw) { bind(5, 'mask-' + cur); gl.activeTexture(gl.TEXTURE6); if (!texs.tv) { texs.tv = { t: gl.createTexture() }; gl.bindTexture(gl.TEXTURE_2D, texs.tv.t); par4(); } gl.bindTexture(gl.TEXTURE_2D, texs.tv.t); if (window.EAJPromo && (tvN++ % 3 === 0)) { if (!tvc) { tvc = document.createElement('canvas'); tvc.width = 640; tvc.height = 360; } window.EAJPromo.draw(tvc, (performance.now() - adT) / 1000); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, tvc); } }
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        /* etiquetas das ferramentas acompanham a vista */
        var C = Math.cos(pit), S = Math.sin(pit); $$('.vx-work', modal).forEach(function (e) {
            var a = +e.dataset.y * Math.PI / 180 - yaw, b = +e.dataset.p * Math.PI / 180, x = Math.cos(b) * Math.sin(a), y = Math.sin(b), z = Math.cos(b) * Math.cos(a), Y = y * C - z * S, Zz = y * S + z * C, X = x / Zz / hf * .5 + .5, Q = .5 - Y / Zz / vf * .5, on = Zz > .1 && X > .02 && X < Math.min(.98, rcut - .015) && Q > .04 && Q < .9;
            e.classList.toggle('on', on); e.classList.toggle('l', X > .62 && w > 520); e.classList.toggle('c', w <= 520); if (w <= 520) e.lastChild.style.left = (clamp(8, w - 226, X * w - 109) - X * w + 13) + 'px'; if (on) e.style.transform = 'translate(' + (X * w).toFixed(1) + 'px,' + (Q * h).toFixed(1) + 'px)';
        });
        var ch = $('.vx-charge', modal);
        if (ch) {
            var on = cur === 'garagem' && ON.ch && QUADS.garagem && QUADS.garagem.cable && rcut < .02; ch.hidden = !on;
            if (on) {
                var now = performance.now() - chT, P3 = QUADS.garagem.cable, put = function (e, o) { var x = o[0], y = o[2], z = o[1], cy = Math.cos(yaw), sy = Math.sin(yaw), xr = x * cy - z * sy, zr = x * sy + z * cy, Y = y * C - zr * S, Zz = y * S + zr * C; e.style.display = Zz > .1 ? '' : 'none'; e.style.transform = 'translate(' + ((xr / Zz / hf * .5 + .5) * w).toFixed(1) + 'px,' + ((.5 - Y / Zz / vf * .5) * h).toFixed(1) + 'px)'; };
                for (var i = 0; i < ch.children.length - 1; i++) { var t = ((now * .00038 + i / (ch.children.length - 1)) % 1) * (P3.length - 1), j = t | 0, f = t - j, a0 = P3[j], a1 = P3[Math.min(P3.length - 1, j + 1)]; put(ch.children[i], [a0[0] + (a1[0] - a0[0]) * f, a0[1] + (a1[1] - a0[1]) * f, a0[2] + (a1[2] - a0[2]) * f]); }
                var lb = ch.lastChild, pc = Math.min(100, 46 + Math.floor(now / 900)); lb.textContent = pc < 100 ? '⚡ A carregar ' + pc + '%' : '⚡ Carregado 100%'; put(lb, [QUADS.garagem.charger[0], QUADS.garagem.charger[1], QUADS.garagem.charger[2] + .55]);
            }
        }
        var g = ((yaw * 180 / Math.PI) % 360 + 360) % 360; $('.vx-deg', modal).textContent = (Math.round(g) % 360) + '°'; $('.vx-cone', modal).style.transform = 'rotate(' + g + 'deg)';
    }
    function loop(t) {
        if (modal.hidden) return; var dt = Math.min(50, t - (alive || t)); alive = t;
        if (rT) { rT.k = Math.min(1, rT.k + dt / rT.ms); rcut = rT.a + (rT.b - rT.a) * rT.k * rT.k * (3 - 2 * rT.k); if (rT.k >= 1) rT = null; showCut(); }
        if (turn) { turn.k = Math.min(1, turn.k + dt / 900); var e = turn.k * turn.k * (3 - 2 * turn.k); yaw = turn.y + turn.dy * e; pit = turn.p + (turn.q - turn.p) * e; if (turn.k >= 1) turn = null; }
        else if (!drag) { if (auto && !calm) yaw += dt * .00005; yaw += vy * dt; pit += vp * dt; vy *= Math.pow(.994, dt); vp *= Math.pow(.992, dt); }
        draw(dt); raf = requestAnimationFrame(loop);
    }
    function showCut() { modal.style.setProperty('--rcut', (rcut * 100).toFixed(2) + '%'); modal.classList.toggle('has-obra', rcut > .002 && rcut < .998); }
    function roomCut(v, ms) { if (calm || !ms) { rcut = v; showCut(); } else rT = { a: rcut, b: v, k: 0, ms: ms }; }
    /* barra de módulos (casa pronta) ou de ferramentas (em obra) */
    function chips() {
        if (!cur) return; var bar = $('.vx-bar', modal), r = ROOMS[cur]; bar.innerHTML = ''; bar.hidden = mode !== 'obra' && !r.m.length; bar.classList.toggle('tools', mode === 'obra');
        if (mode === 'obra') { (TOOLS[cur] || []).forEach(function (t, i) { var b = el('button', '', '<i>' + (i + 1) + '</i><span>' + t[0] + '</span>'); b.type = 'button'; b.addEventListener('click', function () { look(t, i); }); bar.appendChild(b); }); return; }
        withCt(r.m).forEach(function (k) {
            var m = MOD[k], nm = k === 'b' && cur === 'garagem' ? 'Portão' : m[0], b = el('button', 'vx-m', '<svg class="ico"><use href="#vi-' + m[1] + '"/></svg><span>' + nm + '<small></small></span>'); b.type = 'button'; b.dataset.k = k; b.addEventListener('click', function () { flip(k); }); bar.appendChild(b);
            if (k === 'ac') { var s = el('span', 'vx-temp', '<button type="button" aria-label="Baixar temperatura">−</button><output></output><button type="button" aria-label="Subir temperatura">+</button>'), bs = $$('button', s); bs[0].addEventListener('click', function () { heat(-1); }); bs[1].addEventListener('click', function () { heat(1); }); bar.appendChild(s); }
        });
        var to = cur === 'suite' || cur === 'patamar' ? 'varanda' : cur === 'varanda' ? 'suite' : null;
        if (to) { var d = el('button', 'vx-go', '<svg class="ico"><use href="#vi-home"/></svg><span>' + (to === 'varanda' ? 'Ir à varanda' : 'Voltar à suite') + '<small>Abrir a porta</small></span>'); d.type = 'button'; d.addEventListener('click', function () { door(to); }); bar.insertBefore(d, bar.firstChild); bar.hidden = false; }
        chipState();
    }
    function withCt(m) { var i = DRAPE[cur] ? m.indexOf('b') : -1; return i < 0 ? m : [].concat(m.slice(0, i + 1), 'ct', m.slice(i + 1)); }
    function door(to) {
        var v = $('.vx-view', modal), d = el('div', 'vx-door', '<i></i><i></i>'); v.appendChild(d); SFX.play('door'); void d.offsetWidth; d.classList.add('shut');
        setTimeout(function () { open(to); setTimeout(function () { d.classList.remove('shut'); SFX.play('door'); setTimeout(function () { d.remove(); }, 1400); }, 650); }, calm ? 0 : 750);
    }
    function heat(d) { SFX.play('click'); temp = clamp(16, 30, temp + d); if (!ON.ac) flip('ac'); chipState(); }
    function chipState() { $$('.vx-m', modal).forEach(function (b) { var k = b.dataset.k, on = !!ON[k], m = MOD[k]; b.setAttribute('aria-pressed', on ? 'true' : 'false'); $('small', b).textContent = k === 'ac' && on ? (temp >= 24 ? 'Aquecer' : 'Arrefecer') : on ? (k === 'b' && cur === 'garagem' ? 'Fechado' : m[3]) : (k === 'b' && cur === 'garagem' ? 'Aberto' : m[4]); }); var o = $('.vx-temp output', modal); if (o) { o.textContent = temp + '°'; o.parentNode.classList.toggle('on', !!ON.ac); o.parentNode.style.setProperty('--th', temp >= 24 ? '#ffb070' : '#9fd8ff'); } }
    function flip(k) {
        ON[k] = !ON[k]; if (k === 'b' && DRAPE[cur]) ON.ct = ON.b; if (k === 'ch') chT = performance.now(); if (k === 'hb' && ON.hb) aim(QUADS[cur].hob[0]); if (k === 'tp' && ON.tp) aim(QUADS[cur].tap[0]); if (k === 'fo' && ON.fo) aim(QUADS[cur].oven[0]); if (k.length === 1) tex('v-' + cur + '-' + k); if (k === 'c1' || k === 'c2') { tex('v-garagem-h'); tex('v-garagem-c'); }
        if (k === 'tv') { if (ON.tv) { tex('mask-' + cur); adT = performance.now(); tvN = 0; advert(true); aim(QUADS[cur].tv[0]); } else advert(false); }
        if (k === 'ac' && ON.ac) aim(QUADS[cur].ac[0]); if (k === 'sh' && ON.sh) aim(QUADS[cur].sh[0]); if (ROOMS[cur].a && ROOMS[cur].a[k] != null) face([].concat(ROOMS[cur].a[k])[0], [].concat(ROOMS[cur].a[k])[1] || 0);
        chipState(); sound(k);
    }
    function advert(on) { var P_ = window.EAJPromo; if (!P_) return; if (on && !SFX.mute()) { P_.music(true); P_.narrate(true); adOn = true; } else if (!on && adOn) { P_.stopAll(); adOn = false; } }
    var SND = { hb: 'boil', tp: 'water', sh: 'shower', ac: 'air', ex: 'fan' };
    function sound(k) {
        var on = !!ON[k];
        if (k === 'b') return;
        if (k === 'es') { if (on) { SFX.play('on'); } else SFX.play('off'); return; }
        if (k === 'c1' || k === 'c2') { SFX.play('car'); return; }
        if (k === 'ch') { SFX.play(on ? 'beep' : 'off'); return SFX.loop('charge', on); }
        if (k === 'tv') return SFX.play(on ? 'tv' : 'off');
        SFX.play(k === 'hb' && on ? 'gas' : k === 'fo' ? 'beep' : on ? 'on' : 'off');
        if (SND[k]) SFX.loop(SND[k], on); if (k === 't') { SFX.loop('water', on); clearTimeout(bathT); if (on) bathT = setTimeout(function () { SFX.loop('water', false); }, 5200); }
        if (k === 'f') SFX.loop('fire', on);
    }
    function face(y, p) { auto = false; vy = vp = 0; var a = y * Math.PI / 180, d = Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)); if (calm) { yaw += d; pit = p * Math.PI / 180; } else turn = { y: yaw, dy: d, p: pit, q: p * Math.PI / 180, k: 0 }; }
    function aim(o) { face(Math.atan2(o[0], o[1]) * 180 / Math.PI, clamp(-14, 14, Math.atan2(o[2], Math.hypot(o[0], o[1])) * 180 / Math.PI)); }
    function look(t, i) { face(t[2], clamp(-26, 20, t[3])); $$('.vx-work', modal).forEach(function (e, j) { e.classList.toggle('sel', i === j); }); $$('.vx-bar button', modal).forEach(function (e, j) { e.classList.toggle('sel', i === j); }); }
    function load(k) {
        glInit(); if (!gl) { cv.style.background = 'url(' + P + 't-' + k + '.webp' + V + ') center/cover'; return modal.classList.add('ready'); }
        Object.keys(texs).forEach(function (n) { if (n !== 'tv' && n.split('-')[1] !== k) { if (texs[n].t) gl.deleteTexture(texs[n].t); delete texs[n]; } });
        tex('pano-' + k).then(function () { if (cur !== k) return; draw(0); modal.classList.add('ready'); if (paintable(k)) tex('w-' + k); if ((DATA.sm || []).indexOf(k) >= 0 || (DATA.st || []).indexOf(k) >= 0) tex('s-' + k); if (DRAPE[k]) { tex('k-' + k); tex('sat'); } return tex('obra-' + k); }).then(function () { if (cur !== k) return; if (rcut === 0 && mode !== 'pronto') { rcut = 1; roomCut(MODES[mode] / 100, mode === 'obra' ? 0 : 1500); } if (!(navigator.connection && navigator.connection.saveData)) setTimeout(function () { if (cur === k && !modal.hidden) slots().forEach(function (q) { if (ROOMS[k].m.indexOf(q) >= 0) tex('v-' + k + '-' + q); }); }, 900); });
    }
    function paintable(k) { return !!(DATA.wl && DATA.wl[k] || DATA.cl && DATA.cl[k]); }
    function open(k, from) {
        modal.classList.remove('is-clean'); if (paint) paint.close();
        var r = ROOMS[k]; cur = k; lastF = from || lastF; yaw = r.h * Math.PI / 180; pit = 0; vy = vp = 0; auto = true; turn = rT = null; SFX.stop(); clearTimeout(bathT); rcut = 0; showCut(); ON = {}; W8 = {}; advert(false); if (mvS) mvS.stop(); mvS = null; mv = 0; modal.classList.remove('ready');
        withCt(r.m).forEach(function (q) { ON[q] = !!MOD[q][2] || q === 'es'; W8[q] = 0; });
        $('.vx-ph', modal).src = P + 't-' + k + '.webp' + V; $('h2', modal).textContent = r.t; $('footer p', modal).textContent = r.s; $('.vx-bc', modal).textContent = 'Remodelação  ·  ' + (r.f === '0' ? 'Piso 0' : 'Piso 1') + '  ·  Divisão ' + pad(r.n);
        var tl = $('.vx-works', modal); tl.innerHTML = ''; (TOOLS[k] || []).forEach(function (t, i) { var b = el('button', 'vx-work', '<i></i><span><b>' + t[0] + '</b><small>' + t[1] + '</small></span>'); b.type = 'button'; b.dataset.y = t[2]; b.dataset.p = t[3]; b.addEventListener('click', function () { look(t, i); }); tl.appendChild(b); });
        markMode(); chips(); paint.reset(paintable(k)); pick = null;
        if (paintable(k)) { var wi = new Image(); wi.onload = function () { if (cur !== k) return; var c = document.createElement('canvas'); c.width = 768; c.height = 384; var x = c.getContext('2d'); x.drawImage(wi, 0, 0, 768, 384); pick = x; }; wi.src = P + 'w-' + k + '.webp' + V; }
        if (ROOMS[k].m.indexOf('f') >= 0) SFX.loop('fire', true);
        if (modal.hidden) { modal.hidden = false; document.documentElement.classList.add('vx-lock'); void modal.offsetWidth; modal.classList.add('on'); alive = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); $('.vx-x', modal).focus({ preventScroll: true }); }
        load(k);
    }
    var rg = $('.vx-rgrip', modal); rg.addEventListener('pointerdown', function (e) { e.preventDefault(); rT = null; rg.setPointerCapture(e.pointerId); rg.classList.add('on'); auto = false; });
    rg.addEventListener('pointermove', function (e) { if (!rg.classList.contains('on')) return; var b = cv.getBoundingClientRect(); rcut = clamp(.03, .97, (e.clientX - b.left) / b.width); showCut(); if (mode !== 'comparar') { mode = 'comparar'; markMode(); chips(); } });
    ['pointerup', 'pointercancel'].forEach(function (n) { rg.addEventListener(n, function () { rg.classList.remove('on'); }); });
    function close() { if (modal.hidden || !modal.classList.contains('on')) return; paint.close(); modal.classList.remove('on'); SFX.stop(); advert(false); if (mvS) mvS.stop(); document.documentElement.classList.remove('vx-lock'); setTimeout(function () { modal.hidden = true; if (lastF && lastF.isConnected) lastF.focus({ preventScroll: true }); if (touch && document.activeElement) document.activeElement.blur(); }, calm ? 0 : 420); }
    cv.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, t: e.timeStamp }; down = drag; moved = 0; auto = false; turn = null; vy = vp = 0; try { cv.setPointerCapture(e.pointerId); } catch (_) { } modal.classList.add('grab'); });
    cv.addEventListener('pointermove', function (e) { if (!drag) return; var s = (cv.clientWidth / cv.clientHeight < 1 ? 56 : fov) * Math.PI / 180 / cv.clientWidth, dx = (e.clientX - drag.x) * s, dy = (e.clientY - drag.y) * s, dt = Math.max(8, e.timeStamp - drag.t); moved += Math.abs(dx) + Math.abs(dy); yaw -= dx; pit += dy; vy = vy * .5 - dx / dt * .5; vp = vp * .5 + dy / dt * .5; drag = { x: e.clientX, y: e.clientY, t: e.timeStamp }; });
    cv.addEventListener('pointerup', tap);
    ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { drag = null; modal.classList.remove('grab'); }); });
    /* toque numa parede: pinta-a com a cor escolhida */
    function tap(e) {
        if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) return;
        var flipClean = function () { modal.classList.toggle('is-clean'); };
        if (!paint.armed() || !pick || modal.classList.contains('is-clean')) return flipClean(); var b = cv.getBoundingClientRect(), nx = (e.clientX - b.left) / b.width * 2 - 1, ny = 1 - (e.clientY - b.top) / b.height * 2;
        if (nx * .5 + .5 < rcut) return flipClean();
        var hf = Math.tan((b.width / b.height < 1 ? 56 : fov) * Math.PI / 360), vf = hf * b.height / b.width, x = nx * hf, y = ny * vf, C = Math.cos(pit), S = Math.sin(pit), Y = y * C + S, Z = C - y * S, len = Math.hypot(x, Y, Z), lo = Math.atan2(x, Z) + yaw, la = Math.asin(Y / len);
        var u = ((lo / (2 * Math.PI) + .5) % 1 + 1) % 1, v = .5 - la / 1.88495559; if (v < 0 || v > 1) return;
        var px = pick.getImageData(Math.min(767, u * 768 | 0), Math.min(383, v * 384 | 0), 1, 1).data, r = px[0] > 128, g = px[1] > 128, bl = px[2] > 128;
        if (r && g && bl) paint.ceil(); else if (r && g) paint.wall(3); else if (r) paint.wall(0); else if (g) paint.wall(1); else if (bl) paint.wall(2); else flipClean();
    }
    paint = window.EAJ_PAINT.mount($('.vx-view', modal), { host: modal, before: $('footer', modal), room: function () { return cur; }, apply: function (c) { PT = c; }, has: function (t) { return !!(t === 'ceil' ? DATA.cl : DATA.wl) && !!(t === 'ceil' ? DATA.cl : DATA.wl)[cur]; } });
    $('.vx-view', modal).insertBefore(el('div', 'vx-charge', '<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><b></b>'), $('.vx-works', modal)).hidden = true;
    var mute = el('button', 'vx-mute'); mute.type = 'button'; function muteUi() { var m = SFX.mute(); mute.textContent = m ? 'Som desligado' : 'Som ligado'; mute.setAttribute('aria-pressed', m ? 'false' : 'true'); }
    /* um toque na imagem esconde todos os botões; outro toque mostra-os */
    var tp = null, cleanY = 0;
    function clean(on) { root.classList.toggle('is-clean', on); document.documentElement.classList.toggle('vx-clean', on); if (on) { cleanY = window.scrollY; if (facPaint) facPaint.close(); }
        if (state !== 'villas' && !spinK && !busy) { cancelAnimationFrame(cutR); setCut(on ? 0 : edge(MODES[mode])); } }
    root.addEventListener('pointerdown', function (e) { tp = e.button > 0 || busy || root.classList.contains('is-menu') || e.target.closest('button,a,input,label,.vx-grip,.vx-paint,.vx-sw,.vx-mode,.vx-light,.vx-tabs,.vx-menu,.vx-cards') ? null : { x: e.clientX, y: e.clientY, t: e.timeStamp }; });
    root.addEventListener('pointerup', function (e) { if (tp && Math.hypot(e.clientX - tp.x, e.clientY - tp.y) < 10 && e.timeStamp - tp.t < 500) clean(!root.classList.contains('is-clean')); tp = null; });
    window.addEventListener('scroll', function () { if (root.classList.contains('is-clean') && Math.abs(window.scrollY - cleanY) > 30) clean(false); }, { passive: true });
    mute.addEventListener('click', function () { SFX.mute(!SFX.mute()); muteUi(); SFX.play('click'); if (SFX.mute()) advert(false); else if (ON.tv) { adT = performance.now(); advert(true); } }); muteUi(); $('.vx-view', modal).appendChild(mute);
    modal.addEventListener('click', function (e) { if (e.target === modal) close(); }); $('.vx-x', modal).addEventListener('click', close); $('a', modal).addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
        if (!modal.hidden) {
            if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft') { auto = false; vy = -.0011; } else if (e.key === 'ArrowRight') { auto = false; vy = .0011; }
            else if (e.key === 'Tab') { var f = $$('button, a', modal).filter(function (x) { return x.offsetParent && getComputedStyle(x).visibility !== 'hidden'; }), i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
        } else if (e.key === 'Escape') { if (mn.classList.contains('open')) menu(false); }
    });

    /* ── ligações e arranque ── */
    [root, modal].forEach(function (r) { r.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && !b.closest('.vx-bar .vx-m, .vx-paint, .vx-paintbtn, .vx-mute, .vx-sw, .vx-temp, .vx-go')) SFX.play('click'); }); });
    $$('.vx-sw button').forEach(function (b) { b.addEventListener('click', function () { SFX.play(b.dataset.k === 'b' ? 'shutter' : 'on', { d: 1.2, down: b.getAttribute('aria-pressed') === 'true' }); }); });
    $$('[data-go]').forEach(function (b) { b.addEventListener('click', function () { go(b.dataset.go); }); });
    $('.vx-light input').addEventListener('input', function () { light(+this.value); }); $('.vx-sun').addEventListener('click', function () { lightTo(0, 1400); }); $('.vx-moon').addEventListener('click', function () { lightTo(100, 1400); });
    if (!touch && !calm) { var inn = $('.vx-in'), mx = 0, my = 0, ax = 0, ay = 0, on = false; root.addEventListener('pointermove', function (e) { mx = e.clientX / root.clientWidth - .5; my = e.clientY / root.clientHeight - .5; if (!on) { on = true; requestAnimationFrame(par); } }); var par = function () { ax += (mx - ax) * .06; ay += (my - ay) * .06; var q = state === 'chegada' && !busy ? 1 : 0; inn.style.transform = q ? 'translate3d(' + (-ax * 14).toFixed(2) + 'px,' + (-ay * 8).toFixed(2) + 'px,0) scale(1.014)' : ''; if (Math.abs(mx - ax) + Math.abs(my - ay) > .002) requestAnimationFrame(par); else on = false; }; }
    function top() { document.documentElement.classList.toggle('vx-top', window.scrollY < root.offsetHeight - 160); }
    window.addEventListener('scroll', top, { passive: true }); top();
    var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (!busy) { layout(state, 0); mark(state); if (state !== 'villas') setCut(edge(MODES[mode])); } }, 80); });
    /* abre com a luz da hora de quem visita: dia das 7h às 17h, pôr do sol, depois noite */
    var hr = new Date().getHours(); light(hr >= 7 && hr < 17 ? 8 : hr >= 17 && hr < 20 ? 55 : 100); state = 'villas'; layout(state, 0); still(state); mark(state); setCut(0); markMode(); root.classList.add('is-ready'); [root, modal].forEach(function (r) { $$('.vx-mode button', r).forEach(function (b) { b.addEventListener('click', function () { setMode(b.dataset.m); }); }); });
    hots(state); preload();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!busy) mark(state); });
    window.__eajVilla = { go: go, open: open, close: close, light: light, get state() { return state; }, get busy() { return busy; } };
})();
