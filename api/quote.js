'use strict';
/* Gestor de orçamentos (só painel).
   GET  ?precos=1         → tabela de preços da empresa (privada)
   PUT  ?precos=1         → guarda a tabela de preços
   POST ?id=<pedido>      → a IA analisa o pedido e as fotografias e devolve uma proposta de orçamento (rascunho)
   PUT  ?id=<pedido>      → guarda o orçamento no pedido (rascunho ou enviado) */
const { send, readJSONBody, handle, query } = require('./_lib/http');
const store = require('./_lib/store');
const auth = require('./_lib/auth');
const groq = require('./_lib/groq');

const PRECOS_FILE = 'privado/precos.json';
/* valores de referência iniciais (mão de obra e materiais correntes) — a empresa deve ajustar no painel */
const PRECOS_BASE = [
    ['Pintura interior de paredes e tetos', 'm²', 7, 12],
    ['Pintura exterior de fachada', 'm²', 12, 20],
    ['Parede ou divisória em pladur', 'm²', 30, 45],
    ['Teto falso em pladur', 'm²', 28, 40],
    ['Reparação de fissuras e barramento', 'm²', 10, 18],
    ['Reboco ou estuque de paredes', 'm²', 15, 25],
    ['Remoção de revestimentos (azulejo, pavimento)', 'm²', 8, 15],
    ['Assentamento de azulejo ou ladrilho (mão de obra)', 'm²', 25, 40],
    ['Pavimento flutuante instalado', 'm²', 18, 35],
    ['Impermeabilização', 'm²', 15, 30],
    ['Tratamento de humidade', 'm²', 20, 45],
    ['Substituição de banheira por base de duche', 'un', 900, 1800],
    ['Base de duche com resguardo instalada', 'un', 450, 900],
    ['Sanita suspensa instalada', 'un', 350, 700],
    ['Móvel com lavatório instalado', 'un', 250, 600],
    ['Ponto de canalização (água ou esgoto)', 'un', 60, 120],
    ['Ponto elétrico (tomada, interruptor, luz)', 'un', 35, 70],
    ['Quadro elétrico novo com certificação', 'un', 450, 900],
    ['Montagem de cozinha (mão de obra)', 'ml', 120, 250],
    ['Roupeiro ou móvel por medida', 'ml', 350, 700],
    ['Reparação de telhado', 'm²', 40, 90],
    ['Remoção de entulho', 'un', 150, 350]
].map(r => ({ servico: r[0], unidade: r[1], min: r[2], max: r[3] }));

const n = (v, d) => { const x = Number(String(v).replace(',', '.')); return isFinite(x) ? x : (d || 0); };
const str = (v, m) => String(v == null ? '' : v).trim().slice(0, m);
function cleanPrecos(list) {
    return (Array.isArray(list) ? list : []).slice(0, 200).map(r => ({ servico: str(r.servico, 120), unidade: str(r.unidade, 12) || 'un', min: Math.max(0, n(r.min)), max: Math.max(0, n(r.max)) })).filter(r => r.servico);
}
function cleanOrc(o, prev) {
    o = o || {};
    const itens = (Array.isArray(o.itens) ? o.itens : []).slice(0, 80).map(i => ({
        descricao: str(i.descricao, 300), quantidade: Math.max(0, n(i.quantidade, 1)), unidade: str(i.unidade, 12) || 'un', preco: Math.max(0, Math.round(n(i.preco) * 100) / 100)
    })).filter(i => i.descricao);
    return {
        numero: str(o.numero, 30) || (prev && prev.numero) || '',
        data: str(o.data, 30) || new Date().toISOString().slice(0, 10),
        validade: Math.max(1, Math.min(365, parseInt(o.validade, 10) || 30)),
        itens,
        iva: [0, 6, 13, 23].includes(Number(o.iva)) ? Number(o.iva) : 23,
        desconto: Math.max(0, Math.min(100, n(o.desconto))),
        prazo: str(o.prazo, 120), resumo: str(o.resumo, 1500), condicoes: str(o.condicoes, 2000), notas: str(o.notas, 2000),
        pressupostos: str(o.pressupostos, 2000), analiseFotos: str(o.analiseFotos, 3000),
        estado: ['rascunho', 'enviado', 'aceite', 'recusado'].includes(o.estado) ? o.estado : 'rascunho',
        geradoPorIA: !!o.geradoPorIA, atualizadoEm: new Date().toISOString(), enviadoEm: o.estado === 'enviado' ? (str(o.enviadoEm, 40) || new Date().toISOString()) : (prev && prev.enviadoEm) || ''
    };
}
async function nextNumber() {
    const y = new Date().getFullYear();
    const c = await store.readJSON('privado/orc-contador.json', {});
    const k = String(y), v = (c[k] || 0) + 1;
    c[k] = v; await store.writeJSON('privado/orc-contador.json', c);
    return 'ORC-' + y + '-' + String(v).padStart(4, '0');
}

module.exports = handle(async (req, res) => {
    if (!auth.isAdmin(req)) return send(res, 401, { error: 'Sessão expirada. Entre de novo.' });
    const q = query(req), id = q.get('id');

    if (q.get('precos')) {
        if (req.method === 'GET') {
            const p = await store.readJSON(PRECOS_FILE, null);
            return send(res, 200, { precos: p && p.length ? p : PRECOS_BASE, base: !(p && p.length) });
        }
        if (req.method === 'PUT') {
            const b = await readJSONBody(req, 200000);
            const p = cleanPrecos(b.precos);
            await store.writeJSON(PRECOS_FILE, p);
            return send(res, 200, { precos: p });
        }
        return send(res, 405, { error: 'Método não permitido' });
    }

    if (!/^[0-9]{13}-[a-f0-9]{8}$/.test(id || '')) return send(res, 404, { error: 'Pedido não encontrado' });
    const file = 'leads/' + id + '.json';
    const lead = await store.readJSON(file, null);
    if (!lead) return send(res, 404, { error: 'Pedido não encontrado' });

    if (req.method === 'PUT') {
        const b = await readJSONBody(req, 300000);
        const orc = cleanOrc(b.orcamento, lead.orcamento);
        if (!orc.numero) orc.numero = await nextNumber();
        const was = lead.orcamento && lead.orcamento.estado;
        lead.orcamento = orc;
        lead.historico = lead.historico || [];
        if (orc.estado === 'enviado' && was !== 'enviado') {
            lead.historico.push({ em: new Date().toISOString(), acao: 'Orçamento ' + orc.numero + ' enviado ao cliente' });
            if (lead.estado === 'novo' || lead.estado === 'contactado') lead.estado = 'orcamento';
        } else if (!was) lead.historico.push({ em: new Date().toISOString(), acao: 'Orçamento ' + orc.numero + ' criado' });
        if (orc.estado === 'aceite' && was !== 'aceite') { lead.estado = 'ganho'; lead.historico.push({ em: new Date().toISOString(), acao: 'Orçamento aceite pelo cliente' }); }
        if (orc.estado === 'recusado' && was !== 'recusado') { lead.estado = 'perdido'; lead.historico.push({ em: new Date().toISOString(), acao: 'Orçamento recusado' }); }
        lead.historico = lead.historico.slice(-50);
        await store.writeJSON(file, lead);
        return send(res, 200, lead);
    }

    if (req.method === 'POST') {
        const b = await readJSONBody(req, 20000);
        const precos = (await store.readJSON(PRECOS_FILE, null)) || PRECOS_BASE;

        /* 1) análise técnica das fotografias, a pensar em quantidades */
        let analise = '';
        if (lead.fotos && lead.fotos.length) {
            const imgs = [];
            for (const p of lead.fotos.slice(0, 4)) {
                const f = await store.getFile(p);
                if (f) imgs.push({ type: f.contentType, data: f.data.toString('base64') });
            }
            if (imgs.length) {
                try {
                    analise = await groq.vision({
                        maxTokens: 900,
                        system: 'És um orçamentista experiente de remodelações em Portugal. Analisa as fotografias de um cliente para preparar um orçamento. Responde em português de Portugal, texto simples. Indica: divisão e estado; materiais existentes; problemas visíveis; trabalhos necessários; estimativa das medidas que se conseguem inferir (áreas em m², metros lineares, número de peças, pontos de água e de luz), dizendo sempre que são aproximadas. Não dês preços.',
                        text: 'Tipo de obra: ' + lead.servico + '\nDescrição do cliente: ' + (lead.mensagem || '(sem descrição)') + (b.notas ? '\nNotas do gestor: ' + str(b.notas, 1500) : ''),
                        images: imgs
                    });
                } catch (e) { analise = lead.analiseIA || ''; }
            }
        }

        /* 2) proposta de orçamento estruturada (os totais são calculados no painel, não pela IA) */
        let out;
        try {
            out = await groq.chat({
                json: true, maxTokens: 2200, temperature: 0.2,
                system: 'És o orçamentista da EAJ Remodelações (Portugal). Preparas uma PROPOSTA de orçamento que o gestor vai rever antes de enviar ao cliente. ' +
                    'Usa a tabela de preços da empresa como referência: escolhe um preço unitário dentro do intervalo (mín–máx), mais perto do máximo quando o trabalho parecer difícil ou o estado for mau. Se um trabalho não estiver na tabela, estima um preço de mercado prudente para Portugal e diz isso nos pressupostos. ' +
                    'Quantidades: usa as medidas indicadas pelo cliente ou pela análise das fotografias; se não houver, assume quantidades típicas e explica nos pressupostos. Inclui apenas trabalhos coerentes com o pedido. Português de Portugal. ' +
                    'Responde só com JSON: {"resumo":"2 a 3 frases para o cliente","itens":[{"descricao":"","quantidade":0,"unidade":"m²|ml|un|vg","preco":0}],"prazo":"prazo estimado de execução","pressupostos":"o que se assumiu","confirmar":"o que confirmar na visita","condicoes":"condições habituais curtas"}',
                messages: [{ role: 'user', content: JSON.stringify({
                    cliente: { nome: lead.nome, tipo_de_obra: lead.servico, descricao: lead.mensagem || '', localidade: (lead.origem && lead.origem.cidade) || '' },
                    analise_das_fotografias: analise || lead.analiseIA || '(sem fotografias)',
                    notas_do_gestor: str(b.notas, 1500),
                    tabela_de_precos: precos
                }) }]
            });
        } catch (e) {
            return send(res, e.status === 503 ? 503 : 502, { error: e.status === 503 ? e.message : 'A IA não conseguiu preparar o orçamento. Tente de novo.' });
        }
        const draft = cleanOrc({
            itens: out.itens, resumo: out.resumo, prazo: out.prazo,
            pressupostos: [out.pressupostos, out.confirmar ? 'A confirmar na visita: ' + out.confirmar : ''].filter(Boolean).join('\n'),
            condicoes: out.condicoes || 'Orçamento sujeito a confirmação após visita ao local. Inclui mão de obra e materiais correntes, salvo indicação em contrário. Pagamento faseado a combinar.',
            analiseFotos: analise, geradoPorIA: true, iva: (lead.orcamento && lead.orcamento.iva) || 23, validade: 30,
            numero: lead.orcamento && lead.orcamento.numero
        });
        return send(res, 200, { orcamento: draft });
    }
    send(res, 405, { error: 'Método não permitido' });
});
