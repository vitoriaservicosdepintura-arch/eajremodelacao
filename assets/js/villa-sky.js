/* Vista geral: céu, casa e água desenhados ao vivo (manhã → pôr do sol → noite),
   com o título escrito em relevo na própria água. */
(function () {
    'use strict';
    var root = document.querySelector('[data-vx]'); if (!root) return;
    var stage = root.querySelector('.vx-stage'), still = root.querySelector('.vx-still[data-s="villas"]'), h1 = root.querySelector('.vx-h h1');
    if (!stage || !still || !h1) return;
    var cv = document.createElement('canvas'); cv.className = 'vx-sky'; cv.setAttribute('aria-hidden', 'true');
    var gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }); if (!gl) return;
    var WL = 850 / 1280; /* linha de água dentro da imagem (0 = topo) */

    var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    var FS = [
        'precision highp float;',
        'uniform vec2 R;uniform float T,D,A,P,F;uniform vec4 Q,X;uniform sampler2D SD,SN,TX;',
        'float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
        'float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}',
        'float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}',
        'vec3 tri(vec3 a,vec3 b,vec3 c){return D<.6?mix(a,b,smoothstep(0.,.6,D)):mix(b,c,smoothstep(.6,1.,D));}',
        /* posição do sol / lua, em píxeis */
        'vec2 orb(float wl){vec2 sun=vec2(R.x*mix(.76,.2,smoothstep(0.,.65,D)),wl-R.y*mix(.20,.075,smoothstep(0.,.62,D)));vec2 moon=vec2(R.x*.77,wl-R.y*.27);return D<.72?sun:moon;}',
        'vec3 sky(vec2 c,float wl,float detail){',
        ' float h=clamp((wl-c.y)/(R.y*.62),0.,1.);',
        ' vec3 zen=tri(vec3(.25,.47,.82),vec3(.30,.29,.55),vec3(.008,.016,.052));',
        ' vec3 hor=tri(vec3(1.,.80,.62),vec3(1.,.55,.38),vec3(.075,.105,.21));',
        ' vec3 col=mix(hor,zen,pow(h,.62));',
        ' float night=smoothstep(.68,.96,D);vec2 o=orb(wl);float d=length(c-o)/R.y;',
        ' if(night>0.&&detail>.5){',
        '  vec2 g=c/3.2;vec2 id=floor(g);float s=hs(id);if(s>.986){float tw=.6+.4*sin(T*(1.5+hs(id+3.)*3.)+s*90.);col+=night*tw*smoothstep(.55,.1,length(fract(g)-.5))*(.5+hs(id+7.))*h*1.4;}',
        '  col+=night*vec3(.05,.055,.09)*smoothstep(.45,.9,fbm(vec2(c.x+c.y*.9,c.x*.35-c.y)/R.y*4.))*h;',
        '  float k=floor(T/7.),f=fract(T/7.);if(f<.13){vec2 a=vec2(R.x*(.15+.6*hs(vec2(k,1.))),wl-R.y*(.34+.14*hs(vec2(k,2.))));vec2 dir=normalize(vec2(1.,.45));vec2 q=c-a-dir*f*R.y*1.6;float al=dot(q,dir),ac=abs(q.x*dir.y-q.y*dir.x);col+=night*vec3(.8,.85,1.)*smoothstep(1.6,0.,ac)*smoothstep(-70.,0.,al)*step(al,0.)*(1.-f/.13);}',
        ' }',
        ' vec3 sc=mix(vec3(1.,.93,.76),vec3(1.,.66,.36),smoothstep(.1,.6,D));float sunv=1.-smoothstep(.64,.74,D);',
        ' col+=sunv*sc*(.36*exp(-d*9.)+.16*exp(-d*2.6));col=mix(col,sc*1.12,sunv*smoothstep(.030,.026,d));',
        ' float moonv=smoothstep(.74,.9,D);if(moonv>0.){float m=smoothstep(.033,.030,d);vec3 mc=vec3(.93,.94,.9)*(.82+.3*fbm(c/R.y*70.));float sh=smoothstep(.026,.040,length(c-o-vec2(.020,-.008)*R.y)/R.y);col=mix(col,mc,moonv*m*(.12+.88*sh));col+=moonv*vec3(.35,.45,.7)*(.20*exp(-d*14.)+.08*exp(-d*3.));}',
        /* nuvens */
        ' float hh=max((wl-c.y)/R.y,0.);vec2 p=vec2((c.x-R.x*.5)/R.y/(hh+.11),1.6/(hh+.11));p.x+=T*.018;p.y+=T*.006;',
        ' float n=fbm(p*vec2(.9,.62)),m2=fbm(p*vec2(2.7,1.9)+n*2.);float cl=smoothstep(.50,.82,n*.72+m2*.38)*smoothstep(.0,.05,hh);',
        ' vec3 lit=tri(vec3(1.,.96,.92),vec3(1.,.64,.50),vec3(.16,.19,.31));vec3 dk=tri(vec3(.66,.69,.82),vec3(.48,.32,.47),vec3(.035,.045,.095));',
        ' vec3 cc=mix(lit,dk,smoothstep(.55,.95,m2));cc+=sc*exp(-d*5.)*.35*sunv+moonv*vec3(.2,.24,.36)*exp(-d*7.);',
        ' col=mix(col,cc,cl*.86);',
        ' return col;}',
        /* casas e montes (com transparência) */
        'vec4 land(vec2 uv){if(uv.y<0.||uv.y>1.)return vec4(0.);float x=abs(mod(uv.x+1.,2.)-1.);vec2 u=vec2(x,uv.y);vec4 a=texture2D(SD,u),b=texture2D(SN,u);float k=smoothstep(.18,.82,D);vec4 m=mix(a,b,k);',
        ' vec3 hz=tri(vec3(.72,.78,.90),vec3(.55,.36,.42),vec3(.04,.06,.12));m.rgb=mix(m.rgb,hz,.45*smoothstep(.565,.47,uv.y));m.rgb*=mix(1.,.93,1.-k);',
        ' m.rgb*=mix(vec3(1.),vec3(1.08,.9,.8),(1.-abs(D-.55)*2.2)*step(abs(D-.55),.45));return m;}',
        'vec3 above(vec2 c,float wl,float detail){vec3 s=sky(c,wl,detail);vec2 uv=(c-Q.xy)/Q.zw;vec4 l=land(uv);vec3 col=mix(s,l.rgb,l.a);',
        ' float mist=(1.-smoothstep(0.,.45,D))*exp(-abs(wl-c.y)/(R.y*.022))*(.35+.3*fbm(vec2(c.x/R.y*7.-T*.09,c.y/R.y*30.)));return mix(col,vec3(1.,.9,.82),mist*.55);}',
        'float wave(vec2 p){return ns(p+vec2(T*.35,T*.55))*.55+ns(p*2.1+vec2(-T*.6,T*.4))*.3+ns(p*4.7+vec2(T*.8,-T*.9))*.15;}',
        'vec3 water(vec2 c,float wl){',
        ' float dy=(c.y-wl)/R.y;float z=1./(dy+.035);vec2 wp=vec2((c.x-R.x*.5)/R.y*z*3.2,z*2.6);',
        ' float e=.09;float w0=wave(wp),wx=wave(wp+vec2(e,0.))-w0,wz=wave(wp+vec2(0.,e))-w0;vec2 n=vec2(wx,wz)/e;',
        ' float amp=smoothstep(0.,.14,dy);',
        /* letras em relevo: empurram a superfície e apanham a luz */
        ' vec2 tu=(c-X.xy)/X.zw;tu+=n*amp*.0018*vec2(1.,1.8);float tx=0.,soft=0.,pen=0.;vec2 tn=vec2(0.);',
        ' if(tu.x>0.&&tu.x<1.&&tu.y>0.&&tu.y<1.){vec4 t0=texture2D(TX,tu);float rv=smoothstep(t0.b-.012,t0.b+.012,P)*F;tx=t0.r*rv;soft=t0.g*rv;pen=t0.r*exp(-pow((P-t0.b)*45.,2.))*F*step(P,1.);vec2 px=1.6/X.zw;tn=vec2(texture2D(TX,tu+vec2(px.x,0.)).g-texture2D(TX,tu-vec2(px.x,0.)).g,texture2D(TX,tu+vec2(0.,px.y)).g-texture2D(TX,tu-vec2(0.,px.y)).g)*rv;}',
        ' vec2 rc=vec2(c.x+n.x*R.y*.020*amp-tn.x*26.,wl-(c.y-wl)*.92+n.y*R.y*.045*amp-tn.y*34.-1.);rc.y=min(rc.y,wl-1.);',
        ' vec3 ref=above(rc,wl,0.);',
        ' float st=dy*R.y*.10+2.;vec3 r2=above(rc+vec2(0.,-st),wl,0.),r3=above(vec2(rc.x,min(rc.y+st,wl-1.)),wl,0.);ref=(ref*2.+r2+r3)*.25;',
        ' float fr=mix(.93,.46,smoothstep(0.,.42,dy));vec3 deep=tri(vec3(.04,.19,.26),vec3(.10,.07,.16),vec3(.004,.012,.030));',
        ' vec3 col=mix(deep,ref,fr);col*=.94+.13*(w0-.5)*2.*amp;col+=vec3(n.y)*.018*amp*tri(vec3(1.),vec3(1.,.7,.55),vec3(.35,.45,.75));',
        /* caminho de luz do sol ou da lua */
        ' vec2 o=orb(wl);float path=exp(-pow((c.x-o.x+n.x*14.)/(R.y*(.025+dy*.20)),2.));float sp=pow(clamp(ns(wp*vec2(5.,9.)+vec2(T*1.7,-T*2.3))*ns(wp*vec2(7.,4.)-vec2(T*1.1,T*.9))*1.9,0.,1.),4.);',
        ' vec3 lc=tri(vec3(1.,.93,.74),vec3(1.,.64,.34),vec3(.62,.72,.95));col+=lc*path*(sp*2.1+.07)*smoothstep(0.,.02,dy)*(1.-.85*soft);',
        ' if(tx>0.||soft>0.){float light=clamp(tn.y*2.4+tn.x*.9,-1.,1.);',
        '  col=mix(col,vec3(.04,.13,.22),soft*(1.-tx)*min(1.,soft*.6+.4)*mix(.95,.3,smoothstep(.3,.9,D)));',
        '  vec3 glass=mix(col,vec3(.93,.97,1.),.70+.08*(w0-.5));col=mix(col,glass,tx*.96);',
        '  col+=vec3(1.,.97,.92)*max(light,0.)*.75+vec3(.5,.8,1.)*tx*sp*.5;col*=1.-max(-light,0.)*.42;}',
        ' col+=vec3(1.,.86,.55)*pen*1.1;',
        ' col*=1.-.25*smoothstep(.25,.62,dy);return col;}',
        'void main(){vec2 c=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);float wl=Q.y+A*Q.w;',
        ' vec3 col;if(c.y<wl){col=above(c,wl,1.);',
        '  float dayb=1.-smoothstep(.2,.45,D);if(dayb>0.){for(int i=0;i<5;i++){float f=float(i);vec2 b=vec2(mod(T*R.x*(.030+.004*f)+R.x*(.13*f+.1),R.x*1.3)-R.x*.15,wl-R.y*(.20+.026*mod(f*2.3,4.))+sin(T*.7+f*2.)*R.y*.008);vec2 q=(c-b)/(R.y*.008);float flap=.35+.3*sin(T*7.+f*1.9);float v=abs(q.y+abs(q.x)*flap-abs(q.x)*abs(q.x)*.25);col=mix(col,vec3(.16,.15,.2),dayb*smoothstep(.20,.04,v)*.8*step(abs(q.x),1.));}}}',
        ' else col=water(c,wl);',
        ' col+=(hs(c)-.5)/255.;gl_FragColor=vec4(col,1.);}'
    ].join('\n');

    function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.warn('céu: ' + gl.getShaderInfoLog(o)); return null; } return o; }
    var v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS); if (!v || !f) return;
    var pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var at = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    var U = {}; ['R', 'T', 'D', 'A', 'P', 'F', 'Q', 'X', 'SD', 'SN', 'TX'].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });

    function tex(unit, src) {
        var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
        [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); });
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        return t;
    }
    var ver = (document.currentScript && document.currentScript.src.split('?')[1]) || '', loaded = 0, imgs = ['vil-d', 'vil-n'].map(function (n, i) {
        var im = new Image(); im.onload = function () { tex(i, im); if (++loaded === 2) start(); }; im.src = 'assets/img/villa/' + n + '.webp?' + ver; return im;
    });

    var FONT = '"EAJ Escrita", "Dancing Script", cursive';
    var frases = root.querySelectorAll('.vx-frases li'), txT = null, txc = document.createElement('canvas'), said = '', box = [0, 0, 1, 1];
    var fi = 0, clock = 0, pos = 0, fade = 1;
    function words(w, H, wlPx, scale, text) {
        var key = text + '|' + w + '|' + H + '|' + Math.round(wlPx); if (key === said) return; said = key;
        var narrow = w / scale < 700, fs = Math.round((narrow ? Math.min(42, w / scale * .105) : Math.min(54, w / scale * .042)) * scale), cx = txc.getContext('2d');
        var reserve = (narrow ? 196 : 140) * scale, max = narrow ? w * .90 : w * .88, f, lines, lh, pad, bh, bw = w;
        /* reduz a letra até o bloco caber entre a margem da água e o botão */
        for (;;) {
            f = '700 ' + fs + 'px ' + FONT; cx.font = f; lines = []; var line = '';
            text.split(' ').forEach(function (wd) { var t = line ? line + ' ' + wd : wd; if (cx.measureText(t).width > max && line) { lines.push(line); line = wd; } else line = t; }); if (line) lines.push(line);
            lh = Math.round(fs * 1.16); pad = Math.round(fs * .4); bh = lines.length * lh + pad * 2;
            if (bh - pad <= H - wlPx - reserve || fs <= 24 * scale) break;
            fs -= 2;
        }
        txc.width = bw; txc.height = bh; cx.font = f; cx.textAlign = 'center'; cx.textBaseline = 'middle';
        cx.fillStyle = '#000'; cx.fillRect(0, 0, bw, bh); cx.globalCompositeOperation = 'lighter';
        var wide = lines.map(function (l) { return cx.measureText(l).width + fs * .5; }), total = wide.reduce(function (a, b) { return a + b; }, 0), done = 0;
        /* canal azul = ordem da escrita: da esquerda para a direita, linha a linha */
        lines.forEach(function (l, i) {
            var x0 = (bw - wide[i]) / 2, g = cx.createLinearGradient(x0, 0, x0 + wide[i], 0), at = function (v) { return 'rgb(0,0,' + Math.round(10 + 235 * v) + ')'; };
            g.addColorStop(0, at(done / total)); done += wide[i]; g.addColorStop(1, at(done / total));
            var y0 = i ? pad + lh * i : 0, y1 = i === lines.length - 1 ? bh : pad + lh * (i + 1);
            cx.fillStyle = g; cx.fillRect(x0, y0, wide[i], y1 - y0);
        });
        lines.forEach(function (l, i) {
            var y = pad + lh * (i + .5);
            cx.shadowColor = '#0f0'; cx.shadowBlur = fs * .11; cx.shadowOffsetX = 20000; cx.fillStyle = '#000'; cx.fillText(l, bw / 2 - 20000, y);
            cx.shadowColor = 'transparent'; cx.shadowBlur = 0; cx.shadowOffsetX = 0; cx.fillStyle = '#f00'; cx.fillText(l, bw / 2, y);
        });
        cx.globalCompositeOperation = 'source-over';
        var room = H - wlPx - reserve, top = wlPx + Math.max(2 * scale, Math.min(H * .06, (room - bh) / 2));
        box = [0, top, bw, bh];
        gl.activeTexture(gl.TEXTURE2); if (!txT) txT = tex(2); gl.bindTexture(gl.TEXTURE_2D, txT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, txc);
    }
    /* escreve a frase, deixa ler, apaga suavemente e passa à seguinte */
    function write(dt) {
        var text = (frases[fi] ? frases[fi].textContent : h1.textContent).replace(/\s+/g, ' ').trim();
        if (still_) { pos = 1.1; fade = 1; return text; }
        clock += dt / 1000;
        var dur = .8 + text.length * .06, hold = 2.4, out = .8;
        pos = clock < dur ? clock / dur : 1.06; fade = clock > dur + hold ? Math.max(0, 1 - (clock - dur - hold) / out) : 1;
        if (clock > dur + hold + out) { clock = 0; pos = 0; fade = 1; fi = (fi + 1) % Math.max(1, frases.length); return write(0); }
        return text;
    }

    var raf = 0, last = 0, t0 = performance.now(), cur = null, still_ = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function frame(now) {
        raf = requestAnimationFrame(frame);
        var on = root.dataset.state === 'villas' && !root.classList.contains('is-moving');
        cv.classList.toggle('on', on);
        if (!on || document.hidden || now - last < 32) return;
        var sr = stage.getBoundingClientRect(); if (sr.bottom < 0 || sr.top > window.innerHeight) return;
        var dt = Math.min(100, now - last); last = now;
        var scale = Math.min(window.devicePixelRatio || 1, 1.35), w = Math.round(sr.width * scale), H = Math.round(sr.height * scale);
        if (cv.width !== w || cv.height !== H) { cv.width = w; cv.height = H; gl.viewport(0, 0, w, H); }
        var goal = (parseFloat(root.style.getPropertyValue('--t')) || 0);
        cur = cur === null ? goal : cur + (goal - cur) * Math.min(1, dt / 160);
        var r = still.getBoundingClientRect(), q = [(r.left - sr.left) * scale, (r.top - sr.top) * scale, r.width * scale, r.height * scale];
        words(w, H, q[1] + WL * q[3], scale, write(dt));
        gl.uniform2f(U.R, w, H); gl.uniform1f(U.T, still_ ? 3 : (now - t0) / 1000); gl.uniform1f(U.D, cur); gl.uniform1f(U.A, WL); gl.uniform1f(U.P, pos); gl.uniform1f(U.F, fade);
        gl.uniform4fv(U.Q, q); gl.uniform4fv(U.X, box); gl.uniform1i(U.SD, 0); gl.uniform1i(U.SN, 1); gl.uniform1i(U.TX, 2);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function start() {
        stage.appendChild(cv); root.classList.add('has-sky'); raf = requestAnimationFrame(frame);
        if (document.fonts && document.fonts.load) document.fonts.load('700 40px "EAJ Escrita"').then(function () { said = ''; });
    }
    cv.addEventListener('webglcontextlost', function () { cancelAnimationFrame(raf); cv.remove(); root.classList.remove('has-sky'); });
    })();
