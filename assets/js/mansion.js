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
    var renderer;
    try {
        renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    } catch (e) { noGL(); return; }
    if (THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var lowEnd = (navigator.hardwareConcurrency || 4) <= 4 && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.25 : 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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

    /* ───────── materiais (reutilizados) ───────── */
    function std(o) { var m = new THREE.MeshStandardMaterial(o); return m; }
    var M = {
        white: std({ color: 0xf3f1ec, roughness: 0.62 }),
        whiteFrame: std({ color: 0xf6f5f1, roughness: 0.38 }),
        ceiling: std({ color: 0xf7f6f3, roughness: 0.9 }),
        wallIn: std({ color: 0xf1ede6, roughness: 0.9 }),
        wallWarm: std({ color: 0xe9e2d6, roughness: 0.9 }),
        greige: std({ color: 0xd8d0c3, roughness: 0.85 }),
        wood: std({ map: TX.wood, color: 0xffffff, roughness: 0.55 }),
        slats: std({ map: TX.slats, color: 0xffffff, roughness: 0.6 }),
        woodDark: std({ map: TX.wood, color: 0x7a5a42, roughness: 0.5 }),
        floor: std({ map: TX.floor, color: 0xffffff, roughness: 0.42 }),
        stone: std({ map: TX.stone, color: 0xffffff, roughness: 0.85 }),
        concrete: std({ color: 0xc8c5bf, roughness: 0.9 }),
        dark: std({ color: 0x3a3d40, roughness: 0.55 }),
        frame: std({ color: 0x2a2d30, roughness: 0.35, metalness: 0.6 }),
        glass: std({ color: 0xa9c4cf, roughness: 0.03, metalness: 0.15, transparent: true, opacity: 0.22, depthWrite: false, envMapIntensity: 1.8 }),
        glassRail: std({ color: 0xcfe0e6, roughness: 0.02, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.6 }),
        mirror: std({ color: 0xdfe6ea, roughness: 0.02, metalness: 1.0, envMapIntensity: 1.4 }),
        lawn: std({ map: TX.grass, color: 0xffffff, roughness: 1 }),
        paving: std({ map: TX.paving, color: 0xffffff, roughness: 0.85 }),
        plinth: std({ color: 0xf4f3ef, roughness: 0.7 }),
        water: std({ color: 0x2aa3c8, roughness: 0.05, metalness: 0.1, emissive: 0x0d5a78, emissiveIntensity: 0.35, envMapIntensity: 1.4 }),
        poolTile: std({ color: 0xe4f2f4, roughness: 0.5 }),
        marble: std({ map: TX.marble, color: 0xffffff, roughness: 0.18, envMapIntensity: 1.2 }),
        sage: std({ color: 0x55624d, roughness: 0.5 }),
        sageDeep: std({ color: 0x45513f, roughness: 0.5 }),
        whiteGloss: std({ color: 0xf7f6f2, roughness: 0.28, envMapIntensity: 1.1 }),
        brass: std({ color: 0xc19a5b, roughness: 0.28, metalness: 0.95 }),
        black: std({ color: 0x1c1e20, roughness: 0.38 }),
        blackGlass: std({ color: 0x0c0d0e, roughness: 0.08, metalness: 0.3, envMapIntensity: 1.3 }),
        steel: std({ color: 0xc8cbcd, roughness: 0.28, metalness: 0.92 }),
        cream: std({ color: 0xe8dfcf, roughness: 0.96 }),
        creamLight: std({ color: 0xf1ebe0, roughness: 0.96 }),
        linen: std({ color: 0xf5f2ec, roughness: 0.95 }),
        sageFabric: std({ color: 0x627257, roughness: 0.95 }),
        beigeFabric: std({ color: 0xc8b597, roughness: 0.95 }),
        greyFabric: std({ color: 0x8e8b86, roughness: 0.95 }),
        navyFabric: std({ color: 0x23394a, roughness: 0.95 }),
        cognac: std({ color: 0x8a5532, roughness: 0.6 }),
        plant: std({ color: 0x46633a, roughness: 0.8 }),
        plant2: std({ color: 0x3d5a2e, roughness: 0.8 }),
        trunk: std({ color: 0x6a5240, roughness: 0.9 }),
        foliage: std({ color: 0x56763a, roughness: 0.9 }),
        foliage2: std({ color: 0x6f8a45, roughness: 0.9 }),
        pot: std({ color: 0xd9cdbd, roughness: 0.8 }),
        terracotta: std({ color: 0xb3704b, roughness: 0.85 }),
        rug: std({ map: TX.rug, color: 0xffffff, roughness: 1 }),
        leafArt: std({ map: TX.leafArt, color: 0xffffff, roughness: 0.8 }),
        abstract: std({ map: TX.abstract, color: 0xffffff, roughness: 0.8 }),
        tile: std({ map: TX.tile, color: 0xffffff, roughness: 0.35 }),
        porcelain: std({ color: 0xfbfbfa, roughness: 0.15, envMapIntensity: 1.2 }),
        /* antes da obra */
        carpet: std({ map: TX.carpet, color: 0xffffff, roughness: 1 }),
        oldWall: std({ color: 0xd8c6a9, roughness: 0.95 }),
        oak: std({ map: TX.wood, color: 0xd09a5e, roughness: 0.6 }),
        laminate: std({ map: TX.laminate, color: 0xffffff, roughness: 0.6 }),
        oldWhite: std({ color: 0xefece3, roughness: 0.5 }),
        oldTile: std({ map: TX.tile, color: 0xe6dccb, roughness: 0.5 })
    };
    /* luzes: cada divisão tem o seu material emissivo para acender/apagar sem recompilar */
    Object.keys(M).forEach(function (k) { var m = M[k]; if (m.roughness > 0.45 && !m.metalness) m.envMapIntensity = 0.4; });
    function ledMat(hex) { return std({ color: 0xfff6e8, emissive: hex || 0xffd7a0, emissiveIntensity: 1.6, roughness: 0.4 }); }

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

    /* ───────── luz e ambiente ───────── */
    var envRT = (function () {
        var pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
        var sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
            side: THREE.BackSide, depthWrite: false,
            vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
            fragmentShader: 'varying vec3 vP; void main(){ float h = vP.y; vec3 top = vec3(0.62,0.78,0.92); vec3 hor = vec3(0.96,0.95,0.92); vec3 gr = vec3(0.55,0.52,0.47); vec3 c = h>0.0 ? mix(hor, top, pow(h,0.6)) : mix(hor, gr, pow(-h,0.5)); gl_FragColor = vec4(c,1.0); }'
        }));
        es.add(sky);
        var sunP = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ color: 0xfff4e0 }));
        sunP.position.set(20, 30, 18); sunP.lookAt(0, 0, 0); es.add(sunP);
        var rt = pm.fromScene(es, 0.03); pm.dispose(); return rt;
    })();
    scene.environment = envRT.texture;

    var hemi = new THREE.HemisphereLight(0xe3edf5, 0xb9a58c, 0.45); scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xfff1dc, 1.9);
    sun.position.set(18, 26, 22);
    sun.castShadow = true;
    sun.shadow.mapSize.set(lowEnd ? 1024 : 2048, lowEnd ? 1024 : 2048);
    var sc = sun.shadow.camera; sc.left = -26; sc.right = 26; sc.top = 22; sc.bottom = -22; sc.near = 5; sc.far = 80;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
    scene.add(sun); scene.add(sun.target);
    var fill = new THREE.DirectionalLight(0xdfe8f2, 0.35); fill.position.set(-20, 12, -10); scene.add(fill);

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
        B(p, M.slats, x0, x1, y0, y1, z, z + 0.06 * s);
    }
    function slatsZ(p, x, z0, z1, y0, y1, out) { B(p, M.slats, x, x + 0.06 * (out || 1), y0, y1, z0, z1); }

    /* ─── terreno, jardim, piscina, árvores ─── */
    B(site, M.plinth, -15.5, 18.5, -0.6, 0, -8.5, 12.5);
    B(site, M.lawn, -15, -11, 0, 0.04, -8, 12, true);
    B(site, M.lawn, 14.2, 18, 0, 0.04, -8, 12, true);
    B(site, M.lawn, -11, 14.2, 0, 0.04, -8, -5.6, true);
    B(site, M.lawn, -1.6, 5.2, 0, 0.04, 6.8, 12, true); B(site, M.lawn, 8, 14.2, 0, 0.04, 3, 12, true);
    B(site, M.paving, 5.4, 7.8, 0, 0.06, 5.2, 12.4, true); /* caminho até à entrada */
    for (var st = 0; st < 3; st++) B(site, M.paving, 5.5, 7.7, 0.06, 0.08, 7 + st * 1.5, 7.9 + st * 1.5, true);
    B(site, M.concrete, 9.2, 13.8, 0, 0.05, 2.8, 12.4, true); /* acesso à garagem */
    /* piscina e deck */
    var pool = G2(site, 'piscina');
    B(pool, M.wood, -11, -1.6, 0, 0.12, 6.6, 12.8, true);
        var water = B(pool, M.water, -10.2, -2.6, 0.1, 0.145, 8.15, 12.05, true); water.castShadow = false; water.userData.keep = true;
    B(pool, M.white, -10.3, -2.5, 0.12, 0.2, 7.9, 8.15, true);
    B(pool, M.white, -10.3, -2.5, 0.12, 0.2, 12.05, 12.3, true);
    /* árvores ornamentais: copas em grupos de esferas */
    var trees = G2(site, 'arvores');
    function tree(x, z, s, m2) {
        var r = rand((x * 31 + z * 17) | 0 || 3);
        CY(trees, M.trunk, x, 1.4 * s, z, 0.1 * s, 0.16 * s, 2.8 * s, 8);
        for (var i = 0; i < 7; i++) SP(trees, i % 3 ? M.foliage : (m2 || M.foliage2), x + (r() - 0.5) * 2.2 * s, (3.1 + r() * 1.6) * s, z + (r() - 0.5) * 2.2 * s, (0.9 + r() * 0.7) * s, 1, 0.85, 1, 1);
    }
    tree(-13.4, -3, 1.2); tree(-13.6, 4.6, 1.0, M.foliage); tree(-12.8, 10.6, 0.8);
    tree(16.4, -3.5, 1.15); tree(16.6, 5.6, 0.95); tree(15.8, 10.8, 0.8, M.foliage);
    tree(-6, -7.2, 1.05); tree(3, -7.4, 1.1); tree(11.6, -7.0, 0.9);
    /* arbustos e canteiros (como na referência) */
    function shrub(p, x, z, s) { SP(p, M.plant, x, 0.32 * s, z, 0.42 * s, 1.3, 0.75, 1, 1); }
    [[-0.6, 6.4], [1.6, 6.3], [3.6, 6.4], [8.4, 6.2], [14.6, 3.6], [14.8, 6], [-11.6, 6.2], [-12, 3], [-12, -1], [12.6, 4.6]].forEach(function (a, i) { shrub(site, a[0], a[1], 0.8 + (i % 3) * 0.2); });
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
    var garage = G2(ground, 'garagem');
    B(garage, M.concrete, 9.1, 13.8, 0, G, -5.3, 2.9);
    wallZ(garage, M.stone, 13.65, -5.3, 2.9, G, U - 0.3, 0.3);
    wallX(garage, M.stone, -5.15, 9.1, 13.8, G, U - 0.3, 0.3);
    wallX(garage, M.stone, 2.75, 9.1, 13.8, G, U - 0.3, 0.3, [[9.8, 13.1, G, 2.75]]);
    B(garage, M.slats, 9.8, 13.1, G, 2.75, 2.66, 2.72); /* portão em ripas */
    B(garage, M.white, 9.0, 13.9, U - 0.32, U - 0.02, -5.4, 3.05); /* laje-terraço */
    B(garage, M.wood, 9.2, 13.6, U - 0.02, U + 0.02, -5.2, 2.8, true);
    var tr1 = B(garage, M.glassRail, 9.2, 13.65, U, U + 1.05, 2.8, 2.84, true); tr1.castShadow = false; tr1.userData.keep = true;
    var tr2 = B(garage, M.glassRail, 13.6, 13.64, U, U + 1.05, -5.2, 2.84, true); tr2.castShadow = false; tr2.userData.keep = true;
    B(garage, M.frame, 9.2, 13.66, U + 1.03, U + 1.07, 2.78, 2.86);
    /* luzes embutidas na fachada da garagem */
    [10.2, 11.45, 12.7].forEach(function (x) { B(garage, extLed, x - 0.12, x + 0.12, U - 0.34, U - 0.32, 2.95, 3.0, true); });

    /* ─── paredes exteriores do piso 0 ─── */
    var W0 = G2(ground, 'paredes0');
    /* tardoz */
    wallX(W0, M.white, -5.15, -10.3, 9.3, G, U, 0.3, [[2.4, 4.2, 1.5, 2.6], [7.2, 8.4, 2.1, 2.8]]);
    glazing(W0, 'x', -5.15, 2.4, 4.2, 1.5, 2.6, 0.9); glazing(W0, 'x', -5.15, 7.2, 8.4, 2.1, 2.8, 1.2);
    wallX(W0, M.white, -5.15, -10.3, -2, U, C, 0.3);
    /* lateral esquerda (sala em pé-direito duplo) com fenda envidraçada */
    wallZ(W0, M.white, -10.15, -5.3, 5.3, G, C, 0.3, [[2.6, 4.2, G + 0.2, C - 0.4]]);
    glazing(W0, 'z', -10.15, 2.6, 4.2, G + 0.2, C - 0.4, 1.6);
    slatsZ(W0, -10.36, -5.3, 2.6, G, C, -1); slatsZ(W0, -10.36, 4.2, 5.3, G, C, -1);
    /* fachada principal */
    glazing(W0, 'x', 5.15, -10.0, -6.3, G, C, 1.6, [U]);            /* sala: vidro em altura dupla */
    glazing(W0, 'x', 5.15, -6.3, -4.7, U, C, 1.6);
    glazing(W0, 'x', 5.15, -4.7, -2.0, G, C, 1.6, [U]);
    B(W0, M.frame, -6.34, -6.26, G, U, 5.1, 5.2); B(W0, M.frame, -4.74, -4.66, G, U, 5.1, 5.2);
    var slideG = B(W0, M.glass, -4.68, -3.1, G, U - 0.04, 5.2, 5.22, true); slideG.castShadow = false; slideG.userData.keep = true; /* porta de correr aberta */
    glazing(W0, 'x', 5.15, -2.0, 5.0, G, U - 0.3, 1.75);              /* cozinha e jantar: portas de correr */
    wallX(W0, M.white, 5.15, 5.0, 9.3, G, U - 0.3, 0.3, [[6.2, 7.5, G, 2.9]]);
    slatsX(W0, 5.31, 5.0, 6.2, G, U - 0.3); slatsX(W0, 5.31, 7.5, 9.3, G, U - 0.3);
    var door = BC(W0, M.woodDark, 6.28, G + 1.3, 4.5, 0.08, 2.6, 1.25); door.userData.keep = true; /* porta pivotante, aberta */
    BC(W0, M.brass, 6.34, G + 1.2, 4.05, 0.04, 1.2, 0.03);
    /* lateral direita */
    wallZ(W0, M.white, 9.15, -5.3, 5.3, G, U, 0.3);
    slatsZ(W0, 9.31, 2.9, 5.3, G, U - 0.3);
    /* laje do piso 1 (teto do piso 0) */
    var slab1 = G2(upper, 'laje1');
    B(slab1, M.ceiling, -2, 9.3, U - 0.3, U, -5.3, 5.3);
    B(slab1, M.whiteFrame, -2.0, 9.45, U - 0.34, U, 5.3, 6.4); /* varanda em balanço */
    B(slab1, M.wood, -1.9, 9.1, U, U + 0.03, 5.3, 6.25, true);
    var bal = B(slab1, M.glassRail, -2, 9.1, U, U + 1.05, 6.28, 6.32, true); bal.castShadow = false; bal.userData.keep = true;
    B(slab1, M.frame, -2, 9.1, U + 1.03, U + 1.07, 6.26, 6.34);
    /* floreiras da varanda */
    [[-1.2, 6.0], [4.0, 6.0], [8.4, 6.0]].forEach(function (a) { B(slab1, M.dark, a[0] - 0.5, a[0] + 0.5, U, U + 0.35, a[1] - 0.18, a[1] + 0.18); shrub(slab1, a[0], a[1], 0.55); slab1.children[slab1.children.length - 1].position.y += U + 0.2; });
    /* patamar da escada no piso 1, aberto sobre a sala */
    B(slab1, M.ceiling, -3.45, -2, U - 0.22, U, -5.15, -2.2);
    B(slab1, M.floor, -3.45, -2, U, U + 0.02, -5.15, -2.2, true);
    var lg1 = B(slab1, M.glassRail, -3.48, -3.44, U, U + 1.05, -5.15, -2.2, true); lg1.castShadow = false; lg1.userData.keep = true;
    var lg2 = B(slab1, M.glassRail, -3.48, -2.0, U, U + 1.05, -2.24, -2.2, true); lg2.castShadow = false; lg2.userData.keep = true;
    B(slab1, M.brass, -3.5, -3.42, U + 1.05, U + 1.09, -5.15, -2.2);

    /* ─── paredes exteriores do piso 1 ─── */
    var W1 = G2(upper, 'paredes1');
    wallX(W1, M.white, -5.15, -2, 9.3, U, C, 0.3, [[-1.6, 4.4, C - 0.7, C - 0.25], [5.4, 8.4, U + 1.3, U + 2.4]]);
    glazing(W1, 'x', -5.15, -1.6, 4.4, C - 0.7, C - 0.25, 1.5);
    glazing(W1, 'x', -5.15, 5.4, 8.4, U + 1.3, U + 2.4, 1.5);
    glazing(W1, 'x', 5.15, -2.0, 3.4, U, C, 1.35);                  /* suíte: vidro do chão ao teto */
    B(W1, M.white, 3.4, 4.6, U, C, 4.85, 5.3); slatsX(W1, 5.31, 3.4, 4.6, U, C);
    glazing(W1, 'x', 5.15, 4.6, 9.2, U, C, 1.5);                    /* quarto 2 */
    wallZ(W1, M.white, 9.15, -5.3, 5.3, U, C, 0.3, [[-2.2, -0.6, U + 0.9, U + 2.5], [0.8, 2.4, U, U + 2.5]]);
    glazing(W1, 'z', 9.15, -2.2, -0.6, U + 0.9, U + 2.5, 1.6);
    glazing(W1, 'z', 9.15, 0.8, 2.4, U, U + 2.5, 0.8);
    wallZ(W1, M.white, -2.0, -2.2, 5.3, U, C, 0.2);                 /* parede sobre a sala */

    /* ─── cobertura e moldura branca (assinatura da fachada) ─── */
    B(roof, M.whiteFrame, -10.5, 9.5, C, C + 0.38, -5.45, 6.45);
    B(roof, M.wood, -10.2, 9.2, C - 0.04, C, 5.3, 6.3, true);      /* teto em madeira na pala */
    B(roof, M.whiteFrame, -10.5, -10.1, G, C + 0.38, 4.9, 6.45);     /* pilar-moldura esquerdo */
    B(roof, M.whiteFrame, 9.1, 9.5, U - 0.34, C + 0.38, -5.45, 6.45);/* moldura direita */
    B(roof, M.concrete, -10.3, 9.3, C + 0.38, C + 0.42, -5.3, 6.3, true);
    [-8, -5.5, -3, 0, 3, 6, 8.4].forEach(function (x) { B(roof, extLed, x - 0.1, x + 0.1, C - 0.06, C - 0.04, 5.75, 5.95, true); });
    [-7, -4, 0.5, 4, 7.6].forEach(function (x) { B(slab1, extLed, x - 0.1, x + 0.1, U - 0.36, U - 0.34, 5.75, 5.95, true); });

    /* ═════════════════ MOBILIÁRIO ═════════════════ */
    function rug(p, x, z, w, d, ry, m) { var r = BC(p, m || M.rug, x, G2y(p) + 0.012, z, w, 0.012, d, ry); r.castShadow = false; return r; }
    function G2y(p) { return p.userData.fy || 0; }
    function sofa(p, x, z, ry, len, m, y) {
        var s = grp(p); s.position.set(x, y, z); s.rotation.y = ry || 0;
        BC(s, m, 0, 0.22, 0, len, 0.2, 0.95);
        BC(s, m, 0, 0.42, 0.06, len - 0.36, 0.2, 0.8);
        for (var i = 0; i < 3; i++) BC(s, m, -len / 2 + 0.18 + (len - 0.36) * (i + 0.5) / 3, 0.56, 0.08, (len - 0.36) / 3 - 0.03, 0.14, 0.74);
        BC(s, m, 0, 0.62, -0.4, len, 0.6, 0.18);
        BC(s, m, -len / 2 + 0.09, 0.45, 0, 0.18, 0.5, 0.95); BC(s, m, len / 2 - 0.09, 0.45, 0, 0.18, 0.5, 0.95);
        [-1, 1].forEach(function (k) { BC(s, M.black, k * (len / 2 - 0.12), 0.05, 0.36, 0.05, 0.1, 0.05); BC(s, M.black, k * (len / 2 - 0.12), 0.05, -0.36, 0.05, 0.1, 0.05); });
        /* almofadas (como na referência: creme, verde e mostarda) */
        [M.sageFabric, M.beigeFabric, M.creamLight, M.sageFabric].forEach(function (cm, i) { var c = BC(s, cm, -len / 2 + 0.45 + i * (len - 0.9) / 3, 0.78, -0.22, 0.42, 0.38, 0.14); c.rotation.x = -0.18; });
        return s;
    }
    function armchair(p, x, z, ry, m, y) {
        var a = grp(p); a.position.set(x, y, z); a.rotation.y = ry || 0;
        BC(a, m, 0, 0.4, 0, 0.78, 0.18, 0.78); BC(a, m, 0, 0.65, -0.33, 0.78, 0.62, 0.14);
        BC(a, m, -0.34, 0.55, 0, 0.1, 0.32, 0.72); BC(a, m, 0.34, 0.55, 0, 0.1, 0.32, 0.72);
        [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]].forEach(function (l) { CY(a, M.woodDark, l[0], 0.15, l[1], 0.02, 0.015, 0.3, 8); });
        return a;
    }
    function plant(p, x, z, s, y, tall) {
        var g = grp(p); g.position.set(x, y, z);
        CY(g, M.pot, 0, 0.22 * s, 0, 0.2 * s, 0.15 * s, 0.44 * s, 14);
        if (tall) { CY(g, M.trunk, 0, 0.9 * s, 0, 0.02 * s, 0.03 * s, 1.0 * s, 6); for (var i = 0; i < 9; i++) { var a = i * 2.4; SP(g, i % 2 ? M.plant : M.plant2, Math.cos(a) * 0.22 * s, (1.05 + (i % 4) * 0.22) * s, Math.sin(a) * 0.22 * s, 0.2 * s, 1.2, 0.5, 0.9, 0); } }
        else for (var j = 0; j < 6; j++) { var b = j * 1.05; SP(g, j % 2 ? M.plant : M.plant2, Math.cos(b) * 0.12 * s, 0.6 * s, Math.sin(b) * 0.12 * s, 0.2 * s, 0.7, 1.4, 0.7, 0); }
        return g;
    }
    function frameArt(p, x, y, z, ry, w, h, m) {
        var f = grp(p); f.position.set(x, y, z); f.rotation.y = ry || 0;
        BC(f, M.woodDark, 0, 0, 0, w + 0.06, h + 0.06, 0.03); BC(f, m || M.leafArt, 0, 0, 0.018, w, h, 0.005).castShadow = false;
        return f;
    }
    function lampTable(p, x, y, z, led) { CY(p, M.brass, x, y + 0.2, z, 0.015, 0.06, 0.4, 10); CY(p, led, x, y + 0.48, z, 0.12, 0.17, 0.22, 16); }
    function lampFloor(p, x, y, z, led) { CY(p, M.black, x, y + 0.75, z, 0.015, 0.015, 1.5, 8); CY(p, M.black, x, y + 0.02, z, 0.16, 0.16, 0.03, 16); CY(p, led, x, y + 1.55, z, 0.18, 0.24, 0.3, 16); }
    function pendantDome(p, x, yTop, z, len, led) { CY(p, M.black, x, yTop - len / 2, z, 0.006, 0.006, len, 6); var d = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 10, 0, 6.3, 0, 1.6), M.black); d.position.set(x, yTop - len, z); p.add(d); SP(p, led, x, yTop - len - 0.05, z, 0.07, 1, 1, 1, 1); }
    function stool(p, x, y, z) { CY(p, M.wood, x, y + 0.72, z, 0.2, 0.18, 0.06, 16); [[0.12, 0.12], [-0.12, 0.12], [0.12, -0.12], [-0.12, -0.12]].forEach(function (l) { CY(p, M.woodDark, x + l[0], y + 0.36, z + l[1], 0.018, 0.022, 0.72, 6); }); B(p, M.woodDark, x - 0.14, x + 0.14, y + 0.25, y + 0.27, z + 0.12, z + 0.14); }
    function bed(p, x, z, ry, w, y, throwM, headM) {
        var b = grp(p); b.position.set(x, y, z); b.rotation.y = ry || 0; /* cabeceira em -z local */
        var L = 2.1;
        BC(b, M.wood, 0, 0.18, L / 2 - 1.05 + 0.02, w + 0.1, 0.26, L);
        BC(b, M.linen, 0, 0.42, 0.02, w, 0.24, L - 0.06);
        BC(b, throwM || M.sageFabric, 0, 0.555, 0.55, w + 0.04, 0.03, 0.75);
        BC(b, headM || M.beigeFabric, 0, 0.75, -L / 2 - 0.04, w + 0.6, 1.3, 0.12);
        for (var i = 0; i < 2; i++) BC(b, M.linen, (i - 0.5) * w * 0.5, 0.62, -L / 2 + 0.25, w * 0.42, 0.18, 0.32);
        BC(b, M.sageFabric, 0, 0.62, -L / 2 + 0.45, w * 0.3, 0.16, 0.16);
        return b;
    }
    function nightstand(p, x, z, ry, y, led) { BC(p, M.wood, x, y + 0.28, z, 0.5, 0.56, 0.42, ry); BC(p, M.woodDark, x, y + 0.42, z + 0.01, 0.44, 0.005, 0.43, ry); lampTable(p, x, y + 0.56, z, led); }
    function tv(p, x, y, z, ry, w, mat) {
        var t = grp(p); t.position.set(x, y, z); t.rotation.y = ry || 0;
        BC(t, M.black, 0, 0, 0, w, w * 0.5625, 0.04);
        var scr = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.97, w * 0.545), mat || M.blackGlass); scr.position.z = 0.022; t.add(scr); scr.userData.dyn = true;
        return { g: t, screen: scr };
    }
    function chair(p, x, y, z, ry, m) { var c = grp(p); c.position.set(x, y, z); c.rotation.y = ry || 0; BC(c, m, 0, 0.46, 0, 0.46, 0.08, 0.46); BC(c, m, 0, 0.75, -0.21, 0.44, 0.5, 0.06); [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].forEach(function (l) { CY(c, M.woodDark, l[0], 0.22, l[1], 0.018, 0.014, 0.44, 6); }); return c; }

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

    /* ═════════════════ DIVISÕES ═════════════════ */
    var ROOMS = {}, ROOM_ORDER = ['sala', 'cozinha', 'suite', 'banhosuite', 'quarto2', 'quarto3', 'banho', 'escada', 'jardim'];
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
        if (o.light !== false) {
            var pl = new THREE.PointLight(0xffe2bd, 0, 11, 2);
            var b = r.box; pl.position.set((b[0] + b[1]) / 2, r.y + r.h - 0.5, (b[2] + b[3]) / 2); par.add(pl); r.light = pl;
            r.lightMax = o.lux || 1.15;
        }
        ROOMS[key] = r; return r;
    }
    /* pavimento e paredes que mudam entre "antes" e "depois" */
    function surf(r, mesh, after, before) { r.mats.push({ mesh: mesh, a: after, b: before }); return mesh; }
    function floorOf(r, x0, x1, z0, z1, after, before) { return surf(r, B(r.grp, after, x0, x1, r.y, r.y + 0.02, z0, z1, true), after, before); }

    /* ── SALA (pé-direito duplo) ── */
    var sala = room('sala', { name: 'Sala principal', floor: 0, box: [-10, -2, -5, 5], h: C - G, eye: [-9.3, G + 1.75, 4.4], look: [-3.6, G + 2.0, -2.6], hot: [-6.4, G + 2.4, 1.2], lux: 1.6 });
    floorOf(sala, -10, -2, -5, 5, M.floor, M.carpet);
    surf(sala, B(sala.grp, M.wallIn, -9.99, -9.97, G, C, -5, 5, true), M.wallIn, M.oldWall);
    surf(sala, B(sala.grp, M.wallIn, -10, -2, G, C, -4.99, -4.97, true), M.wallIn, M.oldWall);
    (function (p) {
        var y = G;
        /* parede TV + lareira em ripas de carvalho */
        B(p, M.slats, -9.97, -9.86, y, C - 0.2, -1.4, 3.4);
        var fire = B(p, M.blackGlass, -9.86, -9.82, y + 0.45, y + 0.85, -0.2, 2.2, true); fire.userData.keep = true;
        var flameC = document.createElement('canvas'); flameC.width = 256; flameC.height = 64;
        var flameT = new THREE.CanvasTexture(flameC); flameT.encoding = THREE.sRGBEncoding;
        var flame = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.36), new THREE.MeshBasicMaterial({ map: flameT, transparent: true, toneMapped: false, depthWrite: false }));
        flame.position.set(-9.8, y + 0.64, 1.0); flame.rotation.y = Math.PI / 2; p.add(flame); dyn(flame);
        sala.fire = { c: flameC, tex: flameT, mesh: flame };
        B(p, M.marble, -9.86, -9.4, y + 0.0, y + 0.4, -1.2, 3.2);
        var t = tv(p, -9.82, y + 1.75, 1.0, Math.PI / 2, 2.4); sala.tv = t;
        B(p, M.black, -9.9, -9.8, y + 0.9, y + 1.0, -0.4, 2.4); /* barra de som */
        /* sofás, poltronas e mesa de centro em mármore */
        sofa(p, -4.9, 1.0, -Math.PI / 2, 3.2, M.cream, y);
        armchair(p, -7.6, 3.6, Math.PI * 0.82, M.beigeFabric, y);
        armchair(p, -7.6, -1.6, Math.PI * 0.18, M.beigeFabric, y);
        rug(p, -6.6, 1.0, 3.6, 4.4, 0);
        CY(p, M.marble, -6.6, y + 0.38, 1.0, 0.62, 0.62, 0.06, 32); CY(p, M.brass, -6.6, y + 0.18, 1.0, 0.35, 0.38, 0.34, 24);
        SP(p, M.plant, -6.5, y + 0.48, 1.1, 0.12, 1, 0.6, 1, 1);
        /* consola, galeria de quadros (como na referência), plantas e candeeiro */
        B(p, M.wood, -8.6, -5.6, y, y + 0.75, -4.97, -4.55);
        frameArt(p, -8.0, y + 2.0, -4.94, 0, 0.6, 0.8, M.leafArt); frameArt(p, -7.2, y + 2.2, -4.94, 0, 0.55, 0.42, M.abstract);
        frameArt(p, -7.2, y + 1.62, -4.94, 0, 0.55, 0.42, M.leafArt); frameArt(p, -6.4, y + 2.05, -4.94, 0, 0.6, 0.8, M.abstract);
        frameArt(p, -9.2, y + 4.4, -4.94, 0, 1.6, 1.1, M.abstract);
        plant(p, -9.4, 4.5, 1.2, y, true); plant(p, -5.4, -4.5, 1.0, y, true); plant(p, -8.9, -4.6, 0.8, y);
        lampFloor(p, -8.6, y, -0.8, sala.L);
        /* candeeiro suspenso de design: anel de luz em altura dupla */
        var ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.035, 10, 64), sala.L); ring.rotation.x = Math.PI / 2; ring.position.set(-6.6, C - 2.0, 1.0); p.add(ring);
        var ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 10, 48), sala.L); ring2.rotation.x = Math.PI / 2; ring2.position.set(-6.6, C - 1.6, 1.0); p.add(ring2);
        [[0.85, 0], [-0.85, 0], [0, 0.85], [0, -0.85]].forEach(function (a) { CY(p, M.black, -6.6 + a[0], C - 1.0, 1.0 + a[1], 0.004, 0.004, 2.0, 4); });
        /* sanca com LED no teto e colunas de som embutidas */
        B(p, sala.L, -9.9, -2.1, C - 0.06, C - 0.04, 4.6, 4.7, true); B(p, sala.L, -9.9, -2.1, C - 0.06, C - 0.04, -4.8, -4.7, true);
        BC(p, M.black, -9.9, C - 0.8, -1.2, 0.05, 0.3, 0.2); BC(p, M.black, -9.9, C - 0.8, 3.2, 0.05, 0.3, 0.2);
        acUnit(p, -6.0, C - 1.0, -4.85, 0, sala);
        thermostat(p, -2.3, y + 1.4, -4.97, 0, sala);
        rollerBlind(p, 'x', 5.04, -9.98, -2.02, C - 0.08, y + 0.01, sala);
        rollerBlind(p, 'z', -9.92, 2.55, 4.25, C - 0.32, y + 0.15, sala);
    })(sala.after);
    (function (p) { /* antes: sala vazia, alcatifa e plafonier */
        CY(p, M.oldWhite, -6, C - 0.06, 0, 0.3, 0.3, 0.06, 20);
    })(sala.before);

    /* ── ESCADARIA: degraus flutuantes, guarda em vidro, LED nos degraus ── */
    var escada = room('escada', { name: 'Escadaria', floor: 0, box: [-3.6, -2, -5, 4], h: C - G, eye: [-7.6, G + 1.6, 4.2], look: [-2.6, G + 2.3, -0.8], hot: [-2.9, G + 2.1, 0.6], light: false });
    escada.L = sala.L; escada.led = [];
    var stepLed = ledMat(0xffe0b0); escada.led.push(stepLed); escada.stepLed = stepLed;
    (function () {
        var n = 16, z0 = 3.4, z1 = -2.2, rise = (U - G) / n, run = (z0 - z1) / n;
        var treadA = [], treadB = [];
        for (var i = 0; i < n; i++) {
            var y = G + rise * (i + 1), za = z0 - run * i;
            var t = B(escada.grp, M.floor, -3.3, -2.1, y - 0.07, y, za - run - 0.02, za, false);
            surf(escada, t, M.floor, M.carpet);
            B(escada.after, stepLed, -3.28, -2.12, y - 0.075, y - 0.068, za - run * 0.5, za - run * 0.5 + 0.03, true);
        }
        /* longarina na parede e guarda em vidro com corrimão minimalista */
        B(escada.grp, M.wallIn, -2.1, -2.0, G, U, -5.1, 3.55); B(escada.grp, M.wallIn, -2.1, -2.0, G + 2.45, U, 3.55, 5);
        var gr = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.glassRail); gr.userData.dyn = true;
        var len = Math.hypot(z0 - z1, U - G);
        gr.scale.set(len, 1.0, 1); gr.position.set(-3.32, (G + U) / 2 + 0.55, (z0 + z1) / 2); gr.rotation.set(-Math.atan2(U - G, z0 - z1), Math.PI / 2, 0, 'YXZ');
        escada.after.add(gr);
        var hr = BC(escada.after, M.brass, -3.32, (G + U) / 2 + 1.06, (z0 + z1) / 2, 0.04, 0.04, len); hr.rotation.x = Math.atan2(U - G, z0 - z1);
        /* antes: corrimão em madeira com balaústres */
        var hr2 = BC(escada.before, M.oak, -3.3, (G + U) / 2 + 0.95, (z0 + z1) / 2, 0.06, 0.06, len); hr2.rotation.x = Math.atan2(U - G, z0 - z1);
        for (var k = 0; k < n; k += 1) CY(escada.before, M.oak, -3.3, G + rise * (k + 1) + 0.45, z0 - run * k - run / 2, 0.018, 0.018, 0.9, 6);
        /* suspensão de esferas sobre a escada */
        for (var s = 0; s < 7; s++) { var len2 = 0.8 + (s % 3) * 0.6; CY(escada.after, M.black, -2.7 + (s % 2) * 0.25, C - len2 / 2, 2.8 - s * 0.75, 0.004, 0.004, len2, 4); SP(escada.after, sala.L, -2.7 + (s % 2) * 0.25, C - len2 - 0.1, 2.8 - s * 0.75, 0.12, 1, 1, 1, 2); }
    })();

    /* ── COZINHA GOURMET ── */
    var coz = room('cozinha', { name: 'Cozinha gourmet', floor: 0, box: [-2, 5, -5, 5], eye: [4.4, G + 1.7, 3.9], look: [0.0, G + 1.0, -3.6], hot: [1.4, G + 1.6, -1.6], lux: 1.35 });
    floorOf(coz, -2, 5, -5, 5, M.floor, M.laminate);
    surf(coz, B(coz.grp, M.wallIn, -2, 5, G, U - 0.3, -4.99, -4.97, true), M.wallIn, M.oldWall);
    (function (p) {
        var y = G, d = 0.62, zb = -4.97;
        /* coluna de despensa até ao teto, frigorífico americano, forno e micro-ondas encastrados */
        B(p, M.sage, -1.9, -0.1, y, U - 0.32, zb, zb + d);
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
        B(p, M.sage, -0.1, 0.98, y + 1.95, U - 0.32, zb, zb + d);
        B(p, M.sage, 0.98, 1.7, y, U - 0.32, zb, zb + d);
        B(p, M.blackGlass, 1.03, 1.65, y + 0.95, y + 1.5, zb + d, zb + d + 0.01, true);
        var ovenGlow = std({ color: 0x1a1110, emissive: 0xff8a3a, emissiveIntensity: 0 }); B(p, ovenGlow, 1.08, 1.6, y + 1.0, y + 1.4, zb + d + 0.012, zb + d + 0.014, true); coz.oven = ovenGlow;
        B(p, M.blackGlass, 1.03, 1.65, y + 1.6, y + 1.95, zb + d, zb + d + 0.01, true);
        /* bancada de trabalho com placa de indução, lava-loiça sob a janela e máquina de lavar loiça */
        B(p, M.sage, 1.7, 4.95, y + 0.1, y + 0.88, zb, zb + d);
        B(p, M.dark, 1.7, 4.95, y, y + 0.1, zb + 0.05, zb + d - 0.06);
        B(p, M.marble, 1.7, 4.97, y + 0.88, y + 0.92, zb, zb + d + 0.03);
        for (var k = 0; k < 5; k++) B(p, M.brass, 2.0 + k * 0.6, 2.25 + k * 0.6, y + 0.8, y + 0.81, zb + d + 0.005, zb + d + 0.02);
        B(p, M.blackGlass, 1.85, 2.6, y + 0.92, y + 0.925, zb + 0.08, zb + 0.55, true);
        var hobMat = std({ color: 0x3a3d40, emissive: 0xff3a10, emissiveIntensity: 0, roughness: 0.3 }); coz.hob = hobMat;
        [[2.03, 0.2], [2.4, 0.2], [2.03, 0.42], [2.4, 0.42]].forEach(function (a) { var ring = new THREE.Mesh(new THREE.RingGeometry(0.055, 0.08, 28), hobMat); ring.rotation.x = -Math.PI / 2; ring.position.set(a[0], y + 0.928, zb + a[1]); p.add(ring); dyn(ring); });
        CY(p, M.steel, 2.03, y + 1.0, zb + 0.42, 0.11, 0.1, 0.14, 20); CY(p, M.black, 2.18, y + 1.05, zb + 0.42, 0.012, 0.012, 0.14, 6).rotation.z = Math.PI / 2;
        coz.panAt = V3(2.03, y + 1.08, zb + 0.42);
        B(p, M.steel, 3.0, 3.7, y + 0.86, y + 0.925, zb + 0.12, zb + 0.5, true);
        CY(p, M.black, 3.35, y + 1.15, zb + 0.12, 0.012, 0.012, 0.46, 8); var spout = BC(p, M.black, 3.35, y + 1.36, zb + 0.24, 0.02, 0.02, 0.25); spout.rotation.x = 0.2;
        /* armários superiores brancos, prateleiras abertas em madeira com plantas, exaustor integrado com LED */
        B(p, M.whiteGloss, 1.7, 3.0, y + 1.55, U - 0.32, zb, zb + 0.36); B(p, M.whiteGloss, 3.0, 4.95, U - 0.75, U - 0.32, zb, zb + 0.36);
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
        B(p, M.sageDeep, ix0 + 0.06, ix1 - 0.06, y, y + 0.88, iz0, iz1 - 0.3);
        B(p, M.marble, ix0, ix1, y + 0.88, y + 0.93, iz0 - 0.03, iz1 + 0.03);
        B(p, M.marble, ix0, ix0 + 0.05, y, y + 0.88, iz0 - 0.03, iz1 + 0.03); B(p, M.marble, ix1 - 0.05, ix1, y, y + 0.88, iz0 - 0.03, iz1 + 0.03);
        B(p, coz.L, ix0 + 0.1, ix1 - 0.1, y + 0.05, y + 0.06, iz1 - 0.31, iz1 - 0.29, true);
        [-0.05, 0.85, 1.75, 2.65].forEach(function (x) { stool(p, x + 0.12, y, iz1 + 0.35); });
        pendantDome(p, 0.6, U - 0.3, -1.65, 1.0, coz.L); pendantDome(p, 2.2, U - 0.3, -1.65, 1.0, coz.L);
        SP(p, M.terracotta, 1.4, y + 1.0, -1.65, 0.16, 1.4, 0.4, 1.4, 1); [0, 1, 2].forEach(function (i) { SP(p, M.foliage2, 1.3 + i * 0.1, y + 1.07, -1.65, 0.05, 1, 1, 1, 0); });
        rug(p, 3.3, -4.0, 1.6, 0.7, 0, M.rug);
        /* zona de refeições */
        B(p, M.wood, 0.3, 2.9, y + 0.74, y + 0.79, 2.6, 3.6);
        B(p, M.woodDark, 0.5, 0.56, y, y + 0.74, 2.7, 3.5); B(p, M.woodDark, 2.64, 2.7, y, y + 0.74, 2.7, 3.5);
        [0.75, 1.6, 2.45].forEach(function (x) { chair(p, x, y, 2.3, 0, M.cream); chair(p, x, y, 3.9, Math.PI, M.cream); });
        B(p, coz.L, 0.6, 2.6, U - 1.2, U - 1.17, 3.08, 3.12); CY(p, M.black, 0.8, U - 0.75, 3.1, 0.004, 0.004, 0.9, 4); CY(p, M.black, 2.4, U - 0.75, 3.1, 0.004, 0.004, 0.9, 4);
        plant(p, -1.6, 4.4, 1.1, y, true);
        acUnit(p, 0.6, U - 0.7, -4.95 + 0.62 + 0.13, 0, coz); coz.ac.flap.parent.position.set(-1.6, U - 0.75, -1.0); coz.ac.flap.parent.rotation.y = Math.PI / 2;
        thermostat(p, 4.97, y + 1.4, 1.6, -Math.PI / 2, coz);
        rollerBlind(p, 'x', -4.92, 2.35, 4.25, 2.66, 1.45, coz);
        rollerBlind(p, 'x', 5.06, -1.98, 4.98, U - 0.34, y + 0.01, coz);
    })(coz.after);
    (function (p) { /* antes: cozinha em carvalho, eletrodomésticos brancos antigos */
        var y = G, zb = -4.97;
        B(p, M.oak, -1.9, 4.95, y, y + 0.88, zb, zb + 0.6); B(p, M.laminate, -1.9, 4.97, y + 0.88, y + 0.92, zb, zb + 0.63);
        B(p, M.oak, -1.9, 2.3, y + 1.5, y + 2.3, zb, zb + 0.34); B(p, M.oak, 4.1, 4.95, y + 1.5, y + 2.3, zb, zb + 0.34);
        B(p, M.oldWhite, -1.85, -1.0, y, y + 1.75, zb + 0.62, zb + 1.3);
        B(p, M.oldWhite, 0.6, 1.36, y, y + 0.92, zb + 0.6, zb + 0.64); B(p, M.oldWhite, 0.6, 1.36, y + 0.92, y + 1.05, zb, zb + 0.12);
        CY(p, M.oldWhite, 1.4, U - 0.36, 0, 0.25, 0.25, 0.08, 16);
    })(coz.before);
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
        /* duche moderno com resguardo em vidro e chuveiro de teto */
        B(p, M.marble, 7.8, 8.97, y, y + 0.03, -4.95, -3.3, true);
        var sg = B(p, M.glass, 7.78, 7.8, y, y + 2.0, -4.95, -3.3, true); sg.castShadow = false; sg.userData.keep = true;
        CY(p, M.black, 8.4, y + 2.25, -4.1, 0.15, 0.15, 0.015, 24); CY(p, M.black, 8.4, y + 2.4, -4.1, 0.008, 0.008, 0.3, 6);
        banho.showerAt = V3(8.4, y + 2.2, -4.1);
        /* móvel suspenso verde com tampo em mármore (como na referência), espelho em arco e apliques dourados */
        B(p, M.sage, 6.47, 7.0, y + 0.35, y + 0.85, -3.0, -1.6); B(p, M.marble, 6.47, 7.05, y + 0.85, y + 0.89, -3.05, -1.55);
        CY(p, M.porcelain, 6.75, y + 0.93, -2.3, 0.2, 0.17, 0.08, 20); CY(p, M.black, 6.55, y + 1.02, -2.3, 0.01, 0.01, 0.25, 8);
        var mir = grp(p); mir.position.set(6.49, y + 1.6, -2.3); mir.rotation.y = Math.PI / 2;
        var arch = new THREE.Mesh(new THREE.CircleGeometry(0.36, 32, 0, Math.PI), M.mirror); arch.position.y = 0.25; mir.add(arch);
        var rect = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.5), M.mirror); mir.add(rect);
        B(p, M.black, 6.47, 6.49, y + 1.33, y + 1.37, -2.66, -1.94, true);
        var mLed = ledMat(0xfff0d8); banho.led.push(mLed);
        [-3.0, -1.6].forEach(function (z) { CY(p, M.brass, 6.55, y + 1.75, z, 0.02, 0.02, 0.18, 8); SP(p, mLed, 6.6, y + 1.88, z, 0.06, 1, 1, 1, 1); });
        /* sanita suspensa, toalheiro, quadro botânico e planta */
        BC(p, M.porcelain, 7.3, y + 0.42, -4.7, 0.38, 0.38, 0.55); B(p, M.whiteGloss, 7.0, 7.6, y + 0.75, y + 1.45, -4.96, -4.85);
        CY(p, M.black, 8.9, y + 1.2, -2.2, 0.015, 0.015, 0.8, 8);
        frameArt(p, 8.95, y + 1.65, -2.1, -Math.PI / 2, 0.45, 0.6, M.leafArt);
        plant(p, 8.6, -1.6, 0.7, y);
        thermostat(p, 6.47, y + 1.4, -3.6, Math.PI / 2, banho);
        rollerBlind(p, 'x', -4.92, 7.15, 8.45, 2.86, 2.05, banho);
    })(banho.after);
    (function (p) { var y = G; B(p, M.oak, 6.47, 7.1, y, y + 0.85, -3.0, -1.6); B(p, M.oldWhite, 6.47, 7.12, y + 0.85, y + 0.89, -3.05, -1.55); B(p, M.mirror, 6.47, 6.49, y + 1.25, y + 2.0, -2.9, -1.7, true); BC(p, M.oldWhite, 7.3, y + 0.38, -4.65, 0.4, 0.4, 0.6); B(p, M.oldWhite, 7.8, 8.97, y, y + 0.55, -4.95, -3.3); })(banho.before);

    /* hall de entrada (estático) */
    (function (p) { var y = G; B(p, M.floor, 5, 9, y, y + 0.02, -1.2, 5, true); B(p, M.wood, 8.55, 8.95, y + 0.0, y + 0.8, 0.4, 2.4); plant(p, 8.6, 3.6, 1.0, y, true); frameArt(p, 8.97, y + 1.7, 1.4, -Math.PI / 2, 0.9, 0.7, M.abstract); var hl = ledMat(); B(p, hl, 5.3, 8.7, U - 0.32, U - 0.31, 1.9, 2.0, true); coz.led.push(hl); })(ground);

    /* ── SUÍTE PRINCIPAL (piso 1) ── */
    var suite = room('suite', { name: 'Suíte principal', floor: 1, box: [-2, 3.4, -0.4, 5], eye: [-1.0, U + 1.6, 4.5], look: [3.0, U + 0.9, 0.8], hot: [0.8, U + 1.6, 2.3], lux: 1.1 });
    floorOf(suite, -2, 3.4, -0.4, 5, M.floor, M.carpet);
    wallZ(upper, M.wallIn, 3.4, -5, 5, U, C, 0.16, [[-4.9, -3.8, U, U + 2.3]]);
    wallX(upper, M.wallIn, -0.4, -2, 3.4, U, C, 0.16, [[-1.9, -0.3, U, U + 2.3], [2.0, 2.9, U, U + 2.3]]);
    surf(suite, B(suite.grp, M.wallIn, 3.31, 3.32, U, C, -0.3, 4.9, true), M.wallWarm, M.oldWall);
    (function (p) {
        var y = U;
        bed(p, 2.1, 2.3, -Math.PI / 2, 1.9, y, M.sageFabric, M.beigeFabric);
        nightstand(p, 3.0, 0.75, 0, y, suite.L); nightstand(p, 3.0, 3.85, 0, y, suite.L);
        frameArt(p, 3.3, y + 1.9, 1.75, -Math.PI / 2, 0.5, 0.65, M.leafArt); frameArt(p, 3.3, y + 1.9, 2.85, -Math.PI / 2, 0.5, 0.65, M.leafArt);
        /* roupeiro embutido com portas espelhadas e TV integrada */
        B(p, M.whiteGloss, -1.9, -1.3, y, C - 0.05, -0.3, 4.9);
        [0.3, 1.0, 3.6, 4.3].forEach(function (z) { B(p, M.mirror, -1.3, -1.29, y + 0.08, C - 0.15, z - 0.33, z + 0.33, true); });
        B(p, M.wood, -1.3, -1.25, y + 0.6, y + 2.2, 1.45, 3.15);
        suite.tv = tv(p, -1.24, y + 1.45, 2.3, Math.PI / 2, 1.5);
        rug(p, 0.9, 2.3, 2.6, 3.4, 0);
        armchair(p, -0.6, 4.2, Math.PI * 0.75, M.creamLight, y);
        plant(p, 3.0, 4.6, 1.0, y, true);
        B(p, suite.L, -1.2, 3.3, C - 0.06, C - 0.04, -0.3, -0.2, true); B(p, suite.L, -1.2, 3.3, C - 0.06, C - 0.04, 4.8, 4.9, true);
        acUnit(p, 0.9, C - 0.45, -0.25, 0, suite);
        thermostat(p, -0.1, y + 1.4, -0.31, 0, suite);
        rollerBlind(p, 'x', 5.04, -1.98, 3.38, C - 0.06, y + 0.01, suite);
    })(suite.after);
    (function (p) { /* antes: quarto vazio com ventoinha de teto (como na referência) */
        var y = U; CY(p, M.oak, 0.8, C - 0.2, 2.3, 0.08, 0.08, 0.3, 10);
        for (var i = 0; i < 4; i++) { var bl = BC(p, M.oak, 0.8, C - 0.33, 2.3, 1.4, 0.02, 0.18); bl.rotation.y = i * Math.PI / 4; }
        CY(p, M.oldWhite, 0.8, C - 0.42, 2.3, 0.14, 0.1, 0.12, 12);
    })(suite.before);

    /* ── CASA DE BANHO DA SUÍTE ── */
    var bsu = room('banhosuite', { name: 'Casa de banho da suíte', floor: 1, box: [-0.2, 3.4, -3.8, -0.4], eye: [3.15, U + 1.62, -0.6], look: [0.6, U + 1.15, -3.3], hot: [1.6, U + 1.7, -2.1], lux: 1.0 });
    wallZ(upper, M.wallIn, -0.2, -3.8, -0.4, U, C, 0.14);
    wallX(upper, M.wallIn, -3.8, -2, 4.6, U, C, 0.14, [[3.5, 4.5, U, U + 2.3]]);
    floorOf(bsu, -0.2, 3.4, -3.8, -0.4, M.marble, M.oldTile);
    surf(bsu, B(bsu.grp, M.marble, -0.12, 3.32, U, C - 0.3, -3.72, -3.7, true), M.marble, M.oldTile);
    surf(bsu, B(bsu.grp, M.marble, -0.12, -0.1, U, C - 0.3, -3.72, -0.48, true), M.marble, M.oldTile);
    (function (p) {
        var y = U;
        /* bancada dupla suspensa com dois lavatórios e espelhos com LED */
        B(p, M.wood, -0.1, 0.45, y + 0.45, y + 0.85, -3.3, -0.9); B(p, M.marble, -0.1, 0.5, y + 0.85, y + 0.9, -3.35, -0.85);
        var mLed = ledMat(0xfff4e6); bsu.led.push(mLed); bsu.mirrorLed = mLed;
        [-2.65, -1.55].forEach(function (z) {
            CY(p, M.porcelain, 0.22, y + 0.95, z, 0.19, 0.16, 0.1, 20); CY(p, M.black, -0.02, y + 1.05, z, 0.01, 0.01, 0.3, 8);
            var m = new THREE.Mesh(new THREE.CircleGeometry(0.34, 40), M.mirror); m.position.set(-0.085, y + 1.65, z); m.rotation.y = Math.PI / 2; p.add(m);
            var rim = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.012, 8, 48), mLed); rim.position.set(-0.08, y + 1.65, z); rim.rotation.y = Math.PI / 2; p.add(rim);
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
        B(p, bsu.L, 0, 3.2, C - 0.31, C - 0.3, -0.6, -0.5, true);
        plant(p, 1.4, -0.75, 0.6, y);
        thermostat(p, 3.31, y + 1.4, -0.7, -Math.PI / 2, bsu);
    })(bsu.after);
    (function (p) { var y = U; B(p, M.oak, -0.1, 0.5, y, y + 0.85, -2.6, -1.4); B(p, M.oldWhite, -0.1, 0.52, y + 0.85, y + 0.89, -2.62, -1.38); B(p, M.mirror, -0.09, -0.08, y + 1.3, y + 2.0, -2.5, -1.5, true); BC(p, M.oldWhite, 1.2, y + 0.38, -3.4, 0.4, 0.4, 0.6); B(p, M.oldWhite, 1.9, 3.3, y, y + 0.55, -3.7, -2.2); })(bsu.before);

    /* corredor do piso 1 (estático) */
    (function (p) { var y = U; B(p, M.floor, -2, 4.6, y, y + 0.02, -5, -3.8, true); B(p, M.floor, 3.4, 4.6, y, y + 0.02, -3.8, 5, true); B(p, M.floor, -2, -0.2, y, y + 0.02, -3.8, -0.4, true); var cl = ledMat(); B(p, cl, 3.9, 4.1, C - 0.06, C - 0.04, -4.6, 4.6, true); suite.led.push(cl); frameArt(p, 0.6, y + 1.6, -4.97, 0, 1.4, 0.9, M.abstract); })(upper);

    /* ── QUARTO 2 ── */
    var q2 = room('quarto2', { name: 'Segundo quarto', floor: 1, box: [4.6, 9, 0.2, 5], eye: [8.7, U + 1.65, 4.75], look: [5.2, U + 0.85, 1.9], hot: [6.8, U + 1.6, 2.6], lux: 1.0 });
    wallZ(upper, M.wallIn, 4.6, -5, 5, U, C, 0.14, [[0.5, 1.4, U, U + 2.3], [-1.0, -0.1, U, U + 2.3]]);
    wallX(upper, M.wallIn, 0.2, 4.6, 9, U, C, 0.14);
    floorOf(q2, 4.6, 9, 0.2, 5, M.floor, M.carpet);
    (function (p) {
        var y = U;
        bed(p, 5.75, 3.1, Math.PI / 2, 1.6, y, M.navyFabric, M.cream);
        nightstand(p, 4.95, 1.9, 0, y, q2.L); nightstand(p, 4.95, 4.3, 0, y, q2.L);
        q2.tv = tv(p, 8.95, y + 1.4, 3.5, -Math.PI / 2, 1.3);
        B(p, M.wood, 8.6, 8.97, y, y + 0.5, 2.8, 4.2);
        B(p, M.whiteGloss, 6.0, 8.95, y, C - 0.05, 0.27, 0.9);
        rug(p, 6.6, 3.0, 2.2, 3.0, 0); plant(p, 8.6, 4.65, 0.9, y, true);
        frameArt(p, 4.68, y + 1.9, 3.1, Math.PI / 2, 1.2, 0.6, M.abstract);
        acUnit(p, 7.4, C - 0.45, 0.95, 0, q2); thermostat(p, 4.68, y + 1.4, 1.75, Math.PI / 2, q2);
        rollerBlind(p, 'x', 5.04, 4.62, 9.0, C - 0.06, y + 0.01, q2);
        rollerBlind(p, 'z', 9.0, 0.75, 2.45, U + 2.55, y + 0.01, q2);
    })(q2.after);
    (function (p) { CY(p, M.oldWhite, 6.8, C - 0.05, 2.6, 0.25, 0.25, 0.06, 16); })(q2.before);

    /* ── QUARTO 3 (com secretária) ── */
    var q3 = room('quarto3', { name: 'Terceiro quarto', floor: 1, box: [4.6, 9, -5, 0.2], eye: [8.5, U + 1.62, -4.55], look: [5.6, U + 0.8, -0.7], hot: [6.8, U + 1.6, -2.4], lux: 1.0 });
    floorOf(q3, 4.6, 9, -5, 0.2, M.floor, M.carpet);
    (function (p) {
        var y = U;
        bed(p, 7.6, -1.05, Math.PI, 1.4, y, M.beigeFabric, M.sageFabric);
        nightstand(p, 6.55, 0.0, 0, y, q3.L);
        /* secretária de design e cadeira ergonómica */
        B(p, M.wood, 5.0, 7.0, y + 0.74, y + 0.78, -4.97, -4.3); B(p, M.black, 5.05, 5.1, y, y + 0.74, -4.9, -4.35); B(p, M.black, 6.9, 6.95, y, y + 0.74, -4.9, -4.35);
        var deskLed = ledMat(0xfff2dc); q3.deskLed = deskLed; deskLed.emissiveIntensity = 0;
        var arm = BC(p, M.black, 6.6, y + 1.05, -4.75, 0.02, 0.55, 0.02); arm.rotation.z = 0.3; CY(p, deskLed, 6.45, y + 1.3, -4.6, 0.08, 0.06, 0.08, 12);
        BC(p, M.blackGlass, 6.0, y + 1.05, -4.85, 0.6, 0.36, 0.02);
        var ch = grp(p); ch.position.set(6.0, y, -3.9); BC(ch, M.navyFabric, 0, 0.48, 0, 0.5, 0.08, 0.48); BC(ch, M.navyFabric, 0, 0.88, 0.22, 0.46, 0.62, 0.06); CY(ch, M.black, 0, 0.24, 0, 0.025, 0.025, 0.44, 8);
        for (var i = 0; i < 5; i++) { var leg = BC(ch, M.black, Math.cos(i * 1.256) * 0.17, 0.03, Math.sin(i * 1.256) * 0.17, 0.34, 0.03, 0.04); leg.rotation.y = -i * 1.256; }
        B(p, M.whiteGloss, 4.67, 5.25, y, C - 0.05, -4.9, -1.3);
        B(p, M.wood, 7.4, 8.9, y + 1.5, y + 1.53, -4.97, -4.75); B(p, M.wood, 7.4, 8.9, y + 1.9, y + 1.93, -4.97, -4.75);
        plant(p, 8.0, -4.86, 0.4, y + 1.53); CY(p, M.navyFabric, 8.5, y + 1.65, -4.86, 0.05, 0.05, 0.22, 8);
        rug(p, 7.2, -2.2, 2.0, 2.6, 0, M.rug); plant(p, 8.62, -2.75, 0.9, y, true);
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
        /* espreguiçadeiras junto à piscina */
        [-9.2, -7.6].forEach(function (x) { BC(p, M.white, x, y + 0.2, 12.55, 0.7, 0.1, 1.6); var back = BC(p, M.white, x, y + 0.45, 13.25, 0.7, 0.1, 0.6); back.rotation.x = -0.6; });
    })(jardim.after);
    jardim.poolLed = std({ color: 0x2aa7d0, emissive: 0x4fd8ff, emissiveIntensity: 0.0, transparent: true, opacity: 0.5 });
    var pl1 = B(site, jardim.poolLed, -10.2, -2.6, 0.146, 0.148, 8.15, 12.05, true); pl1.castShadow = false; pl1.userData.keep = true;
    ext.lights.push((function () { var l = new THREE.PointLight(0xffcf8f, 0, 9, 2); l.position.set(-7.8, 2.4, 6.6); site.add(l); return l; })());
    ext.lights.push((function () { var l = new THREE.PointLight(0xffd59a, 0, 8, 2); l.position.set(6.8, 2.6, 6.8); site.add(l); return l; })());

    /* ═════════════════ TEXTOS DAS DIVISÕES (editáveis no painel: Casa 3D) ═════════════════
       t título · d descrição · w trabalhos EAJ · f acabamentos · m materiais · e equipamentos · x tecnologia inteligente */
    var info = {
        sala: { t: 'Sala principal', d: 'Sala em pé-direito duplo, aberta para o jardim, com lareira linear, parede de TV em ripado de carvalho e a escadaria em vista.', w: ['Pladur e tetos', 'Eletricidade', 'Carpintaria', 'Pintura'], f: ['Pavimento em carvalho natural', 'Paredes em tinta mate acetinada', 'Sanca com LED indireto'], m: ['Carvalho', 'Mármore Calacatta', 'Latão escovado', 'Linho'], e: ['TV OLED de 77"', 'Lareira linear', 'Som integrado no teto', 'Ar condicionado'], x: ['Iluminação regulável', 'Cortinas motorizadas', 'Climatização por divisão'] },
        cozinha: { t: 'Cozinha gourmet', d: 'Cozinha equipada com ilha central de quatro metros em pedra, armários até ao teto em verde-salva e eletrodomésticos de encastrar.', w: ['Canalização', 'Eletricidade', 'Carpintaria', 'Revestimentos'], f: ['Armários lacados verde-salva', 'Superiores brancos em alto brilho', 'Tampo e ilha em mármore'], m: ['Mármore', 'Carvalho', 'Aço inox', 'Latão'], e: ['Frigorífico americano inteligente', 'Forno multifunções e micro-ondas', 'Placa de indução', 'Exaustor integrado', 'Máquina de lavar loiça', 'Máquina de café automática', 'Torneira inteligente'], x: ['LED sob os armários', 'Gavetas com abertura automática', 'Frigorífico com ecrã'] },
        suite: { t: 'Suíte principal', d: 'Quarto principal com cama king-size, cabeceira estofada, roupeiro embutido espelhado e acesso direto à casa de banho privativa.', w: ['Carpintaria', 'Pladur', 'Eletricidade', 'Pintura'], f: ['Pavimento em madeira premium', 'Cabeceira estofada em linho', 'Iluminação indireta'], m: ['Carvalho', 'Linho', 'Espelho bronze', 'Latão'], e: ['Cama king-size', 'Roupeiro embutido', 'TV de 65"', 'Ar condicionado'], x: ['Cortinas motorizadas', 'Cenários de luz', 'Climatização'] },
        banhosuite: { t: 'Casa de banho da suíte', d: 'Casa de banho privativa em mármore, com duche walk-in, chuveiro de teto, bancada dupla e espelhos com luz.', w: ['Canalização', 'Revestimentos', 'Eletricidade', 'Impermeabilização'], f: ['Revestimento integral em mármore', 'Nicho embutido iluminado', 'Base de duche em pedra'], m: ['Mármore', 'Carvalho', 'Vidro temperado', 'Preto mate'], e: ['Duche walk-in com chuva', 'Chuveiro de mão', 'Bancada dupla com dois lavatórios', 'Sanita suspensa', 'Toalheiro aquecido'], x: ['Espelhos LED', 'Ventilação inteligente', 'Iluminação ambiente'] },
        quarto2: { t: 'Segundo quarto', d: 'Quarto de casal com roupeiro embutido, televisão e acesso ao terraço sobre a garagem.', w: ['Carpintaria', 'Pintura', 'Eletricidade'], f: ['Pavimento em madeira', 'Paredes em tinta mate', 'Cabeceira estofada'], m: ['Carvalho', 'Algodão', 'Linho'], e: ['Cama de casal', 'Roupeiro embutido', 'TV', 'Ar condicionado'], x: ['Iluminação inteligente', 'Cortinas motorizadas'] },
        quarto3: { t: 'Terceiro quarto', d: 'Quarto com secretária de design e cadeira ergonómica, ideal para estudar ou trabalhar em casa.', w: ['Carpintaria', 'Pintura', 'Eletricidade'], f: ['Pavimento em madeira', 'Prateleiras em carvalho', 'Estore de rolo'], m: ['Carvalho', 'Tecido técnico', 'Aço preto'], e: ['Cama', 'Roupeiro', 'Secretária', 'Cadeira ergonómica'], x: ['Iluminação inteligente', 'Estores automáticos'] },
        banho: { t: 'Casa de banho social', d: 'Casa de banho completa no piso térreo, com duche moderno, móvel suspenso em verde e espelho em arco.', w: ['Canalização', 'Revestimentos', 'Eletricidade'], f: ['Revestimento em pedra e mármore', 'Torneiras em preto mate', 'Apliques em latão'], m: ['Mármore', 'Porcelânico', 'Latão'], e: ['Duche com resguardo', 'Móvel suspenso', 'Sanita suspensa'], x: ['Iluminação automática', 'Espelho com luz'] },
        escada: { t: 'Escadaria', d: 'Escadaria em degraus flutuantes de carvalho, guarda em vidro temperado e LED embutido em cada degrau, à vista de toda a sala.', w: ['Serralharia', 'Carpintaria', 'Eletricidade'], f: ['Degraus flutuantes em carvalho', 'Guarda em vidro temperado', 'Corrimão em latão'], m: ['Carvalho maciço', 'Vidro temperado', 'Latão'], e: ['Suspensão de esferas de luz'], x: ['LED nos degraus com sensor'] },
        jardim: { t: 'Exterior e jardim', d: 'Jardim paisagístico com piscina, deck em madeira, lounge com luzes de fios e caminhos em pedra até à entrada.', w: ['Paisagismo', 'Carpintaria exterior', 'Eletricidade', 'Pavimentos'], f: ['Deck em madeira tropical', 'Caminhos em pedra', 'Relvado natural'], m: ['Madeira tropical', 'Pedra calcária', 'Vidro'], e: ['Piscina', 'Lounge exterior', 'Espreguiçadeiras'], x: ['Iluminação exterior', 'Luz da piscina'] }
    };
    window.__eajRoomInfo = info;
    function roomInfo(k) {
        var d = info[k] || {}, o = ((window.__eajCMS && window.__eajCMS.rooms) || {})[k] || {}, r = {};
        ['t', 'd', 'w', 'f', 'm', 'e', 'x'].forEach(function (f) { r[f] = (o[f] && (Array.isArray(o[f]) ? o[f].length : String(o[f]).trim())) ? o[f] : d[f]; });
        return r;
    }

    /* juntar malhas estáticas (menos chamadas de desenho) */
    [site, trees, pool, garage, W0, W1, slab1, roof, ground, upper].forEach(function (g) { try { mergeGroup(g); } catch (e) {} });
    ROOM_ORDER.forEach(function (k) { var r = ROOMS[k]; [r.after, r.before].forEach(function (g) { try { mergeGroup(g); } catch (e) {} }); });

    /* ═════════════════ ESTADO, CÂMARA E VISTAS ═════════════════ */
    var ui = stage.querySelector('.m-ui'), hots = stage.querySelector('.m-hots'), panel = stage.querySelector('.m-panel');
    var S = { mode: 'hero', view: 'ext', floor: 0, room: null, night: false, ext: true, size: { w: 1, h: 1 }, drag: null, keys: {}, open: false };
    var cur = { pos: V3(0, 10, 40), tgt: V3(1, 2.4, 0.5), fov: 30 };
    var orbit = { az: -0.38, pol: 1.22, r: 42, tgt: V3(1.2, 2.6, 0.6) };
    var fp = { pos: V3(), yaw: 0, pitch: 0, room: null };
    var tween = null, hero = { mx: 0, my: 0, t: 0 }, viewOffY = 0;

    /* enquadramento: caixa da casa dentro de uma zona do ecrã */
    var HOUSE_BOX = [V3(-12.5, 0, -6), V3(15.5, 7.2, 8.5)];
    function corners(b) { var o = []; [b[0].x, b[1].x].forEach(function (x) { [b[0].y, b[1].y].forEach(function (y) { [b[0].z, b[1].z].forEach(function (z) { o.push(V3(x, y, z)); }); }); }); return o; }
    var HC = corners(HOUSE_BOX), HTGT = V3(1.5, 3.0, 1.2);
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
        var zone = heroZone(), az = -0.4 + hero.mx * 0.05, pol = 1.42 + hero.my * 0.012;
        camera.fov = 30;
        var narrow = S.size.w < 700, r = fitR(az, pol, narrow ? { w: zone.w * 0.98, h: zone.h * 1.1 } : zone, 0.98);
        var o = { tgt: HTGT.clone(), az: az, pol: pol, r: r * 0.92 };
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
    function extOrbitDefault() { var zone = { w: S.size.w, h: S.size.h * 0.86 }; return { az: -0.42, pol: 1.2, r: fitR(-0.42, 1.2, zone, 0.92), tgt: HTGT.clone() }; }

    function setView(v, opts) {
        opts = opts || {};
        var prev = S.view; S.view = v;
        ui && ui.setAttribute('data-view', v);
        $$('[data-view]', ui).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === v)); });
        if (v === 'ext') {
            S.room = null; closePanel(true);
            var o = extOrbitDefault(); orbit.az = o.az; orbit.pol = o.pol; orbit.r = o.r; orbit.tgt.copy(o.tgt);
            var f = orbitFrame(orbit);
            if (prev === 'int' && fp.room) { var out = outsidePoint(ROOMS[fp.room]); goTo([out, f], 1800, visibility); }
            else goTo([f], 1300);
            visibility();
        } else if (v === 'top') {
            S.room = null;
            visibility();
            var fov = 32, tn = Math.tan(fov * Math.PI / 360), asp = S.size.w / S.size.h, d = Math.max(12 / tn, 16 / (tn * asp)) * (asp < 1 ? 1.02 : 1.08);
            goTo([{ pos: V3(1.4, d, 1.6), tgt: V3(1.4, 0, 1.2), fov: fov }], 1500);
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
    function enterRoom(k) {
        var r = ROOMS[k]; if (!r) return;
        S.view = 'int'; S.room = k; S.floor = r.floor;
        ui && ui.setAttribute('data-view', 'int');
        $$('[data-view]', ui).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === 'int')); });
        $$('[data-floor]', ui).forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-floor') === r.floor)); });
        visibility();
        var target = eyeFrame(r), frames;
        var wasInside = fp.room && cur.pos.distanceTo(V3(ROOMS[fp.room].eye[0], ROOMS[fp.room].eye[1], ROOMS[fp.room].eye[2])) < 6;
        if (wasInside && ROOMS[fp.room].floor === r.floor) frames = [target];
        else frames = [outsidePoint(r), target];
        fp.room = k;
        goTo(frames, frames.length > 1 ? 2400 : 1400, function () { fp.baseY = k === 'jardim' ? 0.12 : r.y; fp.pos.copy(target.pos); var d = target.tgt.clone().sub(target.pos); fp.yaw = Math.atan2(d.x, d.z); fp.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); fp.active = true; });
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
        [-9.75, -3.35, -4.75, 4.75, G], [-3.35, -2.15, 3.4, 4.75, G], [-2.2, -1.8, 3.65, 4.85, G],
        [-1.85, 4.85, -4.25, 4.8, G], [4.8, 5.2, 1.4, 2.3, G], [5.15, 8.85, -1.05, 4.8, G], [7.2, 7.9, -1.4, -0.95, G], [6.55, 8.85, -4.8, -1.3, G],
        [-6.2, -4.8, 4.7, 5.7, G], [6.3, 7.4, 4.7, 5.7, G],
        [-11.6, 13.6, 5.3, 12.2, 0.12],
        [-3.3, -2.1, -2.3, 3.45, 's'],
        [-3.35, -2.0, -5.0, -2.15, U], [-2.05, 4.55, -4.95, -3.85, U], [-1.9, -0.3, -3.9, -0.45, U], [-1.9, -0.3, -0.5, -0.25, U],
        [-1.25, 3.25, -0.3, 4.8, U], [2.05, 2.85, -0.6, -0.2, U], [0.55, 3.25, -3.65, -0.55, U], [3.5, 4.5, -3.9, 4.8, U],
        [4.4, 4.8, 0.6, 1.3, U], [4.75, 8.85, 0.35, 4.85, U], [4.4, 4.8, -0.9, -0.2, U], [4.75, 8.85, -4.85, 0.05, U],
        [8.8, 9.3, 0.9, 2.3, U], [9.25, 13.45, -5.0, 2.6, U]
    ];
    var OBST = [
        [-5.45, -4.35, -0.65, 2.65, G], [-7.25, -5.95, 0.35, 1.65, G], [-8.05, -7.15, 3.15, 4.05, G], [-8.05, -7.15, -2.05, -1.15, G],
        [-0.7, 3.5, -2.4, -0.55, G], [0.25, 2.95, 1.9, 4.3, G], [-10.3, -2.5, 7.95, 12.25, 0.12], [-10.0, -6.8, 5.4, 6.6, 0.12], [-8.9, -7.9, 6.75, 7.75, 0.12],
        [1.0, 3.4, 1.25, 3.4, U], [4.6, 6.9, 2.15, 4.05, U], [6.8, 8.45, -2.2, 0.2, U], [4.95, 7.05, -4.97, -4.2, U], [5.7, 6.3, -4.2, -3.6, U]
    ];
    function stairsY(z) { return G + clamp((3.42 - z) / 5.64, 0, 1) * (U - G); }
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
        if (x >= -3.32 && x <= -2.08 && z >= -2.3 && z <= 3.45 && y > G + 0.15 && y < U - 0.15) return 'escada';
        if (y < G - 0.1) return 'jardim';
        var f = y > U - 0.4 ? 1 : 0;
        for (var i = 0; i < ROOM_ORDER.length; i++) { var k = ROOM_ORDER[i], r = ROOMS[k], b = r.box; if (k === 'escada' || k === 'jardim' || r.floor !== f) continue; if (x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3]) return k; }
        return null;
    }
    function fpMove(dist) {
        if (fp.baseY == null) return;
        var nx = fp.pos.x + Math.sin(fp.yaw) * dist, nz = fp.pos.z + Math.cos(fp.yaw) * dist;
        var y = walkY(nx, nz, fp.baseY);
        if (y === null) { y = walkY(nx, fp.pos.z, fp.baseY); if (y !== null) nz = fp.pos.z; else { y = walkY(fp.pos.x, nz, fp.baseY); if (y !== null) nx = fp.pos.x; else return; } }
        fp.pos.x = nx; fp.pos.z = nz; fp.baseY = y; fp.pos.y = lerp(fp.pos.y, y + 1.62, 0.35);
        var k = roomAt(nx, nz, y);
        if (k && k !== S.room) {
            S.room = k; fp.room = k; S.floor = ROOMS[k].floor;
            $$('[data-go]', ui).forEach(function (b) { b.setAttribute('aria-current', String(b.getAttribute('data-go') === k)); });
            if (!panel.hidden) openPanel(k);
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
    function setBlinds(r, closed) { r.on.persianas = closed; r.bTarget = closed ? 1 : 0; r.bT = r.bT || 0; request(); }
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
        var base = S.night ? 0.06 : 1;
        sun.intensity = 1.9 * base * k; hemi.intensity = (S.night ? 0.06 : 0.45) * k; fill.intensity = 0.35 * base * k;
    }
    function setExt(on) {
        S.ext = on;
        var f = extLed.emissiveIntensity, t = on ? 1.8 : 0;
        animate(500, function (k) { extLed.emissiveIntensity = lerp(f, t, k); ext.lights.forEach(function (l) { l.intensity = lerp(l.intensity, on ? (S.night ? 1.6 : 0.5) : 0, k); }); jardim.poolLed.emissiveIntensity = lerp(jardim.poolLed.emissiveIntensity, on ? (S.night ? 1.4 : 0.35) : 0, k); });
    }
    function setNight(on) {
        S.night = on; stage.classList.toggle('is-night', on);
        renderer.toneMappingExposure = on ? 1.25 : 1.0;
        daylight();
        ROOM_ORDER.forEach(function (k) { var r = ROOMS[k]; if (r.light && r.on.luz) r.light.intensity = (r.lightMax || 1) * (on ? 1.4 : 1); });
        setExt(S.ext);
        request();
    }

    /* dispositivos próprios de cada divisão */
    var promoC = document.createElement('canvas'); promoC.width = 960; promoC.height = 540;
    var promoT = new THREE.CanvasTexture(promoC); promoT.encoding = THREE.sRGBEncoding;
    var promoMat = new THREE.MeshBasicMaterial({ map: promoT, toneMapped: false });
    var flameLight = new THREE.PointLight(0xff9a4a, 0, 6, 2); flameLight.position.set(-9.2, G + 0.8, 1.0); ground.add(flameLight);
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
        var on = live.hob, hood = live.hood, p = vapour.pts.geometry.attributes.position, any = false, P = coz.panAt, top = G + 1.3, hx = 2.22, hz = P.z - 0.12;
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
    function ac() { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; if (!actx) actx = new C(); if (actx.state === 'suspended') actx.resume(); return actx; }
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
    var DEV = {
        sala: [{ k: 'tv', label: 'Televisão', icon: 'i-tv' }, { k: 'fire', label: 'Lareira', icon: 'i-flame' }],
        cozinha: [{ k: 'fridge', label: 'Abrir frigorífico', icon: 'i-fridge' }, { k: 'ice', label: 'Gelo e água fresca', icon: 'i-snow' }, { k: 'hob', label: 'Placa de indução', icon: 'i-flame' }, { k: 'hood', label: 'Exaustor', icon: 'i-fan' }, { k: 'cafe', label: 'Máquina de café', icon: 'i-cup' }, { k: 'oven', label: 'Forno', icon: 'i-flame' }],
        suite: [{ k: 'tv', label: 'Televisão', icon: 'i-tv' }],
        banhosuite: [{ k: 'shower', label: 'Duche de chuva', icon: 'i-shower' }, { k: 'mirror', label: 'Espelhos LED', icon: 'i-bulb' }],
        quarto2: [{ k: 'tv', label: 'Televisão', icon: 'i-tv' }],
        quarto3: [{ k: 'desk', label: 'Candeeiro da secretária', icon: 'i-bulb' }],
        banho: [{ k: 'shower', label: 'Duche', icon: 'i-shower' }],
        escada: [],
        jardim: [{ k: 'pool', label: 'Luz da piscina', icon: 'i-bulb' }]
    };
    function setDev(r, k, on) {
        r.sw[k] = on;
        if (k === 'tv') {
            live.tv[r.key] = on; r.tv.screen.material = on ? promoMat : M.blackGlass;
            if (r.key === 'sala' && window.EAJPromo) { window.EAJPromo.music(on); window.EAJPromo.narrate(on); }
            if (on) live.tvStart = live.tvStart || performance.now();
        } else if (k === 'fire') { live.fire = on; sala.fire.mesh.visible = on; if (!on) flameLight.intensity = 0; }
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
        else if (k === 'pool') { animate(500, function (e) { jardim.poolLed.emissiveIntensity = on ? 1.4 * e : 1.4 * (1 - e); }); }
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
        b.innerHTML = '<i></i><span>' + esc(roomInfo(k).t) + '</span>';
        b.addEventListener('click', function () { if (S.view === 'top' || S.view === 'ext') { openPanel(k); } });
        hots && hots.appendChild(b); hotEls[k] = b;
    });
    var proj = V3();
    function updateHots() {
        if (!hots) return;
        var show = S.open && (S.view === 'ext' || S.view === 'top');
        hots.hidden = !show; if (!show) return;
        ROOM_ORDER.forEach(function (k) {
            var r = ROOMS[k], el = hotEls[k];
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
    function thumb(k) {
        if (thumbs[k + ROOMS[k].phase]) return thumbs[k + ROOMS[k].phase];
        try {
            var r = ROOMS[k], w = 480, h = 300, rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }); rt.texture.encoding = THREE.sRGBEncoding;
            var cam = new THREE.PerspectiveCamera(62, w / h, 0.05, 200), f = eyeFrame(r);
            cam.position.copy(f.pos); cam.lookAt(f.tgt);
            var rv = roof.visible, uv = upper.visible; roof.visible = true; upper.visible = true;
            var bg = scene.background; scene.background = new THREE.Color(S.night ? 0x10202e : 0xd7e6ef); renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null); scene.background = bg;
            roof.visible = rv; upper.visible = uv;
            var px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); rt.dispose();
            var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'), id = g.createImageData(w, h);
            for (var y = 0; y < h; y++) id.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
            g.putImageData(id, 0, 0);
            return (thumbs[k + r.phase] = c.toDataURL('image/jpeg', 0.82));
        } catch (e) { return ''; }
    }

    function list(title, arr) { return arr && arr.length ? '<div class="mp-list"><h4>' + esc(title) + '</h4><ul>' + arr.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : ''; }
    function switchBtn(k, label, icon, on, extra) { return '<button type="button" class="m-sw' + (on ? ' is-on' : '') + '" data-sw="' + k + '" aria-pressed="' + on + '"' + (extra || '') + '>' + ico(icon) + '<span>' + esc(label) + '</span><b class="m-sw-track"><i></i></b></button>'; }
    function openPanel(k) {
        if (!panel) return;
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
        panel.innerHTML =
            '<div class="mp-head"><div class="mp-phase" role="group" aria-label="Comparar antes e depois"><button type="button" data-ph="antes" aria-pressed="' + (r.phase === 'antes') + '">Antes</button><button type="button" data-ph="depois" aria-pressed="' + (r.phase === 'depois') + '">Depois</button></div>' +
            '<button type="button" class="mp-x" data-mp-close aria-label="Fechar painel">' + ico('i-close') + '</button></div>' +
            '<h3>' + esc(d.t) + '</h3>' +
            '<figure class="mp-thumb"><img alt="Visualização 3D: ' + esc(d.t) + '" src="' + thumb(k) + '" /></figure>' +
            '<p class="mp-desc">' + esc(d.d) + '</p>' +
            (sw || remote ? '<div class="mp-sws" role="group" aria-label="Controlos da casa inteligente">' + sw + clima + remote + '</div>' : '') +
            '<div class="mp-lists">' + list('Acabamentos', d.f) + list('Materiais', d.m) + list('Equipamentos', d.e) + list('Tecnologia inteligente', d.x) + list('Trabalhos da EAJ', d.w) + '</div>' +
            '<div class="mp-actions">' + (inside ? '<button type="button" class="m-btn m-btn-ghost" data-view-btn="ext">' + ico('i-arrow-left') + 'Ver a casa por fora</button>' : '<button type="button" class="m-btn m-btn-gold" data-enter="' + k + '">Entrar na divisão</button>') +
            '<a class="m-btn m-btn-line" href="#contacto" data-m-quote>Pedir orçamento</a></div>';
        panel.hidden = false; stage.classList.add('panel-open');
        measurePanel(); setTimeout(measurePanel, 400);
        updateHots(); request();
    }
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
        if (S.panelRoom) openPanel(S.panelRoom);
    }
    ui && ui.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b || panel.contains(b)) return;
        if (b.hasAttribute('data-view')) { var v = b.getAttribute('data-view'); if (v === 'int') enterRoom(S.room || fp.room || 'sala'); else setView(v); }
        else if (b.hasAttribute('data-floor')) { S.floor = +b.getAttribute('data-floor'); $$('[data-floor]', ui).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); if (S.view !== 'top') setView('top'); else { visibility(); updateHots(); request(); } }
        else if (b.hasAttribute('data-go')) { enterRoom(b.getAttribute('data-go')); ui.classList.remove('sheet-rooms', 'sheet-smart'); }
        else if (b.hasAttribute('data-smart')) { var on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('is-on', on); smart(b.getAttribute('data-smart'), on); }
        else if (b.hasAttribute('data-sheet')) { var s = 'sheet-' + b.getAttribute('data-sheet'), had = ui.classList.contains(s); ui.classList.remove('sheet-rooms', 'sheet-smart'); if (!had) ui.classList.add(s); }
        else if (b.hasAttribute('data-m-close')) closeExplorer();
    });
    /* botões de movimento (toque) */
    var padTimer = null;
    $$('[data-move]', ui).forEach(function (b) {
        function start(e) { e.preventDefault(); var d = b.getAttribute('data-move'); S.keys['pad-' + d] = true; request(); }
        function stop() { Object.keys(S.keys).forEach(function (k) { if (k.indexOf('pad-') === 0) delete S.keys[k]; }); }
        b.addEventListener('pointerdown', start); b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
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
        request();
    }
    function closeExplorer() {
        if (!S.open) return;
        S.open = false; S.mode = 'hero';
        ROOM_ORDER.forEach(function (k) { var r = ROOMS[k]; DEV[k].forEach(function (d) { if (r.sw[d.k] && (d.k === 'tv' || d.k === 'shower')) setDev(r, d.k, false); }); });
        if (window.EAJPromo) window.EAJPromo.stopAll();
        fanSound(false);
        document.documentElement.classList.remove('mansion-open');
        stage.classList.remove('is-exploring', 'panel-open', 'is-top'); ui.hidden = true; closePanel(true);
        S.view = 'ext'; S.room = null; fp.room = null; fp.active = false; tween = null;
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
    function endPtr(e) {
        delete pointers[e.pointerId]; if (Object.keys(pointers).length < 2) pinch = null;
        if (S.drag && S.drag.moved < 6 && e.type === 'pointerup' && S.view === 'top') pickTop(e);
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
        if (k === 'escape') { e.preventDefault(); if (!panel.hidden && S.view !== 'int') closePanel(); else if (S.view === 'int' || S.view === 'top') setView('ext'); else closeExplorer(); return; }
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
    var raf = 0, last = 0, heroVisible = true;
    function request() { if (!raf) raf = requestAnimationFrame(frame); }
    function frame(now) {
        raf = 0;
        var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
        var busy = false;
        if (S.mode === 'hero') { heroCam(); if (!reduce && heroVisible) { hero.t += dt; busy = Math.abs(hero.mx - (hero.tmx || 0)) > 0.002; hero.mx += ((hero.tmx || 0) - hero.mx) * 0.06; hero.my += ((hero.tmy || 0) - hero.my) * 0.06; } }
        else { busy = stepTween(now) || busy; if (!tween) fpApply(); busy = keysStep(dt) || busy; if (!tween && S.view === 'int') fpApply(); }
        busy = blindsStep(dt) || busy;
        /* animações */
        for (var i = anims.length - 1; i >= 0; i--) { var a = anims[i], k = clamp((now - a.t0) / a.dur, 0, 1); a.fn(ease(k)); if (k >= 1) { anims.splice(i, 1); a.done && a.done(); } else busy = true; }
        var t = now / 1000;
        if (Object.keys(live.tv).some(function (k) { return live.tv[k]; }) && window.EAJPromo) { window.EAJPromo.draw(promoC, (now - live.tvStart) / 1000); promoT.needsUpdate = true; busy = true; }
        if (live.fire) { drawFlame(t); flameLight.intensity = 0.9 + Math.sin(t * 13) * 0.15 + Math.sin(t * 7.3) * 0.12; busy = true; }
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
        renderer.render(scene, camera);
        if (!stage.classList.contains('is-ready')) { stage.classList.add('is-ready'); }
        updateHots();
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

    resize(); daylight(); request();
    window.__eajMansion = {
        open: openExplorer, close: closeExplorer, view: setView, enter: enterRoom, panel: openPanel,
        phase: function (k, ph) { setPhase(ROOMS[k], ph); }, smart: smart, dev: function (k, d, on) { setDev(ROOMS[k], d, on); },
        night: setNight, state: function () { return { view: S.view, room: S.room, floor: S.floor, open: S.open }; },
        render: function () { frame(performance.now()); }, rooms: ROOMS, info: info, _fp: fp, _move: fpMove
    };
})();
