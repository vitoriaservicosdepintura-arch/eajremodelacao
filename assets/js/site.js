/* EAJ Remodelações — comportamento da página */
(function () {
    'use strict';
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

    /* ── fotos em falta: fica a superfície lisa, sem ícone partido ── */
    $$('img').forEach(function (img) {
        var miss = function () { img.classList.add('media-missing'); };
        if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) miss();
        img.addEventListener('error', miss);
    });

    /* ── navegação ── */
    var nav = $('#nav');
    var menuBtn = $('#menu-btn');
    var sub = $('#sub-projetos');
    var subBtn = sub && sub.querySelector('button');
    var mobile = window.matchMedia('(max-width: 900px)');

    function setMenu(open) {
        nav.classList.toggle('is-open', open);
        menuBtn.setAttribute('aria-expanded', String(open));
        menuBtn.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
        document.body.style.overflow = open ? 'hidden' : '';
        if (!open) setSub(false);
    }
    function setSub(open) {
        sub.classList.toggle('is-open', open);
        subBtn.setAttribute('aria-expanded', String(open));
    }
    menuBtn.addEventListener('click', function () { setMenu(!nav.classList.contains('is-open')); });
    mobile.addEventListener('change', function () { setMenu(false); });

    var hoverOpened = false, closeT;
    subBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (hoverOpened) { hoverOpened = false; return; }
        setSub(!sub.classList.contains('is-open'));
    });
    sub.addEventListener('mouseenter', function () {
        if (!fine || mobile.matches) return;
        clearTimeout(closeT);
        if (!sub.classList.contains('is-open')) { setSub(true); hoverOpened = true; }
    });
    sub.addEventListener('mouseleave', function () {
        if (!fine || mobile.matches) return;
        hoverOpened = false;
        closeT = setTimeout(function () { setSub(false); }, 140);
    });
    document.addEventListener('click', function (e) { if (!sub.contains(e.target)) setSub(false); });
    document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        if (sub.classList.contains('is-open')) { setSub(false); subBtn.focus(); }
        if (nav.classList.contains('is-open')) { setMenu(false); menuBtn.focus(); }
        tone.classList.remove('is-open');
    });
    nav.addEventListener('click', function (e) {
        if (e.target.closest('a[href^="#"]')) { setSub(false); if (nav.classList.contains('is-open')) setMenu(false); }
    });

    /* secção ativa */
    var links = $$('.nav-links a[href^="#"]');
    var sections = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
    function spy() {
        var line = window.innerHeight * 0.4, cur = null;
        sections.forEach(function (s, i) {
            if (!s) return;
            var r = s.getBoundingClientRect();
            if (r.top <= line && r.bottom > line) cur = i;
        });
        links.forEach(function (a, i) {
            var on = i === cur && !a.closest('.menu-only');
            a.classList.toggle('is-active', on && !a.closest('.sub'));
        });
        sub.classList.toggle('has-active', cur !== null && !!links[cur] && !!links[cur].closest('.sub'));
    }

    /* ── scroll: barra sólida, dica do hero, linha do processo, voltar ao topo ── */
    var hero = $('.hero');
    var hint = $('.hint-track');
    var steps = $('#steps');
    var stepsLine = steps && steps.querySelector('.steps-line');
    var stepEls = steps ? $$('.step', steps) : [];
    var toTop = $('#to-top');
    var ticking = false;
    function onScroll() {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(function () {
            ticking = false;
            var y = window.scrollY;
            nav.classList.toggle('is-solid', y > 8);
            toTop.classList.toggle('is-on', y > window.innerHeight * 1.6);
            if (hero && hint) {
                var range = Math.max(1, hero.offsetHeight - window.innerHeight);
                hint.style.setProperty('--p', Math.min(1, Math.max(0, y / range)).toFixed(3));
            }
            if (steps) {
                var r = steps.getBoundingClientRect();
                var p = Math.min(1, Math.max(0, (window.innerHeight * 0.75 - r.top) / (r.height + window.innerHeight * 0.25)));
                if (stepsLine) stepsLine.style.setProperty('--p', p.toFixed(3));
                stepEls.forEach(function (el, i) { el.classList.toggle('is-done', p >= i / stepEls.length + 0.02); });
            }
            spy();
        });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();
    toTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); });

    /* ── entradas: subir, régua, talocha, ícones que se desenham ── */
    var revealables = $$('.rise, .trowel, .sec-label, [data-draw], .job');
    if ('IntersectionObserver' in window && !reduce) {
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) {
                if (!en.isIntersecting) return;
                en.target.classList.add('in');
                io.unobserve(en.target);
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -48px 0px' });
        revealables.forEach(function (el) { io.observe(el); });
    } else {
        revealables.forEach(function (el) { el.classList.add('in'); });
    }
    /* o hero entra logo ao abrir */
    $$('.hero .rise').forEach(function (el) { el.classList.add('in'); });

    /* ── cartões 3D: inclinam ligeiramente para o cursor ── */
    if (fine && !reduce) {
        $$('[data-tilt]').forEach(initTilt);
    }
    function initTilt(card) {
        if (!fine || reduce || card.__tilt) return;
        card.__tilt = true;
        {
            card.addEventListener('pointermove', function (e) {
                var r = card.getBoundingClientRect();
                var x = (e.clientX - r.left) / r.width - 0.5;
                var y = (e.clientY - r.top) / r.height - 0.5;
                card.style.setProperty('--ry', (x * 8).toFixed(2) + 'deg');
                card.style.setProperty('--rx', (-y * 6).toFixed(2) + 'deg');
            });
            card.addEventListener('pointerleave', function () {
                card.style.removeProperty('--rx');
                card.style.removeProperty('--ry');
            });
        }
    }

    /* ── ícones 3D: sequência de imagens que toca ao entrar e ao passar o rato ── */
    var icons = $$('.svc-icon');
    icons.forEach(function (el) {
        var name = el.getAttribute('data-icon');
        if (!el.classList.contains('is-custom')) el.style.backgroundImage = 'url("assets/icons/' + name + '.webp")';
    });
    function play(el) {
        if (reduce) return;
        el.classList.remove('is-playing');
        void el.offsetWidth;
        el.classList.add('is-playing');
    }
    icons.forEach(function (el) {
        var card = el.closest('.svc');
        card.addEventListener('mouseenter', function () { play(el); });
        card.addEventListener('focusin', function () { play(el); });
        el.addEventListener('animationend', function () {
            /* volta ao primeiro fotograma sem saltos: a sequência termina igual ao início */
            el.classList.remove('is-playing');
        });
    });
    if ('IntersectionObserver' in window && !reduce) {
        var iconIO = new IntersectionObserver(function (entries) {
            entries.forEach(function (en, k) {
                if (!en.isIntersecting) return;
                var i = icons.indexOf(en.target);
                setTimeout(function () { play(en.target); }, 250 + (i % 4) * 120);
                iconIO.unobserve(en.target);
            });
        }, { threshold: 0.6 });
        icons.forEach(function (el) { iconIO.observe(el); });
    }

    /* ── contadores ── */
    $$('[data-count]').forEach(function (el) {
        var to = parseInt(el.getAttribute('data-count'), 10);
        if (reduce || !to) return;
        var t0 = null;
        el.textContent = '0';
        function step(t) {
            if (!t0) t0 = t;
            var k = Math.min(1, (t - t0) / 1400);
            el.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3))));
            if (k < 1) requestAnimationFrame(step);
        }
        setTimeout(function () { requestAnimationFrame(step); }, 600);
    });

    /* ── antes e depois: varre ao entrar e depois arrasta-se ── */
    $$('[data-ba]').forEach(initBA);
    function initBA(box) {
        if (box.__ba) return;
        box.__ba = true;
        var pos = 100, dragging = false, touched = false;
        function set(p) {
            pos = Math.max(0, Math.min(100, p));
            box.style.setProperty('--pos', pos.toFixed(2) + '%');
            box.setAttribute('aria-valuenow', String(Math.round(pos)));
        }
        function fromX(x) { var r = box.getBoundingClientRect(); set((x - r.left) / r.width * 100); }
        box.addEventListener('pointerdown', function (e) { dragging = touched = true; box.setPointerCapture(e.pointerId); fromX(e.clientX); });
        box.addEventListener('pointermove', function (e) { if (dragging) fromX(e.clientX); });
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { box.addEventListener(n, function () { dragging = false; }); });
        box.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { touched = true; set(pos + (e.key === 'ArrowLeft' ? -5 : 5)); e.preventDefault(); }
        });
        set(reduce ? 50 : 100);
        if (reduce || !('IntersectionObserver' in window)) { set(50); return; }
        var obs = new IntersectionObserver(function (en) {
            if (!en[0].isIntersecting) return;
            obs.disconnect();
            /* mostra o depois a entrar, como uma demão, e para a meio */
            var t0 = null, from = 100, to = 50, dur = 1400;
            function anim(t) {
                if (touched) return;
                if (!t0) t0 = t;
                var k = Math.min(1, (t - t0) / dur);
                var e = 1 - Math.pow(1 - k, 3);
                set(from + (to - from) * e);
                if (k < 1) requestAnimationFrame(anim);
            }
            setTimeout(function () { requestAnimationFrame(anim); }, 250);
        }, { threshold: 0.55 });
        obs.observe(box);
    }
    /* cartões acrescentados no painel (cms.js) ganham o mesmo comportamento */
    window.EAJInit = function (root) {
        if (root.matches && root.matches('[data-tilt]')) initTilt(root);
        $$('[data-tilt]', root).forEach(initTilt);
        if (root.matches && root.matches('[data-ba]')) initBA(root);
        $$('[data-ba]', root).forEach(initBA);
        root.classList.add('in'); $$('.rise, .trowel, .ruler', root).forEach(function (el) { el.classList.add('in'); });
    };

    /* ── filtro dos concluídos ── */
    var filters = $$('.filter');
    filters.forEach(function (b) {
        b.addEventListener('click', function () {
            var f = b.getAttribute('data-filter');
            filters.forEach(function (o) { var on = o === b; o.classList.toggle('is-on', on); o.setAttribute('aria-pressed', String(on)); });
            $$('.done').forEach(function (c) {
                var show = f === 'all' || c.getAttribute('data-cat') === f;
                c.classList.toggle('is-hidden', !show);
                if (show) c.classList.add('in');
            });
        });
    });

    /* ── cor do site: um rolo pinta o ecrã com a nova cor ── */
    var tone = $('#tone');
    var toneBtn = tone.querySelector('.tone-btn');
    var swatches = $$('.swatch', tone);
    var TONES = { branco: '#ffffff', laranja: '#f5a66a', preto: '#0a0a0a', cinza: '#c5c8cd' };
    var painting = false;
    function currentTone() { return document.documentElement.getAttribute('data-tone') || 'branco'; }
    function toneColor(t) { return (window.__eajToneColors && window.__eajToneColors[t]) || TONES[t]; }
    function setTone(t, noSave) {
        if (t === 'branco') document.documentElement.removeAttribute('data-tone');
        else document.documentElement.setAttribute('data-tone', t);
        swatches.forEach(function (s) { s.classList.toggle('is-on', s.getAttribute('data-tone') === t); });
        if (!noSave) { try { localStorage.setItem('eaj-tone', t); } catch (e) {} }
        var meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', toneColor(t));
    }
    window.EAJSetTone = function (t, noSave) { if (TONES[t]) setTone(t, noSave); };
    function shade(hex, amt) {
        var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
        var f = function (c) { return Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt))); };
        return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
    }
    function rollerSVG(color) {
        var dark = shade(color, color === '#0a0a0a' ? 0.28 : -0.3);
        var light = shade(color, color === '#0a0a0a' ? 0.45 : 0.35);
        var dots = '';
        for (var i = 0; i < 150; i++) {
            var x = 6 + Math.random() * 188, y = -60 + Math.random() * 164;
            dots += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (0.7 + Math.random() * 1.3).toFixed(2) + '" fill="' + (i % 3 ? dark : light) + '" fill-opacity="' + (0.25 + Math.random() * 0.35).toFixed(2) + '"/>';
        }
        return '<svg viewBox="-10 -10 250 250" xmlns="http://www.w3.org/2000/svg"><defs>' +
            '<linearGradient id="rlShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.38"/><stop offset="0.3" stop-color="#fff" stop-opacity="0.08"/><stop offset="0.7" stop-color="#000" stop-opacity="0.08"/><stop offset="1" stop-color="#000" stop-opacity="0.34"/></linearGradient>' +
            '<linearGradient id="rlMetal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8d9298"/><stop offset="0.5" stop-color="#e3e6e9"/><stop offset="1" stop-color="#7d8288"/></linearGradient>' +
            '<linearGradient id="rlGrip" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1c1c1e"/><stop offset="0.45" stop-color="#4a4a4f"/><stop offset="1" stop-color="#161618"/></linearGradient>' +
            '<clipPath id="rlClip"><rect x="0" y="0" width="200" height="44" rx="9"/></clipPath></defs>' +
            /* armação metálica e cabo */
            '<path d="M196 22 H212 C220 22 223 29 223 38 V60 C223 72 215 79 202 81 L114 90 C105 91 100 97 100 106 V120" fill="none" stroke="#6f747a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<path d="M196 22 H212 C220 22 223 29 223 38 V60 C223 72 215 79 202 81 L114 90 C105 91 100 97 100 106 V120" fill="none" stroke="#d7dade" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="translate(-1 -1)"/>' +
            '<rect x="92" y="116" width="16" height="16" rx="3" fill="url(#rlMetal)"/>' +
            '<path d="M89 132 H111 L113 222 C113 230 87 230 87 222 Z" fill="url(#rlGrip)"/>' +
            '<path d="M90 150 H110 M90 160 H110 M90 170 H110 M90 180 H110 M90 190 H110" stroke="#000" stroke-opacity="0.35" stroke-width="2"/>' +
            '<circle cx="100" cy="216" r="3.5" fill="#0d0d0e"/>' +
            /* rolo com pelo e tinta */
            '<rect x="0" y="0" width="200" height="44" rx="9" fill="' + color + '"/>' +
            '<g clip-path="url(#rlClip)"><g class="rl-nap">' + dots + '</g></g>' +
            '<rect x="0" y="0" width="200" height="44" rx="9" fill="url(#rlShade)"/>' +
            '<rect x="0.5" y="0.5" width="199" height="43" rx="8.5" fill="none" stroke="' + dark + '" stroke-opacity="0.55"/>' +
            '<rect x="-4" y="4" width="7" height="36" rx="3" fill="' + dark + '"/><rect x="197" y="4" width="7" height="36" rx="3" fill="' + dark + '"/>' +
            '</svg>';
    }
    function paintTo(t) {
        if (painting || t === currentTone()) { tone.classList.remove('is-open'); return; }
        tone.classList.remove('is-open');
        toneBtn.setAttribute('aria-expanded', 'false');
        if (reduce) { setTone(t); return; }
        painting = true;
        var color = toneColor(t);
        var W = window.innerWidth, H = window.innerHeight;
        var layer = document.createElement('div');
        layer.className = 'paint-layer';
        layer.setAttribute('aria-hidden', 'true');
        var cv = document.createElement('canvas');
        cv.width = W; cv.height = H;
        var g = cv.getContext('2d');

        /* faixas verticais, como quem pinta uma parede: desce, sobe, desce… */
        var cols = W > H ? (W > 1300 ? 5 : 4) : 3, colW = W / cols, L = colW * 1.14, pad = L * 0.3;
        var roller = document.createElement('div');
        roller.className = 'paint-roller';
        roller.innerHTML = rollerSVG(color);
        var u = L / 200, size = 250 * u;
        roller.style.width = roller.style.height = size.toFixed(1) + 'px';
        roller.style.transformOrigin = (110 * u).toFixed(1) + 'px ' + (32 * u).toFixed(1) + 'px';
        var nap = roller.querySelector('.rl-nap');
        layer.appendChild(cv); layer.appendChild(roller);
        document.body.appendChild(layer);

        var pts = [];
        for (var i = 0; i < cols; i++) {
            var x = colW * (i + 0.5), down = i % 2 === 0;
            pts.push([x, down ? -pad : H + pad], [x, down ? H + pad : -pad]);
        }
        var segs = [], total = 0;
        for (var k = 1; k < pts.length; k++) {
            var len = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
            segs.push({ a: pts[k - 1], b: pts[k], len: len, at: total, v: pts[k][0] === pts[k - 1][0] });
            total += len;
        }
        function at(d) {
            for (var i = 0; i < segs.length; i++) {
                var s = segs[i];
                if (d <= s.at + s.len || i === segs.length - 1) {
                    var q = Math.min(1, Math.max(0, (d - s.at) / s.len));
                    return { x: s.a[0] + (s.b[0] - s.a[0]) * q, y: s.a[1] + (s.b[1] - s.a[1]) * q, v: s.v };
                }
            }
        }
        /* marcas do rolo: fios verticais de tom ligeiramente diferente e bordas mais carregadas */
        var isDark = color === '#0a0a0a';
        var streaks = [];
        for (var j = 0; j < 44; j++) {
            var off = (j / 43 - 0.5) * L * 0.97;
            var edge = Math.abs(off) / (L * 0.485);
            streaks.push({
                off: off, w: L / 60 + Math.random() * L / 70,
                col: shade(color, edge > 0.93 ? (isDark ? 0.07 : -0.045) : (Math.random() - 0.5) * (isDark ? 0.08 : 0.06)),
                amp: edge > 0.9 ? 0.4 + Math.random() * 0.8 : 0, freq: 0.015 + Math.random() * 0.02, ph: Math.random() * 6.3
            });
        }
        var speck = [shade(color, isDark ? 0.2 : -0.12), shade(color, isDark ? 0.3 : 0.18)];
        function paintTo_(y0, y1, x) {
            var top = Math.min(y0, y1), h = Math.abs(y1 - y0) + 1.5;
            g.fillStyle = color;
            g.fillRect(x - L * 0.47, top, L * 0.94, h);
            for (var n = 0; n < streaks.length; n++) {
                var sk = streaks[n], wv = Math.sin(top * sk.freq + sk.ph) * sk.amp;
                g.fillStyle = sk.col;
                g.fillRect(x + sk.off + wv - sk.w / 2, top, sk.w, h);
            }
            var cnt = Math.round(h * L / 2600);
            g.globalAlpha = 0.35;
            for (var m = 0; m < cnt; m++) {
                g.fillStyle = speck[m & 1];
                g.fillRect(x + (Math.random() - 0.5) * L * 0.92, top + Math.random() * h, 1.6, 1.6);
            }
            g.globalAlpha = 1;
        }
        var dur = cols * 480, t0 = null, lastD = 0, last;
        function frame(now) {
            if (!t0) t0 = now;
            var k = Math.min(1, (now - t0) / dur);
            var e = 0.5 - Math.cos(Math.PI * k) / 2;
            var d = e * total;
            var p = at(d);
            if (d > lastD) {
                var steps = Math.max(1, Math.ceil((d - lastD) / 8)), prev = at(lastD);
                for (var st = 1; st <= steps; st++) {
                    var cur = at(lastD + (d - lastD) * st / steps);
                    if (cur.v && prev.x === cur.x) paintTo_(prev.y, cur.y, cur.x);
                    prev = cur;
                }
            }
            lastD = d;
            var tilt = Math.sin(now / 260) * 1.6;
            roller.style.transform = 'translate(' + (p.x - 110 * u).toFixed(1) + 'px,' + (p.y - 32 * u).toFixed(1) + 'px) rotate(' + tilt.toFixed(2) + 'deg)';
            if (nap) nap.setAttribute('transform', 'translate(0 ' + ((d / u) % 44).toFixed(1) + ')');
            if (k < 1) { requestAnimationFrame(frame); return; }
            /* ecrã coberto: troca a cor por baixo e revela devagar */
            g.fillStyle = color; g.globalAlpha = 0.6; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
            setTone(t);
            setTimeout(function () {
                layer.classList.add('is-fading');
                setTimeout(function () { layer.remove(); painting = false; }, 950);
            }, 120);
        }
        requestAnimationFrame(frame);
    }
    var saved = currentTone();
    if (!TONES[saved]) { saved = 'branco'; setTone('branco'); }
    swatches.forEach(function (s) { s.classList.toggle('is-on', s.getAttribute('data-tone') === saved); });
    toneBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = !tone.classList.contains('is-open');
        tone.classList.toggle('is-open', open);
        toneBtn.setAttribute('aria-expanded', String(open));
    });
    swatches.forEach(function (s) { s.addEventListener('click', function () { paintTo(s.getAttribute('data-tone')); }); });
    document.addEventListener('click', function (e) { if (!tone.contains(e.target)) { tone.classList.remove('is-open'); toneBtn.setAttribute('aria-expanded', 'false'); } });

    /* botão "pedir orçamento" do painel da divisão: escolhe o tipo de obra no formulário */
    document.addEventListener('click', function (e) {
        var q = e.target.closest('[data-p="quote"]');
        if (!q) return;
        var sel = document.getElementById('f-serv');
        var v = q.getAttribute('data-service');
        if (sel && v) sel.value = v;
    });

    /* ── formulário: envia o pedido para o painel (/api/leads); sem servidor, abre o email ── */
    var form = $('#form');
    var formBtn = form.querySelector('button[type="submit"]');
    var formOk = $('#form-ok');
    var formBtnText = formBtn.textContent;

    /* fotografias do pedido: até 4, reduzidas no navegador antes de enviar */
    var photos = [], fotoInput = $('#f-fotos'), fotoList = $('#photo-list'), fotoAdd = $('#photo-add');
    function drawPhotos() {
        fotoList.innerHTML = '';
        photos.forEach(function (p, i) {
            var d = document.createElement('div'); d.className = 'photo';
            d.innerHTML = '<img alt="" src="' + p.url + '"><button type="button" aria-label="Remover fotografia">×</button>';
            d.querySelector('button').addEventListener('click', function () { URL.revokeObjectURL(p.url); photos.splice(i, 1); drawPhotos(); });
            fotoList.appendChild(d);
        });
        fotoAdd.hidden = photos.length >= 4;
    }
    function addPhotos(files) {
        Array.prototype.slice.call(files || []).filter(function (f) { return /^image\//.test(f.type); }).forEach(function (f) {
            if (photos.length < 4) photos.push({ file: f, url: URL.createObjectURL(f) });
        });
        drawPhotos();
    }
    if (fotoInput) {
        fotoAdd.addEventListener('click', function () { fotoInput.click(); });
        fotoInput.addEventListener('change', function () { addPhotos(fotoInput.files); fotoInput.value = ''; });
        var box = $('#photo-box');
        ['dragover', 'dragleave', 'drop'].forEach(function (ev) {
            box.addEventListener(ev, function (e) { e.preventDefault(); box.classList.toggle('is-drop', ev === 'dragover'); if (ev === 'drop') addPhotos(e.dataTransfer.files); });
        });
    }
    function shrink(file) {
        return new Promise(function (resolve) {
            var img = new Image(), url = URL.createObjectURL(file);
            img.onload = function () {
                var k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
                var c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
                resolve({ name: file.name, type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.8).split(',')[1] });
            };
            img.onerror = function () { URL.revokeObjectURL(url); resolve(null); };
            img.src = url;
        });
    }
    function mailtoFallback(d) {
        var to = (window.EAJCMS && window.EAJCMS.contacts().email) || 'geral@eajremodelacoes.com';
        var body = 'Nome: ' + d.nome + '\nTelefone: ' + d.telefone + '\nEmail: ' + (d.email || '-') + '\nTipo de obra: ' + d.servico + '\n\n' + d.mensagem;
        window.location.href = 'mailto:' + to + '?subject=' + encodeURIComponent('Pedido de orçamento — ' + d.servico) + '&body=' + encodeURIComponent(body);
        formOk.lastChild.nodeValue = 'O seu email abriu com o pedido preenchido. Só falta carregar em enviar.';
        formOk.classList.add('is-on');
    }
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        var d = {
            nome: form.nome.value.trim(), telefone: form.telefone.value.trim(), email: form.email.value.trim(),
            servico: form.servico.value || 'Por definir', mensagem: form.mensagem.value.trim(),
            website: form.website ? form.website.value : '', pagina: location.href
        };
        if (!d.nome) { form.nome.focus(); return; }
        if (!d.telefone) { form.telefone.focus(); return; }
        if (location.protocol === 'file:') { mailtoFallback(d); return; }
        formBtn.disabled = true;
        formOk.classList.remove('is-on', 'is-err');
        var fa = $('#form-analysis'); fa.hidden = true;
        var L = window.EAJ_LANG || 'pt';
        if (photos.length) formBtn.textContent = { en: 'Sending and analysing the photos…', es: 'Enviando y analizando las fotos…' }[L] || 'A enviar e a analisar as fotografias…';
        d.lang = L;
        Promise.all(photos.map(function (p) { return shrink(p.file); })).then(function (list) {
            d.fotos = list.filter(Boolean);
            return fetch('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) });
        })
            .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
            .then(function (res) {
                if (res && res.analise) { $('#fa-text').textContent = res.analise; fa.hidden = false; }
                photos.forEach(function (p) { URL.revokeObjectURL(p.url); }); photos = []; drawPhotos();
                form.reset();
                formOk.lastChild.nodeValue = 'Recebemos o seu pedido, ' + d.nome.split(' ')[0] + '. Vamos responder em até 24 horas.';
                formOk.classList.add('is-on');
            })
            .catch(function () { mailtoFallback(d); })
            .then(function () { formBtn.disabled = false; formBtn.textContent = formBtnText; });
    });
})();
