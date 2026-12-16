/* EAJ Remodelações — casa 3D do topo da página
   1. Ao abrir: a casa constrói-se peça a peça.
   2. Com o scroll: o telhado sobe e desaparece, as paredes da frente abrem.
   3. Com a casa aberta: cada divisão é clicável. A câmara entra na divisão,
      a obra sai e entra a versão remodelada, peça a peça.
   Só desenha quando algo muda (exceto a hidromassagem quando está à vista). */
(function () {
    'use strict';
    var stage = document.querySelector('[data-house]');
    if (!stage || typeof THREE === 'undefined') return;
    var canvas = stage.querySelector('canvas');
    var pinsWrap = stage.querySelector('.house-pins');
    var panel = stage.querySelector('.room-panel');
    var hero = document.querySelector('.hero');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    THREE.ColorManagement.legacyMode = false;
    var renderer;
    try {
        renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    } catch (e) {
        stage.classList.add('no-webgl');
        return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);

    /* ── luz da manhã ── */
    var hemi = new THREE.HemisphereLight(0xfff6ea, 0xcdbfa9, 0.85);
    scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xffe2bf, 1.55);
    sun.position.set(7, 12, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 44 });
    sun.shadow.bias = -0.0004;
    sun.shadow.radius = 4;
    scene.add(sun);
    var fill = new THREE.DirectionalLight(0xdfe6f2, 0.35);
    fill.position.set(-8, 5, -4);
    scene.add(fill);

    /* ── texturas pintadas em canvas ── */
    function rand(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
    function canvasTex(w, h, draw, rx, ry) {
        var c = document.createElement('canvas');
        c.width = w; c.height = h;
        draw(c.getContext('2d'), w, h);
        var t = new THREE.CanvasTexture(c);
        t.encoding = THREE.sRGBEncoding;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(rx || 1, ry || 1);
        t.anisotropy = 4;
        return t;
    }
    var plasterTex = canvasTex(256, 256, function (g, w, h) {
        g.fillStyle = '#f1ece4'; g.fillRect(0, 0, w, h);
        var r = rand(7);
        for (var i = 0; i < 2200; i++) {
            var v = 228 + Math.floor(r() * 20);
            g.fillStyle = 'rgba(' + v + ',' + (v - 5) + ',' + (v - 12) + ',0.35)';
            g.fillRect(r() * w, r() * h, 2, 2);
        }
    }, 2, 1);
    var tileTex = canvasTex(256, 256, function (g, w, h) {
        g.fillStyle = '#9c4a33'; g.fillRect(0, 0, w, h);
        var cols = 8, rows = 6, cw = w / cols, rh = h / rows, r = rand(11);
        for (var y = 0; y < rows; y++) {
            for (var x = 0; x < cols; x++) {
                var l = r() * 18 - 9;
                var grd = g.createLinearGradient(x * cw, 0, x * cw + cw, 0);
                grd.addColorStop(0, 'rgb(' + (128 + l) + ',' + (58 + l / 2) + ',' + (40 + l / 3) + ')');
                grd.addColorStop(0.45, 'rgb(' + (176 + l) + ',' + (88 + l / 2) + ',' + (62 + l / 3) + ')');
                grd.addColorStop(1, 'rgb(' + (122 + l) + ',' + (54 + l / 2) + ',' + (38 + l / 3) + ')');
                g.fillStyle = grd;
                g.fillRect(x * cw + 1, y * rh, cw - 2, rh - 3);
            }
            g.fillStyle = 'rgba(60,24,14,0.45)';
            g.fillRect(0, y * rh + rh - 3, w, 3);
        }
    }, 5, 3);
    var oakTex = canvasTex(512, 64, function (g, w, h) {
        g.fillStyle = '#bd9a74'; g.fillRect(0, 0, w, h);
        var r = rand(3);
        for (var i = 0; i < 60; i++) {
            g.strokeStyle = 'rgba(120,78,40,' + (0.08 + r() * 0.12) + ')';
            g.lineWidth = 1 + r() * 2;
            var y = r() * h;
            g.beginPath(); g.moveTo(0, y);
            g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 8, w * 0.7, y + (r() - 0.5) * 8, w, y);
            g.stroke();
        }
        for (var p = 0; p < w; p += 64) { g.fillStyle = 'rgba(90,60,30,0.25)'; g.fillRect(p, 0, 1, h); }
    }, 2, 6);
    var marbleTex = canvasTex(512, 512, function (g, w, h) {
        g.fillStyle = '#f2efea'; g.fillRect(0, 0, w, h);
        var r = rand(19);
        for (var i = 0; i < 26; i++) {
            g.strokeStyle = 'rgba(120,112,104,' + (0.08 + r() * 0.22) + ')';
            g.lineWidth = 0.6 + r() * 2.2;
            var x = r() * w, y = r() * h;
            g.beginPath(); g.moveTo(x, y);
            for (var k = 0; k < 6; k++) { x += (r() - 0.3) * 120; y += (r() - 0.5) * 90; g.lineTo(x, y); }
            g.stroke();
        }
    }, 1, 1);
    var fabricTex = canvasTex(128, 128, function (g, w, h) {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
        for (var y = 0; y < h; y += 2) { g.fillStyle = 'rgba(0,0,0,' + (y % 4 ? 0.03 : 0.06) + ')'; g.fillRect(0, y, w, 1); }
        for (var x = 0; x < w; x += 2) { g.fillStyle = 'rgba(0,0,0,0.03)'; g.fillRect(x, 0, 1, h); }
    }, 4, 4);

    function mat(color, opts) { return new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.88, metalness: 0 }, opts || {})); }
    var M = {
        render: mat(0xffffff, { map: plasterTex }), renderIn: mat(0xf6f1ea), stone: mat(0xd6ccbc), slab: mat(0xcfc4b3),
        oak: mat(0xffffff, { map: oakTex, roughness: 0.75 }), oakSolid: mat(0xb98756, { roughness: 0.72 }), oakLight: mat(0xd2ad80, { roughness: 0.7 }),
        frame: mat(0x2f2a26, { roughness: 0.6 }),
        glass: new THREE.MeshPhysicalMaterial({ color: 0xcfe0ea, roughness: 0.06, transparent: true, opacity: 0.32 }),
        cabinet: mat(0xefe8dd), worktop: mat(0xd8cfbf, { roughness: 0.5 }),
        graphite: mat(0x3a3633, { roughness: 0.55, metalness: 0.15 }), ceramic: mat(0xfbfaf7, { roughness: 0.22 }),
        linen: mat(0xd6cbbb), rug: mat(0xb99a7c), paint: mat(0xc2410c, { roughness: 0.6 }),
        metal: mat(0xb8b4ae, { roughness: 0.35, metalness: 0.6 }), tileWall: mat(0xe7e2da, { roughness: 0.4 }),
        cardboard: mat(0xc7a175), copper: mat(0xb87333, { roughness: 0.35, metalness: 0.8 }), sheet: mat(0xf4f2ee, { roughness: 1 }),
        plywood: mat(0xdcc29b), cement: mat(0xa9a39a),
        /* acabamentos de luxo */
        marble: mat(0xffffff, { map: marbleTex, roughness: 0.25 }), lacquer: mat(0x2a2d2e, { roughness: 0.4 }),
        brass: mat(0xc9a15e, { roughness: 0.3, metalness: 0.6 }), chrome: mat(0xd9dcdf, { roughness: 0.22, metalness: 0.55 }),
        mirror: mat(0xdfe7ec, { roughness: 0.05, metalness: 0.1 }),
        steel: mat(0xc9c9c7, { roughness: 0.3, metalness: 0.5 }), blackGlass: mat(0x0f0f10, { roughness: 0.08, metalness: 0.4 }),
        glow: new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffcf8a, emissiveIntensity: 1.4 }),
        led: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3dc, emissiveIntensity: 1.2 }),
        water: new THREE.MeshPhysicalMaterial({ color: 0x8fc8dd, roughness: 0.05, transparent: true, opacity: 0.6 }),
        bubble: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, transparent: true, opacity: 0.75 }),
        sofa: mat(0xffffff, { map: fabricTex, color: 0xcfc3b2 }), cushionA: mat(0xb4573b), cushionB: mat(0x6f7a5a), cushionC: mat(0xe9e1d3),
        bedding: mat(0xffffff, { map: fabricTex, color: 0xf6f3ee }), throwM: mat(0xe0560c, { roughness: 0.95 }),
        leaf: mat(0x4f6b3a, { roughness: 0.8 }), pot: mat(0xb4573b), black: mat(0x1b1b1b, { roughness: 0.5 }),
        tvScreen: new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.15, metalness: 0.3, emissive: 0x18202a, emissiveIntensity: 0.25 }),
        shower: mat(0x3b3936, { roughness: 0.6 }), walnut: mat(0x6e4a30, { roughness: 0.6 }),
        bucket: mat(0xf4f4f2, { roughness: 0.45 }), label: mat(0xff6a00, { roughness: 0.6 }), orange: mat(0xf26a10, { roughness: 0.5 }), orangeDark: mat(0xc24f06, { roughness: 0.5 }),
        yellow: mat(0xf2c230, { roughness: 0.5 }), bubbleVial: mat(0x9fe08a, { roughness: 0.2, transparent: true, opacity: 0.8 }), paper: mat(0xb9ad98),
        paintBlue: mat(0x8fb3c9), paintWhite: mat(0xf6f3ee),
        fridgeIn: new THREE.MeshStandardMaterial({ color: 0xf7fbff, roughness: 0.4, emissive: 0xe8f3ff, emissiveIntensity: 0 }),
        shelfGlass: new THREE.MeshPhysicalMaterial({ color: 0xdfeef5, roughness: 0.05, transparent: true, opacity: 0.45 }),
        cake: mat(0x8a4b2b, { roughness: 0.7 }), cream: mat(0xfff6ea, { roughness: 0.5 }), cherry: mat(0xc0182a, { roughness: 0.3 }),
        juiceO: mat(0xff8a1c, { roughness: 0.5 }), juiceG: mat(0x7bbf3a, { roughness: 0.5 }), juiceR: mat(0xd93a4a, { roughness: 0.5 }),
        milk: mat(0xffffff, { roughness: 0.4 }), cap: mat(0x2b6cc4, { roughness: 0.4 }), bottle: new THREE.MeshPhysicalMaterial({ color: 0xbfe3c8, roughness: 0.1, transparent: true, opacity: 0.7 }),
        grape: mat(0x6b2f6b, { roughness: 0.4 }), cheese: mat(0xf2c44a, { roughness: 0.6 }),
        showerWater: new THREE.MeshBasicMaterial({ color: 0x9fd8f5, transparent: true, opacity: 0.9 })
    };
    /* casa portuguesa: barra, cunhais e molduras pintados, portadas de madeira, azulejo */
    M.trim = mat(0x1f4e9c, { roughness: 0.8 });
    M.shutter = mat(0x2f5d3a, { roughness: 0.7 });
    var azulejoTex = canvasTex(256, 256, function (g, w, h) {
        var n = 4, c = w / n;
        for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
            var ox = x * c, oy = y * c;
            g.fillStyle = '#f7f4ec'; g.fillRect(ox, oy, c, c);
            g.strokeStyle = '#1f4e9c'; g.fillStyle = '#1f4e9c'; g.lineWidth = 3;
            g.beginPath(); g.arc(ox + c / 2, oy + c / 2, c * 0.26, 0, Math.PI * 2); g.stroke();
            for (var k = 0; k < 4; k++) {
                var a = k * Math.PI / 2 + Math.PI / 4;
                g.beginPath(); g.ellipse(ox + c / 2 + Math.cos(a) * c * 0.17, oy + c / 2 + Math.sin(a) * c * 0.17, c * 0.12, c * 0.05, a, 0, Math.PI * 2); g.fill();
            }
            g.beginPath(); g.arc(ox + c / 2, oy + c / 2, c * 0.06, 0, Math.PI * 2); g.fill();
            [[0, 0], [c, 0], [0, c], [c, c]].forEach(function (q) { g.beginPath(); g.arc(ox + q[0], oy + q[1], c * 0.16, 0, Math.PI * 2); g.stroke(); });
            g.strokeStyle = 'rgba(31,78,156,0.25)'; g.lineWidth = 1.5; g.strokeRect(ox + 0.5, oy + 0.5, c - 1, c - 1);
        }
    }, 1, 1);
    M.azulejo = mat(0xffffff, { map: azulejoTex, roughness: 0.25 });
    var roofMats = {
        tile: mat(0xffffff, { map: tileTex, roughness: 0.82, transparent: true }),
        ridge: mat(0x7c3524, { transparent: true }),
        render: mat(0xffffff, { map: plasterTex, transparent: true }),
        stone: mat(0xd6ccbc, { transparent: true })
    };

    /* ── geometria ── */
    function shadowy(m, cast) { m.castShadow = cast !== false; m.receiveShadow = true; return m; }
    function box(w, h, d, m, x, y, z, parent, noShadow) {
        var mesh = shadowy(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), !noShadow);
        mesh.position.set(x || 0, y || 0, z || 0);
        (parent || scene).add(mesh);
        return mesh;
    }
    function rbox(w, h, d, r, m, x, y, z, parent) {
        var s = new THREE.Shape(), X = -w / 2, Y = -h / 2;
        s.moveTo(X + r, Y); s.lineTo(X + w - r, Y); s.quadraticCurveTo(X + w, Y, X + w, Y + r);
        s.lineTo(X + w, Y + h - r); s.quadraticCurveTo(X + w, Y + h, X + w - r, Y + h);
        s.lineTo(X + r, Y + h); s.quadraticCurveTo(X, Y + h, X, Y + h - r);
        s.lineTo(X, Y + r); s.quadraticCurveTo(X, Y, X + r, Y);
        var g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - r * 2), bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.9, bevelSegments: 3, curveSegments: 6 });
        g.translate(0, 0, -(d - r * 2) / 2);
        var mesh = shadowy(new THREE.Mesh(g, m));
        mesh.position.set(x || 0, y || 0, z || 0);
        (parent || scene).add(mesh);
        return mesh;
    }
    function cyl(rt, rb, h, m, x, y, z, parent, seg) {
        var mesh = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 28), m));
        mesh.position.set(x || 0, y || 0, z || 0);
        (parent || scene).add(mesh);
        return mesh;
    }
    function sph(r, m, x, y, z, parent) {
        var mesh = shadowy(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m));
        mesh.position.set(x || 0, y || 0, z || 0);
        (parent || scene).add(mesh);
        return mesh;
    }
    function plant(x, z, s, parent) {
        var g = new THREE.Group(); g.position.set(x, F, z); g.scale.setScalar(s || 1); parent.add(g);
        cyl(0.16, 0.12, 0.32, M.pot, 0, 0.16, 0, g);
        for (var i = 0; i < 7; i++) {
            var a = i / 7 * Math.PI * 2, leaf = sph(0.16, M.leaf, Math.cos(a) * 0.12, 0.5 + (i % 3) * 0.14, Math.sin(a) * 0.12, g);
            leaf.scale.set(0.7, 1.4, 0.5); leaf.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5);
        }
        return g;
    }

    /* ── medidas da casa ── */
    /* a casa é 30% maior que o desenho original: paredes e divisões crescem,
       os móveis mantêm o tamanho e ganham espaço à volta */
    var KS = 1.3;
    var W = 8 * KS, D = 6 * KS, H = 2.6, T = 0.2, F = 0.28;
    function X(v) {
        if (v >= 3.7) return (W / 2 - T) + (v - 3.8);
        if (v <= -3.7) return -(W / 2 - T) + (v + 3.8);
        if (Math.abs(v - 1.65) < 0.15) return 1.65 * KS + (v - 1.65);
        if (Math.abs(v - 1.2) < 0.15) return 1.2 * KS + (v - 1.2);
        return v * KS;
    }
    function Z(v) {
        if (v >= 2.7) return (D / 2 - T) + (v - 2.8);
        if (v <= -2.7) return -(D / 2 - T) + (v + 2.8);
        if (Math.abs(v + 0.5) < 0.15) return -0.5 * KS + (v + 0.5);
        return v * KS;
    }
    function O(o) { var c = (o.x0 + o.x1) / 2, w = o.x1 - o.x0; return Object.assign({}, o, { x0: c * KS - w / 2, x1: c * KS + w / 2 }); }
    function mapAxis(v, a, b, A, B) {
        var m = 0.9, ext = (B - A) - (b - a);
        if (b - a <= 2 * m) return A + (v - a) * (B - A) / (b - a);
        if (v - a <= m) return A + (v - a);
        if (b - v <= m) return B - (b - v);
        return A + (v - a) + ext * ((v - a - m) / (b - a - 2 * m));
    }
    var house = new THREE.Group();
    scene.add(house);
    var parts = [];
    function part(obj, delay, drop) {
        obj.userData.home = obj.position.clone();
        obj.userData.delay = delay;
        obj.userData.drop = drop == null ? 3.2 : drop;
        parts.push(obj);
        return obj;
    }

    var ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.16 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    var base = new THREE.Group();
    house.add(base);
    box(W + 0.6, 0.24, D + 0.6, M.slab, 0, 0.12, 0, base);
    box(W - 0.2, 0.04, D - 0.2, M.oak, 0, 0.26, 0, base, true);
    part(base, 0, 0.6);

    /* paredes exteriores com janelas e porta */
    function wall(len, openings, outerMat, cornerExt) {
        var g = new THREE.Group(), y0 = 0.24;
        openings = (openings || []).slice().sort(function (a, b) { return a.x0 - b.x0; });
        var cursor = -len / 2;
        var OUT = T / 2 + 0.012, BARRA = 0.46;
        function seg(xa, xb, ya, yb) {
            if (xb - xa < 0.001 || yb - ya < 0.001) return;
            var mats = [outerMat, outerMat, M.renderIn, M.renderIn, outerMat, M.renderIn];
            var mesh = shadowy(new THREE.Mesh(new THREE.BoxGeometry(xb - xa, yb - ya, T), mats));
            mesh.position.set((xa + xb) / 2, y0 + (ya + yb) / 2, 0);
            g.add(mesh);
            /* barra pintada junto ao chão */
            if (ya < 0.001) { var bh = Math.min(BARRA, yb); box(xb - xa, bh, 0.024, M.trim, (xa + xb) / 2, y0 + bh / 2, OUT, g, true); }
        }
        openings.forEach(function (o) {
            seg(cursor, o.x0, 0, H); seg(o.x0, o.x1, 0, o.y0); seg(o.x0, o.x1, o.y1, H);
            var fw = 0.06, cx = (o.x0 + o.x1) / 2, cy = y0 + (o.y0 + o.y1) / 2, ow = o.x1 - o.x0, oh = o.y1 - o.y0;
            box(ow, fw, T + 0.04, M.frame, cx, y0 + o.y1 - fw / 2, 0, g);
            box(fw, oh, T + 0.04, M.frame, o.x0 + fw / 2, cy, 0, g);
            box(fw, oh, T + 0.04, M.frame, o.x1 - fw / 2, cy, 0, g);
            /* moldura pintada à volta do vão (cantaria) */
            var mw = 0.13, mz = OUT + 0.004;
            box(ow + mw * 2, mw, 0.03, M.trim, cx, y0 + o.y1 + mw / 2, mz, g, true);
            box(mw, oh + (o.door ? 0 : mw), 0.03, M.trim, o.x0 - mw / 2, cy - (o.door ? 0 : mw / 2), mz, g, true);
            box(mw, oh + (o.door ? 0 : mw), 0.03, M.trim, o.x1 + mw / 2, cy - (o.door ? 0 : mw / 2), mz, g, true);
            if (!o.door && !o.noShutters) {
                /* portadas de madeira abertas de cada lado */
                var sw = ow / 2 - 0.02;
                [-1, 1].forEach(function (sd) {
                    var sx = sd < 0 ? o.x0 - mw - sw / 2 - 0.01 : o.x1 + mw + sw / 2 + 0.01;
                    box(sw, oh - 0.04, 0.035, M.shutter, sx, cy, OUT + 0.02, g, true);
                    for (var r = 0; r < 5; r++) box(sw - 0.06, 0.02, 0.02, M.frame, sx, y0 + o.y0 + (r + 1) * (oh / 6), OUT + 0.04, g, true);
                });
            }
            if (o.door) {
                box(ow - fw * 2, oh - fw, 0.06, M.oakSolid, cx, y0 + o.y0 + (oh - fw) / 2, T / 2 - 0.02, g, true);
                /* almofadas da porta e postigo */
                [0.55, 1.35].forEach(function (py) { box(ow - fw * 2 - 0.22, 0.5, 0.02, M.walnut, cx, y0 + o.y0 + py, T / 2 + 0.02, g, true); });
                var pg = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.22), M.glass); pg.position.set(cx, y0 + o.y0 + 1.85, T / 2 + 0.035); g.add(pg);
                box(0.04, 0.22, 0.05, M.metal, o.x1 - 0.22, y0 + 1.0, T / 2 + 0.03, g);
            } else {
                box(ow, fw, T + 0.08, M.stone, cx, y0 + o.y0 + fw / 2, 0.02, g);
                box(fw * 0.6, oh, 0.03, M.frame, cx, cy, 0, g);
                var gl = new THREE.Mesh(new THREE.PlaneGeometry(ow - fw * 2, oh - fw * 2), M.glass);
                gl.position.set(cx, cy, 0.01);
                g.add(gl);
            }
            cursor = o.x1;
        });
        seg(cursor, len / 2, 0, H);
        /* cornija branca no topo e cunhais pintados nos cantos */
        box(len + 0.04, 0.16, T + 0.1, M.stone, 0, y0 + H - 0.08, 0, g);
        var cw = 0.26, ext = cornerExt || 0;
        [-1, 1].forEach(function (sd) {
            var x = sd * (len / 2 + ext - cw / 2);
            box(cw, H - 0.16, 0.026, M.trim, x, y0 + (H - 0.16) / 2, OUT + 0.002, g, true);
            if (!ext) box(0.026, H - 0.16, T, M.trim, sd * (len / 2 + 0.013), y0 + (H - 0.16) / 2, 0, g, true);
        });
        return g;
    }
    var frontPivot = new THREE.Group();
    frontPivot.position.set(0, 0.24, D / 2 - T / 2);
    house.add(frontPivot);
    var front = wall(W, [
        O({ x0: -0.5, x1: 0.5, y0: 0, y1: 2.15, door: true }),
        O({ x0: -3.0, x1: -1.6, y0: 0.9, y1: 2.05 }),
        O({ x0: 1.9, x1: 3.3, y0: 0.9, y1: 2.05 })
    ], M.render);
    front.position.y = -0.24;
    var azu = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), M.azulejo);
    azu.position.set(0.5 * KS + 0.62, 0.24 + 1.45, T / 2 + 0.02);
    front.add(azu);
    box(0.56, 0.56, 0.02, M.trim, azu.position.x, azu.position.y, T / 2 + 0.012, front, true);
    frontPivot.add(front);
    part(frontPivot, 0.18);

    var back = wall(W, [O({ x0: -2.6, x1: -1.4, y0: 1.2, y1: 2.05 }), O({ x0: 2.4, x1: 3.2, y0: 1.5, y1: 2.05, noShutters: true })], M.render);
    back.position.set(0, 0, -D / 2 + T / 2);
    back.rotation.y = Math.PI;
    house.add(back);
    part(back, 0.1);

    var left = wall(D - 2 * T, [O({ x0: 0.6, x1: 1.6, y0: 0.9, y1: 2.05 })], M.render, T);
    left.position.set(-W / 2 + T / 2, 0, 0);
    left.rotation.y = Math.PI / 2;
    house.add(left);
    part(left, 0.14);

    var rightPivot = new THREE.Group();
    rightPivot.position.set(W / 2 - T / 2, 0.24, 0);
    house.add(rightPivot);
    var right = wall(D - 2 * T, [O({ x0: -2.2, x1: -1.4, y0: 1.5, y1: 2.05, noShutters: true }), O({ x0: 0.6, x1: 1.8, y0: 0.9, y1: 2.05 })], M.render, T);
    right.rotation.y = -Math.PI / 2;
    right.position.y = -0.24;
    rightPivot.add(right);
    part(rightPivot, 0.22);

    /* divisórias interiores: descem para meia altura quando se entra numa divisão */
    var inner = new THREE.Group();
    house.add(inner);
    var partitions = [];
    function partition(x0, z0, x1, z1, gaps) {
        var horiz = Math.abs(z1 - z0) < 0.01;
        var a = horiz ? x0 : z0, b = horiz ? x1 : z1, cur = a, th = 0.12;
        (gaps || []).concat([[b, b]]).forEach(function (gp) {
            [[cur, gp[0], 0, H]].concat(gp[1] > gp[0] ? [[gp[0], gp[1], 2.1, H]] : []).forEach(function (s) {
                var len = s[1] - s[0];
                if (len < 0.01) return;
                var geo = new THREE.BoxGeometry(horiz ? len : th, s[3] - s[2], horiz ? th : len);
                geo.translate(0, (s[3] - s[2]) / 2 + s[2], 0);
                var mesh = shadowy(new THREE.Mesh(geo, M.renderIn));
                var mid = (s[0] + s[1]) / 2;
                mesh.position.set(horiz ? mid : x0, F - 0.02, horiz ? z0 : mid);
                inner.add(mesh);
                partitions.push(mesh);
            });
            cur = gp[1];
        });
    }
    function gap(a, b) { var c = (a + b) / 2 * KS, w = b - a; return [c - w / 2, c + w / 2]; }
    partition(X(-3.8), Z(-0.5), X(3.8), Z(-0.5), [gap(-1.0, -0.1), gap(2.2, 2.95)]);
    partition(X(1.65), Z(-2.8), X(1.65), Z(-0.56));
    partition(X(1.2), Z(-0.44), X(1.2), Z(2.8), [[Z(2.25), Z(2.78)]]);
    part(inner, 0.3);


    /* ── ferramentas de obra ── */
    function tool(parent, x, z, ry) { var g = new THREE.Group(); g.position.set(x, F, z); g.rotation.y = ry || 0; parent.add(g); return g; }
    function paintBucket(parent, x, z, paint, ry) {
        var g = tool(parent, x, z, ry);
        cyl(0.15, 0.13, 0.28, M.bucket, 0, 0.14, 0, g);
        cyl(0.13, 0.13, 0.08, M.label, 0, 0.13, 0, g, 32).scale.set(1.16, 1, 1.16);
        var top = cyl(0.14, 0.14, 0.01, paint || M.paint, 0, 0.275, 0, g); top.castShadow = false;
        var rim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.008, 6, 28), M.bucket); rim.rotation.x = Math.PI / 2; rim.position.y = 0.28; g.add(rim);
        var handle = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.006, 6, 20, Math.PI), M.metal); handle.position.y = 0.28; handle.rotation.y = 0.4; g.add(handle);
        return g;
    }
    function paintBrush(parent, x, z, ry, paint) {
        var g = tool(parent, x, z, ry);
        var h = cyl(0.018, 0.022, 0.2, M.oakSolid, 0.12, 0.022, 0, g); h.rotation.z = Math.PI / 2;
        box(0.04, 0.03, 0.07, M.metal, 0, 0.022, 0, g);
        box(0.07, 0.024, 0.065, M.black, -0.055, 0.02, 0, g);
        box(0.03, 0.026, 0.066, paint || M.paint, -0.1, 0.02, 0, g);
        return g;
    }
    function roller(parent, x, z, ry, paint) {
        var g = tool(parent, x, z, ry);
        var drum = cyl(0.045, 0.045, 0.22, paint || M.paint, 0, 0.045, 0, g); drum.rotation.x = Math.PI / 2;
        var wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.045, 0.12), new THREE.Vector3(0.08, 0.05, 0.13), new THREE.Vector3(0.14, 0.04, 0.02), new THREE.Vector3(0.2, 0.03, 0)]), 12, 0.006, 5), M.metal);
        g.add(wire);
        var hd = cyl(0.016, 0.02, 0.18, M.graphite, 0.29, 0.03, 0, g); hd.rotation.z = Math.PI / 2;
        return g;
    }
    function toolbox(parent, x, z, ry) {
        var g = tool(parent, x, z, ry);
        box(0.5, 0.2, 0.24, M.orange, 0, 0.1, 0, g);
        box(0.52, 0.05, 0.26, M.orangeDark, 0, 0.225, 0, g);
        box(0.3, 0.03, 0.04, M.black, 0, 0.29, 0, g);
        box(0.03, 0.06, 0.04, M.black, -0.14, 0.26, 0, g); box(0.03, 0.06, 0.04, M.black, 0.14, 0.26, 0, g);
        box(0.05, 0.04, 0.02, M.metal, 0, 0.19, 0.13, g);
        return g;
    }
    function drill(parent, x, z, ry) {
        var g = tool(parent, x, z, ry);
        box(0.24, 0.09, 0.07, M.orange, 0, 0.09, 0, g);
        box(0.07, 0.14, 0.06, M.black, 0.05, 0.02 + 0.07, 0, g).rotation.z = -0.2;
        box(0.12, 0.05, 0.09, M.black, 0.07, 0.025, 0, g);
        var ch = cyl(0.025, 0.03, 0.06, M.metal, -0.15, 0.09, 0, g); ch.rotation.z = Math.PI / 2;
        var bit = cyl(0.006, 0.006, 0.12, M.metal, -0.24, 0.09, 0, g); bit.rotation.z = Math.PI / 2;
        return g;
    }
    function level(parent, x, z, ry) {
        var g = tool(parent, x, z, ry);
        box(0.62, 0.05, 0.035, M.yellow, 0, 0.025, 0, g);
        box(0.06, 0.02, 0.04, M.bubbleVial, 0, 0.04, 0, g);
        box(0.02, 0.02, 0.04, M.bubbleVial, 0.22, 0.04, 0, g);
        return g;
    }
    function hammer(parent, x, z, ry) {
        var g = tool(parent, x, z, ry);
        var hd = cyl(0.016, 0.02, 0.3, M.oakSolid, 0.06, 0.02, 0, g); hd.rotation.z = Math.PI / 2;
        box(0.05, 0.04, 0.14, M.graphite, -0.1, 0.03, 0, g);
        return g;
    }
    function trowel(parent, x, z, ry) {
        var g = tool(parent, x, z, ry);
        var tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(0.22, -0.08); tri.lineTo(0.22, 0.08); tri.lineTo(0, 0);
        var tg = new THREE.ExtrudeGeometry(tri, { depth: 0.006, bevelEnabled: false });
        var plate = shadowy(new THREE.Mesh(tg, M.metal)); plate.rotation.x = -Math.PI / 2; plate.position.y = 0.008; g.add(plate);
        var hd = cyl(0.018, 0.016, 0.12, M.oakSolid, -0.07, 0.05, 0, g); hd.rotation.z = Math.PI / 2;
        box(0.01, 0.05, 0.01, M.metal, -0.01, 0.03, 0, g);
        return g;
    }
    function handSaw(parent, x, z, ry) {
        var g = tool(parent, x, z, ry);
        var sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.42, 0); sh.lineTo(0.42, 0.12); sh.lineTo(0, 0.05); sh.lineTo(0, 0);
        var blade = shadowy(new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: false }), M.metal));
        blade.rotation.x = -Math.PI / 2; blade.position.y = 0.006; g.add(blade);
        box(0.1, 0.03, 0.12, M.orange, 0.47, 0.016, -0.06, g);
        return g;
    }
    function bag(parent, x, z, ry) { var g = tool(parent, x, z, ry); rbox(0.5, 0.12, 0.34, 0.04, M.paper, 0, 0.06, 0, g); box(0.2, 0.002, 0.12, M.orange, 0, 0.121, 0, g); return g; }
    function tiles(parent, x, z, ry) { var g = tool(parent, x, z, ry); for (var i = 0; i < 6; i++) box(0.3, 0.015, 0.3, M.tileWall, (i % 2) * 0.01, 0.0075 + i * 0.016, 0, g); return g; }
    function tape(parent, x, z) { var g = tool(parent, x, z); var r = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.02, 8, 18), M.yellow); r.rotation.x = Math.PI / 2; r.position.y = 0.02; shadowy(r); g.add(r); return g; }

    /* ═════════ divisões: estado em obra e estado remodelado ═════════ */
    var rooms = {};
    var devices = {};
    var cutHide = [];
    function room(key, name, x0, z0, x1, z1, view) {
        var r = { key: key, name: name, old: { x0: x0, z0: z0, x1: x1, z1: z1 }, done: false };
        r.x0 = X(x0); r.z0 = Z(z0); r.x1 = X(x1); r.z1 = Z(z1);
        r.map = function (x, z) { var o = r.old; return [mapAxis(x, o.x0, o.x1, r.x0, r.x1), mapAxis(z, o.z0, o.z1, r.z0, r.z1)]; };
        var vm = r.map(view.tx, view.tz);
        r.view = Object.assign({}, view, { tx: vm[0], tz: vm[1], r: view.r * 1.12 });
        x0 = r.x0; z0 = r.z0; x1 = r.x1; z1 = r.z1;
        r.obra = new THREE.Group(); r.novo = new THREE.Group();
        house.add(r.obra); house.add(r.novo);
        r.novo.visible = false;
        var hm = new THREE.MeshBasicMaterial({ color: 0xff6a00, transparent: true, opacity: 0, depthWrite: false });
        r.hit = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), hm);
        r.hit.rotation.x = -Math.PI / 2;
        r.hit.position.set((x0 + x1) / 2, F + 0.012, (z0 + z1) / 2);
        r.hit.userData.room = key;
        house.add(r.hit);
        r.center = new THREE.Vector3((x0 + x1) / 2, F + 2.0, (z0 + z1) / 2);
        rooms[key] = r;
        return r;
    }

    /* ── cozinha ── */
    var K = room('cozinha', 'Cozinha', -3.8, -2.8, 1.6, -0.56, { tx: -1.1, ty: 0.7, tz: -1.6, az: 0.18, pol: 0.78, r: 9.6 });
    (function (o) {
        for (var i = 0; i < 4; i++) box(0.58, 0.86, 0.6, M.plywood, -3.5 + i * 0.62, F + 0.43, -2.48, o);
        box(0.6, 0.4, 0.45, M.cardboard, -0.6, F + 0.2, -1.5, o);
        box(0.45, 0.32, 0.4, M.cardboard, -0.55, F + 0.56, -1.5, o);
        box(0.7, 0.5, 0.5, M.cardboard, 0.6, F + 0.25, -2.2, o);
        cyl(0.17, 0.15, 0.36, M.cement, -2.0, F + 0.18, -1.3, o);
        box(2.4, 1.1, 0.04, M.tileWall, -2.2, F + 1.3, -2.77, o);
        var cab = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-1.2, F + 2.3, -2.74), new THREE.Vector3(-1.1, F + 1.8, -2.6), new THREE.Vector3(-1.3, F + 1.3, -2.5)]), 20, 0.02, 6), M.graphite);
        o.add(cab);
        toolbox(o, -0.2, -0.95, 0.3); drill(o, -2.9, -1.6, 0.8); level(o, -3.2, -0.9, -0.4);
        paintBucket(o, -1.5, -0.9, M.paintWhite, 0.2); trowel(o, -1.2, -0.75, 1.1); bag(o, 0.9, -1.2, 0.2);
    })(K.obra);
    (function (n) {
        /* bancada de trabalho junto à parede */
        rbox(3.6, 0.8, 0.6, 0.02, M.lacquer, -2.0, F + 0.4 + 0.02, -2.49, n);
        box(3.66, 0.05, 0.66, M.marble, -2.0, F + 0.86, -2.47, n);
        box(3.6, 0.04, 0.02, M.brass, -2.0, F + 0.74, -2.18, n);
        box(0.62, 0.012, 0.42, M.black, -2.9, F + 0.89, -2.46, n);
        var tap = new THREE.Group(); tap.position.set(-2.9, F + 0.89, -2.7); n.add(tap);
        cyl(0.02, 0.02, 0.38, M.brass, 0, 0.19, 0, tap);
        var arc = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 8, 20, Math.PI), M.brass); arc.position.set(0, 0.38, 0.1); arc.rotation.y = Math.PI / 2; tap.add(arc);
        box(0.72, 0.01, 0.5, M.blackGlass, -1.2, F + 0.895, -2.46, n);
        [[-1.36, -2.36], [-1.04, -2.36], [-1.36, -2.58], [-1.04, -2.58]].forEach(function (p) {
            var ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.006, 6, 24), M.steel); ring.rotation.x = Math.PI / 2; ring.position.set(p[0], F + 0.903, p[1]); n.add(ring);
        });
        /* exaustor */
        box(0.8, 0.1, 0.5, M.steel, -1.2, F + 1.78, -2.53, n);
        box(0.3, 0.75, 0.25, M.steel, -1.2, F + 2.2, -2.66, n);
        /* coluna de forno e micro-ondas */
        box(0.7, 2.2, 0.62, M.lacquer, 0.16, F + 1.1, -2.49, n);
        box(0.58, 0.5, 0.02, M.blackGlass, 0.16, F + 1.0, -2.17, n);
        box(0.5, 0.03, 0.03, M.brass, 0.16, F + 1.28, -2.15, n);
        box(0.58, 0.32, 0.02, M.blackGlass, 0.16, F + 1.56, -2.17, n);
        box(0.3, 0.03, 0.03, M.led, 0.16, F + 0.83, -2.16, n);
        /* frigorífico americano: caixa oca, prateleiras com comida, duas portas */
        var fr = new THREE.Group(); fr.position.set(1.06, F, -2.47); n.add(fr);
        box(0.9, 0.04, 0.66, M.steel, 0, 0.02, 0, fr); box(0.9, 0.04, 0.66, M.steel, 0, 2.08, 0, fr);
        box(0.04, 2.1, 0.66, M.steel, -0.43, 1.05, 0, fr); box(0.04, 2.1, 0.66, M.steel, 0.43, 1.05, 0, fr);
        box(0.86, 2.06, 0.03, M.fridgeIn, 0, 1.05, -0.31, fr);
        box(0.03, 2.02, 0.6, M.fridgeIn, -0.405, 1.05, 0, fr, true); box(0.03, 2.02, 0.6, M.fridgeIn, 0.405, 1.05, 0, fr, true);
        box(0.02, 2.0, 0.6, M.fridgeIn, 0.02, 1.05, -0.02, fr, true);
        [0.5, 0.95, 1.4].forEach(function (y) { box(0.8, 0.012, 0.55, M.shelfGlass, 0, y, 0.0, fr, true); });
        /* bolos */
        cyl(0.13, 0.13, 0.12, M.cake, -0.2, 1.47, -0.02, fr); cyl(0.135, 0.135, 0.03, M.cream, -0.2, 1.545, -0.02, fr);
        sph(0.022, M.cherry, -0.2, 1.575, -0.02, fr);
        cyl(0.09, 0.09, 0.1, M.cream, 0.22, 1.46, 0.02, fr); cyl(0.092, 0.092, 0.025, M.cherry, 0.22, 1.522, 0.02, fr);
        /* sumos, leite e garrafas */
        box(0.08, 0.22, 0.08, M.juiceO, -0.28, 1.07, 0.1, fr); box(0.08, 0.22, 0.08, M.juiceG, -0.17, 1.07, 0.1, fr); box(0.08, 0.22, 0.08, M.milk, -0.06, 1.07, 0.1, fr);
        cyl(0.012, 0.012, 0.03, M.cap, -0.06, 1.19, 0.1, fr);
        [0.12, 0.2, 0.28].forEach(function (x, i) { cyl(0.035, 0.035, 0.24, i === 1 ? M.juiceR : M.bottle, x, 1.08, -0.05, fr); cyl(0.015, 0.015, 0.03, M.cap, x, 1.215, -0.05, fr); });
        /* fruta, queijo e uvas */
        var bowlK = sph(0.12, M.ceramic, -0.18, 0.56, 0.02, fr); bowlK.scale.y = 0.45;
        sph(0.045, M.juiceO, -0.21, 0.6, 0.0, fr); sph(0.04, M.juiceG, -0.14, 0.6, 0.05, fr); sph(0.04, M.cherry, -0.18, 0.62, 0.06, fr);
        var ch = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 3, 1, false, 0, Math.PI * 2), M.cheese); ch.position.set(0.2, 0.55, 0.05); shadowy(ch); fr.add(ch);
        for (var gi = 0; gi < 7; gi++) sph(0.022, M.grape, 0.06 + (gi % 3) * 0.035, 0.55 + Math.floor(gi / 3) * 0.03, -0.1, fr);
        /* portas com dobradiças nas pontas */
        var doorL = new THREE.Group(); doorL.position.set(-0.45, 0, 0.33); fr.add(doorL);
        var doorR = new THREE.Group(); doorR.position.set(0.45, 0, 0.33); fr.add(doorR);
        box(0.448, 2.08, 0.05, M.steel, 0.224, 1.05, 0.025, doorL); box(0.448, 2.08, 0.05, M.steel, -0.224, 1.05, 0.025, doorR);
        box(0.03, 0.9, 0.04, M.black, 0.4, 1.2, 0.07, doorL); box(0.03, 0.9, 0.04, M.black, -0.4, 1.2, 0.07, doorR);
        box(0.4, 0.02, 0.08, M.shelfGlass, 0.22, 0.9, -0.03, doorL, true); box(0.4, 0.02, 0.08, M.shelfGlass, -0.22, 0.9, -0.03, doorR, true);
        cyl(0.03, 0.03, 0.22, M.bottle, 0.12, 1.02, -0.03, doorL); cyl(0.03, 0.03, 0.22, M.juiceO, 0.22, 1.02, -0.03, doorL);
        box(0.08, 0.2, 0.06, M.milk, -0.15, 1.01, -0.03, doorR); cyl(0.03, 0.03, 0.2, M.juiceR, -0.3, 1.01, -0.03, doorR);
        var fridgeLight = new THREE.PointLight(0xeaf4ff, 0, 1.6, 2); fridgeLight.position.set(0, 1.7, 0.1); fr.add(fridgeLight);
        devices.fridge = { doorL: doorL, doorR: doorR, light: fridgeLight, k: 0, target: 0, pos: new THREE.Vector3(1.06, F + 1.15, -2.2) };
        /* ilha em mármore com tampo em cascata */
        rbox(2.0, 0.84, 0.72, 0.02, M.oakSolid, -1.6, F + 0.42, -1.25, n);
        box(2.16, 0.06, 0.86, M.marble, -1.6, F + 0.87, -1.25, n);
        box(0.06, 0.87, 0.86, M.marble, -2.65, F + 0.435, -1.25, n);
        box(0.06, 0.87, 0.86, M.marble, -0.55, F + 0.435, -1.25, n);
        [-2.2, -1.6, -1.0].forEach(function (x) {
            cyl(0.17, 0.17, 0.06, M.oakLight, x, F + 0.66, -0.66, n);
            cyl(0.02, 0.025, 0.62, M.black, x, F + 0.32, -0.66, n);
            var ringB = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 6, 20), M.black); ringB.rotation.x = Math.PI / 2; ringB.position.set(x, F + 0.22, -0.66); n.add(ringB);
            cyl(0.003, 0.003, 0.75, M.black, x, F + 2.22, -1.25, n);
            var lamp = sph(0.1, M.glow, x, F + 1.82, -1.25, n); lamp.castShadow = false;
            cyl(0.11, 0.11, 0.03, M.brass, x, F + 1.9, -1.25, n);
        });
        /* pormenores */
        var bowlF = sph(0.14, M.ceramic, -1.1, F + 0.92, -1.3, n); bowlF.scale.y = 0.4;
        sph(0.05, M.cushionA, -1.12, F + 0.96, -1.3, n); sph(0.05, M.cushionB, -1.05, F + 0.97, -1.26, n);
        box(0.22, 0.32, 0.26, M.black, -0.5, F + 1.05, -2.5, n);
        plant(-3.55, -0.85, 0.9, n);
    })(K.novo);

    /* ── casa de banho ── */
    var B = room('banho', 'Casa de banho', 1.71, -2.8, 3.8, -0.56, { tx: 2.75, ty: 0.6, tz: -1.7, az: -0.35, pol: 0.62, r: 7.4 });
    var bubbles = [];
    (function (o) {
        var tub = box(1.5, 0.5, 0.75, M.ceramic, 3.0, F + 0.25, -2.35, o);
        box(1.6, 0.9, 0.04, M.cement, 2.75, F + 0.45, -2.77, o);
        [[2.0, -2.74], [2.2, -2.74]].forEach(function (p) { cyl(0.025, 0.025, 0.5, M.copper, p[0], F + 0.3, p[1], o); });
        box(0.5, 0.25, 0.35, M.cardboard, 2.1, F + 0.125, -1.2, o);
        cyl(0.17, 0.15, 0.36, M.cement, 3.3, F + 0.18, -1.1, o);
        tiles(o, 2.6, -1.0, 0.3); trowel(o, 2.3, -0.85, -0.6); paintBucket(o, 3.0, -0.9, M.cement, 0); bag(o, 2.0, -1.8, 1.2); level(o, 2.9, -1.4, 1.4);
    })(B.obra);
    (function (n) {
        /* paredes revestidas a pedra */
        box(2.08, 2.3, 0.03, M.marble, 2.76, F + 1.15, -2.785, n, true);
        var sideSlab = box(0.03, 2.3, 2.2, M.marble, 3.785, F + 1.15, -1.68, n, true);
        /* banheira de hidromassagem */
        /* banheira oca, para se ver a água e as bolhas */
        box(0.86, 0.06, 1.62, M.ceramic, 3.34, F + 0.03, -1.95, n);
        box(0.08, 0.56, 1.62, M.ceramic, 2.95, F + 0.28, -1.95, n);
        box(0.08, 0.56, 1.62, M.ceramic, 3.73, F + 0.28, -1.95, n);
        box(0.86, 0.56, 0.08, M.ceramic, 3.34, F + 0.28, -2.72, n);
        box(0.86, 0.56, 0.08, M.ceramic, 3.34, F + 0.28, -1.18, n);
        
        box(0.7, 0.02, 1.46, M.water, 3.34, F + 0.42, -1.95, n, true);
        [[-0.6, 0.2], [-0.2, 0.2], [0.25, 0.2], [0.6, 0.2]].forEach(function (p) {
            var jet = cyl(0.035, 0.035, 0.02, M.chrome, 3.0, F + 0.32, -1.95 + p[0], n); jet.rotation.z = Math.PI / 2;
        });
        box(0.6, 0.03, 0.08, M.chrome, 3.34, F + 0.58, -2.73, n);
        cyl(0.03, 0.03, 0.18, M.chrome, 3.34, F + 0.66, -2.72, n);
        for (var i = 0; i < 18; i++) {
            var bb = sph(0.02 + (i % 3) * 0.008, M.bubble, 3.06 + (i % 4) * 0.18, F + 0.38, -2.6 + (i * 0.37 % 1.3), n);
            bb.castShadow = false; bb.userData.seed = i * 0.61; bubbles.push(bb);
        }
        /* duche com chuveiro de teto */
        box(0.86, 0.03, 0.86, M.shower, 2.15, F + 0.015, -2.33, n, true);
        var gl = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 2.0), M.glass); gl.position.set(2.24, F + 1.0, -1.88); n.add(gl);
        box(0.66, 0.03, 0.03, M.black, 2.24, F + 2.0, -1.88, n);
        box(0.34, 0.02, 0.34, M.chrome, 2.15, F + 2.12, -2.38, n);
        box(0.02, 0.02, 0.36, M.chrome, 2.15, F + 2.16, -2.6, n);
        box(0.12, 0.2, 0.03, M.chrome, 1.95, F + 1.1, -2.76, n);
        var water = new THREE.Group(); water.visible = false; n.add(water);
        var drops = [];
        for (var wi = 0; wi < 70; wi++) {
            var dr = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.2, 5), M.showerWater);
            dr.position.set(2.15 + ((wi * 37) % 29 / 29 - 0.5) * 0.3, F + 1.0, -2.38 + ((wi * 53) % 31 / 31 - 0.5) * 0.3);
            dr.userData.seed = (wi * 0.137) % 1; water.add(dr); drops.push(dr);
        }
        var splash = [];
        for (var si = 0; si < 14; si++) { var sp = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), M.showerWater); sp.userData.seed = si / 14; water.add(sp); splash.push(sp); }
        devices.shower = { group: water, drops: drops, splash: splash, on: false, head: new THREE.Vector3(2.15, F + 2.1, -2.38), pos: new THREE.Vector3(2.15, F + 1.0, -2.38) };
        cyl(0.012, 0.012, 0.9, M.chrome, 2.35, F + 1.25, -2.76, n);
        /* sanita suspensa */
        var bowlT = sph(0.22, M.ceramic, 1.98, F + 0.42, -1.25, n); bowlT.scale.set(1.15, 0.7, 0.85);
        box(0.12, 0.32, 0.34, M.ceramic, 1.76, F + 0.48, -1.25, n);
        var seat = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 24), M.ceramic); seat.rotation.x = Math.PI / 2; seat.scale.set(1.25, 1, 1); seat.position.set(2.0, F + 0.56, -1.25); shadowy(seat); n.add(seat);
        box(0.02, 0.14, 0.22, M.chrome, 1.725, F + 1.05, -1.25, n);
        /* móvel suspenso com lavatório e espelho com luz */
        box(0.8, 0.32, 0.46, M.oakSolid, 3.38, F + 0.62, -0.8, n);
        box(0.84, 0.04, 0.48, M.marble, 3.38, F + 0.8, -0.8, n);
        var basin = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.ceramic); basin.rotation.x = Math.PI; basin.scale.y = 0.6; basin.position.set(3.38, F + 0.94, -0.82); shadowy(basin); n.add(basin);
        cyl(0.015, 0.015, 0.32, M.brass, 3.38, F + 0.98, -0.64, n);
        var mirror = cyl(0.36, 0.36, 0.02, M.mirror, 3.38, F + 1.55, -0.58, n); mirror.rotation.x = Math.PI / 2;
        var ledRing = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.012, 6, 40), M.led); ledRing.position.set(3.38, F + 1.55, -0.585); n.add(ledRing);
        cutHide.push(mirror, ledRing);
        /* radiador toalheiro */
        for (var k = 0; k < 6; k++) box(0.42, 0.025, 0.03, M.black, 1.96, F + 0.6 + k * 0.16, -0.6, n);
        box(0.4, 0.5, 0.03, M.cushionC, 1.96, F + 1.0, -0.63, n);
        plant(3.6, -1.0, 0.6, n);
    })(B.novo);

    /* ── sala ── */
    var S = room('sala', 'Sala', -3.8, -0.44, 1.14, 2.8, { tx: -1.4, ty: 0.6, tz: 1.15, az: 0.75, pol: 0.82, r: 9.6 });
    (function (o) {
        var ladder = new THREE.Group(); ladder.position.set(-3.05, F, 1.2); o.add(ladder);
        [[0, -0.32, 0.18], [0.5, -0.32, 0.18], [0, 0.32, -0.18], [0.5, 0.32, -0.18]].forEach(function (l) { var leg = box(0.06, 1.7, 0.06, M.metal, l[0], 0.83, l[1], ladder); leg.rotation.x = l[2]; });
        for (var s = 0; s < 4; s++) box(0.56, 0.04, 0.1, M.metal, 0.25, 0.3 + s * 0.38, -0.27 + s * 0.065, ladder);
        box(0.02, 1.7, 2.2, M.paint, -3.765, F + 0.85, 1.55, o);
        box(2.2, 0.6, 0.9, M.sheet, -1.6, F + 0.3, 0.9, o);
        box(0.5, 0.05, 0.34, M.graphite, -2.4, F + 0.02, 2.0, o);
        box(0.42, 0.02, 0.26, M.paint, -2.4, F + 0.05, 2.0, o);
        /* quadro elétrico aberto com cabos */
        box(0.5, 0.7, 0.1, M.graphite, 0.5, F + 1.6, -0.39, o);
        var cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.5, F + 1.25, -0.38), new THREE.Vector3(0.55, F + 0.5, -0.2), new THREE.Vector3(0.2, F + 0.03, 0.4), new THREE.Vector3(-0.6, F + 0.02, 0.8)]), 40, 0.025, 6), M.graphite);
        cable.castShadow = true; o.add(cable);
        paintBucket(o, -2.9, 2.35, M.paint, 0.3); paintBucket(o, -2.55, 2.5, M.paintBlue, 1.0); paintBucket(o, -3.4, 0.25, M.paintWhite, 0);
        roller(o, -2.25, 1.75, 0.6); paintBrush(o, -2.7, 1.9, 1.2); paintBrush(o, -2.45, 2.15, -0.4, M.paintBlue);
        tape(o, -1.9, 2.45); toolbox(o, 0.3, 0.3, -0.5); drill(o, 0.6, 0.7, 2.2);
    })(S.obra);
    (function (n) {
        /* parede pintada e móvel de TV */
        /* painel ripado de madeira atrás da TV, afastado da parede para não tremer */
        box(0.03, 2.3, 2.5, M.oakSolid, -3.755, F + 1.2, 1.18, n, true);
        for (var sl = 0; sl < 17; sl++) box(0.035, 2.3, 0.06, M.walnut, -3.725, F + 1.2, 1.18 - 1.2 + sl * 0.15, n, true);
        var ledStrip = box(0.02, 0.02, 2.4, M.led, -3.72, F + 0.06, 1.18, n, true);
        box(0.42, 0.36, 2.2, M.walnut, -3.56, F + 0.3, 1.18, n);
        box(0.06, 0.88, 1.56, M.black, -3.72, F + 1.35, 1.18, n);
        var tvCanvas = document.createElement('canvas'); tvCanvas.width = 1280; tvCanvas.height = 720;
        var tvTex = new THREE.CanvasTexture(tvCanvas); tvTex.encoding = THREE.sRGBEncoding;
        var tvOnMat = new THREE.MeshBasicMaterial({ map: tvTex, toneMapped: false });
        var screen = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 0.8), M.tvScreen);
        screen.rotation.y = Math.PI / 2; screen.position.set(-3.684, F + 1.35, 1.18); n.add(screen);
        var tvGlow = new THREE.PointLight(0x9cc7ff, 0, 3.2, 2); tvGlow.position.set(-3.3, F + 1.35, 1.18); n.add(tvGlow);
        devices.tv = { screen: screen, canvas: tvCanvas, tex: tvTex, onMat: tvOnMat, offMat: M.tvScreen, glow: tvGlow, on: false, t0: 0, pos: new THREE.Vector3(-3.68, F + 1.35, 1.18) };
        box(0.3, 0.18, 0.5, M.ceramic, -3.56, F + 0.57, 0.5, n);
        /* tapete, sofá de canto com almofadas */
        box(2.6, 0.015, 2.2, M.rug, -2.1, F + 0.008, 1.3, n, true);
        rbox(0.95, 0.4, 2.6, 0.06, M.sofa, -0.85, F + 0.24, 1.25, n);
        rbox(0.25, 0.42, 2.6, 0.06, M.sofa, -0.45, F + 0.62, 1.25, n);
        rbox(1.6, 0.4, 0.9, 0.06, M.sofa, -1.25, F + 0.24, 2.3, n);
        [[-0.6, 0.3, M.cushionA], [-0.6, 0.85, M.cushionC], [-0.6, 1.5, M.cushionB], [-0.6, 2.05, M.cushionA]].forEach(function (c) {
            var cu = rbox(0.14, 0.38, 0.38, 0.05, c[2], c[0], F + 0.62, c[1], n); cu.rotation.z = 0.2;
        });
        /* mesa de centro redonda */
        cyl(0.48, 0.48, 0.05, M.oakSolid, -2.15, F + 0.38, 1.3, n);
        cyl(0.3, 0.34, 0.33, M.oakSolid, -2.15, F + 0.17, 1.3, n);
        box(0.3, 0.04, 0.22, M.cushionB, -2.05, F + 0.42, 1.25, n);
        /* candeeiro de arco */
        cyl(0.18, 0.18, 0.04, M.black, -0.3, F + 0.02, 2.6, n);
        var arcL = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.3, F, 2.6), new THREE.Vector3(-0.45, F + 1.85, 2.5), new THREE.Vector3(-1.0, F + 2.1, 2.35), new THREE.Vector3(-1.35, F + 1.8, 2.25)]), 30, 0.018, 6), M.brass);
        shadowy(arcL); n.add(arcL);
        var shade = sph(0.17, M.glow, -1.35, F + 1.7, 2.25, n); shade.scale.y = 0.6; shade.castShadow = false;
        /* estante na divisória e quadro elétrico fechado */
        box(0.32, 2.0, 1.2, M.oakSolid, 1.0, F + 1.0, 2.1, n);
        [0.45, 0.9, 1.35].forEach(function (y) {
            for (var k = 0; k < 5; k++) box(0.22, 0.26 + (k % 2) * 0.06, 0.08, k % 3 ? M.cushionC : M.cushionB, 0.98, F + y + 0.16, 1.65 + k * 0.1, n);
        });
        cutHide.push(box(0.5, 0.7, 0.06, M.cabinet, 0.5, F + 1.6, -0.41, n));
        plant(-3.5, 2.55, 1.15, n);
        plant(0.85, 0.0, 0.85, n);
    })(S.novo);

    /* ── quarto ── */
    var Q = room('quarto', 'Quarto', 1.26, -0.44, 3.8, 2.8, { tx: 2.55, ty: 0.6, tz: 1.1, az: -0.55, pol: 0.8, r: 8.4 });
    (function (o) {
        for (var pl = 0; pl < 5; pl++) { var plank = box(2.0, 0.06, 0.28, M.oakSolid, 2.5, F + 0.03 + pl * 0.065, 1.6 + (pl % 2) * 0.04, o); plank.rotation.y = (pl % 2 ? 0.05 : -0.04); }
        box(0.5, 0.5, 0.5, M.graphite, 3.3, F + 0.25, 0.4, o);
        box(1.0, 0.06, 0.35, M.plywood, 2.2, F + 0.6, 0.3, o);
        box(0.06, 0.6, 0.3, M.oakSolid, 1.8, F + 0.3, 0.3, o); box(0.06, 0.6, 0.3, M.oakSolid, 2.6, F + 0.3, 0.3, o);
        handSaw(o, 2.0, 1.1, 0.3); hammer(o, 2.9, 2.3, -0.6); toolbox(o, 3.2, 1.2, 1.4); drill(o, 2.4, 2.35, 0.2);
        level(o, 1.7, 2.3, 0.8); tape(o, 2.7, 0.9); paintBucket(o, 3.4, 2.4, M.paintWhite, 0);
    })(Q.obra);
    (function (n) {
        /* cama de casal com cabeceira estofada */
        rbox(0.12, 1.1, 1.9, 0.04, M.sofa, 1.33, F + 0.55, 0.95, n);
        box(2.0, 0.32, 1.8, M.walnut, 2.39, F + 0.16, 0.95, n);
        rbox(1.94, 0.24, 1.74, 0.08, M.bedding, 2.39, F + 0.44, 0.95, n);
        rbox(0.7, 0.06, 1.76, 0.03, M.throwM, 3.0, F + 0.58, 0.95, n);
        [0.5, 1.4].forEach(function (z) { var pw = rbox(0.32, 0.16, 0.62, 0.07, M.bedding, 1.62, F + 0.64, z, n); pw.rotation.z = -0.25; });
        /* mesas de cabeceira com candeeiros */
        [-0.2, 2.1].forEach(function (z) {
            box(0.42, 0.42, 0.42, M.walnut, 1.5, F + 0.21, z, n);
            box(0.42, 0.02, 0.42, M.brass, 1.5, F + 0.43, z, n);
            cyl(0.05, 0.08, 0.26, M.ceramic, 1.5, F + 0.57, z, n);
            var lshade = cyl(0.12, 0.16, 0.2, M.glow, 1.5, F + 0.78, z, n); lshade.castShadow = false;
        });
        /* roupeiro por medida */
        box(0.78, 2.2, 0.62, M.oakLight, 3.38, F + 1.1, -0.13, n);
        box(0.004, 2.1, 0.01, M.walnut, 3.38, F + 1.1, 0.185, n);
        box(0.02, 0.6, 0.03, M.brass, 3.33, F + 1.1, 0.2, n); box(0.02, 0.6, 0.03, M.brass, 3.43, F + 1.1, 0.2, n);
        /* banco aos pés da cama e tapete */
        rbox(0.4, 0.38, 1.4, 0.05, M.cushionB, 3.62, F + 0.2, 0.95, n);
        box(2.4, 0.015, 2.6, M.cushionC, 2.6, F + 0.008, 1.1, n, true);
        plant(3.55, 2.5, 0.95, n);
    })(Q.novo);


    /* redistribui as peças pelas divisões maiores: junto às paredes ficam encostadas, no meio ganham espaço */
    var tmpBox = new THREE.Box3(), tmpV = new THREE.Vector3();
    function relayout(obj, r) {
        if (obj.position.lengthSq() < 1e-8) {
            if (obj.isGroup) { obj.children.slice().forEach(function (c) { relayout(c, r); }); return; }
            if (obj.geometry) {
                obj.geometry.computeBoundingBox(); obj.geometry.boundingBox.getCenter(tmpV);
                var mc = r.map(tmpV.x, tmpV.z); obj.position.x = mc[0] - tmpV.x; obj.position.z = mc[1] - tmpV.z;
            }
            return;
        }
        var m2 = r.map(obj.position.x, obj.position.z);
        obj.position.x = m2[0]; obj.position.z = m2[1];
    }
    Object.keys(rooms).forEach(function (k) { [rooms[k].obra, rooms[k].novo].forEach(function (g) { g.children.slice().forEach(function (c) { relayout(c, rooms[k]); }); }); });
    function mapVec(r, v) { var m3 = r.map(v.x, v.z); v.x = m3[0]; v.z = m3[1]; return v; }
    mapVec(rooms.cozinha, devices.fridge.pos); mapVec(rooms.sala, devices.tv.pos);
    mapVec(rooms.banho, devices.shower.pos); mapVec(rooms.banho, devices.shower.head);

    /* luzes de cada divisão: ficam a zero até se ligar o interruptor */
    var roomLights = {
        cozinha: [[-2.2, 1.75, -1.25], [-1.0, 1.75, -1.25], [-2.0, 2.1, -2.3]],
        banho: [[2.75, 2.2, -1.7], [3.38, 1.55, -0.75]],
        sala: [[-1.35, 1.6, 2.2], [-2.0, 2.3, 1.0]],
        quarto: [[1.6, 0.9, -0.2], [1.6, 0.9, 2.1], [2.6, 2.3, 1.0]]
    };
    Object.keys(roomLights).forEach(function (k) {
        rooms[k].lights = roomLights[k].map(function (p) {
            var l = new THREE.PointLight(0xffc98a, 0, 4.2, 2);
            var lp = rooms[k].map(p[0], p[2]);
            l.position.set(lp[0], F + p[1], lp[1]);
            house.add(l);
            return l;
        });
        rooms[k].lightK = 0; rooms[k].lightOn = false;
    });
    /* guarda a posição de cada peça para as animações de entrada e saída */
    Object.keys(rooms).forEach(function (k) {
        [rooms[k].obra, rooms[k].novo].forEach(function (g) {
            g.children.forEach(function (c) { c.userData.home = c.position.clone(); c.userData.homeScale = c.scale.clone(); });
        });
        part(rooms[k].obra, 0.45, 2.4);
    });

    /* ── telhado de duas águas ── */
    var roof = new THREE.Group();
    roof.position.y = 0.24 + H;
    house.add(roof);
    var rise = 1.55, half = D / 2 + 0.35, L = Math.sqrt(half * half + rise * rise), ang = Math.atan2(rise, half);
    box(W + 0.7, 0.14, L, roofMats.tile, 0, rise / 2, half / 2, roof).rotation.x = ang;
    box(W + 0.7, 0.14, L, roofMats.tile, 0, rise / 2, -half / 2, roof).rotation.x = -ang;
    box(W + 0.8, 0.16, 0.26, roofMats.ridge, 0, rise + 0.04, 0, roof);
    var tri = new THREE.Shape();
    tri.moveTo(-D / 2, 0); tri.lineTo(D / 2, 0); tri.lineTo(0, rise - 0.08); tri.lineTo(-D / 2, 0);
    var triGeo = new THREE.ExtrudeGeometry(tri, { depth: T, bevelEnabled: false });
    [-1, 1].forEach(function (side) {
        var gable = shadowy(new THREE.Mesh(triGeo, roofMats.render));
        gable.rotation.y = Math.PI / 2;
        gable.position.set(side * (W / 2) - (side > 0 ? T : 0), 0, 0);
        roof.add(gable);
    });
    box(0.6, 1.4, 0.6, roofMats.render, -2.4 * KS, rise * 0.55, -1.1 * KS, roof);
    box(0.7, 0.1, 0.7, roofMats.stone, -2.4 * KS, rise * 0.55 + 0.72, -1.1 * KS, roof);
    part(roof, 0.36, 4.2);

    /* ═════════ animação ═════════ */
    var tweens = [];
    function tween(dur, delay, fn, done) { tweens.push({ t0: performance.now() + (delay || 0), dur: dur, fn: fn, done: done }); request(); }
    var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
    var easeBack = function (t) { var c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
    var smooth = function (a, b, t) { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };

    var shiftNow = 0, shiftNowY = 0, wide = false;
    var state = { oAz: 0, oPol: 0, oZoom: 1, wheelArmed: false, focus: null, uAz: 0, uPol: 0, uZoom: 1, panX: 0, panY: 0, dragging: false, open: 0, openTarget: 0, mx: 0, my: 0, mxT: 0, myT: 0, t0: null, intro: reduce ? 1 : 0, room: null, hover: null, cut: 0, cutT: 0 };
    var cam = { az: 0.62, pol: 1.02, r: 23, tx: 0.2, ty: 1.3, tz: 0 };
    var radiusBase = 23;

    function layoutIntro(now) {
        if (state.intro >= 1) return false;
        if (state.t0 === null) state.t0 = now;
        var el = (now - state.t0) / 1000, done = true;
        parts.forEach(function (o) {
            var k = Math.min(1, Math.max(0, (el - o.userData.delay) / 0.75));
            if (k < 1) done = false;
            o.position.y = o.userData.home.y + (1 - easeOut(k)) * o.userData.drop;
            o.visible = k > 0;
        });
        if (done) state.intro = 1;
        return !done;
    }

    function applyOpen(p) {
        var roofP = smooth(0.0, 0.55, p), wallP = smooth(0.15, 0.75, p), pinP = smooth(0.45, 0.85, p);
        if (state.intro >= 1) roof.position.y = roof.userData.home.y + roofP * 7.5;
        roof.position.z = -roofP * 2.2;
        roof.rotation.z = roofP * 0.06;
        roof.rotation.x = -roofP * 0.32;
        var fade = 1 - smooth(0.25, 0.6, p);
        Object.keys(roofMats).forEach(function (k) { roofMats[k].opacity = fade; roofMats[k].depthWrite = fade > 0.99; });
        if (state.intro >= 1) roof.visible = fade > 0.01;
        frontPivot.rotation.x = wallP * 1.5;
        rightPivot.rotation.z = -wallP * 1.5;
        var pinsOn = pinP > 0.5 && !state.room;
        if (pinsWrap) {
            pinsWrap.style.opacity = state.room ? '0' : pinP.toFixed(3);
            pinsWrap.classList.toggle('is-live', pinsOn);
        }
        stage.classList.toggle('is-open', pinP > 0.5);
        if (hero) hero.classList.toggle('house-open', pinP > 0.5);
        return pinP;
    }

    /* ── telemóvel/tablet: enquadrar a divisão (ou a casa) no espaço que fica mesmo visível ── */
    var UPV = new THREE.Vector3(0, 1, 0), fv = { dir: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3(), d: new THREE.Vector3(), w: new THREE.Vector3() };
    var region = { top: 0, bottom: 1, dirty: true };
    function markRegion() { region.dirty = true; request(); }
    function measureRegion() {
        region.dirty = false;
        var sr = stage.getBoundingClientRect(), top = 0, bot = size.h;
        var nav = document.querySelector('.nav');
        if (nav && !state.room) top = Math.max(top, nav.getBoundingClientRect().bottom - sr.top);
        if (state.room) {
            if (panel) { var pr = panel.getBoundingClientRect(); if (pr.height && pr.top - sr.top > size.h * 0.3) bot = Math.min(bot, pr.top - sr.top); }
        } else {
            var ctrl = stage.querySelector('.house-ctrl');
            if (ctrl && ctrl.offsetParent) top = Math.max(top, ctrl.getBoundingClientRect().bottom - sr.top);
            bot -= 58; /* botões redondos no fundo (paletas, assistente) */
        }
        top += 6; bot -= 6;
        if (bot - top < size.h * 0.35) { top = 0; bot = size.h; }
        region.top = top; region.bottom = bot;
    }
    function boxCorners(x0, x1, y0, y1, z0, z1) {
        var out = [];
        house.updateMatrixWorld(true);
        [x0, x1].forEach(function (x) { [y0, y1].forEach(function (y) { [z0, z1].forEach(function (z) { out.push(house.localToWorld(new THREE.Vector3(x, y, z))); }); }); });
        return out;
    }
    function fitRadius(corners, tgt, az, pol, margin) {
        var dir = fv.dir.set(Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az));
        var right = fv.right.crossVectors(fv.w.copy(dir).negate(), UPV).normalize();
        var up = fv.up.crossVectors(right, fv.w.copy(dir).negate());
        var t = Math.tan(camera.fov * Math.PI / 360);
        var th = t * camera.aspect * margin, tv = t * ((region.bottom - region.top) / size.h) * margin;
        var r = 0;
        corners.forEach(function (c) {
            var d = fv.d.subVectors(c, tgt), along = d.dot(dir);
            r = Math.max(r, Math.abs(d.dot(right)) / th + along, Math.abs(d.dot(up)) / tv + along);
        });
        return r;
    }
    var fitCache = {};
    function roomFit(key) {
        if (fitCache[key]) return fitCache[key];
        var r = rooms[key], c = boxCorners(r.x0, r.x1, F, F + 1.7, r.z0, r.z1), tgt = new THREE.Vector3();
        c.forEach(function (v) { tgt.add(v); }); tgt.multiplyScalar(1 / c.length); tgt.y = house.localToWorld(new THREE.Vector3(0, F + 0.5, 0)).y;
        return (fitCache[key] = { c: c, t: tgt });
    }
    function houseFit(open) {
        var k = open ? 'houseOpen' : 'houseShut';
        if (fitCache[k]) return fitCache[k];
        var x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        Object.keys(rooms).forEach(function (n) { var r = rooms[n]; x0 = Math.min(x0, r.x0); x1 = Math.max(x1, r.x1); z0 = Math.min(z0, r.z0); z1 = Math.max(z1, r.z1); });
        var pad = 0.35, c = boxCorners(x0 - pad, x1 + pad, 0, open ? F + 1.4 : F + H + 1.9, z0 - pad, z1 + pad), tgt = new THREE.Vector3();
        c.forEach(function (v) { tgt.add(v); }); tgt.multiplyScalar(1 / c.length);
        return (fitCache[k] = { c: c, t: tgt });
    }

    /* deslocar a vista (arrastar para cima/baixo dentro de uma divisão) */
    var pv = { dir: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3() };
    function withPan(o) {
        if (!state.panX && !state.panY) return o;
        var dir = pv.dir.set(Math.sin(o.pol) * Math.sin(o.az), Math.cos(o.pol), Math.sin(o.pol) * Math.cos(o.az));
        var right = pv.right.crossVectors(pv.up.copy(dir).negate(), UPV).normalize();
        var up = pv.up.crossVectors(right, pv.dir.clone().negate());
        o.tx += right.x * state.panX + up.x * state.panY;
        o.ty += right.y * state.panX + up.y * state.panY;
        o.tz += right.z * state.panX + up.z * state.panY;
        return o;
    }
    function desiredCam(p) {
        if (state.room) return withPan(desiredCamBase(p));
        return desiredCamBase(p);
    }
    function desiredCamBase(p) {
        if (!wide) {
            if (region.dirty) measureRegion();
            if (state.room && !state.focus) {
                var v0 = rooms[state.room].view, f = roomFit(state.room);
                var pol0 = Math.min(1.42, Math.max(0.18, v0.pol + state.uPol));
                return { az: v0.az + state.uAz, pol: pol0, r: fitRadius(f.c, f.t, v0.az, v0.pol, 0.94) * state.uZoom, tx: f.t.x, ty: f.t.y, tz: f.t.z };
            }
            if (!state.room) {
                var az = 0.62 + p * 0.12, pl = 1.02 - p * 0.22, hs = houseFit(false), ho = houseFit(true);
                var rr = fitRadius(hs.c, hs.t, az, pl, 0.95) * (1 - p) + fitRadius(ho.c, ho.t, az, pl, 0.95) * p;
                return { az: az + state.oAz + state.mx * 0.12, pol: Math.min(1.45, Math.max(0.3, pl + state.my * 0.05 + state.oPol)), r: rr * state.oZoom,
                    tx: hs.t.x * (1 - p) + ho.t.x * p, ty: hs.t.y * (1 - p) + ho.t.y * p, tz: hs.t.z * (1 - p) + ho.t.z * p };
            }
        }
        if (state.room) {
            var v = state.focus || rooms[state.room].view, narrow = camera.aspect < 1 ? (state.focus ? 1.35 : 1.8) : (state.focus ? 1 : 1.3);
            var pol = Math.min(1.42, Math.max(0.18, v.pol + state.uPol));
            return { az: v.az + state.uAz, pol: pol, r: v.r * narrow * state.uZoom, tx: v.tx, ty: v.ty, tz: v.tz };
        }
        var opol = Math.min(1.45, Math.max(0.3, 1.02 - p * 0.22 + state.my * 0.05 + state.oPol));
        return { az: 0.62 + state.oAz + state.mx * 0.12 + p * 0.12, pol: opol, r: radiusBase * state.oZoom, tx: 0.26, ty: 1.3, tz: 0 };
    }
    function placeCamera() {
        camera.position.set(
            cam.tx + cam.r * Math.sin(cam.pol) * Math.sin(cam.az),
            cam.ty + cam.r * Math.cos(cam.pol),
            cam.tz + cam.r * Math.sin(cam.pol) * Math.cos(cam.az)
        );
        camera.lookAt(cam.tx, cam.ty, cam.tz);
    }

    var size = { w: 1, h: 1 }, v3 = new THREE.Vector3();
    var pinEls = pinsWrap ? Array.prototype.slice.call(pinsWrap.querySelectorAll('[data-room]')) : [];
    function placePins(pinP) {
        if (!pinsWrap || pinP <= 0.01 || state.room) return;
        pinEls.forEach(function (el) {
            var r = rooms[el.getAttribute('data-room')];
            v3.copy(r.center); house.localToWorld(v3); v3.project(camera);
            el.style.transform = 'translate(' + ((v3.x * 0.5 + 0.5) * size.w).toFixed(1) + 'px,' + ((-v3.y * 0.5 + 0.5) * size.h).toFixed(1) + 'px)';
        });
    }

    function resize() {
        var r = stage.getBoundingClientRect();
        size.w = Math.max(1, r.width); size.h = Math.max(1, r.height);
        renderer.setSize(size.w, size.h, false);
        camera.aspect = size.w / size.h;
        wide = window.innerWidth > 900;
        radiusBase = !wide ? (camera.aspect < 0.9 ? 33 : camera.aspect < 1.2 ? 29 : 27) : (camera.aspect > 1.7 ? 26.5 : 29);
        camera.updateProjectionMatrix();
        markRegion();
        request();
    }

    /* ── transformar uma divisão: a obra sai, entra a versão remodelada ── */
    function swapRoom(r, toNovo) {
        var outG = toNovo ? r.obra : r.novo, inG = toNovo ? r.novo : r.obra;
        r.done = toNovo;
        var outKids = outG.children, inKids = inG.children;
        var outDur = reduce ? 1 : 320, step = reduce ? 0 : 22;
        outKids.forEach(function (c, i) {
            tween(outDur, i * step * 0.6, function (k) {
                var e = easeOut(k);
                c.scale.copy(c.userData.homeScale).multiplyScalar(Math.max(0.001, 1 - e));
                c.position.y = c.userData.home.y - e * 0.25;
            });
        });
        var start = reduce ? 0 : outDur + Math.min(outKids.length * step * 0.6, 260);
        tween(1, start, function () {
            outG.visible = false;
            outKids.forEach(function (c) { c.scale.copy(c.userData.homeScale); c.position.copy(c.userData.home); });
            inG.visible = true;
            inKids.forEach(function (c) { c.position.y = c.userData.home.y + 2.2; c.scale.copy(c.userData.homeScale).multiplyScalar(0.001); });
        });
        inKids.forEach(function (c, i) {
            tween(reduce ? 1 : 560, start + 10 + i * step, function (k) {
                var e = easeBack(Math.min(1, k));
                c.position.y = c.userData.home.y + (1 - Math.min(1, easeOut(k))) * 2.2;
                c.scale.copy(c.userData.homeScale).multiplyScalar(Math.max(0.001, Math.min(1.06, e)));
            }, function () { c.position.copy(c.userData.home); c.scale.copy(c.userData.homeScale); });
        });
        updatePins();
    }

    function enterRoom(key) {
        var r = rooms[key];
        if (!r || state.open < 0.45) return;
        state.room = key;
        state.uAz = 0; state.uPol = 0; state.uZoom = 1; state.panX = 0; state.panY = 0;
        state.cutT = 1;
        stage.classList.add('in-room');
        if (hero) hero.classList.add('in-room');
        if (!wide) { document.documentElement.classList.add('room-full'); if (panel) { panel.classList.remove('is-min'); var mb = panel.querySelector('[data-min]'); if (mb) mb.setAttribute('aria-expanded', 'true'); } }
        resize(); fitCache = {};
        Object.keys(rooms).forEach(function (k) { var o = rooms[k]; var show = k === key; o.obra.visible = show ? o.obra.visible : false; o.novo.visible = show ? o.novo.visible : false; });
        if (r.done) { allOff(); swapRoom(r, false); }
        fillPanel(r);
        setHover(null);
        markRegion(); setTimeout(markRegion, 120); setTimeout(markRegion, 480);
        request();
    }
    function exitRoom() {
        if (!state.room) return;
        allOff();
        state.room = null;
        state.uAz = 0; state.uPol = 0; state.uZoom = 1; state.panX = 0; state.panY = 0;
        state.cutT = 0;
        stage.classList.remove('in-room');
        if (hero) hero.classList.remove('in-room');
        document.documentElement.classList.remove('room-full');
        resize(); fitCache = {};
        Object.keys(rooms).forEach(function (k) { var o = rooms[k]; o.obra.visible = !o.done; o.novo.visible = o.done; });
        if (panel) panel.setAttribute('aria-hidden', 'true');
        var focusPin = pinsWrap && pinsWrap.querySelector('[data-room]');
        markRegion(); setTimeout(markRegion, 480);
        request();
        return focusPin;
    }

    /* ── painel da divisão ── */
    var info = {
        cozinha: { t: 'Cozinha remodelada', d: 'Móveis lacados, bancada e ilha em pedra, forno e frigorífico encastrados, placa de indução e iluminação suspensa.', w: ['Alvenaria', 'Canalização', 'Eletricidade', 'Carpintaria'], s: 'Cozinha' },
        banho: { t: 'Casa de banho remodelada', d: 'Banheira de hidromassagem, duche com chuveiro de teto, sanita suspensa, móvel com lavatório e espelho com luz.', w: ['Canalização', 'Revestimentos', 'Eletricidade'], s: 'Casa de banho' },
        sala: { t: 'Sala remodelada', d: 'Painel ripado em madeira, móvel de TV, sofá de canto, iluminação nova e quadro elétrico refeito.', w: ['Pintura', 'Eletricidade', 'Carpintaria'], s: 'Remodelação geral' },
        quarto: { t: 'Quarto remodelado', d: 'Cama de casal com cabeceira, mesas de cabeceira com candeeiros e roupeiro por medida.', w: ['Carpintaria', 'Pintura', 'Eletricidade'], s: 'Carpintaria' }
    };
    window.__eajRoomInfo = info;
    function fillPanel(r) {
        if (!panel) return;
        var base = info[r.key], o = (window.__eajCMS && window.__eajCMS.rooms && window.__eajCMS.rooms[r.key]) || {};
        var i = { t: o.t || base.t, d: o.d || base.d, w: (o.w && o.w.length) ? o.w : base.w, s: base.s };
        panel.querySelector('[data-p="title"]').textContent = i.t;
        panel.querySelector('[data-p="desc"]').textContent = i.d;
        var ul = panel.querySelector('[data-p="works"]'); ul.innerHTML = '';
        i.w.forEach(function (w) { var li = document.createElement('li'); li.textContent = w; ul.appendChild(li); });
        panel.querySelector('[data-p="quote"]').setAttribute('data-service', i.s);
        setPhase(r.done);
        renderSwitches();
        panel.setAttribute('aria-hidden', 'false');
    }
    function setPhase(isNovo) {
        if (!panel) return;
        var cr = state.room && rooms[state.room], ti = cr && info[cr.key];
        if (ti) panel.querySelector('[data-p="title"]').textContent = isNovo ? ti.t : cr.name + ' em obra';
        panel.querySelectorAll('[data-phase]').forEach(function (b) {
            var on = (b.getAttribute('data-phase') === 'depois') === isNovo;
            b.classList.toggle('is-on', on);
            b.setAttribute('aria-pressed', String(on));
        });
    }
    if (panel) {
        panel.addEventListener('click', function (e) {
            var b = e.target.closest('button, a');
            if (!b || !state.room) return;
            var r = rooms[state.room];
            if (b.hasAttribute('data-phase')) {
                var wantNovo = b.getAttribute('data-phase') === 'depois';
                if (!wantNovo) allOff();
                if (wantNovo !== r.done) swapRoom(r, wantNovo);
                setPhase(wantNovo);
                renderSwitches();
            } else if (b.hasAttribute('data-min')) {
                var mini = panel.classList.toggle('is-min');
                b.setAttribute('aria-expanded', String(!mini));
                b.setAttribute('aria-label', mini ? 'Abrir painel' : 'Recolher painel');
                markRegion();
            } else if (b.hasAttribute('data-back')) {
                var f = exitRoom();
                var pin = pinsWrap && pinsWrap.querySelector('[data-room="' + r.key + '"]');
                if (pin) setTimeout(function () { pin.focus({ preventScroll: true }); }, 50);
            } else if (b.hasAttribute('data-service')) {
                var sel = document.getElementById('f-serv');
                if (sel) sel.value = b.getAttribute('data-service');
            }
        });
    }

    function updatePins() {
        pinEls.forEach(function (el) { var r = rooms[el.getAttribute('data-room')]; el.classList.toggle('is-done', r.done); });
    }


    /* ═════════ interruptores: luz, frigorífico, televisão, chuveiro ═════════ */
    var night = 0, nightT = 0;
    var FOCUS = {
        fridge: { tx: 1.06, ty: F + 1.1, tz: -2.15, az: 0.12, pol: 1.18, r: 4.8 },
        tv: { tx: -3.5, ty: F + 1.3, tz: 1.18, az: 1.45, pol: 1.36, r: 4.2 },
        shower: { tx: 2.2, ty: F + 1.05, tz: -2.25, az: 0.3, pol: 1.08, r: 4.4 }
    };
    [['fridge', 'cozinha'], ['tv', 'sala'], ['shower', 'banho']].forEach(function (p) { var f = FOCUS[p[0]], mm = rooms[p[1]].map(f.tx, f.tz); f.tx = mm[0]; f.tz = mm[1]; });
    var SWITCHES = {
        cozinha: ['light', 'fridge'], banho: ['light', 'shower'], sala: ['light', 'tv'], quarto: ['light']
    };
    var SW = {
        light: { label: 'Luz', on: 'Acesa', off: 'Apagada', icon: 'i-bulb' },
        fridge: { label: 'Frigorífico', on: 'Aberto', off: 'Fechado', icon: 'i-fridge' },
        tv: { label: 'Televisão', on: 'Ligada, com som', off: 'Desligada', icon: 'i-tv' },
        shower: { label: 'Chuveiro', on: 'A correr água', off: 'Fechado', icon: 'i-shower' }
    };
    var swState = { light: false, fridge: false, tv: false, shower: false };

    /* ── som: gerado no próprio navegador, sem ficheiros ── */
    var audio = { ctx: null, shower: null, music: null, timers: [] };
    function ac() {
        var C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        if (!audio.ctx) audio.ctx = new C();
        if (audio.ctx.state === 'suspended') audio.ctx.resume();
        return audio.ctx;
    }
    function noiseBuffer(ctx, secs) {
        var len = ctx.sampleRate * secs, buf = ctx.createBuffer(2, len, ctx.sampleRate);
        for (var ch = 0; ch < 2; ch++) {
            var d = buf.getChannelData(ch), last = 0;
            for (var i = 0; i < len; i++) { var w = Math.random() * 2 - 1; last = last * 0.55 + w * 0.45; d[i] = last; }
        }
        return buf;
    }
    function showerSound(on) {
        var ctx = ac(); if (!ctx) return;
        if (on && !audio.shower) {
            var src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, 3); src.loop = true;
            var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 0.45;
            var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
            var g = ctx.createGain(); g.gain.value = 0;
            var lfo = ctx.createOscillator(); lfo.frequency.value = 0.35;
            var lfoG = ctx.createGain(); lfoG.gain.value = 260; lfo.connect(lfoG); lfoG.connect(bp.frequency);
            src.connect(bp); bp.connect(lp); lp.connect(g); g.connect(ctx.destination);
            /* gotas a cair no chão do duche */
            var drip = ctx.createBufferSource(); drip.buffer = noiseBuffer(ctx, 2); drip.loop = true;
            var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5200;
            var g2 = ctx.createGain(); g2.gain.value = 0.05; drip.connect(hp); hp.connect(g2); g2.connect(g);
            src.start(); drip.start(); lfo.start();
            g.gain.linearRampToValueAtTime(0.32, ctx.currentTime + 0.6);
            audio.shower = { g: g, nodes: [src, drip, lfo] };
        } else if (!on && audio.shower) {
            var sh = audio.shower; audio.shower = null;
            sh.g.gain.cancelScheduledValues(ctx.currentTime);
            sh.g.gain.setValueAtTime(sh.g.gain.value, ctx.currentTime);
            sh.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5);
            setTimeout(function () { sh.nodes.forEach(function (n) { try { n.stop(); } catch (e) {} }); }, 600);
        }
    }
    /* música de fundo do anúncio: acordes suaves e um baixo */
    function music(on) {
        var ctx = ac(); if (!ctx) return;
        if (on && !audio.music) {
            var master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
            master.gain.linearRampToValueAtTime(0.09, ctx.currentTime + 1);
            var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.connect(master);
            var chords = [[261.63, 329.63, 392.0, 493.88], [220.0, 261.63, 329.63, 392.0], [174.61, 220.0, 261.63, 329.63], [196.0, 246.94, 293.66, 392.0]];
            var bass = [65.41, 55.0, 87.31, 98.0], step = 0;
            function play() {
                var t = ctx.currentTime + 0.05, c = chords[step % 4];
                c.forEach(function (f, i) {
                    var o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
                    var e = ctx.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.16, t + 0.35); e.gain.exponentialRampToValueAtTime(0.001, t + 2.3);
                    o.connect(e); e.connect(lp); o.start(t); o.stop(t + 2.4);
                    /* arpejo leve */
                    var a = ctx.createOscillator(); a.type = 'sine'; a.frequency.value = f * 2;
                    var ae = ctx.createGain(); var at = t + i * 0.25;
                    ae.gain.setValueAtTime(0, at); ae.gain.linearRampToValueAtTime(0.06, at + 0.02); ae.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
                    a.connect(ae); ae.connect(master); a.start(at); a.stop(at + 0.55);
                });
                var b = ctx.createOscillator(); b.type = 'sine'; b.frequency.value = bass[step % 4];
                var be = ctx.createGain(); be.gain.setValueAtTime(0, t); be.gain.linearRampToValueAtTime(0.35, t + 0.05); be.gain.exponentialRampToValueAtTime(0.001, t + 1.9);
                b.connect(be); be.connect(master); b.start(t); b.stop(t + 2);
                step++;
            }
            play();
            audio.music = { master: master, timer: setInterval(play, 2000) };
        } else if (!on && audio.music) {
            var m = audio.music; audio.music = null;
            clearInterval(m.timer);
            m.master.gain.cancelScheduledValues(ctx.currentTime);
            m.master.gain.setValueAtTime(m.master.gain.value, ctx.currentTime);
            m.master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
            setTimeout(function () { try { m.master.disconnect(); } catch (e) {} }, 500);
        }
    }
    /* narração do anúncio, com a voz portuguesa do sistema quando existe */
    var LOOP = 30;
    var LINES = [
        [0.8, 'EAJ Remodelações.'],
        [5.4, 'A casa inteira, remodelada por uma só equipa.'],
        [10.5, 'Cozinhas, casas de banho, pintura e pladur, eletricidade, canalização, carpintaria e alvenaria.'],
        [17.4, 'Com sede na Batalha, fazemos obras em todo o país, e respondemos em até vinte e quatro horas.'],
        [23.2, 'Peça já o seu orçamento.']
    ];
    function voice() {
        if (!('speechSynthesis' in window)) return null;
        var vs = speechSynthesis.getVoices();
        return vs.filter(function (v) { return /^pt[-_]PT/i.test(v.lang); })[0] || vs.filter(function (v) { return /^pt/i.test(v.lang); })[0] || null;
    }
    function narrate(on) {
        audio.timers.forEach(clearTimeout); audio.timers = [];
        if ('speechSynthesis' in window) speechSynthesis.cancel();
        if (!on || !('speechSynthesis' in window)) return;
        function schedule(offset) {
            LINES.forEach(function (l) {
                audio.timers.push(setTimeout(function () {
                    var u = new SpeechSynthesisUtterance(l[1]);
                    var v = voice(); if (v) u.voice = v;
                    u.lang = v ? v.lang : 'pt-PT'; u.rate = 1; u.pitch = 1; u.volume = 1;
                    speechSynthesis.speak(u);
                }, (l[0] + offset) * 1000));
            });
            audio.timers.push(setTimeout(function () { schedule(0); }, (LOOP + offset) * 1000));
        }
        schedule(0);
    }

    /* ── anúncio desenhado no ecrã da TV ── */
    /* ── anúncio da TV: 30 s em 5 cenas, desenhado ao vivo numa textura 1280×720 ── */
    var promoImg = (function () {
        function img(src) { var i = new Image(); i.src = src; return i; }
        var names = ['cozinha', 'banho', 'pintura', 'eletrica', 'canalizacao', 'carpintaria', 'alvenaria', 'geral'];
        return {
            logo: img('assets/img/logo-eaj-claro.png'),
            icons: names.map(function (n) { return img('assets/icons/' + n + '.webp'); })
        };
    })();
    var promoDust = (function () {
        var r = rand(42), out = [];
        for (var i = 0; i < 70; i++) out.push({ x: r() * 960, y: r() * 540, s: 0.6 + r() * 2.2, v: 6 + r() * 18, p: r() * 6.28 });
        return out;
    })();
    var promoCuts = [5, 10, 17, 22.6], lastCut = -1;
    function whoosh() {
        var ctx = ac(); if (!ctx || !audio.music) return;
        var len = 0.7, buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / d.length);
        var src = ctx.createBufferSource(); src.buffer = buf;
        var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
        bp.frequency.setValueAtTime(300, ctx.currentTime); bp.frequency.exponentialRampToValueAtTime(3200, ctx.currentTime + len);
        var gn = ctx.createGain(); gn.gain.value = 0.22;
        src.connect(bp); bp.connect(gn); gn.connect(ctx.destination); src.start();
    }
    function drawPromo(t) {
        var tv = devices.tv, c = tv.canvas, g = c.getContext('2d'), W = 960, H = 540;
        var lt = t % LOOP;
        g.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        var cms = (window.__eajCMS && window.__eajCMS.contacts) || {};
        var phone = (cms.phone || '+351 911 103 256').replace(/^\+351\s*/, ''), email = cms.email || 'geral@eajremodelacoes.com';
        var ORANGE = '#ff6a00', CREAM = '#f5efe6', MUTED = '#b9aea2';
        var cl = function (k) { return Math.max(0, Math.min(1, k)); };
        var eo = function (k) { k = cl(k); return 1 - Math.pow(1 - k, 3); };
        var eb = function (k) { k = cl(k); var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
        var eio = function (k) { k = cl(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
        function serif(px) { return '400 ' + px + 'px "Instrument Serif", Georgia, serif'; }
        function sans(px, w) { return (w || 500) + ' ' + px + 'px "Instrument Sans", system-ui, sans-serif'; }
        function win(a, b, f) { return cl(Math.min((lt - a) / (f || 0.5), (b - lt) / (f || 0.5))); }
        function rr(x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }

        /* fundo: gradiente quente, luz que passeia, grelha de planta e pó no ar */
        var bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#1c1713'); bg.addColorStop(1, '#0b0908');
        g.fillStyle = bg; g.fillRect(0, 0, W, H);
        var lx = W * (0.5 + 0.38 * Math.sin(t * 0.25)), ly = H * (0.35 + 0.2 * Math.cos(t * 0.31));
        var leak = g.createRadialGradient(lx, ly, 0, lx, ly, 520); leak.addColorStop(0, 'rgba(255,106,0,0.16)'); leak.addColorStop(1, 'rgba(255,106,0,0)');
        g.fillStyle = leak; g.fillRect(0, 0, W, H);
        g.strokeStyle = 'rgba(245,239,230,0.045)'; g.lineWidth = 1;
        var off = (t * 8) % 48;
        for (var gx = -48 + off; gx < W; gx += 48) { g.beginPath(); g.moveTo(gx, 0); g.lineTo(gx, H); g.stroke(); }
        for (var gy = -48 + off; gy < H; gy += 48) { g.beginPath(); g.moveTo(0, gy); g.lineTo(W, gy); g.stroke(); }
        promoDust.forEach(function (p) {
            var y = (p.y - t * p.v) % H; if (y < 0) y += H;
            g.globalAlpha = 0.25 + 0.25 * Math.sin(t * 1.3 + p.p);
            g.fillStyle = CREAM; g.beginPath(); g.arc(p.x + Math.sin(t * 0.6 + p.p) * 8, y, p.s, 0, 6.283); g.fill();
        });
        g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'middle';
        var logo = promoImg.logo, logoOk = logo.complete && logo.naturalWidth;

        /* 1 · logótipo com brilho a passar (0–5 s) */
        var a = win(0, 5);
        if (a > 0) {
            g.globalAlpha = a;
            var k = eb((lt - 0.3) / 1.1), sc = 0.82 + 0.18 * k, lw = 300 * sc, lh = logoOk ? lw * logo.naturalHeight / logo.naturalWidth : 270 * sc;
            var lx0 = W / 2 - lw / 2, ly0 = H / 2 - lh / 2 - 34;
            /* anel de luz atrás */
            var ring = g.createRadialGradient(W / 2, ly0 + lh / 2, 10, W / 2, ly0 + lh / 2, 260);
            ring.addColorStop(0, 'rgba(255,140,40,' + (0.28 * eo(lt / 1.4)) + ')'); ring.addColorStop(1, 'rgba(255,140,40,0)');
            g.fillStyle = ring; g.fillRect(0, 0, W, H);
            g.globalAlpha = a * eo((lt - 0.2) / 0.8);
            if (logoOk) {
                g.drawImage(logo, lx0, ly0 + (1 - k) * 30, lw, lh);
                /* reflexo a atravessar o logótipo */
                var sx = -200 + ((lt - 1.4) / 1.3) * (lw + 400);
                if (lt > 1.4 && lt < 2.9) {
                    var oc = tv.shine || (tv.shine = document.createElement('canvas')); oc.width = 600; oc.height = 600;
                    var o = oc.getContext('2d'); o.clearRect(0, 0, 600, 600);
                    o.drawImage(logo, 0, 0, 600, 600 * logo.naturalHeight / logo.naturalWidth);
                    o.globalCompositeOperation = 'source-atop';
                    var sg = o.createLinearGradient(sx * 600 / lw - 80, 0, sx * 600 / lw + 80, 600);
                    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.85)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
                    o.fillStyle = sg; o.fillRect(0, 0, 600, 600);
                    g.drawImage(oc, 0, 0, 600, 600 * logo.naturalHeight / logo.naturalWidth, lx0, ly0, lw, lh);
                }
            } else { g.fillStyle = CREAM; g.font = serif(96); g.fillText('EAJ', W / 2, H / 2 - 30); }
            var k2 = eo((lt - 1.8) / 0.8);
            g.globalAlpha = a * k2; g.fillStyle = MUTED; g.font = sans(20, 500);
            g.fillText('Remodelações completas · Em todo o país', W / 2, ly0 + lh + 44 + (1 - k2) * 14);
        }

        /* 2 · frase principal, palavra a palavra, com pincelada de rolo (5–10 s) */
        a = win(5, 10);
        if (a > 0) {
            var words1 = ['A', 'casa', 'inteira,'], words2 = ['remodelada', 'por', 'uma', 'só', 'equipa'];
            g.font = serif(76); g.textAlign = 'left';
            function line(words, y, t0) {
                var total = words.reduce(function (s, w) { return s + g.measureText(w + ' ').width; }, 0), x = W / 2 - total / 2;
                words.forEach(function (w, i) {
                    var kk = eo((lt - t0 - i * 0.12) / 0.6);
                    g.save(); g.beginPath(); g.rect(x - 4, y - 52, g.measureText(w).width + 12, 104); g.clip();
                    g.globalAlpha = a; g.fillStyle = CREAM; g.fillText(w, x, y + (1 - kk) * 80);
                    g.restore();
                    x += g.measureText(w + ' ').width;
                });
            }
            /* pincelada laranja atrás da segunda linha */
            var pk = eio((lt - 6.4) / 0.9);
            if (pk > 0) {
                g.globalAlpha = a * 0.95; g.fillStyle = ORANGE;
                var px0 = 130, pw = (W - 260) * pk, py = H / 2 + 46;
                g.beginPath(); g.moveTo(px0, py - 34);
                for (var q = 0; q <= 20; q++) g.lineTo(px0 + pw * q / 20, py - 34 + Math.sin(q * 1.7) * 3);
                for (q = 20; q >= 0; q--) g.lineTo(px0 + pw * q / 20, py + 36 + Math.cos(q * 1.3) * 4);
                g.closePath(); g.fill();
                g.globalAlpha = a * 0.25; g.fillStyle = '#fff';
                for (q = 0; q < 6; q++) g.fillRect(px0, py - 26 + q * 11, pw, 1.4);
            }
            g.globalAlpha = a;
            line(words1, H / 2 - 46, 5.2);
            line(words2, H / 2 + 46, 5.6);
            g.textAlign = 'center';
        }

        /* 3 · serviços com os ícones 3D animados (10–17 s) */
        a = win(10, 17);
        if (a > 0) {
            g.globalAlpha = a;
            var zoom = 1 + (lt - 10) * 0.006;
            g.save(); g.translate(W / 2, H / 2); g.scale(zoom, zoom); g.translate(-W / 2, -H / 2);
            g.fillStyle = ORANGE; g.font = sans(18, 600); g.fillText('O QUE FAZEMOS', W / 2, 58);
            g.fillStyle = CREAM; g.font = serif(40); g.fillText('Uma equipa para a obra inteira', W / 2, 98);
            var labels = ['Cozinhas', 'Casas de banho', 'Pintura e pladur', 'Eletricidade', 'Canalização', 'Carpintaria', 'Alvenaria', 'Remodelação geral'];
            labels.forEach(function (lab, i) {
                var col = i % 4, row = Math.floor(i / 4), cw = 196, ch = 170, x = W / 2 - 2 * cw - 18 + col * (cw + 12), y = 140 + row * (ch + 14);
                var kk = eb((lt - 10.3 - i * 0.18) / 0.55);
                if (kk <= 0) return;
                g.save(); g.globalAlpha = a * cl(kk);
                g.translate(x + cw / 2, y + ch / 2); g.scale(0.85 + 0.15 * kk, 0.85 + 0.15 * kk); g.translate(-cw / 2, -ch / 2);
                rr(0, 0, cw, ch, 16); g.fillStyle = 'rgba(245,239,230,0.06)'; g.fill();
                g.strokeStyle = 'rgba(245,239,230,0.12)'; g.lineWidth = 1; g.stroke();
                var ic = promoImg.icons[i];
                if (ic.complete && ic.naturalWidth) {
                    var fw = ic.naturalWidth / 24, fr = Math.floor(((lt - 10.3 - i * 0.18) * 20) % 24 + 24) % 24;
                    g.drawImage(ic, fr * fw, 0, fw, ic.naturalHeight, cw / 2 - 50, 14, 100, 100);
                }
                g.fillStyle = CREAM; g.font = sans(17, 500); g.fillText(lab, cw / 2, ch - 26);
                g.restore();
            });
            g.restore();
        }

        /* 4 · em todo o país: mapa de Portugal com a sede na Batalha (17–22.6 s) */
        a = win(17, 22.6);
        if (a > 0) {
            g.globalAlpha = a;
            var PT = [[-8.87, 41.87], [-8.2, 42.15], [-6.95, 41.95], [-6.2, 41.6], [-6.85, 41.0], [-6.95, 40.25], [-7.0, 39.65], [-7.55, 39.65], [-7.0, 39.0], [-7.25, 38.2], [-7.0, 38.0], [-7.5, 37.55], [-7.4, 37.18], [-8.0, 37.0], [-8.6, 37.1], [-8.95, 37.0], [-8.8, 37.9], [-8.75, 38.5], [-9.2, 38.42], [-9.5, 38.75], [-9.3, 39.3], [-8.9, 40.1], [-8.65, 40.7], [-8.85, 41.5]];
            var mx0 = 300, my0 = 520, sc = 78;
            var P = function (lo, la) { return [mx0 + (lo + 7.85) * sc * 0.77, my0 - (la - 37.0) * sc * 0.9]; };
            var drawK = eio((lt - 17.2) / 1.3);
            g.beginPath();
            PT.forEach(function (q, i) { var pp = P(q[0], q[1]); if (i) g.lineTo(pp[0], pp[1]); else g.moveTo(pp[0], pp[1]); });
            g.closePath();
            g.fillStyle = 'rgba(255,106,0,' + (0.1 * drawK) + ')'; g.fill();
            g.setLineDash([2000]); g.lineDashOffset = 2000 * (1 - drawK);
            g.strokeStyle = 'rgba(245,239,230,0.75)'; g.lineWidth = 2.5; g.stroke(); g.setLineDash([]);
            var CIT = [['Braga', -8.42, 41.55], ['Porto', -8.61, 41.15], ['Coimbra', -8.43, 40.2], ['Batalha', -8.82, 39.66, 1], ['Lisboa', -9.14, 38.72], ['Évora', -7.91, 38.57], ['Faro', -7.93, 37.02]];
            var hq = P(-8.82, 39.66);
            CIT.forEach(function (c0, i) {
                var kk = eb((lt - 18.0 - i * 0.22) / 0.55); if (kk <= 0) return;
                var pp = P(c0[1], c0[2]);
                if (!c0[3]) {
                    g.globalAlpha = a * 0.6 * cl(kk); g.setLineDash([5, 7]); g.lineDashOffset = -lt * 24; g.strokeStyle = ORANGE; g.lineWidth = 1.6;
                    g.beginPath(); g.moveTo(hq[0], hq[1]); g.lineTo(pp[0], pp[1]); g.stroke(); g.setLineDash([]);
                }
                var big = !!c0[3], r = big ? 13 : 8, py = pp[1] - (1 - kk) * 40;
                if (big) { var pulse = (lt * 0.8) % 1; g.globalAlpha = a * (1 - pulse) * 0.7; g.strokeStyle = ORANGE; g.lineWidth = 2; g.beginPath(); g.arc(pp[0], pp[1], 8 + pulse * 30, 0, 6.283); g.stroke(); }
                g.globalAlpha = a * cl(kk); g.fillStyle = big ? ORANGE : CREAM;
                g.beginPath(); g.arc(pp[0], py - r * 1.6, r, Math.PI * 0.8, Math.PI * 2.2); g.lineTo(pp[0], py); g.closePath(); g.fill();
                g.fillStyle = '#1c1713'; g.beginPath(); g.arc(pp[0], py - r * 1.6, r * 0.4, 0, 6.283); g.fill();
                g.textAlign = 'left'; g.fillStyle = big ? ORANGE : CREAM; g.font = big ? sans(17, 700) : sans(15, 500);
                g.fillText(big ? c0[0] + ' · sede' : c0[0], pp[0] + r + 6, py - r * 1.4);
                g.textAlign = 'center';
            });
            var k4 = eo((lt - 18.6) / 0.7);
            g.globalAlpha = a * k4; g.textAlign = 'left';
            g.fillStyle = ORANGE; g.font = sans(18, 600); g.fillText('ONDE TRABALHAMOS', 560, 200 + (1 - k4) * 16);
            g.fillStyle = CREAM; g.font = serif(56); g.fillText('Em todo o país', 560, 255 + (1 - k4) * 16);
            g.font = serif(30); g.fillStyle = MUTED; g.fillText('do Minho ao Algarve', 560, 300 + (1 - k4) * 16);
            var k5b = eo((lt - 19.4) / 0.7); g.globalAlpha = a * k5b;
            g.fillStyle = CREAM; g.font = sans(19, 500); g.fillText('Sede na Batalha · resposta em até 24 horas', 560, 360);
            g.textAlign = 'center';
        }

        /* 5 · cartão final com contactos (22.6–30 s) */
        a = win(22.6, 30, 0.6);
        if (a > 0) {
            g.globalAlpha = a;
            if (logoOk) { var lw2 = 150, lh2 = lw2 * logo.naturalHeight / logo.naturalWidth, k5 = eb((lt - 22.8) / 0.7); g.globalAlpha = a * cl(k5); g.drawImage(logo, W / 2 - lw2 / 2, 40 + (1 - k5) * 20, lw2, lh2); }
            var k6 = eo((lt - 23.3) / 0.6);
            g.globalAlpha = a * k6; g.fillStyle = MUTED; g.font = sans(22, 500); g.fillText('Peça o seu orçamento', W / 2, 250);
            var k7 = eb((lt - 23.7) / 0.7);
            g.globalAlpha = a * cl(k7); g.fillStyle = ORANGE; g.font = serif(104);
            g.save(); g.translate(W / 2, 330); g.scale(0.9 + 0.1 * k7, 0.9 + 0.1 * k7); g.fillText(phone, 0, 0); g.restore();
            var pulse2 = (lt * 0.9) % 1;
            g.globalAlpha = a * (1 - pulse2) * 0.35; g.strokeStyle = ORANGE; g.lineWidth = 2;
            rr(W / 2 - 270 - pulse2 * 20, 272 - pulse2 * 12, 540 + pulse2 * 40, 116 + pulse2 * 24, 58); g.stroke();
            var k8 = eo((lt - 24.4) / 0.6);
            g.globalAlpha = a * k8; g.fillStyle = CREAM; g.font = sans(24, 500); g.fillText(email, W / 2, 430);
            g.fillStyle = MUTED; g.font = sans(18, 500); g.fillText('Sede na Batalha · Obras em todo o país', W / 2, 468);
        }

        /* transição: passagem de rolo laranja entre cenas */
        promoCuts.forEach(function (ct, i) {
            var k = (lt - (ct - 0.45)) / 0.9;
            if (k > 0 && k < 1) {
                var x = -260 + eio(k) * (W + 520);
                g.globalAlpha = 1; g.fillStyle = ORANGE;
                g.beginPath(); g.moveTo(x - 220, 0); g.lineTo(x + 40, 0); g.lineTo(x - 20, H); g.lineTo(x - 280, H); g.closePath(); g.fill();
                g.fillStyle = 'rgba(255,255,255,0.18)'; for (var q = 0; q < 9; q++) g.fillRect(x - 280, q * 60 + 8, 320, 2);
                if (lastCut !== i && Math.abs(k - 0.2) < 0.2) { lastCut = i; whoosh(); }
            }
        });
        if (lt < 1) lastCut = -1;

        /* vinheta, marca d'água e barra de progresso */
        g.globalAlpha = 1;
        var vg = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
        g.fillStyle = vg; g.fillRect(0, 0, W, H);
        if (lt > 5 && lt < 22.6 && logoOk) { g.globalAlpha = 0.7; g.drawImage(logo, 22, 18, 64, 64 * logo.naturalHeight / logo.naturalWidth); }
        g.globalAlpha = 1; g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(0, H - 4, W, 4);
        g.fillStyle = ORANGE; g.fillRect(0, H - 4, W * (lt / LOOP), 4);
        g.setTransform(1, 0, 0, 1, 0, 0);
        tv.tex.needsUpdate = true;
    }

    /* ── ligar e desligar ── */
    function setSwitch(id, on) {
        swState[id] = on;
        var r = state.room && rooms[state.room];
        if (id === 'light') { if (r) r.lightOn = on; nightT = on ? 1 : 0; }
        if (id === 'fridge') { devices.fridge.target = on ? 1 : 0; state.focus = on ? FOCUS.fridge : null; }
        if (id === 'tv') {
            var tv = devices.tv; tv.on = on;
            tv.screen.material = on ? tv.onMat : tv.offMat;
            if (on) { tv.t0 = performance.now(); drawPromo(0); }
            music(on); narrate(on);
            state.focus = on ? FOCUS.tv : null;
        }
        if (id === 'shower') { devices.shower.on = on; devices.shower.group.visible = on; showerSound(on); state.focus = on ? FOCUS.shower : null; }
        if (on && id !== 'light') { state.uAz = 0; state.uPol = 0; state.uZoom = 1; state.panX = 0; state.panY = 0; }
        if (!on && (id === 'fridge' || id === 'tv' || id === 'shower')) { state.uAz = 0; state.uPol = 0; state.uZoom = 1; state.panX = 0; state.panY = 0; }
        renderSwitches();
        request();
    }
    function allOff() {
        ['fridge', 'tv', 'shower', 'light'].forEach(function (id) { if (swState[id]) setSwitch(id, false); });
        state.focus = null;
    }
    function renderSwitches() {
        if (!panel) return;
        var box_ = panel.querySelector('[data-p="switches"]');
        if (!box_ || !state.room) return;
        var r = rooms[state.room], disabled = !r.done;
        box_.innerHTML = SWITCHES[state.room].map(function (id) {
            var d = SW[id], on = swState[id];
            return '<button type="button" class="switch' + (on ? ' is-on' : '') + '" role="switch" aria-checked="' + on + '" data-switch="' + id + '"' + (disabled ? ' disabled' : '') + '>' +
                '<span class="sw-ico"><svg class="ico"><use href="#' + d.icon + '" /></svg></span>' +
                '<span class="sw-text"><b>' + d.label + '</b><small>' + (disabled ? 'Só na versão remodelada' : (on ? d.on : d.off)) + '</small></span>' +
                '<span class="sw-track" aria-hidden="true"><i></i></span></button>';
        }).join('');
    }
    if (panel) {
        panel.addEventListener('click', function (e) {
            var b = e.target.closest('[data-switch]');
            if (!b || b.disabled || !state.room) return;
            var id = b.getAttribute('data-switch');
            setSwitch(id, !swState[id]);
        });
    }
    function updateDevices(dt, now) {
        var busy = false;
        var nk = reduce ? 1 : 1 - Math.exp(-dt * 4);
        night += (nightT - night) * nk;
        if (Math.abs(nightT - night) > 0.002) busy = true;
        sun.intensity = 1.55 * (1 - 0.88 * night);
        hemi.intensity = 0.85 * (1 - 0.72 * night);
        hemi.color.setRGB(1 - 0.5 * night, 0.96 - 0.4 * night, 0.92 - 0.2 * night);
        fill.intensity = 0.35 * (1 - 0.6 * night);
        M.glow.emissiveIntensity = 0.35 + night * 2.6;
        M.led.emissiveIntensity = 0.6 + night * 2.2;
        stage.classList.toggle('is-night', nightT > 0.5);
        Object.keys(rooms).forEach(function (k) {
            var r = rooms[k], want = r.lightOn && state.room === k ? 1 : 0;
            r.lightK += (want - r.lightK) * nk;
            if (Math.abs(want - r.lightK) > 0.002) busy = true;
            r.lights.forEach(function (l) { l.intensity = r.lightK * 1.8; });
        });
        var f = devices.fridge;
        if (f) {
            f.k += (f.target - f.k) * (reduce ? 1 : 1 - Math.exp(-dt * 5));
            if (Math.abs(f.target - f.k) > 0.002) busy = true;
            var eased = f.k * f.k * (3 - 2 * f.k);
            f.doorL.rotation.y = -eased * 1.48;
            f.doorR.rotation.y = eased * 1.48;
            f.light.intensity = eased * 1.4;
            M.fridgeIn.emissiveIntensity = eased * 0.45;
        }
        var tv = devices.tv;
        if (tv && tv.on) {
            drawPromo((now - tv.t0) / 1000);
            tv.glow.intensity = 0.9 + Math.sin(now / 300) * 0.15;
            busy = true;
        } else if (tv) tv.glow.intensity = 0;
        var sh = devices.shower;
        if (sh && sh.on) {
            var t = now / 1000, fallH = sh.head.y - (F + 0.08);
            sh.drops.forEach(function (d) {
                var k = (t * 1.6 + d.userData.seed) % 1;
                d.position.y = sh.head.y - 0.06 - k * fallH;
                d.scale.y = 0.6 + k * 1.2;
            });
            sh.splash.forEach(function (sp, i) {
                var k = (t * 2.4 + sp.userData.seed) % 1, ang = sp.userData.seed * Math.PI * 2;
                sp.position.set(sh.pos.x + Math.cos(ang) * (0.05 + k * 0.18), F + 0.06 + Math.sin(k * Math.PI) * 0.12, sh.pos.z + Math.sin(ang) * (0.05 + k * 0.18));
                sp.scale.setScalar(1 - k * 0.7);
            });
            busy = true;
        }
        return busy;
    }
    /* ── clique e passagem do rato nas divisões ── */
    var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    var hits = Object.keys(rooms).map(function (k) { return rooms[k].hit; });
    function pick(e) {
        var r = canvas.getBoundingClientRect();
        ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        var h = ray.intersectObjects(hits, false)[0];
        return h ? h.object.userData.room : null;
    }
    function setHover(key) {
        if (state.hover === key) return;
        if (state.hover) rooms[state.hover].hit.material.opacity = 0;
        state.hover = key;
        if (key) rooms[key].hit.material.opacity = 0.16;
        canvas.style.cursor = key ? 'pointer' : '';
        pinEls.forEach(function (el) { el.classList.toggle('is-hover', el.getAttribute('data-room') === key); });
        request();
    }
    canvas.addEventListener('pointermove', function (e) {
        if (state.room || state.open < 0.45 || e.pointerType !== 'mouse' || state.dragging) { if (!state.room) setHover(null); return; }
        setHover(pick(e));
    });
    canvas.addEventListener('pointerleave', function () { setHover(null); });
    canvas.addEventListener('click', function (e) {
        if (state.room || state.open < 0.45 || moved > 6) return;
        var k = pick(e);
        if (k) enterRoom(k);
    });
    pinEls.forEach(function (el) {
        el.addEventListener('click', function () { enterRoom(el.getAttribute('data-room')); });
        el.addEventListener('mouseenter', function () { setHover(el.getAttribute('data-room')); });
        el.addEventListener('mouseleave', function () { setHover(null); });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && state.room) exitRoom(); });

    /* ── rodar e aproximar: na vista geral e dentro de uma divisão ── */
    var ptrs = {}, lastPinch = 0, moved = 0;
    function clampZoom(z) { return Math.min(1.7, Math.max(0.42, z)); }
    function zoomBy(f) {
        if (state.room) state.uZoom = clampZoom(state.uZoom * f);
        else state.oZoom = Math.min(1.6, Math.max(0.6, state.oZoom * f));
        if (hero) hero.classList.toggle('house-zoomed', !state.room && state.oZoom < 0.88);
        stage.classList.add('was-moved');
        request();
    }
    function resetView() {
        if (state.room) { state.uAz = 0; state.uPol = 0; state.uZoom = 1; state.panX = 0; state.panY = 0; }
        else { state.oAz = 0; state.oPol = 0; state.oZoom = 1; if (hero) hero.classList.remove('house-zoomed'); }
        request();
    }
    function panBy(dx, dy) {
        var k = cam.r * 0.00078;
        state.panX = Math.min(4, Math.max(-4, state.panX - dx * k));
        state.panY = Math.min(4, Math.max(-4, state.panY + dy * k));
        stage.classList.add('was-moved');
        request();
    }
    function rotateBy(dx, dy) {
        if (state.room) {
            state.uAz -= dx * 0.006; state.uPol -= dy * 0.005;
            var v = state.focus || rooms[state.room].view;
            state.uPol = Math.min(1.42 - v.pol, Math.max(0.18 - v.pol, state.uPol));
        } else {
            state.oAz -= dx * 0.006; state.oPol -= dy * 0.004;
            state.oPol = Math.min(0.5, Math.max(-0.65, state.oPol));
        }
        stage.classList.add('was-moved');
    }
    canvas.addEventListener('pointerdown', function (e) {
        ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
        state.wheelArmed = true;
        if (e.pointerType === 'mouse' || state.room) { try { canvas.setPointerCapture(e.pointerId); } catch (er) {} }
        state.dragging = true; moved = 0;
        stage.classList.add('is-dragging');
        var ids = Object.keys(ptrs);
        if (ids.length === 2) { var a = ptrs[ids[0]], b = ptrs[ids[1]]; lastPinch = Math.hypot(a.x - b.x, a.y - b.y); }
    });
    canvas.addEventListener('pointermove', function (e) {
        if (!ptrs[e.pointerId]) return;
        var pr = ptrs[e.pointerId], dx = e.clientX - pr.x, dy = e.clientY - pr.y;
        pr.x = e.clientX; pr.y = e.clientY;
        var ids = Object.keys(ptrs);
        if (ids.length === 1) {
            moved += Math.abs(dx) + Math.abs(dy);
            if (moved > 4) {
                if (state.room && (e.pointerType !== 'mouse' || e.shiftKey || (e.buttons & 2))) { rotateBy(dx, 0); panBy(0, dy); }
                else rotateBy(dx, dy);
            }
        } else if (ids.length === 2) {
            var a = ptrs[ids[0]], b = ptrs[ids[1]], dist = Math.hypot(a.x - b.x, a.y - b.y);
            if (lastPinch) zoomBy(lastPinch / dist);
            lastPinch = dist; moved += 10;
        }
        request();
    });
    function endPtr(e) {
        delete ptrs[e.pointerId];
        if (!Object.keys(ptrs).length) { state.dragging = false; stage.classList.remove('is-dragging'); lastPinch = 0; }
    }
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { canvas.addEventListener(n, endPtr); });
    canvas.addEventListener('pointerleave', function () { state.wheelArmed = false; });
    /* roda: dentro de uma divisão aproxima sempre; na vista geral só com Ctrl (ou pinça no trackpad)
       ou depois de clicar na casa, para não impedir o scroll da página */
    canvas.addEventListener('wheel', function (e) {
        if (!state.room && !e.ctrlKey && !state.wheelArmed) return;
        e.preventDefault();
        zoomBy(Math.exp(e.deltaY * (e.ctrlKey ? 0.006 : 0.0012)));
    }, { passive: false });
    var ctrl = stage.querySelector('.house-ctrl');
    if (ctrl) ctrl.addEventListener('click', function (e) {
        var z = e.target.closest('[data-oz]');
        if (!z) return;
        var k = z.getAttribute('data-oz');
        if (k === 'in') zoomBy(0.8); else if (k === 'out') zoomBy(1.25); else resetView();
    });
    canvas.addEventListener('dblclick', resetView);
    canvas.addEventListener('contextmenu', function (e) { if (state.room) e.preventDefault(); });
    if (panel) {
        panel.addEventListener('click', function (e) {
            var pb = e.target.closest('[data-pan]');
            if (pb) { panBy(0, pb.getAttribute('data-pan') === 'up' ? -80 : 80); return; }
            var z = e.target.closest('[data-zoom]');
            if (!z) return;
            var k = z.getAttribute('data-zoom');
            if (k === 'in') zoomBy(0.8); else if (k === 'out') zoomBy(1.25); else resetView();
        });
    }
    /* setas do teclado quando o foco está na cena */
    canvas.setAttribute('tabindex', '0');
    canvas.addEventListener('keydown', function (e) {
        if (!state.room) {
            var u2 = true;
            if (e.key === 'ArrowLeft') rotateBy(-20, 0); else if (e.key === 'ArrowRight') rotateBy(20, 0);
            else if (e.key === 'ArrowUp') rotateBy(0, -16); else if (e.key === 'ArrowDown') rotateBy(0, 16);
            else if (e.key === '+' || e.key === '=') zoomBy(0.85); else if (e.key === '-') zoomBy(1.18); else u2 = false;
            if (u2) { e.preventDefault(); request(); }
            return;
        }
        var used = true;
        if (e.key === 'ArrowLeft') state.uAz += 0.12;
        else if (e.key === 'ArrowRight') state.uAz -= 0.12;
        else if (e.key === 'ArrowUp') state.uPol = Math.max(0.18 - rooms[state.room].view.pol, state.uPol - 0.08);
        else if (e.key === 'ArrowDown') state.uPol = Math.min(1.42 - rooms[state.room].view.pol, state.uPol + 0.08);
        else if (e.key === '+' || e.key === '=') zoomBy(0.85);
        else if (e.key === '-') zoomBy(1.18);
        else used = false;
        if (used) { e.preventDefault(); request(); }
    });


    /* ── ciclo de desenho ── */
    var raf = 0, visible = true, last = performance.now();
    function frame(now) {
        raf = 0;
        var dt = Math.min(0.05, (now - last) / 1000); last = now;
        var animating = layoutIntro(now);

        /* tweens */
        for (var i = tweens.length - 1; i >= 0; i--) {
            var tw = tweens[i];
            if (now < tw.t0) { animating = true; continue; }
            var k = tw.dur <= 1 ? 1 : Math.min(1, (now - tw.t0) / tw.dur);
            tw.fn(k);
            if (k >= 1) { if (tw.done) tw.done(); tweens.splice(i, 1); } else animating = true;
        }

        var lerp = reduce ? 1 : 1 - Math.exp(-dt * 9);
        state.open += (state.openTarget - state.open) * lerp;
        state.mx += (state.mxT - state.mx) * (1 - Math.exp(-dt * 5));
        state.my += (state.myT - state.my) * (1 - Math.exp(-dt * 5));
        var cutGoal = state.room ? 1 : smooth(0.6, 0.95, state.open) * 0.55;
        state.cut += (cutGoal - state.cut) * (reduce ? 1 : 1 - Math.exp(-dt * 6));
        partitions.forEach(function (m) { m.scale.y = 1 - state.cut * 0.68; });
        cutHide.forEach(function (m) { m.visible = state.cut < 0.4; });

        var d = desiredCam(state.open), ck = reduce ? 1 : 1 - Math.exp(-dt * (state.room ? (state.dragging ? 14 : 3.2) : 9));
        var moving = false;
        ['az', 'pol', 'r', 'tx', 'ty', 'tz'].forEach(function (key) {
            var diff = d[key] - cam[key];
            if (Math.abs(diff) > 0.0005) moving = true;
            cam[key] += diff * ck;
        });
        moving = moving || Math.abs(state.openTarget - state.open) > 0.0005 || Math.abs(state.mxT - state.mx) > 0.0005 || Math.abs(state.myT - state.my) > 0.0005 || Math.abs((state.room ? 1 : smooth(0.6, 0.95, state.open) * 0.55) - state.cut) > 0.001;

        /* hidromassagem: bolhas a subir enquanto a casa de banho está à vista */
        var jacuzzi = state.room === 'banho' && rooms.banho.done && !reduce;
        if (jacuzzi) {
            var t = now / 1000;
            bubbles.forEach(function (b) {
                var k2 = (t * 0.6 + b.userData.seed) % 1;
                b.position.y = b.userData.home.y + k2 * 0.06;
                b.position.x = b.userData.home.x + Math.sin(t * 3 + b.userData.seed * 9) * 0.03;
                b.scale.setScalar(0.6 + Math.sin(k2 * Math.PI) * 0.6);
            });
        }

        var devBusy = updateDevices(dt, now);
        var pinP = applyOpen(state.open);
        var shiftT = wide ? size.w * (state.room ? 0.14 : 0.24) : 0;
        /* telemóvel dentro de uma divisão: a cena sobe para ficar acima do painel de baixo */
        var shiftTY = !wide ? size.h / 2 - (region.top + region.bottom) / 2 : 0;
        if (Math.abs(shiftT - shiftNow) > 0.5 || Math.abs(shiftTY - shiftNowY) > 0.5) moving = true;
        var kk = reduce ? 1 : 1 - Math.exp(-dt * 3.2);
        shiftNow += (shiftT - shiftNow) * kk;
        shiftNowY += (shiftTY - shiftNowY) * kk;
        if (Math.abs(shiftNow) > 0.5 || Math.abs(shiftNowY) > 0.5) camera.setViewOffset(size.w, size.h, -shiftNow, shiftNowY, size.w, size.h); else camera.clearViewOffset();
        placeCamera();
        renderer.render(scene, camera);
        placePins(pinP);
        if ((animating || moving || jacuzzi || devBusy || tweens.length) && visible) request();
    }
    function request() { if (!raf) raf = requestAnimationFrame(frame); }

    function onScroll() {
        if (!hero) return;
        var r = hero.getBoundingClientRect();
        var range = Math.max(1, hero.offsetHeight - window.innerHeight);
        state.openTarget = Math.min(1, Math.max(0, -r.top / range));
        if (state.room && state.openTarget < 0.4) exitRoom();
        request();
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', function () { if (document.hidden) allOff(); });
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches && !reduce) {
        window.addEventListener('pointermove', function (e) {
            state.mxT = (e.clientX / window.innerWidth - 0.5) * 2;
            state.myT = (e.clientY / window.innerHeight - 0.5) * 2;
            request();
        }, { passive: true });
    }
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) request(); }).observe(stage);
    }

    parts.forEach(function (o) { if (!reduce) { o.position.y = o.userData.home.y + o.userData.drop; o.visible = false; } });
    resize();
    onScroll();
    var d0 = desiredCam(state.open); Object.keys(d0).forEach(function (k) { cam[k] = d0[k]; });
    stage.classList.add('is-ready');
    request();

    /* ── cores de tinta da fachada (paletas tradicionais portuguesas) ── */
    var FACADES = [
        { id: 'cal-anil', name: 'Cal e azul anil', wall: '#f6f3ec', trim: '#1f4e9c', shutter: '#2f5d3a' },
        { id: 'cal-ocre', name: 'Cal e amarelo ocre', wall: '#f6f3ec', trim: '#d6a02a', shutter: '#5a3a22' },
        { id: 'amarelo', name: 'Amarelo e branco', wall: '#ecc76a', trim: '#f7f4ee', shutter: '#2f5d3a' },
        { id: 'rosa', name: 'Rosa velho', wall: '#e5b3a3', trim: '#f7f4ee', shutter: '#3f5e6e' },
        { id: 'azul', name: 'Azul céu', wall: '#a9c8e2', trim: '#f7f4ee', shutter: '#20374f' },
        { id: 'verde', name: 'Verde salva', wall: '#bccaa8', trim: '#f7f4ee', shutter: '#5a3a22' },
        { id: 'terracota', name: 'Terracota', wall: '#c8714c', trim: '#f2e8d8', shutter: '#2b2b2b' },
        { id: 'perola', name: 'Cinza pérola', wall: '#d9d8d3', trim: '#5d6266', shutter: '#5d6266' }
    ];
    var facadeMats = [[M.render, 'wall'], [roofMats.render, 'wall'], [M.trim, 'trim'], [M.shutter, 'shutter']];
    function setFacade(id, instant) {
        var f = FACADES.filter(function (x) { return x.id === id; })[0] || FACADES[0];
        var from = facadeMats.map(function (m) { return m[0].color.clone(); });
        var to = facadeMats.map(function (m) { return new THREE.Color(f[m[1]]); });
        if (instant) facadeMats.forEach(function (m, i) { m[0].color.copy(to[i]); });
        else tween(700, 0, function (k) { var e = easeOut(k); facadeMats.forEach(function (m, i) { m[0].color.copy(from[i]).lerp(to[i], e); }); });
        state.facade = f.id;
        try { localStorage.setItem('eaj-facade', f.id); } catch (e) {}
        $$facade();
        request();
    }
    var facBox = stage.querySelector('.facade');
    function $$facade() {
        if (!facBox) return;
        facBox.querySelectorAll('[data-facade]').forEach(function (b) {
            var on = b.getAttribute('data-facade') === state.facade;
            b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on));
            if (on) { var nm = facBox.querySelector('.facade-name'); if (nm) nm.textContent = b.getAttribute('title'); }
        });
    }
    if (facBox) {
        var list = facBox.querySelector('.facade-list');
        list.innerHTML = FACADES.map(function (f) {
            return '<button type="button" data-facade="' + f.id + '" title="' + f.name + '" aria-pressed="false"><i style="background:linear-gradient(135deg,' + f.wall + ' 0 58%,' + f.trim + ' 58% 100%)"></i><span>' + f.name + '</span></button>';
        }).join('');
        var toggle = facBox.querySelector('.facade-btn');
        var nameEl = document.createElement('span'); nameEl.className = 'facade-name'; facBox.appendChild(nameEl);
        function openFacade(open) { facBox.classList.toggle('is-open', open); toggle.setAttribute('aria-expanded', String(open)); if (ctrl) ctrl.classList.toggle('facade-open', open); }
        toggle.addEventListener('click', function (e) { e.stopPropagation(); openFacade(!facBox.classList.contains('is-open')); });
        list.addEventListener('click', function (e) { var b = e.target.closest('[data-facade]'); if (b) setFacade(b.getAttribute('data-facade')); });
        document.addEventListener('click', function (e) { if (!facBox.contains(e.target)) openFacade(false); });
    }
    var savedFacade = null;
    try { savedFacade = localStorage.getItem('eaj-facade'); } catch (e) {}
    setFacade(savedFacade || 'cal-anil', true);

    /* para testes */
    window.__eajHouse = {
        debug: function () { return { cam: cam, region: region, size: size, aspect: camera.aspect, wide: wide }; },
        open: function (p) { state.openTarget = state.open = p; state.intro = 1; parts.forEach(function (o) { o.position.y = o.userData.home.y; o.visible = true; }); request(); },
        enter: enterRoom, exit: exitRoom, facade: setFacade,
        promoFrame: function (t) { if (!devices.tv) return null; drawPromo(t); return devices.tv.canvas.toDataURL('image/jpeg', 0.8); }
    };
})();
