/* EAJ Remodelações · voz do assistente
   Falar  → Kokoro TTS (voz pm_alex), corre no navegador do visitante, sem custos nem API.
   Ouvir  → reconhecimento de voz nativo do navegador.
   Expõe window.EAJVoice para o chat.js. */
(function () {
    'use strict';

    var root = document.getElementById('chat');
    if (!root) return;

    var VOICE_BY_LANG = { pt: 'pm_alex', en: 'am_michael', es: 'em_alex' };
    var STT_BY_LANG = { pt: 'pt-PT', en: 'en-US', es: 'es-ES' };
    var PREF_KEY = 'eaj-voz';
    var MODEL_MB = 90;

    var head = root.querySelector('.chat-head');
    var form = root.querySelector('.chat-form');
    var list = root.querySelector('.chat-msgs');
    var input = form && form.querySelector('textarea');
    if (!head || !form || !list || !input) return;

    function T(pt, en, es) { var L = window.EAJ_LANG; return L === 'en' ? en : L === 'es' ? es : pt; }
    function lang() { return window.EAJ_LANG || 'pt'; }

    /* ───────── botões ───────── */

    var speakBtn = document.createElement('button');
    speakBtn.type = 'button';
    speakBtn.className = 'chat-icon chat-voice';
    speakBtn.setAttribute('aria-pressed', 'false');
    speakBtn.innerHTML = '<svg class="ico"><use href="#i-volume-off" /></svg>';
    var resetBtn = head.querySelector('.chat-reset');
    head.insertBefore(speakBtn, resetBtn || null);

    var micBtn = document.createElement('button');
    micBtn.type = 'button';
    micBtn.className = 'chat-mic';
    micBtn.innerHTML = '<svg class="ico"><use href="#i-mic" /></svg>';
    var photoBtn = form.querySelector('.chat-photo');
    form.insertBefore(micBtn, photoBtn ? photoBtn.nextSibling : input);

    function labels() {
        speakBtn.setAttribute('aria-label', state.on ? T('Desligar a voz', 'Turn voice off', 'Desactivar la voz') : T('Ouvir as respostas em voz alta', 'Read answers aloud', 'Escuchar las respuestas'));
        speakBtn.title = speakBtn.getAttribute('aria-label');
        micBtn.setAttribute('aria-label', T('Falar com o assistente', 'Talk to the assistant', 'Hablar con el asistente'));
        micBtn.title = micBtn.getAttribute('aria-label');
    }

    /* ───────── estado ───────── */

    var state = { on: false, loading: false, ready: false, worker: null, ctx: null, seq: 0, queue: [], playing: null, pending: {} };
    try { state.on = localStorage.getItem(PREF_KEY) === '1'; } catch (e) {}

    function paint() {
        speakBtn.classList.toggle('is-on', state.on);
        speakBtn.classList.toggle('is-loading', state.loading);
        speakBtn.setAttribute('aria-pressed', String(state.on));
        speakBtn.querySelector('use').setAttribute('href', state.on ? '#i-volume' : '#i-volume-off');
        labels();
    }

    function notice(text, cls) {
        var d = document.createElement('div');
        d.className = 'chat-voice-note' + (cls ? ' ' + cls : '');
        d.setAttribute('data-notr', '');
        d.textContent = text;
        list.appendChild(d);
        list.scrollTop = list.scrollHeight;
        return d;
    }

    /* ───────── carregar o modelo ───────── */

    function boot() {
        if (state.worker) return;
        state.loading = true; paint();

        var bar = notice(T('A preparar a voz… ', 'Preparing the voice… ', 'Preparando la voz… ') + '0%', 'is-loading');
        var worker;
        try {
            worker = new Worker('assets/js/voice-worker.js?v=20261219a', { type: 'module' });
        } catch (e) {
            state.loading = false; state.on = false; paint();
            bar.remove();
            notice(T('Este navegador não suporta a voz. Experimente o Chrome ou o Edge.', 'This browser cannot run the voice. Try Chrome or Edge.', 'Este navegador no admite la voz. Pruebe Chrome o Edge.'), 'is-err');
            return;
        }
        state.worker = worker;

        worker.onmessage = function (e) {
            var m = e.data || {};

            if (m.type === 'progress') {
                var pct = Math.min(100, Math.round((m.loaded / m.total) * 100));
                bar.textContent = T('A preparar a voz… ', 'Preparing the voice… ', 'Preparando la voz… ') + pct + '%';
                return;
            }

            if (m.type === 'ready') {
                state.ready = true; state.loading = false; paint();
                bar.remove();
                if (m.voices && m.voices.length) {
                    for (var k in VOICE_BY_LANG) {
                        if (m.voices.indexOf(VOICE_BY_LANG[k]) === -1) {
                            var alt = m.voices.filter(function (v) { return v[0] === VOICE_BY_LANG[k][0]; })[0];
                            if (alt) VOICE_BY_LANG[k] = alt;
                        }
                    }
                }
                notice(T('Voz ligada. Vou ler as respostas em voz alta.', 'Voice on. I will read the answers aloud.', 'Voz activada. Leeré las respuestas en voz alta.'), 'is-ok');
                setTimeout(function () { var n = list.querySelector('.chat-voice-note.is-ok'); if (n) n.remove(); }, 4000);
                drain();
                return;
            }

            if (m.type === 'audio') {
                var job = state.pending[m.id];
                delete state.pending[m.id];
                if (job) job.resolve({ pcm: m.pcm, rate: m.rate });
                return;
            }

            if (m.type === 'error') {
                if (m.fatal) {
                    state.loading = false; state.on = false; state.ready = false;
                    try { localStorage.removeItem(PREF_KEY); } catch (e) {}
                    paint();
                    bar.remove();
                    notice(T('Não consegui carregar a voz. Verifique a ligação e tente outra vez.', 'Could not load the voice. Check your connection and try again.', 'No pude cargar la voz. Compruebe la conexión e inténtelo de nuevo.'), 'is-err');
                    try { state.worker.terminate(); } catch (e) {}
                    state.worker = null;
                } else {
                    var j = state.pending[m.id];
                    delete state.pending[m.id];
                    if (j) j.reject(new Error(m.message));
                }
            }
        };

        worker.onerror = function () {
            state.loading = false; state.on = false; paint();
            bar.remove();
            notice(T('Não consegui carregar a voz neste navegador.', 'Could not load the voice in this browser.', 'No pude cargar la voz en este navegador.'), 'is-err');
        };

        worker.postMessage({ type: 'load', webgpu: true });
    }

    /* ───────── gerar e reproduzir ───────── */

    function synth(text) {
        var id = ++state.seq;
        return new Promise(function (resolve, reject) {
            state.pending[id] = { resolve: resolve, reject: reject };
            state.worker.postMessage({ type: 'speak', id: id, text: text, voice: VOICE_BY_LANG[lang()] || 'pm_alex' });
        });
    }

    function audioCtx() {
        if (!state.ctx) {
            var AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            state.ctx = new AC();
        }
        if (state.ctx.state === 'suspended') state.ctx.resume();
        return state.ctx;
    }

    function play(pcm, rate) {
        return new Promise(function (resolve) {
            var ctx = audioCtx();
            if (!ctx || !pcm || !pcm.length) return resolve();
            var buf = ctx.createBuffer(1, pcm.length, rate);
            buf.copyToChannel ? buf.copyToChannel(pcm, 0) : buf.getChannelData(0).set(pcm);
            var src = ctx.createBufferSource();
            src.buffer = buf;
            src.connect(ctx.destination);
            src.onended = function () { state.playing = null; resolve(); };
            state.playing = src;
            src.start();
        });
    }

    /* Parte o texto em frases curtas: a primeira sai depressa, o resto gera-se enquanto esta toca. */
    function pieces(text) {
        var clean = String(text)
            .replace(/https?:\/\/\S+/g, '')
            .replace(/[*_`#]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
        if (!clean) return [];
        var out = [], buf = '';
        clean.split(/(?<=[.!?…:])\s+/).forEach(function (s) {
            if ((buf + ' ' + s).trim().length > 180) { if (buf) out.push(buf.trim()); buf = s; }
            else buf = (buf ? buf + ' ' : '') + s;
        });
        if (buf.trim()) out.push(buf.trim());
        return out.filter(function (s) { return /[a-zA-ZÀ-ÿ0-9]/.test(s); }).slice(0, 12);
    }

    var running = false;
    function drain() {
        if (running || !state.ready || !state.on) return;
        var text = state.queue.shift();
        if (!text) return;
        running = true;
        speakBtn.classList.add('is-talking');

        var parts = pieces(text);
        var next = parts.length ? synth(parts[0]) : Promise.resolve(null);

        (function step(i) {
            if (i >= parts.length || !state.on) return finish();
            var current = next;
            next = (i + 1 < parts.length) ? synth(parts[i + 1]) : Promise.resolve(null);
            current
                .then(function (a) { return a ? play(a.pcm, a.rate) : null; })
                .then(function () { step(i + 1); })
                .catch(function () { finish(); });
        })(0);

        function finish() {
            running = false;
            speakBtn.classList.remove('is-talking');
            if (state.queue.length) drain();
        }
    }

    function stopAll() {
        state.queue.length = 0;
        if (state.playing) { try { state.playing.stop(); } catch (e) {} state.playing = null; }
        running = false;
        speakBtn.classList.remove('is-talking');
    }

    /* ───────── ligar / desligar ───────── */

    speakBtn.addEventListener('click', function () {
        if (state.on) {
            state.on = false;
            stopAll();
            try { localStorage.setItem(PREF_KEY, '0'); } catch (e) {}
            paint();
            return;
        }
        state.on = true;
        try { localStorage.setItem(PREF_KEY, '1'); } catch (e) {}
        paint();
        audioCtx();
        if (!state.ready && !state.loading) {
            if (!state.worker) {
                notice(T(
                    'A voz usa uma pequena IA que corre no seu dispositivo. Da primeira vez transfere cerca de ' + MODEL_MB + ' MB; depois fica guardada.',
                    'The voice uses a small AI that runs on your device. The first time it downloads about ' + MODEL_MB + ' MB, then it is cached.',
                    'La voz usa una pequeña IA que funciona en su dispositivo. La primera vez descarga unos ' + MODEL_MB + ' MB; después queda guardada.'
                ));
            }
            boot();
        }
    });

    /* ───────── falar com o assistente ───────── */

    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var rec = null, listening = false, finalText = '';

    if (!SR) {
        micBtn.hidden = true;
    } else {
        micBtn.addEventListener('click', function () {
            if (listening) { try { rec.stop(); } catch (e) {} return; }

            stopAll();
            rec = new SR();
            rec.lang = STT_BY_LANG[lang()] || 'pt-PT';
            rec.interimResults = true;
            rec.continuous = false;
            rec.maxAlternatives = 1;
            finalText = '';

            rec.onstart = function () {
                listening = true;
                micBtn.classList.add('is-listening');
                form.classList.add('is-listening');
                input.placeholder = T('A ouvir… fale agora', 'Listening… speak now', 'Escuchando… hable ahora');
            };

            rec.onresult = function (e) {
                var interim = '';
                for (var i = e.resultIndex; i < e.results.length; i++) {
                    var r = e.results[i];
                    if (r.isFinal) finalText += r[0].transcript;
                    else interim += r[0].transcript;
                }
                input.value = (finalText + interim).trim();
                input.dispatchEvent(new Event('input', { bubbles: true }));
            };

            rec.onerror = function (e) {
                reset();
                if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
                    notice(T('Para falar comigo, autorize o microfone no navegador.', 'To talk to me, allow microphone access in your browser.', 'Para hablar conmigo, permita el micrófono en el navegador.'), 'is-err');
                } else if (e.error === 'no-speech') {
                    notice(T('Não ouvi nada. Toque no microfone e tente outra vez.', 'I did not hear anything. Tap the microphone and try again.', 'No escuché nada. Toque el micrófono e inténtelo de nuevo.'), 'is-err');
                    setTimeout(function () { var n = list.querySelector('.chat-voice-note.is-err'); if (n) n.remove(); }, 4000);
                }
            };

            rec.onend = function () {
                reset();
                var said = (finalText || input.value || '').trim();
                if (said.length > 1) {
                    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
                }
            };

            try { rec.start(); } catch (e) { reset(); }
        });
    }

    function reset() {
        listening = false;
        micBtn.classList.remove('is-listening');
        form.classList.remove('is-listening');
        input.placeholder = T('Escreva a sua pergunta…', 'Type your question…', 'Escriba su pregunta…');
    }

    /* ───────── interface pública ───────── */

    window.EAJVoice = {
        isOn: function () { return !!state.on; },
        speak: function (text) {
            if (!state.on || !text) return;
            state.queue.push(text);
            if (state.ready) drain();
            else if (!state.loading) boot();
        },
        stop: stopAll
    };

    root.querySelector('.chat-close').addEventListener('click', stopAll);
    var rb = root.querySelector('.chat-reset');
    if (rb) rb.addEventListener('click', stopAll);

    paint();
})();
