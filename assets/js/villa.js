/* EAJ Remodelações — Hero «Casa Modelo»
   Imagens e voos pré-renderizados + visor 360° leve. Sem motor 3D.
   Estados: villas → chegada → piso 0 → piso 1, ligados por vídeos curtos nos dois sentidos. */
(function () {
    'use strict';
    var root = document.querySelector('[data-vx]'); if (!root) return;
    var P = 'assets/img/villa/', V = '?v=7';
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
    }
    function lightTo(v, ms) {
        return new Promise(function (ok) {
            var a = time, t0 = 0; if (Math.abs(a - v) < 1 || calm) { light(v); return ok(); }
            (function f(t) { t0 = t0 || t; var k = clamp(0, 1, (t - t0) / ms); light(a + (v - a) * k * (2 - k)); if (k < 1) requestAnimationFrame(f); else ok(); })(performance.now());
        });
    }

    /* ── obra ↔ concluído: uma linha que se arrasta, igual na fachada, nas plantas e nas divisões ── */
    var MODES = { obra: 100, comparar: 50, pronto: 0 }, mode = 'comparar', cut = 0, cutT = 0, cutR = 0;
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
    function go(s) {
        if (busy || s === state) return Promise.resolve();
        var a = ORDER.indexOf(state), b = ORDER.indexOf(s), steps = [], i; busy = true; menu(false); band(null);
        for (i = a; i < b; i++) steps.push([CLIP[i], ORDER[i + 1]]); for (i = a; i > b; i--) steps.push([CLIP[i - 1] + '-r', ORDER[i - 1]]);
        root.classList.add('is-moving'); mark(s); steps.forEach(function (x) { vid(x[0]); });
        var rate = steps.length > 1 ? 1.35 : 1, chain = Promise.all([lightTo(100, 450), cutTo(0, cut > 1 ? 450 : 0)]); root.classList.add('no-ov');
        steps.forEach(function (x) { chain = chain.then(function () { layout(x[1], calm ? 0 : 1700 / rate); still(x[1]); return play(x[0], rate); }); });
        return chain.then(function () {
            state = s; root.classList.remove('is-film'); layout(s, 0); hots(s); floorSel(s);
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
    var cv = $('canvas', modal), gl = null, U = {}, texs = {}, cur = null, yaw = 0, pit = 0, vy = 0, vp = 0, auto = true, raf = 0, drag = null, lastF = null, alive = 0, fov = 80, turn = null;
    var small = window.innerWidth < 820, rcut = 0, rT = null, W8 = {}, ON = {}, temp = 22, tv = null, tvN = 0, T0 = performance.now();
    var MOD = {
        l: ['Luzes', 'bulb', 1, 'Acesas', 'Apagadas'], i: ['Luz interior', 'home', 1, 'Acesa', 'Apagada'], x: ['Luz exterior', 'bulb', 1, 'Acesa', 'Apagada'], w: ['Luz da piscina', 'wave', 1, 'Acesa', 'Apagada'],
        b: ['Persianas', 'blinds', 0, 'Fechadas', 'Abertas'], tv: ['Televisão', 'tv', 0, 'Ligada', 'Desligada'], ac: ['Climatização', 'snow', 0, '', 'Desligada'], sh: ['Chuveiro', 'shower', 0, 'Aberto', 'Fechado'],
        t: ['Banheira', 'bath', 1, 'Cheia', 'Vazia'], f: ['Lareira', 'flame', 1, 'Acesa', 'Apagada']
    };
    var FS = 'precision highp float;varying vec2 q;uniform vec2 f;uniform float y,p,cut,T,ws,wt,wa,hot,wp,fk;uniform vec3 w;uniform vec3 md;uniform sampler2D t,o,a,b,c,m,v;uniform float wb;uniform vec3 to,tu,tw,ao,au,av,so,su,sv,po,pu,pv,bo,bu,bv;' +
        'float h(vec2 x){return fract(sin(dot(x,vec2(41.3,289.1)))*43758.5);}float n(vec2 x){vec2 i=floor(x),r=fract(x);r=r*r*(3.-2.*r);return mix(mix(h(i),h(i+vec2(1.,0.)),r.x),mix(h(i+vec2(0.,1.)),h(i+1.),r.x),r.y);}' +
        'vec3 pl(vec3 d,vec3 k,vec3 u,vec3 e){vec3 g=cross(u,e);float z=dot(d,g),s=dot(k,g)/(abs(z)<1e-5?1e-5:z);vec3 r=d*s-k;return vec3(dot(r,u)/dot(u,u),dot(r,e)/dot(e,e),s);}' +
        'float dn(float k,float la){return smoothstep(-.05,.05,la-mix(1.05,-1.05,k));}' +
        'void main(){vec3 d=normalize(vec3(q.x*f.x,q.y*f.y,1.));float C=cos(p),S=sin(p);d=vec3(d.x,d.y*C+d.z*S,d.z*C-d.y*S);float lo=atan(d.x,d.z)+y,la=asin(clamp(d.y,-1.,1.));vec3 D=vec3(sin(lo)*cos(la),cos(lo)*cos(la),sin(la));vec2 uv=vec2(fract(lo/6.2831853+.5),.5-la/1.88495559);' +
        'if((q.x*.5+.5)<cut){gl_FragColor=texture2D(o,uv);return;}vec3 P=vec3(9.);if(wp>0.){P=pl(D,po,pu,pv);if(P.z>0.&&abs(P.x)<1.&&abs(P.y)<1.){vec2 g=vec2(P.x*7.2,P.y*1.9)*2.2;uv+=vec2(n(g+T*.7)-.5,n(g.yx*1.3-T*.6)-.5)*.0035/max(1.,P.z*.45);}}' +
        'vec3 B=texture2D(t,uv).rgb,c0=B,e=vec3(.018),k=vec3(md.x>.5?dn(w.x,la):w.x,md.y>.5?dn(w.y,la):w.y,md.z>.5?dn(w.z,la):w.z);' +
        'if(w.x>0.)c0*=mix(vec3(1.),min((texture2D(a,uv).rgb+e)/(B+e),5.),k.x);if(w.y>0.)c0*=mix(vec3(1.),min((texture2D(b,uv).rgb+e)/(B+e),5.),k.y);if(w.z>0.||fk>0.){vec3 F=texture2D(c,uv).rgb;c0*=mix(vec3(1.),min((F+e)/(B+e),5.),k.z);if(fk>0.)c0+=max(B-F,0.)*(n(vec2(T*7.,lo*9.))-.45)*.55*(1.-w.z);}' +
        'if(wp>0.&&P.z>0.&&abs(P.x)<1.&&abs(P.y)<1.){vec2 g=vec2(P.x*7.2,P.y*1.9)*1.5;float r=1.-abs(n(g+vec2(T*.5,T*.3))-n(g*1.1-vec2(T*.4,-T*.35)))*7.;c0+=vec3(.55,.95,1.)*pow(max(r,0.),3.)*.16*wp/max(1.,P.z*.3);}' +
        'if(wt>0.){float M=texture2D(m,uv).r;vec3 r=pl(D,to,tu,tw);bool I=r.z>0.&&abs(r.x)<1.&&abs(r.y)<1.;vec3 A=(texture2D(v,vec2(.25,.5)).rgb+texture2D(v,vec2(.5,.5)).rgb+texture2D(v,vec2(.75,.4)).rgb)/3.;if(I)c0=mix(c0,texture2D(v,vec2(r.x*.5+.5,.5-r.y*.5)).rgb,smoothstep(.5,.8,M)*wt*step(abs(r.y),wt));else c0+=min(M,.3)*A*1.5*wt;}' +
        'if(wa>0.){vec3 r=pl(D,ao,au,av);float X=r.x/(1.+.35*r.y);if(r.z>0.&&r.y>0.&&r.y<1.&&abs(X)<1.){float s=n(vec2(X*16.+sin(r.y*5.+T)*.35,r.y*2.4-T*1.5))*n(vec2(X*7.,r.y*1.2-T*.8));c0+=mix(vec3(.62,.86,1.),vec3(1.,.66,.36),hot)*s*(1.-r.y)*smoothstep(0.,.06,r.y)*smoothstep(1.,.7,abs(X))*.85*wa;}}' +
        'if(ws>0.){vec3 r=pl(D,so,su,sv);if(r.z>0.&&abs(r.y)<1.){float X=r.x*mix(.62,1.,.5-r.y*.5);if(abs(r.x)<1.&&(1.-r.y)*.5<ws*1.02){float col=floor(X*26.),s=step(.42,h(vec2(col,3.)))*smoothstep(.5,.12,abs(fract(X*26.)-.5))*smoothstep(.25,.9,fract((r.y*.5)*(2.2+h(vec2(col,1.)))+T*(2.1+h(vec2(col,7.)))));c0+=vec3(.86,.94,1.)*s*.42;}float z=n(vec2(r.x*1.1+T*.12,r.y*1.6-T*.35))*n(vec2(r.x*2.3-T*.1,r.y*3.-T*.5));c0=mix(c0,vec3(.92,.88,.83),z*smoothstep(2.6,.2,abs(r.x))*smoothstep(1.,.4,abs(r.y))*.55*ws);}else if(r.z>0.){}}' +
        'if(wb>0.){vec3 r=pl(D,bo,bu,bv);if(r.z>0.&&abs(r.y)<1.){float X=(r.x+.12*sin(r.y*5.-T*9.))/(1.-.25*(.5-r.y*.5));if(abs(X)<1.)c0=mix(c0,vec3(.85,.93,.97)*(.62+.38*n(vec2(X*3.,r.y*3.+T*9.))),smoothstep(1.,.35,abs(X))*.72*wb);}}' +
        'gl_FragColor=vec4(c0,1.);}';
    function glInit() {
        if (gl !== null) return; gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }) || false; if (!gl) return;
        function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && window.console) console.warn('visor', gl.getShaderInfoLog(o)); return o; }
        var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 q;void main(){q=a;gl_Position=vec4(a,0.,1.);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
        gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); var L = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(L); gl.vertexAttribPointer(L, 2, gl.FLOAT, false, 0, 0);
        'f y p cut T ws wt wa hot wp fk w md to tu tw ao au av so su sv po pu pv wb bo bu bv t o a b c m v'.split(' ').forEach(function (n) { U[n] = gl.getUniformLocation(p, n); });
        ['t', 'o', 'a', 'b', 'c', 'm', 'v'].forEach(function (n, i) { gl.uniform1i(U[n], i); });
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
                e.t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, e.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); par4(); ok(true);
            }; im.src = P + name + (small && name.indexOf('mask') < 0 ? '-m' : '') + '.webp' + V;
        }); return e.p;
    }
    function bind(i, name) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, texs[name] && texs[name].t || gl.vazio); }
    function has(n) { return !!(texs[n] && texs[n].t); }
    function slots() { return (ROOMS[cur].v || '').split(''); }
    function goal(k) { var on = !!ON[k]; return MOD[k][2] ? (on ? 0 : 1) : (on ? 1 : 0); }
    function draw(dt) {
        var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(small ? 1.5 : 2, window.devicePixelRatio || 1); if (!w) return; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
        var hf = Math.tan((w / h < 1 ? 56 : fov) * Math.PI / 360), vf = hf * h / w, lim = .92 - Math.atan(vf); pit = clamp(-Math.max(0, lim), Math.max(0, lim), pit);
        Object.keys(ON).forEach(function (k) { var a = W8[k] || 0, b = goal(k); if ('lixwbtf'.indexOf(k) >= 0 && k.length === 1 && b && !has('v-' + cur + '-' + k)) return; var sp = (k === 'b' ? .00042 : k === 't' ? (b ? .0005 : .00019) : k === 'sh' ? .0016 : .0022) * (dt || 16); W8[k] = calm ? b : a < b ? Math.min(b, a + sp) : Math.max(b, a - sp); });
        if (gl && has('pano-' + cur)) {
            var s = slots(), qd = QUADS[cur] || {}, W = [0, 0, 0], M = [0, 0, 0]; bind(0, 'pano-' + cur); bind(1, 'obra-' + cur); s.forEach(function (k, i) { bind(2 + i, 'v-' + cur + '-' + k); W[i] = has('v-' + cur + '-' + k) ? W8[k] || 0 : 0; M[i] = k === 'b' ? 1 : 0; });
            gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.f, hf, vf); gl.uniform1f(U.y, yaw); gl.uniform1f(U.p, pit); gl.uniform1f(U.cut, has('obra-' + cur) ? rcut : 0); gl.uniform1f(U.T, ((performance.now() - T0) / 1000) % 600); gl.uniform3fv(U.w, W); gl.uniform3fv(U.md, M);
            function q3(a, b, c, Q) { if (Q) { gl.uniform3fv(U[a], Q[0]); gl.uniform3fv(U[b], Q[1]); gl.uniform3fv(U[c], Q[2]); } }
            q3('to', 'tu', 'tw', qd.tv); q3('ao', 'au', 'av', qd.ac); q3('so', 'su', 'sv', qd.sh); q3('po', 'pu', 'pv', qd.pool); q3('bo', 'bu', 'bv', qd.tap); gl.uniform1f(U.wb, qd.tap && ON.t ? smooth(.01, .06, W8.t || 0) : 0);
            gl.uniform1f(U.wa, qd.ac ? W8.ac || 0 : 0); gl.uniform1f(U.hot, smooth(21, 26, temp)); gl.uniform1f(U.ws, qd.sh ? W8.sh || 0 : 0); gl.uniform1f(U.wp, qd.pool ? 1 - .7 * (W8.w || 0) : 0); gl.uniform1f(U.fk, s[2] === 'f' && has('v-' + cur + '-f') && !calm ? 1 : 0);
            var tw = qd.tv && has('mask-' + cur) ? W8.tv || 0 : 0; gl.uniform1f(U.wt, tw);
            if (tw) { bind(5, 'mask-' + cur); gl.activeTexture(gl.TEXTURE6); if (!texs.tv) { texs.tv = { t: gl.createTexture() }; gl.bindTexture(gl.TEXTURE_2D, texs.tv.t); par4(); } gl.bindTexture(gl.TEXTURE_2D, texs.tv.t); if (tv && tv.readyState >= 2 && (tvN++ % 2 === 0)) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, tv); }
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        /* etiquetas das ferramentas acompanham a vista */
        var C = Math.cos(pit), S = Math.sin(pit); $$('.vx-work', modal).forEach(function (e) {
            var a = +e.dataset.y * Math.PI / 180 - yaw, b = +e.dataset.p * Math.PI / 180, x = Math.cos(b) * Math.sin(a), y = Math.sin(b), z = Math.cos(b) * Math.cos(a), Y = y * C - z * S, Zz = y * S + z * C, X = x / Zz / hf * .5 + .5, Q = .5 - Y / Zz / vf * .5, on = Zz > .1 && X > .02 && X < Math.min(.98, rcut - .015) && Q > .04 && Q < .9;
            e.classList.toggle('on', on); e.classList.toggle('l', X > .62 && w > 520); e.classList.toggle('c', w <= 520); if (w <= 520) e.lastChild.style.left = (clamp(8, w - 226, X * w - 109) - X * w + 13) + 'px'; if (on) e.style.transform = 'translate(' + (X * w).toFixed(1) + 'px,' + (Q * h).toFixed(1) + 'px)';
        });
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
        r.m.forEach(function (k) {
            var m = MOD[k], nm = k === 'b' && cur === 'garagem' ? 'Portão' : m[0], b = el('button', 'vx-m', '<svg class="ico"><use href="#vi-' + m[1] + '"/></svg><span>' + nm + '<small></small></span>'); b.type = 'button'; b.dataset.k = k; b.addEventListener('click', function () { flip(k); }); bar.appendChild(b);
            if (k === 'ac') { var s = el('span', 'vx-temp', '<button type="button" aria-label="Baixar temperatura">−</button><output></output><button type="button" aria-label="Subir temperatura">+</button>'), bs = $$('button', s); bs[0].addEventListener('click', function () { heat(-1); }); bs[1].addEventListener('click', function () { heat(1); }); bar.appendChild(s); }
        }); chipState();
    }
    function heat(d) { temp = clamp(16, 30, temp + d); if (!ON.ac) flip('ac'); chipState(); }
    function chipState() { $$('.vx-m', modal).forEach(function (b) { var k = b.dataset.k, on = !!ON[k], m = MOD[k]; b.setAttribute('aria-pressed', on ? 'true' : 'false'); $('small', b).textContent = k === 'ac' && on ? (temp >= 24 ? 'Aquecer' : 'Arrefecer') : on ? (k === 'b' && cur === 'garagem' ? 'Fechado' : m[3]) : (k === 'b' && cur === 'garagem' ? 'Aberto' : m[4]); }); var o = $('.vx-temp output', modal); if (o) { o.textContent = temp + '°'; o.parentNode.classList.toggle('on', !!ON.ac); o.parentNode.style.setProperty('--th', temp >= 24 ? '#ffb070' : '#9fd8ff'); } }
    function flip(k) {
        ON[k] = !ON[k]; if (k.length === 1) tex('v-' + cur + '-' + k);
        if (k === 'tv') { if (ON.tv) { tex('mask-' + cur); if (!tv) { tv = document.createElement('video'); tv.muted = tv.loop = tv.playsInline = true; tv.setAttribute('muted', ''); tv.setAttribute('playsinline', ''); tv.src = P + 'tv.mp4' + V; } var p = tv.play(); if (p) p.catch(function () { }); aim(QUADS[cur].tv[0]); } else if (tv) setTimeout(function () { if (!ON.tv) tv.pause(); }, 600); }
        if (k === 'ac' && ON.ac) aim(QUADS[cur].ac[0]); if (k === 'sh' && ON.sh) aim(QUADS[cur].sh[0]); if (ROOMS[cur].a && ROOMS[cur].a[k] != null) face([].concat(ROOMS[cur].a[k])[0], [].concat(ROOMS[cur].a[k])[1] || 0);
        chipState();
    }
    function face(y, p) { auto = false; vy = vp = 0; var a = y * Math.PI / 180, d = Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)); if (calm) { yaw += d; pit = p * Math.PI / 180; } else turn = { y: yaw, dy: d, p: pit, q: p * Math.PI / 180, k: 0 }; }
    function aim(o) { face(Math.atan2(o[0], o[1]) * 180 / Math.PI, clamp(-14, 14, Math.atan2(o[2], Math.hypot(o[0], o[1])) * 180 / Math.PI)); }
    function look(t, i) { face(t[2], clamp(-26, 20, t[3])); $$('.vx-work', modal).forEach(function (e, j) { e.classList.toggle('sel', i === j); }); $$('.vx-bar button', modal).forEach(function (e, j) { e.classList.toggle('sel', i === j); }); }
    function load(k) {
        glInit(); if (!gl) { cv.style.background = 'url(' + P + 't-' + k + '.webp' + V + ') center/cover'; return modal.classList.add('ready'); }
        Object.keys(texs).forEach(function (n) { if (n !== 'tv' && n.indexOf(k) < 0) { if (texs[n].t) gl.deleteTexture(texs[n].t); delete texs[n]; } });
        tex('pano-' + k).then(function () { if (cur !== k) return; draw(0); modal.classList.add('ready'); return tex('obra-' + k); }).then(function () { if (cur !== k) return; if (rcut === 0 && mode !== 'pronto') { rcut = 1; roomCut(MODES[mode] / 100, mode === 'obra' ? 0 : 1500); } if (!(navigator.connection && navigator.connection.saveData)) setTimeout(function () { if (cur === k && !modal.hidden) slots().forEach(function (q) { if (ROOMS[k].m.indexOf(q) >= 0) tex('v-' + k + '-' + q); }); }, 900); });
    }
    function open(k, from) {
        var r = ROOMS[k]; cur = k; lastF = from || lastF; yaw = r.h * Math.PI / 180; pit = 0; vy = vp = 0; auto = true; turn = rT = null; rcut = 0; showCut(); ON = {}; W8 = {}; if (tv) tv.pause(); modal.classList.remove('ready');
        r.m.forEach(function (q) { ON[q] = !!MOD[q][2]; W8[q] = 0; });
        $('.vx-ph', modal).src = P + 't-' + k + '.webp' + V; $('h2', modal).textContent = r.t; $('footer p', modal).textContent = r.s; $('.vx-bc', modal).textContent = 'Remodelação  ·  ' + (r.f === '0' ? 'Piso 0' : 'Piso 1') + '  ·  Divisão ' + pad(r.n);
        var tl = $('.vx-works', modal); tl.innerHTML = ''; (TOOLS[k] || []).forEach(function (t, i) { var b = el('button', 'vx-work', '<i></i><span><b>' + t[0] + '</b><small>' + t[1] + '</small></span>'); b.type = 'button'; b.dataset.y = t[2]; b.dataset.p = t[3]; b.addEventListener('click', function () { look(t, i); }); tl.appendChild(b); });
        markMode(); chips();
        if (modal.hidden) { modal.hidden = false; document.documentElement.classList.add('vx-lock'); void modal.offsetWidth; modal.classList.add('on'); alive = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); $('.vx-x', modal).focus({ preventScroll: true }); }
        load(k);
    }
    var rg = $('.vx-rgrip', modal); rg.addEventListener('pointerdown', function (e) { e.preventDefault(); rT = null; rg.setPointerCapture(e.pointerId); rg.classList.add('on'); auto = false; });
    rg.addEventListener('pointermove', function (e) { if (!rg.classList.contains('on')) return; var b = cv.getBoundingClientRect(); rcut = clamp(.03, .97, (e.clientX - b.left) / b.width); showCut(); if (mode !== 'comparar') { mode = 'comparar'; markMode(); chips(); } });
    ['pointerup', 'pointercancel'].forEach(function (n) { rg.addEventListener(n, function () { rg.classList.remove('on'); }); });
    function close() { if (modal.hidden || !modal.classList.contains('on')) return; modal.classList.remove('on'); if (tv) tv.pause(); document.documentElement.classList.remove('vx-lock'); setTimeout(function () { modal.hidden = true; if (lastF && lastF.isConnected) lastF.focus({ preventScroll: true }); if (touch && document.activeElement) document.activeElement.blur(); }, calm ? 0 : 420); }
    cv.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, t: e.timeStamp }; auto = false; turn = null; vy = vp = 0; try { cv.setPointerCapture(e.pointerId); } catch (_) { } modal.classList.add('grab'); });
    cv.addEventListener('pointermove', function (e) { if (!drag) return; var s = (cv.clientWidth / cv.clientHeight < 1 ? 56 : fov) * Math.PI / 180 / cv.clientWidth, dx = (e.clientX - drag.x) * s, dy = (e.clientY - drag.y) * s, dt = Math.max(8, e.timeStamp - drag.t); yaw -= dx; pit += dy; vy = vy * .5 - dx / dt * .5; vp = vp * .5 + dy / dt * .5; drag = { x: e.clientX, y: e.clientY, t: e.timeStamp }; });
    ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { drag = null; modal.classList.remove('grab'); }); });
    modal.addEventListener('click', function (e) { if (e.target === modal) close(); }); $('.vx-x', modal).addEventListener('click', close); $('a', modal).addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
        if (!modal.hidden) {
            if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft') { auto = false; vy = -.0011; } else if (e.key === 'ArrowRight') { auto = false; vy = .0011; }
            else if (e.key === 'Tab') { var f = $$('button, a', modal).filter(function (x) { return x.offsetParent && getComputedStyle(x).visibility !== 'hidden'; }), i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
        } else if (e.key === 'Escape') { if (mn.classList.contains('open')) menu(false); }
    });

    /* ── ligações e arranque ── */
    $$('[data-go]').forEach(function (b) { b.addEventListener('click', function () { go(b.dataset.go); }); });
    $('.vx-light input').addEventListener('input', function () { light(+this.value); }); $('.vx-sun').addEventListener('click', function () { lightTo(0, 1400); }); $('.vx-moon').addEventListener('click', function () { lightTo(100, 1400); });
    if (!touch && !calm) { var inn = $('.vx-in'), mx = 0, my = 0, ax = 0, ay = 0, on = false; root.addEventListener('pointermove', function (e) { mx = e.clientX / root.clientWidth - .5; my = e.clientY / root.clientHeight - .5; if (!on) { on = true; requestAnimationFrame(par); } }); var par = function () { ax += (mx - ax) * .06; ay += (my - ay) * .06; var q = state === 'chegada' && !busy ? 1 : 0; inn.style.transform = q ? 'translate3d(' + (-ax * 14).toFixed(2) + 'px,' + (-ay * 8).toFixed(2) + 'px,0) scale(1.014)' : ''; if (Math.abs(mx - ax) + Math.abs(my - ay) > .002) requestAnimationFrame(par); else on = false; }; }
    function top() { document.documentElement.classList.toggle('vx-top', window.scrollY < root.offsetHeight - 160); }
    window.addEventListener('scroll', top, { passive: true }); top();
    var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (!busy) { layout(state, 0); mark(state); if (state !== 'villas') setCut(edge(MODES[mode])); } }, 80); });
    light(100); state = calm ? 'chegada' : 'villas'; layout(state, 0); still(state); mark('chegada'); setCut(0); markMode(); root.classList.add('is-ready'); [root, modal].forEach(function (r) { $$('.vx-mode button', r).forEach(function (b) { b.addEventListener('click', function () { setMode(b.dataset.m); }); }); });
    if (calm) { hots(state); preload(); } else { state = 'villas'; go('chegada'); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!busy) mark(state); });
    window.__eajVilla = { go: go, open: open, close: close, light: light, get state() { return state; }, get busy() { return busy; } };
})();
