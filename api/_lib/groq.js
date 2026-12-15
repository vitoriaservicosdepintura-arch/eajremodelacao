'use strict';
/* IA do site: Groq (o mesmo serviço usado no MkonPay). Chave em GROQ_API_KEY nas variáveis da Vercel. */
const MODELS = [process.env.GROQ_MODEL, 'openai/gpt-oss-120b', 'llama-3.3-70b-versatile', 'openai/gpt-oss-20b'].filter(Boolean);
const URL_ = process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1/chat/completions';

async function chat({ system, messages, json, maxTokens, temperature }) {
    const key = process.env.GROQ_API_KEY;
    if (!key) { const e = new Error('Falta a chave GROQ_API_KEY nas variáveis da Vercel.'); e.status = 503; throw e; }
    let last;
    for (const model of [...new Set(MODELS)]) {
        try {
            const body = {
                model, temperature: temperature == null ? 0.3 : temperature, max_tokens: maxTokens || 900,
                messages: [{ role: 'system', content: system }].concat(messages)
            };
            if (json) body.response_format = { type: 'json_object' };
            if (/gpt-oss/.test(model)) body.reasoning_effort = 'low';
            const r = await fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify(body) });
            const d = await r.json().catch(() => ({}));
            if (!r.ok) { last = new Error((d.error && d.error.message) || ('Groq ' + r.status)); continue; }
            const txt = (((d.choices || [])[0] || {}).message || {}).content || '';
            if (!json) return txt;
            try { return JSON.parse(txt); } catch (e) { const m = txt.match(/\{[\s\S]*\}/); if (m) return JSON.parse(m[0]); last = e; }
        } catch (e) { last = e; }
    }
    throw last || new Error('IA indisponível');
}
module.exports = { chat };
