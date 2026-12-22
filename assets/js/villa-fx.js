/* EAJ — efeitos sonoros (sintetizados, sem ficheiros) e painel de cores para pintar as paredes */
(function () {
    'use strict';
    var ctx = null, out = null, noise = null, loops = {}, muted = false;
    try { muted = localStorage.getItem('eaj-som') === '0'; } catch (e) { }
    function ac() {
        if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
        var A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A();
        out = ctx.createGain(); out.gain.value = muted ? 0 : .9; out.connect(ctx.destination);
        noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); var d = noise.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        return ctx;
    }
    function env(g, t, a, peak, dur) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur); }
    function tone(f, dur, peak, type, at, to, dest) { var t = ctx.currentTime + (at || 0), o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); env(g, t, .006, peak, dur); o.connect(g); g.connect(dest || out); o.start(t); o.stop(t + dur + .05); }
    function burst(dur, peak, type, f, q, at, to, dest) { var t = ctx.currentTime + (at || 0), s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; fl.type = type; fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur); fl.Q.value = q || 1; env(g, t, Math.min(.05, dur / 4), peak, dur); s.connect(fl); fl.connect(g); g.connect(dest || out); s.start(t, Math.random()); s.stop(t + dur + .05); }
    var ONE = {
        click: function () { tone(1500, .05, .16, 'triangle'); tone(2400, .03, .07, 'sine', .012); },
        on: function () { burst(.04, .5, 'bandpass', 2600, 2); tone(190, .07, .25, 'square'); tone(880, .12, .08, 'sine', .04); },
        off: function () { burst(.04, .4, 'bandpass', 1700, 2); tone(150, .07, .2, 'square'); },
        door: function () { burst(1.3, .26, 'bandpass', 320, .8, 0, 900); tone(70, .2, .3, 'sine', 1.15); burst(.08, .35, 'lowpass', 500, 1, 1.18); },
        paint: function () { burst(.42, .3, 'bandpass', 900, .7, 0, 2600); burst(.3, .18, 'bandpass', 2400, .7, .22, 800); },
        beep: function () { tone(1320, .09, .14); tone(1760, .14, .14, 'sine', .11); },
        car: function () { tone(2100, .07, .14, 'square'); tone(2100, .09, .14, 'square', .13); burst(.9, .2, 'bandpass', 700, 6, .25, 1100); },
        gas: function () { for (var i = 0; i < 4; i++) burst(.02, .55, 'highpass', 3500, 1, i * .13); burst(.6, .3, 'lowpass', 500, 1, .5); },
        tv: function () { tone(523, .2, .1); tone(784, .35, .1, 'sine', .1); }
    };
    /* motor: persianas e portão, com o bater das réguas */
    function motor(dur) {
        var t = ctx.currentTime, o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(62, t); o.frequency.linearRampToValueAtTime(96, t + .25); o.frequency.setValueAtTime(96, t + dur - .3); o.frequency.linearRampToValueAtTime(55, t + dur);
        fl.type = 'lowpass'; fl.frequency.value = 620; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.13, t + .1); g.gain.setValueAtTime(.13, t + dur - .15); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(fl); fl.connect(g); g.connect(out); o.start(t); o.stop(t + dur);
        for (var x = .12; x < dur - .1; x += .11) burst(.035, .1 + Math.random() * .08, 'bandpass', 1300 + Math.random() * 900, 3, x);
        burst(.09, .5, 'lowpass', 380, 1, dur);
    }
    /* sons contínuos: água, chuveiro, lume, ar, placa, exaustor, carregador */
    var BED = { water: ['bandpass', 1500, .7, .2], shower: ['highpass', 1900, .5, .2], fire: ['lowpass', 320, .7, .34], air: ['lowpass', 620, .5, .16], boil: ['bandpass', 420, 2, .14], fan: ['lowpass', 900, .5, .24], charge: ['bandpass', 240, 9, .2] };
    function loop(name, on) {
        var L = loops[name]; if (!on) { if (!L) return; delete loops[name]; clearInterval(L.iv); L.g.gain.setTargetAtTime(0, ctx.currentTime, .15); L.s.stop(ctx.currentTime + .8); return; }
        if (L || !ac()) return; var p = BED[name], s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; fl.type = p[0]; fl.frequency.value = p[1]; fl.Q.value = p[2];
        g.gain.value = 0; g.gain.setTargetAtTime(p[3], ctx.currentTime, .25); s.connect(fl); fl.connect(g); g.connect(out); s.start();
        L = loops[name] = { s: s, g: g };
        if (name === 'fire') L.iv = setInterval(function () { if (Math.random() < .55) burst(.012 + Math.random() * .03, .1 + Math.random() * .35, 'bandpass', 1400 + Math.random() * 3200, 2, Math.random() * .08); }, 90);
        if (name === 'water' || name === 'boil') L.iv = setInterval(function () { var f = name === 'boil' ? 220 : 650; tone(f + Math.random() * f, .05, .035, 'sine', Math.random() * .05, f * 2.4); }, name === 'boil' ? 75 : 55);
        if (name === 'charge') L.iv = setInterval(function () { tone(98, 1.1, .06, 'sine', 0, 131); }, 1500);
    }
    window.EAJ_SFX = {
        play: function (n, a) { if (muted || !ac()) return; if (n === 'motor') motor(a || 2.3); else if (ONE[n]) ONE[n](); },
        loop: function (n, on) { if (on && muted) return; loop(n, on); },
        stop: function () { Object.keys(loops).forEach(function (n) { loop(n, false); }); },
        mute: function (m) { if (m == null) return muted; muted = m; try { localStorage.setItem('eaj-som', m ? '0' : '1'); } catch (e) { } if (out) out.gain.value = m ? 0 : .9; if (m) this.stop(); return muted; }
    };

    /* ── cores ── */
    var TRAD = [['Branco de cal', '#f3efe4'], ['Areia do Algarve', '#dcc39a'], ['Amarelo palha', '#ecd08a'], ['Ocre do Alentejo', '#d8982f'], ['Rosa velho de Sintra', '#cc8d83'], ['Rosa pombalino', '#e5a48e'], ['Terracota de telha', '#b55c3b'], ['Sangue de boi', '#842d24'],
        ['Azul anil alentejano', '#3565b0'], ['Azul azulejo', '#1d4479'], ['Azul céu de Lisboa', '#9cc4de'], ['Verde sálvia', '#93a083'], ['Verde garrafa', '#20503c'], ['Cortiça', '#a07750'], ['Granito do Porto', '#8f8b86'], ['Ardósia', '#3d3f42']];
    function rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    function hex(c) { return '#' + c.map(function (v) { return ('0' + Math.round(Math.max(0, Math.min(255, v))).toString(16)).slice(-2); }).join(''); }
    var store = {}; try { store = JSON.parse(localStorage.getItem('eaj-cores') || '{}'); } catch (e) { }
    function save() { try { localStorage.setItem('eaj-cores', JSON.stringify(store)); } catch (e) { } }
    window.EAJ_PAINT = {
        /* cria o botão e o painel dentro do visor; api = {room, apply} */
        mount: function (view, api) {
            var sel = TRAD[3][1], name = TRAD[3][0], all = false, A = TRAD[0][1], B = TRAD[9][1];
            var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'vx-paintbtn'; btn.innerHTML = '<i></i><span>Escolher a sua cor</span>';
            var p = document.createElement('div'); p.className = 'vx-paint'; p.hidden = true; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Cores para pintar');
            p.innerHTML = '<header><strong>Pintar a divisão</strong><button type="button" class="px" aria-label="Fechar cores">×</button></header><p class="hint">Escolha uma cor e toque numa parede.</p><h4>Cores tradicionais de Portugal</h4><div class="sw"></div><p class="nm"></p>' +
                '<h4>Misturador</h4><div class="mix"><label>Cor 1<input type="color" class="a"></label><input type="range" class="r" min="0" max="100" value="50" aria-label="Proporção da mistura"><label>Cor 2<input type="color" class="b"></label></div><div class="mix2"><label>Claridade<input type="range" class="l" min="-50" max="50" value="0"></label><output></output></div>' +
                '<label class="all"><input type="checkbox"> Manter a cor em todo o ambiente</label><div class="act"><button type="button" class="clr">Tirar a tinta</button><button type="button" class="ok">Ver a divisão</button></div>';
            view.appendChild(btn); view.appendChild(p);
            var q = function (s) { return p.querySelector(s); }, sw = q('.sw');
            function walls() { var k = api.room(); return (store[k] = store[k] || {}); }
            function push() { var w = walls(); api.apply([0, 1, 2, 3].map(function (i) { return w[i] ? rgb(w[i]) : null; })); btn.firstChild.style.background = sel; }
            function pick(c, n, quiet) { sel = c; name = n; q('.nm').textContent = n + ' · ' + c.toUpperCase(); q('.mix2 output').style.background = c; btn.firstChild.style.background = c; [].forEach.call(sw.children, function (b) { b.classList.toggle('on', b.dataset.c === c); }); if (all && !quiet) { var w = walls(); for (var i = 0; i < 4; i++) w[i] = c; save(); push(); EAJ_SFX.play('paint'); } }
            TRAD.forEach(function (t) { var b = document.createElement('button'); b.type = 'button'; b.dataset.c = t[1]; b.title = t[0]; b.setAttribute('aria-label', t[0]); b.style.background = t[1]; b.addEventListener('click', function () { EAJ_SFX.play('click'); A = t[1]; q('.a').value = A; pick(t[1], t[0]); }); sw.appendChild(b); });
            function mix() { var a = rgb(q('.a').value), b = rgb(q('.b').value), t = q('.r').value / 100, l = q('.l').value / 100, c = a.map(function (v, i) { var m = Math.sqrt(v * v * (1 - t) + b[i] * b[i] * t); return l > 0 ? m + (255 - m) * l : m * (1 + l); }); pick(hex(c), 'A sua mistura', true); }
            q('.a').value = A; q('.b').value = B;
            ['.a', '.b', '.r', '.l'].forEach(function (s) { q(s).addEventListener('input', mix); q(s).addEventListener('change', function () { EAJ_SFX.play('click'); if (all) pick(sel, name); }); });
            function show(o) { p.hidden = !o; view.classList.toggle('painting', o); if (o) push(); }
            btn.addEventListener('click', function () { EAJ_SFX.play('click'); show(p.hidden); });
            q('.px').addEventListener('click', function () { EAJ_SFX.play('click'); show(false); });
            q('.ok').addEventListener('click', function () { EAJ_SFX.play('click'); p.classList.add('mini'); });
            q('.hint').addEventListener('click', function () { p.classList.remove('mini'); });
            q('header strong').addEventListener('click', function () { p.classList.toggle('mini'); });
            q('.all input').addEventListener('change', function () { all = this.checked; EAJ_SFX.play('click'); if (all) pick(sel, name); });
            q('.clr').addEventListener('click', function () { EAJ_SFX.play('off'); store[api.room()] = {}; save(); push(); });
            pick(sel, name, true);
            return {
                open: function () { return !p.hidden; },
                reset: function (ok) { show(false); p.classList.remove('mini'); btn.hidden = !ok; push(); },
                wall: function (i) { var w = walls(); if (all) for (var j = 0; j < 4; j++) w[j] = sel; else w[i] = sel; save(); push(); EAJ_SFX.play('paint'); }
            };
        }
    };
})();
