'use strict';
/* Envio de imagens e fontes pelo painel. Corpo JSON: { name, type, data(base64) }. */
const crypto = require('crypto');
const { send, readJSONBody, handle } = require('./_lib/http');
const store = require('./_lib/store');
const auth = require('./_lib/auth');

const TYPES = {
    'image/jpeg': ['uploads', 'jpg'], 'image/png': ['uploads', 'png'], 'image/webp': ['uploads', 'webp'],
    'image/gif': ['uploads', 'gif'], 'image/svg+xml': ['uploads', 'svg'], 'image/avif': ['uploads', 'avif'],
    'font/woff2': ['fonts', 'woff2'], 'font/woff': ['fonts', 'woff'], 'font/ttf': ['fonts', 'ttf'], 'font/otf': ['fonts', 'otf']
};
module.exports = handle(async (req, res) => {
    if (req.method !== 'POST') return send(res, 405, { error: 'Método não permitido' });
    if (!auth.isAdmin(req)) return send(res, 401, { error: 'Sessão expirada. Entre de novo.' });
    const { name, type, data } = await readJSONBody(req, 4.4e6);
    const t = TYPES[type];
    if (!t) return send(res, 415, { error: 'Formato não suportado. Use JPG, PNG, WEBP, SVG ou fontes WOFF2/WOFF/TTF/OTF.' });
    const buf = Buffer.from(String(data || ''), 'base64');
    if (!buf.length) return send(res, 400, { error: 'Ficheiro vazio' });
    if (buf.length > 3.2e6) return send(res, 413, { error: 'Ficheiro demasiado grande (máx. 3 MB).' });
    if (type === 'image/svg+xml' && /<script|on\w+\s*=|javascript:/i.test(buf.toString('utf8'))) return send(res, 400, { error: 'SVG com código não é permitido.' });
    const base = String(name || 'ficheiro').toLowerCase().replace(/\.[a-z0-9]+$/, '').normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'ficheiro';
    const p = `${t[0]}/${new Date().toISOString().slice(0, 10)}-${crypto.randomBytes(4).toString('hex')}-${base}.${t[1]}`;
    await store.putFile(p, buf, type);
    send(res, 200, { path: p, url: '/api/file?p=' + encodeURIComponent(p) });
});
