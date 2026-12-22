/* EAJ Remodelações — Hero «Casa Modelo»
   Imagens e voos pré-renderizados + visor 360° leve. Sem motor 3D.
   Estados: villas → chegada → piso 0 → piso 1, ligados por vídeos curtos nos dois sentidos. */
(function () {
    'use strict';
    var root = document.querySelector('[data-vx]'); if (!root) return;
    var P = 'assets/img/villa/', V = '?v=5';
    var $ = function (s, r) { return (r || root).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || root).querySelectorAll(s)); };
    var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var touch = window.matchMedia('(hover: none)').matches;
    var DATA = window.EAJ_VILLA, ROOMS = DATA.rooms, HOT = DATA.hot;
    var ORDER = ['villas', 'chegada', '0', '1'], CLIP = ['intro', 'lift', 'first'];
    var NAMES = { villas: 'Condomínio', chegada: 'Chegada', 0: 'Piso 0', 1: 'Piso 1' };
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
    }
    function lightTo(v, ms) {
        return new Promise(function (ok) {
            var a = time, t0 = 0; if (Math.abs(a - v) < 1 || calm) { light(v); return ok(); }
            (function f(t) { t0 = t0 || t; var k = clamp(0, 1, (t - t0) / ms); light(a + (v - a) * k * (2 - k)); if (k < 1) requestAnimationFrame(f); else ok(); })(performance.now());
        });
    }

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
        root.dataset.state = s; var c = document.querySelector('[data-vx-crumb]'); if (c) c.textContent = 'Casa Modelo · ' + NAMES[s];
        $$('[data-go]', $('.vx-tabs')).forEach(function (b) { var on = b.dataset.go === s; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'true' : 'false'); });
        var a = $('.vx-tabs .on'), i = $('.vx-tabs em'); if (a) { i.style.width = a.offsetWidth + 'px'; i.style.transform = 'translateX(' + a.offsetLeft + 'px)'; }
    }
    function go(s) {
        if (busy || s === state) return Promise.resolve();
        var a = ORDER.indexOf(state), b = ORDER.indexOf(s), steps = [], i; busy = true; menu(false); band(null);
        for (i = a; i < b; i++) steps.push([CLIP[i], ORDER[i + 1]]); for (i = a; i > b; i--) steps.push([CLIP[i - 1] + '-r', ORDER[i - 1]]);
        root.classList.add('is-moving'); mark(s); steps.forEach(function (x) { vid(x[0]); });
        var rate = steps.length > 1 ? 1.35 : 1, chain = lightTo(100, 450);
        steps.forEach(function (x) { chain = chain.then(function () { layout(x[1], calm ? 0 : 1700 / rate); still(x[1]); return play(x[0], rate); }); });
        return chain.then(function () {
            state = s; root.classList.remove('is-film'); layout(s, 0); hots(s); floorSel(s);
            setTimeout(function () { $$('.vx-vid').forEach(function (v) { v.classList.remove('on'); }); root.classList.remove('is-moving'); busy = false; preload(); }, calm ? 0 : 260);
        });
    }
    function preload() { var i = ORDER.indexOf(state); if (navigator.connection && navigator.connection.saveData) return; if (i < 3) vid(CLIP[i]); if (i > 0) setTimeout(function () { vid(CLIP[i - 1] + '-r'); }, 1200); }

    /* ── pontos numerados ── */
    function hots(s) {
        var box = $('.vx-hots'), key = s === 'chegada' ? 'fac' : s === '0' ? 'p0' : s === '1' ? 'p1' : null; box.innerHTML = ''; if (!key) return;
        var set = HOT[key], n = 0;
        Object.keys(ROOMS).forEach(function (k) {
            var p = set[k]; if (!p) return; var r = ROOMS[k], b = el('button', 'vx-hot'); b.type = 'button'; b.dataset.k = k; b.style.left = p[0] + '%'; b.style.top = p[1] + '%'; b.style.animationDelay = (n++ * 45) + 'ms'; b.setAttribute('aria-label', r.t + ' — abrir vista 360°');
            b.innerHTML = '<b>' + pad(r.n) + '</b>';
            if (key !== 'fac') { var c = el('span', 'vx-tip' + (p[0] > 62 ? ' l' : '') + (p[1] > 60 ? ' u' : p[1] < 25 ? ' d' : ''), '<img src="' + P + 't-' + k + '.webp' + V + '" alt="" width="640" height="360"><strong><i>' + pad(r.n) + '</i>' + r.t + '</strong><small>' + r.s + '</small><em>360° &nbsp;·&nbsp; Arraste para explorar</em>'); b.appendChild(c); }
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

    /* ── visor 360° (WebGL mínimo: um retângulo e um shader) ── */
    var cv = $('canvas', modal), gl = null, U = {}, texs = {}, cur = null, yaw = 0, pit = 0, vy = 0, vp = 0, auto = true, raf = 0, drag = null, lastF = null, alive = 0, fov = 80;
    function glInit() {
        if (gl !== null) return; gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }) || false; if (!gl) return;
        function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }
        var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 q;void main(){q=a;gl_Position=vec4(a,0.,1.);}'));
        gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision highp float;varying vec2 q;uniform vec2 f;uniform float y,p;uniform sampler2D t;void main(){vec3 d=normalize(vec3(q.x*f.x,q.y*f.y,1.));float c=cos(p),s=sin(p);d=vec3(d.x,d.y*c+d.z*s,d.z*c-d.y*s);float lo=atan(d.x,d.z)+y,la=asin(clamp(d.y,-1.,1.));gl_FragColor=texture2D(t,vec2(fract(lo/6.2831853+.5),.5-la/1.88495559));}'));
        gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
        ['f', 'y', 'p'].forEach(function (n) { U[n] = gl.getUniformLocation(p, n); });
        cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); gl = null; texs = {}; });
    }
    function draw() {
        var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, window.devicePixelRatio || 1); if (!w) return; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
        var hf = Math.tan((w / h < 1 ? 52 : fov) * Math.PI / 360), vf = hf * h / w, lim = .92 - Math.atan(vf); pit = clamp(-Math.max(0, lim), Math.max(0, lim), pit);
        if (gl && texs[cur]) { gl.viewport(0, 0, cv.width, cv.height); gl.bindTexture(gl.TEXTURE_2D, texs[cur]); gl.uniform2f(U.f, hf, vf); gl.uniform1f(U.y, yaw); gl.uniform1f(U.p, pit); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
        var g = ((yaw * 180 / Math.PI) % 360 + 360) % 360; $('.vx-deg', modal).textContent = (Math.round(g) % 360) + '°'; $('.vx-cone', modal).style.transform = 'rotate(' + g + 'deg)';
    }
    function loop(t) {
        if (modal.hidden) return; var dt = Math.min(50, t - (alive || t)); alive = t;
        if (!drag) { if (auto && !calm) yaw += dt * .000055; yaw += vy * dt; pit += vp * dt; vy *= Math.pow(.994, dt); vp *= Math.pow(.992, dt); }
        draw(); raf = requestAnimationFrame(loop);
    }
    function load(k) {
        glInit(); if (!gl) { cv.style.background = 'url(' + P + 't-' + k + '.webp' + V + ') center/cover'; return modal.classList.add('ready'); }
        if (texs[k]) return modal.classList.add('ready');
        var im = new Image(); im.decoding = 'async'; im.onload = function () {
            if (!gl) return; var t = gl.createTexture(), src = im, mx = gl.getParameter(gl.MAX_TEXTURE_SIZE); if (im.width > mx) { src = document.createElement('canvas'); src.width = mx; src.height = Math.round(im.height * mx / im.width); src.getContext('2d').drawImage(im, 0, 0, src.width, src.height); }
            gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
            [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); });
            Object.keys(texs).slice(0, -2).forEach(function (o) { gl.deleteTexture(texs[o]); delete texs[o]; }); texs[k] = t; if (cur === k) { draw(); modal.classList.add('ready'); }
        }; im.src = P + 'pano-' + k + (window.innerWidth < 820 ? '-m' : '') + '.webp' + V;
    }
    function open(k, from) {
        var r = ROOMS[k]; cur = k; lastF = from || lastF; yaw = r.h * Math.PI / 180; pit = 0; vy = vp = 0; auto = true; modal.classList.remove('ready');
        $('.vx-ph', modal).src = P + 't-' + k + '.webp' + V; $('h2', modal).textContent = r.t; $('footer p', modal).textContent = r.s; $('.vx-bc', modal).textContent = 'Casa Modelo  ·  ' + (r.f === '0' ? 'Piso 0' : 'Piso 1') + '  ·  Divisão ' + pad(r.n);
        if (modal.hidden) { modal.hidden = false; document.documentElement.classList.add('vx-lock'); void modal.offsetWidth; modal.classList.add('on'); alive = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); $('.vx-x', modal).focus({ preventScroll: true }); }
        load(k);
    }
    function close() { if (modal.hidden || !modal.classList.contains('on')) return; modal.classList.remove('on'); document.documentElement.classList.remove('vx-lock'); setTimeout(function () { modal.hidden = true; if (lastF && lastF.isConnected) lastF.focus({ preventScroll: true }); if (touch && document.activeElement) document.activeElement.blur(); }, calm ? 0 : 420); }
    cv.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, t: e.timeStamp }; auto = false; vy = vp = 0; try { cv.setPointerCapture(e.pointerId); } catch (_) { } modal.classList.add('grab'); });
    cv.addEventListener('pointermove', function (e) { if (!drag) return; var s = (cv.clientWidth / cv.clientHeight < 1 ? 52 : fov) * Math.PI / 180 / cv.clientWidth, dx = (e.clientX - drag.x) * s, dy = (e.clientY - drag.y) * s, dt = Math.max(8, e.timeStamp - drag.t); yaw -= dx; pit += dy; vy = vy * .5 - dx / dt * .5; vp = vp * .5 + dy / dt * .5; drag = { x: e.clientX, y: e.clientY, t: e.timeStamp }; });
    ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { drag = null; modal.classList.remove('grab'); }); });
    modal.addEventListener('click', function (e) { if (e.target === modal) close(); }); $('.vx-x', modal).addEventListener('click', close); $('a', modal).addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
        if (!modal.hidden) {
            if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft') { auto = false; vy = -.0011; } else if (e.key === 'ArrowRight') { auto = false; vy = .0011; }
            else if (e.key === 'Tab') { var f = [$('.vx-x', modal), $('a', modal)], i = f.indexOf(document.activeElement); e.preventDefault(); f[i === 0 ? 1 : 0].focus(); }
        } else if (e.key === 'Escape') { if (mn.classList.contains('open')) menu(false); }
    });

    /* ── ligações e arranque ── */
    $$('[data-go]').forEach(function (b) { b.addEventListener('click', function () { go(b.dataset.go); }); });
    $('.vx-light input').addEventListener('input', function () { light(+this.value); }); $('.vx-sun').addEventListener('click', function () { lightTo(0, 1400); }); $('.vx-moon').addEventListener('click', function () { lightTo(100, 1400); });
    if (!touch && !calm) { var inn = $('.vx-in'), mx = 0, my = 0, ax = 0, ay = 0, on = false; root.addEventListener('pointermove', function (e) { mx = e.clientX / root.clientWidth - .5; my = e.clientY / root.clientHeight - .5; if (!on) { on = true; requestAnimationFrame(par); } }); var par = function () { ax += (mx - ax) * .06; ay += (my - ay) * .06; var q = state === 'chegada' && !busy ? 1 : 0; inn.style.transform = q ? 'translate3d(' + (-ax * 14).toFixed(2) + 'px,' + (-ay * 8).toFixed(2) + 'px,0) scale(1.014)' : ''; if (Math.abs(mx - ax) + Math.abs(my - ay) > .002) requestAnimationFrame(par); else on = false; }; }
    function top() { document.documentElement.classList.toggle('vx-top', window.scrollY < root.offsetHeight - 160); }
    window.addEventListener('scroll', top, { passive: true }); top();
    var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (!busy) { layout(state, 0); mark(state); } }, 80); });
    light(100); state = calm ? 'chegada' : 'villas'; layout(state, 0); still(state); mark('chegada'); root.classList.add('is-ready');
    if (calm) { hots(state); preload(); } else { state = 'villas'; go('chegada'); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!busy) mark(state); });
    window.__eajVilla = { go: go, open: open, close: close, light: light, get state() { return state; }, get busy() { return busy; } };
})();
