'use strict';
/* Assistente do site: responde só sobre a EAJ Remodelações e obras; quando o cliente quer orçamento,
   recolhe os dados e cria um pedido no painel (com a conversa). IA: Groq (GROQ_API_KEY). */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { send, readJSONBody, handle } = require('./_lib/http');
const store = require('./_lib/store');
const groq = require('./_lib/groq');

let siteText = null;
function strip(html) {
    return html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
        .replace(/<(br|p|div|li|h[1-6]|section|article|figure|footer|header)[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"')
        .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}
function knowledge(c) {
    if (!siteText) {
        try { siteText = strip(fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8')).slice(0, 9000); } catch (e) { siteText = ''; }
    }
    const ct = (c && c.contacts) || {};
    const extra = [];
    extra.push('Contactos atuais: telefone ' + (ct.phone || '+351 911 103 256') + ', email ' + (ct.email || 'geral@eajremodelacoes.com') + ', morada ' + (ct.address || 'Rua 2, 31, 2440-474 Batalha') + '.');
    if (c && c.texts) {
        const t = Object.values(c.texts).filter(v => typeof v === 'string').join(' | ');
        if (t) extra.push('Textos atualizados no site (têm prioridade): ' + t.slice(0, 3000));
    }
    if (c && Array.isArray(c.reviews) && c.reviews.length) extra.push('Avaliações reais publicadas no Google: ' + c.reviews.slice(0, 10).map(r => r.nome + ' (' + r.estrelas + '/5): ' + r.texto).join(' | ').slice(0, 2500));
    return siteText + '\n' + extra.join('\n');
}
const LANG = { pt: 'português de Portugal', en: 'English', es: 'español' };

module.exports = handle(async (req, res) => {
    if (req.method !== 'POST') return send(res, 405, { error: 'Método não permitido' });
    const b = await readJSONBody(req, 60000);
    const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-16)
        .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .map(m => ({ role: m.role, content: m.content.slice(0, 1200) }));
    if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return send(res, 400, { error: 'Mensagem vazia' });
    const cid = /^[a-z0-9]{8,40}$/i.test(b.cid || '') ? b.cid : crypto.randomBytes(8).toString('hex');
    const lang = LANG[b.lang] ? b.lang : 'pt';
    const c = await store.readJSON('cms/content.json', {}).catch(() => ({}));

    const system = [
        'És o assistente virtual do site da EAJ Remodelações, empresa de remodelações com sede na Batalha (Portugal) que faz obras em todo o país, fundada em 2026 pelos irmãos Érica, Alexandre e Jéssica.',
        'Responde sempre em ' + LANG[lang] + ' (ou no idioma em que o cliente escrever), de forma simpática, clara e curta (no máximo 90 palavras). Texto simples, sem markdown; podes usar listas curtas com "• ".',
        'Responde APENAS sobre: a empresa, os serviços, remodelações e obras em casa (cozinhas, casas de banho, pintura, pladur, eletricidade, canalização, carpintaria, alvenaria), orçamentos, zonas de trabalho, prazos e contactos, e dicas gerais de remodelação. Para qualquer outro tema, diz com simpatia que só podes ajudar com remodelações e com a EAJ, e propõe ajudar com um orçamento.',
        'Nunca inventes preços, valores por m², prazos exatos, certificações, número de obras feitas ou avaliações. Explica que o valor depende da obra e que a equipa prepara um orçamento sem compromisso, normalmente com visita ao local, e responde em até 24 horas. Podes explicar os fatores que influenciam o preço.',
        'Quando o cliente quiser orçamento ou ser contactado, pede, uma ou duas coisas de cada vez: tipo de obra, localidade, breve descrição, nome e telefone (email opcional). Quando tiveres pelo menos nome, telefone e tipo de obra, confirma o resumo e diz que a equipa vai contactar em até 24 horas.',
        'Usa só a informação abaixo sobre o site. Se não souberes, diz que a equipa responde por telefone ou email.',
        'Responde só com JSON: {"reply":"texto para o cliente","lead":null ou {"nome":"","telefone":"","email":"","servico":"","localidade":"","mensagem":"resumo do que o cliente quer"},"acao":null ou "formulario" ou "telefone" ou "whatsapp"}. Preenche "lead" só quando tiveres nome e telefone dados pelo cliente nesta conversa.',
        '--- INFORMAÇÃO DO SITE ---', knowledge(c)
    ].join('\n');

    let out;
    try {
        out = await groq.chat({ system, messages: msgs, json: true, maxTokens: 700, temperature: 0.35 });
    } catch (e) {
        return send(res, e.status === 503 ? 503 : 502, { error: e.status === 503 ? 'O assistente ainda não está ligado.' : 'O assistente não respondeu.' });
    }
    const reply = typeof out.reply === 'string' && out.reply.trim() ? out.reply.trim().slice(0, 1500) : '';
    let leadSaved = false;
    const L = out.lead;
    if (L && typeof L === 'object' && String(L.nome || '').trim() && String(L.telefone || '').replace(/\D/g, '').length >= 9) {
        const mark = 'chat/' + cid + '.json';
        const already = await store.readJSON(mark, null);
        if (!already) {
            const now = Date.now(), id = now + '-' + crypto.randomBytes(4).toString('hex');
            const s = (v, n) => String(v || '').trim().slice(0, n);
            const lead = {
                id, nome: s(L.nome, 120), telefone: s(L.telefone, 40), email: s(L.email, 160), servico: s(L.servico, 80) || 'Por definir',
                mensagem: [s(L.mensagem, 3000), L.localidade ? 'Localidade: ' + s(L.localidade, 80) : ''].filter(Boolean).join('\n'),
                pagina: 'Assistente do site', criadoEm: new Date(now).toISOString(), estado: 'novo', lido: false, notas: '', canal: 'assistente',
                conversa: msgs.concat(reply ? [{ role: 'assistant', content: reply }] : []).slice(-20),
                origem: { navegador: s(req.headers['user-agent'], 300), idioma: lang, cidade: s(decodeURIComponent(req.headers['x-vercel-ip-city'] || ''), 80), pais: s(req.headers['x-vercel-ip-country'], 8) },
                historico: [{ em: new Date(now).toISOString(), acao: 'Pedido recebido pelo assistente do site' }]
            };
            await store.writeJSON('leads/' + id + '.json', lead);
            await store.writeJSON(mark, { id, em: lead.criadoEm });
            leadSaved = true;
        }
    }
    send(res, 200, { reply: reply || '…', acao: ['formulario', 'telefone', 'whatsapp'].includes(out.acao) ? out.acao : null, leadSaved, cid });
});
