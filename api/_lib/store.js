/* Armazenamento: Vercel Blob (privado) em produção; pasta .data/ em testes locais. */
'use strict';
const fs = require('fs');
const path = require('path');

/* Stores novos ligam-se por OIDC (só BLOB_STORE_ID; o token chega em cada pedido). Stores antigos usam BLOB_READ_WRITE_TOKEN. */
const hasBlob = !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const onVercel = !!process.env.VERCEL;
const LOCAL = path.join(process.cwd(), '.data');

function safe(p) {
    if (typeof p !== 'string' || !/^[a-z0-9][a-z0-9._\/-]{0,200}$/i.test(p) || p.includes('..')) throw new Error('caminho inválido');
    return p;
}
function ready() {
    if (hasBlob || !onVercel) return true;
    const e = new Error('O armazenamento Blob ainda não está ligado a este projeto na Vercel.');
    e.status = 503; throw e;
}
async function streamToBuffer(stream) { return Buffer.from(await new Response(stream).arrayBuffer()); }

async function putFile(p, data, contentType) {
    ready(); safe(p);
    if (hasBlob) {
        const { put } = require('@vercel/blob');
        await put(p, data, { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType, cacheControlMaxAge: 60 });
        return;
    }
    const f = path.join(LOCAL, p);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, data);
    fs.writeFileSync(f + '.type', contentType || 'application/octet-stream');
}
async function getFile(p) {
    ready(); safe(p);
    if (hasBlob) {
        const { get } = require('@vercel/blob');
        const r = await get(p, { access: 'private', useCache: false });
        if (!r || r.statusCode !== 200 || !r.stream) return null;
        return { data: await streamToBuffer(r.stream), contentType: (r.blob && r.blob.contentType) || 'application/octet-stream' };
    }
    const f = path.join(LOCAL, p);
    if (!fs.existsSync(f)) return null;
    let ct = 'application/octet-stream';
    try { ct = fs.readFileSync(f + '.type', 'utf8'); } catch (e) {}
    return { data: fs.readFileSync(f), contentType: ct };
}
async function readJSON(p, fallback) {
    const f = await getFile(p);
    if (!f) return fallback;
    try { return JSON.parse(f.data.toString('utf8')); } catch (e) { return fallback; }
}
async function writeJSON(p, obj) { await putFile(p, Buffer.from(JSON.stringify(obj)), 'application/json'); }
async function listPaths(prefix) {
    ready(); safe(prefix);
    if (hasBlob) {
        const { list } = require('@vercel/blob');
        const out = []; let cursor;
        do {
            const r = await list({ prefix, cursor, limit: 1000 });
            r.blobs.forEach(b => out.push(b.pathname));
            cursor = r.hasMore ? r.cursor : undefined;
        } while (cursor && out.length < 5000);
        return out;
    }
    const dir = path.join(LOCAL, prefix);
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).filter(n => !n.endsWith('.type')).map(n => prefix + n);
}
async function remove(p) {
    ready(); safe(p);
    if (hasBlob) { const { del } = require('@vercel/blob'); await del(p); return; }
    const f = path.join(LOCAL, p);
    try { fs.unlinkSync(f); fs.unlinkSync(f + '.type'); } catch (e) {}
}
const mode = process.env.BLOB_READ_WRITE_TOKEN ? 'token' : process.env.BLOB_STORE_ID ? 'oidc' : (onVercel ? 'none' : 'local');
module.exports = { putFile, getFile, readJSON, writeJSON, listPaths, remove, hasBlob, mode };
