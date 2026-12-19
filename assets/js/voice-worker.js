/* EAJ Remodelações · worker de síntese de voz (Piper TTS, voz pt_PT-tugão-medium)
   Corre fora da thread principal para a página nunca bloquear enquanto gera o áudio. */

let piper = null;

async function carregar() {
    piper = await import('https://cdn.jsdelivr.net/npm/@jtsage/piper-tts-web@1.2.0/+esm');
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
            const blob = await piper.predict({ text: m.text, voiceId: m.voice }, function (p) {
                if (p && typeof p.loaded === 'number' && p.total) {
                    self.postMessage({ type: 'progress', loaded: p.loaded, total: p.total });
                }
            });
            const buf = await blob.arrayBuffer();
            self.postMessage({ type: 'audio', id: m.id, wav: buf }, [buf]);
        } catch (err) {
            self.postMessage({ type: 'error', id: m.id, message: String((err && err.message) || err) });
        }
    }
};
