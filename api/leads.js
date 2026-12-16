'use strict';
/* Pedidos de orçamento: POST público (formulário do site); GET/PATCH/DELETE só para o painel. */
const crypto = require('crypto');
const { send, readJSONBody, handle, query } = require('./_lib/http');
const store = require('./_lib/store');
const auth = require('./_lib/auth');
const groq = require('./_lib/groq');
const IMG = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const LANG = { pt: 'português de Portugal', en: 'English', es: 'español' };

const STATUS = ['novo', 'contactado', 'orcamento', 'ganho', 'perdido'];
const s = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const idOk = id => /^[0-9]{13}-[a-f0-9]{8}$/.test(id || '');

module.exports = handle(async (req, res) => {
    if (req.method === 'POST') {
        const b = await readJSONBody(req, 4.4e6);
        if (s(b.website, 100)) return send(res, 200, { ok: true });            /* robô (campo escondido preenchido) */
        const lead = {
            nome: s(b.nome, 120), telefone: s(b.telefone, 40), email: s(b.email, 160),
            servico: s(b.servico, 80) || 'Por definir', mensagem: s(b.mensagem, 4000), pagina: s(b.pagina, 300)
        };
        if (!lead.nome || !lead.telefone) return send(res, 400, { error: 'Nome e telefone são obrigatórios.' });
        if (lead.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) return send(res, 400, { error: 'Email inválido.' });
        const now = Date.now();
        const id = now + '-' + crypto.randomBytes(4).toString('hex');
        Object.assign(lead, {
            id, criadoEm: new Date(now).toISOString(), estado: 'novo', lido: false, notas: '',
            origem: { navegador: s(req.headers['user-agent'], 300), idioma: s(req.headers['accept-language'], 60), cidade: s(decodeURIComponent(req.headers['x-vercel-ip-city'] || ''), 80), pais: s(req.headers['x-vercel-ip-country'], 8) },
            historico: [{ em: new Date(now).toISOString(), acao: 'Pedido recebido pelo site' }]
        });
        /* fotografias enviadas pelo cliente (já reduzidas no navegador) */
        const fotos = (Array.isArray(b.fotos) ? b.fotos : []).filter(f => f && IMG[f.type] && typeof f.data === 'string').slice(0, 4);
        const imgs = [];
        for (let i = 0; i < fotos.length; i++) {
            const buf = Buffer.from(fotos[i].data, 'base64');
            if (!buf.length || buf.length > 1.6e6) continue;
            const pth = 'pedidos/' + id + '/' + i + '.' + IMG[fotos[i].type];
            await store.putFile(pth, buf, fotos[i].type);
            imgs.push({ path: pth, type: fotos[i].type, data: fotos[i].data });
        }
        if (imgs.length) lead.fotos = imgs.map(m => m.path);
        await store.writeJSON('leads/' + id + '.json', lead);

        /* análise preliminar das fotografias com IA (não substitui a visita) */
        let analise = '';
        if (imgs.length) {
            const lang = LANG[b.lang] ? b.lang : 'pt';
            try {
                analise = await groq.vision({
                    maxTokens: 650,
                    system: 'És o assistente técnico da EAJ Remodelações (remodelações em todo o país, sede na Batalha). Analisas fotografias enviadas por clientes com um pedido de orçamento. ' +
                        'Responde em ' + LANG[lang] + ', texto simples sem markdown, no máximo 140 palavras, com esta ordem: 1) o que se vê (divisão, materiais, estado); 2) problemas visíveis, se houver (humidade, fissuras, desgaste, instalações antigas…); 3) trabalhos que provavelmente serão necessários; 4) uma ou duas perguntas úteis para o orçamento. ' +
                        'Nunca dês preços nem prazos. Usa linguagem prudente ("parece", "provavelmente"). Se as fotografias não mostrarem uma obra ou espaço de casa, diz apenas que não consegues analisar e que a equipa vai ver o pedido.',
                    text: 'Tipo de obra: ' + lead.servico + '\nDescrição do cliente: ' + (lead.mensagem || '(sem descrição)'),
                    images: imgs
                });
                analise = analise.replace(/\*\*/g, '').slice(0, 2000);
                lead.analiseIA = analise;
                lead.historico.push({ em: new Date().toISOString(), acao: 'Análise preliminar das fotografias feita pela IA' });
                await store.writeJSON('leads/' + id + '.json', lead);
            } catch (e) { console.error('analise', e.message); }
        }
        return send(res, 201, { ok: true, id, analise, fotos: imgs.length });
    }
    if (!auth.isAdmin(req)) return send(res, 401, { error: 'Sessão expirada. Entre de novo.' });
    const id = query(req).get('id');

    if (req.method === 'GET') {
        if (id) {
            if (!idOk(id)) return send(res, 404, { error: 'Não encontrado' });
            const l = await store.readJSON('leads/' + id + '.json', null);
            return l ? send(res, 200, l) : send(res, 404, { error: 'Não encontrado' });
        }
        const paths = (await store.listPaths('leads/')).filter(p => p.endsWith('.json')).sort().reverse().slice(0, 300);
        const leads = (await Promise.all(paths.map(p => store.readJSON(p, null)))).filter(Boolean);
        return send(res, 200, { leads });
    }
    if (req.method === 'PATCH') {
        if (!idOk(id)) return send(res, 404, { error: 'Não encontrado' });
        const l = await store.readJSON('leads/' + id + '.json', null);
        if (!l) return send(res, 404, { error: 'Não encontrado' });
        const b = await readJSONBody(req, 50000);
        const hist = l.historico || [];
        if (typeof b.lido === 'boolean') l.lido = b.lido;
        if (STATUS.includes(b.estado) && b.estado !== l.estado) { hist.push({ em: new Date().toISOString(), acao: 'Estado: ' + b.estado }); l.estado = b.estado; }
        if (typeof b.notas === 'string') l.notas = s(b.notas, 4000);
        if (typeof b.registo === 'string' && b.registo.trim()) hist.push({ em: new Date().toISOString(), acao: s(b.registo, 200) });
        l.historico = hist.slice(-50);
        await store.writeJSON('leads/' + id + '.json', l);
        return send(res, 200, l);
    }
    if (req.method === 'DELETE') {
        if (!idOk(id)) return send(res, 404, { error: 'Não encontrado' });
        const old = await store.readJSON('leads/' + id + '.json', null);
        await store.remove('leads/' + id + '.json');
        for (const pth of ((old && old.fotos) || [])) { try { await store.remove(pth); } catch (e) {} }
        return send(res, 200, { ok: true });
    }
    send(res, 405, { error: 'Método não permitido' });
});
