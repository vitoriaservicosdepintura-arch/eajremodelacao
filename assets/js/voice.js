/* EAJ Remodelações · voz do assistente
   Falar  → Piper TTS, voz pt_PT-tugão-medium, a correr no navegador do visitante.
   Ouvir  → reconhecimento de voz nativo do navegador.
   Ambos sem servidor, sem API e sem custos por utilização.
   Expõe window.EAJVoice para o chat.js. */
(function () {
    'use strict';

    /* Enquanto for true, a voz só aparece em páginas abertas com ?voz=teste.
       Passar a false publica a voz para todos os visitantes. */
    var SO_EM_TESTE = false;

    var root = document.getElementById('chat');
    if (!root) return;
    if (SO_EM_TESTE && !/[?&]voz=teste\b/.test(location.search)) return;

    /* Voz preferida por idioma. Confirmada contra a lista real do motor ao arrancar. */
    var PREFERIDA = { pt: 'pt_PT-tugão-medium', en: 'en_US-hfc_female-medium', es: 'es_ES-davefx-medium' };
    var PREFIXO = { pt: 'pt_PT', en: 'en_US', es: 'es_ES' };
    var STT = { pt: 'pt-PT', en: 'en-US', es: 'es-ES' };
    var PREF_KEY = 'eaj-voz';
    var DICA_KEY = 'eaj-voz-dica';
    var TAMANHO_MB = 65;

    var head = root.querySelector('.chat-head');
    var form = root.querySelector('.chat-form');
    var list = root.querySelector('.chat-msgs');
    var input = form && form.querySelector('textarea');
    if (!head || !form || !list || !input) return;

    function T(pt, en, es) { var L = window.EAJ_LANG; return L === 'en' ? en : L === 'es' ? es : pt; }
    function lang() { return window.EAJ_LANG || 'pt'; }
    function vozAtual() { return PREFERIDA[lang()] || PREFERIDA.pt; }

    /* ───────── botões ───────── */

    var speakBtn = document.createElement('button');
    speakBtn.type = 'button';
    speakBtn.className = 'chat-icon chat-voice';
    speakBtn.setAttribute('aria-pressed', 'false');
    speakBtn.innerHTML = '<svg class="ico"><use href="#i-volume-off" /></svg>';
    head.insertBefore(speakBtn, head.querySelector('.chat-reset') || null);

    var micBtn = document.createElement('button');
    micBtn.type = 'button';
    micBtn.className = 'chat-mic';
    micBtn.innerHTML = '<svg class="ico"><use href="#i-mic" /></svg>';
    var photoBtn = form.querySelector('.chat-photo');
    form.insertBefore(micBtn, photoBtn ? photoBtn.nextSibling : input);

    /* ───────── estado ───────── */

    var state = { on: false, loading: false, ready: false, worker: null, ctx: null, seq: 0, queue: [], playing: null, pending: {} };
    try { state.on = localStorage.getItem(PREF_KEY) === '1'; } catch (e) {}

    function paint() {
        speakBtn.classList.toggle('is-on', state.on);
        speakBtn.classList.toggle('is-loading', state.loading);
        speakBtn.setAttribute('aria-pressed', String(state.on));
        speakBtn.querySelector('use').setAttribute('href', state.on ? '#i-volume' : '#i-volume-off');
        speakBtn.setAttribute('aria-label', state.on
            ? T('Desligar a voz', 'Turn voice off', 'Desactivar la voz')
            : T('Ouvir as respostas em voz alta', 'Read answers aloud', 'Escuchar las respuestas'));
        speakBtn.title = speakBtn.getAttribute('aria-label');
        micBtn.setAttribute('aria-label', T('Falar com o assistente', 'Talk to the assistant', 'Hablar con el asistente'));
        micBtn.title = micBtn.getAttribute('aria-label');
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
    function limpar(sel, ms) { setTimeout(function () { var n = list.querySelector(sel); if (n) n.remove(); }, ms); }

    /* ───────── carregar o motor ───────── */

    var barra = null;
    function progresso(txt) {
        if (!barra) barra = notice(txt, 'is-loading');
        else barra.textContent = txt;
    }
    function fecharBarra() { if (barra) { barra.remove(); barra = null; } }

    function boot() {
        if (state.worker) return;
        state.loading = true; paint();
        progresso(T('A preparar a voz…', 'Preparing the voice…', 'Preparando la voz…'));

        var worker;
        try {
            worker = new Worker('assets/js/voice-worker.js?v=20261219f', { type: 'module' });
        } catch (e) {
            falhou(T('Este navegador não suporta a voz. Experimente o Chrome ou o Edge.',
                     'This browser cannot run the voice. Try Chrome or Edge.',
                     'Este navegador no admite la voz. Pruebe Chrome o Edge.'));
            return;
        }
        state.worker = worker;

        worker.onmessage = function (e) {
            var m = e.data || {};

            if (m.type === 'progress') {
                var pct = Math.min(100, Math.round((m.loaded / m.total) * 100));
                progresso(pct < 100
                    ? T('A transferir a voz… ', 'Downloading the voice… ', 'Descargando la voz… ') + pct + '%'
                    : T('A preparar a voz…', 'Getting the voice ready…', 'Preparando la voz…'));
                return;
            }

            if (m.type === 'ready') {
                /* O motor só carrega mesmo o modelo na primeira síntese, e essa
                   demora ~10s. Fazemo-la já, em silêncio, para que a primeira
                   resposta ao visitante saia num instante. */
                state.warming = true;
                worker.postMessage({ type: 'speak', id: 0, text: 'Olá.', voice: vozAtual() });
                return;
            }

            if (m.type === 'audio') {
                fecharBarra();
                /* id 0 é o aquecimento: o áudio é descartado, não se ouve nada. */
                if (m.id === 0) {
                    state.warming = false;
                    state.ready = true; state.loading = false; paint();
                    notice(T('Voz ligada. Vou ler as respostas em voz alta.',
                             'Voice on. I will read the answers aloud.',
                             'Voz activada. Leeré las respuestas en voz alta.'), 'is-ok');
                    limpar('.chat-voice-note.is-ok', 4000);
                    drain();
                    return;
                }
                var job = state.pending[m.id];
                delete state.pending[m.id];
                if (job) job.resolve(m.wav);
                return;
            }

            if (m.type === 'error') {
                if (m.fatal || m.id === 0) {
                    falhou(T('Não consegui carregar a voz. Verifique a ligação e tente outra vez.',
                             'Could not load the voice. Check your connection and try again.',
                             'No pude cargar la voz. Compruebe la conexión e inténtelo de nuevo.'));
                } else {
                    var j = state.pending[m.id];
                    delete state.pending[m.id];
                    if (j) j.reject(new Error(m.message));
                }
            }
        };

        worker.onerror = function () {
            falhou(T('Não consegui carregar a voz neste navegador.',
                     'Could not load the voice in this browser.',
                     'No pude cargar la voz en este navegador.'));
        };

        worker.postMessage({ type: 'load' });
    }

    function falhou(msg) {
        state.loading = false; state.on = false; state.ready = false;
        try { localStorage.removeItem(PREF_KEY); } catch (e) {}
        paint();
        fecharBarra();
        notice(msg, 'is-err');
        if (state.worker) { try { state.worker.terminate(); } catch (e) {} state.worker = null; }
    }

    /* ───────── gerar e reproduzir ───────── */

    function synth(text) {
        var id = ++state.seq;
        return new Promise(function (resolve, reject) {
            state.pending[id] = { resolve: resolve, reject: reject };
            state.worker.postMessage({ type: 'speak', id: id, text: text, voice: vozAtual() });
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

    function play(wavBuffer) {
        var ctx = audioCtx();
        if (!ctx || !wavBuffer || !wavBuffer.byteLength) return Promise.resolve();
        return ctx.decodeAudioData(wavBuffer).then(function (buf) {
            return new Promise(function (resolve) {
                var src = ctx.createBufferSource();
                src.buffer = buf;
                src.connect(ctx.destination);
                src.onended = function () { state.playing = null; resolve(); };
                state.playing = src;
                src.start();
            });
        }).catch(function () {});
    }

    /* Parte o texto em pedaços. O primeiro é curto de propósito, para a fala
       começar depressa; os seguintes são maiores e vão sendo gerados enquanto
       o anterior toca, por isso o visitante não dá pela espera. */
    var CURTO = 100;   /* primeiro pedaço */
    var LONGO = 220;   /* pedaços seguintes */

    function partirEm(frase, max) {
        var out = [];
        while (frase.length > max) {
            var c = frase.lastIndexOf(',', max);
            if (c < max * 0.4) c = frase.lastIndexOf(' ', max);
            if (c < max * 0.4) c = max - 1;
            out.push(frase.slice(0, c + 1).trim());
            frase = frase.slice(c + 1).trim();
        }
        if (frase) out.push(frase);
        return out;
    }

    function pieces(text) {
        var clean = String(text).replace(/https?:\/\/\S+/g, '').replace(/[*_`#]/g, '').replace(/\s+/g, ' ').trim();
        if (!clean) return [];

        var frases = clean.split(/(?<=[.!?…:])\s+/).filter(Boolean);
        var out = [];

        frases.forEach(function (f) {
            var max = out.length === 0 ? CURTO : LONGO;
            partirEm(f, max).forEach(function (p) {
                var ultimo = out[out.length - 1];
                /* junta ao anterior só a partir do segundo pedaço, e só se couber */
                if (out.length >= 2 && (ultimo + ' ' + p).length <= LONGO) out[out.length - 1] = ultimo + ' ' + p;
                else out.push(p);
            });
        });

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
                .then(function (wav) { if (wav) falhasSeguidas = 0; return wav ? play(wav) : null; })
                .then(function () { step(i + 1); })
                .catch(function (err) { avisarFalha(err); finish(); });
        })(0);

        function finish() {
            running = false;
            speakBtn.classList.remove('is-talking');
            if (state.queue.length) drain();
        }
    }

    /* Uma falha ao gerar a fala tem de se ver: sem isto o visitante liga a voz,
       faz uma pergunta e fica sem perceber porque não ouve nada. */
    var falhasSeguidas = 0;
    function avisarFalha(err) {
        falhasSeguidas++;
        if (falhasSeguidas >= 3) {
            state.on = false;
            try { localStorage.setItem(PREF_KEY, '0'); } catch (e) {}
            stopAll(); paint();
            notice(T('A voz falhou várias vezes e foi desligada. A conversa continua por escrito.',
                     'The voice failed repeatedly and was turned off. The chat continues in writing.',
                     'La voz falló varias veces y se desactivó. La conversación continúa por escrito.'), 'is-err');
            return;
        }
        notice(T('Não consegui ler esta resposta em voz alta.',
                 'I could not read this answer aloud.',
                 'No pude leer esta respuesta en voz alta.'), 'is-err');
        limpar('.chat-voice-note.is-err', 5000);
        if (window.console && console.warn) console.warn('[voz EAJ]', (err && err.message) || err);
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
                    'A voz é gerada no seu dispositivo. Da primeira vez transfere cerca de ' + TAMANHO_MB + ' MB; depois fica guardada.',
                    'The voice is generated on your device. The first time it downloads about ' + TAMANHO_MB + ' MB, then it is cached.',
                    'La voz se genera en su dispositivo. La primera vez descarga unos ' + TAMANHO_MB + ' MB; después queda guardada.'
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
            rec.lang = STT[lang()] || 'pt-PT';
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
                    if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript;
                }
                input.value = (finalText + interim).trim();
                input.dispatchEvent(new Event('input', { bubbles: true }));
            };

            rec.onerror = function (e) {
                resetMic();
                if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
                    notice(T('Para falar comigo, autorize o microfone no navegador.',
                             'To talk to me, allow microphone access in your browser.',
                             'Para hablar conmigo, permita el micrófono en el navegador.'), 'is-err');
                } else if (e.error === 'no-speech') {
                    notice(T('Não ouvi nada. Toque no microfone e tente outra vez.',
                             'I did not hear anything. Tap the microphone and try again.',
                             'No escuché nada. Toque el micrófono e inténtelo de nuevo.'), 'is-err');
                    limpar('.chat-voice-note.is-err', 4000);
                }
            };

            rec.onend = function () {
                resetMic();
                var said = (finalText || input.value || '').trim();
                if (said.length > 1) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
            };

            try { rec.start(); } catch (e) { resetMic(); }
        });
    }

    function resetMic() {
        listening = false;
        micBtn.classList.remove('is-listening');
        form.classList.remove('is-listening');
        input.placeholder = T('Escreva a sua pergunta…', 'Type your question…', 'Escriba su pregunta…');
    }

    /* ───────── interface pública ───────── */

    window.EAJVoice = {
        isOn: function () { return !!state.on; },
        voz: vozAtual,
        speak: function (text) {
            if (!state.on || !text) return;
            state.queue.push(text);
            if (state.ready) drain(); else if (!state.loading) boot();
        },
        stop: stopAll
    };

    root.querySelector('.chat-close').addEventListener('click', stopAll);
    var rb = root.querySelector('.chat-reset');
    if (rb) rb.addEventListener('click', stopAll);

    /* ───────── dica: dar a saber que a voz existe ─────────
       Quem abre o assistente não tem como adivinhar que aquele ícone liga a
       voz. Na primeira vez, o botão pulsa e aparece uma bolha a explicá-lo.
       Mostra-se uma só vez: depois de a pessoa clicar, ou de a dispensar,
       não volta a aparecer. */

    var jaViu = false;
    try { jaViu = localStorage.getItem(DICA_KEY) === '1' || localStorage.getItem(PREF_KEY) !== null; } catch (e) {}

    var dica = null;
    function arrumarDica() {
        speakBtn.classList.remove('is-hint');
        if (dica) { dica.classList.remove('is-shown'); var d = dica; dica = null; setTimeout(function () { d.remove(); }, 260); }
        try { localStorage.setItem(DICA_KEY, '1'); } catch (e) {}
        jaViu = true;
    }

    function mostrarDica() {
        if (jaViu || dica || state.on) return;
        speakBtn.classList.add('is-hint');

        dica = document.createElement('div');
        dica.className = 'chat-voice-tip';
        dica.setAttribute('data-notr', '');
        dica.setAttribute('role', 'status');
        dica.innerHTML = '<span></span><button type="button" aria-label="Dispensar">&times;</button>';
        dica.querySelector('span').textContent = T(
            'Toque aqui para ouvir as respostas em voz alta',
            'Tap here to hear the answers read aloud',
            'Toque aquí para escuchar las respuestas en voz alta'
        );
        head.appendChild(dica);
        requestAnimationFrame(function () { if (dica) dica.classList.add('is-shown'); });

        dica.querySelector('button').addEventListener('click', function (e) { e.stopPropagation(); arrumarDica(); });
        setTimeout(function () { if (dica) arrumarDica(); }, 12000);
    }

    speakBtn.addEventListener('click', arrumarDica);
    form.addEventListener('submit', function () { if (dica) arrumarDica(); });

    if (!jaViu) {
        /* o painel abre com uma transição; a dica aparece quando ela acaba */
        new MutationObserver(function () {
            if (root.classList.contains('is-open')) setTimeout(mostrarDica, 700);
        }).observe(root, { attributes: true, attributeFilter: ['class'] });
    }

    paint();
})();
