/* Sessão do painel: senha única (ADMIN_PASSWORD) e token assinado com HMAC, válido 7 dias. */
'use strict';
const crypto = require('crypto');
const DAY = 86400000;

function secret() {
    const pw = process.env.ADMIN_PASSWORD || '';
    return process.env.ADMIN_SECRET || crypto.createHash('sha256').update('eaj-admin:' + pw).digest('hex');
}
function b64(s) { return Buffer.from(s).toString('base64url'); }
function sign(payload) { return crypto.createHmac('sha256', secret()).update(payload).digest('base64url'); }
function issue() {
    const payload = b64(JSON.stringify({ exp: Date.now() + 7 * DAY }));
    return payload + '.' + sign(payload);
}
function verify(token) {
    if (!process.env.ADMIN_PASSWORD || typeof token !== 'string' || token.indexOf('.') < 0) return false;
    const [payload, sig] = token.split('.');
    const want = sign(payload);
    if (!sig || sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return false;
    try { return JSON.parse(Buffer.from(payload, 'base64url').toString()).exp > Date.now(); } catch (e) { return false; }
}
function checkPassword(pw) {
    const real = process.env.ADMIN_PASSWORD || '';
    if (!real || typeof pw !== 'string') return false;
    const a = crypto.createHash('sha256').update(pw).digest(), b = crypto.createHash('sha256').update(real).digest();
    return crypto.timingSafeEqual(a, b);
}
function isAdmin(req) {
    const h = req.headers['authorization'] || '';
    return verify(h.replace(/^Bearer\s+/i, ''));
}
module.exports = { issue, verify, checkPassword, isAdmin };
