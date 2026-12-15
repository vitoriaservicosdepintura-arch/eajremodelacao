'use strict';
/* Serve imagens e fontes enviadas pelo painel (só as pastas uploads/ e fonts/). */
const { send, handle, query } = require('./_lib/http');
const store = require('./_lib/store');

module.exports = handle(async (req, res) => {
    const p = query(req).get('p') || '';
    if (!/^(uploads|fonts)\/[a-z0-9.\-]+$/i.test(p)) return send(res, 404, { error: 'Não encontrado' });
    const f = await store.getFile(p);
    if (!f) return send(res, 404, { error: 'Não encontrado' });
    res.statusCode = 200;
    res.setHeader('Content-Type', f.contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (/svg/.test(f.contentType)) res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
    if (p.startsWith('fonts/')) res.setHeader('Access-Control-Allow-Origin', '*');
    res.end(f.data);
});
