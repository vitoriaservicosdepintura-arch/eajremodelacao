/* EAJ Remodelações · worker de síntese de voz (Piper TTS, voz pt_PT-tugão-medium)
   Corre fora da thread principal para a página nunca bloquear enquanto gera o áudio.

   Importante: a sessão é criada UMA vez e reutilizada. A função predict() da
   biblioteca prepara o motor a cada chamada, o que tornava cada frase lentíssima. */

let piper = null;
let sessao = null;
let vozDaSessao = null;

async function carregar() {
    piper = await import('https://cdn.jsdelivr.net/npm/@jtsage/piper-tts-web@1.2.0/+esm');
    if (!piper || !piper.TtsSession) throw new Error('biblioteca de voz sem TtsSession');
}

async function obterSessao(voz, aoProgredir) {
    if (sessao && vozDaSessao === voz) return sessao;
    sessao = new piper.TtsSession({
        voiceId: voz,
        progress: aoProgredir,
        logger: function () {}
    });
    vozDaSessao = voz;
    if (typeof sessao.init === 'function') await sessao.init();
    return sessao;
}

self.onmessage = async function (e) {
    const m = e.data || {};

    if (m.type === 'load') {
        try {
            await carregar();
            self.postMessage({ type: 'ready' });
        } catch (err) {
            self.postMessage({ type: 'error', fatal: true, message: String((err && err.message) || err) });
        }
        return;
    }

    if (m.type === 'speak') {
        if (!piper) { self.postMessage({ type: 'error', id: m.id, message: 'motor não carregado' }); return; }
        try {
            const s = await obterSessao(m.voice, function (p) {
                if (p && typeof p.loaded === 'number' && p.total) {
                    self.postMessage({ type: 'progress', loaded: p.loaded, total: p.total });
                }
            });
            const blob = await s.predict(m.text);
            if (!blob || !blob.arrayBuffer) throw new Error('o motor não devolveu áudio');
            const buf = await blob.arrayBuffer();
            if (!buf.byteLength) throw new Error('áudio vazio');
            self.postMessage({ type: 'audio', id: m.id, wav: buf }, [buf]);
        } catch (err) {
            /* uma sessão que falhou pode ficar inutilizável: deita-se fora */
            sessao = null; vozDaSessao = null;
            self.postMessage({ type: 'error', id: m.id, message: String((err && err.message) || err) });
        }
    }
};
