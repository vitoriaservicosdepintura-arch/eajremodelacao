'use strict';
function send(res, status, body, headers) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    Object.entries(headers || {}).forEach(([k, v]) => res.setHeader(k, v));
    res.end(JSON.stringify(body));
}
function readRaw(req, limit) {
    if (req.body !== undefined && Buffer.isBuffer(req.body)) return Promise.resolve(req.body);
    return new Promise((resolve, reject) => {
        const chunks = []; let size = 0;
        req.on('data', c => { size += c.length; if (size > limit) { const e = new Error('Ficheiro demasiado grande'); e.status = 413; reject(e); req.destroy(); } else chunks.push(c); });
        req.on('end', () => resolve(Buffer.concat(chunks)));
        req.on('error', reject);
    });
}
async function readJSONBody(req, limit) {
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
    if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
    const raw = await readRaw(req, limit || 1e6);
    return raw.length ? JSON.parse(raw.toString('utf8')) : {};
}
function handle(fn) {
    return async (req, res) => {
        try { await fn(req, res); }
        catch (e) {
            const status = e.status || (e instanceof SyntaxError ? 400 : 500);
            if (status >= 500) console.error(e);
            send(res, status, { error: status >= 500 && !e.status ? 'Erro no servidor' : e.message });
        }
    };
}
function query(req) { return new URL(req.url, 'http://x').searchParams; }
module.exports = { send, readRaw, readJSONBody, handle, query };
