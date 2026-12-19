/* EAJ Remodelações · assistente do site (janela de conversa) */
(function () {
    'use strict';
    var root = document.getElementById('chat');
    if (!root) return;
    var KEY = 'eaj-chat', state = { open: false, msgs: [], cid: null, busy: false };
    try { var s = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (s) { state.msgs = s.msgs || []; state.cid = s.cid || null; } } catch (e) {}
    var launcher = root.querySelector('.chat-launch'), panel = root.querySelector('.chat-panel'), list = root.querySelector('.chat-msgs'),
        form = root.querySelector('.chat-form'), input = root.querySelector('.chat-form textarea'), chips = root.querySelector('.chat-chips'),
        fileIn = root.querySelector('.chat-file'), photoBtn = root.querySelector('.chat-photo');
    function T(pt, en, es) { var L = window.EAJ_LANG; return L === 'en' ? en : L === 'es' ? es : pt; }

    function save() { try { sessionStorage.setItem(KEY, JSON.stringify({ msgs: state.msgs.slice(-30), cid: state.cid })); } catch (e) {} }
    function contacts() { return (window.EAJCMS && window.EAJCMS.contacts()) || {}; }
    function phone() { return contacts().phone || '+351 911 103 256'; }
    function wa() { var d = phone().replace(/\D/g, ''); if (d.length === 9) d = '351' + d; return 'https://wa.me/' + d; }
    function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function fmt(t) { return esc(t).replace(/\n/g, '<br>').replace(/(\+?\d[\d ]{7,}\d)/g, function (n) { return '<a href="tel:' + n.replace(/\s/g, '') + '">' + n + '</a>'; }); }

    function bubble(role, html, opts) {
        var d = document.createElement('div');
        d.className = 'chat-msg ' + (role === 'user' ? 'is-user' : 'is-bot');
        if (!opts || !opts.translatable) d.setAttribute('data-notr', '');
        d.innerHTML = html;
        list.appendChild(d);
        list.scrollTop = list.scrollHeight;
        return d;
    }
    function actions(acao) {
        if (!acao) return;
        var row = document.createElement('div'); row.className = 'chat-acts';
        if (acao === 'formulario') row.innerHTML = '<a class="chat-act" href="#contacto">Abrir formulário de orçamento</a>';
        else if (acao === 'telefone') row.innerHTML = '<a class="chat-act" href="tel:' + phone().replace(/\s/g, '') + '">Ligar ' + esc(phone()) + '</a>';
        else if (acao === 'whatsapp') row.innerHTML = '<a class="chat-act" href="' + wa() + '" target="_blank" rel="noopener">Falar no WhatsApp</a>';
        list.appendChild(row); list.scrollTop = list.scrollHeight;
        var a = row.querySelector('a[href="#contacto"]'); if (a) a.addEventListener('click', function () { toggle(false); });
    }
    function renderAll() {
        list.querySelectorAll('.chat-msg:not(.is-hello), .chat-acts, .chat-typing').forEach(function (n) { n.remove(); });
        state.msgs.forEach(function (m) {
            if (m.fotos) bubble('user', '<div class="chat-pics">' + new Array(m.fotos + 1).join('<span class="chat-pic-ph"><svg class="ico"><use href="#i-camera" /></svg></span>') + '</div>' + (m.texto ? '<span>' + fmt(m.texto) + '</span>' : ''));
            else bubble(m.role, fmt(m.content));
        });
        chips.hidden = state.msgs.length > 0;
    }
    function toggle(open) {
        state.open = open == null ? !state.open : open;
        root.classList.toggle('is-open', state.open);
        launcher.setAttribute('aria-expanded', String(state.open));
        panel.setAttribute('aria-hidden', String(!state.open));
        if (state.open) setTimeout(function () { input.focus(); list.scrollTop = list.scrollHeight; }, 250);
    }
    function sendMsg(text, fotos, previews) {
        text = (text || '').trim();
        if ((!text && !fotos) || state.busy) return;
        if (fotos) {
            var label = '[' + T('Fotografia enviada', 'Photo sent', 'Foto enviada') + (fotos.length > 1 ? ' ×' + fotos.length : '') + ']';
            state.msgs.push({ role: 'user', content: label + (text ? ' ' + text : ''), fotos: fotos.length, texto: text }); save();
            bubble('user', '<div class="chat-pics">' + previews.map(function (u) { return '<img src="' + u + '" alt="">'; }).join('') + '</div>' + (text ? '<span>' + fmt(text) + '</span>' : ''));
        } else {
            state.msgs.push({ role: 'user', content: text }); save();
            bubble('user', fmt(text));
        }
        chips.hidden = true;
        input.value = ''; autosize();
        state.busy = true; form.classList.add('is-busy');
        var typing = document.createElement('div'); typing.className = 'chat-typing'; typing.innerHTML = '<i></i><i></i><i></i>'; list.appendChild(typing); list.scrollTop = list.scrollHeight;
        fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: state.msgs.slice(-16).map(function (m) { return { role: m.role, content: m.content }; }), cid: state.cid, lang: window.EAJ_LANG || 'pt', fotos: fotos || undefined }) })
            .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw d; return d; }); })
            .then(function (d) {
                typing.remove();
                state.cid = d.cid || state.cid;
                state.msgs.push({ role: 'assistant', content: d.reply }); save();
                bubble('bot', fmt(d.reply));
                if (window.EAJVoice) window.EAJVoice.speak(d.reply);
                if (d.leadSaved) bubble('bot', '<span class="chat-ok">✓</span> ' + esc({ en: 'Request sent to the team.', es: 'Solicitud enviada al equipo.' }[window.EAJ_LANG] || 'Pedido enviado à equipa.'));
                actions(d.acao);
            })
            .catch(function () {
                typing.remove();
                var L = window.EAJ_LANG;
                var msg = L === 'en' ? 'I can’t answer right now. You can call us or send the quote form:' : L === 'es' ? 'Ahora no puedo responder. Puede llamarnos o enviar el formulario:' : 'Neste momento não consigo responder. Pode ligar-nos ou enviar o formulário de orçamento:';
                bubble('bot', esc(msg));
                actions('telefone'); actions('formulario');
            })
            .then(function () { state.busy = false; form.classList.remove('is-busy'); });
    }
    function shrink(file) {
        return new Promise(function (resolve, reject) {
            var url = URL.createObjectURL(file), img = new Image();
            img.onload = function () {
                var k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
                var c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
                var du = c.toDataURL('image/jpeg', 0.8);
                resolve({ type: 'image/jpeg', data: du.split(',')[1], preview: du });
            };
            img.onerror = function () { URL.revokeObjectURL(url); reject(); };
            img.src = url;
        });
    }
    photoBtn.addEventListener('click', function () { if (!state.busy) fileIn.click(); });
    fileIn.addEventListener('change', function () {
        var files = Array.prototype.filter.call(fileIn.files || [], function (f) { return /^image\//.test(f.type); }).slice(0, 3);
        fileIn.value = '';
        if (!files.length) return;
        Promise.all(files.map(shrink)).then(function (list) {
            sendMsg(input.value, list.map(function (x) { return { type: x.type, data: x.data }; }), list.map(function (x) { return x.preview; }));
        }).catch(function () { bubble('bot', esc(T('Não consegui abrir essa imagem. Experimente outra fotografia.', 'I couldn’t open that image. Please try another photo.', 'No pude abrir esa imagen. Pruebe con otra foto.'))); });
    });
    function autosize() { input.style.height = 'auto'; input.style.height = Math.min(120, input.scrollHeight) + 'px'; }

    launcher.addEventListener('click', function () { toggle(); });
    root.querySelector('.chat-close').addEventListener('click', function () { toggle(false); });
    root.querySelector('.chat-reset').addEventListener('click', function () { state.msgs = []; state.cid = null; save(); renderAll(); input.focus(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); sendMsg(input.value); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMsg(input.value); } });
    input.addEventListener('input', autosize);
    chips.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) sendMsg(b.textContent); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && state.open) toggle(false); });
    renderAll();
})();
