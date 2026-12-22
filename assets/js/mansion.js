/* EAJ Remodelações — Mansão 3D (Three.js r149, sem dependências extra).
   Exterior contemporâneo, 9 divisões mobiladas (antes / depois), escadaria, casa inteligente,
   vistas exterior / planta / interior, teclado (W A S D, Esc) e toque.
   Renderiza só quando é preciso. */
(function () {
    'use strict';
    var stage = document.querySelector('[data-mansion]');
    if (!stage) return;
    var canvas = stage.querySelector('canvas');
    var THREE = window.THREE;
    function noGL() { stage.classList.add('no-webgl'); document.documentElement.classList.add('mansion-fallback'); }
    if (!THREE) { noGL(); return; }
    var renderer, mobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    try {
        renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: !mobile, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    } catch (e) { noGL(); return; }
    if (THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var lowEnd = mobile || (navigator.hardwareConcurrency || 4) <= 4 && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.2 : 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = lowEnd ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(30, 1, 0.08, 500);

    /* ───────── utilidades ───────── */
    function rand(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
    var R = rand(7);
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function lerp(a, b, k) { return a + (b - a) * k; }
    function ease(k) { k = clamp(k, 0, 1); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
    var V3 = function (x, y, z) { return new THREE.Vector3(x, y, z); };

    function canvasTex(w, h, draw, rx, ry, srgb) {
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        draw(c.getContext('2d'), w, h);
        var t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(rx || 1, ry || 1);
        if (srgb !== false) t.encoding = THREE.sRGBEncoding;
        t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        return t;
    }
    function noise(g, w, h, a, n, col) {
        var r = rand(n || 3);
        for (var i = 0; i < (w * h) / 18; i++) { g.fillStyle = col || 'rgba(0,0,0,' + (r() * a) + ')'; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    }
    /* texturas procedurais (1 repetição = 1 m, salvo indicação) */
    var TX = {
        wood: canvasTex(256, 256, function (g, w, h) {
            g.fillStyle = '#a56c41'; g.fillRect(0, 0, w, h);
            var r = rand(11);
            for (var i = 0; i < 70; i++) { var x = r() * w; g.strokeStyle = 'rgba(' + (60 + r() * 50 | 0) + ',' + (30 + r() * 25 | 0) + ',10,' + (0.08 + r() * 0.18) + ')'; g.lineWidth = 0.6 + r() * 2.2; g.beginPath(); g.moveTo(x, 0); for (var y = 0; y <= h; y += 16) g.lineTo(x + Math.sin(y * 0.03 + i) * 3, y); g.stroke(); }
            noise(g, w, h, 0.07, 5);
        }, 1, 1),
        slats: canvasTex(256, 256, function (g, w, h) {
            var r = rand(21);
            for (var i = 0; i < 16; i++) { var l = 0.85 + r() * 0.3; g.fillStyle = 'rgb(' + (170 * l | 0) + ',' + (110 * l | 0) + ',' + (66 * l | 0) + ')'; g.fillRect(i * 16, 0, 13, h); g.fillStyle = 'rgba(40,20,8,.55)'; g.fillRect(i * 16 + 13, 0, 3, h); }
            for (var k = 0; k < 120; k++) { g.fillStyle = 'rgba(70,35,12,' + r() * 0.2 + ')'; g.fillRect(r() * w, r() * h, 1, 6 + r() * 30); }
        }, 1, 1),
        floor: canvasTex(512, 512, function (g, w, h) {
            var r = rand(31), pw = 64;
            for (var x = 0; x < w; x += pw) {
                var off = r() * h;
                for (var y = -h; y < h; y += 260) {
                    var l = 0.9 + r() * 0.18; g.fillStyle = 'rgb(' + (196 * l | 0) + ',' + (158 * l | 0) + ',' + (112 * l | 0) + ')';
                    g.fillRect(x, y + off, pw - 2, 258);
                    for (var k = 0; k < 9; k++) { g.strokeStyle = 'rgba(110,70,30,' + (0.05 + r() * 0.12) + ')'; g.beginPath(); var xx = x + r() * pw; g.moveTo(xx, y + off); g.lineTo(xx + (r() - 0.5) * 6, y + off + 258); g.stroke(); }
                }
                g.fillStyle = 'rgba(70,45,20,.35)'; g.fillRect(x + pw - 2, 0, 2, h);
            }
        }, 0.5, 0.5),
        marble: canvasTex(512, 512, function (g, w, h) {
            g.fillStyle = '#f2f0ec'; g.fillRect(0, 0, w, h);
            var r = rand(41);
            for (var i = 0; i < 22; i++) {
                g.strokeStyle = 'rgba(' + (120 + r() * 60 | 0) + ',' + (120 + r() * 60 | 0) + ',' + (125 + r() * 60 | 0) + ',' + (0.12 + r() * 0.3) + ')';
                g.lineWidth = 0.5 + r() * 2.2; g.beginPath(); var x = r() * w, y = r() * h; g.moveTo(x, y);
                for (var k = 0; k < 9; k++) { x += (r() - 0.3) * 90; y += (r() - 0.5) * 70; g.lineTo(x, y); }
                g.stroke();
            }
        }, 0.7, 0.7),
        stone: canvasTex(256, 256, function (g, w, h) {
            var r = rand(51), y = 0;
            while (y < h) { var bh = 4 + r() * 10, l = 0.6 + r() * 0.35; g.fillStyle = 'rgb(' + (128 * l | 0) + ',' + (130 * l | 0) + ',' + (132 * l | 0) + ')'; g.fillRect(0, y, w, bh); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y + bh - 1, w, 1); y += bh; }
            noise(g, w, h, 0.18, 9);
        }, 0.6, 0.6),
        grass: canvasTex(256, 256, function (g, w, h) {
            g.fillStyle = '#6e8f4a'; g.fillRect(0, 0, w, h);
            var r = rand(61);
            for (var i = 0; i < 5000; i++) { g.fillStyle = 'rgba(' + (60 + r() * 60 | 0) + ',' + (100 + r() * 60 | 0) + ',' + (30 + r() * 30 | 0) + ',.5)'; g.fillRect(r() * w, r() * h, 1, 2 + r() * 3); }
        }, 0.25, 0.25),
        paving: canvasTex(256, 256, function (g, w, h) {
            g.fillStyle = '#ddd7cc'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.08, 71);
            g.strokeStyle = 'rgba(120,110,95,.45)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
        }, 1, 1),
        carpet: canvasTex(128, 128, function (g, w, h) { g.fillStyle = '#a3968a'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.25, 81); noise(g, w, h, 0.2, 82, 'rgba(255,255,255,.08)'); }, 1, 1),
        laminate: canvasTex(256, 256, function (g, w, h) {
            g.fillStyle = '#d9c9ab'; g.fillRect(0, 0, w, h);
            g.strokeStyle = 'rgba(120,100,70,.25)';
            for (var i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); }
            noise(g, w, h, 0.06, 83);
        }, 1, 1),
        tile: canvasTex(256, 256, function (g, w, h) {
            g.fillStyle = '#d9d6d1'; g.fillRect(0, 0, w, h);
            g.fillStyle = '#bdb9b3'; for (var i = 0; i <= 2; i++) { g.fillRect(0, i * 128 - 1, w, 2); g.fillRect(i * 128 - 1, 0, 2, h); }
            noise(g, w, h, 0.05, 91);
        }, 1, 1),
        rug: canvasTex(512, 512, function (g, w, h) {
            g.fillStyle = '#d9cdb8'; g.fillRect(0, 0, w, h);
            g.strokeStyle = '#8b7d69'; g.lineWidth = 10; g.strokeRect(24, 24, w - 48, h - 48);
            g.lineWidth = 3; g.strokeRect(46, 46, w - 92, h - 92);
            g.strokeStyle = 'rgba(110,98,82,.55)'; g.lineWidth = 2;
            for (var y = 80; y < h - 60; y += 44) for (var x = 80; x < w - 60; x += 44) { g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x + 14, y); g.lineTo(x, y + 14); g.lineTo(x - 14, y); g.closePath(); g.stroke(); }
            g.fillStyle = '#7d8a72'; g.beginPath(); g.ellipse(w / 2, h / 2, 70, 50, 0, 0, 6.3); g.fill();
            noise(g, w, h, 0.1, 93);
        }, 1, 1),
        leafArt: canvasTex(256, 320, function (g, w, h) {
            g.fillStyle = '#f2ede3'; g.fillRect(0, 0, w, h);
            g.strokeStyle = '#4f6347'; g.fillStyle = 'rgba(79,99,71,.85)'; g.lineWidth = 3;
            g.beginPath(); g.moveTo(w / 2, h - 40); g.quadraticCurveTo(w / 2 - 10, h / 2, w / 2, 40); g.stroke();
            for (var i = 0; i < 7; i++) { var y = 70 + i * 30, s = i % 2 ? 1 : -1; g.beginPath(); g.ellipse(w / 2 + s * 34, y, 34, 11, s * 0.5, 0, 6.3); g.fill(); }
        }, 1, 1),
        abstract: canvasTex(256, 256, function (g, w, h) {
            g.fillStyle = '#efe9df'; g.fillRect(0, 0, w, h);
            g.fillStyle = '#c9a46a'; g.beginPath(); g.arc(90, 110, 60, 0, 6.3); g.fill();
            g.fillStyle = '#20384a'; g.fillRect(130, 60, 80, 130);
            g.fillStyle = '#8a9a7b'; g.fillRect(40, 180, 170, 22);
        }, 1, 1)
    };

    /* ───────── materiais (PBR: texturas reais + fallback procedural) ───────── */
    function std(o) { return (o.clearcoat !== undefined || o.sheen !== undefined) ? new THREE.MeshPhysicalMaterial(o) : new THREE.MeshStandardMaterial(o); }
    var M = {
        white: std({ color: 0xf4f2ed, roughness: 0.78 }),
        whiteFrame: std({ color: 0xf6f5f1, roughness: 0.42 }),
        /* materiais próprios da fachada (o seletor de cor só altera estes) */
        facadeWall: std({ color: 0xf4f0e9, roughness: 0.86 }),
        facadeTrim: std({ color: 0xf6f5f1, roughness: 0.42 }),
        facadeSlats: std({ map: TX.slats, color: 0xffffff, roughness: 0.72 }),
        facadeStone: std({ color: 0xffffff, roughness: 0.7, clearcoat: 0.35, clearcoatRoughness: 0.22 }),
        ceiling: std({ color: 0xf7f6f3, roughness: 0.92 }),
        wallIn: std({ color: 0xffffff, roughness: 0.92 }),
        wallWarm: std({ color: 0xffffff, roughness: 0.92 }),
        greige: std({ color: 0xd8d0c3, roughness: 0.85 }),
        wood: std({ map: TX.wood, color: 0xffffff, roughness: 0.82, clearcoat: 0.12, clearcoatRoughness: 0.5 }),
        slats: std({ map: TX.slats, color: 0xffffff, roughness: 0.72 }),
        woodDark: std({ map: TX.wood, color: 0x8a6a52, roughness: 0.8 }),
        walnut: std({ map: TX.wood, color: 0xffffff, roughness: 0.82, clearcoat: 0.18, clearcoatRoughness: 0.42 }),
        floor: std({ map: TX.floor, color: 0xffffff, roughness: 0.72, clearcoat: 0.28, clearcoatRoughness: 0.3 }),
        beigeStone: std({ map: TX.marble, color: 0xffffff, roughness: 0.7, clearcoat: 0.35, clearcoatRoughness: 0.22 }),
        stone: std({ map: TX.stone, color: 0xffffff, roughness: 0.9 }),
        concrete: std({ color: 0xc8c5bf, roughness: 0.9 }),
        dark: std({ color: 0x3a3d40, roughness: 0.55 }),
        frame: std({ color: 0x202326, roughness: 0.32, metalness: 0.65 }),
        glass: std({ color: 0x9cbccb, roughness: 0.03, metalness: 0.25, transparent: true, opacity: 0.24, depthWrite: false, envMapIntensity: 2.1, clearcoat: 1, clearcoatRoughness: 0.02 }),
        glassRail: std({ color: 0xcfe0e6, roughness: 0.02, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.7 }),
        gymFloor: std({ color: 0x33373b, roughness: 0.72, metalness: 0.02 }),
        curtain: std({ color: 0xefe9dd, roughness: 0.96, side: THREE.DoubleSide, transparent: true, opacity: 0.94 }),
        mirror: std({ color: 0xe4ebee, roughness: 0.015, metalness: 1.0, envMapIntensity: 1.7 }),
        lawn: std({ map: TX.grass, color: 0xffffff, roughness: 1 }),
        land: std({ map: TX.grass, color: 0xffffff, roughness: 1 }),
        paving: std({ map: TX.paving, color: 0xffffff, roughness: 0.72, clearcoat: 0.18, clearcoatRoughness: 0.35 }),
        poolDeck: std({ map: TX.marble, color: 0xffffff, roughness: 0.75, clearcoat: 0.25, clearcoatRoughness: 0.3 }),
        plinth: std({ color: 0xf4f3ef, roughness: 0.75 }),
        water: std({ color: 0x0f7697, roughness: 0.05, metalness: 0.05, emissive: 0x073f58, emissiveIntensity: 0.32, envMapIntensity: 2.1, transparent: true, opacity: 0.86, clearcoat: 1, clearcoatRoughness: 0.035 }),
        poolTile: std({ map: TX.tile, color: 0xffffff, roughness: 0.28, clearcoat: 0.55, clearcoatRoughness: 0.1 }),
        marble: std({ map: TX.marble, color: 0xffffff, roughness: 0.16, metalness: 0.0, envMapIntensity: 1.5, clearcoat: 0.85, clearcoatRoughness: 0.08 }),
        sage: std({ color: 0x55624d, roughness: 0.5 }),
        sageDeep: std({ color: 0x3f4a3b, roughness: 0.5 }),
        whiteGloss: std({ color: 0xf7f6f2, roughness: 0.26, envMapIntensity: 1.2, clearcoat: 0.4, clearcoatRoughness: 0.15 }),
        brass: std({ color: 0xc19a5b, roughness: 0.26, metalness: 0.95, envMapIntensity: 1.3 }),
        black: std({ color: 0x191b1d, roughness: 0.36, clearcoat: 0.2 }),
        blackGlass: std({ color: 0x080a0c, roughness: 0.05, metalness: 0.45, envMapIntensity: 1.7, clearcoat: 1, clearcoatRoughness: 0.03 }),
        steel: std({ color: 0xc8cbcd, roughness: 0.24, metalness: 0.94, envMapIntensity: 1.4 }),
        carPaint: std({ color: 0x2a3b57, roughness: 0.26, metalness: 0.78, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: 0.03 }),
        cream: std({ map: TX.cream, color: 0xffffff, roughness: 0.95, sheen: 0.4, sheenRoughness: 0.8 }),
        creamLight: std({ map: TX.cream, color: 0xffffff, roughness: 0.95, sheen: 0.4, sheenRoughness: 0.8 }),
        linen: std({ map: TX.linen, color: 0xffffff, roughness: 0.96, sheen: 0.35, sheenRoughness: 0.8 }),
        sageFabric: std({ map: TX.cream, color: 0xffffff, roughness: 0.95, sheen: 0.35, sheenRoughness: 0.8 }),
        beigeFabric: std({ map: TX.cream, color: 0xffffff, roughness: 0.95, sheen: 0.35, sheenRoughness: 0.8 }),
        greyFabric: std({ map: TX.cream, color: 0xffffff, roughness: 0.95, sheen: 0.35, sheenRoughness: 0.8 }),
        navyFabric: std({ map: TX.cream, color: 0xffffff, roughness: 0.95, sheen: 0.35, sheenRoughness: 0.8 }),
        cognac: std({ map: TX.wood, color: 0xffffff, roughness: 0.56, clearcoat: 0.22, clearcoatRoughness: 0.4 }),
        plant: std({ color: 0x3e5c33, roughness: 0.72, side: THREE.DoubleSide }),
        plant2: std({ color: 0x54763e, roughness: 0.72, side: THREE.DoubleSide }),
        trunk: std({ color: 0x6a5240, roughness: 0.9 }),
        foliage: std({ color: 0x3f5e31, roughness: 0.88, flatShading: true }),
        foliage2: std({ color: 0x5c7a3f, roughness: 0.88, flatShading: true }),
        pot: std({ color: 0xd9cdbd, roughness: 0.8 }),
        terracotta: std({ color: 0xb3704b, roughness: 0.85 }),
        rug: std({ map: TX.rug, color: 0xffffff, roughness: 1 }),
        leafArt: std({ map: TX.leafArt, color: 0xffffff, roughness: 0.8 }),
        abstract: std({ map: TX.abstract, color: 0xffffff, roughness: 0.8 }),
        tile: std({ map: TX.tile, color: 0xffffff, roughness: 0.35 }),
        porcelain: std({ color: 0xfbfbfa, roughness: 0.12, envMapIntensity: 1.4, clearcoat: 0.7, clearcoatRoughness: 0.08 }),
        /* antes da obra */
        carpet: std({ map: TX.carpet, color: 0xffffff, roughness: 1 }),
        oldWall: std({ color: 0xd8c6a9, roughness: 0.95 }),
        oakOld: std({ map: TX.wood, color: 0xd09a5e, roughness: 0.6 }),
        laminate: std({ map: TX.laminate, color: 0xffffff, roughness: 0.6 }),
        oldWhite: std({ color: 0xefece3, roughness: 0.5 }),
        oldTile: std({ map: TX.tile, color: 0xe6dccb, roughness: 0.5 })
    };
    /* o código antigo usa M.oak para a madeira clara; mantém-se como o carvalho novo */
    M.oak = std({ map: TX.wood, color: 0xffffff, roughness: 0.8 });
    /* luzes: cada divisão tem o seu material emissivo para acender/apagar sem recompilar */
    Object.keys(M).forEach(function (k) { var m = M[k]; if (m.roughness > 0.45 && !m.metalness) m.envMapIntensity = 0.45; });
    function ledMat(hex) { return std({ color: 0xfff6e8, emissive: hex || 0xffd7a0, emissiveIntensity: 1.6, roughness: 0.4 }); }

    /* ───────── texturas PBR reais (Poly Haven / ambientCG, CC0) ───────── */
    var TEXBASE = 'assets/tex/mansion/', maxAniso = Math.min(lowEnd ? 4 : 16, renderer.capabilities.getMaxAnisotropy()), hexLoaded = false;
    var texLoader = new THREE.TextureLoader();
    function loadMap(file, srgb, rx, ry, cb) {
        texLoader.load(TEXBASE + file, function (t) {
            if (srgb) t.encoding = THREE.sRGBEncoding;
            t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || rx || 1);
            t.anisotropy = maxAniso; t.needsUpdate = true; cb(t); request();
        });
    }
    /* aplica mapa de cor, normal e rugosidade a um material já existente */
    function pbrTo(mat, base, o) {
        o = o || {};
        var rx = o.rx == null ? 1 : o.rx, ry = o.ry == null ? rx : o.ry;
        loadMap(base + '.jpg', true, rx, ry, function (t) {
            mat.map = t; mat.color.setHex(o.tint || 0xffffff);
            if (o.metalness != null) mat.metalness = o.metalness;
            mat.needsUpdate = true;
        });
        if (o.nor !== false) loadMap(base + '_nor.jpg', false, rx, ry, function (t) {
            mat.normalMap = t; var ns = o.ns == null ? 0.6 : o.ns; mat.normalScale.set(ns, ns); mat.needsUpdate = true;
        });
        if (o.rough) loadMap(base + '_rough.jpg', false, rx, ry, function (t) { mat.roughnessMap = t; mat.needsUpdate = true; });
        if (o.ao) loadMap(base + '_ao.jpg', false, rx, ry, function (t) { mat.aoMap = t; mat.needsUpdate = true; });
    }
    pbrTo(M.floor, 'floor', { rx: 0.5, rough: true, tint: 0xdcc9b1, ns: 0.75 });
    pbrTo(M.oak, 'oak', { rx: 1, rough: true, ns: 0.5 });
    pbrTo(M.wood, 'oak', { rx: 1, rough: true, ns: 0.5 });
    pbrTo(M.walnut, 'walnut', { rx: 1, rough: true, tint: 0xe2c7ae, ns: 0.5 });
    pbrTo(M.woodDark, 'walnut', { rx: 1, rough: true, tint: 0x7e604a, ns: 0.5 });
    pbrTo(M.slats, 'slats', { rx: 1, nor: true, ns: 0.9, tint: 0xf2e2d2 });
    pbrTo(M.marble, 'marble', { rx: 0.32, nor: true, ns: 0.4, tint: 0xffffff });
    pbrTo(M.beigeStone, 'beige', { rx: 0.33, rough: true, tint: 0xf2ebe1, ns: 0.55 });
    pbrTo(M.poolDeck, 'beige', { rx: 0.38, rough: true, tint: 0xf6efe5, ns: 0.6 });
    var HD = lowEnd ? '' : '_hd';
    pbrTo(M.stone, 'stone' + HD, { rx: 0.42, rough: true, tint: 0xffffff, ns: 0.7 });
    pbrTo(M.paving, 'stone' + HD, { rx: 0.32, rough: true, tint: 0xb9bfc4, ns: 0.55 });
    pbrTo(M.lawn, 'grass', { rx: 0.2, nor: false, tint: 0x9dc77b });
    pbrTo(M.land, 'grass', { rx: 0.16, nor: false, tint: 0x55684f });
    pbrTo(M.tile, 'beige', { rx: 0.42, rough: true, tint: 0xf7f2e9, ns: 0.5 });
    pbrTo(M.poolTile, 'mosaic', { rx: 1.6, nor: true, tint: 0x7ec4e4, ns: 0.7 });
    pbrTo(M.wallIn, 'stucco' + HD, { rx: 0.45, rough: true, tint: 0xf4f0e9, ns: 0.35 });
    pbrTo(M.wallWarm, 'stucco' + HD, { rx: 0.45, rough: true, tint: 0xeee4d5, ns: 0.35 });
    pbrTo(M.white, 'stucco' + HD, { rx: 0.5, rough: true, tint: 0xf7f5f0, ns: 0.35 });
    pbrTo(M.facadeWall, 'stucco' + HD, { rx: 0.5, rough: true, tint: 0xf4f0e9, ns: 0.35 });
    pbrTo(M.facadeTrim, 'stucco' + HD, { rx: 0.55, rough: true, tint: 0xf6f5f1, ns: 0.28 });
    pbrTo(M.facadeSlats, 'slats', { rx: 1, nor: true, ns: 0.9, tint: 0xf2e2d2 });
    pbrTo(M.facadeStone, 'beige', { rx: 0.33, rough: true, tint: 0xf2ebe1, ns: 0.55 });
    pbrTo(M.cream, 'linen', { rx: 3, rough: true, tint: 0xe7dccb, ns: 0.8 });
    pbrTo(M.creamLight, 'linen', { rx: 3, rough: true, tint: 0xf3ece1, ns: 0.8 });
    pbrTo(M.beigeFabric, 'linen', { rx: 3.2, rough: true, tint: 0xc8b294, ns: 0.9 });
    pbrTo(M.sageFabric, 'linen', { rx: 3.2, rough: true, tint: 0x74856a, ns: 0.9 });
    pbrTo(M.greyFabric, 'linen', { rx: 3.2, rough: true, tint: 0x9a9792, ns: 0.9 });
    pbrTo(M.navyFabric, 'linen', { rx: 3.2, rough: true, tint: 0x334c60, ns: 0.9 });
    pbrTo(M.linen, 'linen', { rx: 2.4, rough: true, tint: 0xf6f3ee, ns: 0.7 });
    pbrTo(M.cognac, 'leather', { rx: 2.2, rough: true, tint: 0xc58f60, ns: 0.8 });
    /* tapete: mantém o desenho e ganha relevo de tecido */
    loadMap('linen_nor.jpg', false, 6, 6, function (t) { M.rug.normalMap = t; M.rug.normalScale.set(0.5, 0.5); M.rug.needsUpdate = true; });
    /* água: mapa de normais real, repetido e animado no ciclo de desenho */
    var waterNorm = null;
    loadMap('water_normals.jpg', false, 0.2, 0.2, function (t) { waterNorm = t; M.water.normalMap = t; M.water.normalScale.set(0.85, 0.85); M.water.needsUpdate = true; });
    /* rede de segurança: se uma textura não carregar, fica o mapa procedural */

    /* ───────── geometria ───────── */
    var gcache = {};
    function boxGeo(w, h, d) {
        var k = w.toFixed(3) + '|' + h.toFixed(3) + '|' + d.toFixed(3);
        if (gcache[k]) return gcache[k];
        var g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
        var dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
        for (var f = 0; f < 6; f++) for (var v = 0; v < 4; v++) { var i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]); }
        return (gcache[k] = g);
    }
    /* caixa definida pelos limites: B(pai, material, x0, x1, y0, y1, z0, z1) */
    function B(p, m, x0, x1, y0, y1, z0, z1, noShadow) {
        var w = Math.abs(x1 - x0) || 0.001, h = Math.abs(y1 - y0) || 0.001, d = Math.abs(z1 - z0) || 0.001;
        var me = new THREE.Mesh(boxGeo(w, h, d), m);
        me.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        if (!noShadow) { me.castShadow = true; }
        me.receiveShadow = true;
        p.add(me); return me;
    }
    /* caixa centrada com rotação em Y (para mobiliário) */
    function BC(p, m, x, y, z, w, h, d, ry) {
        var me = new THREE.Mesh(boxGeo(w, h, d), m);
        me.position.set(x, y, z); if (ry) me.rotation.y = ry;
        me.castShadow = true; me.receiveShadow = true; p.add(me); return me;
    }
    var cylCache = {};
    function CY(p, m, x, y, z, rt, rb, h, seg, ry) {
        var k = rt + '|' + rb + '|' + h + '|' + (seg || 24);
        var g = cylCache[k] || (cylCache[k] = new THREE.CylinderGeometry(rt, rb, h, seg || 24));
        var me = new THREE.Mesh(g, m); me.position.set(x, y, z); if (ry) me.rotation.y = ry;
        me.castShadow = true; me.receiveShadow = true; p.add(me); return me;
    }
    var sphCache = {};
    function SP(p, m, x, y, z, r, sx, sy, sz, det) {
        var k = r + '|' + (det || 1);
        var g = sphCache[k] || (sphCache[k] = new THREE.IcosahedronGeometry(r, det || 1));
        var me = new THREE.Mesh(g, m); me.position.set(x, y, z); me.scale.set(sx || 1, sy || 1, sz || 1);
        me.castShadow = true; me.receiveShadow = true; p.add(me); return me;
    }
    function grp(parent, name) { var g = new THREE.Group(); if (name) g.name = name; (parent || scene).add(g); return g; }
    function dyn(o) { o.traverse(function (c) { c.userData.dyn = true; }); o.userData.dyn = true; return o; }

    /* junta malhas estáticas por material dentro de cada grupo (menos chamadas de desenho) */
    function mergeGroup(group) {
        group.updateMatrixWorld(true);
        var inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
        var buckets = {}, kill = [];
        group.traverse(function (o) {
            if (!o.isMesh || o.userData.dyn || o.userData.keep) return;
            var p = o.parent; while (p && p !== group) { if (p.userData.dyn || p.userData.toggle) return; p = p.parent; }
            var m = o.material, key = m.uuid + (o.castShadow ? 's' : 'n');
            (buckets[key] = buckets[key] || { m: m, cast: o.castShadow, list: [] }).list.push(o);
        });
        Object.keys(buckets).forEach(function (k) {
            var b = buckets[k]; if (b.list.length < 2) return;
            var pos = [], nor = [], uvs = [];
            b.list.forEach(function (o) {
                var g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
                var mtx = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
                g.applyMatrix4(mtx);
                Array.prototype.push.apply(pos, g.attributes.position.array);
                Array.prototype.push.apply(nor, g.attributes.normal.array);
                if (g.attributes.uv) Array.prototype.push.apply(uvs, g.attributes.uv.array);
                else for (var i = 0; i < g.attributes.position.count; i++) uvs.push(0, 0);
                g.dispose(); kill.push(o);
            });
            var mg = new THREE.BufferGeometry();
            mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
            mg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
            mg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
            mg.computeBoundingSphere();
            var me = new THREE.Mesh(mg, b.m); me.castShadow = b.cast; me.receiveShadow = true; me.userData.merged = true;
            group.add(me);
        });
        kill.forEach(function (o) { o.parent.remove(o); });
    }

    /* ───────── luz e ambiente (céu de entardecer + reflexos reais) ───────── */
    /* entardecer por omissão: céu azul-violeta, horizonte quente e nevoeiro fino azulado */
    scene.fog = new THREE.FogExp2(0x3b4266, 0.0026);
    var pmrem = new THREE.PMREMGenerator(renderer); pmrem.compileEquirectangularShader();
    var envRT = (function () {
        var es = new THREE.Scene();
        var sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
            side: THREE.BackSide, depthWrite: false,
            vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
            fragmentShader: 'varying vec3 vP; void main(){ float h = vP.y; vec3 top = vec3(0.16,0.32,0.55); vec3 hor = vec3(0.98,0.72,0.52); vec3 mid = vec3(0.52,0.66,0.82); vec3 gr = vec3(0.26,0.24,0.21); vec3 c = h>0.0 ? mix(hor, mix(mid, top, smoothstep(0.12,0.75,h)), smoothstep(0.0,0.22,h)) : mix(hor*0.8, gr, pow(-h,0.45)); gl_FragColor = vec4(c,1.0); }'
        }));
        es.add(sky);
        var sunP = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ color: 0xffe9c4 }));
        sunP.position.set(24, 12, 26); sunP.lookAt(0, 0, 0); es.add(sunP);
        var warm = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), new THREE.MeshBasicMaterial({ color: 0xffc98e, transparent: true, opacity: 0.65 }));
        warm.position.set(-20, 4, 28); warm.lookAt(0, 3, 0); es.add(warm);
        var rt = pmrem.fromScene(es, 0.025); return rt;
    })();
    scene.environment = envRT.texture;
    /* HDRI de fantasia ao entardecer: reflexos realistas em mármore, vidro, metal e água */
    (function () {
        texLoader.load(TEXBASE + 'dusk_sky.jpg', function (t) {
            t.mapping = THREE.EquirectangularReflectionMapping; t.encoding = THREE.sRGBEncoding;
            try {
                var rt2 = pmrem.fromEquirectangular(t);
                if (rt2 && rt2.texture) { scene.environment = rt2.texture; hexLoaded = true; }
            } catch (e) {}
            request();
        });
    })();

    /* céu estrelado (só de noite): pontos numa esfera enorme que acompanha a câmara */
    var envSky = { day: null, night: null, cur: 'dusk' };
    function setEnvSky(night) {
        var k = night ? 'night' : 'day'; if (lowEnd || envSky.cur === k) return;
        function use(rt) { if (rt && rt.texture) { scene.environment = rt.texture; envSky.cur = k; request(); } }
        if (envSky[k]) { use(envSky[k]); return; }
        texLoader.load(TEXBASE + k + '_sky.jpg', function (t) {
            t.mapping = THREE.EquirectangularReflectionMapping; t.encoding = THREE.sRGBEncoding;
            try { envSky[k] = pmrem.fromEquirectangular(t); } catch (e) { return; }
            if ((S.night ? 'night' : 'day') === k) use(envSky[k]);
        });
    }

    var stars = (function () {
        var n = 900, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), rs = rand(31), i, u, v, y, r, a, k;
        for (i = 0; i < n; i++) {
            y = 0.04 + rs() * 0.96; a = rs() * 6.2832; r = Math.sqrt(1 - y * y);
            pos[i * 3] = Math.cos(a) * r * 300; pos[i * 3 + 1] = y * 300; pos[i * 3 + 2] = Math.sin(a) * r * 300;
            k = 0.45 + Math.pow(rs(), 2.2) * 0.55; u = rs();
            col[i * 3] = k * (u < 0.2 ? 1 : 0.92); col[i * 3 + 1] = k * (u < 0.2 ? 0.88 : 0.95); col[i * 3 + 2] = k * (u > 0.75 ? 1 : 0.9);
        }
        var geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        var pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 2.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, fog: false, toneMapped: false }));
        pts.name = 'ceu-estrelado'; pts.frustumCulled = false; pts.visible = false; pts.renderOrder = -1; scene.add(pts); return pts;
    })();

    /* ───────── vida no exterior: vento na vegetação, nuvens, aves de dia e pirilampos à noite ───────── */
    var WIND = { value: 0 };
    function windify(src, amp) {
        var m = src.clone(); m.name = (src.name || 'veg') + '-vento';
        m.onBeforeCompile = function (sh) {
            sh.uniforms.uWT = WIND;
            sh.vertexShader = 'uniform float uWT;\n' + sh.vertexShader.replace('#include <begin_vertex>',
                '#include <begin_vertex>\n' +
                'float wh = max(position.y - 1.2, 0.0);\n' +
                'float wp = position.x * 0.31 + position.z * 0.23;\n' +
                'float wg = sin(uWT * 0.9 + wp) * 0.6 + sin(uWT * 1.7 + wp * 2.1) * 0.4;\n' +
                'transformed.x += wg * wh * ' + amp.toFixed(4) + ';\n' +
                'transformed.z += sin(uWT * 1.1 + wp * 1.3 + 1.7) * wh * ' + (amp * 0.7).toFixed(4) + ';\n' +
                'transformed.y += sin(uWT * 2.3 + wp * 3.0) * 0.012 * min(wh, 3.0);\n');
        };
        m.customProgramCacheKey = function () { return 'vento' + amp; };
        return m;
    }
    M.foliageW = windify(M.foliage, 0.016); M.foliage2W = windify(M.foliage2, 0.016);
    M.plantW = windify(M.plant, 0.014); M.plant2W = windify(M.plant2, 0.014);

    var life = (function () {
        var g = new THREE.Group(); g.name = 'vida'; scene.add(g);
        var rr = rand(77), i;
        /* nuvens: aglomerados de elipsoides macios que derivam devagar */
        var cmat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.82, fog: false, depthWrite: false });
        var clouds = [];
        for (i = 0; i < 7; i++) {
            var c = new THREE.Group(), n = 5 + ((rr() * 4) | 0);
            for (var j = 0; j < n; j++) {
                var s = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), cmat);
                s.position.set((j - n / 2) * 4.2 + rr() * 2, rr() * 1.6, (rr() - 0.5) * 5);
                s.scale.set(4.5 + rr() * 3, 1.6 + rr() * 1.1, 3 + rr() * 2.2); c.add(s);
            }
            c.position.set(-140 + i * 46 + rr() * 20, 52 + rr() * 22, -120 + rr() * 90);
            c.userData.sp = 0.9 + rr() * 1.2; g.add(c); clouds.push(c);
        }
        /* aves: duas asas triangulares que batem enquanto rodam sobre a propriedade */
        var wingGeo = new THREE.BufferGeometry();
        wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.12, 0.9, 0, 0.05, 0, 0, 0.22], 3)); wingGeo.computeVertexNormals();
        var bmat = new THREE.MeshBasicMaterial({ color: 0x1d2228, side: THREE.DoubleSide, fog: false });
        var birds = [];
        for (i = 0; i < 6; i++) {
            var b = new THREE.Group(), wl = new THREE.Mesh(wingGeo, bmat), wr = new THREE.Mesh(wingGeo, bmat);
            wr.scale.x = -1; b.add(wl); b.add(wr);
            b.scale.setScalar(1.3 + rr() * 0.6); b.userData = { wl: wl, wr: wr, r: 30 + rr() * 22, h: 17 + rr() * 9, a: rr() * 6.28, w: 0.16 + rr() * 0.1, f: 7 + rr() * 3, cx: 1.5, cz: 3 };
            g.add(b); birds.push(b);
        }
        /* pirilampos: pontos luminosos que flutuam no jardim à noite */
        var nf = 46, fp = new Float32Array(nf * 3), fd = [];
        for (i = 0; i < nf; i++) fd.push({ x: -15 + rr() * 33, y: 0.4 + rr() * 2.4, z: -9 + rr() * 23, p: rr() * 6.28, s: 0.25 + rr() * 0.5 });
        var fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
        var fm = new THREE.PointsMaterial({ color: 0xd8ff7a, size: 4, sizeAttenuation: false, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
        var flies = new THREE.Points(fg, fm); flies.frustumCulled = false; flies.visible = false; g.add(flies);
        return { g: g, clouds: clouds, birds: birds, flies: flies, fd: fd, fp: fp, cmat: cmat };
    })();

    /* relva com folhas individuais: tufos em instâncias que balançam com o vento */
    (function () {
        var rects = [[-15, -11, -8, 12], [14.2, 32, -8, -5.4], [16.4, 32, 2.9, 12], [24.2, 32, -5.3, 2.9], [-11, 14.2, -8, -5.6], [-1.6, 5.2, 6.8, 12], [8, 9.1, 3, 12]];
        var per = lowEnd ? 1800 : 11000, rg = rand(913), total = 0, area = rects.map(function (r) { var a = (r[1] - r[0]) * (r[3] - r[2]); total += a; return a; });
        var tuft = [], idx = [], H = 0.13, k, b;
        for (b = 0; b < 3; b++) {
            var an = b * Math.PI / 3, cx = Math.cos(an) * 0.035, cz = Math.sin(an) * 0.035, base = tuft.length / 6;
            tuft.push(-cx, 0, -cz, 0.12, 0.2, 0.06, cx, 0, cz, 0.12, 0.2, 0.06, cx * 0.2, H, cz * 0.2, 0.36, 0.52, 0.2);
            idx.push(base, base + 1, base + 2);
        }
        var geo = new THREE.BufferGeometry(), pos = [], col = [];
        for (k = 0; k < tuft.length; k += 6) { pos.push(tuft[k], tuft[k + 1], tuft[k + 2]); col.push(tuft[k + 3], tuft[k + 4], tuft[k + 5]); }
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
        var mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
        mat.onBeforeCompile = function (sh) {
            sh.uniforms.uWT = WIND;
            sh.vertexShader = 'uniform float uWT;\n' + sh.vertexShader.replace('#include <begin_vertex>',
                '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat gp = instanceMatrix[3].x * 0.8 + instanceMatrix[3].z * 0.6;\n' +
                'float gw = (sin(uWT * 1.8 + gp) + 0.5 * sin(uWT * 3.1 + gp * 1.7)) * position.y * 0.9;\n' +
                'transformed.x += gw * 0.12; transformed.z += gw * 0.06;\n#endif\n');
        };
        mat.customProgramCacheKey = function () { return 'relva'; };
        var im = new THREE.InstancedMesh(geo, mat, per), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), ax = new THREE.Vector3(0, 1, 0), i, n = 0;
        for (i = 0; i < per; i++) {
            var pick = rg() * total, ri = 0; while (ri < rects.length - 1 && pick > area[ri]) { pick -= area[ri]; ri++; }
            var r = rects[ri], x = r[0] + rg() * (r[1] - r[0]), z = r[2] + rg() * (r[3] - r[2]);
            /* evita o interior da casa, a piscina e o alpendre */
            if (x > -10.4 && x < -2.2 && z > 7.9 && z < 12.2) continue;
            q.setFromAxisAngle(ax, rg() * 6.283); var s = 0.8 + rg() * 0.6; sc.set(s, s * (0.7 + rg() * 0.8), s); ps.set(x, 0.04, z);
            m4.compose(ps, q, sc); im.setMatrixAt(n++, m4);
        }
        im.count = n; im.receiveShadow = true; im.castShadow = false; im.frustumCulled = false; im.name = 'relva-folhas'; scene.add(im);
    })();
    var lifeAcc = 0;
    function lifeStep(dt, now) {
        if (reduce) { WIND.value = 0; return false; }
        var vis = S.mode === 'hero' ? heroVisible : (S.view === 'ext' || S.view === 'top' || S.room === 'jardim');
        if (!vis) return false;
        lifeAcc += dt; if (lifeAcc < (lowEnd ? 0.05 : 0.022)) return true; var d = lifeAcc; lifeAcc = 0;
        var t = now / 1000, night = S.night, i;
        WIND.value = t;
        life.clouds.forEach(function (c) { c.visible = !night; c.position.x += c.userData.sp * d; if (c.position.x > 170) c.position.x = -170; });
        life.birds.forEach(function (b) {
            var u = b.userData; b.visible = !night; if (night) return;
            u.a += u.w * d; var x = u.cx + Math.cos(u.a) * u.r, z = u.cz + Math.sin(u.a) * u.r * 0.7;
            b.position.set(x, u.h + Math.sin(t * 0.5 + u.a * 3) * 0.8, z);
            b.rotation.y = -u.a + (u.w > 0 ? 0 : Math.PI) - Math.PI / 2 + Math.PI;
            var fl = Math.sin(t * u.f + u.a * 5) * 0.55; u.wl.rotation.z = fl; u.wr.rotation.z = -fl;
        });
        life.flies.visible = night;
        if (night) {
            for (i = 0; i < life.fd.length; i++) {
                var f = life.fd[i];
                life.fp[i * 3] = f.x + Math.sin(t * f.s + f.p) * 0.9; life.fp[i * 3 + 1] = f.y + Math.sin(t * f.s * 1.7 + f.p * 2) * 0.35; life.fp[i * 3 + 2] = f.z + Math.cos(t * f.s * 0.8 + f.p) * 0.9;
            }
            life.flies.geometry.attributes.position.needsUpdate = true;
            life.flies.material.opacity = 0.55 + 0.4 * Math.sin(t * 2.1);
        }
        return true;
    }

    var hemi = new THREE.HemisphereLight(0x9fb4dc, 0x4a3b38, 0.34); scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xffb273, 1.25);
    sun.position.set(28, 9, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(lowEnd ? 1024 : 4096, lowEnd ? 1024 : 4096);
    var sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 24; sc.bottom = -24; sc.near = 5; sc.far = 85;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035; sun.shadow.radius = 4;
    scene.add(sun); scene.add(sun.target);
    var fill = new THREE.DirectionalLight(0x7f95cf, 0.18); fill.position.set(-20, 13, -10); scene.add(fill);

    /* ═════════════════ ARQUITETURA ═════════════════
       Eixos: X para a direita, Z para a frente (fachada principal em +Z), Y para cima.
       Piso 0 em G, piso 1 em U, cobertura em C. */
    var G = 0.3, U = 3.6, C = 6.6, T = 0.18;
    var root = grp(null, 'mansao');
    function Gp(n) { return grp(root, n); }
    var site = Gp('site'), ground = Gp('piso0'), upper = Gp('piso1'), roof = Gp('cobertura');

    function G2(p, n) { return grp(p, n); }
    /* parede ao longo de X (z fixo) com vãos [a, b, y0, y1] */
    function wallX(p, m, z, x0, x1, y0, y1, t, holes) {
        t = t || T; holes = (holes || []).slice().sort(function (a, b) { return a[0] - b[0]; });
        var x = x0;
        holes.forEach(function (h) {
            if (h[0] > x) B(p, m, x, h[0], y0, y1, z - t / 2, z + t / 2);
            if (h[2] > y0) B(p, m, h[0], h[1], y0, h[2], z - t / 2, z + t / 2);
            if (h[3] < y1) B(p, m, h[0], h[1], h[3], y1, z - t / 2, z + t / 2);
            x = h[1];
        });
        if (x < x1) B(p, m, x, x1, y0, y1, z - t / 2, z + t / 2);
    }
    function wallZ(p, m, x, z0, z1, y0, y1, t, holes) {
        t = t || T; holes = (holes || []).slice().sort(function (a, b) { return a[0] - b[0]; });
        var z = z0;
        holes.forEach(function (h) {
            if (h[0] > z) B(p, m, x - t / 2, x + t / 2, y0, y1, z, h[0]);
            if (h[2] > y0) B(p, m, x - t / 2, x + t / 2, y0, h[2], h[0], h[1]);
            if (h[3] < y1) B(p, m, x - t / 2, x + t / 2, h[3], y1, h[0], h[1]);
            z = h[1];
        });
        if (z < z1) B(p, m, x - t / 2, x + t / 2, y0, y1, z, z1);
    }
    /* vidro com caixilho fino: eixo 'x' (z fixo) ou 'z' (x fixo) */
    function glazing(p, axis, c, a0, a1, y0, y1, step, transoms) {
        var gl = axis === 'x' ? B(p, M.glass, a0, a1, y0, y1, c - 0.012, c + 0.012, true) : B(p, M.glass, c - 0.012, c + 0.012, y0, y1, a0, a1, true);
        gl.castShadow = false; gl.renderOrder = 2; gl.userData.keep = true;
        var n = Math.max(1, Math.round((a1 - a0) / (step || 1.6)));
        for (var i = 0; i <= n; i++) {
            var a = a0 + (a1 - a0) * i / n;
            if (axis === 'x') B(p, M.frame, a - 0.03, a + 0.03, y0, y1, c - 0.04, c + 0.04); else B(p, M.frame, c - 0.04, c + 0.04, y0, y1, a - 0.03, a + 0.03);
        }
        [y0, y1].concat(transoms || []).forEach(function (y) {
            if (axis === 'x') B(p, M.frame, a0, a1, y - 0.03, y + 0.03, c - 0.045, c + 0.045); else B(p, M.frame, c - 0.045, c + 0.045, y - 0.03, y + 0.03, a0, a1);
        });
        return gl;
    }
    /* revestimento em ripas de madeira (fachada) */
    function slatsX(p, z, x0, x1, y0, y1, out) {
        var s = out || 1;
        B(p, M.facadeSlats, x0, x1, y0, y1, z, z + 0.06 * s);
    }
    function slatsZ(p, x, z0, z1, y0, y1, out) { B(p, M.facadeSlats, x, x + 0.06 * (out || 1), y0, y1, z0, z1); }

    /* ─── terreno, jardim, piscina, árvores ─── */
    /* chão contínuo até ao horizonte: o lote deixa de parecer uma maquete suspensa */
    B(site, M.land, -75, 82, -0.62, -0.05, -58, 78, true);
    B(site, M.plinth, -15.5, 33, -0.6, 0, -8.5, 12.5);
    B(site, M.lawn, -15, -11, 0, 0.04, -8, 12, true);
    B(site, M.lawn, 14.2, 32.5, 0, 0.04, -8, -5.3, true); B(site, M.lawn, 16.4, 32.5, 0, 0.04, 2.9, 12, true); B(site, M.lawn, 24.1, 32.5, 0, 0.04, -5.3, 2.9, true);
    B(site, M.poolDeck, 24.0, 26.2, 0, 0.1, -4.4, 2.2, true); /* deck de contemplação a nascente do ginásio */
    B(site, M.lawn, -11, 14.2, 0, 0.04, -8, -5.6, true);
    B(site, M.lawn, -1.6, 5.2, 0, 0.04, 6.8, 12, true); B(site, M.lawn, 8, 9.2, 0, 0.04, 3, 12, true);
    B(site, M.paving, 5.4, 7.8, 0, 0.06, 5.2, 12.4, true); /* caminho até à entrada */
    for (var st = 0; st < 3; st++) B(site, M.paving, 5.5, 7.7, 0.06, 0.08, 7 + st * 1.5, 7.9 + st * 1.5, true);
    B(site, M.concrete, 9.2, 16.4, 0, 0.05, 2.8, 12.4, true); /* acesso à garagem */
    /* piscina: deck em pedra natural, espelho de água com normais reais, revestimento mosaicado e iluminação subaquática */
    var pool = G2(site, 'piscina');
    B(pool, M.poolDeck, -12.2, -0.9, 0, 0.12, 6.4, 12.48, true);
    /* interior da piscina (fundo e paredes em mosaico azul) */
    B(pool, M.poolTile, -10.24, -2.56, 0.078, 0.086, 8.12, 12.08, true);
    B(pool, M.poolTile, -10.26, -10.2, 0.08, 0.125, 8.12, 12.08, true); B(pool, M.poolTile, -2.6, -2.54, 0.08, 0.125, 8.12, 12.08, true);
    B(pool, M.poolTile, -10.26, -2.54, 0.08, 0.125, 8.08, 8.14, true); B(pool, M.poolTile, -10.26, -2.54, 0.08, 0.125, 12.06, 12.12, true);
    /* degraus de entrada em mosaico */
    B(pool, M.poolTile, -10.14, -8.6, 0.085, 0.105, 8.2, 8.55, true); B(pool, M.poolTile, -10.14, -8.9, 0.085, 0.12, 8.55, 8.85, true);
    /* espelho de água (material físico com reflexos do céu e normais animadas) */
    var water = B(pool, M.water, -10.2, -2.6, 0.096, 0.137, 8.15, 12.05, true); water.castShadow = false; water.receiveShadow = false; water.renderOrder = 1; water.userData.keep = true;
    /* pedra de borda (coping) em pedra clara, ligeiramente mais alta que a água */
    B(pool, M.poolDeck, -10.48, -2.32, 0.12, 0.165, 7.86, 8.15, true); B(pool, M.poolDeck, -10.48, -2.32, 0.12, 0.165, 12.05, 12.34, true);
    B(pool, M.poolDeck, -10.48, -10.2, 0.12, 0.165, 8.15, 12.05, true); B(pool, M.poolDeck, -2.6, -2.32, 0.12, 0.165, 8.15, 12.05, true);
    B(pool, M.blackGlass, -10.22, -2.58, 0.125, 0.133, 8.11, 8.135, true); B(pool, M.blackGlass, -10.22, -2.58, 0.125, 0.133, 12.065, 12.09, true);
    /* árvores ornamentais: copas em grupos de esferas */
    var trees = G2(site, 'arvores');
    function tree(x, z, s, m2) {
        var r = rand((x * 31 + z * 17) | 0 || 3);
        CY(trees, M.trunk, x, 1.4 * s, z, 0.1 * s, 0.16 * s, 2.8 * s, 8);
        for (var i = 0; i < 11; i++) SP(trees, i % 3 ? M.foliageW : (m2 ? M.foliageW : M.foliage2W), x + (r() - 0.5) * 2.5 * s, (2.9 + r() * 2.0) * s, z + (r() - 0.5) * 2.5 * s, (0.72 + r() * 0.62) * s, 1, 0.85, 1, 1);
    }
    tree(-13.4, -3, 1.2); tree(-13.6, 4.6, 1.0, M.foliage); tree(-12.8, 10.6, 0.8);
    tree(18.2, -7.0, 1.1); tree(17.6, 6.0, 0.95); tree(19.8, 10.8, 0.8, M.foliage); tree(27.6, -3.2, 1.25); tree(28.4, 3.4, 1.05, M.foliage); tree(27.2, -7.2, 1.0); tree(26.5, 8.6, 0.9);
    tree(-6, -7.2, 1.05); tree(3, -7.4, 1.1); tree(11.6, -7.0, 0.9);
    /* palmeiras: tronco em segmentos e folhas arqueadas, como na imagem da fachada */
    var frondCache = {};
    function frondGeo(len, w) {
        var k = len.toFixed(2) + '|' + w.toFixed(2); if (frondCache[k]) return frondCache[k];
        var seg = 12, pos = [], idx = [];
        for (var i = 0; i <= seg; i++) {
            var t = i / seg, ww = w * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.04)), 0.72);
            var y = Math.sin(t * Math.PI * 0.78) * 0.42 * len - t * t * 0.5 * len;
            var z = t * len;
            pos.push(-ww * 0.5, y - ww * 0.4, z, 0, y, z, ww * 0.5, y - ww * 0.4, z);
            if (i < seg) { var a = i * 3; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4); }
        }
        var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return (frondCache[k] = g);
    }
    function palm(x, z, h, lean, scale) {
        var g = grp(trees, 'palmeira'); g.position.set(x, 0, z);
        var n = 10, tx = lean, tz = -0.35;
        for (var i = 0; i < n; i++) {
            var t = (i + 0.5) / n, rr = (0.2 - 0.07 * t) * (scale || 1);
            CY(g, M.trunk, tx * t * t, h * t, tz * t * t, rr * 0.82, rr, h / n + 0.05, 9);
            CY(g, M.plant2, tx * t * t, h * t - h / n * 0.48, tz * t * t, rr * 0.95, rr * 0.95, 0.035, 9);
        }
        var top = grp(g); top.position.set(tx, h, tz);
        var nf = 18;
        for (var k = 0; k < nf; k++) {
            var len = (2.6 + (k % 4) * 0.24) * (scale || 1), m = new THREE.Mesh(frondGeo(len, len * 0.22), k % 2 ? M.plant2W : M.plantW);
            m.rotation.order = 'YXZ'; m.rotation.y = k * 2.39996; m.rotation.x = 0.12 + (k % 5) * 0.17; m.rotation.z = ((k % 3) - 1) * 0.16;
            m.position.y = (k % 3) * 0.07; m.castShadow = true; m.receiveShadow = true; top.add(m);
        }
        SP(top, M.plant, 0, 0.05, 0, 0.24 * (scale || 1), 1, 0.8, 1, 1);
        return g;
    }
    palm(-12.9, 8.5, 8.4, 0.68, 1.0);
    palm(-13.1, 11.4, 5.8, 0.35, 0.82);
    palm(21.5, 8.0, 5.4, -0.4, 0.78); palm(26.6, 1.6, 6.4, -0.5, 0.9);
    /* arbustos e canteiros (como na referência) */
    function shrub(p, x, z, s) { SP(p, M.plant, x, 0.32 * s, z, 0.42 * s, 1.3, 0.75, 1, 1); }
    [[-0.6, 6.4], [1.6, 6.3], [3.6, 6.4], [8.4, 6.2], [17.6, 3.9], [18.4, 6.4], [-11.6, 6.2], [-12, 3], [-12, -1], [8.7, 4.4]].forEach(function (a, i) { shrub(site, a[0], a[1], 0.8 + (i % 3) * 0.2); });
    /* candeeiros de jardim (iluminação exterior) */
    var extLed = ledMat(0xffd59a), ext = { led: [extLed], lights: [], on: true };
    [[5.1, 8], [5.1, 11], [8.1, 8], [8.1, 11], [-1.3, 7], [-11.3, 7], [-11.3, 12.6]].forEach(function (a) {
        CY(site, M.dark, a[0], 0.35, a[1], 0.06, 0.07, 0.7, 10);
        CY(site, extLed, a[0], 0.62, a[1], 0.065, 0.065, 0.1, 10);
    });

    /* ─── laje do piso 0 e garagem ─── */
    B(ground, M.concrete, -10.3, 9.3, 0, G, -5.3, 5.3);
    B(ground, M.wood, -2, 5.2, 0.06, G, 5.3, 6.2, true); /* degrau de entrada em madeira */
    B(ground, M.wood, 5.2, 8.4, 0.06, G, 5.3, 6.6, true);
    var DOOR_OB = [6.2, 7.5, 4.95, 5.4, G], GATE_OB = [10.0, 16.1, 2.5, 2.95, G], GDOOR_OB = [16.6, 16.9, -4.7, -3.7, G], BAL_OB = [[0.6, 1.8, 5.0, 5.4, 3.6], [6.2, 7.4, 5.0, 5.4, 3.6]];
    var garage = G2(ground, 'garagem');
    B(garage, M.concrete, 9.1, 17.0, 0, G, -5.3, 2.9);
    wallZ(garage, M.facadeStone, 16.75, -5.3, 2.9, G, U - 0.3, 0.3, [[-4.7, -3.7, G, G + 2.25]]);
    B(garage, M.frame, 16.6, 16.9, G, G + 2.3, -4.76, -4.7); B(garage, M.frame, 16.6, 16.9, G, G + 2.3, -3.7, -3.64); B(garage, M.frame, 16.6, 16.9, G + 2.25, G + 2.3, -4.76, -3.64);
    wallX(garage, M.facadeStone, -5.15, 9.1, 17.0, G, U - 0.3, 0.3);
    wallX(garage, M.facadeStone, 2.75, 9.1, 17.0, G, U - 0.3, 0.3, [[10.0, 16.1, G, 2.75]]);
    /* portão seccional em ripas, aberto: só a testeira superior fica à vista */
    B(garage, M.facadeSlats, 10.0, 16.1, G + 2.16, 2.75, 2.66, 2.72);
    B(garage, M.frame, 9.96, 10.02, G, 2.78, 2.6, 2.76); B(garage, M.frame, 16.08, 16.14, G, 2.78, 2.6, 2.76);
    B(garage, M.frame, 10.0, 16.1, G + 2.13, G + 2.17, 2.6, 2.76);
    /* folha do portão seccional (fechada por omissão): sobe e enrola-se sob a testeira */
    var gateDoor = (function () {
        var g = grp(garage, 'portao-garagem'); g.position.set(0, G + 2.16, 0);
        B(g, M.black, 10.02, 16.08, -2.16, 0, 2.66, 2.668, true);
        var n = 8, hh = 2.16 / n;
        for (var i = 0; i < n; i++) B(g, M.facadeSlats, 10.02, 16.08, -(i + 1) * hh + 0.012, -i * hh, 2.664, 2.716);
        B(g, M.steel, 10.06, 10.1, -2.14, 0, 2.62, 2.664, true); B(g, M.steel, 16.0, 16.04, -2.14, 0, 2.62, 2.664, true);
        B(g, M.brass, 12.8, 13.3, -2.0, -1.97, 2.716, 2.73, true);
        dyn(g);
        var o = { g: g, k: 0, set: function (k) { o.k = k; g.scale.y = Math.max(0.015, 1 - k); g.visible = k < 0.985; var d = GATE_OB; if (k > 0.5) { d[0] = 0; d[1] = 0; d[2] = 0; d[3] = 0; } else { d[0] = 10.0; d[1] = 16.1; d[2] = 2.5; d[3] = 2.95; } } };
        o.set(0); return o;
    })();
    /* garagem mobilada: carro elétrico, carregador, prateleiras e luzes de teto */
    car(garage, 11.45, G, 0.35, 0); car(garage, 14.75, G, 0.35, 0);
    (function (p) {
        var y = G; /* parede de fundo: prateleiras e arrumação */
        [1.35, 1.85, 2.35].forEach(function (h, j) {
            B(p, M.walnut, 9.55, 16.4, y + h, y + h + 0.045, -4.98, -4.55);
            for (var q = 0; q < 14; q++) {
                var fm = [M.terracotta, M.creamLight, M.sageDeep, M.brass, M.navyFabric, M.foliage2][(q + j * 2) % 6];
                BC(p, fm, 9.85 + q * 0.48, y + h + 0.16, -4.76, 0.28, 0.24 + (q + j) % 2 * 0.08, 0.28);
            }
        });
        /* armário de parede e bancada de apoio */
        B(p, M.walnut, 9.3, 10.0, y, y + 0.9, -4.4, -1.2); B(p, M.stone, 9.26, 10.04, y + 0.9, y + 0.94, -4.44, -1.16);
        /* carregador de parede com luz de estado e cabo até ao carro */
        BC(p, M.whiteGloss, 16.52, y + 1.32, 1.55, 0.08, 0.62, 0.34);
        var chLed = std({ color: 0x33ff99, emissive: 0x33ff99, emissiveIntensity: 2.2 }); BC(p, chLed, 16.47, y + 1.52, 1.55, 0.02, 0.05, 0.2);
        BC(p, M.blackGlass, 16.47, y + 1.3, 1.55, 0.01, 0.2, 0.22);
        var pts = [V3(16.46, y + 1.2, 1.55), V3(16.2, y + 0.75, 1.45), V3(15.95, y + 0.62, 1.25), V3(15.78, y + 0.86, 1.1), V3(15.72, y + 0.92, 1.04)];
        var cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.022, 8, false), M.black); cable.castShadow = true; p.add(cable);
        /* iluminação linear do teto da garagem */
        [10.3, 11.6, 12.9, 14.2, 15.5].forEach(function (x) { B(p, M.facadeTrim, x - 0.04, x + 0.04, U - 0.355, U - 0.34, -3.8, 1.6, true); B(p, extLed, x - 0.035, x + 0.035, U - 0.36, U - 0.355, -3.75, 1.55, true); });
        var gl = new THREE.PointLight(0xffe0b5, 0, 8, 2); gl.position.set(11.4, y + 2.0, -0.8); p.add(gl); ext.lights.push(gl);
        var gl2 = new THREE.PointLight(0xffd6a0, 0, 7, 2); gl2.position.set(11.45, y + 2.3, 2.1); p.add(gl2); ext.lights.push(gl2);
        var gl3 = new THREE.PointLight(0xffe0b5, 0, 8, 2); gl3.position.set(15.0, y + 2.0, -0.8); p.add(gl3); ext.lights.push(gl3);
        var gl4 = new THREE.PointLight(0xffd6a0, 0, 7, 2); gl4.position.set(15.0, y + 2.3, 2.1); p.add(gl4); ext.lights.push(gl4);
    })(garage);
    var gslab = G2(upper, 'laje-garagem'); /* terraço da garagem e teto do ginásio: acompanham o piso 1 (escondidos na planta do piso 0) */
    B(gslab, M.facadeTrim, 9.0, 17.1, U - 0.32, U - 0.02, -5.4, 3.05); /* laje-terraço */
    B(gslab, M.wood, 9.2, 16.9, U - 0.02, U + 0.02, -5.2, 2.8, true);
    var tr1 = B(gslab, M.glassRail, 9.2, 16.95, U, U + 1.05, 2.8, 2.84, true); tr1.castShadow = false; tr1.userData.keep = true;
    var tr2 = B(gslab, M.glassRail, 16.9, 16.94, U, U + 1.05, -5.2, 2.84, true); tr2.castShadow = false; tr2.userData.keep = true;
    B(gslab, M.frame, 9.2, 16.96, U + 1.03, U + 1.07, 2.78, 2.86);
    /* luzes embutidas na fachada da garagem */
    [10.4, 11.7, 13.0, 14.3, 15.6].forEach(function (x) { B(gslab, extLed, x - 0.12, x + 0.12, U - 0.34, U - 0.32, 2.95, 3.0, true); });

    /* ─── paredes exteriores do piso 0 ─── */
    var W0 = G2(ground, 'paredes0');
    /* tardoz */
    wallX(W0, M.facadeWall, -5.15, -10.3, 9.3, G, U, 0.3, [[2.4, 4.2, 1.5, 2.6], [7.2, 8.4, 2.1, 2.8]]);
    glazing(W0, 'x', -5.15, 2.4, 4.2, 1.5, 2.6, 0.9); glazing(W0, 'x', -5.15, 7.2, 8.4, 2.1, 2.8, 1.2);
    wallX(W0, M.facadeWall, -5.15, -10.3, -2, U, C, 0.3);
    /* lateral esquerda (sala em pé-direito duplo) com fenda envidraçada */
    wallZ(W0, M.facadeWall, -10.15, -5.3, 5.3, G, C, 0.3, [[2.6, 4.2, G + 0.2, U - 0.45]]);
    glazing(W0, 'z', -10.15, 2.6, 4.2, G + 0.2, U - 0.45, 1.6);
    slatsZ(W0, -10.36, -5.3, 2.6, G, C, -1); slatsZ(W0, -10.36, 4.2, 5.3, G, C, -1);
    /* fachada principal */
    glazing(W0, 'x', 5.15, -10.0, -6.3, G, U - 0.3, 1.6);           /* cozinha: envidraçado à altura do piso */
    glazing(W0, 'x', 5.15, -4.7, -2.0, G, U - 0.3, 1.6);
    B(W0, M.frame, -6.34, -6.26, G, U - 0.3, 5.1, 5.2); B(W0, M.frame, -4.74, -4.66, G, U - 0.3, 5.1, 5.2);
    var slideG = B(W0, M.glass, -4.68, -3.1, G, U - 0.34, 5.2, 5.22, true); slideG.castShadow = false; slideG.userData.keep = true; /* porta de correr aberta */

    glazing(W0, 'x', 5.15, -2.0, 5.0, G, U - 0.3, 1.75);              /* cozinha e jantar: portas de correr */
    wallX(W0, M.facadeWall, 5.15, 5.0, 9.3, G, U - 0.3, 0.3, [[6.2, 7.5, G, 2.9]]);
    slatsX(W0, 5.31, 5.0, 6.2, G, U - 0.3); slatsX(W0, 5.31, 7.5, 9.3, G, U - 0.3);
    /* porta de entrada pivotante em nogueira: dobradiça em x=6.2, abre para dentro */
    var entryDoor = (function () {
        var dh = 2.6;
        B(W0, M.frame, 6.12, 6.2, G, G + dh + 0.07, 4.98, 5.32); B(W0, M.frame, 7.5, 7.58, G, G + dh + 0.07, 4.98, 5.32); B(W0, M.frame, 6.12, 7.58, G + dh, G + dh + 0.07, 4.98, 5.32);
        B(W0, M.beigeStone, 6.12, 7.58, G, G + 0.02, 4.98, 5.45, true);
        var g = grp(W0, 'porta-entrada'); g.position.set(6.2, G, 5.15);
        B(g, M.woodDark, 0.02, 1.28, 0.0, dh, -0.04, 0.04);
        for (var i = 0; i < 7; i++) { var gx = 0.12 + i * 0.17; B(g, M.black, gx, gx + 0.012, 0.06, dh - 0.06, 0.04, 0.0425, true); B(g, M.black, gx, gx + 0.012, 0.06, dh - 0.06, -0.0425, -0.04, true); }
        B(g, M.brass, 1.14, 1.17, 0.85, 1.95, 0.0425, 0.075); B(g, M.brass, 1.14, 1.17, 0.85, 1.95, -0.075, -0.0425);
        B(g, M.brass, 1.12, 1.19, 0.86, 0.9, 0.0425, 0.06, true); B(g, M.brass, 1.12, 1.19, 1.9, 1.94, 0.0425, 0.06, true);
        dyn(g);
        var o = { g: g, k: 0, set: function (k) { o.k = k; g.rotation.y = k * 1.78; var d = DOOR_OB; if (k > 0.05) { d[0] = 5.9; d[1] = 6.3; d[2] = 3.85; d[3] = 5.4; } else { d[0] = 6.2; d[1] = 7.5; d[2] = 4.95; d[3] = 5.4; } } };
        return o;
    })();
    /* lateral direita */
    wallZ(W0, M.facadeWall, 9.15, -5.3, 5.3, G, U, 0.3);
    slatsZ(W0, 9.31, 2.9, 5.3, G, U - 0.3);
    /* laje do piso 1 (teto do piso 0) */
    var slab1 = G2(upper, 'laje1');
    /* pano de fachada sobre a cozinha (pertence ao volume superior: some na vista de planta do piso 0) */
    var above0 = G2(upper, 'volume-superior-poente');
    wallX(above0, M.facadeWall, 5.15, -10.3, -2.0, U - 0.3, C, 0.3, [[-9.4, -3.3, U + 0.55, U + 1.5]]);
    glazing(above0, 'x', 5.15, -9.4, -3.3, U + 0.55, U + 1.5, 1.55);
    slatsX(above0, 5.31, -10.3, -9.4, U - 0.3, C); slatsX(above0, 5.31, -3.3, -2.0, U - 0.3, C);
    B(slab1, M.ceiling, -0.72, 9.3, U - 0.3, U, -5.3, 5.3);
    B(slab1, M.ceiling, -2, -0.72, U - 0.3, U, -5.3, -3.85);
    B(slab1, M.ceiling, -2, -0.72, U - 0.3, U, 1.0, 5.3);
    B(slab1, M.facadeTrim, -2.0, 9.45, U - 0.34, U, 5.3, 6.4); /* varanda em balanço */
    B(slab1, M.wood, -1.9, 9.1, U, U + 0.03, 5.3, 6.25, true);
    var bal = B(slab1, M.glassRail, -2, 9.1, U, U + 1.05, 6.28, 6.32, true); bal.castShadow = false; bal.userData.keep = true;
    B(slab1, M.frame, -2, 9.1, U + 1.03, U + 1.07, 6.26, 6.34);
    /* floreiras da varanda */
    [[-1.2, 6.0], [4.0, 6.0], [8.4, 6.0]].forEach(function (a) { B(slab1, M.dark, a[0] - 0.5, a[0] + 0.5, U, U + 0.35, a[1] - 0.18, a[1] + 0.18); shrub(slab1, a[0], a[1], 0.55); slab1.children[slab1.children.length - 1].position.y += U + 0.2; });
    /* guarda em vidro à volta do vão da escadaria, no piso 1 */
    var lg1 = B(slab1, M.glassRail, -0.72, -0.68, U, U + 1.05, -3.85, 1.0, true); lg1.castShadow = false; lg1.userData.keep = true;
    var lg2 = B(slab1, M.glassRail, -2, -0.68, U, U + 1.05, 0.96, 1.0, true); lg2.castShadow = false; lg2.userData.keep = true;
    B(slab1, M.brass, -0.74, -0.66, U + 1.05, U + 1.09, -3.85, 1.02);
    B(slab1, M.brass, -2, -0.66, U + 1.05, U + 1.09, 0.94, 1.02);

    /* ─── paredes exteriores do piso 1 ─── */
    var W1 = G2(upper, 'paredes1');
    wallX(W1, M.facadeWall, -5.15, -2, 9.3, U, C, 0.3, [[-1.6, 4.4, C - 0.7, C - 0.25], [5.4, 8.4, U + 1.3, U + 2.4]]);
    glazing(W1, 'x', -5.15, -1.6, 4.4, C - 0.7, C - 0.25, 1.5);
    glazing(W1, 'x', -5.15, 5.4, 8.4, U + 1.3, U + 2.4, 1.5);
    glazing(W1, 'x', 5.15, -2.0, 0.6, U, C, 1.3); glazing(W1, 'x', 5.15, 1.8, 3.4, U, C, 1.6); glazing(W1, 'x', 5.15, 0.6, 1.8, U + 2.5, C, 1.2); /* suíte: vidro do chão ao teto, com porta de correr para a varanda */
    B(W1, M.facadeWall, 3.4, 4.6, U, C, 4.85, 5.3); slatsX(W1, 5.31, 3.4, 4.6, U, C);
    glazing(W1, 'x', 5.15, 4.6, 6.2, U, C, 1.6); glazing(W1, 'x', 5.15, 7.4, 9.2, U, C, 1.8); glazing(W1, 'x', 5.15, 6.2, 7.4, U + 2.5, C, 1.2); /* quarto 2, com porta de correr para a varanda */
    wallZ(W1, M.facadeWall, 9.15, -5.3, 5.3, U, C, 0.3, [[-2.2, -0.6, U + 0.9, U + 2.5], [0.8, 2.4, U, U + 2.5]]);
    glazing(W1, 'z', 9.15, -2.2, -0.6, U + 0.9, U + 2.5, 1.6);
    glazing(W1, 'z', 9.15, 0.8, 2.4, U, U + 2.5, 0.8);
    wallZ(W1, M.facadeWall, -2.0, -2.2, 5.3, U, C, 0.2);            /* parede sobre a entrada */

    /* ─── cobertura e moldura branca (assinatura da fachada) ─── */
    B(roof, M.facadeTrim, -10.5, 9.5, C, C + 0.38, -5.45, 6.45);
    B(roof, M.wood, -10.2, 9.2, C - 0.04, C, 5.3, 6.3, true);      /* teto em madeira na pala */
    B(roof, M.facadeTrim, -10.5, -10.1, G, C + 0.38, 4.9, 6.45);      /* pilar-moldura esquerdo */
    B(roof, M.facadeTrim, 9.1, 9.5, U - 0.34, C + 0.38, -5.45, 6.45); /* moldura direita */
    B(roof, M.concrete, -10.3, 9.3, C + 0.38, C + 0.42, -5.3, 6.3, true);
    [-8, -5.5, -3, 0, 3, 6, 8.4].forEach(function (x) { B(roof, extLed, x - 0.1, x + 0.1, C - 0.06, C - 0.04, 5.75, 5.95, true); });
    [-7, -4, 0.5, 4, 7.6].forEach(function (x) { B(slab1, extLed, x - 0.1, x + 0.1, U - 0.36, U - 0.34, 5.75, 5.95, true); });
    /* fita LED quente contínua na testa da cobertura e da varanda (assinatura da fachada ao entardecer) */
    B(roof, extLed, -10.3, 9.3, C + 0.015, C + 0.055, 6.44, 6.47, true);
    B(slab1, extLed, -1.95, 9.4, U - 0.075, U - 0.035, 6.4, 6.43, true);

    /* ═════════════════ MOBILIÁRIO ═════════════════ */
    function rug(p, x, z, w, d, ry, m) { var r = BC(p, m || M.rug, x, G2y(p) + 0.012, z, w, 0.012, d, ry); r.castShadow = false; return r; }
    function G2y(p) { return p.userData.fy || 0; }
    /* almofada/estofo arredondado em 3D (perfil extrudido com bordo suave) */
    var roundCache = {};
    function roundGeo(w, h, d, r) {
        var bev = 0.03, ww = Math.max(0.02, w - 2 * bev), hh = Math.max(0.02, h - 2 * bev), dd = Math.max(0.02, d - 2 * bev);
        var rr = Math.max(0.004, Math.min(r == null ? 0.06 : r, ww / 2 - 0.002, hh / 2 - 0.002) - bev);
        var k = [ww, hh, dd, rr].map(function (n) { return n.toFixed(3); }).join('|'); if (roundCache[k]) return roundCache[k];
        var s = new THREE.Shape(), x = ww / 2, y = hh / 2;
        s.moveTo(-x + rr, -y); s.lineTo(x - rr, -y); s.quadraticCurveTo(x, -y, x, -y + rr); s.lineTo(x, y - rr); s.quadraticCurveTo(x, y, x - rr, y);
        s.lineTo(-x + rr, y); s.quadraticCurveTo(-x, y, -x, y - rr); s.lineTo(-x, -y + rr); s.quadraticCurveTo(-x, -y, -x + rr, -y);
        var g = new THREE.ExtrudeGeometry(s, { depth: dd, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: bev, bevelThickness: bev, curveSegments: 8 });
        g.translate(0, 0, -dd / 2); g.computeVertexNormals(); return (roundCache[k] = g);
    }
    function cush(p, m, x, y, z, w, h, d, r, ry, rx, rz) {
        var me = new THREE.Mesh(roundGeo(w, h, d, r), m); me.position.set(x, y, z); me.rotation.set(rx || 0, ry || 0, rz || 0); me.castShadow = true; me.receiveShadow = true; p.add(me); return me;
    }
    /* mobiliário modelado no Blender (assets/js/furn-assets.js): geometria partilhada entre instâncias */
    var FG = {};
    function furnGeo(name, mn) {
        var k = name + ':' + mn; if (FG[k]) return FG[k];
        var d = window.EAJ_FURN && window.EAJ_FURN[name] && window.EAJ_FURN[name][mn]; if (!d) return null;
        function dec(str, T) { var bin = atob(str), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); }
        var Pp = dec(d.p, Int16Array), N = dec(d.n, Int8Array), I = dec(d.i, Uint16Array), n = Pp.length / 3, pf = new Float32Array(Pp.length), nf = new Float32Array(N.length), uv = new Float32Array(n * 2), i;
        for (i = 0; i < Pp.length; i++) pf[i] = Pp[i] / 2000;
        for (i = 0; i < N.length; i++) nf[i] = N[i] / 127;
        for (i = 0; i < n; i++) { /* UV por projeção na face dominante */
            var ax = Math.abs(nf[i * 3]), ay = Math.abs(nf[i * 3 + 1]), az = Math.abs(nf[i * 3 + 2]), x = pf[i * 3], y = pf[i * 3 + 1], z = pf[i * 3 + 2];
            if (ay >= ax && ay >= az) { uv[i * 2] = x; uv[i * 2 + 1] = z; } else if (ax >= az) { uv[i * 2] = z; uv[i * 2 + 1] = y; } else { uv[i * 2] = x; uv[i * 2 + 1] = y; }
        }
        var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pf, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nf, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(I, 1));
        return (FG[k] = g);
    }
    function furn(name, p, x, y, z, ry, sx, mats) {
        if (!window.EAJ_FURN || !window.EAJ_FURN[name]) return null;
        var g = grp(p); g.position.set(x, y, z); g.rotation.y = ry || 0; g.scale.x = sx || 1;
        Object.keys(window.EAJ_FURN[name]).forEach(function (mn) {
            var m = mats[mn] || M.black, me = new THREE.Mesh(furnGeo(name, mn), m); me.castShadow = true; me.receiveShadow = true; g.add(me);
        });
        return g;
    }
    function sofa(p, x, z, ry, len, m, y) {
        var fb = furn('sofa', p, x, y, z, ry, len / 3, { fabric: m, pa: M.sageFabric, pb: M.beigeFabric, pc: M.terracotta, pd: M.creamLight, black: M.black }); if (fb) return fb;
        var s = grp(p); s.position.set(x, y, z); s.rotation.y = ry || 0;
        [-1, 1].forEach(function (k) { BC(s, M.black, k * (len / 2 - 0.22), 0.06, 0.32, 0.06, 0.12, 0.06); BC(s, M.black, k * (len / 2 - 0.22), 0.06, -0.32, 0.06, 0.12, 0.06); });
        cush(s, m, 0, 0.22, 0, len, 0.22, 0.92, 0.08);
        var cw = (len - 0.46) / 3;
        for (var i = 0; i < 3; i++) {
            var cx = -len / 2 + 0.23 + cw * (i + 0.5);
            cush(s, m, cx, 0.4, 0.07, cw - 0.025, 0.2, 0.74, 0.08, 0, -0.02);
            cush(s, m, cx, 0.69, -0.25, cw - 0.025, 0.46, 0.2, 0.09, 0, -0.16);
        }
        cush(s, m, 0, 0.66, -0.38, len, 0.72, 0.16, 0.07);
        cush(s, m, -len / 2 + 0.1, 0.48, 0, 0.2, 0.6, 0.92, 0.07); cush(s, m, len / 2 - 0.1, 0.48, 0, 0.2, 0.6, 0.92, 0.07);
        /* almofadas decorativas: linho creme, verde-salva, terracota e areia */
        [[M.sageFabric, -0.34, 0.36, -0.06, 0.14], [M.beigeFabric, -0.2, 0.32, -0.02, -0.1], [M.terracotta, 0.24, 0.3, 0.03, 0.08], [M.creamLight, 0.36, 0.34, -0.04, -0.14]].forEach(function (a) {
            cush(s, a[0], a[1] * len, 0.79, -0.12 + a[2] * 0.3, a[2], a[2], 0.15, 0.08, a[4], -0.28);
        });
        /* manta dobrada sobre o braço */
        cush(s, M.beigeFabric, len / 2 - 0.1, 0.79, 0.08, 0.22, 0.035, 0.62, 0.02, 0, 0, 0.02);
        return s;
    }
    function armchair(p, x, z, ry, m, y) {
        var fb = furn('armchair', p, x, y, z, ry, 1, { fabric: m, pb: M.beigeFabric, black: M.black }); if (fb) return fb;
        var a = grp(p); a.position.set(x, y, z); a.rotation.y = ry || 0;
        /* base giratória em estrela, como nas poltronas de couro da referência */
        CY(a, M.black, 0, 0.16, 0, 0.05, 0.055, 0.26, 14); CY(a, M.black, 0, 0.03, 0, 0.28, 0.3, 0.035, 20);
        for (var k = 0; k < 4; k++) { var leg = BC(a, M.black, Math.cos(k * 1.5708) * 0.16, 0.035, Math.sin(k * 1.5708) * 0.16, 0.36, 0.035, 0.05); leg.rotation.y = -k * 1.5708; }
        cush(a, m, 0, 0.43, 0.02, 0.72, 0.2, 0.7, 0.09, 0, -0.03);
        cush(a, m, 0, 0.74, -0.3, 0.76, 0.56, 0.18, 0.09, 0, -0.2);
        cush(a, m, -0.35, 0.6, 0, 0.12, 0.34, 0.66, 0.06, 0, 0, 0.05); cush(a, m, 0.35, 0.6, 0, 0.12, 0.34, 0.66, 0.06, 0, 0, -0.05);
        cush(a, M.beigeFabric, 0, 0.72, -0.12, 0.36, 0.32, 0.12, 0.08, 0, -0.3);
        return a;
    }
    function plant(p, x, z, s, y, tall) {
        var g = grp(p); g.position.set(x, y, z);
        CY(g, M.pot, 0, 0.21 * s, 0, 0.2 * s, 0.14 * s, 0.42 * s, 20); CY(g, M.stuccoSoil || M.trunk, 0, 0.425 * s, 0, 0.18 * s, 0.18 * s, 0.02, 16);
        if (tall) {
            CY(g, M.trunk, 0, 0.95 * s, 0, 0.018 * s, 0.03 * s, 1.05 * s, 8);
            for (var i = 0; i < 15; i++) { var a = i * 2.39996, hh = (0.95 + (i % 6) * 0.2) * s, rr = (0.18 + (i % 3) * 0.05) * s; var lf = SP(g, i % 2 ? M.plant : M.plant2, Math.cos(a) * rr, hh, Math.sin(a) * rr, 0.17 * s, 1.25, 0.42, 0.85, 1); lf.rotation.set((i % 3 - 1) * 0.35, -a, 0.35); }
        } else {
            for (var j = 0; j < 11; j++) { var b = j * 2.39996; var l2 = SP(g, j % 2 ? M.plant : M.plant2, Math.cos(b) * (0.08 + j * 0.008) * s, (0.52 + (j % 4) * 0.07) * s, Math.sin(b) * (0.08 + j * 0.008) * s, 0.18 * s, 0.75, 1.4, 0.6, 1); l2.rotation.set(0.25 * Math.sin(j), -b, 0.35 * Math.cos(j)); }
        }
        return g;
    }
    function frameArt(p, x, y, z, ry, w, h, m) {
        var f = grp(p); f.position.set(x, y, z); f.rotation.y = ry || 0;
        BC(f, M.woodDark, 0, 0, 0, w + 0.06, h + 0.06, 0.03); BC(f, m || M.leafArt, 0, 0, 0.018, w, h, 0.005).castShadow = false;
        return f;
    }
    var shadeMat = std({ color: 0xf4e7d2, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xffd6a0, emissiveIntensity: 0.22 });
    function lampTable(p, x, y, z, led) {
        CY(p, M.brass, x, y + 0.04, z, 0.07, 0.08, 0.025, 20);
        SP(p, M.brass, x, y + 0.2, z, 0.09, 1, 1.25, 1, 2);
        CY(p, M.brass, x, y + 0.39, z, 0.015, 0.015, 0.2, 8);
        CY(p, led, x, y + 0.5, z, 0.035, 0.035, 0.09, 12).castShadow = false;
        var sh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.22, 24, 1, true), shadeMat); sh.position.set(x, y + 0.5, z); sh.castShadow = true; p.add(sh);
    }
    function lampFloor(p, x, y, z, led) { CY(p, M.black, x, y + 0.78, z, 0.014, 0.014, 1.56, 8); CY(p, M.black, x, y + 0.02, z, 0.16, 0.17, 0.035, 24); CY(p, led, x, y + 1.58, z, 0.17, 0.24, 0.28, 24); }
    function pendantDome(p, x, yTop, z, len, led) { CY(p, M.black, x, yTop - len / 2, z, 0.006, 0.006, len, 6); var d = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 12, 0, 6.3, 0, 1.6), M.black); d.position.set(x, yTop - len, z); d.castShadow = true; p.add(d); SP(p, led, x, yTop - len - 0.05, z, 0.065, 1, 1, 1, 1); }
    function stool(p, x, y, z) {
        if (furn('stool', p, x, y, z, 0, 1, { fabric: M.cognac, black: M.black, brass: M.brass })) return;
        cush(p, M.cognac, x, y + 0.73, z, 0.42, 0.09, 0.4, 0.06);
        cush(p, M.cognac, x, y + 1.0, z + 0.18, 0.4, 0.3, 0.08, 0.05, 0, -0.16);
        [[0.15, 0.14], [-0.15, 0.14], [0.15, -0.14], [-0.15, -0.14]].forEach(function (l) { CY(p, M.black, x + l[0], y + 0.35, z + l[1], 0.015, 0.02, 0.7, 8); });
        CY(p, M.brass, x, y + 0.24, z + 0.14, 0.012, 0.012, 0.3, 8).rotation.z = Math.PI / 2; CY(p, M.brass, x, y + 0.24, z - 0.14, 0.012, 0.012, 0.3, 8).rotation.z = Math.PI / 2;
    }
    function bed(p, x, z, ry, w, y, throwM, headM) {
        var fb = furn('bed', p, x, y, z, ry, w / 1.6, { oak: M.oak, linen: M.linen, duvet: M.creamLight, throw: throwM || M.sageFabric, head: headM || M.beigeFabric, black: M.black }); if (fb) return fb;
        var b = grp(p); b.position.set(x, y, z); b.rotation.y = ry || 0; /* cabeceira em -z local */
        var L = 2.1;
        [-1, 1].forEach(function (k) { BC(b, M.black, k * (w / 2 - 0.12), 0.05, L / 2 - 0.2, 0.07, 0.1, 0.07); BC(b, M.black, k * (w / 2 - 0.12), 0.05, -L / 2 + 0.2, 0.07, 0.1, 0.07); });
        cush(b, M.oak, 0, 0.19, 0.02, w + 0.14, 0.25, L, 0.07);
        cush(b, M.linen, 0, 0.43, 0.02, w, 0.27, L - 0.08, 0.1);
        /* edredão fofinho e manta aos pés */
        cush(b, M.creamLight, 0, 0.56, 0.22, w + 0.06, 0.13, L - 0.62, 0.1);
        cush(b, throwM || M.sageFabric, 0, 0.63, 0.66, w + 0.1, 0.05, 0.52, 0.03);
        cush(b, throwM || M.sageFabric, 0, 0.58, 0.915, w + 0.1, 0.16, 0.035, 0.02, 0, 0.04);
        /* cabeceira alta estofada com painéis verticais */
        var hw = (w + 0.62) / 5;
        for (var c = 0; c < 5; c++) cush(b, headM || M.beigeFabric, -w / 2 - 0.31 + hw * (c + 0.5), 0.92, -L / 2 - 0.03, hw + 0.01, 1.5, 0.13, 0.06);
        /* almofadas e cushões em camadas */
        for (var i = 0; i < 2; i++) {
            cush(b, M.linen, (i - 0.5) * w * 0.46, 0.71, -L / 2 + 0.27, w * 0.41, 0.2, 0.42, 0.09, (i - 0.5) * -0.08, -0.55);
            cush(b, M.beigeFabric, (i - 0.5) * w * 0.3, 0.7, -L / 2 + 0.5, w * 0.3, 0.36, 0.14, 0.08, (i - 0.5) * -0.14, -0.25);
        }
        cush(b, throwM || M.sageFabric, 0, 0.68, -L / 2 + 0.64, w * 0.34, 0.24, 0.12, 0.07, 0.1, -0.28);
        return b;
    }
    function nightstand(p, x, z, ry, y, led) { BC(p, M.wood, x, y + 0.28, z, 0.5, 0.56, 0.42, ry); BC(p, M.woodDark, x, y + 0.42, z + 0.01, 0.44, 0.005, 0.43, ry); lampTable(p, x, y + 0.56, z, led); }
    function tv(p, x, y, z, ry, w, mat) {
        var t = grp(p); t.position.set(x, y, z); t.rotation.y = ry || 0;
        BC(t, M.black, 0, 0, 0, w, w * 0.5625, 0.04);
        var scr = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.97, w * 0.545), mat || M.blackGlass); scr.position.z = 0.022; t.add(scr); scr.userData.dyn = true;
        return { g: t, screen: scr };
    }
    function chair(p, x, y, z, ry, m) { var fc = furn('chair', p, x, y, z, ry, 1, { fabric: m, wood: M.woodDark }); if (fc) return fc; var c = grp(p); c.position.set(x, y, z); c.rotation.y = ry || 0; BC(c, m, 0, 0.46, 0, 0.46, 0.08, 0.46); BC(c, m, 0, 0.75, -0.21, 0.44, 0.5, 0.06); [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].forEach(function (l) { CY(c, M.woodDark, l[0], 0.22, l[1], 0.018, 0.014, 0.44, 6); }); return c; }
    /* carro elétrico: carroçaria paramétrica suave (superelipses), vidros panorâmicos, jantes com travões, faróis LED, espelhos e sombra de contacto */
    function car(p, x, y, z, ry) {
        var c = grp(p, 'carro-eletrico'); c.position.set(x, y, z); c.rotation.y = ry || 0;
        function ip(pts, v) { /* interpolação suave por troços (cosseno) */
            if (v <= pts[0][0]) return pts[0][1]; if (v >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
            for (var i = 0; i < pts.length - 1; i++) if (v <= pts[i + 1][0]) { var t = (v - pts[i][0]) / (pts[i + 1][0] - pts[i][0]); t = (1 - Math.cos(t * Math.PI)) / 2; return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t; }
        }
        function shell(zA, zB, fw, fb, ft, n, mat, nu, nv) {
            nu = nu || 64; nv = nv || 40;
            var pos = [], idx = [], i, j;
            for (i = 0; i <= nu; i++) {
                var t = i / nu, zz = zA + (zB - zA) * t, tau = 2 * t - 1, sc = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(tau), 9)), 1 / 9);
                var w = fw(zz) * sc, yb = fb(zz), yt = ft(zz), yc = (yb + yt) / 2, hh = (yt - yb) / 2 * sc;
                for (j = 0; j < nv; j++) {
                    var a = j / nv * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a);
                    pos.push(w * Math.sign(cs) * Math.pow(Math.abs(cs), 2 / n), yc + hh * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / n), zz);
                }
            }
            for (i = 0; i < nu; i++) for (j = 0; j < nv; j++) {
                var a0 = i * nv + j, a1 = i * nv + (j + 1) % nv, b0 = (i + 1) * nv + j, b1 = (i + 1) * nv + (j + 1) % nv;
                idx.push(a0, a1, b0, a1, b1, b0);
            }
            var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
            var m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; c.add(m); return m;
        }
        var BYT = [[-2.3, 0.8], [-2.1, 0.93], [-1.6, 0.99], [-0.4, 0.975], [0.7, 0.95], [1.3, 0.87], [2.0, 0.73], [2.35, 0.55]];
        var BYB = [[-2.3, 0.4], [-2.0, 0.25], [-1.2, 0.2], [1.2, 0.2], [2.0, 0.25], [2.35, 0.3]];
        var BW = [[-2.3, 0.82], [-2.0, 0.91], [-1.0, 0.935], [0.5, 0.94], [1.6, 0.925], [2.1, 0.87], [2.35, 0.76]];
        shell(-2.3, 2.36, function (z) { return ip(BW, z); }, function (z) { return ip(BYB, z); }, function (z) { return ip(BYT, z); }, 5, M.carPaint, 90, 44);
        function sideX(z, yy) { var w = ip(BW, z), yb = ip(BYB, z), yt = ip(BYT, z), yc = (yb + yt) / 2, hh = (yt - yb) / 2, dy = Math.min(0.999, Math.abs((yy - yc) / hh)); return w * Math.pow(1 - Math.pow(dy, 5), 1 / 5); }
        var CYT = [[-1.8, 0.95], [-1.4, 1.17], [-0.9, 1.38], [-0.1, 1.45], [0.45, 1.43], [0.85, 1.2], [1.14, 0.95]];
        var CW = [[-1.8, 0.7], [-1.0, 0.8], [0, 0.84], [0.8, 0.8], [1.14, 0.72]];
        var glassCar = new THREE.MeshPhysicalMaterial({ color: 0x0b1118, roughness: 0.04, metalness: 0.5, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: 0.02 });
        shell(-1.8, 1.14, function (z) { return ip(CW, z); }, function () { return 0.92; }, function (z) { return ip(CYT, z); }, 2.7, glassCar, 70, 36);
        /* linhas das portas, puxadores e retrovisores, encostados à superfície da carroçaria */
        [-1, 1].forEach(function (sd) {
            [0.55, -0.5, -1.35].forEach(function (zz, i) { var yy = 0.62, sx = sideX(zz, yy); var seam = BC(c, M.black, sd * (sx + 0.002), yy, zz, 0.006, 0.5, 0.014); seam.castShadow = false; });
            [0.2, -0.78].forEach(function (zz) { var yy = 0.86, sx = sideX(zz, yy); var h = BC(c, M.steel, sd * (sx + 0.004), yy, zz, 0.014, 0.022, 0.2); h.castShadow = false; });
            var mx = sideX(0.8, 0.95) + 0.07, mir = BC(c, M.carPaint, sd * mx, 0.98, 0.8, 0.12, 0.08, 0.17); mir.castShadow = true;
            BC(c, M.black, sd * (mx - 0.05), 0.96, 0.8, 0.07, 0.025, 0.05);
        });
        /* sombra de contacto */
        var sh = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 5.6), new THREE.MeshBasicMaterial({ map: canvasTex(128, 256, function (g, w, h) { var gr = g.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, h / 2); gr.addColorStop(0, 'rgba(0,0,0,.72)'); gr.addColorStop(0.55, 'rgba(0,0,0,.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.save(); g.translate(w / 2, h / 2); g.scale(1, 1); g.translate(-w / 2, -h / 2); g.fillRect(0, 0, w, h); g.restore(); }), transparent: true, depthWrite: false, opacity: 0.9 }));
        sh.rotation.x = -Math.PI / 2; sh.position.set(0, 0.014, 0.02); sh.castShadow = false; sh.receiveShadow = false; sh.renderOrder = 1; c.add(sh);
        /* rodas: pneu com flanco, jante de 5 raios, disco e pinça de travão */
        var tireG = new THREE.LatheGeometry([[0.22, -0.115], [0.3, -0.118], [0.342, -0.1], [0.358, -0.06], [0.362, 0], [0.358, 0.06], [0.342, 0.1], [0.3, 0.118], [0.22, 0.115]].map(function (q) { return new THREE.Vector2(q[0], q[1]); }), 36);
        var rimG = new THREE.CylinderGeometry(0.236, 0.236, 0.05, 36), dishG = new THREE.CylinderGeometry(0.18, 0.2, 0.03, 30), hubG = new THREE.CylinderGeometry(0.05, 0.05, 0.075, 18), discG = new THREE.CylinderGeometry(0.17, 0.17, 0.02, 30), spokeG = new THREE.BoxGeometry(0.2, 0.032, 0.03);
        var tireM = std({ color: 0x0c0c0d, roughness: 0.92 }), rimM = std({ color: 0xcfd3d6, roughness: 0.22, metalness: 0.95, envMapIntensity: 1.6 }), caliM = std({ color: 0xb4272b, roughness: 0.4, metalness: 0.5 });
        [[-1, 1.42], [1, 1.42], [-1, -1.4], [1, -1.4]].forEach(function (w) {
            var sd = w[0], wg = new THREE.Group(); wg.position.set(sd * 0.86, 0.362, w[1]); wg.rotation.z = Math.PI / 2; c.add(wg);
            var t = new THREE.Mesh(tireG, tireM); t.castShadow = true; wg.add(t);
            var rim = new THREE.Mesh(rimG, rimM); rim.position.y = sd * 0.085; wg.add(rim);
            var dish = new THREE.Mesh(dishG, M.dark); dish.position.y = sd * 0.07; wg.add(dish);
            for (var k = 0; k < 5; k++) { var sp = new THREE.Mesh(spokeG, rimM); sp.position.set(Math.cos(k * 1.2566) * 0.11, sd * 0.1, Math.sin(k * 1.2566) * 0.11); sp.rotation.y = -k * 1.2566; wg.add(sp); }
            var hub = new THREE.Mesh(hubG, M.steel); hub.position.y = sd * 0.1; wg.add(hub);
            var disc = new THREE.Mesh(discG, M.steel); disc.position.y = -sd * 0.02; wg.add(disc);
            var cal = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.07), caliM); cal.position.set(0.17, -sd * 0.02, 0.02); wg.add(cal);
            /* cava da roda: disco escuro na lateral da carroçaria */
            var arch = new THREE.Mesh(new THREE.CircleGeometry(0.43, 32), new THREE.MeshBasicMaterial({ color: 0x050607 })); arch.position.set(sd * 0.944, 0.4, w[1]); arch.rotation.y = sd * Math.PI / 2; c.add(arch);
        });
        /* faróis LED finos, barra traseira, grelha inferior, matrícula e porta de carga */
        var headLed = std({ color: 0xf4f8ff, emissive: 0xdcecff, emissiveIntensity: 2.8 }), tailLed = std({ color: 0x5a0b0b, emissive: 0xff1a1a, emissiveIntensity: 2.2 });
        [-1, 1].forEach(function (sd) {
            var hl = BC(c, headLed, sd * 0.56, 0.7, 2.285, 0.42, 0.03, 0.04); hl.rotation.y = -sd * 0.16; hl.castShadow = false;
            var hb = BC(c, M.black, sd * 0.56, 0.7, 2.27, 0.5, 0.07, 0.04); hb.rotation.y = -sd * 0.16; hb.castShadow = false;
        });
        BC(c, tailLed, 0, 0.88, -2.26, 1.25, 0.04, 0.03).castShadow = false;
        BC(c, M.black, 0, 0.42, 2.3, 0.95, 0.13, 0.04);
        BC(c, M.black, 0, 0.29, 2.28, 1.1, 0.05, 0.05);
        var pc = canvasTex(256, 64, function (g, w, h) { g.fillStyle = '#f4f4ef'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1b2a44'; g.lineWidth = 4; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = '#16233a'; g.font = '700 38px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EAJ-24-EV', w / 2, h / 2 + 2); });
        var plate = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.11), new THREE.MeshBasicMaterial({ map: pc })); plate.position.set(0, 0.5, 2.325); c.add(plate);
        var plate2 = plate.clone(); plate2.position.set(0, 0.7, -2.27); plate2.rotation.y = Math.PI; c.add(plate2);
        BC(c, M.black, -0.935, 0.86, -1.9, 0.012, 0.06, 0.1);
        return c;
    }

    /* estores e cortinas motorizados */
    function rollerBlind(p, axis, c, a0, a1, yTop, yBot, room) {
        var h = yTop - yBot;
        if (!room.blindMat) room.blindMat = std({ color: 0xe4d9c4, roughness: 0.85, side: THREE.DoubleSide });
        var m = axis === 'x' ? BC(p, room.blindMat, (a0 + a1) / 2, yTop - h / 2, c, a1 - a0, h, 0.025) : BC(p, room.blindMat, c, yTop - h / 2, (a0 + a1) / 2, 0.025, h, a1 - a0);
        m.castShadow = true; dyn(m);
        var box = axis === 'x' ? BC(p, M.white, (a0 + a1) / 2, yTop + 0.06, c, a1 - a0 + 0.06, 0.12, 0.12) : BC(p, M.white, c, yTop + 0.06, (a0 + a1) / 2, 0.12, 0.12, a1 - a0 + 0.06);
        var o = { t: 0, set: function (k) { m.scale.y = Math.max(0.02, k); m.position.y = yTop - h * Math.max(0.02, k) / 2; m.visible = k > 0.03; } };
        o.set(0); room.blinds.push(o); return o;
    }
    var curtainGeo = (function () {
        var g = new THREE.PlaneGeometry(1, 1, 24, 1), pa = g.attributes.position;
        for (var i = 0; i < pa.count; i++) pa.setZ(i, Math.sin(pa.getX(i) * Math.PI * 12) * 0.035);
        g.computeVertexNormals(); return g;
    })();
    function curtains(p, axis, c, a0, a1, yTop, yBot, room) {
        var sheer = std({ color: 0xf7f4ee, roughness: 1, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
        var half = (a1 - a0) / 2, h = yTop - yBot, parts = [];
        [0, 1].forEach(function (side) {
            var m = new THREE.Mesh(curtainGeo, sheer); m.castShadow = true; dyn(m);
            if (axis === 'z') m.rotation.y = Math.PI / 2;
            p.add(m); parts.push(m);
        });
        var rail = axis === 'x' ? BC(p, M.black, (a0 + a1) / 2, yTop + 0.03, c, a1 - a0, 0.03, 0.04) : BC(p, M.black, c, yTop + 0.03, (a0 + a1) / 2, 0.04, 0.03, a1 - a0);
        var o = { t: 0, set: function (k) {
            var w = Math.max(0.18, half * Math.max(0.12, k));
            parts.forEach(function (m, i) {
                m.scale.set(w, h, 1);
                var a = i === 0 ? a0 + w / 2 : a1 - w / 2;
                if (axis === 'x') m.position.set(a, yBot + h / 2, c); else m.position.set(c, yBot + h / 2, a);
            });
        } };
        o.set(0); room.blinds.push(o); return o;
    }
    /* ar condicionado de parede com aba móvel e luz de estado */
    function acUnit(p, x, y, z, ry, room) {
        var a = grp(p); a.position.set(x, y, z); a.rotation.y = ry || 0;
        BC(a, M.whiteGloss, 0, 0, 0, 0.95, 0.3, 0.22);
        var flap = BC(a, M.white, 0, -0.14, 0.08, 0.9, 0.03, 0.1); dyn(flap);
        var ledM = std({ color: 0x223344, emissive: 0x3aa0ff, emissiveIntensity: 0 });
        BC(a, ledM, 0.38, -0.05, 0.112, 0.05, 0.015, 0.005);
        var air = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: airTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
        air.position.set(0, -0.55, 0.35); air.rotation.x = -0.9; a.add(air); dyn(air);
        room.ac = { flap: flap, led: ledM, air: air };
        return a;
    }
    var airTex = canvasTex(64, 128, function (g, w, h) { for (var i = 0; i < 7; i++) { var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(200,230,255,.0)'); gr.addColorStop(0.5, 'rgba(200,230,255,.55)'); gr.addColorStop(1, 'rgba(200,230,255,0)'); g.fillStyle = gr; g.fillRect(i * 9 + 2, 0, 2, h); } }, 1, 1, false);
    /* painel de climatização com ecrã (textura atualizada) */
    function thermostat(p, x, y, z, ry, room) {
        var c = document.createElement('canvas'); c.width = 128; c.height = 128;
        var tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
        var m = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
        BC(p, M.black, x, y, z, ry ? 0.02 : 0.14, 0.14, ry ? 0.14 : 0.02);
        m.position.set(x, y, z); m.rotation.y = ry || 0; m.translateZ(0.012); p.add(m); dyn(m);
        room.thermo = { c: c, tex: tex };
    }

    /* ── ROUPEIRO INTELIGENTE (suíte principal): prateleiras por categoria ── */
    function textPlate(text, w, h, col, bg) {
        var c = document.createElement('canvas'); c.width = 256; c.height = 64; var g = c.getContext('2d');
        g.fillStyle = bg || '#1a2a33'; g.fillRect(0, 0, 256, 64); g.fillStyle = col || '#f0c98d'; g.font = '700 30px Outfit, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 34);
        var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
        return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
    }
    function buildCloset(p, y, room) {
        var xB = -1.96, xF = -1.3, z0 = 3.3, z1 = 4.88, top = C - 0.1, bot = y + 0.08;
        B(p, M.walnut, xB - 0.03, xB + 0.02, bot, top, z0, z1);
        B(p, M.walnut, xB - 0.03, xF, bot, bot + 0.08, z0, z1); B(p, M.walnut, xB - 0.03, xF, top - 0.06, top, z0, z1);
        B(p, M.walnut, xB - 0.03, xF, bot, top, z0, z0 + 0.05); B(p, M.walnut, xB - 0.03, xF, bot, top, z1 - 0.05, z1); B(p, M.walnut, xB - 0.03, xF, bot, top, 4.07, 4.12);
        [0.24, 0.52, 0.8].forEach(function (h) { B(p, M.woodDark, xB, xF, y + h, y + h + 0.035, z0 + 0.05, z1 - 0.05); });
        B(p, M.woodDark, xB, xF, y + 1.28, y + 1.315, 4.12, z1 - 0.05); B(p, M.woodDark, xB, xF, y + 1.7, y + 1.735, 4.12, z1 - 0.05); B(p, M.woodDark, xB, xF, y + 2.12, y + 2.155, 4.12, z1 - 0.05);
        B(p, M.brass, xB + 0.06, xB + 0.1, y + 2.1, y + 2.12, z0 + 0.12, 4.02); B(p, M.brass, xB + 0.06, xB + 0.1, y + 2.1, y + 2.12, 4.17, z1 - 0.12);
        var clLed = ledMat(0xfff0d6); clLed.emissiveIntensity = 1.7; room.led.push(clLed);
        B(p, clLed, xB - 0.01, xB + 0.05, top - 0.07, top - 0.045, z0 + 0.08, z1 - 0.08, true);
        B(p, clLed, xF - 0.02, xF + 0.02, bot + 0.1, bot + 0.13, z0 + 0.08, z1 - 0.08, true);
        var pl = new THREE.PointLight(0xffe6c4, 0.9, 2.8, 2); pl.position.set(-0.85, y + 2.25, 4.1); p.add(pl);
        var l1 = textPlate('INVERNO', 0.5, 0.11); l1.position.set(xF + 0.005, y + 2.42, 3.72); l1.rotation.y = Math.PI / 2; l1.userData.dyn = true; p.add(l1);
        var l2 = textPlate('VERÃO', 0.42, 0.11); l2.position.set(xF + 0.005, y + 2.42, 4.5); l2.rotation.y = Math.PI / 2; l2.userData.dyn = true; p.add(l2);
        var l3 = textPlate('CALÇADOS', 0.5, 0.1, '#f5efe4', '#3a2a1e'); l3.position.set(xF + 0.005, y + 0.95, 4.1); l3.rotation.y = Math.PI / 2; l3.userData.dyn = true; p.add(l3);
        var cats = {};
        function newCat(k) { var g = grp(p, 'roupeiro-' + k); dyn(g); cats[k] = g; return g; }
        function tag(obj, k) { obj.traverse(function (o) { if (o.isMesh) { o.userData.closetCat = k; o.castShadow = true; o.receiveShadow = true; } }); }
        /* INVERNO: casacos compridos e malhas no varão da esquerda */
        var gi = newCat('inverno');
        [[3.48, M.navyFabric], [3.68, M.greyFabric], [3.88, M.cognac]].forEach(function (c) { cush(gi, c[1], -1.6, y + 1.48, c[0], 0.22, 1.12, 0.28, 0.06); });
        cush(gi, M.terracotta, -1.62, y + 1.12, 3.62, 0.34, 0.3, 0.32, 0.05); cush(gi, M.beigeFabric, -1.62, y + 1.44, 3.62, 0.36, 0.3, 0.32, 0.05);
        B(gi, M.creamLight, -1.82, -1.38, y + 2.2, y + 2.44, 3.52, 3.96); tag(gi, 'inverno');
        /* VERÃO: camisas e vestidos leves no varão da direita e roupa dobrada nas prateleiras */
        var gv = newCat('verao');
        [[4.24, M.linen], [4.42, M.sageFabric], [4.6, M.creamLight], [4.76, M.navyFabric]].forEach(function (c) { cush(gv, c[1], -1.6, y + 1.6, c[0], 0.2, 0.95, 0.24, 0.055); });
        [[y + 1.76, 4.32, M.creamLight], [y + 1.76, 4.6, M.sageFabric], [y + 1.34, 4.3, M.linen], [y + 1.34, 4.62, M.cognac], [y + 0.92, 4.34, M.beigeFabric], [y + 0.92, 4.62, M.creamLight]].forEach(function (f) { BC(gv, f[2], -1.62, f[0], f[1], 0.4, 0.09, 0.28); });
        BC(gv, M.terracotta, -1.62, y + 1.86, 3.76, 0.36, 0.14, 0.38); tag(gv, 'verao');
        /* CALÇADOS: ténis, botas e sapatos alinhados na sapateira */
        var gc = newCat('calcados');
        var shoeCols = [M.creamLight, M.cognac, M.black, M.terracotta, M.linen, M.navyFabric, M.beigeFabric, M.cognac, M.black, M.creamLight];
        var shoeZ = [3.46, 3.66, 3.86, 4.3, 4.5, 4.7, 4.86];
        [0.275, 0.555, 0.835].forEach(function (h, row) {
            shoeZ.forEach(function (sz, q) {
                var m = shoeCols[(q + row * 3) % shoeCols.length];
                BC(gc, m, -1.46, y + h + 0.055, sz, 0.27, 0.075, 0.085);
                BC(gc, m, -1.5, y + h + 0.105, sz, 0.14, 0.07, 0.085);
                BC(gc, M.white, -1.4, y + h + 0.014, sz, 0.17, 0.022, 0.09);
            });
        });
        tag(gc, 'calcados');
        /* ACESSÓRIOS: malas, chapéus e caixas nas prateleiras de cima */
        var ga = newCat('acessorios');
        BC(ga, M.cognac, -1.62, y + 2.3, 4.3, 0.38, 0.26, 0.3); BC(ga, M.black, -1.62, y + 2.3, 4.62, 0.36, 0.24, 0.28);
        CY(ga, M.linen, -1.62, y + 2.24, 3.72, 0.25, 0.25, 0.035, 20); CY(ga, M.beigeFabric, -1.62, y + 2.23, 3.72, 0.14, 0.16, 0.14, 16); BC(ga, M.brass, -1.56, y + 2.41, 3.72, 0.03, 0.03, 0.06);
        tag(ga, 'acessorios');
        var picks = []; Object.keys(cats).forEach(function (k) { cats[k].traverse(function (o) { if (o.isMesh) picks.push(o); }); });
        room.closet = { cats: cats, led: clLed, light: pl, cur: 'tudo', picks: picks, groups: { inverno: gi, verao: gv, calcados: gc, acessorios: ga } };
    }
    /* ── CASA DE BANHO PRIVATIVA (suítes 2 e 3): cabine compacta em vidro com duche, sanita e lavatório ── */
    function ensuite(p, y, x0, x1, z0, z1, room) {
        var xr = x1 - 0.06;
        B(p, M.marble, x0 + 0.03, x1 - 0.02, y + 0.02, y + 0.055, z0 + 0.02, z1 - 0.02, true);
        function paneX(x, za, zb) { var g = B(p, M.glass, x - 0.012, x + 0.012, y + 0.05, y + 2.15, za, zb, true); g.castShadow = false; g.userData.keep = true; B(p, M.brass, x - 0.025, x + 0.025, y + 2.15, y + 2.2, za, zb); }
        function paneZ(z, xa, xb) { var g = B(p, M.glass, xa, xb, y + 0.05, y + 2.15, z - 0.012, z + 0.012, true); g.castShadow = false; g.userData.keep = true; B(p, M.brass, xa, xb, y + 2.15, y + 2.2, z - 0.025, z + 0.025); }
        paneX(x0, z0 + 0.02, z1 - 0.02); paneZ(z1, x0 + 0.95, x1 - 0.02);
        CY(p, M.brass, x0, y + 1.1, z1, 0.022, 0.022, 2.1, 10); CY(p, M.brass, x0 + 0.95, y + 1.1, z1, 0.022, 0.022, 2.1, 10);
        /* móvel suspenso em nogueira, tampo em mármore, lavatório e espelho redondo com LED */
        B(p, M.walnut, x0 + 0.12, x0 + 0.92, y + 0.38, y + 0.8, z0 + 0.04, z0 + 0.52); B(p, M.marble, x0 + 0.1, x0 + 0.95, y + 0.8, y + 0.84, z0 + 0.02, z0 + 0.56);
        var led = ledMat(0xfff2de); room.led.push(led);
        B(p, led, x0 + 0.16, x0 + 0.88, y + 0.37, y + 0.385, z0 + 0.5, z0 + 0.54, true);
        CY(p, M.porcelain, x0 + 0.53, y + 0.9, z0 + 0.3, 0.17, 0.14, 0.08, 22); CY(p, M.black, x0 + 0.53, y + 1.0, z0 + 0.08, 0.01, 0.01, 0.22, 8);
        var mir = new THREE.Mesh(new THREE.CircleGeometry(0.3, 36), M.mirror); mir.position.set(x0 + 0.53, y + 1.62, z0 + 0.045); p.add(mir);
        var rim = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.012, 8, 40), led); rim.position.set(x0 + 0.53, y + 1.62, z0 + 0.045); p.add(rim);
        /* duche no canto do fundo, com coluna, chuveiro de teto e resguardo */
        B(p, M.tile, xr - 0.86, xr, y + 0.055, y + 0.085, z0 + 0.6, z0 + 1.5, true);
        var sg = B(p, M.glass, xr - 0.88, xr - 0.855, y + 0.06, y + 2.05, z0 + 0.58, z0 + 1.5, true); sg.castShadow = false; sg.userData.keep = true; B(p, M.black, xr - 0.89, xr - 0.845, y + 2.05, y + 2.09, z0 + 0.56, z0 + 1.52);
        CY(p, M.black, xr - 0.42, y + 2.1, z0 + 1.05, 0.15, 0.15, 0.018, 22); CY(p, M.black, xr - 0.42, y + 2.02, z0 + 1.05, 0.009, 0.009, 0.18, 8); CY(p, M.black, xr - 0.42, y + 1.25, z0 + 0.96, 0.018, 0.018, 0.55, 10);
        /* sanita suspensa */
        var tz = z0 + Math.min(1.92, (z1 - z0) - 0.6);
        BC(p, M.porcelain, xr - 0.3, y + 0.44, tz, 0.4, 0.38, 0.55); B(p, M.whiteGloss, xr - 0.09, xr - 0.03, y + 0.78, y + 1.42, tz - 0.22, tz + 0.22);
        /* toalheiro, pendente e LED de teto */
        CY(p, M.brass, x0 + 0.09, y + 1.35, z0 + 1.35, 0.014, 0.014, 0.6, 8); cush(p, M.linen, x0 + 0.14, y + 1.33, z0 + 1.35, 0.07, 0.44, 0.36, 0.03);
        B(p, led, x0 + 0.2, x1 - 0.2, y + 2.72, y + 2.74, z0 + 0.9, z0 + 1.05, true);
        CY(p, M.black, x0 + 0.5, y + 2.86, z0 + 1.2, 0.16, 0.16, 0.02, 22);
    }

    /* ═════════════════ DIVISÕES ═════════════════ */
    var ROOMS = {}, ROOM_ORDER = ['sala', 'cozinha', 'suite', 'banhosuite', 'quarto2', 'quarto3', 'banho', 'escada', 'jardim', 'entrada', 'garagem', 'ginasio'];
    function room(key, o) {
        var r = { key: key, name: o.name, floor: o.floor, box: o.box, y: o.floor ? U : G, h: o.h || (o.floor ? C - U : U - 0.3 - G),
            eye: o.eye, look: o.look, hot: o.hot, blinds: [], led: [], phase: 'depois', on: { luz: true, persianas: false, clima: false },
            temp: 22, sw: {}, mats: [] };
        var par = o.floor ? upper : ground;
        r.grp = grp(par, key);
        r.after = grp(r.grp, key + '-depois'); r.after.userData.toggle = true;
        r.before = grp(r.grp, key + '-antes'); r.before.userData.toggle = true; r.before.visible = false;
        r.after.userData.fy = r.y; r.before.userData.fy = r.y; r.grp.userData.fy = r.y;
        var L = ledMat(); r.led.push(L); r.L = L;
        r.ceilY = o.ceilY || ((o.floor || key === 'sala') ? C : U - 0.3);
        if (o.light !== false) {
            var pl = new THREE.PointLight(0xffe2bd, 0, 12, 2);
            var b = r.box; pl.position.set((b[0] + b[1]) / 2, r.y + r.h - 0.9, (b[2] + b[3]) / 2); par.add(pl); r.light = pl;
            pl.castShadow = false; pl.shadow.mapSize.set(lowEnd ? 256 : 512, lowEnd ? 256 : 512); pl.shadow.bias = -0.004; pl.shadow.normalBias = 0.03; pl.shadow.camera.near = 0.15; pl.shadow.camera.far = 12; pl.shadow.radius = 3;
            r.lightMax = o.lux || 1.15;
            /* focos embutidos no teto: aro escuro + lente emissiva (acendem/apagam com a luz da divisão) */
            var nx = (b[1] - b[0]) > 6 ? 3 : 2, nz = (b[3] - b[2]) > 7 ? 3 : 2, cy = r.ceilY;
            for (var ix = 0; ix < nx; ix++) for (var iz = 0; iz < nz; iz++) {
                var dx = lerp(b[0] + 1.0, b[1] - 1.0, nx === 1 ? 0.5 : ix / (nx - 1)), dz = lerp(b[2] + 1.0, b[3] - 1.0, nz === 1 ? 0.5 : iz / (nz - 1));
                var ring = CY(r.after, M.black, dx, cy - 0.012, dz, 0.09, 0.09, 0.024, 20); ring.castShadow = false;
                var lens = CY(r.after, L, dx, cy - 0.028, dz, 0.058, 0.058, 0.008, 20); lens.castShadow = false;
            }
        }
        ROOMS[key] = r; return r;
    }
    /* pavimento e paredes que mudam entre "antes" e "depois" */
    function surf(r, mesh, after, before) { r.mats.push({ mesh: mesh, a: after, b: before }); return mesh; }
    function floorOf(r, x0, x1, z0, z1, after, before) { return surf(r, B(r.grp, after, x0, x1, r.y, r.y + 0.02, z0, z1, true), after, before); }

    /* ── SALA (junto à porta de entrada; parede de TV a nascente e escadaria aberta a poente) ── */
    var sala = room('sala', { name: 'Sala principal', floor: 0, box: [-0.72, 5, -5, 5], h: U - 0.3 - G, ceilY: U - 0.3, eye: [-0.3, G + 1.75, 3.6], look: [4.3, G + 1.2, -2.4], hot: [2.2, G + 2.0, 4.4], lux: 1.6 });
    floorOf(sala, -2, 5, -5, 5, M.beigeStone, M.carpet);
    surf(sala, B(sala.grp, M.wallIn, -2, 5, G, U - 0.3, -4.99, -4.97, true), M.wallIn, M.oldWall);
    var salaMov = grp(sala.after, 'sala-conteudo');
    var salaPrev = grp(sala.before, 'sala-antes');
    (function (p) {
        var y = G;
        /* parede de TV e lareira linear em ripado de nogueira, na parede nascente */
        B(p, M.slats, 4.81, 4.92, y, U - 0.42, -4.6, 0.2);
        var fire = B(p, M.blackGlass, 4.77, 4.81, y + 0.45, y + 0.85, -3.4, -1.0, true); fire.userData.keep = true;
        var flameC = document.createElement('canvas'); flameC.width = 256; flameC.height = 64;
        var flameT = new THREE.CanvasTexture(flameC); flameT.encoding = THREE.sRGBEncoding;
        var flame = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.36), new THREE.MeshBasicMaterial({ map: flameT, transparent: true, toneMapped: false, depthWrite: false }));
        flame.position.set(4.75, y + 0.64, -2.2); flame.rotation.y = -Math.PI / 2; p.add(flame); dyn(flame);
        sala.fire = { c: flameC, tex: flameT, mesh: flame };
        B(p, M.marble, 4.35, 4.81, y + 0.0, y + 0.4, -4.4, 0.0);
        var t = tv(p, 4.78, y + 1.75, -2.2, -Math.PI / 2, 2.4); sala.tv = t;
        B(p, M.black, 4.72, 4.82, y + 0.92, y + 1.02, -3.3, -1.1); /* barra de som */
        /* sofás, poltronas e mesa de centro em mármore, virados para a parede de TV */
        sofa(p, 1.6, -2.2, Math.PI / 2, 3.2, M.cream, y);
        armchair(p, 3.2, 0.5, Math.PI * 0.866, M.cognac, y);
        armchair(p, 3.1, -3.9, Math.PI * 0.18, M.cognac, y);
        rug(p, 2.9, -2.2, 2.9, 4.4, 0);
        /* mesa de centro em mármore com tampo inferior e base em latão escovado */
        CY(p, M.marble, 2.9, y + 0.4, -2.2, 0.68, 0.68, 0.07, 40); CY(p, M.marble, 2.9, y + 0.22, -2.2, 0.5, 0.5, 0.035, 32);
        CY(p, M.brass, 2.9, y + 0.17, -2.2, 0.34, 0.38, 0.3, 28);
        /* livros, tabuleiro e jarra de flores brancas */
        BC(p, M.navyFabric, 2.6, y + 0.45, -2.4, 0.28, 0.035, 0.2); BC(p, M.beigeFabric, 2.6, y + 0.48, -2.38, 0.24, 0.03, 0.18);
        CY(p, M.pot, 3.2, y + 0.5, -2.34, 0.055, 0.075, 0.16, 18);
        for (var f = 0; f < 9; f++) { var fa = f * 2.4, fr = 0.05 + (f % 3) * 0.025; CY(p, M.plant2, 3.2 + Math.cos(fa) * fr, y + 0.66 + (f % 2) * 0.045, -2.34 + Math.sin(fa) * fr, 0.006, 0.006, 0.2, 5); SP(p, M.creamLight, 3.2 + Math.cos(fa) * fr * 1.7, y + 0.79 + (f % 2) * 0.055, -2.34 + Math.sin(fa) * fr * 1.7, 0.045, 1, 0.8, 1, 1); }
        CY(p, M.woodDark, 3.42, y + 0.46, -2.02, 0.11, 0.13, 0.035, 20); SP(p, M.terracotta, 3.45, y + 0.49, -2.03, 0.045, 1, 1, 1, 1); SP(p, M.foliage2, 3.38, y + 0.49, -1.99, 0.045, 1, 1, 1, 1);
        /* consola e galeria de quadros na parede norte, ao lado da janela alta */
        B(p, M.wood, 0.4, 2.3, y, y + 0.75, -4.97, -4.55);
        frameArt(p, 0.75, y + 2.0, -4.94, 0, 0.6, 0.8, M.leafArt); frameArt(p, 1.5, y + 2.2, -4.94, 0, 0.55, 0.42, M.abstract);
        frameArt(p, 1.5, y + 1.62, -4.94, 0, 0.55, 0.42, M.leafArt); frameArt(p, 2.2, y + 2.05, -4.94, 0, 0.6, 0.8, M.abstract);
        /* mesa de jantar em nogueira junto ao envidraçado do jardim */
        cush(p, M.walnut, 2.6, y + 0.76, 3.0, 2.2, 0.08, 1.05, 0.06);
        B(p, M.woodDark, 1.65, 1.75, y, y + 0.72, 2.6, 2.7); B(p, M.woodDark, 3.45, 3.55, y, y + 0.72, 2.6, 2.7);
        B(p, M.woodDark, 1.65, 1.75, y, y + 0.72, 3.3, 3.4); B(p, M.woodDark, 3.45, 3.55, y, y + 0.72, 3.3, 3.4);
        [2.0, 2.6, 3.2].forEach(function (dx) { chair(p, dx, y, 2.35, 0, M.beigeFabric); chair(p, dx, y, 3.65, Math.PI, M.beigeFabric); });
        CY(p, M.pot, 2.6, y + 0.92, 3.0, 0.08, 0.1, 0.22, 20); for (var ff = 0; ff < 7; ff++) { var aa = ff * 2.4; SP(p, M.creamLight, 2.6 + Math.cos(aa) * 0.1, y + 1.14 + (ff % 3) * 0.045, 3.0 + Math.sin(aa) * 0.1, 0.055, 1, 0.8, 1, 1); }
        plant(p, 4.5, 4.4, 1.0, y, true); plant(p, -0.25, -4.5, 0.8, y);
        lampFloor(p, 0.45, y, -0.3, sala.L);
        /* candeeiro suspenso de design: anéis de luz sobre a mesa de centro */
        var ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.04, 12, 72), sala.L); ring.rotation.x = Math.PI / 2; ring.position.set(2.9, U - 0.95, -2.2); p.add(ring);
        var ringB = new THREE.Mesh(new THREE.TorusGeometry(0.93, 0.018, 8, 72), M.brass); ringB.rotation.x = Math.PI / 2; ringB.position.set(2.9, U - 0.95, -2.2); p.add(ringB);
        var ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 12, 56), sala.L); ring2.rotation.x = Math.PI / 2; ring2.position.set(2.9, U - 0.68, -2.2); p.add(ring2);
        var ring3 = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 12, 44), M.brass); ring3.rotation.x = Math.PI / 2; ring3.position.set(2.9, U - 0.42, -2.2); p.add(ring3);
        var ring4 = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.024, 12, 44), sala.L); ring4.rotation.x = Math.PI / 2; ring4.position.set(2.9, U - 0.42, -2.2); p.add(ring4);
        [[0.85, 0], [-0.85, 0], [0, 0.85], [0, -0.85]].forEach(function (a) { CY(p, M.black, 2.9 + a[0], U - 0.62, -2.2 + a[1], 0.004, 0.004, 0.64, 4); });
        /* sanca com LED no teto e colunas de som embutidas */
        B(p, sala.L, -0.6, 4.9, U - 0.36, U - 0.34, 4.6, 4.7, true); B(p, sala.L, -0.6, 4.9, U - 0.36, U - 0.34, -4.8, -4.7, true);
        BC(p, M.black, 0.7, U - 0.6, -4.9, 0.2, 0.3, 0.05); BC(p, M.black, 3.9, U - 0.6, -4.9, 0.2, 0.3, 0.05);
        acUnit(p, 4.86, U - 0.9, 3.4, -Math.PI / 2, sala);
        thermostat(p, 4.85, y + 1.4, -4.97, 0, sala);
        rollerBlind(p, 'x', 5.04, -1.98, 4.98, U - 0.08, y + 0.01, sala);
        /* cortinas de linho transparente do chão ao teto */
        curtains(p, 'x', 5.005, -1.98, 4.96, U - 0.1, y + 0.02, sala);
        /* estore da janela alta da parede norte */
        rollerBlind(p, 'x', -4.9, 2.45, 4.15, U - 0.45, y + 0.9, sala);
    })(salaMov);
    (function (p) { /* antes: sala vazia, alcatifa e plafonier */
        CY(p, M.oldWhite, 2.0, U - 0.36, 0, 0.3, 0.3, 0.06, 20);
    })(salaPrev);

    /* ── ESCADARIA: dentro da sala, em vão de pé-direito duplo, degraus flutuantes e guarda em vidro ── */
    var escada = room('escada', { name: 'Escadaria', floor: 0, box: [-2, -0.72, -3.9, 1.05], h: C - G, eye: [4.0, G + 1.75, 1.4], look: [-1.3, G + 2.3, -2.2], hot: [-1.35, G + 2.4, -1.4], light: false });
    escada.L = sala.L; escada.led = [];
    var stepLed = ledMat(0xffe0b0); escada.led.push(stepLed); escada.stepLed = stepLed;
    (function () {
        var n = 16, z0 = 0.95, z1 = -3.85, rise = (U - G) / n, run = (z0 - z1) / n;
        for (var i = 0; i < n; i++) {
            var y = G + rise * (i + 1), za = z0 - run * i;
            var t = B(escada.grp, M.floor, -1.95, -0.8, y - 0.07, y, za - run - 0.02, za, false);
            surf(escada, t, M.floor, M.carpet);
            /* fita LED contínua sob o nariz de cada degrau */
            B(escada.after, stepLed, -1.93, -0.82, y - 0.082, y - 0.071, za - run + 0.015, za - run + 0.07, true);
            B(escada.after, M.woodDark, -1.95, -0.8, y - 0.152, y - 0.07, za - 0.035, za - 0.02, true);
        }
        /* aparador e espelho redondo junto ao arranque da escada */
        var md = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), M.mirror); md.position.set(-1.985, G + 1.65, 2.6); md.rotation.y = Math.PI / 2; escada.after.add(md);
        var mdr = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.035, 10, 48), M.brass); mdr.position.set(-1.98, G + 1.65, 2.6); mdr.rotation.y = Math.PI / 2; escada.after.add(mdr);
        B(escada.after, M.walnut, -1.99, -1.6, G, G + 0.8, 2.15, 3.05); B(escada.after, M.marble, -2.01, -1.57, G + 0.8, G + 0.84, 2.1, 3.1, true);
        CY(escada.after, M.pot, -1.8, G + 0.95, 2.6, 0.06, 0.08, 0.22, 18);
        for (var qf = 0; qf < 7; qf++) { var qa = qf * 2.4; SP(escada.after, M.creamLight, -1.8 + Math.cos(qa) * 0.08, G + 1.18 + (qf % 2) * 0.05, 2.6 + Math.sin(qa) * 0.08, 0.05, 1, 0.8, 1, 1); }
        /* guarda em vidro e corrimão minimalista do lado da sala */
        var gr = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.glassRail); gr.userData.dyn = true;
        var len = Math.hypot(z0 - z1, U - G);
        gr.scale.set(len, 1.0, 1); gr.position.set(-0.78, (G + U) / 2 + 0.55, (z0 + z1) / 2); gr.rotation.set(-Math.atan2(U - G, z0 - z1), Math.PI / 2, 0, 'YXZ');
        escada.after.add(gr);
        var hr = BC(escada.after, M.brass, -0.78, (G + U) / 2 + 1.06, (z0 + z1) / 2, 0.04, 0.04, len); hr.rotation.x = Math.atan2(U - G, z0 - z1);
        /* antes: corrimão em madeira com balaústres */
        var hr2 = BC(escada.before, M.oak, -0.8, (G + U) / 2 + 0.95, (z0 + z1) / 2, 0.06, 0.06, len); hr2.rotation.x = Math.atan2(U - G, z0 - z1);
        for (var k = 0; k < n; k += 1) CY(escada.before, M.oak, -0.8, G + rise * (k + 1) + 0.45, z0 - run * k - run / 2, 0.018, 0.018, 0.9, 6);
        /* suspensão de esferas no vão de pé-direito duplo */
        for (var s = 0; s < 7; s++) { var len2 = 1.0 + (s % 3) * 0.8; CY(escada.after, M.black, -1.6 + (s % 2) * 0.32, C - len2 / 2, 0.6 - s * 0.68, 0.004, 0.004, len2, 4); SP(escada.after, sala.L, -1.6 + (s % 2) * 0.32, C - len2 - 0.1, 0.6 - s * 0.68, 0.12, 1, 1, 1, 2); }
    })();

    /* ── COZINHA GOURMET (no antigo espaço da sala; mobiliário deslocado -7,7 m em X) ── */
    var coz = room('cozinha', { name: 'Cozinha gourmet', floor: 0, box: [-10, -2, -5, 5], eye: [-3.7, G + 1.7, 4.0], look: [-7.7, G + 1.0, -2.6], hot: [-6.4, G + 2.0, 4.3], lux: 1.35 });
    floorOf(coz, -10, -2, -5, 5, M.floor, M.laminate);
    surf(coz, B(coz.grp, M.wallIn, -10, -2, G, U - 0.3, -4.99, -4.97, true), M.wallIn, M.oldWall);
    surf(coz, B(coz.grp, M.wallIn, -9.99, -9.97, G, U - 0.3, -5, 5, true), M.wallIn, M.oldWall);
    /* parede entre a cozinha e a sala; o vão da escadaria é de pé-direito duplo */
    B(coz.grp, M.wallIn, -2.12, -2.0, G, U, -5.1, 3.4);
    B(coz.grp, M.wallIn, -2.12, -2.0, G + 2.45, U, 3.4, 5.0);
    B(above0, M.wallIn, -2.12, -2.0, U, C, -5.1, -2.2);
    /* teto rebaixado da cozinha no antigo vão da sala, com sanca de LED */
    B(above0, M.ceiling, -9.99, -2, U - 0.3, U, -5, 5);
    B(above0, coz.L, -9.7, -2.3, U - 0.31, U - 0.3, 4.55, 4.67, true); B(above0, coz.L, -9.7, -2.3, U - 0.31, U - 0.3, -4.67, -4.55, true);
    var cozMov = grp(coz.after, 'coz-conteudo'); cozMov.position.x = -7.7;
    var cozPrev = grp(coz.before, 'coz-antes'); cozPrev.position.x = -7.7;
    (function (p) {
        var y = G, d = 0.62, zb = -4.97;
        /* coluna de despensa até ao teto, frigorífico americano, forno e micro-ondas encastrados */
        B(p, M.walnut, -1.9, -0.1, y, U - 0.32, zb, zb + d);
        /* painéis e puxadores em latão da despensa, do chão ao teto */
        [-1.3, -0.7, -0.1].forEach(function (gx) { B(p, M.black, gx - 0.006, gx + 0.006, y + 0.08, U - 0.38, zb + d, zb + d + 0.008, true); });
        for (var i = 0; i < 3; i++) B(p, M.brass, -1.85 + i * 0.6 + 0.5, -1.85 + i * 0.6 + 0.52, y + 0.9, y + 1.6, zb + d, zb + d + 0.02);
        var fx0 = -0.08, fx1 = 0.96, fz0 = zb, fz1 = zb + 0.66, fy0 = y, fy1 = y + 1.95;
        B(p, M.steel, fx0, fx0 + 0.04, fy0, fy1, fz0, fz1); B(p, M.steel, fx1 - 0.04, fx1, fy0, fy1, fz0, fz1);
        B(p, M.steel, fx0, fx1, fy1 - 0.05, fy1, fz0, fz1); B(p, M.steel, fx0, fx1, fy0, fy0 + 0.08, fz0, fz1);
        var fIn = std({ color: 0xf4f6f7, roughness: 0.4, emissive: 0xdff1ff, emissiveIntensity: 0 });
        B(p, fIn, fx0 + 0.04, fx1 - 0.04, fy0 + 0.08, fy1 - 0.05, fz0, fz0 + 0.03, true);
        B(p, fIn, fx0 + 0.04, fx0 + 0.05, fy0 + 0.08, fy1 - 0.05, fz0, fz1, true); B(p, fIn, fx1 - 0.05, fx1 - 0.04, fy0 + 0.08, fy1 - 0.05, fz0, fz1, true);
        B(p, fIn, 0.43, 0.45, fy0 + 0.08, fy1 - 0.05, fz0, fz1 - 0.02, true);
        [0.55, 0.95, 1.35].forEach(function (h) { var sh = B(p, M.glassRail, fx0 + 0.05, fx1 - 0.05, fy0 + h, fy0 + h + 0.012, fz0 + 0.03, fz1 - 0.04, true); sh.userData.keep = true; });
        var food = [M.terracotta, M.foliage2, M.creamLight, M.sage, M.brass, M.navyFabric];
        [0.55, 0.95, 1.35].forEach(function (h, j) { for (var q = 0; q < 5; q++) { var xx = fx0 + 0.15 + q * 0.17, m = food[(q + j * 2) % food.length]; if ((q + j) % 3) BC(p, m, xx, fy0 + h + 0.08, fz0 + 0.3, 0.1, 0.14, 0.12); else CY(p, m, xx, fy0 + h + 0.12, fz0 + 0.3, 0.035, 0.035, 0.22, 10); } });
        BC(p, M.foliage, 0.2, fy0 + 0.2, fz0 + 0.33, 0.4, 0.14, 0.4); SP(p, M.terracotta, 0.65, fy0 + 0.22, fz0 + 0.33, 0.06, 1, 1, 1, 1); SP(p, M.foliage2, 0.78, fy0 + 0.22, fz0 + 0.3, 0.06, 1, 1, 1, 1);
        var fLight = new THREE.PointLight(0xe6f4ff, 0, 2.4, 2); fLight.position.set(0.44, fy0 + 1.7, fz0 + 0.4); p.add(fLight);
        function fDoor(hx, sgn) {
            var d = grp(p); d.position.set(hx, 0, fz1); dyn(d);
            BC(d, M.steel, sgn * 0.26, fy0 + 0.975, 0.03, 0.52, 1.95, 0.06);
            BC(d, M.steel, sgn * 0.46, fy0 + 1.2, 0.08, 0.02, 0.6, 0.02);
            BC(d, fIn, sgn * 0.26, fy0 + 0.975, -0.005, 0.48, 1.85, 0.01);
            [0.5, 0.95, 1.4].forEach(function (h, j) { BC(d, M.glassRail, sgn * 0.26, fy0 + h, -0.06, 0.42, 0.012, 0.1); for (var q = 0; q < 3; q++) CY(d, food[(q + j) % food.length], sgn * (0.12 + q * 0.13), fy0 + h + 0.1, -0.06, 0.03, 0.03, 0.18, 8); });
            return d;
        }
        var doorL = fDoor(fx0, 1), doorR = fDoor(fx1, -1);
        /* dispensador de gelo e água na porta esquerda */
        BC(doorL, M.blackGlass, 0.26, fy0 + 1.05, 0.065, 0.24, 0.3, 0.01);
        var iceGeo = new THREE.BoxGeometry(0.018, 0.018, 0.018), ice = [];
        for (var ic = 0; ic < 10; ic++) { var cube = new THREE.Mesh(iceGeo, M.glassRail); cube.visible = false; doorL.add(cube); ice.push(cube); }
        var dispC = document.createElement('canvas'); dispC.width = 128; dispC.height = 192;
        var dispT = new THREE.CanvasTexture(dispC); dispT.encoding = THREE.sRGBEncoding;
        var disp = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.3), new THREE.MeshBasicMaterial({ map: dispT, toneMapped: false })); disp.position.set(0.26, fy0 + 1.5, 0.062); doorL.add(disp);
        coz.fridge = { c: dispC, tex: dispT, doorL: doorL, doorR: doorR, inner: fIn, light: fLight, ice: ice, open: false };
        B(p, M.walnut, -0.1, 0.98, y + 1.95, U - 0.32, zb, zb + d);
        B(p, M.walnut, 0.98, 1.7, y, U - 0.32, zb, zb + d);
        /* forno pirolítico com visor e puxador em inox */
        B(p, M.black, 1.01, 1.67, y + 0.94, y + 0.97, zb + d, zb + d + 0.035); B(p, M.black, 1.01, 1.67, y + 1.51, y + 1.54, zb + d, zb + d + 0.035);
        B(p, M.steel, 1.08, 1.6, y + 1.57, y + 1.6, zb + d + 0.03, zb + d + 0.06);
        B(p, M.blackGlass, 1.03, 1.65, y + 0.95, y + 1.5, zb + d, zb + d + 0.01, true);
        var ovenGlow = std({ color: 0x1a1110, emissive: 0xff8a3a, emissiveIntensity: 0 }); B(p, ovenGlow, 1.08, 1.6, y + 1.0, y + 1.4, zb + d + 0.012, zb + d + 0.014, true); coz.oven = ovenGlow;
        B(p, M.blackGlass, 1.03, 1.65, y + 1.6, y + 1.95, zb + d, zb + d + 0.01, true);
        /* bancada de trabalho com placa de indução, lava-loiça sob a janela e máquina de lavar loiça */
        B(p, M.walnut, 1.7, 4.95, y + 0.1, y + 0.88, zb, zb + d);
        B(p, M.dark, 1.7, 4.95, y, y + 0.1, zb + 0.05, zb + d - 0.06);
        B(p, M.marble, 1.7, 4.97, y + 0.88, y + 0.93, zb, zb + d + 0.03);
        /* alçado em mármore entre a bancada e os armários superiores */
        B(p, M.marble, 1.7, 4.97, y + 0.93, y + 1.56, zb + 0.005, zb + 0.03, true);
        [2.6, 3.0, 3.4, 3.9, 4.15, 4.4].forEach(function (gx) { B(p, M.brass, gx, gx + 0.28, y + 0.78, y + 0.795, zb + d, zb + d + 0.02); });
        for (var k = 0; k < 5; k++) B(p, M.brass, 2.0 + k * 0.6, 2.25 + k * 0.6, y + 0.8, y + 0.81, zb + d + 0.005, zb + d + 0.02);
        B(p, M.blackGlass, 1.85, 2.6, y + 0.92, y + 0.925, zb + 0.08, zb + 0.55, true);
        var hobMat = std({ color: 0x3a3d40, emissive: 0xff3a10, emissiveIntensity: 0, roughness: 0.3 }); coz.hob = hobMat;
        [[2.03, 0.2], [2.4, 0.2], [2.03, 0.42], [2.4, 0.42]].forEach(function (a) { var ring = new THREE.Mesh(new THREE.RingGeometry(0.055, 0.08, 28), hobMat); ring.rotation.x = -Math.PI / 2; ring.position.set(a[0], y + 0.928, zb + a[1]); p.add(ring); dyn(ring); });
        CY(p, M.steel, 2.03, y + 1.0, zb + 0.42, 0.11, 0.1, 0.14, 20); CY(p, M.black, 2.18, y + 1.05, zb + 0.42, 0.012, 0.012, 0.14, 6).rotation.z = Math.PI / 2;
        coz.panAt = V3(-5.67, y + 1.08, zb + 0.42);
        B(p, M.steel, 3.0, 3.7, y + 0.86, y + 0.925, zb + 0.12, zb + 0.5, true);
        CY(p, M.black, 3.35, y + 1.15, zb + 0.12, 0.014, 0.014, 0.46, 10);
        var spout = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.016, 10, 22, Math.PI), M.black); spout.position.set(3.35, y + 1.37, zb + 0.25); spout.rotation.y = Math.PI / 2; spout.castShadow = true; p.add(spout);
        CY(p, M.black, 3.35, y + 1.34, zb + 0.38, 0.014, 0.014, 0.12, 8);
        /* torneira inteligente: pequeno ecrã de temperatura em cima do bico */
        var tapLed = std({ color: 0x101418, emissive: 0x6fd2ff, emissiveIntensity: 0.9 }); BC(p, tapLed, 3.35, y + 1.52, zb + 0.12, 0.05, 0.03, 0.02);
        /* armários superiores em madeira, prateleiras abertas com plantas e exaustor integrado com LED */
        B(p, M.walnut, 1.7, 3.0, y + 1.55, U - 0.32, zb, zb + 0.36); B(p, M.walnut, 3.0, 4.95, U - 0.75, U - 0.32, zb, zb + 0.36);
        [2.13, 2.57].forEach(function (gx) { B(p, M.black, gx - 0.005, gx + 0.005, y + 1.57, U - 0.35, zb + 0.36, zb + 0.368, true); });
        [3.65, 4.3].forEach(function (gx) { B(p, M.brass, gx, gx + 0.28, U - 0.82, U - 0.805, zb + 0.36, zb + 0.38); });
        B(p, coz.L, 1.72, 2.98, y + 1.54, y + 1.55, zb + 0.05, zb + 0.32, true);
        [y + 1.7, y + 2.15].forEach(function (yy) { B(p, M.wood, 4.0, 4.95, yy, yy + 0.04, zb, zb + 0.28); plant(p, 4.25, zb + 0.15, 0.45, yy + 0.04); CY(p, M.pot, 4.7, yy + 0.12, zb + 0.15, 0.07, 0.07, 0.16, 12); });
        B(p, coz.L, 3.02, 4.94, U - 0.76, U - 0.75, zb + 0.05, zb + 0.32, true);
        B(p, M.whiteGloss, 1.85, 2.6, y + 1.3, y + 1.55, zb, zb + 0.5);
        var hoodLed = std({ color: 0xffffff, emissive: 0xfff2dc, emissiveIntensity: 0 }); coz.hoodLed = hoodLed;
        [1.95, 2.5].forEach(function (x) { CY(p, hoodLed, x, y + 1.295, zb + 0.3, 0.035, 0.035, 0.01, 14).userData.dyn = true; });
        B(p, M.dark, 1.9, 2.55, y + 1.295, y + 1.3, zb + 0.05, zb + 0.2, true);
        /* máquina de café automática */
        var cm = grp(p); B(cm, M.black, 4.4, 4.78, y + 0.92, y + 1.34, zb + 0.05, zb + 0.42); B(cm, M.steel, 4.48, 4.7, y + 1.1, y + 1.18, zb + 0.42, zb + 0.44);
        var cafeLed = std({ color: 0x111111, emissive: 0x7fd4ff, emissiveIntensity: 0 }); B(cm, cafeLed, 4.62, 4.72, y + 1.28, y + 1.31, zb + 0.42, zb + 0.425, true); coz.cafe = cafeLed;
        CY(p, M.whiteGloss, 4.59, y + 0.98, zb + 0.34, 0.035, 0.03, 0.08, 12);
        var steam = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.4), new THREE.MeshBasicMaterial({ map: steamTex, transparent: true, opacity: 0, depthWrite: false })); steam.position.set(4.59, y + 1.25, zb + 0.36); p.add(steam); dyn(steam); coz.steam = steam;
        /* ilha central muito grande em mármore, base verde, 4 bancos e pendentes negros */
        var ix0 = -0.6, ix1 = 3.4, iz0 = -2.3, iz1 = -1.0;
        /* ilha: base em nogueira com frente em mármore do lado dos bancos e tampo monolítico com queda de água */
        B(p, M.walnut, ix0 + 0.06, ix1 - 0.06, y, y + 0.88, iz0, iz1 - 0.3);
        B(p, M.marble, 1.35, ix1 - 0.05, y, y + 0.88, iz1 - 0.3, iz1 - 0.25);
        B(p, M.marble, ix0, ix1, y + 0.88, y + 0.95, iz0 - 0.04, iz1 + 0.04);
        B(p, M.marble, ix0, ix0 + 0.07, y, y + 0.88, iz0 - 0.04, iz1 + 0.04); B(p, M.marble, ix1 - 0.07, ix1, y, y + 0.88, iz0 - 0.04, iz1 + 0.04);
        B(p, coz.L, ix0 + 0.1, ix1 - 0.1, y + 0.05, y + 0.065, iz1 - 0.305, iz1 - 0.285, true);
        /* máquina de lavar loiça encastrada e gavetas com puxadores em latão */
        [0.1, 0.62, 1.14].forEach(function (gx) { B(p, M.black, gx - 0.006, gx + 0.006, y + 0.1, y + 0.86, iz1 - 0.305, iz1 - 0.295, true); });
        [-0.25, 0.6, 1.35, 2.1, 2.82].forEach(function (x) { stool(p, x, y, iz1 + 0.36); });
        /* três pendentes em cúpula sobre a ilha */
        [0.3, 1.4, 2.5].forEach(function (x) { pendantDome(p, x, U - 0.3, -1.62, 0.92, coz.L); });
        /* fruteira, tábua e flores sobre a ilha */
        CY(p, M.woodDark, 2.25, y + 0.975, -1.72, 0.2, 0.13, 0.055, 28);
        [[2.14, -1.68, M.terracotta], [2.28, -1.74, M.foliage2], [2.34, -1.67, M.terracotta], [2.2, -1.8, M.brass]].forEach(function (f) { SP(p, f[2], f[0], y + 1.005, f[1], 0.05, 1, 1, 1, 1); });
        B(p, M.oak, 0.35, 0.92, y + 0.955, y + 0.975, -2.05, -1.65, true);
        CY(p, M.pot, 1.05, y + 1.02, -1.9, 0.055, 0.075, 0.19, 20);
        for (var kf = 0; kf < 11; kf++) { var ka = kf * 2.39996, kr = 0.04 + (kf % 3) * 0.035; CY(p, M.plant2, 1.05 + Math.cos(ka) * kr, y + 1.22 + (kf % 3) * 0.05, -1.9 + Math.sin(ka) * kr, 0.007, 0.007, 0.24, 5); SP(p, M.creamLight, 1.05 + Math.cos(ka) * kr * 2, y + 1.39 + (kf % 3) * 0.055, -1.9 + Math.sin(ka) * kr * 2, 0.055, 1, 0.8, 1, 1); }
        /* zona de refeições: mesa em nogueira com tampo arredondado e cadeiras estofadas */
        cush(p, M.walnut, 1.6, y + 0.76, 3.1, 2.7, 0.08, 1.06, 0.07);
        B(p, M.woodDark, 0.5, 0.62, y, y + 0.72, 2.7, 3.5); B(p, M.woodDark, 2.58, 2.7, y, y + 0.72, 2.7, 3.5);
        [0.72, 1.6, 2.48].forEach(function (x) { chair(p, x, y, 2.28, 0, M.beigeFabric); chair(p, x, y, 3.92, Math.PI, M.beigeFabric); });
        CY(p, M.pot, 1.6, y + 0.94, 3.1, 0.07, 0.09, 0.26, 20); for (var df = 0; df < 9; df++) { var da = df * 2.4; SP(p, M.creamLight, 1.6 + Math.cos(da) * 0.09, y + 1.2 + (df % 3) * 0.05, 3.1 + Math.sin(da) * 0.09, 0.055, 1, 0.8, 1, 1); }
        /* pendente linear em latão e preto sobre a mesa */
        B(p, M.black, 0.65, 2.55, U - 1.2, U - 1.16, 3.06, 3.14); B(p, coz.L, 0.72, 2.48, U - 1.205, U - 1.198, 3.08, 3.12, true);
        CY(p, M.black, 0.8, U - 0.75, 3.1, 0.006, 0.006, 0.9, 6); CY(p, M.black, 2.4, U - 0.75, 3.1, 0.006, 0.006, 0.9, 6);
        plant(p, -1.6, 4.4, 1.1, y, true);
        acUnit(p, 0.6, U - 0.7, -4.95 + 0.62 + 0.13, 0, coz); coz.ac.flap.parent.position.set(-1.6, U - 0.75, -1.0); coz.ac.flap.parent.rotation.y = Math.PI / 2;
        thermostat(p, 5.57, y + 1.4, 1.6, -Math.PI / 2, coz);
        rollerBlind(p, 'x', 5.06, -1.98, 5.68, U - 0.34, y + 0.01, coz);
    })(cozMov);
    (function (p) { /* antes: cozinha em carvalho, eletrodomésticos brancos antigos */
        var y = G, zb = -4.97;
        B(p, M.oak, -1.9, 4.95, y, y + 0.88, zb, zb + 0.6); B(p, M.laminate, -1.9, 4.97, y + 0.88, y + 0.92, zb, zb + 0.63);
        B(p, M.oak, -1.9, 2.3, y + 1.5, y + 2.3, zb, zb + 0.34); B(p, M.oak, 4.1, 4.95, y + 1.5, y + 2.3, zb, zb + 0.34);
        B(p, M.oldWhite, -1.85, -1.0, y, y + 1.75, zb + 0.62, zb + 1.3);
        B(p, M.oldWhite, 0.6, 1.36, y, y + 0.92, zb + 0.6, zb + 0.64); B(p, M.oldWhite, 0.6, 1.36, y + 0.92, y + 1.05, zb, zb + 0.12);
        CY(p, M.oldWhite, 1.4, U - 0.36, 0, 0.25, 0.25, 0.08, 16);
    })(cozPrev);
    var steamTex = canvasTex(64, 128, function (g, w, h) { var gr = g.createRadialGradient(32, 80, 2, 32, 70, 34); gr.addColorStop(0, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, 1, 1, false);
    coz.steam.material.map = steamTex;

    /* ── CASA DE BANHO SOCIAL (piso 0) ── */
    var banho = room('banho', { name: 'Casa de banho social', floor: 0, box: [6.4, 9, -5, -1.2], eye: [8.72, G + 1.65, -1.45], look: [6.7, G + 1.15, -3.7], hot: [7.7, G + 1.7, -3.1], lux: 1.0 });
    wallZ(ground, M.wallIn, 6.4, -5, -1.2, G, U - 0.3, 0.14);
    wallX(ground, M.wallIn, -1.2, 5.0, 9, G, U - 0.3, 0.14, [[7.1, 8.0, G, G + 2.2]]);
    wallZ(ground, M.wallIn, 5.0, -5, 5, G, U - 0.3, 0.16, [[1.3, 2.4, G, G + 2.3]]);
    floorOf(banho, 6.4, 9, -5, -1.2, M.tile, M.oldTile);
    surf(banho, B(banho.grp, M.marble, 6.47, 8.97, G, G + 2.3, -4.98, -4.96, true), M.marble, M.oldTile);
    (function (p) {
        var y = G;
        /* duche moderno com resguardo em vidro, chuveiro de teto tipo chuva e nicho iluminado */
        B(p, M.marble, 7.8, 8.97, y, y + 0.03, -4.95, -3.3, true);
        var sg = B(p, M.glass, 7.78, 7.8, y, y + 2.0, -4.95, -3.3, true); sg.castShadow = false; sg.userData.keep = true;
        B(p, M.frame, 7.77, 7.81, y, y + 2.02, -4.95, -4.9); B(p, M.brass, 7.77, 7.81, y + 2.0, y + 2.03, -4.95, -3.3);
        CY(p, M.black, 8.4, y + 2.25, -4.1, 0.17, 0.17, 0.018, 28); CY(p, M.black, 8.4, y + 2.4, -4.1, 0.009, 0.009, 0.3, 8);
        B(p, M.black, 8.4, 8.96, y + 2.52, y + 2.54, -4.12, -4.08, true); CY(p, M.black, 8.92, y + 1.25, -4.1, 0.02, 0.02, 0.22, 12);
        B(p, M.brass, 8.9, 8.96, y + 1.0, y + 1.4, -3.72, -3.6, true);
        /* nicho na parede do duche com LED e frascos */
        B(p, M.walnut, 8.64, 8.97, y + 1.02, y + 1.06, -4.6, -3.5, true); B(p, M.brass, 8.95, 8.97, y + 1.44, y + 1.47, -4.5, -3.6, true);
        var nicheLed = ledMat(0xffe6c0); banho.led.push(nicheLed); B(p, nicheLed, 8.78, 8.95, y + 1.43, y + 1.44, -4.5, -3.6, true);
        B(p, M.white, 8.72, 8.8, y + 1.06, y + 1.28, -4.35, -4.25, true); B(p, M.terracotta, 8.72, 8.8, y + 1.06, y + 1.2, -4.05, -3.95, true); B(p, M.sage, 8.72, 8.8, y + 1.06, y + 1.25, -3.8, -3.7, true);
        banho.showerAt = V3(8.4, y + 2.2, -4.1);
        /* móvel suspenso em nogueira com tampo em mármore (como na referência), espelho em arco com luz e apliques dourados */
        B(p, M.walnut, 6.47, 7.0, y + 0.35, y + 0.85, -3.0, -1.6); B(p, M.marble, 6.47, 7.05, y + 0.85, y + 0.89, -3.05, -1.55);
        B(p, M.black, 6.995, 7.005, y + 0.37, y + 0.83, -2.3, -2.295, true); B(p, M.brass, 7.0, 7.02, y + 0.68, y + 0.7, -2.55, -2.05);
        B(p, banho.L, 6.48, 6.7, y + 0.07, y + 0.085, -2.98, -1.62, true);
        CY(p, M.porcelain, 6.75, y + 0.93, -2.3, 0.2, 0.17, 0.085, 28); CY(p, M.porcelain, 6.75, y + 0.9, -2.3, 0.13, 0.1, 0.02, 20); CY(p, M.black, 6.55, y + 1.02, -2.3, 0.011, 0.011, 0.25, 8);
        var mir = grp(p); mir.position.set(6.49, y + 1.6, -2.3); mir.rotation.y = Math.PI / 2;
        var arch = new THREE.Mesh(new THREE.CircleGeometry(0.36, 36, 0, Math.PI), M.mirror); arch.position.y = 0.25; mir.add(arch);
        var rect = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.5), M.mirror); mir.add(rect);
        B(p, M.black, 6.47, 6.49, y + 1.33, y + 1.37, -2.66, -1.94, true);
        var mLed = ledMat(0xfff0d8); banho.led.push(mLed);
        var arcLed = new THREE.Mesh(new THREE.TorusGeometry(0.372, 0.012, 8, 40, Math.PI), mLed); arcLed.position.set(0, 0.25, 0.015); mir.add(arcLed);
        [-0.372, 0.372].forEach(function (ax) { var bar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.5, 0.018), mLed); bar.position.set(ax, 0, 0.015); mir.add(bar); });
        [-3.0, -1.6].forEach(function (z) { CY(p, M.brass, 6.55, y + 1.75, z, 0.02, 0.02, 0.18, 8); SP(p, mLed, 6.6, y + 1.88, z, 0.06, 1, 1, 1, 1); });
        /* sanita suspensa, toalheiro com toalhas, quadro botânico e planta */
        BC(p, M.porcelain, 7.3, y + 0.42, -4.7, 0.38, 0.38, 0.55); B(p, M.whiteGloss, 7.0, 7.6, y + 0.75, y + 1.45, -4.96, -4.85);
        B(p, M.brass, 8.93, 8.97, y + 1.48, y + 1.51, -2.75, -1.75); CY(p, M.brass, 8.9, y + 1.22, -2.2, 0.015, 0.015, 0.8, 10);
        cush(p, M.linen, 8.84, y + 1.2, -2.2, 0.08, 0.52, 0.48, 0.03); cush(p, M.beigeFabric, 8.83, y + 1.2, -2.2, 0.07, 0.4, 0.4, 0.03);
        frameArt(p, 8.95, y + 1.75, -1.35, -Math.PI / 2, 0.45, 0.6, M.leafArt);
        plant(p, 8.6, -1.6, 0.7, y);
        thermostat(p, 6.47, y + 1.4, -3.6, Math.PI / 2, banho);
        rollerBlind(p, 'x', -4.92, 7.15, 8.45, 2.86, 2.05, banho);
    })(banho.after);
    (function (p) { var y = G; B(p, M.oak, 6.47, 7.1, y, y + 0.85, -3.0, -1.6); B(p, M.oldWhite, 6.47, 7.12, y + 0.85, y + 0.89, -3.05, -1.55); B(p, M.mirror, 6.47, 6.49, y + 1.25, y + 2.0, -2.9, -1.7, true); BC(p, M.oldWhite, 7.3, y + 0.38, -4.65, 0.4, 0.4, 0.6); B(p, M.oldWhite, 7.8, 8.97, y, y + 0.55, -4.95, -3.3); })(banho.before);

    /* hall de entrada (estático) */
    (function (p) { var y = G; B(p, M.beigeStone, 5, 9, y, y + 0.02, -1.2, 5, true); B(p, M.wood, 8.55, 8.95, y + 0.0, y + 0.8, 0.4, 2.4); plant(p, 8.6, 3.6, 1.0, y, true); frameArt(p, 8.97, y + 1.7, 1.4, -Math.PI / 2, 0.9, 0.7, M.abstract); var hl = ledMat(); B(p, hl, 5.3, 8.7, U - 0.32, U - 0.31, 1.9, 2.0, true); coz.led.push(hl); })(ground);

    /* ── SUÍTE PRINCIPAL (piso 1) ── */
    var suite = room('suite', { name: 'Suíte principal', floor: 1, box: [-2, 3.4, -0.4, 5], eye: [0.25, U + 1.7, -0.05], look: [2.75, U + 1.05, 2.9], hot: [0.8, U + 1.6, 2.3], lux: 1.1 });
    floorOf(suite, -0.72, 3.4, -0.4, 5, M.floor, M.carpet);
    floorOf(suite, -2, -0.72, 1.0, 5, M.floor, M.carpet);
    wallZ(upper, M.wallIn, 3.4, -5, 5, U, C, 0.16, [[-4.9, -3.85, U, U + 2.3]]);
    wallX(upper, M.wallIn, -0.4, -0.72, 3.4, U, C, 0.16, [[-0.5, 0.3, U, U + 2.3], [0.7, 1.6, U, U + 2.3]]);
    B(upper, M.wallIn, -2.02, -1.9, U, C, -3.85, 1.02); /* topo da parede do vão da escadaria */
    surf(suite, B(suite.grp, M.wallIn, 3.31, 3.32, U, C, -0.3, 4.9, true), M.wallWarm, M.oldWall);
    (function (p) {
        var y = U;
        bed(p, 2.1, 2.3, -Math.PI / 2, 1.9, y, M.sageFabric, M.beigeFabric);
        nightstand(p, 3.0, 0.75, 0, y, suite.L); nightstand(p, 3.0, 3.85, 0, y, suite.L);
        frameArt(p, 3.3, y + 1.9, 1.75, -Math.PI / 2, 0.5, 0.65, M.leafArt); frameArt(p, 3.3, y + 1.9, 2.85, -Math.PI / 2, 0.5, 0.65, M.leafArt);
        /* banco aos pés da cama, estofado a condizer com a cabeceira */
        cush(p, M.beigeFabric, 0.74, y + 0.43, 2.3, 0.48, 0.16, 1.6, 0.07);
        B(p, M.black, 0.56, 0.92, y + 0.27, y + 0.35, 1.56, 3.04);
        [[0.6, 1.62], [0.6, 2.98], [0.88, 1.62], [0.88, 2.98]].forEach(function (l) { CY(p, M.black, l[0], y + 0.13, l[1], 0.022, 0.018, 0.26, 8); });
        cush(p, M.sageFabric, 0.74, y + 0.54, 1.8, 0.34, 0.08, 0.5, 0.04);
        /* roupeiro embutido com portas espelhadas e TV integrada */
        B(p, M.whiteGloss, -1.9, -1.3, y, C - 0.05, 1.0, 3.3);
        [1.38, 2.06].forEach(function (z) { B(p, M.mirror, -1.3, -1.29, y + 0.08, C - 0.15, z - 0.32, z + 0.32, true); });
        /* closet aberto com prateleiras interativas por categoria (inverno, verão, calçados e acessórios) */
        buildCloset(p, y, suite);
        B(p, M.walnut, -1.3, -1.25, y + 0.6, y + 2.2, 2.42, 3.28);
        suite.tv = tv(p, -1.24, y + 1.45, 2.85, Math.PI / 2, 0.9);
        /* consola suspensa em nogueira por baixo da TV */
        cush(p, M.walnut, -1.06, y + 0.42, 2.85, 0.42, 0.24, 0.84, 0.05);
        B(p, suite.L, -1.2, -1.1, y + 0.3, y + 0.32, 2.45, 3.26, true);
        BC(p, M.navyFabric, -1.04, y + 0.56, 2.6, 0.24, 0.035, 0.18); BC(p, M.beigeFabric, -1.04, y + 0.59, 2.6, 0.2, 0.03, 0.16);
        rug(p, 1.0, 2.3, 2.5, 3.4, 0);
        armchair(p, 1.55, 4.35, Math.PI * 1.15, M.cognac, y);
        plant(p, 3.0, 4.6, 1.0, y, true);
        B(p, suite.L, -0.6, 3.3, C - 0.06, C - 0.04, -0.3, -0.2, true); B(p, suite.L, -1.2, 3.3, C - 0.06, C - 0.04, 4.8, 4.9, true);
        acUnit(p, 0.9, C - 0.45, -0.25, 0, suite);
        thermostat(p, 1.95, y + 1.4, -0.31, 0, suite);
        rollerBlind(p, 'x', 5.04, -1.98, 3.38, C - 0.06, y + 0.01, suite);
        curtains(p, 'x', 5.01, -1.95, 3.35, C - 0.08, y + 0.02, suite);
        plant(p, -0.45, 4.5, 0.85, y, true);
    })(suite.after);
    (function (p) { /* antes: quarto vazio com ventoinha de teto (como na referência) */
        var y = U; CY(p, M.oak, 0.8, C - 0.2, 2.3, 0.08, 0.08, 0.3, 10);
        for (var i = 0; i < 4; i++) { var bl = BC(p, M.oak, 0.8, C - 0.33, 2.3, 1.4, 0.02, 0.18); bl.rotation.y = i * Math.PI / 4; }
        CY(p, M.oldWhite, 0.8, C - 0.42, 2.3, 0.14, 0.1, 0.12, 12);
    })(suite.before);

    /* ── CASA DE BANHO DA SUÍTE ── */
    var bsu = room('banhosuite', { name: 'Casa de banho da suíte', floor: 1, box: [0.5, 3.4, -3.8, -0.4], eye: [1.4, U + 1.75, -3.15], look: [2.9, U + 0.55, -1.3], hot: [1.9, U + 1.7, -2.1], lux: 1.0 });
    wallZ(upper, M.wallIn, 0.5, -3.8, -0.4, U, C, 0.14);
    wallX(upper, M.wallIn, -3.8, -0.72, 4.6, U, C, 0.14, [[-0.6, 0.4, U, U + 2.3], [3.5, 4.5, U, U + 2.3]]);
    floorOf(bsu, 0.5, 3.4, -3.8, -0.4, M.marble, M.oldTile);
    surf(bsu, B(bsu.grp, M.marble, 0.58, 3.32, U, C - 0.3, -3.72, -3.7, true), M.marble, M.oldTile);
    surf(bsu, B(bsu.grp, M.marble, 0.58, 0.6, U, C - 0.3, -3.72, -0.48, true), M.marble, M.oldTile);
    (function (p) {
        var y = U;
        /* bancada dupla suspensa com dois lavatórios e espelhos com LED */
        B(p, M.walnut, 0.6, 1.15, y + 0.45, y + 0.85, -3.3, -0.9); B(p, M.marble, 0.6, 1.2, y + 0.85, y + 0.9, -3.35, -0.85);
        B(p, M.black, 1.145, 1.155, y + 0.47, y + 0.83, -2.1, -2.095, true); B(p, M.brass, 1.16, 1.18, y + 0.68, y + 0.7, -2.85, -2.25); B(p, M.brass, 1.16, 1.18, y + 0.68, y + 0.7, -1.95, -1.35);
        var mLed = ledMat(0xfff4e6); bsu.led.push(mLed); bsu.mirrorLed = mLed;
        [-2.65, -1.55].forEach(function (z) {
            CY(p, M.porcelain, 0.92, y + 0.95, z, 0.19, 0.16, 0.1, 20); CY(p, M.black, 0.68, y + 1.05, z, 0.01, 0.01, 0.3, 8);
            var m = new THREE.Mesh(new THREE.CircleGeometry(0.34, 40), M.mirror); m.position.set(0.615, y + 1.65, z); m.rotation.y = Math.PI / 2; p.add(m);
            var rim = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.012, 8, 48), mLed); rim.position.set(0.62, y + 1.65, z); rim.rotation.y = Math.PI / 2; p.add(rim);
        });
        /* duche walk-in com chuveiro de teto, chuveiro de mão, nicho e resguardo */
        B(p, M.stone, 1.9, 3.3, y, y + 0.02, -3.7, -2.0, true);
        var sg = B(p, M.glass, 1.88, 1.9, y, y + 2.1, -3.0, -2.0, true); sg.castShadow = false; sg.userData.keep = true;
        B(p, M.frame, 1.87, 1.91, y + 2.1, y + 2.14, -3.0, -2.0);
        B(p, M.black, 2.4, 2.9, C - 0.32, C - 0.3, -3.1, -2.6, true); bsu.showerAt = V3(2.65, C - 0.35, -2.85);
        CY(p, M.black, 3.28, y + 1.3, -2.3, 0.012, 0.012, 0.6, 8);
        B(p, M.wallWarm, 3.28, 3.32, y + 1.1, y + 1.45, -3.5, -2.9); B(p, bsu.L, 3.27, 3.28, y + 1.44, y + 1.45, -3.5, -2.9, true);
        /* sanita suspensa, toalheiro aquecido e ventilação */
        BC(p, M.porcelain, 1.2, y + 0.42, -3.45, 0.38, 0.38, 0.55); B(p, M.whiteGloss, 0.9, 1.5, y + 0.75, y + 1.4, -3.7, -3.62);
        for (var i = 0; i < 6; i++) B(p, M.brass, 3.26, 3.3, y + 0.8 + i * 0.12, y + 0.82 + i * 0.12, -1.6, -0.9);
        B(p, M.brass, 3.26, 3.3, y + 0.78, y + 1.45, -1.62, -1.6); B(p, M.brass, 3.26, 3.3, y + 0.78, y + 1.45, -0.9, -0.88);
        CY(p, M.white, 1.2, C - 0.31, -2.0, 0.12, 0.12, 0.02, 20);
        B(p, bsu.L, 0.6, 3.2, C - 0.31, C - 0.3, -0.6, -0.5, true);
        /* ── BANHEIRA DE HIDROMASSAGEM redonda, casco contínuo (perfil revolvido), jatos e apoio de cabeça ── */
        var tub = grp(p, 'banheira-hidromassagem'); tub.position.set(2.5, y + 0.01, -1.3); tub.scale.set(0.92, 1, 0.92); dyn(tub);
        var tubM = new THREE.MeshPhysicalMaterial({ color: 0xfcfcfa, roughness: 0.12, clearcoat: 0.9, clearcoatRoughness: 0.05, side: THREE.DoubleSide });
        /* perfil: do centro do fundo, sobe pela face exterior, dobra na borda e desce pelo interior */
        var prof = [
            [0.00, 0.045], [0.46, 0.045], [0.62, 0.06], [0.70, 0.12], [0.745, 0.22],
            [0.76, 0.34], [0.762, 0.48], [0.757, 0.555], [0.742, 0.592], [0.712, 0.606],
            [0.676, 0.600], [0.655, 0.572], [0.646, 0.52], [0.643, 0.40], [0.628, 0.28],
            [0.585, 0.175], [0.50, 0.112], [0.38, 0.085], [0.20, 0.076], [0.00, 0.074]
        ].map(function (a) { return new THREE.Vector2(a[0], a[1]); });
        var shell = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), tubM);
        shell.castShadow = true; shell.receiveShadow = true; tub.add(shell);
        /* água: disco com ligeiro rebordo, dentro do casco */
        var tubWater = new THREE.Mesh(new THREE.CircleGeometry(0.638, 72), new THREE.MeshPhysicalMaterial({ color: 0x8fb9c2, roughness: 0.04, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.86, emissive: 0x0d5870, emissiveIntensity: 0.25, side: THREE.DoubleSide, envMapIntensity: 1.8 }));
        tubWater.rotation.x = -Math.PI / 2; tubWater.position.y = 0.49; tub.add(tubWater); bsu.tubWater = tubWater; bsu.tubOn = false;
        /* base em pedra escura e faixa LED rasante por baixo do casco */
        var tubBase = new THREE.Mesh(new THREE.CylinderGeometry(0.70, 0.74, 0.05, 56), M.woodDark); tubBase.position.y = 0.025; tubBase.receiveShadow = true; tub.add(tubBase);
        var pzLed = std({ color: 0xbff4ff, emissive: 0x59d8ff, emissiveIntensity: 1.6, roughness: 0.4 }); bsu.tubLed = pzLed;
        var ledRing = new THREE.Mesh(new THREE.TorusGeometry(0.745, 0.012, 8, 64), pzLed); ledRing.rotation.x = Math.PI / 2; ledRing.position.y = 0.062; ledRing.castShadow = false; tub.add(ledRing);
        /* jatos de hidromassagem em latão, embutidos na parede interior */
        for (var pj = 0; pj < 8; pj++) {
            var pa = pj * Math.PI / 4, jx = Math.cos(pa) * 0.615, jz = Math.sin(pa) * 0.615;
            var jet = CY(tub, M.brass, jx, 0.27, jz, 0.035, 0.035, 0.035, 14); jet.rotation.z = Math.PI / 2; jet.rotation.y = -pa; jet.castShadow = false;
            var eye = CY(tub, M.blackGlass, Math.cos(pa) * 0.60, 0.27, Math.sin(pa) * 0.60, 0.021, 0.021, 0.02, 12); eye.rotation.z = Math.PI / 2; eye.rotation.y = -pa; eye.castShadow = false;
        }
        /* comando da hidromassagem na borda */
        var tubPad = CY(tub, M.blackGlass, 0.0, 0.608, -0.705, 0.055, 0.055, 0.008, 20); tubPad.castShadow = false;
        /* bolhas da hidromassagem (visíveis com a banheira ligada) */
        bsu.bubbles = [];
        var bubM = std({ color: 0xe9fbff, roughness: 0.1, transparent: true, opacity: 0.8, emissive: 0xbfefff, emissiveIntensity: 0.5 });
        for (var pb = 0; pb < 34; pb++) { var ba = Math.random() * 6.283, br = 0.08 + Math.random() * 0.5, bb = SP(tub, bubM, Math.cos(ba) * br, 0.5, Math.sin(ba) * br, 0.02 + Math.random() * 0.02, 1, 1, 1, 1); bb.visible = false; bb.userData.b = { x: Math.cos(ba) * br, z: Math.sin(ba) * br, o: Math.random() * 6.28 }; bsu.bubbles.push(bb); }
        bsu.tubLight = new THREE.PointLight(0x54d4ff, 0, 3.4, 2); bsu.tubLight.position.set(2.5, y + 0.95, -1.3); p.add(bsu.tubLight);
        /* torneira de chão preta e apoio de cabeça em linho sobre a borda */
        CY(p, M.black, 3.3, y + 0.5, -1.3, 0.022, 0.028, 1.0, 12); B(p, M.black, 3.0, 3.31, y + 0.98, y + 1.0, -1.32, -1.28, true); CY(p, M.black, 3.02, y + 0.95, -1.3, 0.02, 0.024, 0.08, 10);
        cush(p, M.linen, 1.9, y + 0.63, -1.3, 0.38, 0.1, 0.15, 0.05, Math.PI / 2);
        thermostat(p, 3.31, y + 1.4, -0.7, -Math.PI / 2, bsu);
    })(bsu.after);
    (function (p) { var y = U; B(p, M.oak, 0.6, 1.2, y, y + 0.85, -2.6, -1.4); B(p, M.oldWhite, 0.6, 1.22, y + 0.85, y + 0.89, -2.62, -1.38); B(p, M.mirror, 0.61, 0.62, y + 1.3, y + 2.0, -2.5, -1.5, true); BC(p, M.oldWhite, 1.2, y + 0.38, -3.4, 0.4, 0.4, 0.6); B(p, M.oldWhite, 1.9, 3.3, y, y + 0.55, -3.7, -2.2); })(bsu.before);

    /* corredor do piso 1 (estático) */
    (function (p) { var y = U; B(p, M.floor, -2, 4.6, y, y + 0.02, -5, -3.85, true); B(p, M.floor, 3.4, 4.6, y, y + 0.02, -3.85, 5, true); B(p, M.floor, -0.72, 0.5, y, y + 0.02, -3.85, -0.4, true); var cl = ledMat(); B(p, cl, 3.9, 4.1, C - 0.06, C - 0.04, -4.6, 4.6, true); suite.led.push(cl); frameArt(p, 0.6, y + 1.6, -4.97, 0, 1.4, 0.9, M.abstract); })(upper);

    /* ── QUARTO 2 ── */
    var q2 = room('quarto2', { name: 'Suíte 2', floor: 1, box: [4.6, 9, 0.2, 5], eye: [5.15, U + 1.65, 4.55], look: [8.4, U + 0.95, 1.6], hot: [6.8, U + 1.6, 2.6], lux: 1.0 });
    wallZ(upper, M.wallIn, 4.6, -5, 5, U, C, 0.14, [[0.5, 1.4, U, U + 2.3], [-1.0, -0.1, U, U + 2.3]]);
    wallX(upper, M.wallIn, 0.2, 4.6, 9, U, C, 0.14);
    floorOf(q2, 4.6, 9, 0.2, 5, M.floor, M.carpet);
    (function (p) {
        var y = U;
        bed(p, 5.75, 3.1, Math.PI / 2, 1.6, y, M.navyFabric, M.cream);
        nightstand(p, 4.95, 1.9, 0, y, q2.L); nightstand(p, 4.95, 4.3, 0, y, q2.L);
        q2.tv = tv(p, 8.95, y + 1.4, 3.5, -Math.PI / 2, 1.3);
        B(p, M.walnut, 8.6, 8.97, y, y + 0.5, 2.8, 4.2);
        /* casa de banho privativa no canto (antigo roupeiro), com duche, sanita e lavatório */
        ensuite(p, y, 6.95, 8.93, 0.28, 2.52, q2);
        rug(p, 6.6, 3.0, 2.2, 3.0, 0); plant(p, 8.6, 4.65, 0.9, y, true);
        frameArt(p, 4.68, y + 1.9, 3.1, Math.PI / 2, 1.2, 0.6, M.abstract);
        acUnit(p, 7.4, C - 0.45, 0.95, 0, q2); thermostat(p, 4.68, y + 1.4, 1.75, Math.PI / 2, q2);
        rollerBlind(p, 'x', 5.04, 4.62, 9.0, C - 0.06, y + 0.01, q2);
        curtains(p, 'x', 5.01, 4.65, 8.95, C - 0.08, y + 0.02, q2);
        rollerBlind(p, 'z', 9.0, 0.75, 2.45, U + 2.55, y + 0.01, q2);
    })(q2.after);
    (function (p) { CY(p, M.oldWhite, 6.8, C - 0.05, 2.6, 0.25, 0.25, 0.06, 16); })(q2.before);

    /* ── QUARTO 3 (com secretária) ── */
    var q3 = room('quarto3', { name: 'Suíte 3', floor: 1, box: [4.6, 9, -5, 0.2], eye: [8.5, U + 1.62, -0.25], look: [6.1, U + 0.85, -3.4], hot: [6.8, U + 1.6, -2.4], lux: 1.0 });
    floorOf(q3, 4.6, 9, -5, 0.2, M.floor, M.carpet);
    (function (p) {
        var y = U;
        bed(p, 7.6, -1.05, Math.PI, 1.4, y, M.beigeFabric, M.sageFabric);
        nightstand(p, 6.55, 0.0, 0, y, q3.L);
        /* secretária de design e cadeira ergonómica */
        cush(p, M.walnut, 6.0, y + 0.76, -4.64, 2.0, 0.07, 0.62, 0.05); B(p, M.black, 5.06, 5.1, y, y + 0.74, -4.9, -4.38); B(p, M.black, 6.9, 6.95, y, y + 0.74, -4.9, -4.38);
        /* gavetões suspensos à direita da secretária */
        B(p, M.walnut, 6.38, 6.98, y + 0.5, y + 0.73, -4.94, -4.36); B(p, M.black, 6.4, 6.42, y + 0.52, y + 0.71, -4.35, -4.34, true); B(p, M.brass, 6.62, 6.76, y + 0.63, y + 0.65, -4.36, -4.33);
        var deskLed = ledMat(0xfff2dc); q3.deskLed = deskLed; deskLed.emissiveIntensity = 0;
        var arm = BC(p, M.black, 6.72, y + 1.05, -4.78, 0.02, 0.55, 0.02); arm.rotation.z = 0.3; CY(p, deskLed, 6.57, y + 1.3, -4.62, 0.08, 0.06, 0.08, 12);
        BC(p, M.black, 5.7, y + 0.96, -4.86, 0.5, 0.04, 0.2); BC(p, M.black, 5.7, y + 0.85, -4.82, 0.06, 0.24, 0.05);
        var mon = grp(p); mon.position.set(5.7, y + 1.13, -4.84); var monFrame = BC(mon, M.black, 0, 0, 0, 0.64, 0.38, 0.03);
        var monC = document.createElement('canvas'); monC.width = 512; monC.height = 320; var monT = new THREE.CanvasTexture(monC); monT.encoding = THREE.sRGBEncoding;
        var mg = monC.getContext('2d'); var grd = mg.createLinearGradient(0, 0, 512, 320); grd.addColorStop(0, '#0f3a52'); grd.addColorStop(0.6, '#2a6f8f'); grd.addColorStop(1, '#e0b56f'); mg.fillStyle = grd; mg.fillRect(0, 0, 512, 320); mg.fillStyle = 'rgba(255,255,255,.92)'; mg.font = '700 34px Outfit, Arial'; mg.fillText('Projeto EAJ', 34, 62); mg.font = '500 22px Arial'; mg.fillText('Sala · Cozinha · Suíte', 34, 102); mg.fillStyle = 'rgba(255,255,255,.18)'; mg.fillRect(34, 140, 280, 120); mg.fillStyle = 'rgba(255,224,170,.85)'; mg.fillRect(330, 140, 148, 56); mg.fillRect(330, 204, 148, 56);
        monT.needsUpdate = true; var monScr = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.34), new THREE.MeshBasicMaterial({ map: monT })); monScr.position.z = 0.018; mon.add(monScr);
        /* teclado e rato */
        BC(p, M.black, 5.68, y + 0.815, -4.54, 0.5, 0.018, 0.15); BC(p, M.black, 6.04, y + 0.81, -4.54, 0.07, 0.025, 0.11);
        var ch = grp(p); ch.position.set(6.0, y, -3.9); cush(ch, M.navyFabric, 0, 0.5, 0, 0.54, 0.11, 0.52, 0.06); cush(ch, M.navyFabric, 0, 0.9, 0.24, 0.5, 0.64, 0.09, 0.07, 0, 0.1); BC(ch, M.black, 0, 0.72, 0.29, 0.08, 0.16, 0.03); CY(ch, M.black, 0, 0.24, 0, 0.03, 0.03, 0.44, 10);
        for (var i = 0; i < 5; i++) { var leg = BC(ch, M.black, Math.cos(i * 1.256) * 0.17, 0.03, Math.sin(i * 1.256) * 0.17, 0.34, 0.03, 0.04); leg.rotation.y = -i * 1.256; }
        B(p, M.whiteGloss, 4.67, 5.25, y, C - 0.05, -4.9, -1.3);
        /* casa de banho privativa no canto do fundo, com duche, sanita e lavatório */
        ensuite(p, y, 7.2, 8.93, -4.94, -2.96, q3);
        rug(p, 7.1, -2.05, 1.9, 2.3, 0, M.rug);
        acUnit(p, 5.4, C - 0.45, -1.2, 0, q3); q3.ac.flap.parent.position.set(4.75, C - 0.45, -2.8); q3.ac.flap.parent.rotation.y = Math.PI / 2;
        thermostat(p, 4.68, y + 1.4, -0.9, Math.PI / 2, q3);
        rollerBlind(p, 'z', 9.0, -2.25, -0.55, U + 2.55, U + 0.85, q3);
        rollerBlind(p, 'x', -4.98, 5.35, 8.45, U + 2.45, U + 1.25, q3);
    })(q3.after);
    (function (p) { CY(p, M.oldWhite, 6.8, C - 0.05, -2.4, 0.25, 0.25, 0.06, 16); })(q3.before);

    /* ── EXTERIOR E JARDIM ── */
    var jardim = room('jardim', { name: 'Exterior e jardim', floor: 0, box: [-11, -1.6, 5.3, 12.8], eye: [1.6, 1.85, 11.8], look: [-6.8, 0.7, 8.2], hot: [-6.4, 1.6, 6.2], light: false });
    jardim.y = 0.12; jardim.after.userData.fy = 0.12;
    (function (p) {
        var y = 0.12;
        /* lounge exterior com luzes de fios (como na referência) */
        sofa(p, -8.4, 6.0, 0, 3.0, M.creamLight, y); armchair(p, -5.6, 7.0, -Math.PI / 2.4, M.creamLight, y);
        CY(p, M.wood, -8.4, y + 0.22, 7.25, 0.45, 0.45, 0.06, 24); CY(p, M.wood, -8.4, y + 0.1, 7.25, 0.08, 0.08, 0.2, 8);
        rug(p, -8.0, 6.9, 3.6, 2.2, 0);
        var bulbs = [];
        var posts = [[-10.7, 5.4], [-10.7, 7.8], [-5.0, 7.8]];
        posts.forEach(function (a) { CY(p, M.woodDark, a[0], 1.4, a[1], 0.04, 0.05, 2.8, 8); });
        function strand(a, b) { for (var i = 0; i <= 10; i++) { var k = i / 10, x = lerp(a[0], b[0], k), z = lerp(a[1], b[1], k), yy = 2.7 - Math.sin(k * Math.PI) * 0.45; SP(p, extLed, x, yy, z, 0.05, 1, 1, 1, 1); } }
        strand([-10.7, 5.4], [-10.7, 7.8]); strand([-10.7, 7.8], [-5.0, 7.8]); strand([-10.7, 5.4], [-3.0, 5.35]);
        [[-10.4, 6.6], [-5.2, 6.0]].forEach(function (a) { BC(p, M.black, a[0], y + 0.25, a[1], 0.22, 0.5, 0.22); SP(p, extLed, a[0], y + 0.25, a[1], 0.06, 1, 1, 1, 1); });
        [[-10.6, 5.7], [-4.6, 7.4], [-2.2, 6.6]].forEach(function (a, i) { plant(p, a[0], a[1], 0.9 + i * 0.1, y, i !== 1); });
        /* espreguiçadeiras em teca com almofada, viradas para a piscina, e mesa de apoio */
        [9.15, 10.65].forEach(function (z) {
            var lg = grp(p); lg.position.set(-11.55, y, z); lg.rotation.y = Math.PI / 2;
            BC(lg, M.wood, 0, 0.2, 0, 0.68, 0.07, 1.58); [[-0.28, -0.7], [0.28, -0.7], [-0.28, 0.7], [0.28, 0.7]].forEach(function (l) { BC(lg, M.wood, l[0], 0.1, l[1], 0.07, 0.2, 0.07); });
            cush(lg, M.creamLight, 0, 0.29, 0.12, 0.62, 0.09, 1.18, 0.05);
            var back = cush(lg, M.creamLight, 0, 0.52, -0.72, 0.62, 0.1, 0.66, 0.05); back.rotation.x = -0.82;
            cush(lg, M.sageFabric, 0, 0.44, -0.5, 0.4, 0.07, 0.24, 0.04).rotation.x = -0.7;
        });
        CY(p, M.wood, -11.75, y + 0.36, 9.9, 0.2, 0.2, 0.04, 24); CY(p, M.wood, -11.75, y + 0.17, 9.9, 0.05, 0.07, 0.34, 12);
        CY(p, M.glassRail, -11.82, y + 0.45, 9.86, 0.04, 0.035, 0.12, 14); CY(p, M.glassRail, -11.68, y + 0.45, 9.95, 0.04, 0.035, 0.12, 14);
    })(jardim.after);
    jardim.poolLed = std({ color: 0x2aa7d0, emissive: 0x4fd8ff, emissiveIntensity: 0.0, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending });
    var pl1 = B(site, jardim.poolLed, -10.18, -2.62, 0.138, 0.1395, 8.17, 12.03, true); pl1.castShadow = false; pl1.userData.keep = true; pl1.renderOrder = 2;
    jardim.poolLight = new THREE.PointLight(0x36c8ff, 0, 8, 2); jardim.poolLight.position.set(-6.4, 0.9, 10.1); site.add(jardim.poolLight);
    ext.lights.push((function () { var l = new THREE.PointLight(0xffcf8f, 0, 9, 2); l.position.set(-7.8, 2.4, 6.6); site.add(l); return l; })());
    ext.lights.push((function () { var l = new THREE.PointLight(0xffd59a, 0, 8, 2); l.position.set(6.8, 2.6, 6.8); site.add(l); return l; })());

    /* ═════════════════ TEXTOS DAS DIVISÕES (editáveis no painel: Casa 3D) ═════════════════
       t título · d descrição · w trabalhos EAJ · f acabamentos · m materiais · e equipamentos · x tecnologia inteligente */
    /* ── ENTRADA PRINCIPAL e GARAGEM (caminhada virtual) ── */
    var entrada = room('entrada', { name: 'Entrada principal', floor: 0, box: [5.0, 9.3, -1.2, 5.3], eye: [6.85, G + 1.65, 4.35], look: [6.85, G + 1.5, -1.2], hot: [7.0, G + 2.3, 3.2], lux: 1.1 });
    entrada.sw.door = false;
    entrada.approach = function (t) { return [{ pos: V3(6.85, 1.9, 16.0), tgt: V3(6.85, 1.7, 5.0), fov: 40 }, { pos: V3(6.85, 1.7, 7.6), tgt: V3(6.85, G + 1.5, 3.0), fov: 52 }, t]; };
    entrada.approachDur = 6200;
    entrada.onEnter = function () { setTimeout(function () { entryDoorSet(true); }, 1500); };
    var garagem = room('garagem', { name: 'Garagem', floor: 0, box: [9.3, 16.6, -5.1, 2.8], eye: [13.1, 1.78, 6.4], look: [13.1, G + 0.95, -0.6], hot: [13.1, G + 2.2, 3.3], ceilY: U - 0.34, lux: 1.3 });
    garagem.sw.gate = false; garagem.startY = 0.12;
    garagem.approach = function (t) { return [{ pos: V3(13.1, 2.0, 15.5), tgt: V3(13.1, 1.2, 3.0), fov: 40 }, t]; };
    garagem.approachDur = 4200;
    garagem.onEnter = function () { setTimeout(function () { gateSet(true); }, 1100); };
    function entryDoorSet(on, instant) {
        var a = entryDoor.k, b = on ? 1 : 0; entrada.sw.door = on;
        if (instant) { entryDoor.set(b); request(); return; }
        if (Math.abs(a - b) < 0.01) return;
        animate(1700, function (e) { entryDoor.set(lerp(a, b, e)); });
        doorSound(on);
        if (S.panelRoom === 'entrada') openPanel('entrada');
    }
    function gateSet(on, instant) {
        var a = gateDoor.k, b = on ? 1 : 0; garagem.sw.gate = on;
        if (instant) { gateDoor.set(b); request(); return; }
        if (Math.abs(a - b) < 0.01) return;
        animate(2600, function (e) { gateDoor.set(lerp(a, b, e)); });
        gateSound(on);
        if (S.panelRoom === 'garagem') openPanel('garagem');
    }
    function resetDoors() { entryDoorSet(false, true); gateSet(false, true); gymDoorSet(false, true); curtSwitch(true, true); SLIDERS.forEach(function (o) { slideSet(o, false, true); }); }
    /* ─── portas de correr das varandas (suíte e suíte 2) ─── */
    var SLIDERS = [];
    function slideDoor(x0, x1, dir, ob) {
        var g = grp(W1, 'porta-varanda'), z = 5.24, w = x1 - x0;
        var gl = B(g, M.glass, x0, x1, U + 0.03, U + 2.5, z - 0.012, z + 0.012, true); gl.castShadow = false; gl.renderOrder = 2; gl.userData.keep = true;
        B(g, M.frame, x0, x0 + 0.05, U + 0.03, U + 2.5, z - 0.04, z + 0.04); B(g, M.frame, x1 - 0.05, x1, U + 0.03, U + 2.5, z - 0.04, z + 0.04);
        B(g, M.frame, x0, x1, U + 0.03, U + 0.09, z - 0.04, z + 0.04); B(g, M.frame, x0, x1, U + 2.44, U + 2.5, z - 0.04, z + 0.04);
        B(g, M.steel, dir > 0 ? x1 - 0.13 : x0 + 0.08, dir > 0 ? x1 - 0.08 : x0 + 0.13, U + 0.95, U + 1.45, z + 0.04, z + 0.07, true);
        dyn(g);
        var o = { g: g, k: 0, x0: x0, x1: x1, busy: false, set: function (k) { o.k = k; g.position.x = dir * w * 0.96 * k; if (k > 0.5) { ob[0] = 0; ob[1] = 0; ob[2] = 0; ob[3] = 0; } else { ob[0] = x0; ob[1] = x1; ob[2] = 5.0; ob[3] = 5.4; } } };
        o.set(0); SLIDERS.push(o); return o;
    }
    slideDoor(0.6, 1.8, 1, BAL_OB[0]); slideDoor(6.2, 7.4, -1, BAL_OB[1]);
    function slideSet(o, on, instant) {
        var a = o.k, b = on ? 1 : 0;
        if (instant) { o.set(b); o.busy = false; request(); return; }
        if (Math.abs(a - b) < 0.01 || o.busy) return;
        o.busy = true; doorSound(on);
        animate(1500, function (e) { o.set(lerp(a, b, e)); }, function () { o.busy = false; });
    }

    /* ─── GINÁSIO: ligado à garagem; paredes de vidro com cortinas elétricas e vista para o jardim ─── */
    var GX1 = 24.0;
    var ginasio = room('ginasio', { name: 'Ginásio', floor: 0, box: [17.0, 23.9, -5.1, 2.8], eye: [23.2, G + 1.65, 2.0], look: [17.3, G + 1.25, -0.9], hot: [20.5, G + 2.2, -1.0], ceilY: U - 0.34, lux: 1.5 });
    ginasio.sw.gcurt = true; ginasio.sw.gdoor = false;
    B(ground, M.concrete, 16.9, GX1 + 0.1, 0, G, -5.3, 2.9);
    floorOf(ginasio, 17.0, GX1, -5.2, 2.8, M.gymFloor, M.floor);
    B(gslab, M.facadeTrim, 16.9, GX1 + 0.15, U - 0.32, U - 0.02, -5.4, 3.05); B(gslab, M.concrete, 16.9, GX1 + 0.15, U - 0.02, U + 0.05, -5.4, 3.05, true);
    B(gslab, M.ceiling, 16.9, GX1, U - 0.34, U - 0.32, -5.2, 2.8, true);
    /* paredes de vidro: norte, nascente e sul */
    glazing(garage, 'x', -5.15, 16.9, GX1, G, U - 0.3, 1.75); glazing(garage, 'z', GX1, -5.2, 2.85, G, U - 0.3, 1.7); glazing(garage, 'x', 2.85, 16.9, GX1, G, U - 0.3, 1.75);
    B(garage, M.frame, GX1 - 0.05, GX1 + 0.05, G, U - 0.3, -5.25, -5.05); B(garage, M.frame, GX1 - 0.05, GX1 + 0.05, G, U - 0.3, 2.75, 2.95);
    /* parede poente interior: reboco claro, espelhos e painel da TV */
    B(garage, M.wallIn, 16.9, 16.96, G, U - 0.34, -5.2, -4.76, true); B(garage, M.wallIn, 16.9, 16.96, G, U - 0.34, -3.7, 2.8, true);
    B(garage, M.wallIn, 16.9, 16.96, G + 2.3, U - 0.34, -4.76, -3.7, true);
    [[-3.45, -1.1], [1.1, 2.7]].forEach(function (z) { var m = B(garage, M.mirror, 16.96, 16.985, G + 0.12, G + 2.62, z[0], z[1], true); m.castShadow = false; B(garage, M.frame, 16.96, 16.99, G + 0.1, G + 0.12, z[0], z[1], true); B(garage, M.frame, 16.96, 16.99, G + 2.62, G + 2.64, z[0], z[1], true); });
    B(garage, M.walnut, 16.96, 17.02, G + 0.35, G + 2.45, -1.0, 1.0, true);
    B(garage, M.walnut, 16.96, 17.02, G + 0.0, G + 0.35, -3.45, 2.7, true);
    B(garage, ginasio.L, 16.99, 17.03, G + 0.33, G + 0.35, -1.0, 1.0, true);
    ginasio.tv = tv(ginasio.after, 17.06, G + 1.5, 0, Math.PI / 2, 1.5, M.blackGlass);
    /* porta de vidro com articulação: abre para dentro do ginásio */
    var gymDoor = (function () {
        var g = grp(garage, 'porta-ginasio'); g.position.set(16.8, 0, -4.7);
        var gl = B(g, M.glass, -0.015, 0.015, G + 0.03, G + 2.22, 0.02, 0.93, true); gl.castShadow = false; gl.renderOrder = 2; gl.userData.keep = true;
        B(g, M.frame, -0.03, 0.03, G, G + 2.25, 0, 0.05); B(g, M.frame, -0.03, 0.03, G, G + 2.25, 0.93, 0.98); B(g, M.frame, -0.03, 0.03, G, G + 0.06, 0, 0.98); B(g, M.frame, -0.03, 0.03, G + 2.2, G + 2.25, 0, 0.98);
        B(g, M.steel, -0.06, 0.06, G + 1.0, G + 1.04, 0.8, 0.9, true);
        dyn(g);
        var o = { g: g, k: 0, set: function (k) { o.k = k; g.rotation.y = k * 1.5; if (k > 0.5) { GDOOR_OB[0] = 0; GDOOR_OB[1] = 0; GDOOR_OB[2] = 0; GDOOR_OB[3] = 0; } else { GDOOR_OB[0] = 16.6; GDOOR_OB[1] = 16.9; GDOOR_OB[2] = -4.7; GDOOR_OB[3] = -3.7; } } };
        o.set(0); return o;
    })();
    function gymDoorSet(on, instant) {
        var a = gymDoor.k, b = on ? 1 : 0; ginasio.sw.gdoor = on;
        if (instant) { gymDoor.set(b); request(); return; }
        if (Math.abs(a - b) < 0.01) return;
        animate(1500, function (e) { gymDoor.set(lerp(a, b, e)); }); doorSound(on);
        if (S.panelRoom === 'ginasio') openPanel('ginasio');
    }
    /* cortinas elétricas: dois panos por parede que se recolhem para os cantos */
    var curtains = [];
    function curtain(axis, c, a0, a1, side) {
        var h = U - 0.3 - G - 0.1, w = (a1 - a0) / 2, pa = [];
        [0, 1].forEach(function (i) {
            var geo = new THREE.PlaneGeometry(w, h, Math.round(w / 0.07), 1), P = geo.attributes.position;
            for (var v = 0; v < P.count; v++) P.setZ(v, Math.sin((P.getX(v) + w / 2) * 34) * 0.035);
            geo.translate(i ? -w / 2 : w / 2, 0, 0); geo.computeVertexNormals();
            var m = new THREE.Mesh(geo, M.curtain); m.castShadow = true; m.userData.dyn = true;
            var aa = i ? a1 : a0, y = G + 0.06 + h / 2;
            if (axis === 'x') { m.position.set(aa, y, c + side * 0.22); } else { m.position.set(c + side * 0.22, y, aa); m.rotation.y = -Math.PI / 2; }
            ginasio.grp.add(m); pa.push(m);
        });
        if (axis === 'x') B(garage, M.black, a0, a1, U - 0.43, U - 0.38, c + side * 0.22 - 0.03, c + side * 0.22 + 0.03, true); else B(garage, M.black, c + side * 0.22 - 0.03, c + side * 0.22 + 0.03, U - 0.43, U - 0.38, a0, a1, true);
        curtains.push(pa);
    }
    curtain('x', -5.15, 17.0, GX1, 1); curtain('z', GX1, -5.15, 2.8, -1); curtain('x', 2.85, 17.0, GX1, -1);
    var curtK = 1;
    function curtSet(k) { curtK = k; curtains.forEach(function (pa) { pa.forEach(function (m) { m.scale.x = lerp(1, 0.1, k); }); }); }
    curtSet(1);
    function curtSwitch(on, instant) {
        var a = curtK, b = on ? 1 : 0; ginasio.sw.gcurt = on;
        if (instant) { curtSet(b); request(); return; }
        if (Math.abs(a - b) < 0.01) return;
        animate(2800, function (e) { curtSet(lerp(a, b, e)); }); gateSound(on);
        if (S.panelRoom === 'ginasio') openPanel('ginasio');
    }
    /* equipamento modelado no Blender (passadeira, bicicletas, banco e halteres) */
    var GM = {
        plastic: std({ color: 0x2b2e33, roughness: 0.42, metalness: 0.15 }), belt: std({ color: 0x151617, roughness: 0.92 }),
        screen: std({ color: 0x06101a, emissive: 0x3fb4ff, emissiveIntensity: 1.1, roughness: 0.3 }), rubber: std({ color: 0x0d0e0f, roughness: 0.9 }),
        steel: M.steel, frame: std({ color: 0xc4161f, roughness: 0.3, metalness: 0.45, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
        flywheel: std({ color: 0x23262a, roughness: 0.35, metalness: 0.9 }), seat: std({ color: 0x15161a, roughness: 0.55 }),
        iron: std({ color: 0x1b1d20, roughness: 0.42, metalness: 0.85 }), black: M.black
    };
    function b64(str, T) { var bin = atob(str), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); }
    function gymItem(name, x, z, ry) {
        var d = window.EAJ_GYM && window.EAJ_GYM[name]; if (!d) return null;
        var g = grp(ginasio.after, 'gym-' + name); g.position.set(x, G + 0.02, z); g.rotation.y = ry || 0;
        Object.keys(d).forEach(function (m) {
            var P = b64(d[m].p, Int16Array), N = b64(d[m].n, Int8Array), I = b64(d[m].i, Uint16Array), pf = new Float32Array(P.length), nf = new Float32Array(N.length), k;
            for (k = 0; k < P.length; k++) pf[k] = P[k] / 2000; for (k = 0; k < N.length; k++) nf[k] = N[k] / 127;
            var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pf, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nf, 3)); geo.setIndex(new THREE.BufferAttribute(I, 1));
            var me = new THREE.Mesh(geo, GM[m] || M.black); me.castShadow = true; me.receiveShadow = true; g.add(me);
        });
        return g;
    }
    gymItem('treadmill', 19.7, 0, Math.PI);
    gymItem('bike', 19.4, -2.35, Math.PI); gymItem('bike', 19.4, 2.0, Math.PI);
    gymItem('bench', 21.6, -3.2, Math.PI / 2); gymItem('rack', 21.6, -4.55, 0);
    /* tapetes de ioga enrolados e bola */
    [[22.6, -2.2, 0x6f7d62], [22.6, -1.8, 0xc4a77d], [22.6, -1.4, 0x3a4a5c]].forEach(function (a) { var m = std({ color: a[2], roughness: 0.85 }); var c = CY(ginasio.after, m, a[0], G + 0.17, a[1], 0.15, 0.15, 0.6, 18); c.rotation.z = Math.PI / 2; });
    SP(ginasio.after, std({ color: 0x4a6f8c, roughness: 0.5 }), 22.9, G + 0.34, 0.6, 0.32, 1, 1, 1, 1);
    B(ginasio.after, std({ color: 0x1c1d1f, roughness: 0.9 }), 22.0, 23.6, G + 0.02, G + 0.045, -2.5, 0.2, true);
    [[17.7, 2.45], [23.55, -4.7]].forEach(function (a) { CY(ginasio.after, M.pot, a[0], G + 0.3, a[1], 0.22, 0.2, 0.6, 20); shrub(ginasio.after, a[0], a[1], 0.9); ginasio.after.children[ginasio.after.children.length - 1].position.y += G + 0.55; });
    gateSet(false, true); entryDoorSet(false, true);

    var info = {
        sala: { t: 'Sala principal', d: 'Sala luminosa junto à porta de entrada, com lareira linear, parede de TV em ripado de nogueira, mesa de jantar em nogueira, escadaria em vista e vista para o jardim.', w: ['Pladur e tetos', 'Eletricidade', 'Carpintaria', 'Pintura'], f: ['Pavimento em pedra polida bege', 'Paredes em estuque mate', 'Sanca com LED indireto', 'Estores motorizados'], m: ['Pedra natural', 'Mármore Calacatta', 'Nogueira', 'Latão escovado', 'Linho', 'Couro'], e: ['TV OLED de 77"', 'Lareira linear com som de fogo', 'Som integrado no teto', 'Ar condicionado'], x: ['Iluminação regulável', 'Cortinas e estores motorizados com som', 'Climatização por divisão'] },
        cozinha: { t: 'Cozinha gourmet', d: 'Cozinha gourmet aberta, ligada à sala por um vão amplo, com ilha central de quatro metros em mármore com queda de água, armários em nogueira até ao teto e eletrodomésticos de encastrar em inox.', w: ['Canalização', 'Eletricidade', 'Carpintaria', 'Revestimentos'], f: ['Armários em nogueira', 'Ilha e bancada em mármore Calacatta', 'Alçado em mármore'], m: ['Mármore', 'Nogueira', 'Aço inox', 'Latão', 'Couro'], e: ['Frigorífico americano inteligente', 'Forno multifunções e micro-ondas', 'Placa de indução', 'Exaustor integrado', 'Máquina de lavar loiça', 'Máquina de café automática', 'Torneira inteligente'], x: ['LED sob os armários', 'Gavetas com abertura automática', 'Frigorífico com ecrã'] },
        suite: { t: 'Suíte principal', d: 'Suíte principal com cama king-size, cabeceira estofada, closet aberto com prateleiras interativas por categoria (inverno, verão, calçados e acessórios) e casa de banho privativa com banheira de hidromassagem redonda.', w: ['Carpintaria', 'Pladur', 'Eletricidade', 'Pintura'], f: ['Pavimento em madeira premium', 'Cabeceira estofada em linho', 'Closet em nogueira com iluminação LED', 'Iluminação indireta'], m: ['Carvalho', 'Nogueira', 'Linho', 'Espelho bronze', 'Latão'], e: ['Cama king-size', 'Closet inteligente por categorias', 'TV de 65"', 'Ar condicionado'], x: ['Roupeiro com prateleiras interativas', 'Cortinas motorizadas com som', 'Cenários de luz', 'Climatização'] },
        banhosuite: { t: 'Casa de banho da suíte', d: 'Casa de banho privativa em mármore, com duche walk-in, chuveiro de teto, bancada dupla, espelhos com luz e banheira de hidromassagem redonda, com casco contínuo em acrílico, jatos em latão, luz subaquática e apoio de cabeça.', w: ['Canalização', 'Revestimentos', 'Eletricidade', 'Impermeabilização'], f: ['Revestimento integral em mármore', 'Nicho embutido iluminado', 'Base de duche em pedra'], m: ['Mármore', 'Carvalho', 'Vidro temperado', 'Preto mate'], e: ['Banheira de hidromassagem redonda', 'Duche walk-in com chuva', 'Bancada dupla com dois lavatórios', 'Sanita suspensa', 'Toalheiro aquecido'], x: ['Hidromassagem com bolhas, luz e som de água', 'Espelhos LED', 'Ventilação inteligente'] },
        quarto2: { t: 'Suíte 2', d: 'Suíte de hóspedes luminosa, virada a nascente, com casa de banho privativa em vidro, televisão, roupeiro e acesso ao terraço sobre a garagem.', w: ['Carpintaria', 'Pintura', 'Eletricidade', 'Canalização'], f: ['Pavimento em madeira', 'Paredes em tinta mate', 'Cabeceira estofada', 'Casa de banho em vidro e mármore'], m: ['Carvalho', 'Algodão', 'Linho', 'Vidro temperado'], e: ['Cama de casal', 'Casa de banho privativa com duche', 'Roupeiro', 'TV', 'Ar condicionado'], x: ['Iluminação inteligente', 'Estores motorizados com som'] },
        quarto3: { t: 'Suíte 3', d: 'Suíte de trabalho e hóspedes, com casa de banho privativa, secretária de design, cadeira ergonómica e roupeiro.', w: ['Carpintaria', 'Pintura', 'Eletricidade', 'Canalização'], f: ['Pavimento em madeira', 'Casa de banho em vidro e mármore', 'Estore de rolo'], m: ['Carvalho', 'Tecido técnico', 'Aço preto', 'Vidro temperado'], e: ['Cama', 'Casa de banho privativa com duche', 'Roupeiro', 'Secretária', 'Cadeira ergonómica'], x: ['Iluminação inteligente', 'Estores automáticos com som'] },
        banho: { t: 'Casa de banho social', d: 'Casa de banho social no corredor de entrada, completa, com duche moderno, móvel suspenso em nogueira com tampo em mármore e espelho em arco com luz.', w: ['Canalização', 'Revestimentos', 'Eletricidade'], f: ['Revestimento em pedra e mármore', 'Torneiras em preto mate', 'Apliques em latão'], m: ['Mármore', 'Porcelânico', 'Latão'], e: ['Duche com resguardo', 'Móvel suspenso', 'Sanita suspensa'], x: ['Iluminação automática', 'Espelho com luz'] },
        escada: { t: 'Escadaria', d: 'Escadaria em degraus flutuantes de carvalho, guarda em vidro temperado e LED embutido em cada degrau, à vista de toda a sala.', w: ['Serralharia', 'Carpintaria', 'Eletricidade'], f: ['Degraus flutuantes em carvalho', 'Guarda em vidro temperado', 'Corrimão em latão'], m: ['Carvalho maciço', 'Vidro temperado', 'Latão'], e: ['Suspensão de esferas de luz'], x: ['LED nos degraus com sensor'] },
        entrada: { t: 'Entrada principal', d: 'Hall de entrada com porta pivotante em nogueira, soleira em pedra e corredor em pedra natural que liga à sala, à casa de banho social e à escadaria.', f: ['Porta pivotante em nogueira maciça', 'Pavimento em pedra natural', 'Iluminação embutida'], m: ['Nogueira', 'Pedra natural', 'Latão escovado'], e: ['Fechadura inteligente', 'Videoporteiro'], x: ['Abertura automática ao aproximar'] },
        ginasio: { t: 'Ginásio', d: 'Ginásio privado ligado à garagem, com paredes de vidro do chão ao teto, cortinas elétricas e vista para o jardim, passadeira diante da televisão, duas bicicletas de spinning, banco e halteres, e parede de espelhos.', f: ['Pavimento técnico em borracha', 'Paredes de vidro em três lados', 'Parede de espelhos e painel de TV em nogueira'], m: ['Vidro temperado', 'Borracha técnica', 'Nogueira', 'Espelho'], e: ['Passadeira', '2 bicicletas de spinning', 'Banco e halteres', 'Televisão', 'Cortinas elétricas'], x: ['Cortinas que abrem e fecham sozinhas', 'Porta de vidro para a garagem'] },
        garagem: { t: 'Garagem', d: 'Garagem ampla para dois carros, com portão seccional em ripado de seis metros, e porta direta para o ginásio, carregador de carro elétrico, arrumação em nogueira e iluminação linear.', f: ['Pavimento em betão polido', 'Portão seccional em ripado', 'Iluminação linear LED'], m: ['Betão polido', 'Nogueira', 'Pedra da fachada'], e: ['Carregador de carro elétrico', 'Portão motorizado'], x: ['Portão com abertura automática'] },
        jardim: { t: 'Exterior e jardim', d: 'Jardim paisagístico com piscina revestida a mosaico, deck em pedra natural, espreguiçadeiras, lounge com luzes de fios, palmeiras e caminhos em pedra até à entrada.', w: ['Paisagismo', 'Carpintaria exterior', 'Eletricidade', 'Pavimentos'], f: ['Deck em pedra natural', 'Coping em pedra clara', 'Relvado natural'], m: ['Pedra natural', 'Mosaico azul', 'Teca', 'Vidro'], e: ['Piscina', 'Lounge exterior', 'Espreguiçadeiras'], x: ['Iluminação exterior', 'Luz da piscina'] }
    };
    window.__eajRoomInfo = info;
    function roomInfo(k) {
        var d = info[k] || {}, o = ((window.__eajCMS && window.__eajCMS.rooms) || {})[k] || {}, r = {};
        ['t', 'd', 'w', 'f', 'm', 'e', 'x'].forEach(function (f) { r[f] = (o[f] && (Array.isArray(o[f]) ? o[f].length : String(o[f]).trim())) ? o[f] : d[f]; });
        return r;
    }

    /* juntar malhas estáticas (menos chamadas de desenho) */
    [site, trees, pool, garage, W0, W1, slab1, gslab, roof, ground, upper].forEach(function (g) { try { mergeGroup(g); } catch (e) {} });
    ROOM_ORDER.forEach(function (k) { var r = ROOMS[k]; [r.after, r.before].forEach(function (g) { try { mergeGroup(g); } catch (e) {} }); });

    /* ═════════════════ ESTADO, CÂMARA E VISTAS ═════════════════ */
    var ui = stage.querySelector('.m-ui'), hots = stage.querySelector('.m-hots'), panel = stage.querySelector('.m-panel');
    var S = { muted: false, mode: 'hero', view: 'ext', floor: 0, room: null, night: false, ext: true, size: { w: 1, h: 1 }, drag: null, keys: {}, open: false };
    var cur = { pos: V3(0, 10, 40), tgt: V3(1, 2.4, 0.5), fov: 30 };
    var orbit = { az: -0.36, pol: 1.34, r: 42, tgt: V3(1.2, 2.6, 0.6) };
    var fp = { pos: V3(), yaw: 0, pitch: 0, room: null };
    var tween = null, hero = { mx: 0, my: 0, t: 0 }, viewOffY = 0;

    /* enquadramento: caixa da casa dentro de uma zona do ecrã */
    var HOUSE_BOX = [V3(-13.8, 0, -6.2), V3(29, 8.8, 9.2)];
    function corners(b) { var o = []; [b[0].x, b[1].x].forEach(function (x) { [b[0].y, b[1].y].forEach(function (y) { [b[0].z, b[1].z].forEach(function (z) { o.push(V3(x, y, z)); }); }); }); return o; }
    var HC = corners(HOUSE_BOX), HTGT = V3(1.4, 3.25, 1.2);
    function fitR(az, pol, zone, margin) {
        var dir = V3(Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az));
        var right = V3().crossVectors(dir.clone().negate(), V3(0, 1, 0)).normalize(), up = V3().crossVectors(right, dir.clone().negate());
        var t = Math.tan(camera.fov * Math.PI / 360), th = t * (zone.w / S.size.h) * margin, tv = t * (zone.h / S.size.h) * margin, r = 0;
        HC.forEach(function (c) { var d = c.clone().sub(HTGT), al = d.dot(dir); r = Math.max(r, Math.abs(d.dot(right)) / th + al, Math.abs(d.dot(up)) / tv + al); });
        return r;
    }
    function heroZone() {
        var z = document.querySelector('[data-mansion-zone]'), sr = stage.getBoundingClientRect();
        if (!z) return { x: 0, y: S.size.h * 0.35, w: S.size.w, h: S.size.h * 0.62 };
        var r = z.getBoundingClientRect();
        return { x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height };
    }
    function setCamFromOrbit(o, out) {
        out.tgt.copy(o.tgt);
        out.pos.set(o.tgt.x + o.r * Math.sin(o.pol) * Math.sin(o.az), o.tgt.y + o.r * Math.cos(o.pol), o.tgt.z + o.r * Math.sin(o.pol) * Math.cos(o.az));
        return out;
    }
    function heroCam() {
        /* câmara baixa, de três quartos, como na fotografia da fachada ao entardecer */
        var zone = heroZone(), az = -0.3 + hero.mx * 0.05, pol = 1.4 + hero.my * 0.01;
        camera.fov = 30;
        var narrow = S.size.w < 700, r = fitR(az, pol, narrow ? { w: zone.w * 0.8, h: zone.h * 0.95 } : zone, narrow ? 0.99 : 1.02);
        var o = { tgt: V3(1.2, 3.15, 0.9), az: az, pol: pol, r: r * 0.985 };
        setCamFromOrbit(o, cur); cur.fov = 30;
        /* deslocar o centro óptico para o centro da zona */
        S.offX = S.size.w / 2 - (zone.x + zone.w / 2); S.offY = S.size.h / 2 - (zone.y + zone.h / 2);
    }

    function resize() {
        var r = stage.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
        S.size = { w: w, h: h };
        renderer.setSize(w, h, false); if (S.pan) setTimeout(measurePanel, 50);
        camera.aspect = w / h; camera.updateProjectionMatrix();
        request();
    }

    function visibility() {
        var top = S.view === 'top';
        roof.visible = !top;
        upper.visible = !(top && S.floor === 0);
        /* no interior do piso 0, as divisões do piso 1 continuam visíveis por cima (teto) */
        stage.classList.toggle('is-top', top);
    }

    /* ─── animação de câmara (keyframes com easing) ─── */
    function snap() { return { pos: cur.pos.clone(), tgt: cur.tgt.clone(), fov: cur.fov }; }
    function goTo(frames, dur, done) {
        var list = [snap()].concat(frames);
        tween = { list: list, t0: performance.now(), dur: reduce ? 1 : dur, done: done };
        request();
    }
    function stepTween(now) {
        if (!tween) return false;
        var k = clamp((now - tween.t0) / tween.dur, 0, 1), n = tween.list.length - 1;
        var e = ease(k) * n, i = Math.min(n - 1, Math.floor(e)), f = e - i, a = tween.list[i], b = tween.list[i + 1];
        cur.pos.lerpVectors(a.pos, b.pos, f); cur.tgt.lerpVectors(a.tgt, b.tgt, f); cur.fov = lerp(a.fov, b.fov, f);
        if (k >= 1) { var d = tween.done; tween = null; if (d) d(); }
        return true;
    }
    function orbitFrame(o) { var f = setCamFromOrbit(o, { pos: V3(), tgt: V3() }); f.fov = 32; return f; }
    function extOrbitDefault() { var zone = { w: S.size.w, h: S.size.h * 0.86 }; return { az: -0.36, pol: 1.34, r: fitR(-0.36, 1.34, zone, 0.94), tgt: HTGT.clone() }; }

    function setView(v, opts) {
        opts = opts || {};
        var prev = S.view; S.view = v;
        ui && ui.setAttribute('data-view', v);
        $$('[data-view]', ui).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === v)); });
        if (v !== 'top') closePlanCard();
        if (v === 'ext') {
            S.room = null; closePanel(true); roomShadow(null);
            var o = extOrbitDefault(); orbit.az = o.az; orbit.pol = o.pol; orbit.r = o.r; orbit.tgt.copy(o.tgt);
            var f = orbitFrame(orbit);
            if (prev === 'int' && fp.room) { var out = outsidePoint(ROOMS[fp.room]); goTo([out, f], 1800, visibility); }
            else goTo([f], 1300);
            visibility();
        } else if (v === 'top') {
            S.room = null; roomShadow(null);
            visibility();
            var fov = 32, tn = Math.tan(fov * Math.PI / 360), asp = S.size.w / S.size.h, d = Math.max(10.8 / tn, 21.4 / (tn * asp)) * (asp < 1 ? 1.02 : 1.05);
            goTo([{ pos: V3(7.2, d, 3.6), tgt: V3(7.2, 0, 3.2), fov: fov }], 1500); closePlanCard();
        } else if (v === 'int') {
            enterRoom(opts.room || fp.room || 'sala');
        }
        updateHots(); request();
    }
    function outsidePoint(r) {
        var b = r.box, cx = (b[0] + b[1]) / 2, cz = (b[2] + b[3]) / 2, y = r.y + 1.8;
        if (r.key === 'jardim') return { pos: V3(-2, 6, 22), tgt: V3(-6, 1, 7), fov: 40 };
        return { pos: V3(cx * 0.9, y + 2.2, 17), tgt: V3(cx, y, cz), fov: 40 };
    }
    function eyeFrame(r) {
        var p = V3(r.eye[0], r.eye[1], r.eye[2]), l = V3(r.look[0], r.look[1], r.look[2]);
        var mobile = S.size.w < S.size.h;
        return { pos: p, tgt: l, fov: mobile ? 72 : 58 };
    }
    /* sombras dos pontos de luz: só na divisão onde estamos, para manter o desenho leve */
    function roomShadow(k) {
        ROOM_ORDER.forEach(function (x) { var r = ROOMS[x]; if (r.light) { var on = (x === k); if (r.light.castShadow !== on) r.light.castShadow = on; } });
    }
    function enterRoom(k) {
        var r = ROOMS[k]; if (!r) return;
        S.view = 'int'; S.room = k; S.floor = r.floor; roomShadow(k);
        ui && ui.setAttribute('data-view', 'int');
        $$('[data-view]', ui).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === 'int')); });
        $$('[data-floor]', ui).forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-floor') === r.floor)); });
        visibility();
        var target = eyeFrame(r), frames;
        var wasInside = fp.room && cur.pos.distanceTo(V3(ROOMS[fp.room].eye[0], ROOMS[fp.room].eye[1], ROOMS[fp.room].eye[2])) < 6;
        if (wasInside && ROOMS[fp.room].floor === r.floor) frames = [target];
        else frames = [outsidePoint(r), target];
        if (r.approach && !wasInside) frames = r.approach(target);
        fp.room = k;
        if (r.onEnter && !wasInside) r.onEnter();
        goTo(frames, r.approach && !wasInside ? r.approachDur : (frames.length > 1 ? 2400 : 1400), function () { fp.baseY = k === 'jardim' ? 0.12 : (r.startY != null ? r.startY : r.y); fp.pos.copy(target.pos); var d = target.tgt.clone().sub(target.pos); fp.yaw = Math.atan2(d.x, d.z); fp.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); fp.active = true; });
        fp.active = false;
        openPanel(k);
        $$('[data-go]', ui).forEach(function (b) { b.setAttribute('aria-current', String(b.getAttribute('data-go') === k)); });
        updateHots();
    }
    function fpApply() {
        if (!fp.active) return;
        var cp = Math.cos(fp.pitch);
        cur.pos.copy(fp.pos);
        cur.tgt.set(fp.pos.x + Math.sin(fp.yaw) * cp, fp.pos.y + Math.sin(fp.pitch), fp.pos.z + Math.cos(fp.yaw) * cp);
    }
    /* zonas onde se pode andar (x0, x1, z0, z1, altura do pavimento ou 's' para a escada) */
    var WALK = [
        [-9.75, -2.15, -4.75, 4.75, G], [-2.25, -1.9, 3.5, 4.75, G],
        [-0.95, 4.85, -4.25, 4.8, G], [-1.95, -0.7, 1.05, 4.75, G], [4.8, 5.2, 1.4, 2.3, G], [5.15, 8.85, -1.05, 4.8, G], [7.2, 7.9, -1.4, -0.95, G], [6.55, 8.85, -4.8, -1.3, G],
        [-6.2, -4.8, 4.7, 5.7, G], [6.3, 7.4, 4.7, 5.7, G],
        [-12.0, 16.9, 5.3, 12.3, 0.12],
        [-1.9, -0.85, -3.9, 1.0, 's'],
        [-1.95, 4.55, -4.95, -3.8, U], [-0.68, 0.45, -3.9, -0.45, U], [-0.5, 0.3, -0.5, -0.25, U],
        [-0.65, 3.25, -0.3, 4.8, U], [0.7, 1.6, -0.62, -0.2, U], [0.75, 3.25, -3.65, -0.55, U], [3.5, 4.5, -3.9, 4.8, U],
        [4.4, 4.8, 0.6, 1.3, U], [4.75, 8.85, 0.35, 4.85, U], [4.4, 4.8, -0.9, -0.2, U], [4.75, 8.85, -4.85, 0.05, U],
        [8.8, 9.3, 0.9, 2.3, U], [9.25, 16.65, -5.0, 2.6, U],
        [0.6, 1.8, 4.7, 5.5, U], [6.2, 7.4, 4.7, 5.5, U], [-1.9, 9.0, 5.3, 6.2, U],
        [16.5, 17.4, -4.65, -3.75, G], [17.0, 23.8, -5.0, 2.7, G], [16.9, 33, -8, 12.3, 0.12],
        [9.45, 16.55, -4.55, 2.55, G], [10.05, 16.05, 2.4, 3.0, G], [9.3, 16.6, 2.9, 5.4, 0.12]
    ];
    var OBST = [
        [1.05, 2.15, -3.9, -0.5, G], [2.25, 3.55, -2.85, -1.55, G], [2.75, 3.65, 0.1, 0.9, G], [2.65, 3.55, -4.3, -3.5, G], [1.4, 3.8, 2.25, 3.75, G], [0.3, 2.4, -5.0, -4.5, G], [4.3, 4.95, -4.45, 0.05, G], [1.72, 3.28, -2.08, -0.52, U],
        [-8.45, -4.2, -2.45, -1.0, G], [-7.45, -4.75, 1.9, 4.3, G], [-10.3, -2.5, 7.95, 12.25, 0.12], [-10.0, -6.8, 5.4, 6.6, 0.12], [-8.9, -7.9, 6.75, 7.75, 0.12], [-12.2, -10.85, 8.65, 11.1, 0.12],
        [0.5, 3.4, 1.2, 3.45, U], [-1.9, 0.0, 3.3, 4.95, U], [-1.35, -0.8, 1.0, 3.4, U], [0.55, 1.3, -3.4, -0.85, U], [4.6, 6.9, 2.15, 4.05, U], [7.65, 8.6, 3.85, 4.85, U], [6.8, 8.45, -2.2, 0.2, U], [4.95, 7.05, -4.97, -4.2, U], [5.7, 6.3, -4.2, -3.6, U], [6.9, 8.95, 0.25, 2.55, U], [7.15, 8.95, -4.95, -2.9, U]
    ];
    OBST.push(DOOR_OB, GATE_OB, GDOOR_OB, BAL_OB[0], BAL_OB[1], [10.45, 12.45, -2.1, 2.8, G], [13.75, 15.75, -2.1, 2.8, G], [9.3, 10.1, -4.55, -1.15, G],
        [-1.7, -0.7, 5.8, 6.2, U], [3.5, 4.5, 5.8, 6.2, U], [7.9, 8.9, 5.8, 6.2, U]);
    OBST.push([18.7, 20.4, -0.55, 0.55, G], [18.9, 20.0, -2.75, -1.95, G], [18.9, 20.0, 1.6, 2.4, G], [21.0, 22.2, -3.6, -2.8, G], [20.8, 22.4, -4.8, -4.3, G]);
    function stairsY(z) { return G + clamp((0.95 - z) / 4.8, 0, 1) * (U - G); }
    function walkY(x, z, cy) {
        var best = null;
        WALK.forEach(function (w) {
            if (x < w[0] || x > w[1] || z < w[2] || z > w[3]) return;
            var y = w[4] === 's' ? stairsY(z) : w[4];
            if (Math.abs(y - cy) < 0.45 && (best === null || Math.abs(y - cy) < Math.abs(best - cy))) best = y;
        });
        if (best === null) return null;
        for (var i = 0; i < OBST.length; i++) { var o = OBST[i]; if (Math.abs(o[4] - best) < 0.3 && x > o[0] && x < o[1] && z > o[2] && z < o[3]) return null; }
        return best;
    }
    function roomAt(x, z, y) {
        if (x >= -1.98 && x <= -0.74 && z >= -3.9 && z <= 1.05 && y > G + 0.15 && y < U - 0.15) return 'escada';
        if (y < G - 0.1) return 'jardim';
        var f = y > U - 0.4 ? 1 : 0;
        if (f === 1 && z > 5.0 && z < 6.4 && x > -2 && x < 9.1) return x < 4.0 ? 'suite' : 'quarto2';
        for (var i = 0; i < ROOM_ORDER.length; i++) { var k = ROOM_ORDER[i], r = ROOMS[k], b = r.box; if (k === 'escada' || k === 'jardim' || r.floor !== f) continue; if (x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3]) return k; }
        return null;
    }
    function fpMove(dist) {
        if (fp.baseY == null) return;
        var nx = fp.pos.x + Math.sin(fp.yaw) * dist, nz = fp.pos.z + Math.cos(fp.yaw) * dist;
        var y = walkY(nx, nz, fp.baseY);
        if (y === null) { y = walkY(nx, fp.pos.z, fp.baseY); if (y !== null) nz = fp.pos.z; else { y = walkY(fp.pos.x, nz, fp.baseY); if (y !== null) nx = fp.pos.x; else return; } }
        fp.pos.x = nx; fp.pos.z = nz; fp.baseY = y; fp.pos.y = lerp(fp.pos.y, y + 1.62, 0.35);
        if (gateDoor.k < 0.5 && nz > 0.8 && nz < 6.2 && nx > 10.0 && nx < 16.2 && dist > 0) gateSet(true);
        SLIDERS.forEach(function (o) { var near = nx > o.x0 - 0.6 && nx < o.x1 + 0.6 && nz > 3.9 && nz < 6.3 && y > U - 0.3; if (near && o.k < 0.5) slideSet(o, true); else if (!near && o.k > 0.5 && (nz < 3.4 || nz > 6.5 || nx < o.x0 - 1.4 || nx > o.x1 + 1.4)) slideSet(o, false); });
        if (gymDoor.k < 0.5 && nx > 15.4 && nx < 18.2 && nz > -5.0 && nz < -3.4 && y < U - 0.3) gymDoorSet(true);
        if (entryDoor.k < 0.5 && nz > 4.6 && nz < 7.6 && nx > 6.0 && nx < 7.7 && dist > 0) entryDoorSet(true);
        var k = roomAt(nx, nz, y);
        if (k && k !== S.room) {
            S.room = k; fp.room = k; S.floor = ROOMS[k].floor; roomShadow(k === 'escada' || k === 'jardim' ? null : k);
            $$('[data-go]', ui).forEach(function (b) { b.setAttribute('aria-current', String(b.getAttribute('data-go') === k)); });
            if (S.view === 'int') openPanel(k);
            daylight();
        }
    }

    /* ═════════════════ CASA INTELIGENTE ═════════════════ */
    var anims = [];
    function animate(dur, fn, done) { anims.push({ t0: performance.now(), dur: reduce ? 1 : dur, fn: fn, done: done }); request(); }
    function setLight(r, on) {
        r.on.luz = on;
        var from = r.led[0] ? r.led[0].emissiveIntensity : 0, to = on ? 1.6 : 0, lf = r.light ? r.light.intensity : 0, lt = on ? (r.lightMax || 1) * (S.night ? 1.4 : 1) : 0;
        animate(450, function (k) { r.led.forEach(function (m) { if (m !== r.mirrorLed || on) m.emissiveIntensity = lerp(from, to, k); }); if (r.light) r.light.intensity = lerp(lf, lt, k); if (r.key === 'escada') r.stepLed.emissiveIntensity = lerp(from, to, k); });
    }
    function setBlinds(r, closed) { r.on.persianas = closed; r.bTarget = closed ? 1 : 0; r.bT = r.bT || 0; var rem = Math.abs(r.bTarget - r.bT); if (rem > 0.02) blindSound(rem * 1.9 + 0.25); request(); }
    var BLIND_COLORS = [['Branco', '#f1efe9'], ['Linho', '#e4d9c4'], ['Areia', '#cbb48f'], ['Cinza', '#9b9d9c'], ['Grafite', '#3e4348'], ['Azul-marinho', '#1f3a52'], ['Verde-salva', '#6f7d62'], ['Terracota', '#b2694a'], ['Dourado', '#c6a066']];
    function setBlindColor(r, hex) {
        if (!r.blindMat) return; r.blindColor = hex;
        var from = r.blindMat.color.clone(), to = new THREE.Color(hex);
        animate(600, function (k) { r.blindMat.color.copy(from).lerp(to, k); });
    }
    function blindsStep(dt) {
        var moving = false;
        ROOM_ORDER.forEach(function (k) {
            var r = ROOMS[k]; if (!r.blinds.length || r.bTarget == null) return;
            r.bT = r.bT || 0; if (Math.abs(r.bT - r.bTarget) < 0.001) return;
            var st = dt * (reduce ? 10 : 0.42); r.bT = r.bT < r.bTarget ? Math.min(r.bTarget, r.bT + st) : Math.max(r.bTarget, r.bT - st);
            r.blinds.forEach(function (b) { b.t = r.bT; b.set(r.bT); });
            moving = true;
            if (S.panelRoom === k) { var o = panel.querySelector('[data-blout]'); if (o) o.textContent = blindLabel(r); }
        });
        if (moving) daylight();
        return moving;
    }
    function blindLabel(r) { var t = r.bT || 0; if (t < 0.01) return 'Abertas'; if (t > 0.99) return 'Fechadas'; return Math.round(t * 100) + '% fechadas'; }
    /* roupeiro interativo da suíte principal */
    var CLOSET_CATS = [['tudo', 'Tudo'], ['inverno', 'Inverno'], ['verao', 'Verão'], ['calcados', 'Calçados'], ['acessorios', 'Acessórios']];
    function closetLabel(c) { return (CLOSET_CATS.filter(function (x) { return x[0] === c; })[0] || CLOSET_CATS[0])[1]; }
    function setCloset(cat) {
        var c = suite.closet; if (!c || (cat !== 'tudo' && !c.groups[cat])) return;
        c.cur = cat;
        Object.keys(c.groups).forEach(function (k) { c.groups[k].visible = cat === 'tudo' || cat === k; });
        var l0 = c.led.emissiveIntensity, p0 = c.light.intensity;
        animate(320, function (e) { c.led.emissiveIntensity = lerp(l0, 2.1, e); c.light.intensity = lerp(p0, 1.25, e); });
        beep(cat === 'inverno' ? 560 : cat === 'verao' ? 780 : cat === 'calcados' ? 500 : cat === 'acessorios' ? 880 : 680);
        request();
    }
    function setClima(r, on) {
        r.on.clima = on; if (!r.ac && !r.thermo) return;
        var heat = r.temp > 23;
        if (r.ac) {
            r.ac.led.emissive.setHex(heat ? 0xff8a3a : 0x3aa0ff);
            var a0 = r.ac.flap.rotation.x, a1 = on ? -0.75 : 0, o0 = r.ac.air.material.opacity;
            animate(900, function (k) { r.ac.flap.rotation.x = lerp(a0, a1, k); r.ac.led.emissiveIntensity = on ? 2 * k : 2 * (1 - k); r.ac.air.material.opacity = lerp(o0, on ? 0.55 : 0, k); });
            r.ac.air.material.color.setHex(heat ? 0xffc9a0 : 0xd6ecff);
        }
        drawThermo(r);
    }
    function drawThermo(r) {
        if (!r.thermo) return;
        var g = r.thermo.c.getContext('2d'), on = r.on.clima, heat = r.temp > 23;
        g.fillStyle = '#0d1114'; g.fillRect(0, 0, 128, 128);
        g.strokeStyle = on ? (heat ? '#ff9a4a' : '#59b4ff') : '#3a4148'; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 50, 0.75 * Math.PI, 2.25 * Math.PI); g.stroke();
        g.fillStyle = on ? '#ffffff' : '#7b858d'; g.font = '600 40px "Outfit", system-ui'; g.textAlign = 'center'; g.fillText(r.temp + '°', 64, 76);
        g.font = '500 14px system-ui'; g.fillText(on ? (heat ? 'Aquecer' : 'Arrefecer') : 'Desligado', 64, 100);
        r.thermo.tex.needsUpdate = true; request();
    }
    function drawFridge() {
        var c = coz.fridge.c, g = c.getContext('2d'), d = new Date();
        g.fillStyle = '#0b1014'; g.fillRect(0, 0, 128, 192);
        g.fillStyle = '#e8f3ff'; g.font = '600 34px "Outfit", system-ui'; g.textAlign = 'center';
        g.fillText(('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2), 64, 48);
        g.font = '500 15px system-ui'; g.fillStyle = '#8fd0ff'; g.fillText('Frigorífico 3 °C', 64, 92); g.fillText('Congelador −18 °C', 64, 116);
        if (coz.fridge.open) { g.fillStyle = '#ffb35c'; g.fillText('Porta aberta', 64, 152); } else { g.fillStyle = '#c9a46a'; g.fillText('Leite · Ovos · Fruta', 64, 152); }
        coz.fridge.tex.needsUpdate = true;
    }
    drawFridge(); setInterval(function () { drawFridge(); request(); }, 60000);
    function daylight() {
        var r = S.view === 'int' && S.room ? ROOMS[S.room] : null, k = 1;
        if (r && r.blinds.length) { k = 1 - 0.85 * (r.bT || 0); }
        var base = S.night ? 0.07 : 1;
        sun.intensity = 1.25 * base * k; hemi.intensity = (S.night ? 0.07 : 0.34) * k; fill.intensity = 0.18 * base * k;
    }
    function setExt(on) {
        S.ext = on;
        var f = extLed.emissiveIntensity, t = on ? 1.9 : 0, pl0 = jardim.poolLight.intensity, plt = on ? (S.night ? 1.8 : 0.9) : 0;
        animate(500, function (k) { extLed.emissiveIntensity = lerp(f, t, k); ext.lights.forEach(function (l) { l.intensity = lerp(l.intensity, on ? (S.night ? 1.9 : 1.35) : 0, k); }); jardim.poolLed.emissiveIntensity = lerp(jardim.poolLed.emissiveIntensity, on ? (S.night ? 1.5 : 0.6) : 0, k); jardim.poolLight.intensity = lerp(pl0, plt, k); });
    }
    function setNight(on) {
        S.night = on; stage.classList.toggle('is-night', on); stars.visible = on; setEnvSky(on);
        renderer.toneMappingExposure = on ? 1.16 : 1.06;
        if (scene.fog) { scene.fog.color.setHex(on ? 0x0b1a2b : 0x3b4266); scene.fog.density = on ? 0.0045 : 0.0026; }
        daylight();
        ROOM_ORDER.forEach(function (k) { var r = ROOMS[k]; if (r.light && r.on.luz) r.light.intensity = (r.lightMax || 1) * (on ? 1.4 : 1); });
        setExt(S.ext);
        if (typeof ambiMode === 'function') ambiMode();
        if (typeof syncTime === 'function') syncTime();
        request();
    }

    /* dispositivos próprios de cada divisão */
    var promoC = document.createElement('canvas'); promoC.width = 960; promoC.height = 540;
    var promoT = new THREE.CanvasTexture(promoC); promoT.encoding = THREE.sRGBEncoding;
    var promoMat = new THREE.MeshBasicMaterial({ map: promoT, toneMapped: false });
    var flameLight = new THREE.PointLight(0xff9a4a, 0, 6, 2); flameLight.position.set(-1.2, G + 0.8, 1.0); ground.add(flameLight);
    var live = { tv: {}, fire: false, cafe: 0, showers: {} };
    function makeRain(at) {
        var n = 380, geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), sp = [];
        for (var i = 0; i < n; i++) { var a = Math.random() * 6.28, rr = Math.random() * 0.15; pos[i * 3] = at.x + Math.cos(a) * rr; pos[i * 3 + 1] = at.y - Math.random() * 2; pos[i * 3 + 2] = at.z + Math.sin(a) * rr; sp.push(2.5 + Math.random() * 2); }
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        var pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xcfe9ff, size: 0.018, transparent: true, opacity: 0.85, depthWrite: false }));
        pts.visible = false; scene.add(pts); return { pts: pts, sp: sp, at: at, top: at.y, floor: at.y - 2.05 };
    }
    live.showers.banho = makeRain(banho.showerAt); live.showers.banhosuite = makeRain(bsu.showerAt);
    var vapour = (function () {
        var n = 140, geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), seed = [];
        for (var i = 0; i < n; i++) { seed.push({ a: Math.random() * 6.28, r: Math.random() * 0.09, t: Math.random() }); }
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        var puff = canvasTex(64, 64, function (g) { var gr = g.createRadialGradient(32, 32, 1, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }, 1, 1, false);
        var pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, map: puff, size: 0.16, transparent: true, opacity: 0.4, depthWrite: false }));
        pts.visible = false; scene.add(pts); return { pts: pts, seed: seed };
    })();
    function vapourStep(dt) {
        var on = live.hob, hood = live.hood, p = vapour.pts.geometry.attributes.position, any = false, P = coz.panAt, top = G + 1.3, hx = -5.48, hz = P.z - 0.12;
        vapour.seed.forEach(function (s, i) {
            if (!on && s.t <= 0) return;
            s.t += dt * (hood ? 0.9 : 0.35);
            if (s.t > 1) { if (on) { s.t = 0; s.a = Math.random() * 6.28; s.r = Math.random() * 0.09; } else { s.t = -1; p.setXYZ(i, 0, -50, 0); return; } }
            var k = Math.max(0, s.t), spread = hood ? (1 - k) * 0.1 : 0.1 + k * 0.35;
            var x = lerp(P.x + Math.cos(s.a) * s.r, hood ? hx : P.x, hood ? k * k : 0) + Math.cos(s.a + k * 3) * spread * (hood ? 0.3 : 1);
            var z = lerp(P.z + Math.sin(s.a) * s.r, hood ? hz : P.z, hood ? k * k : 0) + Math.sin(s.a + k * 3) * spread * (hood ? 0.3 : 0.6);
            var y = P.y + k * (hood ? (top - P.y) : 0.9);
            p.setXYZ(i, x, y, z); any = true;
        });
        p.needsUpdate = true; vapour.pts.material.opacity = 0.4; if (!any) vapour.pts.visible = false;
        return any;
    }
    function iceStep(now) {
        var t = (now - live.ice) / 1000, F = coz.fridge;
        F.ice.forEach(function (c, i) { var k = ((t * 1.6 + i / F.ice.length) % 1); c.position.set(0.26 + Math.sin(i * 7) * 0.03, G + 1.17 - k * 0.24, 0.07); c.rotation.set(k * 4 + i, k * 3, 0); });
        if (t > 3.2) { live.ice = 0; F.ice.forEach(function (c) { c.visible = false; }); coz.sw.ice = false; if (S.panelRoom === 'cozinha') { var b = panel.querySelector('[data-sw="dev:ice"]'); if (b) { b.classList.remove('is-on'); b.setAttribute('aria-pressed', 'false'); } } }
    }
    var actx = null, fan = null;
    /* som global: todos os sons da mansão passam por um volume geral que o botão "Som" silencia */
    var master = null;
    function ac() {
        var C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
        if (!actx) {
            actx = new C();
            try {
                master = actx.createGain(); master.gain.value = S.muted ? 0 : 1; master.connect(actx.destination);
                Object.defineProperty(actx, 'destination', { get: function () { return master; } });
            } catch (e) { master = null; }
        }
        if (actx.state === 'suspended') actx.resume();
        return actx;
    }
    function setMuted(on) {
        S.muted = !!on;
        if (master && actx) { master.gain.cancelScheduledValues(actx.currentTime); master.gain.setTargetAtTime(S.muted ? 0 : 1, actx.currentTime, 0.08); }
        if (S.muted) {
            if ('speechSynthesis' in window) { try { speechSynthesis.cancel(); } catch (e) {} }
            if (window.EAJPromo) { try { window.EAJPromo.music(false); window.EAJPromo.narrate(false); } catch (e) {} }
        }
        var b = document.querySelector('[data-mute]');
        if (b) {
            b.setAttribute('aria-pressed', String(S.muted));
            b.setAttribute('aria-label', S.muted ? 'Ligar o som' : 'Desligar o som');
            var u = b.querySelector('use'); if (u) u.setAttribute('href', S.muted ? '#i-volume-off' : '#i-volume');
            var sp = b.querySelector('span'); if (sp) sp.textContent = S.muted ? 'Sem som' : 'Som';
        }
    }
    function beep(f) { var c = ac(); if (!c) return; var o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; o.type = 'sine'; g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(0.08, c.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.18); o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 0.2); }
    function fanSound(on) {
        var c = ac(); if (!c) return;
        if (on && !fan) {
            var len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0), last = 0;
            for (var i = 0; i < len; i++) { last = last * 0.9 + (Math.random() * 2 - 1) * 0.1; d[i] = last * 3; }
            var src = c.createBufferSource(); src.buffer = buf; src.loop = true;
            var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
            var hum = c.createOscillator(); hum.frequency.value = 118; var hg = c.createGain(); hg.gain.value = 0.015;
            var g = c.createGain(); g.gain.value = 0; src.connect(lp); lp.connect(g); hum.connect(hg); hg.connect(g); g.connect(c.destination);
            src.start(); hum.start(); g.gain.linearRampToValueAtTime(0.16, c.currentTime + 0.8);
            fan = { g: g, n: [src, hum] };
        } else if (!on && fan) {
            var f = fan; fan = null; f.g.gain.cancelScheduledValues(c.currentTime); f.g.gain.setValueAtTime(f.g.gain.value, c.currentTime); f.g.gain.linearRampToValueAtTime(0, c.currentTime + 0.6);
            setTimeout(function () { f.n.forEach(function (x) { try { x.stop(); } catch (e) {} }); }, 700);
        }
    }
    /* ── sons procedurais: lareira (crepitar em ciclo), estores (motor) e hidromassagem (água em ciclo) ── */
    var fireSnd = null, tubSnd = null, blindSnd = null;
    function noiseBuf(c, sec) { var len = Math.floor(c.sampleRate * sec), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; return buf; }
    function fireSound(on) {
        var c = ac(); if (!c) return;
        if (on && !fireSnd) {
            var sr = c.sampleRate, len = sr * 3, buf = c.createBuffer(1, len, sr), d = buf.getChannelData(0), i, k, n, amp, pos, tau;
            for (i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.06 + Math.sin(i / sr * 46) * 0.035;
            for (k = 0; k < 52; k++) { pos = Math.floor(Math.random() * (len - 1400)); amp = 0.3 + Math.random() * 0.6; tau = 50 + Math.random() * 130; for (n = 0; n < 1200; n++) d[pos + n] += (Math.random() * 2 - 1) * amp * Math.exp(-n / tau); }
            var src = c.createBufferSource(); src.buffer = buf; src.loop = true;
            var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 950; bp.Q.value = 0.55;
            var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4600;
            var g = c.createGain(); g.gain.value = 0; src.connect(bp); bp.connect(lp); lp.connect(g); g.connect(c.destination);
            src.start(); g.gain.linearRampToValueAtTime(0.55, c.currentTime + 0.5);
            fireSnd = { g: g, n: [src] };
        } else if (!on && fireSnd) {
            var f = fireSnd; fireSnd = null; f.g.gain.cancelScheduledValues(c.currentTime); f.g.gain.setValueAtTime(f.g.gain.value, c.currentTime); f.g.gain.linearRampToValueAtTime(0, c.currentTime + 0.45);
            setTimeout(function () { f.n.forEach(function (x) { try { x.stop(); } catch (e) {} }); }, 520);
        }
    }
    function tubSound(on) {
        var c = ac(); if (!c) return;
        if (on && !tubSnd) {
            var src = c.createBufferSource(); src.buffer = noiseBuf(c, 2.2); src.loop = true;
            var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 560; lp.Q.value = 1.1;
            var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 190; bp.Q.value = 2.2;
            var g = c.createGain(); g.gain.value = 0;
            var lfo = c.createOscillator(); lfo.frequency.value = 6.8; var lg = c.createGain(); lg.gain.value = 0.04; lfo.connect(lg); lg.connect(g.gain);
            var pump = c.createOscillator(); pump.type = 'triangle'; pump.frequency.value = 64; var pg = c.createGain(); pg.gain.value = 0.055;
            src.connect(lp); lp.connect(bp); bp.connect(g); pump.connect(pg); pg.connect(g); g.connect(c.destination);
            src.start(); lfo.start(); pump.start(); g.gain.linearRampToValueAtTime(0.22, c.currentTime + 0.9);
            tubSnd = { g: g, n: [src, lfo, pump] };
        } else if (!on && tubSnd) {
            var t = tubSnd; tubSnd = null; t.g.gain.cancelScheduledValues(c.currentTime); t.g.gain.setValueAtTime(t.g.gain.value, c.currentTime); t.g.gain.linearRampToValueAtTime(0, c.currentTime + 0.8);
            setTimeout(function () { t.n.forEach(function (x) { try { x.stop(); } catch (e) {} }); }, 900);
        }
    }

    /* ═════════ AMBIENTE SONORO (dia / noite) ═════════
       De dia: pássaros. De noite: grilos suaves. Tudo sintetizado em WebAudio
       (sem ficheiros, sem ruído de fundo, sem música). */
    var ambi = null;
    S.sound = false;

    function ambiBuild() {
        var c = ac(); if (!c) return null;
        var out = c.createGain(); out.gain.value = 0;
        var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7200; lp.Q.value = 0.3;
        lp.connect(out); out.connect(c.destination);
        return { out: out, bus: lp, timer: null };
    }
    /* uma nota de pássaro: seno com varrimento de frequência e envolvente curta */
    function birdNote(t, f0, f1, dur, vol, pan) {
        var c = ac(); if (!c || !ambi) return;
        var o = c.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(f0, t);
        o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.55);
        o.frequency.exponentialRampToValueAtTime(f0 * 0.9, t + dur);
        var g = c.createGain();
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.18); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        var node = g;
        if (c.createStereoPanner) { var pn = c.createStereoPanner(); pn.pan.value = pan; g.connect(pn); node = pn; }
        o.connect(g); node.connect(ambi.bus); o.start(t); o.stop(t + dur + 0.05);
    }
    function birdCall() {
        var c = ac(); if (!c || !ambi || !S.sound || S.night) return;
        var t = c.currentTime + 0.05, pan = Math.random() * 1.6 - 0.8, kind = Math.floor(Math.random() * 4), f = 2400 + Math.random() * 1700, vol = 0.03 + Math.random() * 0.025, i;
        if (kind === 0) { /* piado curto repetido */
            var n = 2 + Math.floor(Math.random() * 3);
            for (i = 0; i < n; i++) birdNote(t + i * (0.13 + Math.random() * 0.05), f, f * 1.35, 0.1, vol, pan);
        } else if (kind === 1) { /* assobio de duas notas */
            birdNote(t, f * 0.8, f * 1.1, 0.26, vol, pan); birdNote(t + 0.3, f * 1.15, f * 0.85, 0.34, vol * 0.9, pan);
        } else if (kind === 2) { /* trilo rápido */
            var m = 7 + Math.floor(Math.random() * 6);
            for (i = 0; i < m; i++) birdNote(t + i * 0.052, f * (1 + (i % 2) * 0.12), f * 1.18, 0.05, vol * 0.8, pan);
        } else { /* frase ascendente */
            var q = 4 + Math.floor(Math.random() * 3);
            for (i = 0; i < q; i++) birdNote(t + i * 0.12, f * (0.85 + i * 0.08), f * (1.05 + i * 0.08), 0.1, vol, pan);
        }
    }
    /* grilo: grupo de pulsos de seno ~4,5 kHz com modulação de amplitude, muito suave */
    function cricketChirp() {
        var c = ac(); if (!c || !ambi || !S.sound || !S.night) return;
        var base = c.currentTime + 0.05, f = 4300 + Math.random() * 600, pan = Math.random() * 1.8 - 0.9, vol = 0.006 + Math.random() * 0.006;
        var groups = 1 + Math.floor(Math.random() * 3), gi, i;
        for (gi = 0; gi < groups; gi++) {
            var t0 = base + gi * (0.34 + Math.random() * 0.1), pulses = 3 + Math.floor(Math.random() * 2);
            for (i = 0; i < pulses; i++) {
                var t = t0 + i * 0.052;
                var o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f;
                var g = c.createGain();
                g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);
                var node = g;
                if (c.createStereoPanner) { var pn = c.createStereoPanner(); pn.pan.value = pan; g.connect(pn); node = pn; }
                o.connect(g); node.connect(ambi.bus); o.start(t); o.stop(t + 0.06);
            }
        }
    }
    function ambiTick() {
        if (!S.sound || !S.open) return;
        if (S.night) { cricketChirp(); if (Math.random() < 0.7) setTimeout(cricketChirp, 350 + Math.random() * 500); if (Math.random() < 0.45) setTimeout(cricketChirp, 900 + Math.random() * 600); }
        else if (Math.random() < 0.8) { birdCall(); if (Math.random() < 0.35) setTimeout(birdCall, 500 + Math.random() * 900); }
    }
    function ambiMode() {
        /* a troca dia/noite é tratada em cada tick (pássaros ou grilos); aqui só se dispara logo um som da nova ambiência */
        if (!ambi || !S.sound || !S.open) return;
        setTimeout(ambiTick, 500);
    }
    function setSound(on) {
        S.sound = on;
        if (!on) {
            if (ambi) { var c0 = ac(); if (c0) { ambi.out.gain.cancelScheduledValues(c0.currentTime); ambi.out.gain.setValueAtTime(ambi.out.gain.value, c0.currentTime); ambi.out.gain.linearRampToValueAtTime(0, c0.currentTime + 0.6); } if (ambi.timer) { clearInterval(ambi.timer); ambi.timer = null; } }
            return;
        }
        var c = ac(); if (!c) return;
        if (!ambi) ambi = ambiBuild();
        if (!ambi) return;
        ambi.out.gain.cancelScheduledValues(c.currentTime); ambi.out.gain.setValueAtTime(ambi.out.gain.value, c.currentTime);
        ambi.out.gain.linearRampToValueAtTime(0.9, c.currentTime + 1.0);
        if (!ambi.timer) ambi.timer = setInterval(ambiTick, 1700);
        setTimeout(ambiTick, 300);
    }
    function soundAllOff() { setSound(false); }
    document.addEventListener('visibilitychange', function () {
        if (document.hidden) { if (actx && actx.state === 'running') actx.suspend(); }
        else if (S.open && actx && actx.state === 'suspended') actx.resume();
    });

    function doorSound(on) {
        var c = ac(); if (!c) return; var t = c.currentTime;
        var o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(); o.type = 'sine'; lp.type = 'lowpass'; lp.frequency.value = 400;
        o.frequency.setValueAtTime(on ? 90 : 70, t); o.frequency.exponentialRampToValueAtTime(on ? 60 : 110, t + 0.5);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
        o.connect(lp); lp.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.8);
    }
    function gateSound(on) {
        var c = ac(); if (!c) return; var t = c.currentTime;
        var src = c.createBufferSource(); src.buffer = noiseBuf(c, 2.8); var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 220; bp.Q.value = 1.2;
        var g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.1, t + 0.3); g.gain.setValueAtTime(0.1, t + 2.0); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.7);
        src.connect(bp); bp.connect(g); g.connect(c.destination); src.start(t); src.stop(t + 2.8);
        beep(on ? 740 : 520);
    }
    function blindSound(dur) {
        var c = ac(); if (!c) return;
        if (!blindSnd) {
            var src = c.createBufferSource(); src.buffer = noiseBuf(c, 2); src.loop = true;
            var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 760; bp.Q.value = 3.2;
            var hum = c.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 96; var hg = c.createGain(); hg.gain.value = 0.05;
            var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
            var g = c.createGain(); g.gain.value = 0; src.connect(bp); bp.connect(lp); hum.connect(hg); hg.connect(lp); lp.connect(g); g.connect(c.destination);
            src.start(); hum.start(); g.gain.linearRampToValueAtTime(0.17, c.currentTime + 0.06);
            blindSnd = { g: g, n: [src, hum], t: 0 };
        }
        var s = blindSnd; clearTimeout(s.t);
        s.t = setTimeout(function () {
            if (blindSnd !== s) return;
            var now = c.currentTime; s.g.gain.cancelScheduledValues(now); s.g.gain.setValueAtTime(s.g.gain.value, now); s.g.gain.linearRampToValueAtTime(0, now + 0.14);
            setTimeout(function () { s.n.forEach(function (x) { try { x.stop(); } catch (e) {} }); if (blindSnd === s) blindSnd = null; }, 220);
        }, Math.max(160, dur * 1000));
    }
    var DEV = {
        sala: [{ k: 'tv', label: 'Televisão', icon: 'i-tv' }, { k: 'fire', label: 'Lareira', icon: 'i-flame' }],
        cozinha: [{ k: 'fridge', label: 'Abrir frigorífico', icon: 'i-fridge' }, { k: 'ice', label: 'Gelo e água fresca', icon: 'i-snow' }, { k: 'hob', label: 'Placa de indução', icon: 'i-flame' }, { k: 'hood', label: 'Exaustor', icon: 'i-fan' }, { k: 'cafe', label: 'Máquina de café', icon: 'i-cup' }, { k: 'oven', label: 'Forno', icon: 'i-flame' }],
        suite: [{ k: 'tv', label: 'Televisão', icon: 'i-tv' }],
        banhosuite: [{ k: 'tub', label: 'Hidromassagem', icon: 'i-shower' }, { k: 'shower', label: 'Duche de chuva', icon: 'i-shower' }, { k: 'mirror', label: 'Espelhos LED', icon: 'i-bulb' }],
        quarto2: [{ k: 'tv', label: 'Televisão', icon: 'i-tv' }],
        quarto3: [{ k: 'desk', label: 'Candeeiro da secretária', icon: 'i-bulb' }],
        banho: [{ k: 'shower', label: 'Duche', icon: 'i-shower' }],
        escada: [],
        jardim: [{ k: 'pool', label: 'Luz da piscina', icon: 'i-bulb' }],
        entrada: [{ k: 'door', label: 'Porta de entrada', icon: 'i-home' }],
        garagem: [{ k: 'gate', label: 'Portão da garagem', icon: 'i-car' }],
        ginasio: [{ k: 'tv', label: 'Televisão', icon: 'i-tv' }, { k: 'gcurt', label: 'Cortinas elétricas abertas', icon: 'i-blinds' }, { k: 'gdoor', label: 'Porta da garagem', icon: 'i-home' }]
    };
    function setDev(r, k, on) {
        r.sw[k] = on;
        if (k === 'tv') {
            live.tv[r.key] = on; r.tv.screen.material = on ? promoMat : M.blackGlass;
            if (r.key === 'sala' && window.EAJPromo && !S.muted) { window.EAJPromo.music(on); window.EAJPromo.narrate(on); }
            if (on) live.tvStart = live.tvStart || performance.now();
        } else if (k === 'fire') { live.fire = on; sala.fire.mesh.visible = on; if (!on) flameLight.intensity = 0; fireSound(on); }
        else if (k === 'tub') {
            bsu.tubOn = on; var wm = bsu.tubWater.material, c0 = wm.color.clone(), c1 = new THREE.Color(on ? 0x5fd2e6 : 0x8fb9c2);
            animate(900, function (e) { wm.color.copy(c0).lerp(c1, e); bsu.tubLed.emissiveIntensity = on ? 2.3 * e : 2.3 * (1 - e); bsu.tubLight.intensity = on ? 1.2 * e : 1.2 * (1 - e); });
            bsu.bubbles.forEach(function (b) { b.visible = on; });
            tubSound(on);
        }
        else if (k === 'cafe') { coz.cafe.emissiveIntensity = on ? 2 : 0; live.cafe = on ? performance.now() : 0; if (!on) coz.steam.material.opacity = 0; }
        else if (k === 'fridge') {
            var F = coz.fridge, a0 = F.doorL.rotation.y, b0 = F.doorR.rotation.y; F.open = on;
            animate(900, function (e) { F.doorL.rotation.y = lerp(a0, on ? -1.95 : 0, e); F.doorR.rotation.y = lerp(b0, on ? 1.95 : 0, e); F.inner.emissiveIntensity = on ? 0.55 * e : 0.55 * (1 - e); F.light.intensity = on ? 0.9 * e : 0.9 * (1 - e); });
            drawFridge(); beep(on ? 880 : 660);
        }
        else if (k === 'ice') {
            live.ice = on ? performance.now() : 0; coz.fridge.ice.forEach(function (c) { c.visible = on; }); if (on) beep(990);
        }
        else if (k === 'hob') { animate(900, function (e) { coz.hob.emissiveIntensity = on ? 1.5 * e : 1.5 * (1 - e); }); vapour.pts.visible = on || vapour.pts.visible; live.hob = on; }
        else if (k === 'hood') { live.hood = on; animate(500, function (e) { coz.hoodLed.emissiveIntensity = on ? 1.8 * e : 1.8 * (1 - e); }); fanSound(on); }
        else if (k === 'oven') { animate(700, function (e) { coz.oven.emissiveIntensity = on ? 1.6 * e : 1.6 * (1 - e); }); }
        else if (k === 'shower') { var s = live.showers[r.key]; s.pts.visible = on; s.on = on; if (window.EAJPromo) window.EAJPromo.shower(on); }
        else if (k === 'mirror') { animate(400, function (e) { bsu.mirrorLed.emissiveIntensity = on ? 1.8 * e : 1.8 * (1 - e); }); }
        else if (k === 'desk') { animate(300, function (e) { q3.deskLed.emissiveIntensity = on ? 2 * e : 2 * (1 - e); }); }
        else if (k === 'door') { entryDoorSet(on); }
        else if (k === 'gate') { gateSet(on); }
        else if (k === 'gcurt') { curtSwitch(on); }
        else if (k === 'gdoor') { gymDoorSet(on); }
        else if (k === 'pool') { var pli = jardim.poolLight.intensity; animate(500, function (e) { jardim.poolLed.emissiveIntensity = on ? 1.4 * e : 1.4 * (1 - e); jardim.poolLight.intensity = lerp(pli, on ? 1.5 : 0, e); }); }
        request();
    }
    function setPhase(r, ph) {
        r.phase = ph;
        r.after.visible = ph === 'depois'; r.before.visible = ph === 'antes';
        r.mats.forEach(function (s) { s.mesh.material = ph === 'depois' ? s.a : s.b; });
        if (ph === 'antes') { DEV[r.key].forEach(function (d) { if (r.sw[d.k]) setDev(r, d.k, false); }); }
        stage.classList.add('m-flash'); setTimeout(function () { stage.classList.remove('m-flash'); }, 420);
        request();
    }
    sala.fire.mesh.visible = false;

    /* estado inicial: luzes interiores acesas, exterior ligado de forma suave */
    ROOM_ORDER.forEach(function (k) { var r = ROOMS[k]; if (r.light) r.light.intensity = r.lightMax; drawThermo(r); });
    extLed.emissiveIntensity = 1.4;

    /* ═════════════════ INTERFACE ═════════════════ */
    function $$(s, r) { return r ? Array.prototype.slice.call(r.querySelectorAll(s)) : []; }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function ico(id) { return '<svg class="ico" aria-hidden="true"><use href="#' + id + '"></use></svg>'; }

    /* pontos interativos */
    var hotEls = {};
    ROOM_ORDER.forEach(function (k, i) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'm-hot'; b.setAttribute('data-hot', k);
        b.innerHTML = '<i>' + (i < 9 ? '0' : '') + (i + 1) + '</i><span>' + esc(roomInfo(k).t) + '</span>';
        b.addEventListener('click', function () { if (S.view === 'top' || S.view === 'ext') { openPanel(k); } });
        hots && hots.appendChild(b); hotEls[k] = b;
    });
    var proj = V3();
    /* etiquetas da hero: as mesmas coordenadas 3D das divisões, com destaque para a garagem */
    var heroHots = document.querySelector('[data-hero-hots]');
    var HERO_HOTS = [
        { k: 'suite', t: 'Suíte Principal', sub: 'Quarto + Casa de Banho', ic: 'i-star', p: ROOMS.suite.hot },
        { k: 'quarto2', t: 'Suíte 2', sub: 'Quarto + Casa de Banho', ic: 'i-home', p: ROOMS.quarto2.hot },
        { k: 'sala', t: 'Sala Principal', sub: 'Junto à entrada', ic: 'i-home', p: ROOMS.sala.hot },
        { k: 'escada', t: 'Escadaria Luxuosa', sub: 'Degraus flutuantes', ic: 'i-layers', p: ROOMS.escada.hot },
        { k: 'garagem', t: 'Garagem', sub: 'com Carregamento', ic: 'i-car', p: [13.1, G + 2.2, 3.3] }
    ];
    HERO_HOTS.forEach(function (h) {
        if (!heroHots) return;
        var b = document.createElement('button'); b.type = 'button'; b.className = 'hm-hot'; b.setAttribute('aria-label', h.t + ' — ' + h.sub);
        b.innerHTML = '<span class="hm-hot-lbl">' + ico(h.ic) + '<span><b>' + esc(h.t) + '</b><small>' + esc(h.sub) + '</small></span></span><i></i>';
        b.addEventListener('click', function () { openExplorer(h.k); });
        heroHots.appendChild(b); h.el = b;
    });
    /* botão destacado na porta de entrada: abre a porta e entra na casa */
    var DOOR_P = [6.85, G + 1.45, 5.75];
    function makeDoorBtn(cls) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'm-door ' + cls; b.setAttribute('aria-label', 'Entrar na casa pela porta principal');
        b.innerHTML = '<i class="m-door-ring"></i><span class="m-door-lbl">' + ico('i-arrow-right') + '<b>Entrar</b></span>';
        b.addEventListener('click', function (e) { e.stopPropagation(); openExplorer('entrada'); });
        return b;
    }
    var doorBtnHero = heroHots ? makeDoorBtn('is-hero') : null; if (doorBtnHero) heroHots.appendChild(doorBtnHero);
    var doorBtnExt = hots ? makeDoorBtn('is-ext') : null; if (doorBtnExt) hots.appendChild(doorBtnExt);
    function placeDoorBtn(el) {
        if (!el) return;
        proj.set(DOOR_P[0], DOOR_P[1], DOOR_P[2]).project(camera);
        var on = proj.z < 1 && proj.x > -1.02 && proj.x < 1.02 && proj.y > -1.02 && proj.y < 1.02;
        el.style.opacity = on ? '1' : '0'; el.style.pointerEvents = on ? 'auto' : 'none';
        el.style.left = ((proj.x * 0.5 + 0.5) * S.size.w).toFixed(1) + 'px'; el.style.top = ((-proj.y * 0.5 + 0.5) * S.size.h).toFixed(1) + 'px';
    }
    /* painel "Tecnologia da Casa": recolher / expandir */
    (function () {
        var tech = document.querySelector('.hm-tech'), tg = document.querySelector('[data-tech-toggle]'); if (!tech || !tg) return;
        function set(col) {
            tech.classList.toggle('is-collapsed', col);
            tg.setAttribute('aria-expanded', String(!col)); tg.setAttribute('aria-label', col ? 'Expandir painel Tecnologia da Casa' : 'Recolher painel Tecnologia da Casa');
            var u = tg.querySelector('use'); if (u) u.setAttribute('href', col ? '#i-plus' : '#i-minus');
            try { localStorage.setItem('eajTechCol', col ? '1' : '0'); } catch (e) {}
        }
        tg.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); set(!tech.classList.contains('is-collapsed')); });
        try { if (localStorage.getItem('eajTechCol') === '1') set(true); } catch (e) {}
    })();
    function updateHeroHots() {
        if (!heroHots) return;
        var show = S.mode === 'hero' && !S.open;
        if (heroHots.hidden !== !show) heroHots.hidden = !show;
        if (!show) return;
        placeDoorBtn(doorBtnHero);
        HERO_HOTS.forEach(function (h) {
            proj.set(h.p[0], h.p[1], h.p[2]).project(camera);
            var on = proj.z < 1 && proj.x > -1.02 && proj.x < 1.02 && proj.y > -1.02 && proj.y < 1.02;
            h.el.style.opacity = on ? '1' : '0'; h.el.style.pointerEvents = on ? 'auto' : 'none';
            h.el.style.left = ((proj.x * 0.5 + 0.5) * S.size.w).toFixed(1) + 'px';
            h.el.style.top = ((-proj.y * 0.5 + 0.5) * S.size.h).toFixed(1) + 'px';
        });
    }
    function updateHots() {
        if (!hots) return;
        var show = S.open && (S.view === 'ext' || S.view === 'top');
        hots.hidden = !show; if (S.view === 'top') { buildPlanUI(); fillPlanSel(); } if (!show) return;
        placeDoorBtn(doorBtnExt);
        ROOM_ORDER.forEach(function (k) {
            var r = ROOMS[k], el = hotEls[k];
            if (k === 'entrada') { el.style.display = 'none'; return; }
            var visible = S.view === 'ext' || (S.view === 'top' && (r.floor === S.floor || k === 'jardim'));
            proj.set(r.hot[0], r.hot[1], r.hot[2]).project(camera);
            if (!visible || proj.z > 1) { el.style.opacity = '0'; el.style.pointerEvents = 'none'; return; }
            el.style.opacity = '1'; el.style.pointerEvents = 'auto';
            el.style.transform = 'translate(' + ((proj.x * 0.5 + 0.5) * S.size.w - (S.offX || 0) * 0 ) + 'px,' + ((-proj.y * 0.5 + 0.5) * S.size.h) + 'px)';
            el.classList.toggle('is-on', S.room === k);
        });
    }

    /* miniatura 3D da divisão para o painel */
    var thumbs = {};
    /* acabamento fotográfico: brilho suave nas luzes, contraste, vinheta e grão fino */
    function photoGrade(c) {
        var w = c.width, h = c.height, g = c.getContext('2d'), b = document.createElement('canvas'); b.width = w >> 2; b.height = h >> 2;
        var bg = b.getContext('2d'); bg.drawImage(c, 0, 0, b.width, b.height);
        try { g.save(); g.filter = 'contrast(1.07) saturate(1.1)'; g.drawImage(c, 0, 0); g.restore(); } catch (e) {}
        var t = document.createElement('canvas'); t.width = b.width; t.height = b.height; var tg = t.getContext('2d');
        try { tg.filter = 'brightness(1.25) contrast(1.5) blur(5px)'; } catch (e) {} tg.drawImage(b, 0, 0);
        g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.26; g.imageSmoothingQuality = 'high'; g.drawImage(t, 0, 0, w, h); g.restore();
        var v = g.createRadialGradient(w / 2, h / 2, h * 0.38, w / 2, h / 2, h * 0.95); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(8,6,4,0.42)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
        var id = g.getImageData(0, 0, w, h), d = id.data, n = 0;
        for (var i = 0; i < d.length; i += 4) { n = (((i * 2654435761) >>> 24) - 128) * 0.05; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
        g.putImageData(id, 0, 0);
    }
    function thumb(k, big) {
        var tk = k + ROOMS[k].phase + (big ? 'L' : '') + (S.night ? 'n' : 'd');
        if (thumbs[tk]) return thumbs[tk];
        try {
            var r = ROOMS[k], w = big ? 1280 : 480, h = big ? 800 : 300, rt = new THREE.WebGLRenderTarget(w, h, { samples: big ? 8 : 4 }); rt.texture.encoding = THREE.sRGBEncoding;
            var cam = new THREE.PerspectiveCamera(62, w / h, 0.05, 200), f = eyeFrame(r);
            cam.position.copy(f.pos); cam.lookAt(f.tgt);
            var rv = roof.visible, uv = upper.visible; roof.visible = true; upper.visible = true;
            var bg = scene.background; scene.background = new THREE.Color(S.night ? 0x10202e : 0x4a4f73); renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null); scene.background = bg;
            roof.visible = rv; upper.visible = uv;
            var px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); rt.dispose();
            var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'), id = g.createImageData(w, h);
            for (var y = 0; y < h; y++) id.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
            g.putImageData(id, 0, 0);
            if (big) photoGrade(c);
            return (thumbs[tk] = c.toDataURL('image/jpeg', big ? 0.86 : 0.82));
        } catch (e) { return ''; }
    }

    function list(title, arr) { return arr && arr.length ? '<div class="mp-list"><h4>' + esc(title) + '</h4><ul>' + arr.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : ''; }
    function switchBtn(k, label, icon, on, extra) { return '<button type="button" class="m-sw' + (on ? ' is-on' : '') + '" data-sw="' + k + '" aria-pressed="' + on + '"' + (extra || '') + '>' + ico(icon) + '<span>' + esc(label) + '</span><b class="m-sw-track"><i></i></b></button>'; }
    function openPanel(k) {
        if (!panel) return;
        if (S.view === 'top') { openPlanCard(k); return; }
        var r = ROOMS[k], d = roomInfo(k); S.panelRoom = k;
        var inside = S.view === 'int' && S.room === k;
        var sw = '';
        if (r.light || k === 'escada') sw += switchBtn('luz', k === 'escada' ? 'LED dos degraus' : 'Iluminação', 'i-bulb', k === 'escada' ? escada.stepLed.emissiveIntensity > 0.1 : r.on.luz);
        if (r.ac || r.thermo) sw += switchBtn('clima', 'Climatização', 'i-snow', r.on.clima);
        if (k === 'jardim') sw += switchBtn('exterior', 'Iluminação exterior', 'i-bulb', S.ext);
        DEV[k].forEach(function (dv) { sw += switchBtn('dev:' + dv.k, dv.label, dv.icon, !!r.sw[dv.k], r.phase === 'antes' ? ' disabled' : ''); });
        var cur0 = (r.blindColor || '#e4d9c4').toLowerCase(), cname = (BLIND_COLORS.filter(function (c) { return c[1] === cur0; })[0] || BLIND_COLORS[1])[0];
        var remote = r.blinds.length ? '<div class="m-remote" role="group" aria-label="Comando das persianas"><div class="mr-top"><span>' + ico('i-blinds') + 'Comando das persianas</span><output data-blout>' + blindLabel(r) + '</output></div>' +
            '<div class="mr-btns"><button type="button" data-bl="up" aria-label="Subir persianas">' + ico('i-arrow-up') + '<small>Subir</small></button><button type="button" data-bl="stop" aria-label="Parar persianas"><i class="mr-stop"></i><small>Parar</small></button><button type="button" data-bl="down" aria-label="Descer persianas">' + ico('i-arrow-up') + '<small>Descer</small></button></div>' +
            '<div class="mr-colors" role="group" aria-label="Cor das persianas">' + BLIND_COLORS.map(function (c) { return '<button type="button" data-bc="' + c[1] + '" style="--c:' + c[1] + '" title="' + c[0] + '" aria-label="Cor ' + c[0] + '" aria-pressed="' + (c[1] === cur0) + '"></button>'; }).join('') + '</div>' +
            '<p class="mr-cname">Cor: <b data-bcname>' + cname + '</b></p></div>' : '';
        var clima = (r.ac || r.thermo) ? '<div class="m-temp" data-temp><button type="button" data-t="-1" aria-label="Baixar temperatura">' + ico('i-minus') + '</button><output>' + r.temp + ' °C</output><button type="button" data-t="1" aria-label="Subir temperatura">' + ico('i-plus') + '</button></div>' : '';
        var closet = '';
        if (k === 'suite' && suite.closet) closet = '<div class="m-closet" role="group" aria-label="Roupeiro inteligente"><div class="mc-top">' + ico('i-layers') + '<span>Roupeiro inteligente</span><output data-closetout>' + closetLabel(suite.closet.cur) + '</output></div><div class="mc-cats">' + CLOSET_CATS.map(function (c) { return '<button type="button" data-closet="' + c[0] + '" aria-pressed="' + (suite.closet.cur === c[0]) + '">' + c[1] + '</button>'; }).join('') + '</div><p class="mc-hint">Escolha uma categoria ou toque nas prateleiras em 3D.</p></div>';
        panel.innerHTML =
            '<div class="mp-head"><div class="mp-phase" role="group" aria-label="Comparar antes e depois"><button type="button" data-ph="antes" aria-pressed="' + (r.phase === 'antes') + '">Antes</button><button type="button" data-ph="depois" aria-pressed="' + (r.phase === 'depois') + '">Depois</button></div>' +
            '<button type="button" class="mp-x" data-mp-close aria-label="Fechar painel">' + ico('i-close') + '</button></div>' +
            '<h3>' + esc(d.t) + '</h3>' +
            '<figure class="mp-thumb"><img alt="Visualização 3D: ' + esc(d.t) + '" src="' + thumb(k) + '" /></figure>' +
            '<p class="mp-desc">' + esc(d.d) + '</p>' +
            (sw || remote || closet ? '<div class="mp-sws" role="group" aria-label="Controlos da casa inteligente">' + sw + clima + remote + closet + '</div>' : '') +
            '<div class="mp-lists">' + list('Acabamentos', d.f) + list('Materiais', d.m) + list('Equipamentos', d.e) + list('Tecnologia inteligente', d.x) + list('Trabalhos da EAJ', d.w) + '</div>' +
            '<div class="mp-actions">' + (inside ? '<button type="button" class="m-btn m-btn-ghost" data-view-btn="ext">' + ico('i-arrow-left') + 'Ver a casa por fora</button>' : '<button type="button" class="m-btn m-btn-gold" data-enter="' + k + '">Entrar na divisão</button>') +
            '<a class="m-btn m-btn-line" href="#contacto" data-m-quote>Pedir orçamento</a></div>';
        panel.hidden = false; stage.classList.add('panel-open');
        measurePanel(); setTimeout(measurePanel, 400);
        updateHots(); request();
    }
    /* ─── PLANTA INTERATIVA: pontos numerados, cartão com fotografia, escolha de piso e hora do dia ─── */
    var plan = null, planSel = null, timeBar = null, timeIn = null, timeOut = null, planFloor = -1;
    function pad2(n) { return (n < 10 ? '0' : '') + n; }
    function heading(r) { var dx = r.look[0] - r.eye[0], dz = r.look[2] - r.eye[2], a = Math.atan2(dx, -dz) * 180 / Math.PI; a = (a + 360) % 360; return a; }
    function compass(a) { return ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(a / 45) % 8]; }
    function buildPlanUI() {
        if (plan || !ui) return;
        plan = document.createElement('div'); plan.className = 'm-plan'; plan.hidden = true; plan.setAttribute('role', 'dialog'); plan.setAttribute('aria-modal', 'true'); plan.setAttribute('aria-label', 'Divisão');
        plan.innerHTML = '<div class="mpl-card"><figure class="mpl-fig"><img alt="" /><div class="mpl-dial" aria-hidden="true"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" /><path class="mpl-needle" d="M24 1.5l3.2 6h-6.4z" /></svg><b></b><small></small></div><button type="button" class="mpl-x" data-plan-close aria-label="Fechar">' + ico('i-close') + '</button></figure>' +
            '<div class="mpl-foot"><div class="mpl-txt"><h3></h3><p></p></div><div class="mpl-btns"><button type="button" class="mpl-enter" data-plan-enter>' + ico('i-eye') + 'Entrar na divisão</button><a class="mpl-visit" href="#contacto" data-m-quote>Marcar visita</a></div></div></div>';
        ui.appendChild(plan);
        plan.addEventListener('click', function (e) {
            if (e.target === plan || e.target.closest('[data-plan-close]')) { closePlanCard(); return; }
            if (e.target.closest('[data-plan-enter]')) { var k = plan.getAttribute('data-room'); closePlanCard(); enterRoom(k); return; }
            if (e.target.closest('[data-m-quote]')) { closePlanCard(); closeExplorer(); }
        });
        planSel = document.createElement('label'); planSel.className = 'm-plansel';
        planSel.innerHTML = '<span>Escolher divisão</span><select aria-label="Escolher divisão"></select>';
        ui.appendChild(planSel);
        planSel.querySelector('select').addEventListener('change', function (e) { var k = e.target.value; if (k) { openPlanCard(k); } e.target.value = ''; });
        timeBar = document.createElement('div'); timeBar.className = 'm-time';
        timeBar.innerHTML = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" /></svg><input type="range" min="0" max="100" step="1" value="10" aria-label="Hora do dia" />' + ico('i-moon') + '<output></output>';
        ui.appendChild(timeBar); timeIn = timeBar.querySelector('input'); timeOut = timeBar.querySelector('output');
        timeIn.addEventListener('input', function () { var night = timeAt() >= 19.5 * 60; timeLabel(); if (night !== S.night) { setNightUI(night); } });
        timeLabel();
    }
    function timeAt() { return 10 * 60 + (+timeIn.value / 100) * 13 * 60; }
    function timeLabel() { if (!timeIn) return; var m = Math.round(timeAt() / 5) * 5; timeOut.textContent = pad2(Math.floor(m / 60) % 24) + ':' + pad2(m % 60); }
    function syncTime() {
        if (!timeIn) return;
        var night = timeAt() >= 19.5 * 60; if (night === S.night) return;
        timeIn.value = S.night ? 88 : 10; timeLabel();
    }
    function setNightUI(on) {
        var b = ui.querySelector('[data-smart="noite"]'); if (b) { b.setAttribute('aria-pressed', String(on)); b.classList.toggle('is-on', on); }
        setNight(on); if (plan && !plan.hidden) openPlanCard(plan.getAttribute('data-room'));
    }
    function fillPlanSel() {
        if (!planSel || planFloor === S.floor) return; planFloor = S.floor;
        var sel = planSel.querySelector('select'), h = '<option value="">' + (S.floor ? 'Piso 1' : 'Piso 0') + '</option>';
        ROOM_ORDER.forEach(function (k, i) { var r = ROOMS[k]; if (k === 'entrada' || (r.floor !== S.floor && k !== 'jardim')) return; h += '<option value="' + k + '">' + pad2(i + 1) + ' · ' + esc(roomInfo(k).t) + '</option>'; });
        sel.innerHTML = h;
    }
    function openPlanCard(k) {
        buildPlanUI(); var r = ROOMS[k]; if (!r || !plan) return;
        var d = roomInfo(k), h = heading(r), src = thumb(k, true);
        plan.setAttribute('data-room', k);
        plan.querySelector('img').src = src; plan.querySelector('img').alt = 'Visualização 3D: ' + d.t;
        plan.querySelector('.mpl-dial b').textContent = Math.round(h) + '°'; plan.querySelector('.mpl-dial small').textContent = compass(h);
        plan.querySelector('.mpl-needle').setAttribute('transform', 'rotate(' + Math.round(h) + ' 24 24)');
        plan.querySelector('h3').textContent = d.t;
        var sub = (info[k] && info[k].s) || ((r.floor ? 'Piso 1' : 'Piso 0') + ' · divisão ' + pad2(ROOM_ORDER.indexOf(k) + 1));
        plan.querySelector('p').textContent = (r.floor ? 'Piso 1' : 'Piso 0') + ' · divisão ' + pad2(ROOM_ORDER.indexOf(k) + 1) + (S.night ? ' · noite' : ' · dia');
        plan.hidden = false; S.panelRoom = null; stage.classList.add('plan-open');
        var b = plan.querySelector('[data-plan-enter]'); b && b.focus({ preventScroll: true });
        $$('[data-hot]', hots).forEach(function (x) { x.classList.toggle('is-on', x.getAttribute('data-hot') === k); });
        request();
    }
    function closePlanCard() { if (!plan || plan.hidden) return; plan.hidden = true; stage.classList.remove('plan-open'); $$('[data-hot]', hots).forEach(function (x) { x.classList.remove('is-on'); }); request(); }
    function closePanel(silent) { if (!panel) return; panel.hidden = true; stage.classList.remove('panel-open'); S.panelRoom = null; S.pan = null; request(); if (!silent) updateHots(); }
    function measurePanel() {
        if (!panel || panel.hidden) { S.pan = null; return; }
        var pr = panel.getBoundingClientRect(), sr = stage.getBoundingClientRect();
        if (S.size.w < 900) S.pan = { x: 0, y: Math.max(0, (sr.bottom - pr.top) / 2) };
        else S.pan = { x: Math.max(0, (sr.right - pr.left) / 2), y: 0 };
        request();
    }

    function onPanelClick(e) {
        var b = e.target.closest('button, a'); if (!b) return;
        var r = ROOMS[S.panelRoom];
        if (b.hasAttribute('data-mp-close')) { closePanel(); return; }
        if (b.hasAttribute('data-enter')) { enterRoom(b.getAttribute('data-enter')); return; }
        if (b.hasAttribute('data-view-btn')) { setView(b.getAttribute('data-view-btn')); return; }
        if (b.hasAttribute('data-m-quote')) { closeExplorer(); return; }
        if (!r) return;
        if (b.hasAttribute('data-closet')) { var cc = b.getAttribute('data-closet'); setCloset(cc); $$('[data-closet]', panel).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); var co = panel.querySelector('[data-closetout]'); if (co) co.textContent = closetLabel(cc); return; }
        if (b.hasAttribute('data-bl')) { var a = b.getAttribute('data-bl'); r.bT = r.bT || 0; r.bTarget = a === 'up' ? 0 : a === 'down' ? 1 : r.bT; r.on.persianas = r.bTarget > 0.5; request(); return; }
        if (b.hasAttribute('data-bc')) { setBlindColor(r, b.getAttribute('data-bc')); $$('[data-bc]', panel).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); var nm = panel.querySelector('[data-bcname]'); if (nm) nm.textContent = b.title; return; }
        if (b.hasAttribute('data-ph')) { setPhase(r, b.getAttribute('data-ph')); openPanel(r.key); return; }
        if (b.hasAttribute('data-t')) { r.temp = clamp(r.temp + Number(b.getAttribute('data-t')), 16, 30); if (!r.on.clima) setClima(r, true); else setClima(r, true); openPanel(r.key); return; }
        var sw = b.getAttribute('data-sw'); if (!sw) return;
        var on = b.getAttribute('aria-pressed') !== 'true';
        if (sw === 'luz') { if (r.key === 'escada') { animate(400, function (k) { escada.stepLed.emissiveIntensity = on ? 1.6 * k : 1.6 * (1 - k); }); } else setLight(r, on); }
        else if (sw === 'persianas') setBlinds(r, on);
        else if (sw === 'clima') setClima(r, on);
        else if (sw === 'exterior') setExt(on);
        else if (sw.indexOf('dev:') === 0) setDev(r, sw.slice(4), on);
        b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on));
    }
    panel && panel.addEventListener('click', onPanelClick);

    /* painel global da casa inteligente */
    function smart(k, on) {
        if (k === 'luzes') ROOM_ORDER.forEach(function (x) { var r = ROOMS[x]; if (r.light) setLight(r, on); if (x === 'escada') animate(400, function (e) { escada.stepLed.emissiveIntensity = on ? 1.6 * e : 1.6 * (1 - e); }); });
        else if (k === 'persianas') ROOM_ORDER.forEach(function (x) { if (ROOMS[x].blinds.length) setBlinds(ROOMS[x], on); });
        else if (k === 'clima') ROOM_ORDER.forEach(function (x) { var r = ROOMS[x]; if (r.ac || r.thermo) setClima(r, on); });
        else if (k === 'exterior') setExt(on);
        else if (k === 'noite') setNight(on);
        else if (k === 'ambiente') setSound(on);
        if (S.panelRoom) openPanel(S.panelRoom);
    }
    ui && ui.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b || panel.contains(b)) return;
        if (b.hasAttribute('data-view')) { var v = b.getAttribute('data-view'); if (v === 'int') enterRoom(S.room || fp.room || 'sala'); else setView(v); }
        else if (b.hasAttribute('data-floor')) { S.floor = +b.getAttribute('data-floor'); $$('[data-floor]', ui).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); if (S.view !== 'top') setView('top'); else { visibility(); updateHots(); request(); } }
        else if (b.hasAttribute('data-go')) { enterRoom(b.getAttribute('data-go')); ui.classList.remove('sheet-rooms', 'sheet-smart'); }
        else if (b.hasAttribute('data-mute')) { setMuted(!S.muted); }
        else if (b.hasAttribute('data-smart')) { var on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('is-on', on); smart(b.getAttribute('data-smart'), on); }
        else if (b.hasAttribute('data-sheet')) { var s = 'sheet-' + b.getAttribute('data-sheet'), had = ui.classList.contains(s); ui.classList.remove('sheet-rooms', 'sheet-smart'); if (!had) ui.classList.add(s); }
        else if (b.hasAttribute('data-m-close')) closeExplorer();
    });
    /* ── cor da fachada e das zonas exteriores (paredes, ripados, remates e pedra da garagem) ── */
    var FACADE_DEFAULT = '#f4f0e9', facadeHue = 0;
    var facadeBase = [[M.facadeWall, 0xf4f0e9], [M.facadeTrim, 0xf6f5f1], [M.facadeSlats, 0xf2e2d2], [M.facadeStone, 0xf2ebe1]].map(function (x) { var c = new THREE.Color(x[1]), h = {}; c.getHSL(h); return { m: x[0], h: h, orig: c }; });
    function facadeSyncUI() {
        var s = ui.querySelector('[data-fahue]'); if (s) s.value = Math.round(facadeHue);
        var hex = '#' + facadeBase[0].m.color.getHexString();
        $$('[data-faswatch]', ui).forEach(function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-faswatch').toLowerCase() === hex)); });
        var o = ui.querySelector('[data-faout]'); if (o) o.textContent = '#' + facadeBase[0].m.color.getHexString().toUpperCase();
        var pk = ui.querySelector('[data-fapick]'); if (pk) pk.value = '#' + facadeBase[0].m.color.getHexString();
    }
    function facadeApply(hue) {
        facadeHue = ((Number(hue) % 360) + 360) % 360;
        facadeBase.forEach(function (b) { b.m.color.setHSL(facadeHue / 360, clamp(b.h.s + 0.30, 0.18, 0.55), clamp(b.h.l * 0.86, 0.34, 0.86)); });
        facadeSyncUI(); request();
    }
    /* cor escolhida à letra na parede principal; remates, ripado e pedra seguem o mesmo tom */
    function facadePick(hex) {
        var t = {}, ref = facadeBase[0].h; new THREE.Color(hex).getHSL(t);
        facadeBase.forEach(function (b) {
            b.m.color.setHSL(t.h, clamp(t.s + (b.h.s - ref.s), 0, 1), clamp(t.l + (b.h.l - ref.l), 0.03, 0.97));
        });
        facadeHue = t.h * 360; facadeSyncUI(); request();
    }
    function facadeReset() {
        facadeHue = 0; facadeBase.forEach(function (b) { b.m.color.copy(b.orig); });
        $$('[data-faswatch]', ui).forEach(function (x, i) { x.setAttribute('aria-pressed', String(i === 0)); });
        facadeSyncUI(); request();
    }
    var mSmart = ui.querySelector('.m-smart');
    mSmart && mSmart.addEventListener('click', function (e) {
        var sw = e.target.closest('[data-faswatch]'); if (!sw) return;
        e.preventDefault(); facadePick(sw.getAttribute('data-faswatch'));
        $$('[data-faswatch]', mSmart).forEach(function (b) { b.setAttribute('aria-pressed', String(b === sw)); });
    });
    mSmart && mSmart.addEventListener('input', function (e) {
        var t = e.target;
        if (t.hasAttribute('data-fahue')) facadeApply(+t.value);
        else if (t.hasAttribute('data-fapick')) facadePick(t.value);
    });
    mSmart && mSmart.addEventListener('click', function (e) {
        if (e.target.closest('[data-fareset]')) facadeReset();
    });

    /* botões de movimento (toque) */
    var padTimer = null;
    $$('[data-move]', ui).forEach(function (b) {
        function start(e) { e.preventDefault(); var d = b.getAttribute('data-move'); S.keys['pad-' + d] = true; request(); }
        function stop() { Object.keys(S.keys).forEach(function (k) { if (k.indexOf('pad-') === 0) delete S.keys[k]; }); }
        b.addEventListener('pointerdown', start); b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
    });

    /* atalhos da hero e do menu: Planta, Divisões e Tecnologia abrem já a vista certa */
    document.addEventListener('click', function (e) {
        var hb = e.target.closest('[data-hero-view],[data-hero-plan]'); if (!hb) return;
        e.preventDefault();
        var v = hb.getAttribute('data-hero-view') || 'top';
        if (!S.open) openExplorer();
        if (v === 'top') { setView('top'); }
        else if (v === 'rooms') { ui.classList.remove('sheet-smart'); ui.classList.add('sheet-rooms'); }
        else if (v === 'smart') { ui.classList.remove('sheet-rooms'); ui.classList.add('sheet-smart'); }
        request();
    });

    /* ─── abrir / fechar a experiência ─── */
    var lastFocus = null;
    function openExplorer(room) {
        if (S.open) { if (room) enterRoom(room); return; }
        S.open = true; S.mode = 'explore'; lastFocus = document.activeElement;
        document.documentElement.classList.add('mansion-open');
        stage.classList.add('is-exploring'); ui.hidden = false;
        S.offX = 0; S.offY = 0;
        resize();
        if (room) enterRoom(room); else setView('ext');
        setTimeout(function () { var f = ui.querySelector('[data-view="ext"]'); f && f.focus({ preventScroll: true }); }, 60);
        if (S.sound) setSound(true);
        request();
    }
    function closeExplorer() { closePlanCard();
        if (!S.open) return;
        S.open = false; S.mode = 'hero';
        ROOM_ORDER.forEach(function (k) { var r = ROOMS[k]; DEV[k].forEach(function (d) { if (r.sw[d.k] && (d.k === 'tv' || d.k === 'shower')) setDev(r, d.k, false); }); });
        if (window.EAJPromo) window.EAJPromo.stopAll();
        fanSound(false); fireSound(false); tubSound(false); soundAllOff(); S.sound = false; resetDoors();
        document.documentElement.classList.remove('mansion-open');
        stage.classList.remove('is-exploring', 'panel-open', 'is-top'); ui.hidden = true; closePanel(true);
        S.view = 'ext'; S.room = null; fp.room = null; fp.active = false; tween = null; roomShadow(null);
        roof.visible = true; upper.visible = true;
        resize();
        if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }
    document.addEventListener('click', function (e) {
        var b = e.target.closest('[data-m-explore]'); if (!b) return;
        e.preventDefault();
        /* com fotografias suficientes, a visita virtual fotográfica substitui a mansão 3D */
        if (window.EAJTour && window.EAJTour.ready() >= 4) { window.EAJTour.open(); return; }
        openExplorer(b.getAttribute('data-m-explore') || null);
    });

    /* ─── rato, toque e teclado ─── */
    var pointers = {}, pinch = null;
    canvas.addEventListener('pointerdown', function (e) {
        if (!S.open) return;
        pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
        try { canvas.setPointerCapture(e.pointerId); } catch (er) {}
        var ids = Object.keys(pointers);
        if (ids.length === 2) { var a = pointers[ids[0]], b = pointers[ids[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }; }
        S.drag = { x: e.clientX, y: e.clientY, moved: 0 };
    });
    canvas.addEventListener('pointermove', function (e) {
        if (!S.open || !pointers[e.pointerId]) return;
        pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
        var ids = Object.keys(pointers);
        if (ids.length === 2 && pinch) { var a = pointers[ids[0]], b = pointers[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y); zoomBy(pinch.d / d); pinch.d = d; return; }
        if (!S.drag) return;
        var dx = e.clientX - S.drag.x, dy = e.clientY - S.drag.y; S.drag.x = e.clientX; S.drag.y = e.clientY; S.drag.moved += Math.abs(dx) + Math.abs(dy);
        if (tween) return;
        if (S.view === 'int' && fp.active) { fp.yaw -= dx * 0.0045; fp.pitch = clamp(fp.pitch - dy * 0.0035, -0.9, 0.7); }
        else if (S.view === 'ext') { orbit.az -= dx * 0.005; orbit.pol = clamp(orbit.pol - dy * 0.004, 0.55, 1.45); setCamFromOrbit(orbit, cur); }
        else if (S.view === 'top') { var k = cur.pos.y * 0.0016; cur.pos.x -= dx * k; cur.tgt.x -= dx * k; cur.pos.z -= dy * k; cur.tgt.z -= dy * k; }
        request();
    });
    function pickCloset(e) {
        var c = suite.closet; if (!c || S.room !== 'suite' || !c.picks.length) return false;
        var rc = canvas.getBoundingClientRect(); ndc.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        var hits = ray.intersectObjects(c.picks, false), cat = null;
        for (var i = 0; i < hits.length; i++) { var o = hits[i].object; if (o.userData.closetCat && o.parent && o.parent.visible) { cat = o.userData.closetCat; break; } }
        if (!cat) return false;
        setCloset(cat);
        if (S.panelRoom === 'suite') { $$('[data-closet]', panel).forEach(function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-closet') === cat)); }); var co = panel.querySelector('[data-closetout]'); if (co) co.textContent = closetLabel(cat); }
        return true;
    }
    function endPtr(e) {
        delete pointers[e.pointerId]; if (Object.keys(pointers).length < 2) pinch = null;
        if (S.drag && S.drag.moved < 6 && e.type === 'pointerup') { if (S.view === 'top') pickTop(e); else if (S.view === 'int' && S.room === 'suite') pickCloset(e); }
        if (!Object.keys(pointers).length) S.drag = null;
    }
    canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
    canvas.addEventListener('wheel', function (e) { if (!S.open) return; e.preventDefault(); zoomBy(e.deltaY > 0 ? 1.08 : 0.93); }, { passive: false });
    function zoomBy(f) {
        if (tween) return;
        if (S.view === 'ext') { var o = extOrbitDefault(); orbit.r = clamp(orbit.r * f, o.r * 0.38, o.r * 1.5); setCamFromOrbit(orbit, cur); }
        else if (S.view === 'int') { cur.fov = clamp(cur.fov * f, 32, 80); }
        else if (S.view === 'top') { var y = clamp(cur.pos.y * f, 12, 90); cur.pos.y = y; }
        request();
    }
    var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    function pickTop(e) {
        var rc = canvas.getBoundingClientRect(); ndc.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        var y = S.floor ? U : G, t = (y - ray.ray.origin.y) / ray.ray.direction.y; if (!(t > 0)) return;
        var p = ray.ray.origin.clone().add(ray.ray.direction.clone().multiplyScalar(t));
        var hit = ROOM_ORDER.filter(function (k) { var r = ROOMS[k], b = r.box; return (r.floor === S.floor || k === 'jardim') && k !== 'escada' && p.x >= b[0] && p.x <= b[1] && p.z >= b[2] && p.z <= b[3]; });
        if (hit.length) openPanel(hit.sort(function (a, b) { var A = ROOMS[a].box, Bx = ROOMS[b].box; return (A[1] - A[0]) * (A[3] - A[2]) - (Bx[1] - Bx[0]) * (Bx[3] - Bx[2]); })[0]);
    }
    document.addEventListener('keydown', function (e) {
        if (!S.open) return;
        if (/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
        var k = e.key.toLowerCase();
        if (k === 'escape') { e.preventDefault(); if (plan && !plan.hidden) { closePlanCard(); return; } if (!panel.hidden && S.view !== 'int') closePanel(); else if (S.view === 'int' || S.view === 'top') setView('ext'); else closeExplorer(); return; }
        if (['w', 's', 'a', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].indexOf(k) >= 0) { S.keys[k] = true; e.preventDefault(); request(); }
    });
    document.addEventListener('keyup', function (e) { delete S.keys[e.key.toLowerCase()]; });
    window.addEventListener('blur', function () { S.keys = {}; });
    function keysStep(dt) {
        var K = S.keys, any = false;
        var fwd = (K.w || K.arrowup || K['pad-f'] ? 1 : 0) - (K.s || K.arrowdown || K['pad-b'] ? 1 : 0);
        var turn = (K.a || K.arrowleft || K['pad-l'] ? 1 : 0) - (K.d || K.arrowright || K['pad-r'] ? 1 : 0);
        if (!fwd && !turn) return false;
        if (tween) return true;
        if (S.view === 'int' && fp.active) { fpMove(fwd * dt * 2.2); fp.yaw += turn * dt * 1.6; any = true; }
        else if (S.view === 'ext') { orbit.az -= turn * dt * 0.9; var o = extOrbitDefault(); orbit.r = clamp(orbit.r * (1 - fwd * dt * 0.9), o.r * 0.38, o.r * 1.5); setCamFromOrbit(orbit, cur); any = true; }
        else if (S.view === 'top') { cur.pos.y = clamp(cur.pos.y * (1 - fwd * dt), 12, 90); any = true; }
        return any;
    }

    /* ═════════════════ CICLO DE DESENHO ═════════════════ */
    var raf = 0, last = 0, heroVisible = true, waterAcc = 0;
    function waterStep(dt, now) {
        if (!waterNorm || reduce) return false;
        var vis = S.mode === 'hero' || S.view === 'ext' || S.view === 'top' || S.room === 'jardim';
        if (!vis) return false;
        waterAcc += dt; if (waterAcc < 0.055) return false; waterAcc = 0;
        /* duas camadas de ondas em sentidos diferentes dão movimento natural à água */
        waterNorm.offset.set((now * 0.000016) % 1, (now * 0.000011) % 1);
        return true;
    }
    function request() { if (!raf) raf = requestAnimationFrame(frame); }
    function frame(now) {
        raf = 0;
        var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
        var busy = false;
        if (S.mode === 'hero') { heroCam(); if (!reduce && heroVisible) { hero.t += dt; busy = Math.abs(hero.mx - (hero.tmx || 0)) > 0.002; hero.mx += ((hero.tmx || 0) - hero.mx) * 0.06; hero.my += ((hero.tmy || 0) - hero.my) * 0.06; } }
        else { busy = stepTween(now) || busy; if (!tween) fpApply(); busy = keysStep(dt) || busy; if (!tween && S.view === 'int') fpApply(); }
        busy = blindsStep(dt) || busy;
        busy = waterStep(dt, now) || busy;
        busy = lifeStep(dt, now) || busy;
        /* animações */
        for (var i = anims.length - 1; i >= 0; i--) { var a = anims[i], k = clamp((now - a.t0) / a.dur, 0, 1); a.fn(ease(k)); if (k >= 1) { anims.splice(i, 1); a.done && a.done(); } else busy = true; }
        var t = now / 1000;
        if (Object.keys(live.tv).some(function (k) { return live.tv[k]; }) && window.EAJPromo) { window.EAJPromo.draw(promoC, (now - live.tvStart) / 1000); promoT.needsUpdate = true; busy = true; }
        if (live.fire) { drawFlame(t); flameLight.intensity = 0.9 + Math.sin(t * 13) * 0.15 + Math.sin(t * 7.3) * 0.12; busy = true; }
        if (bsu.tubOn) { var bu = bsu.bubbles; for (var bi = 0; bi < bu.length; bi++) { var bb = bu[bi], ud = bb.userData.b, ph = (t * (0.85 + (bi % 5) * 0.16) + ud.o) % 1; bb.position.set(ud.x, 0.46 + ph * 0.07, ud.z); bb.scale.setScalar(0.6 + Math.sin(ph * Math.PI) * 0.8); } busy = true; }
        if (live.cafe) { var c = (now - live.cafe) / 1000; coz.steam.material.opacity = c < 7 ? 0.55 * Math.min(1, c) * (0.7 + 0.3 * Math.sin(t * 4)) : Math.max(0, 0.55 - (c - 7) * 0.5); coz.steam.position.y = G + 1.2 + (c % 1.6) * 0.06; if (c > 8.2) { live.cafe = 0; coz.steam.material.opacity = 0; } busy = true; }
        if (live.hob || vapour.pts.visible) { if (vapourStep(dt)) busy = true; }
        if (live.ice) { iceStep(now); busy = true; }
        Object.keys(live.showers).forEach(function (k) { var s = live.showers[k]; if (!s.on) return; var p = s.pts.geometry.attributes.position; for (var j = 0; j < p.count; j++) { var y = p.getY(j) - s.sp[j] * dt; if (y < s.floor) y = s.top; p.setY(j, y); } p.needsUpdate = true; busy = true; });
        ROOM_ORDER.forEach(function (k) { var r = ROOMS[k]; if (r.ac && r.on.clima) { r.ac.air.material.map.offset.y -= dt * 0.8; busy = true; } });
        /* câmara */
        camera.fov = cur.fov;
        if (S.mode === 'hero') camera.setViewOffset(S.size.w, S.size.h, S.offX || 0, S.offY || 0, S.size.w, S.size.h);
        else if (S.pan && (S.view === 'int' || S.view === 'ext')) { var pk = S.panK = lerp(S.panK || 0, 1, 0.2); camera.setViewOffset(S.size.w, S.size.h, S.pan.x * pk, S.pan.y * pk, S.size.w, S.size.h); if (pk < 0.99) busy = true; }
        else { S.panK = 0; camera.clearViewOffset(); }
        camera.updateProjectionMatrix();
        camera.position.copy(cur.pos); camera.lookAt(cur.tgt);
        if (stars.visible) stars.position.copy(camera.position);
        renderer.render(scene, camera);
        if (!stage.classList.contains('is-ready')) { stage.classList.add('is-ready'); }
        updateHots();
        updateHeroHots();
        if (busy || tween || anims.length) request();
    }
    function drawFlame(t) {
        var c = sala.fire.c, g = c.getContext('2d'); g.clearRect(0, 0, 256, 64);
        for (var i = 0; i < 34; i++) {
            var x = 8 + i * 7.2, h = 26 + Math.sin(t * 6 + i * 1.7) * 9 + Math.sin(t * 11 + i) * 6;
            var gr = g.createLinearGradient(0, 64, 0, 64 - h); gr.addColorStop(0, 'rgba(255,190,90,.95)'); gr.addColorStop(0.5, 'rgba(255,120,30,.75)'); gr.addColorStop(1, 'rgba(255,80,10,0)');
            g.fillStyle = gr; g.beginPath(); g.ellipse(x, 64 - h / 2, 5, h / 2, 0, 0, 6.3); g.fill();
        }
        sala.fire.tex.needsUpdate = true;
    }

    /* parallax suave na hero (só com rato) */
    window.addEventListener('pointermove', function (e) { if (S.mode !== 'hero' || e.pointerType !== 'mouse') return; hero.tmx = (e.clientX / window.innerWidth - 0.5) * 2; hero.tmy = (e.clientY / window.innerHeight - 0.5) * 2; request(); }, { passive: true });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { heroVisible = en[0].isIntersecting; if (heroVisible) request(); }).observe(stage);
    window.addEventListener('resize', resize);
    if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);
    document.addEventListener('eaj:cms', function () { ROOM_ORDER.forEach(function (k) { hotEls[k].querySelector('span').textContent = roomInfo(k).t; }); if (S.panelRoom) openPanel(S.panelRoom); });

    resize(); setExt(S.ext); daylight(); request();
    window.__eajMansion = {
        open: openExplorer, close: closeExplorer, view: setView, enter: enterRoom, panel: openPanel,
        phase: function (k, ph) { setPhase(ROOMS[k], ph); }, smart: smart, dev: function (k, d, on) { setDev(ROOMS[k], d, on); },
        night: setNight, thumb: thumb, cam: function (x, y, z, tx, ty, tz, fov) { tween = null; cur.pos.set(x, y, z); cur.tgt.set(tx, ty, tz); cur.fov = fov; request(); }, state: function () { return { view: S.view, room: S.room, floor: S.floor, open: S.open }; },
        render: function () { frame(performance.now()); }, rooms: ROOMS, info: info, _fp: fp, _move: fpMove, _scene: scene, _three: THREE
    };
})();
