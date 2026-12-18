// Torneo Americano y Mexicano: parejas que rotan, rondas, resultados en vivo y tabla.
// Todo queda guardado en el teléfono (localStorage 'torneo'), así que funciona sin conexión.
(function(){
'use strict';
const KEY='torneo';
const rnd=n=>Math.floor(Math.random()*n);
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const rot=(a,r)=>a.map((_,i)=>a[(i+r)%a.length]);

// ================= Lógica (sin pantalla) =================
// Rondas para que todos jueguen una vez con cada uno de los demás (método del círculo).
const ciclo=n=>n%2?n:n-1;
const maxCanchas=n=>Math.max(1,Math.floor(n/4));

function historial(T,hasta){
  const n=T.jug.length,mk=()=>Array.from({length:n},()=>Array(n).fill(0));
  const comp=mk(),riv=mk(),desc=Array(n).fill(0),jug=Array(n).fill(0);
  T.rondas.slice(0,hasta).forEach(R=>{
    R.d.forEach(p=>desc[p]++);
    R.m.forEach(m=>{
      [m.a,m.b].forEach(e=>{comp[e[0]][e[1]]++;comp[e[1]][e[0]]++;e.forEach(x=>jug[x]++)});
      m.a.forEach(x=>m.b.forEach(y=>{riv[x][y]++;riv[y][x]++}));
    });
  });
  return{comp,riv,desc,jug};
}

// Arma los partidos con las parejas dadas, repitiendo rivales lo menos posible.
function agrupar(pares,riv){
  const costo=o=>{let c=0;for(let i=0;i<o.length;i+=2)o[i].forEach(x=>o[i+1].forEach(y=>{const v=riv[x][y];c+=v*v+v}));return c};
  let best=pares,bc=Infinity;
  for(let t=0;t<40&&bc>0;t++){
    const o=shuffle(pares);let c=costo(o),mejora=true;
    while(mejora){mejora=false;
      for(let i=0;i<o.length;i++)for(let j=i+1;j<o.length;j++){
        if((i>>1)===(j>>1))continue;
        [o[i],o[j]]=[o[j],o[i]];const c2=costo(o);
        if(c2<c){c=c2;mejora=true}else[o[i],o[j]]=[o[j],o[i]];
      }
    }
    if(c<bc){bc=c;best=o.slice()}
  }
  const m=[];for(let i=0;i<best.length;i+=2)m.push({a:best[i].slice(),b:best[i+1].slice(),s:null});
  return m;
}

// Arma partidos con jugadores sueltos: compañeros que no se repitan (lo más importante) y rivales variados.
function armar(act,H){
  const C=H.comp,V=H.riv;
  const div=g=>{let b=null,bc=Infinity;[[0,1,2,3],[0,2,1,3],[0,3,1,2]].forEach(o=>{
    const a=[g[o[0]],g[o[1]]],z=[g[o[2]],g[o[3]]],cp=C[a[0]][a[1]],cz=C[z[0]][z[1]];
    let c=100*(cp*cp+cp+cz*cz+cz);a.forEach(x=>z.forEach(y=>{const v=V[x][y];c+=v*v+v}));
    if(c<bc){bc=c;b={a,b:z}}});return{p:b,c:bc}};
  const costo=o=>{let c=0;for(let i=0;i<o.length;i+=4)c+=div(o.slice(i,i+4)).c;return c};
  let best=act,bc=Infinity;
  for(let t=0;t<30&&bc>0;t++){
    const o=shuffle(act);let c=costo(o),mejora=true;
    while(mejora){mejora=false;
      for(let i=0;i<o.length;i++)for(let j=i+1;j<o.length;j++){
        if((i>>2)===(j>>2))continue;
        [o[i],o[j]]=[o[j],o[i]];const c2=costo(o);
        if(c2<c){c=c2;mejora=true}else[o[i],o[j]]=[o[j],o[i]];
      }
    }
    if(c<bc){bc=c;best=o.slice()}
  }
  const m=[];for(let i=0;i<best.length;i+=4){const p=div(best.slice(i,i+4)).p;m.push({a:p.a,b:p.b,s:null})}
  return m;
}

function generar(T){
  const n=T.jug.length,R=T.rondas.length,H=historial(T,R),k=Math.min(T.canchas,maxCanchas(n));
  let m=[],d=[];
  if(T.modo==='mexicano'){
    // Descansan los que menos descansaron (y, entre ellos, los que más jugaron).
    const cand=shuffle([...Array(n).keys()]).sort((x,y)=>H.desc[x]-H.desc[y]||H.jug[y]-H.jug[x]);
    d=cand.slice(0,n-4*k);
    // Ronda 1 al azar; después por la tabla: 1º y 4º contra 2º y 3º en cada cancha.
    const orden=R===0?shuffle([...Array(n).keys()]):tabla(T).map(x=>x.i);
    const act=orden.filter(x=>!d.includes(x));
    // Si 1º y 4º ya jugaron juntos, se prueba 1º y 3º contra 2º y 4º para no repetir compañero.
    for(let c=0;c<k;c++){const g=act.slice(c*4,c*4+4);let best=null,bc=Infinity;
      [[0,3,1,2,0],[0,2,1,3,1],[0,1,2,3,40]].forEach(([w,x,y,z,pen])=>{const cc=100*(H.comp[g[w]][g[x]]+H.comp[g[y]][g[z]])+pen;if(cc<bc){bc=cc;best={a:[g[w],g[x]],b:[g[y],g[z]],s:null}}});
      m.push(best)}
  }else if(n===4*k){
    // Todos juegan: método del círculo, cada uno es compañero de todos una vez por ciclo.
    const L=ciclo(n),c=Math.floor(R/L),r=R%L;
    T.ords=T.ords||[];
    if(!T.ords[c])T.ords[c]=shuffle([...Array(n).keys()]);
    const o=T.ords[c],arr=[o[0],...rot(o.slice(1),r)],pares=[];
    for(let i=0;i<n/2;i++)pares.push([arr[i],arr[n-1-i]]);
    m=agrupar(pares,H.riv);
  }else{
    // Hay descansos: primero se reparten parejo y después se buscan compañeros nuevos.
    const cand=shuffle([...Array(n).keys()]).sort((x,y)=>H.desc[x]-H.desc[y]||H.jug[y]-H.jug[x]);
    d=cand.slice(0,n-4*k);
    m=armar(cand.slice(n-4*k),H);
  }
  m.forEach((x,i)=>x.c=i+1);
  return{m,d:d.sort((a,b)=>a-b)};
}

// Tabla: suma los puntos de cada partido. El que descansa suma el promedio de la ronda (como un empate).
function tabla(T){
  const st=T.jug.map((n,i)=>({i,n,pts:0,pj:0,pg:0,pe:0,pp:0,pf:0,pc:0,desc:0}));
  T.rondas.forEach(R=>{
    const hechos=R.m.filter(m=>m.s);
    hechos.forEach(m=>[[m.a,0],[m.b,1]].forEach(([eq,t])=>{const f=m.s[t],c=m.s[1-t];eq.forEach(p=>{const s=st[p];s.pts+=f;s.pf+=f;s.pc+=c;s.pj++;f>c?s.pg++:f<c?s.pp++:s.pe++})}));
    if(hechos.length&&R.d.length){const prom=compensa(R);R.d.forEach(p=>{st[p].pts+=prom;st[p].desc++})}
  });
  return st.sort((a,b)=>b.pts-a.pts||b.pg-a.pg||(b.pf-b.pc)-(a.pf-a.pc)||a.n.localeCompare(b.n));
}
function compensa(R){const h=R.m.filter(m=>m.s);return h.length?Math.round(h.reduce((a,m)=>a+m.s[0]+m.s[1],0)/(2*h.length)):0}

function nombres(txt){
  const out=[];
  String(txt||'').split(/[\n,;]+/).map(s=>s.trim().replace(/\s+/g,' ').slice(0,18)).filter(Boolean).forEach(s=>{
    let v=s,k=2;while(out.some(x=>x.toLowerCase()===v.toLowerCase()))v=s.slice(0,15)+' '+(k++);
    out.push(v);
  });
  return out;
}

function nuevo(o){
  const jug=o.jug.slice(0,24);
  const T={v:1,modo:o.modo==='mexicano'?'mexicano':'americano',jug,pts:o.pts||0,
    canchas:Math.min(Math.max(1,o.canchas||maxCanchas(jug.length)),maxCanchas(jug.length)),
    total:Math.max(1,o.total||Math.min(ciclo(jug.length),7)),rondas:[],ords:[],ver:0,vista:'ronda',fin:false,t0:Date.now()};
  T.rondas.push(generar(T));
  return T;
}

const API={ciclo,maxCanchas,historial,agrupar,generar,tabla,compensa,nombres,nuevo};
if(typeof module!=='undefined'&&module.exports){module.exports=API;return}
window.Torneo=API;

// ================= Pantalla =================
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let T=null;
try{T=JSON.parse(localStorage.getItem(KEY))}catch(e){}
if(T&&!(T.jug&&T.rondas&&T.rondas.length))T=null;
const save=()=>{try{if(T)localStorage.setItem(KEY,JSON.stringify(T));else localStorage.removeItem(KEY)}catch(e){}};
let D=null; // borrador del formulario de inicio
const borrador=()=>{let txt='';try{txt=localStorage.getItem('torneoJug')||''}catch(e){}
  D={modo:'americano',txt,pts:24,canchas:0,total:0}};

const css=`
#tor{align-items:stretch;justify-items:stretch;padding:0;background:var(--bg)}
#tor>.tor{position:relative;background:var(--bg);width:100%;max-width:none;height:100%;max-height:none;border:0;border-radius:0;padding:0;gap:0;display:flex;flex-direction:column;overflow:hidden}
#tor .ajHead{padding-top:calc(12px + env(safe-area-inset-top,0px))}
#tor .ajHead h2{flex:1;font-size:clamp(22px,6.5vw,28px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.torBody{flex:1;overflow:auto;overscroll-behavior:contain;padding:14px max(16px,env(safe-area-inset-right,0px)) calc(24px + env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px));display:grid;gap:18px;align-content:start;width:100%;max-width:760px;margin:0 auto}
.torBody textarea{font:16px/1.5 Barlow,sans-serif;color:var(--ink);background:var(--bg);border:1px solid var(--edge);border-radius:10px;padding:10px 12px;width:100%;min-height:190px;resize:vertical}
.torBody textarea:focus,.tEq input:focus{outline:2px solid var(--court);outline-offset:-1px}
.tStep{display:flex;align-items:center;gap:10px}.tStep .b{width:50px;font-size:22px;font-weight:700}.tStep b{font:800 30px/1 "Barlow Condensed",sans-serif;min-width:44px;text-align:center}
.tSum{font:700 18px/1.3 "Barlow Condensed",sans-serif;color:var(--ball);letter-spacing:.02em;margin:0}
[data-estilo=dia] .tSum{color:#1d5fae}
.tNav{display:grid;grid-template-columns:56px 1fr 56px;align-items:center;gap:8px;text-align:center}
.tNav b{display:block;font:800 30px/1 "Barlow Condensed",sans-serif}.tNav small{color:var(--mute);font-size:14px}
.tNav .b{font-size:26px;font-weight:700;padding:0}
.tMs{display:grid;gap:12px}
@media(min-width:700px){.tMs{grid-template-columns:1fr 1fr}}
.tM{background:var(--card);border:1px solid var(--edge);border-radius:16px;padding:12px 12px 12px 14px;display:grid;gap:8px}
.tMh{display:flex;align-items:center;justify-content:space-between;gap:8px;font:700 13px/1 Barlow,sans-serif;letter-spacing:.09em;text-transform:uppercase;color:var(--mute)}
.tLive{font:700 14px/1 "Barlow Condensed",sans-serif;letter-spacing:.03em;color:#13240a;background:var(--ball);border:0;border-radius:999px;padding:8px 14px;cursor:pointer;text-transform:none}
.tEq{display:grid;grid-template-columns:minmax(0,1fr) 76px;align-items:center;gap:10px}
.tEq span{font:700 20px/1.15 "Barlow Condensed",sans-serif;text-transform:uppercase;letter-spacing:.02em;overflow-wrap:anywhere}
.tEq.w span{color:var(--ball)}[data-estilo=dia] .tEq.w span{color:#1d5fae}
.tEq.w span::after{content:' ✓';font-size:.85em}
.tEq input{font:800 30px/1 "Barlow Condensed",sans-serif;color:var(--ink);background:var(--bg);border:1px solid var(--edge);border-radius:10px;padding:6px 4px;width:100%;text-align:center;font-variant-numeric:tabular-nums;-moz-appearance:textfield}
.tEq input::-webkit-inner-spin-button,.tEq input::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
.tRest{margin:0;font-size:15px;color:var(--mute)}.tRest b{color:var(--ink)}
.tFoot{display:grid;gap:8px}
.tTab{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
.tTab th{font:700 12px/1 Barlow,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--mute);text-align:right;padding:8px 6px;border-bottom:1px solid var(--edge)}
.tTab td{padding:10px 6px;text-align:right;border-bottom:1px solid var(--edge);font:600 18px/1.1 "Barlow Condensed",sans-serif}
.tTab th:nth-child(2),.tTab td:nth-child(2){text-align:left;width:100%}
.tTab th:first-child,.tTab td:first-child{text-align:center;color:var(--mute)}
.tTab td:nth-child(3){font-weight:800;font-size:22px;color:var(--ink)}
.tTab td small{display:block;font:400 12px/1.2 Barlow,sans-serif;color:var(--mute);margin-top:2px}
.tTab tr.p1 td:first-child{color:#e8c64a}.tTab tr.p2 td:first-child{color:#c8d2de}.tTab tr.p3 td:first-child{color:#d08b4c}
.tPod{display:grid;grid-template-columns:1fr 1.2fr 1fr;align-items:end;gap:8px;text-align:center}
.tPod div{background:var(--card);border:1px solid var(--edge);border-radius:14px 14px 4px 4px;padding:10px 6px;display:grid;gap:4px}
.tPod b{font:800 20px/1.05 "Barlow Condensed",sans-serif;overflow-wrap:anywhere}.tPod i{font-style:normal;font-size:28px}.tPod small{color:var(--mute)}
.tPod .g1{padding:18px 6px;border-color:var(--ball)}.tPod .g1 b{font-size:26px;color:var(--ball)}
[data-estilo=dia] .tPod .g1 b{color:#1d5fae}
.tv{position:absolute;inset:0;background:var(--bg);display:grid;grid-template-rows:auto 1fr auto 1fr auto;gap:10px;padding:calc(12px + env(safe-area-inset-top,0px)) max(14px,env(safe-area-inset-right,0px)) calc(12px + env(safe-area-inset-bottom,0px)) max(14px,env(safe-area-inset-left,0px));z-index:4}
.tvTop{display:flex;justify-content:space-between;align-items:center;gap:8px;font:700 16px/1.2 "Barlow Condensed",sans-serif;color:var(--mute);letter-spacing:.03em}
.tvH{all:unset;position:relative;background:var(--court);border-radius:12px;display:grid;place-content:center;text-align:center;cursor:pointer;color:#fff;box-shadow:inset 0 0 0 3px rgba(255,255,255,.55);container-type:size;overflow:hidden}
.tvH:active{background:#0d4693}
.tvH small{font:700 clamp(16px,6cqh,30px)/1.1 "Barlow Condensed",sans-serif;text-transform:uppercase;letter-spacing:.04em;padding:0 10px}
.tvH b{font:800 clamp(60px,min(62cqh,60cqw),320px)/.95 "Barlow Condensed",sans-serif;font-variant-numeric:tabular-nums}
.tvMid{text-align:center;font:700 18px/1 "Barlow Condensed",sans-serif;color:var(--ball);letter-spacing:.03em}
[data-estilo=dia] .tvMid{color:#1d5fae}
.tvBar{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:8px}
.tvDone{position:absolute;inset:0;background:color-mix(in srgb,var(--bg) 96%,transparent);display:grid;place-content:center;text-align:center;gap:12px;padding:20px;z-index:5}
.tvDone h2{font:800 38px/1.05 "Barlow Condensed",sans-serif;margin:0;color:var(--ball)}
[data-estilo=dia] .tvDone h2{color:#1d5fae}
.tvDone p{margin:0;font:800 54px/1 "Barlow Condensed",sans-serif}
@media(orientation:landscape){.tv{grid-template-columns:1fr auto 1fr;grid-template-rows:auto 1fr auto}.tvTop{grid-column:1/-1}.tvH{grid-row:2}.tvMid{grid-row:2;writing-mode:vertical-rl;transform:rotate(180deg);align-self:center}.tvBar{grid-column:1/-1}}
`;

function montar(){
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  const el=document.createElement('div');el.className='sheet';el.id='tor';el.hidden=true;
  el.innerHTML='<div class="tor" role="dialog" aria-labelledby="torT"><div class="ajHead"><h2 id="torT">Torneo</h2><button class="b" id="torX">Volver al marcador</button></div><div class="torBody" id="torBody"></div><div id="torLive"></div></div>';
  document.body.appendChild(el);
  $('torX').onclick=cerrar;
  el.addEventListener('click',onClick);
  el.addEventListener('input',onInput);
  // Botón en Ajustes
  const b=$('torOpen');if(b)b.onclick=()=>{const s=$('sheet');if(s)s.hidden=true;abrir()};
  const op=$('open');if(op)op.addEventListener('click',txtAjustes);
  // Control Bluetooth: mientras se anota en vivo, los botones suman a cada pareja.
  const orig=window.remoteKey;
  window.remoteKey=k=>{
    if(!$('tor').hidden){if(T&&T.live){if(k==='u')lUndo();else punto(k==='a'?0:1)}return}
    if(orig)orig(k);
  };
}
function txtAjustes(){
  const h=$('torTxt');if(!h)return;
  h.textContent=T?(T.fin?'Torneo terminado: tocá para ver la tabla final.':`Torneo en curso: ronda ${T.rondas.length} de ${T.total}, ${T.jug.length} jugadores.`):'De 4 a 24 jugadores. Las parejas rotan en cada ronda y la app lleva la tabla.';
  const b=$('torOpen');if(b)b.textContent=T&&!T.fin?'Seguir el torneo':'Torneo Americano';
}
function abrir(){if(!T&&!D)borrador();$('tor').hidden=false;render()}
function cerrar(){$('tor').hidden=true}

const nomEq=e=>e.map(p=>T.jug[p]).join(' y ');
const modoTxt=t=>(t.modo==='mexicano'?'Mexicano':'Americano')+(t.pts?' a '+t.pts:' por tiempo');
const faltan=R=>R.m.filter(m=>!m.s).length;
function aviso(t){const e=$('toast');if(!e)return;e.textContent=t;e.classList.add('on');clearTimeout(aviso.t);aviso.t=setTimeout(()=>e.classList.remove('on'),1600)}

function render(){
  const b=$('torBody');
  $('torT').textContent=T?modoTxt(T):'Nuevo torneo';
  if(!T){b.innerHTML=vistaInicio();syncInicio();renderLive();return}
  const tabs=`<div class="seg" id="tTabs"><button data-act="vista" data-v="ronda" class="${T.vista!=='tabla'?'on':''}">Rondas</button><button data-act="vista" data-v="tabla" class="${T.vista==='tabla'?'on':''}">Tabla</button></div>`;
  b.innerHTML=tabs+(T.vista==='tabla'?vistaTabla():vistaRonda());
  renderLive();
}

// ---- Inicio ----
function resumen(){
  const n=nombres(D.txt).length,mc=maxCanchas(n),c=Math.min(D.canchas||mc,mc),tot=D.total||Math.min(ciclo(n),7);
  return{n,mc,c,tot};
}
function vistaInicio(){
  const r=resumen();
  return `<section class="grp"><h3>Formato</h3><div class="card">
    <div class="seg" id="tModo"><button data-act="modo" data-v="americano" class="${D.modo==='americano'?'on':''}">Americano</button><button data-act="modo" data-v="mexicano" class="${D.modo==='mexicano'?'on':''}">Mexicano</button></div>
    <p class="hint">${D.modo==='mexicano'?'Ronda 1 al azar. Después se arma por la tabla: en cada cancha juegan 1º y 4º contra 2º y 3º, así los partidos son cada vez más parejos.':'Cada ronda cambiás de compañero. Con las rondas completas jugás una vez con cada uno, y los rivales se reparten lo más parejo posible.'}</p>
  </div></section>
  <section class="grp"><h3>Jugadores</h3><div class="card">
    <textarea id="tJug" placeholder="Un nombre por línea (o separados por coma)&#10;Ana&#10;Beto&#10;Caro&#10;Dani" autocomplete="off" spellcheck="false">${esc(D.txt)}</textarea>
    <p class="hint" id="tCnt"></p>
  </div></section>
  <section class="grp"><h3>Partidos</h3><div class="card">
    <div class="fld"><span class="ft">Puntos por partido</span><div class="seg" id="tPts">${[16,21,24,32,0].map(v=>`<button data-act="pts" data-v="${v}" class="${D.pts===v?'on':''}">${v||'Por tiempo'}</button>`).join('')}</div>
    <span class="hint">${D.pts?`Cada pelota suma un punto. El partido termina cuando entre las dos parejas llegan a ${D.pts} (por ejemplo ${Math.ceil(D.pts/2)+2}-${Math.floor(D.pts/2)-2}).`:'Se juega hasta que se termina el tiempo y se anota cuántas pelotas ganó cada pareja.'}</span></div>
    <div class="fld"><span class="ft">Canchas</span><div class="tStep"><button class="b" data-act="can" data-v="-1" aria-label="Menos canchas">−</button><b id="tCan"></b><button class="b" data-act="can" data-v="1" aria-label="Más canchas">+</button></div></div>
    <div class="fld"><span class="ft">Rondas</span><div class="tStep"><button class="b" data-act="ron" data-v="-1" aria-label="Menos rondas">−</button><b id="tRon"></b><button class="b" data-act="ron" data-v="1" aria-label="Más rondas">+</button></div><span class="hint" id="tRonTxt"></span></div>
  </div></section>
  <p class="tSum" id="tSum"></p>
  <button class="b y" data-act="empezar" id="tGo">Empezar torneo</button>`;
}
function syncInicio(){
  const r=resumen(),ok=r.n>=4&&r.n<=24;
  $('tCnt').textContent=r.n<4?`${r.n} jugador${r.n===1?'':'es'}. Hacen falta al menos 4.`:r.n>24?`${r.n} jugadores. El máximo es 24.`:`${r.n} jugadores.`+(r.n-4*r.c?` En cada ronda descansa${r.n-4*r.c>1?'n':''} ${r.n-4*r.c} y se van turnando.`:'');
  $('tCan').textContent=r.c;$('tRon').textContent=r.tot;
  $('tRonTxt').textContent=r.n>=4?(D.modo==='americano'?`Para jugar una vez con cada compañero: ${ciclo(r.n)} rondas.`:'En el Mexicano elegís cuántas rondas jugar.'):'';
  const min=D.pts?Math.round(D.pts*0.62)+3:0;
  $('tSum').textContent=ok?`${r.c} partido${r.c>1?'s':''} por ronda · ${r.tot} rondas`+(min?` · unas ${dur(min*r.tot)}`:''):'';
  $('tGo').disabled=!ok;
}
const dur=m=>m<60?`${m} min`:`${Math.floor(m/60)} h${m%60?' '+String(m%60).padStart(2,'0'):''}`;

// ---- Ronda ----
function vistaRonda(){
  const i=Math.min(T.ver,T.rondas.length-1),R=T.rondas[i],ult=i===T.rondas.length-1;
  const nav=`<div class="tNav"><button class="b" data-act="ir" data-v="${i-1}" ${i?'':'disabled'} aria-label="Ronda anterior">‹</button><div><b>Ronda ${i+1}</b><small>de ${Math.max(T.total,T.rondas.length)} · ${T.jug.length} jugadores</small></div><button class="b" data-act="ir" data-v="${i+1}" ${ult?'disabled':''} aria-label="Ronda siguiente">›</button></div>`;
  const ms=R.m.map((m,j)=>{const s=m.s||['',''],w=m.s?(m.s[0]>m.s[1]?0:m.s[1]>m.s[0]?1:-1):-1;
    return `<div class="tM" data-j="${j}"><div class="tMh"><span>Cancha ${m.c}</span>${T.fin?'':`<button class="tLive" data-act="live" data-v="${j}">▶ ${m.s?'Volver a anotar':'Anotar en vivo'}</button>`}</div>
      ${[0,1].map(t=>`<label class="tEq ${w===t?'w':''}"><span>${esc(nomEq(t?m.b:m.a))}</span><input type="number" inputmode="numeric" min="0" ${T.pts?`max="${T.pts}"`:''} data-j="${j}" data-t="${t}" value="${s[t]}" placeholder="–" aria-label="Puntos de ${esc(nomEq(t?m.b:m.a))}" ${T.fin?'disabled':''}></label>`).join('')}
    </div>`}).join('');
  const comp=compensa(R);
  const rest=R.d.length?`<p class="tRest">Descansa${R.d.length>1?'n':''}: <b>${R.d.map(p=>esc(T.jug[p])).join(', ')}</b>${comp?` · suma${R.d.length>1?'n':''} ${comp} punto${comp>1?'s':''} (el promedio de la ronda)`:` · suma${R.d.length>1?'n':''} el promedio de la ronda`}</p>`:'';
  return nav+`<div class="tMs">${ms}</div>`+rest+`<div class="tFoot" id="tFoot">${pie(i)}</div>`;
}
function pie(i){
  if(T.fin)return `<button class="b y" data-act="vista" data-v="tabla">Ver la tabla final</button>`;
  if(i!==T.rondas.length-1)return `<button class="b" data-act="ir" data-v="${T.rondas.length-1}">Ir a la ronda ${T.rondas.length}</button>`;
  const R=T.rondas[i],f=faltan(R);
  if(f)return `<button class="b" disabled>Falta${f>1?'n':''} ${f} resultado${f>1?'s':''}</button>`+(f===R.m.length?`<button class="b" data-act="sortear">Sortear de nuevo esta ronda</button>`:'');
  if(T.rondas.length<T.total)return `<button class="b y" data-act="sig">Siguiente ronda ›</button>`;
  return `<button class="b y" data-act="fin">Terminar torneo</button><button class="b" data-act="sig">Jugar una ronda más</button>`;
}

// ---- Tabla ----
function vistaTabla(){
  const tb=tabla(T),jug=T.rondas.reduce((a,R)=>a+R.m.filter(m=>m.s).length,0);
  let pod='';
  if(T.fin&&tb.length>=3){const c=(k,cl,ic)=>`<div class="${cl}"><i>${ic}</i><b>${esc(tb[k].n)}</b><small>${tb[k].pts} pts</small></div>`;pod=`<div class="tPod">${c(1,'g2','🥈')}${c(0,'g1','🏆')}${c(2,'g3','🥉')}</div>`}
  const filas=tb.map((s,k)=>{const pos=k&&s.pts===tb[k-1].pts&&s.pg===tb[k-1].pg&&(s.pf-s.pc)===(tb[k-1].pf-tb[k-1].pc)?'':k+1;
    const dif=s.pf-s.pc;
    return `<tr class="${k<3?'p'+(k+1):''}"><td>${pos}</td><td>${esc(s.n)}${s.desc?`<small>${s.desc} descanso${s.desc>1?'s':''}</small>`:''}</td><td>${s.pts}</td><td>${s.pj}</td><td>${s.pg}</td><td>${dif>0?'+':''}${dif}</td></tr>`}).join('');
  return pod+`<p class="tSum">${T.fin?'Torneo terminado':`Ronda ${T.rondas.length} de ${Math.max(T.total,T.rondas.length)}`} · ${jug} partido${jug===1?'':'s'} jugado${jug===1?'':'s'}</p>
  <table class="tTab"><thead><tr><th>#</th><th>Jugador</th><th>Pts</th><th title="Partidos jugados">PJ</th><th title="Partidos ganados">G</th><th title="Diferencia">Dif</th></tr></thead><tbody>${filas}</tbody></table>
  <p class="hint">Gana el que suma más puntos. Si empatan: más partidos ganados y después mejor diferencia. El que descansa suma el promedio de puntos de esa ronda.</p>
  <div class="tFoot"><button class="b y" data-act="compartir">Compartir la tabla</button>${T.fin?`<button class="b" data-act="reabrir">Seguir jugando</button>`:''}<button class="b danger" data-act="nuevo" id="tNuevo">Nuevo torneo</button></div>`;
}
function textoTabla(){
  const tb=tabla(T);
  return `🎾 Torneo ${modoTxt(T)}`+(T.fin?' · Final':` · Ronda ${T.rondas.length} de ${Math.max(T.total,T.rondas.length)}`)+'\n'+
    tb.map((s,k)=>`${k===0?'🏆':k===1?'🥈':k===2?'🥉':(k+1)+'.'} ${s.n}: ${s.pts} pts (${s.pg}G de ${s.pj})`).join('\n')+'\n\nMarcador de pádel';
}

// ---- Anotar en vivo ----
function renderLive(){
  const box=$('torLive');
  if(!T||!T.live){box.innerHTML='';return}
  const L=T.live,m=T.rondas[L.r].m[L.j],s=L.s,tot=s[0]+s[1],fin=T.pts&&tot>=T.pts;
  const quedan=T.pts?T.pts-tot:0;
  box.innerHTML=`<div class="tv"><div class="tvTop"><span>Ronda ${L.r+1} · Cancha ${m.c}</span><span>${T.pts?'a '+T.pts+' puntos':'por tiempo'}</span></div>
    <button class="tvH" data-act="pt" data-v="0"><small>${esc(nomEq(m.a))}</small><b>${s[0]}</b></button>
    <div class="tvMid">${T.pts?(quedan?`Quedan ${quedan}`:''):`${tot} jugado${tot===1?'':'s'}`}</div>
    <button class="tvH" data-act="pt" data-v="1"><small>${esc(nomEq(m.b))}</small><b>${s[1]}</b></button>
    <div class="tvBar"><button class="b" data-act="lUndo" ${L.h.length?'':'disabled'}>Deshacer</button><button class="b" data-act="lSalir">Salir</button>${T.pts?'':`<button class="b y" data-act="lFin">Terminar</button>`}</div>
    ${fin||L.ok?`<div class="tvDone"><h2>${s[0]===s[1]?'Empate':'Ganan '+esc(nomEq(s[0]>s[1]?m.a:m.b))}</h2><p>${s[0]} – ${s[1]}</p><div class="two"><button class="b" data-act="lUndo">Deshacer</button><button class="b y" data-act="lOk">Guardar resultado</button></div></div>`:''}
  </div>`;
}
function vozOn(){try{const c=JSON.parse(localStorage.getItem('marcador')).S.cfg;return{v:c.voz!==false,p:!!c.vozPts}}catch(e){return{v:true,p:false}}}
function decir(t){
  if(window.Android){try{Android.speak(t)}catch(e){}return}
  try{const sp=window.speechSynthesis;if(!sp)return;sp.cancel();const u=new SpeechSynthesisUtterance(t);
    const vs=sp.getVoices().filter(v=>/^es/i.test(v.lang)),v=['es-AR','es-419','es-US','es-MX','es-ES'].map(l=>vs.find(x=>x.lang.replace('_','-')===l)).find(Boolean)||vs[0];
    u.lang='es-AR';if(v){u.voice=v;u.lang=v.lang}sp.speak(u)}catch(e){}
}
function punto(t){
  const L=T.live;if(!L)return;const s=L.s;
  if((T.pts&&s[0]+s[1]>=T.pts)||L.ok)return;
  L.h.push(t);s[t]++;
  try{navigator.vibrate&&navigator.vibrate(15)}catch(e){}
  save();renderLive();
  const vz=vozOn();
  if(T.pts&&s[0]+s[1]>=T.pts){if(vz.v)decir(`Fin del partido. ${Math.max(...s)} a ${Math.min(...s)}.`)}
  else if(vz.v&&vz.p)decir(`${s[0]} a ${s[1]}.`);
}
function lUndo(){const L=T&&T.live;if(!L)return;if(L.ok){L.ok=false}else if(L.h.length){L.s[L.h.pop()]--}save();renderLive()}

// ---- Acciones ----
function onClick(e){
  const b=e.target.closest('[data-act]');if(!b||b.disabled)return;
  const a=b.dataset.act,v=b.dataset.v;
  if(a==='modo'){D.modo=v;render();return}
  if(a==='pts'){D.pts=+v;render();return}
  if(a==='can'){const r=resumen();D.canchas=Math.min(r.mc,Math.max(1,r.c+ +v));syncInicio();return}
  if(a==='ron'){const r=resumen();D.total=Math.min(60,Math.max(1,r.tot+ +v));syncInicio();return}
  if(a==='empezar'){const jug=nombres(D.txt);if(jug.length<4||jug.length>24)return;const r=resumen();
    try{localStorage.setItem('torneoJug',jug.join('\n'))}catch(e){}
    T=nuevo({modo:D.modo,jug,pts:D.pts,canchas:r.c,total:r.tot});D=null;save();render();aviso('¡A jugar la ronda 1!');return}
  if(!T)return;
  if(a==='vista'){T.vista=v;save();render();return}
  if(a==='ir'){T.ver=Math.max(0,Math.min(+v,T.rondas.length-1));save();render();return}
  if(a==='sortear'){const i=T.rondas.length-1;if(faltan(T.rondas[i])<T.rondas[i].m.length)return;
    if(T.modo==='americano'&&i%ciclo(T.jug.length)===0)T.ords[Math.floor(i/ciclo(T.jug.length))]=null;
    T.rondas.pop();T.rondas.push(generar(T));save();render();aviso('Ronda sorteada de nuevo');return}
  if(a==='sig'){const i=T.rondas.length-1;if(faltan(T.rondas[i]))return;T.rondas.push(generar(T));T.ver=T.rondas.length-1;if(T.rondas.length>T.total)T.total=T.rondas.length;save();render();$('torBody').scrollTop=0;aviso(`Ronda ${T.rondas.length}`);return}
  if(a==='fin'){T.fin=true;T.vista='tabla';save();render();const tb=tabla(T);if(vozOn().v&&tb[0])decir(`Fin del torneo. Gana ${tb[0].n}, con ${tb[0].pts} puntos.`);return}
  if(a==='reabrir'){T.fin=false;T.vista='ronda';save();render();return}
  if(a==='compartir'){const t=textoTabla();
    if(navigator.share)navigator.share({text:t}).catch(()=>{});
    else if(navigator.clipboard)navigator.clipboard.writeText(t).then(()=>aviso('Tabla copiada'),()=>aviso('No se pudo copiar'));
    return}
  if(a==='nuevo'){
    if(Date.now()-(onClick.armed||0)<3000){onClick.armed=0;const jug=T.jug.join('\n');T=null;save();borrador();D.txt=jug;render();return}
    onClick.armed=Date.now();b.textContent='¿Seguro? Se borra este torneo. Tocá otra vez';
    setTimeout(()=>{if(Date.now()-onClick.armed>=2900&&b.isConnected)b.textContent='Nuevo torneo'},3000);return}
  if(a==='live'){const j=+v,m=T.rondas[T.ver].m[j];T.live={r:T.ver,j,s:[0,0],h:[],ok:false};save();renderLive();
    if(vozOn().v)decir(`${nomEq(m.a)} contra ${nomEq(m.b)}.`);return}
  if(a==='pt'){punto(+v);return}
  if(a==='lUndo'){lUndo();return}
  if(a==='lFin'){T.live.ok=true;save();renderLive();return}
  if(a==='lSalir'){T.live=null;save();render();return}
  if(a==='lOk'){const L=T.live;T.rondas[L.r].m[L.j].s=L.s.slice();T.live=null;save();render();aviso('Resultado guardado');return}
}
function onInput(e){
  const t=e.target;
  if(t.id==='tJug'){D.txt=t.value;syncInicio();return}
  if(!T||t.dataset.j==null)return;
  const R=T.rondas[T.ver],m=R.m[+t.dataset.j],k=+t.dataset.t,box=t.closest('.tM');
  const ins=box.querySelectorAll('input');
  let v=t.value===''?null:Math.max(0,Math.floor(+t.value));
  if(v!=null&&T.pts&&v>T.pts){v=T.pts;t.value=v}
  // Con puntos fijos, el otro se completa solo (24 = 15 + 9).
  if(T.pts){if(v==null)ins[1-k].value='';else ins[1-k].value=T.pts-v}
  const a=ins[0].value,b=ins[1].value;
  m.s=a!==''&&b!==''?[+a,+b]:null;
  const w=m.s?(m.s[0]>m.s[1]?0:m.s[1]>m.s[0]?1:-1):-1;
  box.querySelectorAll('.tEq').forEach((x,i)=>x.classList.toggle('w',w===i));
  save();
  const f=$('tFoot');if(f)f.innerHTML=pie(T.ver);
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',montar);else montar();
})();
