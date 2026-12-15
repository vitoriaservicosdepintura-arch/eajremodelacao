'use strict';
/* Tradução do site (PT-PT → EN / ES) com IA e cache no Blob.
   GET  ?lang=en              → dicionário guardado
   POST {lang, texts:[...]}   → traduz o que falta (só textos que existem no site) e guarda */
const fs = require('fs');
const path = require('path');
const { send, readJSONBody, handle, query } = require('./_lib/http');
const store = require('./_lib/store');
const groq = require('./_lib/groq');

const LANGS = { en: 'English (United Kingdom)', es: 'Spanish (Spain)' };
let corpus = null;
function decode(s) { return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' '); }
function norm(s) { return decode(String(s)).replace(/\s+/g, ' ').toLowerCase(); }
async function getCorpus() {
    if (!corpus) {
        const root = process.cwd();
        corpus = ['index.html', 'assets/js/house.js', 'assets/js/cms.js', 'assets/js/site.js', 'assets/js/chat.js', 'assets/js/i18n.js']
            .map(f => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch (e) { return ''; } }).join('\n');
        corpus = norm(corpus);
    }
    const c = await store.readJSON('cms/content.json', {}).catch(() => ({}));
    return corpus + '\n' + norm(JSON.stringify(c));
}
/* aceita só textos do próprio site (evita usar a IA para outras coisas) */
function belongs(t, text) {
    const parts = t.split(/\{\d+\}/).map(p => norm(p).trim()).filter(p => p.length >= 2);
    return parts.length > 0 && parts.every(p => text.includes(p));
}
const marks = s => (s.match(/\{\d+\}/g) || []).sort().join(',');

module.exports = handle(async (req, res) => {
    const lang = req.method === 'GET' ? query(req).get('lang') : null;
    if (req.method === 'GET') {
        if (!LANGS[lang]) return send(res, 200, {});
        const d = await store.readJSON('i18n/' + lang + '.json', {});
        return send(res, 200, d, { 'Cache-Control': 'public, max-age=0, s-maxage=30, stale-while-revalidate=300' });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'Método não permitido' });
    const b = await readJSONBody(req, 200000);
    if (!LANGS[b.lang]) return send(res, 400, { error: 'Idioma não suportado' });
    const texts = (Array.isArray(b.texts) ? b.texts : []).filter(t => typeof t === 'string').map(t => t.trim()).filter(t => t && t.length <= 800).slice(0, 120);
    if (!texts.length) return send(res, 200, { out: [] });
    const file = 'i18n/' + b.lang + '.json';
    const dict = await store.readJSON(file, {});
    const text = await getCorpus();
    const missing = [...new Set(texts)].filter(t => !dict[t] && belongs(t, text));
    if (missing.length) {
        for (let i = 0; i < missing.length; i += 40) {
            const part = missing.slice(i, i + 40);
            try {
                const r = await groq.chat({
                    json: true, maxTokens: 4000, temperature: 0.2,
                    system: 'You translate the website of EAJ Remodelações, a home renovation company in Batalha, Leiria and Porto de Mós (Portugal), from European Portuguese into ' + LANGS[b.lang] + '. ' +
                        'Natural, clear website language. Keep every placeholder {0}, {1}… exactly once. Keep the brand "EAJ Remodelações", people names (Érica, Alexandre, Jéssica), place names, phone numbers, e-mails and URLs unchanged. ' +
                        'If a text is only a name or number, return it unchanged. Answer only with JSON: {"items":[{"i":<index>,"t":"<translation>"}]} with one item per input.',
                    messages: [{ role: 'user', content: JSON.stringify(part.map((t, k) => ({ i: k, t }))) }]
                });
                (r.items || []).forEach(it => {
                    const src = part[it.i];
                    if (src !== undefined && typeof it.t === 'string' && it.t.trim() && marks(src) === marks(it.t)) dict[src] = it.t.trim();
                });
            } catch (e) {
                if (e.status === 503) return send(res, 503, { error: e.message, out: texts.map(t => dict[t] || '') });
                console.error('translate', e.message);
            }
        }
        await store.writeJSON(file, dict);
    }
    send(res, 200, { out: texts.map(t => dict[t] || '') });
});
