'use strict';
const { send, readJSONBody, handle } = require('./_lib/http');
const auth = require('./_lib/auth');
const store = require('./_lib/store');

module.exports = handle(async (req, res) => {
    if (req.method === 'GET') return send(res, 200, { ok: auth.isAdmin(req), configured: !!process.env.ADMIN_PASSWORD, email: !!process.env.ADMIN_EMAIL, storage: store.mode });
    if (req.method !== 'POST') return send(res, 405, { error: 'Método não permitido' });
    if (!process.env.ADMIN_PASSWORD) return send(res, 503, { error: 'Falta definir ADMIN_PASSWORD nas variáveis de ambiente da Vercel.' });
    const { email, password } = await readJSONBody(req, 10000);
    if (!auth.checkCredentials(email, password)) {
        await new Promise(r => setTimeout(r, 900));
        return send(res, 401, { error: 'Email ou senha incorretos' });
    }
    send(res, 200, { token: auth.issue() });
});
