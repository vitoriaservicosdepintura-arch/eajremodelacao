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
const MAX_FOTOS = 6;
const newId = () => Date.now() + '-' + crypto.randomBytes(4).toString('hex');

/* Fotografias enviadas no assistente: ficam guardadas para a equipa (pedidos/<id>/n.jpg) e a IA faz
   uma análise interna, visível só no painel. Ao cliente nunca se mostra a conclusão. */
async function guardarFotos({ cid, fotos, lang, msgs }) {
    const pendKey = 'chat/' + cid + '-fotos.json';
    const mark = await store.readJSON('chat/' + cid + '.json', null);
    const lead = mark ? await store.readJSON('leads/' + mark.id + '.json', null) : null;
    const pend = lead ? null : await store.readJSON(pendKey, null) || { id: newId(), fotos: [], analises: [] };
    const id = lead ? lead.id : pend.id;
    const atuais = lead ? (lead.fotos || []) : pend.fotos;
    const imgs = [];
    for (const f of fotos) {
        if (atuais.length + imgs.length >= MAX_FOTOS) break;
        const buf = Buffer.from(f.data, 'base64');
        if (!buf.length || buf.length > 1.6e6) continue;
        const pth = 'pedidos/' + id + '/' + (atuais.length + imgs.length) + '.jpg';
        await store.putFile(pth, buf, 'image/jpeg');
        imgs.push({ path: pth, type: 'image/jpeg', data: f.data });
    }
    if (!imgs.length) return { n: 0, limite: atuais.length >= MAX_FOTOS };
    let analise = '';
    try {
        const conversa = msgs.filter(m => m.role === 'user').map(m => m.content).join(' | ').slice(-1500);
        analise = (await groq.vision({
            maxTokens: 600,
            system: 'És o assistente técnico da EAJ Remodelações. Analisas fotografias que um cliente enviou no assistente do site. Esta análise é só para a equipa (o cliente não a vê). ' +
                'Responde em português de Portugal, texto simples sem markdown, no máximo 130 palavras: 1) o que se vê (divisão, materiais, estado, medidas aproximadas); 2) problemas visíveis; 3) trabalhos provavelmente necessários; 4) o que confirmar com o cliente. ' +
                'Linguagem prudente ("parece", "provavelmente"). Se a fotografia não mostrar um espaço ou obra, diz só isso.',
            text: 'O que o cliente escreveu na conversa: ' + (conversa || '(nada)'),
            images: imgs
        })).replace(/\*\*/g, '').slice(0, 2000);
    } catch (e) { console.error('chat foto', e.message); }
    const em = new Date().toISOString();
    if (lead) {
        lead.fotos = atuais.concat(imgs.map(m => m.path));
        if (analise) lead.analiseIA = [lead.analiseIA, analise].filter(Boolean).join('\n\n');
        lead.lido = false;
        lead.historico = (lead.historico || []).concat([{ em, acao: imgs.length + (imgs.length > 1 ? ' fotografias enviadas' : ' fotografia enviada') + ' pelo assistente' + (analise ? ', com análise da IA' : '') }]);
        await store.writeJSON('leads/' + lead.id + '.json', lead);
    } else {
        pend.fotos = atuais.concat(imgs.map(m => m.path));
        if (analise) pend.analises.push(analise);
        await store.writeJSON(pendKey, pend);
    }
    return { n: imgs.length, temPedido: !!lead };
}

function respostaFotos(lang, r, temContacto) {
    const T = {
        pt: { ok: 'Obrigado, recebemos ' + (r.n > 1 ? 'as fotografias' : 'a fotografia') + '. ' + (r.n > 1 ? 'Vão' : 'Vai') + ' ser enviada' + (r.n > 1 ? 's' : '') + ' para análise pela nossa equipa e entraremos em contacto em breve.',
              pede: ' Para podermos falar consigo, diga-me por favor o seu nome, o telefone e a localidade da obra.',
              junto: ' Já juntámos ao seu pedido.', limite: 'Já recebemos o número máximo de fotografias nesta conversa. A equipa vai analisá-las e entraremos em contacto em breve.' },
        en: { ok: 'Thank you, we have received your ' + (r.n > 1 ? 'photos' : 'photo') + '. ' + (r.n > 1 ? 'They' : 'It') + ' will be sent to our team for review and we will contact you shortly.',
              pede: ' So we can reach you, please tell me your name, phone number and where the work is.',
              junto: ' We have added ' + (r.n > 1 ? 'them' : 'it') + ' to your request.', limite: 'We have already received the maximum number of photos in this conversation. The team will review them and contact you shortly.' },
        es: { ok: 'Gracias, hemos recibido ' + (r.n > 1 ? 'las fotos' : 'la foto') + '. ' + (r.n > 1 ? 'Serán enviadas' : 'Será enviada') + ' a nuestro equipo para su análisis y nos pondremos en contacto pronto.',
              pede: ' Para poder contactarle, indíqueme por favor su nombre, teléfono y la localidad de la obra.',
              junto: ' Ya las hemos añadido a su solicitud.', limite: 'Ya hemos recibido el número máximo de fotos en esta conversación. El equipo las analizará y nos pondremos en contacto pronto.' }
    }[lang];
    if (!r.n) return T.limite;
    return T.ok + (r.temPedido ? T.junto : temContacto ? '' : T.pede);
}

module.exports = handle(async (req, res) => {
    if (req.method !== 'POST') return send(res, 405, { error: 'Método não permitido' });
    const b = await readJSONBody(req, 4.4e6);
    const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-16)
        .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .map(m => ({ role: m.role, content: m.content.slice(0, 1200) }));
    const fotos = (Array.isArray(b.fotos) ? b.fotos : []).filter(f => f && /^image\/(jpeg|png|webp)$/.test(f.type) && typeof f.data === 'string').slice(0, 3);
    if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return send(res, 400, { error: 'Mensagem vazia' });
    const cid = /^[a-z0-9]{8,40}$/i.test(b.cid || '') ? b.cid : crypto.randomBytes(8).toString('hex');
    const lang = LANG[b.lang] ? b.lang : 'pt';
    const c = await store.readJSON('cms/content.json', {}).catch(() => ({}));

    if (fotos.length) {
        const r = await guardarFotos({ cid, fotos, lang, msgs });
        const temContacto = msgs.some(m => m.role === 'user' && /(\+?\d[\d\s]{8,})/.test(m.content));
        return send(res, 200, { reply: respostaFotos(lang, r, temContacto), acao: null, leadSaved: false, fotosGuardadas: r.n, cid });
    }
    const pend = await store.readJSON('chat/' + cid + '-fotos.json', null);

    const system = [
        'És o assistente virtual do site da EAJ Remodelações, empresa de remodelações com sede na Batalha (Portugal) que faz obras em todo o país, fundada em 2026 pelos irmãos Érica, Alexandre e Jéssica.',
        'Responde sempre em ' + LANG[lang] + ' (ou no idioma em que o cliente escrever), de forma simpática, clara e curta (no máximo 90 palavras). Texto simples, sem markdown; podes usar listas curtas com "• ".',
        'Responde APENAS sobre: a empresa, os serviços, remodelações e obras em casa (cozinhas, casas de banho, pintura, pladur, eletricidade, canalização, carpintaria, alvenaria), orçamentos, zonas de trabalho, prazos e contactos, e dicas gerais de remodelação. Para qualquer outro tema, diz com simpatia que só podes ajudar com remodelações e com a EAJ, e propõe ajudar com um orçamento.',
        'Nunca inventes preços, valores por m², prazos exatos, certificações, número de obras feitas ou avaliações. Explica que o valor depende da obra e que a equipa prepara um orçamento sem compromisso, normalmente com visita ao local, e responde em até 24 horas. Podes explicar os fatores que influenciam o preço.',
        'Quando o cliente quiser orçamento ou ser contactado, pede, uma ou duas coisas de cada vez: tipo de obra, localidade, breve descrição, nome e telefone (email opcional). Quando tiveres pelo menos nome, telefone e tipo de obra, confirma o resumo e diz que a equipa vai contactar em até 24 horas.',
        'O cliente pode enviar fotografias do espaço pelo botão da câmara. As fotografias vão para análise da equipa: NUNCA descrevas, avalies ou tires conclusões sobre fotografias, nem digas o que precisa de ser feito ou quanto custa com base nelas; diz apenas que serão analisadas pela equipa, que entrará em contacto em breve. Se o cliente perguntar o que achas da fotografia, responde isso mesmo e pede nome e telefone se ainda não os tiveres. As mensagens "[Fotografia enviada]" indicam que o cliente enviou fotografias.',
        pend && pend.fotos.length ? 'Nesta conversa o cliente já enviou ' + pend.fotos.length + ' fotografia(s), que estão guardadas para a equipa. Pede o nome e o telefone para criar o pedido, se ainda não os tiveres.' : '',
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
            const now = Date.now(), id = (pend && pend.id) || (now + '-' + crypto.randomBytes(4).toString('hex'));
            const s = (v, n) => String(v || '').trim().slice(0, n);
            const lead = {
                id, nome: s(L.nome, 120), telefone: s(L.telefone, 40), email: s(L.email, 160), servico: s(L.servico, 80) || 'Por definir',
                mensagem: [s(L.mensagem, 3000), L.localidade ? 'Localidade: ' + s(L.localidade, 80) : ''].filter(Boolean).join('\n'),
                pagina: 'Assistente do site', criadoEm: new Date(now).toISOString(), estado: 'novo', lido: false, notas: '', canal: 'assistente',
                conversa: msgs.concat(reply ? [{ role: 'assistant', content: reply }] : []).slice(-20),
                origem: { navegador: s(req.headers['user-agent'], 300), idioma: lang, cidade: s(decodeURIComponent(req.headers['x-vercel-ip-city'] || ''), 80), pais: s(req.headers['x-vercel-ip-country'], 8) },
                historico: [{ em: new Date(now).toISOString(), acao: 'Pedido recebido pelo assistente do site' }]
            };
            if (pend && pend.fotos.length) {
                lead.fotos = pend.fotos;
                if (pend.analises.length) lead.analiseIA = pend.analises.join('\n\n');
                lead.historico.push({ em: new Date(now).toISOString(), acao: pend.fotos.length + ' fotografia(s) enviada(s) no assistente' + (pend.analises.length ? ', com análise da IA' : '') });
            }
            await store.writeJSON('leads/' + id + '.json', lead);
            await store.writeJSON(mark, { id, em: lead.criadoEm });
            if (pend) { try { await store.remove('chat/' + cid + '-fotos.json'); } catch (e) {} }
            leadSaved = true;
        }
    }
    send(res, 200, { reply: reply || '…', acao: ['formulario', 'telefone', 'whatsapp'].includes(out.acao) ? out.acao : null, leadSaved, cid });
});
