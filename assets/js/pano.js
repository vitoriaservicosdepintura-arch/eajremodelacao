/* Vista realista 360°: fotografias renderizadas (Cycles) da casa, navegáveis a olhar à volta */
(function () {
    'use strict';
    var THREE = window.THREE; if (!THREE) return;
    var SHOTS = { sala: { name: 'Sala principal', day: 'assets/pano/sala-dia.jpg'} };
    var btn = document.querySelector('[data-real]'); if (!btn) return;
    var LON0 = 55, box, cv, r, scene, cam, mesh, lon = 0, lat = 0, fov = 78, drag = null, raf = 0, key = 'sala', night = false, loader = new THREE.TextureLoader();
    function build() {
        box = document.createElement('div'); box.className = 'pano'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Vista realista 360°');
        box.innerHTML = '<div class="pano-bar"><span class="pano-t"></span><span class="pano-sp"></span><button type="button" class="pano-b" data-n aria-pressed="false">Noite</button><button type="button" class="pano-b" data-x>Voltar ao 3D</button></div><div class="pano-hint">Arraste para olhar à volta · role para aproximar</div>';
        cv = document.createElement('canvas'); box.insertBefore(cv, box.firstChild); document.body.appendChild(box);
        try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { r = null; }
        r && r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); if (r) r.outputEncoding = THREE.sRGBEncoding;
        scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
        var g = new THREE.SphereGeometry(10, 64, 40); g.scale(-1, 1, 1);
        mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff })); scene.add(mesh);
        box.addEventListener('pointerdown', function (e) { if (e.target.closest('.pano-b')) return; drag = { x: e.clientX, y: e.clientY, lon: lon, lat: lat }; box.setPointerCapture(e.pointerId); box.style.cursor = 'grabbing'; });
        box.addEventListener('pointermove', function (e) { if (!drag) return; var k = fov / box.clientHeight; lon = drag.lon - (e.clientX - drag.x) * k; lat = Math.max(-85, Math.min(85, drag.lat + (e.clientY - drag.y) * k)); draw(); });
        box.addEventListener('pointerup', function () { drag = null; box.style.cursor = ''; });
        box.addEventListener('wheel', function (e) { e.preventDefault(); fov = Math.max(35, Math.min(100, fov + e.deltaY * 0.04)); draw(); }, { passive: false });
        box.querySelector('[data-x]').addEventListener('click', close);
        box.querySelector('[data-n]').addEventListener('click', function () { night = !night; this.setAttribute('aria-pressed', String(night)); this.textContent = night ? 'Dia' : 'Noite'; load(); });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && box.classList.contains('is-on')) close(); });
        window.addEventListener('resize', size);
    }
    function size() { if (!r) return; var w = box.clientWidth, h = box.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; draw(); }
    function draw() {
        if (!r) return; cam.fov = fov; cam.updateProjectionMatrix();
        var ph = THREE.MathUtils.degToRad(90 - lat), th = THREE.MathUtils.degToRad(lon);
        cam.lookAt(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)); r.render(scene, cam);
    }
    function load() {
        var s = SHOTS[key], url = night && s.night ? s.night : s.day; box.querySelector('.pano-t').textContent = s.name + ' · ' + (night ? 'noite' : 'dia');
        loader.load(url, function (t) { t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; if (mesh.material.map) mesh.material.map.dispose(); mesh.material.map = t; mesh.material.needsUpdate = true; draw(); });
    }
    function open() {
        if (!box) build(); if (!r) return;
        var st = window.__eajMansion && window.__eajMansion.state(); key = SHOTS[st && st.room] ? st.room : 'sala'; night = false;
        var nb = box.querySelector('[data-n]'); nb.setAttribute('aria-pressed', 'false'); nb.textContent = 'Noite'; nb.style.display = SHOTS[key].night ? '' : 'none';
        box.classList.add('is-on'); lon = LON0; lat = 0; fov = 78; size(); load();
    }
    function close() { box.classList.remove('is-on'); }
    btn.addEventListener('click', open);
})();
