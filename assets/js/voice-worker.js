/* EAJ Remodelações · worker de síntese de voz (Kokoro TTS)
   Corre fora da thread principal para a página nunca bloquear enquanto gera áudio. */

let KokoroTTS = null;
let tts = null;

async function load(preferWebGPU) {
    const mod = await import('https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm');
    KokoroTTS = mod.KokoroTTS;

    let device = 'wasm';
    if (preferWebGPU && typeof navigator !== 'undefined' && navigator.gpu) {
        try { if (await navigator.gpu.requestAdapter()) device = 'webgpu'; } catch (e) { /* fica em wasm */ }
    }

    tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
        dtype: device === 'webgpu' ? 'fp32' : 'q8',
        device: device,
        progress_callback: function (p) {
            if (p && p.status === 'progress' && p.total) {
                self.postMessage({ type: 'progress', loaded: p.loaded, total: p.total });
            }
        }
    });

    let voices = [];
    try { voices = Object.keys(tts.list_voices ? tts.list_voices() : (tts.voices || {})); } catch (e) {}
    self.postMessage({ type: 'ready', device: device, voices: voices });
}

self.onmessage = async function (e) {
    const m = e.data || {};

    if (m.type === 'load') {
        try { await load(m.webgpu); }
        catch (err) { self.postMessage({ type: 'error', fatal: true, message: String((err && err.message) || err) }); }
        return;
    }

    if (m.type === 'speak') {
        if (!tts) { self.postMessage({ type: 'error', id: m.id, message: 'modelo não carregado' }); return; }
        try {
            const out = await tts.generate(m.text, { voice: m.voice });
            const pcm = out.audio instanceof Float32Array ? out.audio : new Float32Array(out.audio);
            self.postMessage(
                { type: 'audio', id: m.id, pcm: pcm, rate: out.sampling_rate || 24000 },
                [pcm.buffer]
            );
        } catch (err) {
            self.postMessage({ type: 'error', id: m.id, message: String((err && err.message) || err) });
        }
    }
};
