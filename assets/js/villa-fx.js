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
    /* motores: persiana (motor tubular e lâminas) e portão de garagem (corrente e painéis).
       O som dura exatamente o tempo do movimento e pode ser interrompido. */
    function hum(f, type, cut, g, dur, dest) {
        var t = ctx.currentTime, o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), a = ctx.createGain();
        o.type = type; o.frequency.setValueAtTime(f * .6, t); o.frequency.linearRampToValueAtTime(f, t + .18); o.frequency.setValueAtTime(f, t + Math.max(.2, dur - .12)); o.frequency.linearRampToValueAtTime(f * .65, t + dur);
        fl.type = 'lowpass'; fl.frequency.value = cut; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .08); a.gain.setValueAtTime(g, t + Math.max(.1, dur - .08)); a.gain.linearRampToValueAtTime(0, t + dur);
        o.connect(fl); fl.connect(a); a.connect(dest); o.start(t); o.stop(t + dur + .02);
    }
    function move(gate, o) {
        var d = Math.max(.25, o.d || 2.5), bus = ctx.createGain(); bus.connect(out);
        burst(.03, .35, 'bandpass', 2400, 3, 0, null, bus);
        if (gate) {
            hum(58, 'sawtooth', 340, .2, d, bus); hum(117, 'triangle', 700, .09, d, bus); hum(430, 'sine', 900, .018, d, bus);
            for (var x = .1; x < d - .08; x += .085 + Math.random() * .02) burst(.028, .09 + Math.random() * .07, 'bandpass', 700 + Math.random() * 500, 5, x, null, bus);
            var st = d / Math.max(1, Math.round(d / .66));
            for (var y = st * .6; y < d - .2; y += st) { burst(.14, .42, 'lowpass', 260, 1, y, null, bus); tone(312 + Math.random() * 30, .22, .035, 'sine', y + .01, null, bus); }
        } else {
            hum(102, 'triangle', 800, .13, d, bus); hum(204, 'sine', 900, .035, d, bus); hum(910, 'sine', 1200, .008, d, bus);
            var st2 = d / Math.max(4, Math.round(d / .062));
            for (var z = .08; z < d - .05; z += st2) { burst(.022, .2 + Math.random() * .12, 'bandpass', (o.down ? 1500 : 1900) + Math.random() * 500, 4, z, null, bus); tone(430 + Math.random() * 60, .028, .04, 'triangle', z, null, bus); }
        }
        if (o.down) { burst(.2, gate ? .9 : .55, 'lowpass', gate ? 210 : 420, 1, d - .02, null, bus); tone(gate ? 62 : 110, gate ? .4 : .2, .3, 'sine', d - .02, null, bus); burst(.05, .28, 'bandpass', 1400, 3, d + .1, null, bus); }
        else burst(.05, .35, 'bandpass', gate ? 600 : 1800, 3, d, null, bus);
        return { stop: function () { bus.gain.setTargetAtTime(0, ctx.currentTime, .04); setTimeout(function () { bus.disconnect(); }, 400); } };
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
        play: function (n, a) { if (muted || !ac()) return; if (n === 'shutter' || n === 'gate') return move(n === 'gate', a || {}); if (ONE[n]) ONE[n](); },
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
        /* botão e painel lateral; api = {room, apply, has(alvo)} */
        mount: function (view, api) {
            var cur = { walls: [TRAD[3][1], TRAD[3][0]], ceil: [TRAD[0][1], TRAD[0][0]] }, tab = 'walls', all = false, armed = false, B = TRAD[9][1], tm = null;
            var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'vx-paintbtn'; btn.setAttribute('aria-expanded', 'false');
            btn.innerHTML = '<i></i><b>Cores da casa</b><svg class="ico"><use href="#i-chevron"/></svg>';
            var p = document.createElement('aside'); p.className = 'vx-paint'; p.setAttribute('aria-label', 'Cores para pintar'); p.inert = true;
            p.innerHTML = '<header><strong>Cores da casa</strong><button type="button" class="px" aria-label="Fechar cores">×</button></header>' +
                '<div class="tabs" role="tablist"><button type="button" role="tab" data-t="walls">Paredes</button><button type="button" role="tab" data-t="ceil">Tetos</button></div><p class="hint"></p>' +
                '<h4>Cores tradicionais de Portugal</h4><div class="sw"></div><p class="nm"></p>' +
                '<button type="button" class="more" aria-expanded="false">Misturar cores</button><div class="mixer"><div class="mix"><label>Cor 1<input type="color" class="a"></label><input type="range" class="r" min="0" max="100" value="50" aria-label="Proporção da mistura"><label>Cor 2<input type="color" class="b"></label></div><div class="mix2"><label>Claridade<input type="range" class="l" min="-50" max="50" value="0"></label><output></output></div>' +
                '</div><label class="all"><input type="checkbox"> Manter a cor em todo o ambiente</label><div class="act"><button type="button" class="clr">↺ Cor original</button><button type="button" class="ok">Ver a divisão</button></div>';
            var toast = document.createElement('p'); toast.className = 'vx-toast'; toast.setAttribute('role', 'status');
            /* o botão fica fora da imagem e o painel abre por baixo dela: a casa nunca fica tapada */
            if (api.before) api.before.parentNode.insertBefore(btn, api.before); else view.appendChild(btn);
            (api.host || view).appendChild(p); view.appendChild(toast); p.classList.add('dock');
            function place() { var y = api.bottom ? api.bottom() : view.getBoundingClientRect().bottom; p.style.top = Math.round(Math.max(0, Math.min(y + 6, window.innerHeight - 245))) + 'px'; }
            window.addEventListener('resize', function () { if (p.classList.contains('on')) place(); });
            if (api.facade) { p.classList.add('fac'); btn.classList.add('fac'); btn.querySelector('b').textContent = 'Pintar a fachada'; p.querySelector('header strong').textContent = 'Cor da fachada'; p.querySelector('.tabs').hidden = true; p.querySelector('.ok').textContent = 'Ver a casa'; }
            var q = function (s) { return p.querySelector(s); }, sw = q('.sw');
            function say(t) { toast.textContent = t; toast.classList.add('on'); clearTimeout(tm); tm = setTimeout(function () { toast.classList.remove('on'); }, 2600); }
            function walls() { var k = api.room(); return (store[k] = store[k] || {}); }
            function push() { var w = walls(); api.apply([0, 1, 2, 3, 4].map(function (i) { return w[i] ? rgb(w[i]) : null; })); }
            function paintAll() { var w = walls(), i; if (tab === 'ceil') w[4] = cur.ceil[0]; else for (i = 0; i < 4; i++) w[i] = cur.walls[0]; save(); push(); EAJ_SFX.play('paint'); }
            function show_() {
                var c = cur[tab][0]; q('.nm').textContent = cur[tab][1] + ' · ' + c.toUpperCase(); q('.mix2 output').style.background = c; btn.firstChild.style.background = c;
                [].forEach.call(sw.children, function (b) { b.classList.toggle('on', b.dataset.c === c); });
                [].forEach.call(q('.tabs').children, function (b) { b.setAttribute('aria-selected', b.dataset.t === tab ? 'true' : 'false'); });
                q('.all').hidden = tab === 'ceil';
                if (api.facade) { q('.all').hidden = true; q('.hint').textContent = 'Escolha a cor: o reboco liso é pintado logo. Pedra, madeira e vidro ficam como estão.'; return; }
                q('.hint').textContent = tab === 'ceil' ? 'Escolha a cor: o teto é pintado logo.' : 'Escolha a cor e toque numa parede lisa. Pedra, mármore, madeira e vidro não se pintam.';
            }
            function pick(c, n, mixing) {
                cur[tab] = [c, n]; armed = true; show_();
                if (api.facade) { paintAll(); if (!mixing && view.clientWidth < 620) open(false); }
                else if (tab === 'ceil') { if (api.has('ceil')) paintAll(); else say('Aqui não há teto para pintar'); }
                else if (all) paintAll();
                else if (!mixing && view.clientWidth < 620) { open(false); say(api.has('walls') ? 'Toque numa parede lisa para pintar' : 'Nesta vista não há paredes lisas para pintar'); }
            }
            TRAD.forEach(function (t) { var b = document.createElement('button'); b.type = 'button'; b.dataset.c = t[1]; b.title = t[0]; b.setAttribute('aria-label', t[0]); b.style.background = t[1]; b.addEventListener('click', function () { EAJ_SFX.play('click'); q('.a').value = t[1]; pick(t[1], t[0]); }); sw.appendChild(b); });
            function mix() { var a = rgb(q('.a').value), b = rgb(q('.b').value), t = q('.r').value / 100, l = q('.l').value / 100, c = a.map(function (v, i) { var m = Math.sqrt(v * v * (1 - t) + b[i] * b[i] * t); return l > 0 ? m + (255 - m) * l : m * (1 + l); }); pick(hex(c), 'A sua mistura', true); }
            q('.a').value = TRAD[0][1]; q('.b').value = B;
            ['.a', '.b', '.r', '.l'].forEach(function (s) { q(s).addEventListener('input', mix); q(s).addEventListener('change', function () { EAJ_SFX.play('click'); }); });
            function open(o) {
                var was = p.classList.contains('on'); p.classList.toggle('on', o); p.inert = !o; btn.setAttribute('aria-expanded', o ? 'true' : 'false'); view.classList.toggle('painting', o);
                if (o || was) document.documentElement.classList.toggle('vx-painting', o);
                if (o) { show_(); place(); setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 60); } else if (was) setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 60);
            }
            btn.addEventListener('click', function () { EAJ_SFX.play('click'); open(true); });
            q('.more').addEventListener('click', function () { EAJ_SFX.play('click'); var o = !p.classList.contains('mixing'); p.classList.toggle('mixing', o); this.setAttribute('aria-expanded', o ? 'true' : 'false'); });
            q('.px').addEventListener('click', function () { EAJ_SFX.play('click'); open(false); });
            q('.ok').addEventListener('click', function () { EAJ_SFX.play('click'); open(false); });
            [].forEach.call(q('.tabs').children, function (b) { b.addEventListener('click', function () { EAJ_SFX.play('click'); tab = b.dataset.t; show_(); }); });
            q('.all input').addEventListener('change', function () { all = this.checked; EAJ_SFX.play('click'); if (all) { armed = true; paintAll(); } });
            /* volta à cor padrão: paredes e teto desta divisão, como estavam de origem */
            q('.clr').addEventListener('click', function () {
                EAJ_SFX.play('off'); var w = walls(), i; for (i = 0; i < 5; i++) delete w[i];
                cur = { walls: [TRAD[3][1], TRAD[3][0]], ceil: [TRAD[0][1], TRAD[0][0]] }; armed = false; all = false; q('.all input').checked = false; save(); push(); show_(); say('Voltou à cor original');
            });
            show_();
            return {
                armed: function () { return armed; },
                close: function () { open(false); },
                reset: function (ok) { open(false); toast.classList.remove('on'); btn.hidden = !ok; armed = false; all = false; q('.all input').checked = false; tab = 'walls'; show_(); push(); },
                wall: function (i) { var w = walls(); if (all) for (var j = 0; j < 4; j++) w[j] = cur.walls[0]; else w[i] = cur.walls[0]; save(); push(); EAJ_SFX.play('paint'); },
                ceil: function () { var w = walls(); w[4] = cur.ceil[0]; save(); push(); EAJ_SFX.play('paint'); },
                say: say
            };
        }
    };
})();
