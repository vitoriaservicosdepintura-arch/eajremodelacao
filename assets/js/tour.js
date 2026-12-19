/* EAJ Remodelações — visita virtual fotográfica.
   Cada divisão é uma fotografia: panorâmica 360° (equiretangular 2:1) ou fotografia plana com movimento suave.
   Pontos de passagem entre divisões, transições em zoom e fusão, teclado (W A S D, + -, Esc), rato e toque.
   Garagem com portão automático (animação e som), Tesla que destranca e carregador com carga.
   As imagens de cada divisão carregam-se no painel: Visita 360. */
(function () {
    'use strict';
    var root = document.querySelector('[data-tour]');
    if (!root) return;
    var THREE = window.THREE;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ── cenas e ligações (yaw em graus: 0 = em frente na fotografia, positivo para a direita) ── */
    var SCENES = {
        exterior:   { t: 'Exterior', floor: 0, map: [50, 92], links: [['entrada', 0, 'Entrada'], ['garagem', 55, 'Garagem'], ['jardim', -60, 'Jardim e piscina']] },
        entrada:    { t: 'Hall de entrada', floor: 0, map: [62, 70], links: [['sala', -70, 'Sala'], ['cozinha', 40, 'Cozinha'], ['banho', 110, 'Casa de banho'], ['exterior', 180, 'Sair']] },
        sala:       { t: 'Sala principal', floor: 0, map: [28, 55], links: [['cozinha', 70, 'Cozinha'], ['escada', 140, 'Escadaria'], ['jardim', -40, 'Jardim'], ['entrada', 180, 'Hall']] },
        cozinha:    { t: 'Cozinha gourmet', floor: 0, map: [55, 40], links: [['sala', -90, 'Sala'], ['entrada', 150, 'Hall']] },
        banho:      { t: 'Casa de banho social', floor: 0, map: [80, 38], links: [['entrada', 180, 'Hall']] },
        escada:     { t: 'Escadaria', floor: 0, map: [42, 48], links: [['suite', 20, 'Suíte (piso 1)'], ['quarto2', 70, 'Segundo quarto'], ['quarto3', 110, 'Terceiro quarto'], ['sala', 180, 'Sala']] },
        suite:      { t: 'Suíte principal', floor: 1, map: [35, 55], links: [['banhosuite', 80, 'Casa de banho da suíte'], ['escada', 180, 'Escadaria']] },
        banhosuite: { t: 'Casa de banho da suíte', floor: 1, map: [40, 30], links: [['suite', 180, 'Suíte']] },
        quarto2:    { t: 'Segundo quarto', floor: 1, map: [70, 60], links: [['escada', 180, 'Escadaria']] },
        quarto3:    { t: 'Terceiro quarto', floor: 1, map: [70, 30], links: [['escada', 180, 'Escadaria']] },
        jardim:     { t: 'Jardim e piscina', floor: 0, map: [22, 85], links: [['sala', 20, 'Sala'], ['exterior', 120, 'Frente da casa']] },
        garagem:    { t: 'Garagem', floor: 0, map: [86, 62], type: 'flat', src: 'assets/img/tour/garagem.jpg', size: [1216, 832], links: [['exterior', 180, 'Sair para a rua'], ['entrada', -150, 'Entrar em casa']] }
    };
    var ORDER = ['exterior', 'entrada', 'sala', 'cozinha', 'escada', 'banho', 'suite', 'banhosuite', 'quarto2', 'quarto3', 'jardim', 'garagem'];
    /* dados do painel (imagens carregadas, títulos e posições dos pontos) */
    function cfg() { return (window.__eajCMS && window.__eajCMS.tour) || {}; }
    function scene(id) {
        var s = SCENES[id], o = (cfg().scenes || {})[id] || {};
        return { id: id, t: o.t || s.t, floor: s.floor, map: s.map, type: o.type || s.type || '360', src: o.src || s.src || '', size: s.size,
            links: s.links.map(function (l, i) { var y = o.yaw && o.yaw[i] != null ? Number(o.yaw[i]) : l[1]; return [l[0], y, l[2]]; }) };
    }
    function ready(id) { return !!scene(id).src; }
    function available() { return ORDER.filter(ready); }
    window.EAJTour = { ready: function () { return available().length; }, open: open };

    /* ── estrutura ── */
    var stage = root.querySelector('.t-stage'), canvas = root.querySelector('canvas'), flat = root.querySelector('.t-flat'),
        flatImg = flat.querySelector('img'), fx = flat.querySelector('.t-fx'), hotBox = root.querySelector('.t-hots'),
        title = root.querySelector('[data-t-title]'), mapEl = root.querySelector('.t-map-plan'), tech = root.querySelector('.t-tech'),
        garageUi = root.querySelector('.t-garage');
    var renderer = null, scene3 = null, camera = null, spheres = [];
    function initGL() {
        if (renderer || !THREE) return !!renderer;
        try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true }); } catch (e) { return false; }
        if (THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;
        renderer.outputEncoding = THREE.sRGBEncoding;
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        scene3 = new THREE.Scene(); camera = new THREE.PerspectiveCamera(75, 1, 0.1, 100);
        var geo = new THREE.SphereGeometry(10, 64, 40); geo.scale(-1, 1, 1);
        for (var i = 0; i < 2; i++) { var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); m.renderOrder = i; scene3.add(m); spheres.push(m); }
        return true;
    }
    var S = { open: false, id: null, yaw: 0, pitch: 0, fov: 75, history: [], busy: false, front: 0, keys: {}, flatPan: [0, 0], flatZoom: 1 };
    var loader = THREE ? new THREE.TextureLoader() : null, texCache = {};
    function loadTex(src) {
        if (texCache[src]) return Promise.resolve(texCache[src]);
        return new Promise(function (res, rej) { loader.load(src, function (t) { t.encoding = THREE.sRGBEncoding; t.minFilter = THREE.LinearFilter; texCache[src] = t; res(t); }, undefined, rej); });
    }
    function loadImg(src) { return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = src; }); }

    function resize() {
        var r = stage.getBoundingClientRect();
        if (renderer) { renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); }
        layoutFlat(); request();
    }

    /* ── abrir, fechar e mudar de divisão ── */
    var lastFocus;
    function open(id) {
        var list = available(); if (!list.length) return;
        id = id && ready(id) ? id : (ready('exterior') ? 'exterior' : list[0]);
        S.open = true; lastFocus = document.activeElement;
        root.hidden = false; document.documentElement.classList.add('tour-open');
        initGL(); resize(); buildMap();
        S.history = [];
        go(id, null, true);
        setTimeout(function () { var c = root.querySelector('[data-t-close]'); c && c.focus({ preventScroll: true }); }, 50);
    }
    function close() {
        S.open = false; root.hidden = true; document.documentElement.classList.remove('tour-open');
        gate.sound(false); charge.set(false);
        if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }
    function go(id, viaYaw, instant) {
        if (S.busy || !ready(id)) return;
        var sc = scene(id), prev = S.id;
        if (prev && !instant) S.history.push(prev);
        S.busy = true;
        var p = sc.type === 'flat' ? loadImg(sc.src) : loadTex(sc.src);
        var outro = prev && !instant && viaYaw != null ? turnTo(viaYaw, 520) : Promise.resolve();
        Promise.all([p, outro]).then(function (res) {
            var asset = res[0];
            /* chegar a olhar na mesma direção em que se entrou; ao recuar, virar para trás */
            var back = prev ? sc.links.filter(function (l) { return l[0] === prev; })[0] : null;
            var newYaw = back ? back[1] + 180 : 0;
            S.id = id; title.textContent = sc.t;
            if (sc.type === 'flat') showFlat(sc, asset, instant); else show360(asset, newYaw, instant);
            hots(sc); mapActive(); garageUi.hidden = id !== 'garagem';
            if (id === 'garagem') { gate.set(prev === 'exterior' || !prev ? 0 : 1, true); if (prev === 'exterior' || !prev) setTimeout(function () { gate.open(true); }, instant ? 400 : 900); }
        }).catch(function () { S.busy = false; }).then(function () { setTimeout(function () { S.busy = false; }, instant ? 0 : 750); });
    }
    function show360(tex, yaw, instant) {
        flat.classList.remove('is-on'); canvas.classList.add('is-on');
        var next = spheres[1 - S.front], cur = spheres[S.front];
        next.material.map = tex; next.material.needsUpdate = true; next.material.opacity = 0;
        S.yaw = yaw; S.pitch = 0;
        var f0 = instant ? 75 : 52;
        animate(instant ? 1 : 750, function (k) { next.material.opacity = k; cur.material.opacity = 1 - k; S.fov = lerp(f0, 75, k); });
        S.front = 1 - S.front;
    }
    function turnTo(yawDeg, ms) {
        var y0 = S.yaw, d = ((yawDeg - y0 + 540) % 360) - 180, f0 = S.fov;
        return new Promise(function (res) { animate(ms, function (k) { S.yaw = y0 + d * k; S.pitch = lerp(S.pitch, 0, k); S.fov = lerp(f0, 48, k); if (flat.classList.contains('is-on')) { S.flatZoom = lerp(1, 1.25, k); layoutFlat(); } }, res); });
    }

    /* ── fotografia plana (ex.: garagem) com movimento suave ── */
    function showFlat(sc, img, instant) {
        flatImg.src = img.src; flat._size = sc.size || [img.naturalWidth, img.naturalHeight];
        canvas.classList.remove('is-on'); spheres.forEach(function (s) { s.material.opacity = 0; });
        S.flatPan = [0, 0]; S.flatZoom = instant ? 1 : 1.12; layoutFlat();
        flat.classList.remove('is-on'); void flat.offsetWidth; flat.classList.add('is-on');
        animate(instant ? 1 : 900, function (k) { S.flatZoom = lerp(1.12, 1, k); layoutFlat(); });
    }
    function layoutFlat() {
        if (!flat._size) return;
        var r = stage.getBoundingClientRect(), iw = flat._size[0], ih = flat._size[1];
        var sc = Math.max(r.width / iw, r.height / ih) * 1.06 * S.flatZoom, w = iw * sc, h = ih * sc;
        var mx = (w - r.width) / 2, my = (h - r.height) / 2;
        var x = (r.width - w) / 2 + clamp(S.flatPan[0], -1, 1) * mx, y = (r.height - h) / 2 + clamp(S.flatPan[1], -1, 1) * my;
        flat.style.setProperty('--fw', w + 'px'); flat.style.setProperty('--fh', h + 'px');
        flat.querySelector('.t-flat-in').style.transform = 'translate(' + x + 'px,' + y + 'px)';
        flat._k = sc; flat._xy = [x, y];
        positionHots();
    }

    /* ── pontos de passagem ── */
    function hots(sc) {
        hotBox.innerHTML = '';
        sc.links.forEach(function (l) {
            if (!ready(l[0])) return;
            var b = document.createElement('button'); b.type = 'button'; b.className = 't-hot'; b.setAttribute('data-to', l[0]); b._yaw = l[1];
            b.innerHTML = '<i aria-hidden="true"><svg class="ico"><use href="#i-arrow-up" /></svg></i><span>' + esc(l[2]) + '</span>';
            b.addEventListener('click', function () { go(l[0], l[1]); });
            hotBox.appendChild(b);
        });
        positionHots();
    }
    var tmpV = THREE ? new THREE.Vector3() : null;
    function dirOf(yawDeg, pitchDeg) { var y = yawDeg * Math.PI / 180, p = pitchDeg * Math.PI / 180; return [Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)]; }
    function positionHots() {
        var r = stage.getBoundingClientRect(), sc = S.id && scene(S.id);
        Array.prototype.forEach.call(hotBox.children, function (b) {
            if (sc && sc.type === 'flat') {
                /* fotografia plana: pontos ao longo do fundo, distribuídos pelo ângulo */
                var px = 0.5 + clamp(((b._yaw + 540) % 360 - 180) / 220, -0.45, 0.45);
                b.style.transform = 'translate(' + (px * r.width) + 'px,' + (r.height - 120) + 'px)'; b.style.opacity = 1; return;
            }
            if (!camera) return;
            var d = dirOf(b._yaw, -12); tmpV.set(d[0], d[1], d[2]).project(camera);
            var vis = tmpV.z < 1 && Math.abs(tmpV.x) < 1.2;
            b.style.opacity = vis ? 1 : 0; b.style.pointerEvents = vis ? 'auto' : 'none';
            b.style.transform = 'translate(' + ((tmpV.x * 0.5 + 0.5) * r.width) + 'px,' + ((-tmpV.y * 0.5 + 0.5) * r.height) + 'px)';
        });
    }

    /* ── mini-planta (vista superior) ── */
    var mapFloor = 0;
    function buildMap() {
        if (!mapEl) return;
        mapEl.innerHTML = ORDER.filter(ready).map(function (id) { var s = scene(id); return '<button type="button" class="t-dot" data-go="' + id + '" data-floor="' + s.floor + '" style="left:' + s.map[0] + '%;top:' + s.map[1] + '%" title="' + esc(s.t) + '"><i></i><span>' + esc(s.t) + '</span></button>'; }).join('');
        mapActive();
    }
    function mapActive() {
        if (!mapEl || !S.id) return;
        var sc = scene(S.id); mapFloor = sc.floor;
        root.querySelectorAll('[data-t-floor]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-t-floor') === mapFloor)); });
        mapEl.querySelectorAll('.t-dot').forEach(function (d) { var id = d.getAttribute('data-go'); d.classList.toggle('is-on', id === S.id); d.hidden = +d.getAttribute('data-floor') !== mapFloor && id !== 'exterior' && id !== 'jardim' && id !== 'garagem' ? true : (+d.getAttribute('data-floor') !== mapFloor); });
    }

    /* ── garagem: portão automático com som ── */
    var GATE = { x0: 98, x1: 1117, y0: 206, y1: 668 };
    var gate = (function () {
        var c = fx, g = c.getContext('2d'), p = 1, target = 1, ctx = null, motor = null;
        function draw() {
            var W = c.width = 1216, H = c.height = 832; g.clearRect(0, 0, W, H);
            /* luzes vivas: farolins e carregador */
            if (charge.on) { var t = performance.now() / 1000, a = 0.35 + 0.35 * Math.sin(t * 3); var gr = g.createRadialGradient(400, 468, 2, 400, 468, 60); gr.addColorStop(0, 'rgba(90,220,140,' + (0.7 * a + 0.2) + ')'); gr.addColorStop(1, 'rgba(90,220,140,0)'); g.fillStyle = gr; g.fillRect(320, 390, 160, 160); }
            if (lights.k > 0) { g.fillStyle = 'rgba(255,40,40,' + (0.55 * lights.k) + ')'; g.shadowColor = 'rgba(255,30,30,.9)'; g.shadowBlur = 24 * lights.k; g.fillRect(485, 487, 286, 10); g.fillRect(492, 566, 70, 6); g.fillRect(694, 566, 70, 6); g.shadowBlur = 0; }
            /* portão seccionado: painéis com frisos, a subir para o teto */
            var h = (GATE.y1 - GATE.y0) * (1 - p); if (h < 1) return;
            var y = GATE.y0, n = Math.ceil(h / 58);
            g.save(); g.beginPath(); g.rect(GATE.x0, GATE.y0, GATE.x1 - GATE.x0, h); g.clip();
            for (var i = 0; i < n + 1; i++) {
                var py = GATE.y0 + h - (i + 1) * 58;
                var gr2 = g.createLinearGradient(0, py, 0, py + 58); gr2.addColorStop(0, '#9ca3a8'); gr2.addColorStop(0.5, '#b7bdc1'); gr2.addColorStop(1, '#8f969b');
                g.fillStyle = gr2; g.fillRect(GATE.x0, py, GATE.x1 - GATE.x0, 58);
                g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(GATE.x0, py + 56, GATE.x1 - GATE.x0, 2);
                g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(GATE.x0, py + 1, GATE.x1 - GATE.x0, 1);
                for (var k = 0; k < 3; k++) { g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(GATE.x0, py + 14 + k * 14, GATE.x1 - GATE.x0, 1); }
            }
            g.fillStyle = '#2b2f33'; g.fillRect(GATE.x0, GATE.y0 + h - 6, GATE.x1 - GATE.x0, 6);
            var sh = g.createLinearGradient(0, GATE.y0, 0, GATE.y0 + 40); sh.addColorStop(0, 'rgba(0,0,0,.35)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.fillRect(GATE.x0, GATE.y0, GATE.x1 - GATE.x0, 40);
            g.restore();
        }
        function ac() { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; if (!ctx) ctx = new C(); if (ctx.state === 'suspended') ctx.resume(); return ctx; }
        function clunk(t, f) { var c2 = ac(); if (!c2) return; var len = c2.sampleRate * 0.25, b = c2.createBuffer(1, len, c2.sampleRate), d = b.getChannelData(0); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4); var s = c2.createBufferSource(); s.buffer = b; var lp = c2.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = f || 500; var gn = c2.createGain(); gn.gain.value = 0.5; s.connect(lp); lp.connect(gn); gn.connect(c2.destination); s.start(c2.currentTime + (t || 0)); }
        function sound(on) {
            var c2 = ac(); if (!c2) return;
            if (on && !motor) {
                clunk(0, 380);
                var o = c2.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 52;
                var o2 = c2.createOscillator(); o2.type = 'square'; o2.frequency.value = 104;
                var len = c2.sampleRate * 2, buf = c2.createBuffer(1, len, c2.sampleRate), dd = buf.getChannelData(0), last = 0;
                for (var i = 0; i < len; i++) { last = last * 0.96 + (Math.random() * 2 - 1) * 0.04; dd[i] = last * 4; }
                var ns = c2.createBufferSource(); ns.buffer = buf; ns.loop = true;
                var lp = c2.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
                var rattle = c2.createOscillator(); rattle.frequency.value = 9; var rg = c2.createGain(); rg.gain.value = 0.25;
                var gn = c2.createGain(); gn.gain.value = 0; var am = c2.createGain(); am.gain.value = 0.75;
                rattle.connect(rg); rg.connect(am.gain);
                o.connect(lp); o2.connect(lp); ns.connect(lp); lp.connect(am); am.connect(gn); gn.connect(c2.destination);
                [o, o2, ns, rattle].forEach(function (x) { x.start(); });
                gn.gain.linearRampToValueAtTime(0.22, c2.currentTime + 0.35);
                motor = { gn: gn, n: [o, o2, ns, rattle] };
            } else if (!on && motor) {
                var m = motor; motor = null; m.gn.gain.cancelScheduledValues(c2.currentTime); m.gn.gain.setValueAtTime(m.gn.gain.value, c2.currentTime); m.gn.gain.linearRampToValueAtTime(0, c2.currentTime + 0.25);
                clunk(0.1, 300); setTimeout(function () { m.n.forEach(function (x) { try { x.stop(); } catch (e) {} }); }, 400);
            }
        }
        var anim = null;
        function run(to, withSound) {
            target = to; if (anim) cancelAnimationFrame(anim);
            var p0 = p, dur = reduce ? 1 : 5200 * Math.abs(to - p0), t0 = performance.now();
            if (withSound !== false && dur > 1) sound(true);
            garageUi.querySelector('[data-g="gate"]').textContent = to ? 'A abrir…' : 'A fechar…';
            (function step(now) {
                var k = clamp((now - t0) / Math.max(1, dur), 0, 1), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
                p = lerp(p0, to, e); draw();
                if (k < 1) anim = requestAnimationFrame(step); else { anim = null; sound(false); garageUi.querySelector('[data-g="gate"]').textContent = to ? 'Fechar portão' : 'Abrir portão'; garageUi.querySelector('[data-g="gate"]').setAttribute('aria-pressed', String(!!to)); }
            })(t0);
        }
        return { draw: draw, sound: sound, set: function (v) { p = v; target = v; draw(); garageUi.querySelector('[data-g="gate"]').textContent = v ? 'Fechar portão' : 'Abrir portão'; }, open: function (s) { run(1, s); }, close: function (s) { run(0, s); }, toggle: function () { run(target ? 0 : 1); }, isOpen: function () { return target === 1; } };
    })();
    var lights = { k: 0, flash: function () { var t0 = performance.now(), self = this; beepCar(); (function st(now) { var t = (now - t0) / 1000; self.k = t < 1.6 ? (Math.sin(t * Math.PI * 2.5) > 0 ? 1 : 0.15) : 0; gate.draw(); if (t < 1.7) requestAnimationFrame(st); else { self.k = 0; gate.draw(); } })(t0); } };
    function beepCar() { try { var C = window.AudioContext || window.webkitAudioContext, c = new C(); [0, 0.18].forEach(function (d) { var o = c.createOscillator(), g = c.createGain(); o.frequency.value = 1350; g.gain.setValueAtTime(0.0001, c.currentTime + d); g.gain.exponentialRampToValueAtTime(0.12, c.currentTime + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + d + 0.12); o.connect(g); g.connect(c.destination); o.start(c.currentTime + d); o.stop(c.currentTime + d + 0.14); }); } catch (e) {} }
    var charge = { on: false, pct: 64, timer: 0, set: function (on) {
        this.on = on; var self = this, out = garageUi.querySelector('[data-g-charge]'), b = garageUi.querySelector('[data-g="charge"]');
        b.setAttribute('aria-pressed', String(on)); b.querySelector('span').textContent = on ? 'Parar carregamento' : 'Carregar o Tesla';
        clearInterval(this.timer);
        if (on) { this.timer = setInterval(function () { self.pct = Math.min(100, self.pct + 1); out.textContent = self.pct + '% · 11 kW · ' + Math.max(0, Math.round((100 - self.pct) * 4.2)) + ' min'; gate.draw(); if (self.pct >= 100) self.set(false); }, 900); out.textContent = self.pct + '% · 11 kW'; (function pulse() { if (!self.on) { gate.draw(); return; } gate.draw(); requestAnimationFrame(pulse); })(); }
        else { out.textContent = 'Bateria a ' + self.pct + '%'; gate.draw(); }
    } };
    garageUi.addEventListener('click', function (e) {
        var b = e.target.closest('[data-g]'); if (!b) return;
        var a = b.getAttribute('data-g');
        if (a === 'gate') gate.toggle(); else if (a === 'unlock') lights.flash(); else if (a === 'charge') charge.set(!charge.on);
    });

    /* ── controlo: rato, toque, teclado ── */
    var drag = null, pinch = null, pts = {};
    stage.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; pts[e.pointerId] = [e.clientX, e.clientY]; try { stage.setPointerCapture(e.pointerId); } catch (er) {} drag = [e.clientX, e.clientY]; var k = Object.keys(pts); if (k.length === 2) pinch = Math.hypot(pts[k[0]][0] - pts[k[1]][0], pts[k[0]][1] - pts[k[1]][1]); });
    stage.addEventListener('pointermove', function (e) {
        if (!pts[e.pointerId]) return; pts[e.pointerId] = [e.clientX, e.clientY];
        var k = Object.keys(pts);
        if (k.length === 2 && pinch) { var d = Math.hypot(pts[k[0]][0] - pts[k[1]][0], pts[k[0]][1] - pts[k[1]][1]); zoom(pinch / d); pinch = d; return; }
        if (!drag) return; var dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY];
        if (flat.classList.contains('is-on')) { var r = stage.getBoundingClientRect(); S.flatPan[0] = clamp(S.flatPan[0] - dx / r.width * 2.5, -1, 1); S.flatPan[1] = clamp(S.flatPan[1] - dy / r.height * 2.5, -1, 1); layoutFlat(); }
        else { var f = S.fov / 75; S.yaw -= dx * 0.16 * f; S.pitch = clamp(S.pitch + dy * 0.14 * f, -75, 75); request(); }
    });
    function up(e) { delete pts[e.pointerId]; if (Object.keys(pts).length < 2) pinch = null; if (!Object.keys(pts).length) drag = null; }
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', function (e) { e.preventDefault(); zoom(e.deltaY > 0 ? 1.08 : 0.93); }, { passive: false });
    function zoom(f) {
        if (flat.classList.contains('is-on')) { S.flatZoom = clamp(S.flatZoom / f, 1, 1.8); layoutFlat(); return; }
        S.fov = clamp(S.fov * f, 35, 95); request();
    }
    function forward() {
        var best = null, bd = 40;
        Array.prototype.forEach.call(hotBox.children, function (b) { var d = Math.abs(((b._yaw - S.yaw + 540) % 360) - 180); if (flat.classList.contains('is-on')) d = Math.abs(((b._yaw + 540) % 360) - 180) / 4; if (d < bd) { bd = d; best = b; } });
        if (best) best.click(); else zoom(0.85);
    }
    function backward() { var p = S.history.pop(); if (p && ready(p)) { var l = scene(S.id).links.filter(function (x) { return x[0] === p; })[0]; S.history.push('__'); go(p, l ? l[1] : null); S.history.pop(); S.history.pop(); } else zoom(1.15); }
    document.addEventListener('keydown', function (e) {
        if (!S.open || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
        var k = e.key.toLowerCase();
        if (k === 'escape') { e.preventDefault(); close(); return; }
        if (k === 'w' || k === 'arrowup') { e.preventDefault(); forward(); return; }
        if (k === 's' || k === 'arrowdown') { e.preventDefault(); backward(); return; }
        if (k === '+' || k === '=') { zoom(0.9); return; }
        if (k === '-') { zoom(1.1); return; }
        if (k === 'a' || k === 'arrowleft' || k === 'd' || k === 'arrowright') { e.preventDefault(); S.keys[k] = true; request(); }
    });
    document.addEventListener('keyup', function (e) { delete S.keys[e.key.toLowerCase()]; });
    root.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.hasAttribute('data-t-close')) close();
        else if (b.hasAttribute('data-go') && b.classList.contains('t-dot')) go(b.getAttribute('data-go'));
        else if (b.hasAttribute('data-t-floor')) { mapFloor = +b.getAttribute('data-t-floor'); root.querySelectorAll('[data-t-floor]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); mapEl.querySelectorAll('.t-dot').forEach(function (d) { d.hidden = +d.getAttribute('data-floor') !== mapFloor; }); }
        else if (b.hasAttribute('data-t-key')) { var a = b.getAttribute('data-t-key'); if (a === 'w') forward(); else if (a === 's') backward(); else if (a === '+') zoom(0.85); else if (a === '-') zoom(1.15); else if (a === 'a') S.yaw -= 30; else if (a === 'd') S.yaw += 30; request(); }
        else if (b.hasAttribute('data-t-map')) root.classList.toggle('map-big');
    });
    document.addEventListener('click', function (e) { var b = e.target.closest('[data-tour-open]'); if (!b) return; e.preventDefault(); open(b.getAttribute('data-tour-open') || null); });

    /* ── ciclo ── */
    var anims = [], raf = 0, last = 0;
    function animate(ms, fn, done) { anims.push({ t0: performance.now(), ms: Math.max(1, reduce ? 1 : ms), fn: fn, done: done }); request(); }
    function request() { if (!raf && S.open) raf = requestAnimationFrame(frame); }
    function frame(now) {
        raf = 0; var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now, busy = false;
        for (var i = anims.length - 1; i >= 0; i--) { var a = anims[i], k = clamp((now - a.t0) / a.ms, 0, 1), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; a.fn(e); if (k >= 1) { anims.splice(i, 1); a.done && a.done(); } else busy = true; }
        var turn = (S.keys.d || S.keys.arrowright ? 1 : 0) - (S.keys.a || S.keys.arrowleft ? 1 : 0);
        if (turn) { if (flat.classList.contains('is-on')) { S.flatPan[0] = clamp(S.flatPan[0] + turn * dt * 0.8, -1, 1); layoutFlat(); } else S.yaw += turn * dt * 70; busy = true; }
        if (renderer && canvas.classList.contains('is-on')) {
            camera.fov = S.fov; camera.updateProjectionMatrix();
            var d = dirOf(S.yaw, S.pitch); camera.lookAt(d[0], d[1], d[2]);
            renderer.render(scene3, camera);
        }
        positionHots();
        if (busy) request();
    }
    window.addEventListener('resize', function () { if (S.open) resize(); });
    function lerp(a, b, k) { return a + (b - a) * k; }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function last2() {}
    var busy = false;
    window.EAJTour.close = close; window.EAJTour.go = go; window.EAJTour.gate = gate; window.EAJTour.scenes = SCENES;
    document.dispatchEvent(new CustomEvent('eaj:tour-ready'));
})();
