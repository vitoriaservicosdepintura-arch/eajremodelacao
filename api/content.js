'use strict';
/* Conteúdo editável do site: GET público, PUT só para o painel. */
const { send, readJSONBody, handle } = require('./_lib/http');
const store = require('./_lib/store');
const auth = require('./_lib/auth');
const FILE = 'cms/content.json';

const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : undefined);
function cleanMap(m, max) {
    const out = {};
    if (m && typeof m === 'object') Object.keys(m).slice(0, 2000).forEach(k => {
        if (/^[a-z0-9.\-]{1,80}$/i.test(k)) { const v = str(m[k], max); if (v !== undefined && v !== '') out[k] = v; }
    });
    return out;
}
const COLOR = /^#[0-9a-f]{3,8}$/i;
function clean(c) {
    c = c || {};
    const tones = {};
    const t = (c.theme && c.theme.tones) || {};
    ['branco', 'laranja', 'preto', 'cinza'].forEach(k => {
        const x = t[k] || {}, o = {};
        ['bg', 'text', 'accent'].forEach(f => { if (COLOR.test(x[f] || '')) o[f] = x[f]; });
        if (Object.keys(o).length) tones[k] = o;
    });
    const fonts = {};
    ['sans', 'serif'].forEach(s => {
        const f = (c.fonts || {})[s];
        if (f && ['default', 'google', 'upload'].includes(f.source)) fonts[s] = { source: f.source, name: str(f.name, 60) || '', url: str(f.url, 300) || '' };
    });
    const rooms = {};
    ['sala', 'cozinha', 'escada', 'banho', 'suite', 'banhosuite', 'quarto2', 'quarto3', 'jardim'].forEach(k => {
        const r = (c.rooms || {})[k];
        if (!r) return;
        const o = {};
        if (str(r.t, 120)) o.t = str(r.t, 120);
        if (str(r.d, 600)) o.d = str(r.d, 600);
        ['w', 'f', 'm', 'e', 'x'].forEach(f => { if (Array.isArray(r[f])) { const a = r[f].map(w => str(w, 80)).filter(Boolean).slice(0, 10); if (a.length) o[f] = a; } });
        if (Object.keys(o).length) rooms[k] = o;
    });
    const tour = { scenes: {} };
    ['exterior', 'entrada', 'sala', 'cozinha', 'escada', 'banho', 'suite', 'banhosuite', 'quarto2', 'quarto3', 'jardim', 'garagem'].forEach(k => {
        const r = ((c.tour || {}).scenes || {})[k]; if (!r) return;
        const o = {};
        if (str(r.src, 400) && /^(\/api\/file\?p=|https:\/\/|assets\/|images\/)/.test(r.src)) o.src = str(r.src, 400);
        if (str(r.t, 80)) o.t = str(r.t, 80);
        if (r.type === 'flat' || r.type === '360') o.type = r.type;
        if (Array.isArray(r.yaw)) { const y = r.yaw.slice(0, 6).map(v => (v === null || v === '' || isNaN(Number(v))) ? null : Math.max(-360, Math.min(360, Number(v)))); if (y.some(v => v !== null)) o.yaw = y; }
        if (Object.keys(o).length) tour.scenes[k] = o;
    });
    const contacts = cleanMap(c.contacts, 200);
    ['instagram', 'facebook', 'googleReviews'].forEach(k => { if (contacts[k] && !/^https:\/\//.test(contacts[k])) delete contacts[k]; });
    const images = cleanMap(c.images, 400);
    Object.keys(images).forEach(k => { if (!/^(\/api\/file\?p=|https:\/\/|assets\/|images\/)/.test(images[k])) delete images[k]; });
    const reviews = (Array.isArray(c.reviews) ? c.reviews : []).slice(0, 60).map(r => ({
        nome: str(r && r.nome, 80) || '', local: str(r && r.local, 60) || '', data: str(r && r.data, 40) || '',
        estrelas: Math.max(1, Math.min(5, parseInt(r && r.estrelas, 10) || 5)), texto: str(r && r.texto, 1500) || '',
        fonte: str(r && r.fonte, 40) || 'Google', link: /^https:\/\//.test(str(r && r.link, 400) || '') ? str(r.link, 400) : ''
    })).filter(r => r.nome.trim() && r.texto.trim());
    const TYPES = ['ba', 'done', 'job', 'svc', 'value', 'step', 'team'];
    const added = (Array.isArray(c.added) ? c.added : []).filter(a => a && /^[a-z0-9]{4,12}$/.test(a.id || '') && TYPES.includes(a.type)).slice(0, 60).map(a => ({ id: a.id, type: a.type }));
    const hidden = (Array.isArray(c.hidden) ? c.hidden : []).filter(k => typeof k === 'string' && /^[a-z0-9.\-]{1,80}$/i.test(k)).slice(0, 100);
    return {
        version: 1,
        added, hidden,
        reviews,
        updatedAt: new Date().toISOString(),
        texts: cleanMap(c.texts, 2000),
        images, contacts, rooms, fonts, tour,
        seo: { title: str((c.seo || {}).title, 120) || '', description: str((c.seo || {}).description, 320) || '' },
        theme: { defaultTone: ['branco', 'laranja', 'preto', 'cinza'].includes((c.theme || {}).defaultTone) ? c.theme.defaultTone : '', tones }
    };
}

module.exports = handle(async (req, res) => {
    if (req.method === 'GET') {
        const c = await store.readJSON(FILE, {});
        return send(res, 200, c, { 'Cache-Control': 'public, max-age=0, s-maxage=5, stale-while-revalidate=30' });
    }
    if (req.method === 'PUT') {
        if (!auth.isAdmin(req)) return send(res, 401, { error: 'Sessão expirada. Entre de novo.' });
        const body = await readJSONBody(req, 1.5e6);
        const prev = await store.readJSON(FILE, null);
        if (prev) await store.writeJSON('cms/history/' + Date.now() + '.json', prev);
        const c = clean(body);
        await store.writeJSON(FILE, c);
        return send(res, 200, c);
    }
    send(res, 405, { error: 'Método não permitido' });
});
