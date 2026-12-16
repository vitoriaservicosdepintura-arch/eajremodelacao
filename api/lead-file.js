'use strict';
/* Fotografias de um pedido (só para o painel, com sessão). */
const { send, handle, query } = require('./_lib/http');
const store = require('./_lib/store');
const auth = require('./_lib/auth');

module.exports = handle(async (req, res) => {
    if (!auth.isAdmin(req)) return send(res, 401, { error: 'Sessão expirada. Entre de novo.' });
    const p = query(req).get('p') || '';
    if (!/^pedidos\/[0-9]{13}-[a-f0-9]{8}\/[0-9]\.(jpg|png|webp)$/.test(p)) return send(res, 404, { error: 'Não encontrado' });
    const f = await store.getFile(p);
    if (!f) return send(res, 404, { error: 'Não encontrado' });
    res.statusCode = 200;
    res.setHeader('Content-Type', f.contentType);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.end(f.data);
});
