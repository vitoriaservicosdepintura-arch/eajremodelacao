/* Sessão do painel: senha única (ADMIN_PASSWORD) e token assinado com HMAC, válido 7 dias. */
'use strict';
const crypto = require('crypto');
const DAY = 86400000;

function secret() {
    const pw = process.env.ADMIN_PASSWORD || '';
    return process.env.ADMIN_SECRET || crypto.createHash('sha256').update('eaj-admin:' + (process.env.ADMIN_EMAIL || '') + ':' + pw).digest('hex');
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
function same(a, b) {
    const x = crypto.createHash('sha256').update(String(a)).digest(), y = crypto.createHash('sha256').update(String(b)).digest();
    return crypto.timingSafeEqual(x, y);
}
/* Email (ADMIN_EMAIL) e senha (ADMIN_PASSWORD) definidos nas variáveis de ambiente da Vercel. */
function checkCredentials(email, pw) {
    const realPw = process.env.ADMIN_PASSWORD || '';
    const realEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    if (!realPw || typeof pw !== 'string') return false;
    const emailOk = !realEmail || same(String(email || '').trim().toLowerCase(), realEmail);
    const pwOk = same(pw, realPw);
    return emailOk && pwOk;
}
function isAdmin(req) {
    const h = req.headers['authorization'] || '';
    return verify(h.replace(/^Bearer\s+/i, ''));
}
module.exports = { issue, verify, checkCredentials, isAdmin };
