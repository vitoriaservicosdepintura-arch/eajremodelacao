/* EAJ Remodelações — anúncio da TV (30 s, 5 cenas) com música, transições e narração.
   Separado da casa 3D para ser usado pela TV OLED da sala da mansão. */
(function () {
    'use strict';
    function rand(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
    var devices = { tv: null };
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
    window.EAJPromo = {
        LOOP: LOOP,
        draw: function (canvas, t) { if (!devices.tv || devices.tv.canvas !== canvas) devices.tv = { canvas: canvas, tex: {} }; drawPromo(t); },
        music: music,
        narrate: narrate,
        stopAll: function () { music(false); narrate(false); showerSound(false); },
        shower: showerSound
    };
})();
