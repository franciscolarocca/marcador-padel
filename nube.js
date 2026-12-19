// ===== Sincronizar con Google Drive (opcional) =====
// Quien quiere, entra con su cuenta de Google y la app guarda su perfil, sus amigos y sus partidos en la
// carpeta oculta de la app en SU Drive (appDataFolder): no se ve en Drive y la app no puede ver ningún otro archivo.
// No hay servidor del marcador: el teléfono habla directo con Google. Sin internet todo sigue igual y se
// sincroniza cuando vuelve la señal. Lo de cada lado se suma sin repetir (ver Jug.unir en jugadores.js).
(function(){
// Además, tu carnet (nombre, ícono, foto y los partidos recientes con tus amigos) queda en un archivo de tu Drive
// compartido por link. Tus amigos lo leen con el link de invitación: ven tu foto al día y reciben esos partidos solos.
// IDs del proyecto de Google Cloud (de Francisco): clientes web y Android, y la clave para leer carnets públicos.
// Sin ID, la opción no aparece; sin clave, no se leen los carnets de los amigos.
const CFG={web:'',android:'',key:''};
const SCOPE='https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/drive.file openid email';
const CARNET='Marcador de pádel - mi carnet.json',AMK='marcador-nube-amigos';
const FILE='marcador-sync.json',K='marcador-nube',WATCH=['marcador-perfil','marcador-amigos','marcador-historial','marcador-borrados'];
const DR='https://www.googleapis.com/drive/v3/files',UP='https://www.googleapis.com/upload/drive/v3/files';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast=t=>window.MP&&MP.toast(t);
const rd=()=>{try{return JSON.parse(localStorage.getItem(K))||{}}catch(e){return{}}};
let st=rd();
const save=()=>{try{_set.call(localStorage,K,JSON.stringify(st))}catch(e){}};
const nativo=()=>!!window.Android;
const nativoNuevo=()=>nativo()&&typeof Android.googleLogin==='function';
const cid=()=>nativo()?CFG.android:CFG.web;
const disponible=()=>!!cid();
const activo=()=>disponible()&&!!st.on;

// ---------- Permiso de Google (token de acceso) ----------
let espera=null,gis=null,gisCarga=null;
function cargarGis(){
  if(window.google&&google.accounts&&google.accounts.oauth2)return Promise.resolve();
  if(gisCarga)return gisCarga;
  return gisCarga=new Promise((ok,ko)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;
    s.onload=()=>ok();s.onerror=()=>{gisCarga=null;ko(new Error('red'))};document.head.appendChild(s)});
}
function guardarTok(tok,seg,email){st.tok=tok;st.exp=Date.now()+Math.max(60,(+seg||3600)-120)*1000;if(email)st.email=email;save()}
// La app de Android avisa acá cuando tiene (o no) el permiso.
window.nubeNativo=function(j){
  let o={};try{o=typeof j==='string'?JSON.parse(j):j||{}}catch(e){}
  const w=espera;espera=null;if(!w)return;
  if(o.tok){guardarTok(o.tok,o.exp,o.email);w.ok(o.tok)}else w.ko(new Error(o.err||'error'));
};
// interactivo: si hace falta, abre la pantalla de Google (solo cuando la persona tocó un botón).
function token(interactivo){
  if(st.tok&&st.exp>Date.now())return Promise.resolve(st.tok);
  if(nativo()){
    if(!nativoNuevo())return Promise.reject(new Error('app-vieja'));
    if(espera)espera.ko(new Error('otra'));
    return new Promise((ok,ko)=>{espera={ok,ko};try{Android.googleLogin(CFG.android,SCOPE,!!interactivo)}catch(e){espera=null;ko(e)}});
  }
  // En el navegador, Google solo deja pedir el permiso de nuevo con un toque (abre una ventanita que se cierra sola).
  if(!interactivo||!gis)return Promise.reject(new Error(gis?'tocar':'cargando'));
  return new Promise((ok,ko)=>{
    espera={ok,ko};
    gis.callback=r=>{const w=espera;espera=null;if(!w)return;if(r&&r.access_token){guardarTok(r.access_token,r.expires_in);w.ok(r.access_token)}else w.ko(new Error((r&&r.error)||'cancelado'))};
    gis.error_callback=e=>{const w=espera;espera=null;if(w)w.ko(new Error((e&&e.type)||'cancelado'))};
    gis.requestAccessToken({prompt:st.email?'':'select_account',login_hint:st.email||undefined});
  });
}
function prepararWeb(){
  if(nativo()||!disponible()||gis)return;
  cargarGis().then(()=>{gis=google.accounts.oauth2.initTokenClient({client_id:CFG.web,scope:SCOPE,callback:()=>{}})}).catch(()=>{});
}

// ---------- Drive ----------
async function api(url,op,tok,reint){
  const o=Object.assign({},op);o.headers=Object.assign({Authorization:'Bearer '+tok},op&&op.headers);
  const r=await fetch(url,o);
  if(r.status===401&&!reint){st.tok='';st.exp=0;save();const t=await token(false);return api(url,op,t,true)}
  if(!r.ok)throw new Error('drive '+r.status);
  return r;
}
async function buscar(tok){
  const q=encodeURIComponent(`name='${FILE}'`);
  const j=await (await api(`${DR}?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)&orderBy=modifiedTime desc`,{},tok)).json();
  return(j.files||[])[0]||null;
}
async function subir(tok,fid,txt){
  if(fid){await api(`${UP}/${fid}?uploadType=media`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:txt},tok);return fid}
  const B='marcador'+Math.random().toString(36).slice(2);
  const body=`--${B}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name:FILE,parents:['appDataFolder']})}\r\n--${B}\r\nContent-Type: application/json\r\n\r\n${txt}\r\n--${B}--`;
  const j=await (await api(`${UP}?uploadType=multipart&fields=id`,{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+B},body},tok)).json();
  return j.id;
}
async function quienEs(tok){try{const j=await (await api('https://www.googleapis.com/oauth2/v3/userinfo',{},tok)).json();if(j.email){st.email=j.email;save()}}catch(e){}}

// ---------- Sincronizar ----------
let corriendo=null,otraVez=false,timer=0,estado='';
function sincronizar(interactivo){
  if(!activo())return Promise.resolve(null);
  if(corriendo){otraVez=true;return corriendo}
  if(!navigator.onLine){estado='offline';pintar();return Promise.resolve(null)}
  estado='sync';pintar();
  // El pedido de permiso tiene que salir ya, dentro del toque.
  const tp=token(interactivo);
  corriendo=(async()=>{
    let R=null;
    try{
      const tok=await tp;
      if(!st.email)await quienEs(tok);
      let f=st.fid?{id:st.fid}:await buscar(tok),remoto=null;
      if(f){try{remoto=await (await api(`${DR}/${f.id}?alt=media`,{},tok)).json()}catch(e){if(/404/.test(e.message)){f=await buscar(tok)}else throw e}}
      callado=true;try{R=remoto?Jug.unir(remoto):{nuevos:0,cambio:false}}finally{callado=false}
      // Primero el carnet para amigos: si es nuevo, su link viaja con el perfil a los otros dispositivos.
      try{await publicar(tok)}catch(e){}
      st.fid=await subir(tok,f&&f.id,JSON.stringify(Jug.paquete()));
      st.last=Date.now();st.sucio=0;estado='';save();
      if(R&&R.cambio)refrescar(R);
      amigos();
    }catch(e){
      const m=e&&e.message||'';
      estado=m==='tocar'||m==='cargando'||m==='nologin'?'tocar':m==='app-vieja'?'app-vieja':!navigator.onLine||m==='red'||/fetch|network/i.test(m)?'offline':'error';
      if(interactivo&&/cancel|popup_closed|access_denied/.test(m))estado='tocar';
    }
    corriendo=null;pintar();
    if(otraVez){otraVez=false;pronto(1500)}
    return R;
  })();
  return corriendo;
}
// Mi carnet en Drive, compartido por link (solo lectura). Se sube solo si cambió.
const hash=t=>{let h=0;for(let i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))|0;return h+':'+t.length};
async function publicar(tok){
  const c=Jug.carnetPub();if(!c)return;
  const txt=JSON.stringify(c),hs=hash(txt);let id=(Jug.me()||{}).c||'';
  if(id&&st.ch===hs&&st.cid===id)return;
  if(id){try{await api(`${UP}/${id}?uploadType=media`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:txt},tok)}catch(e){if(/40[34]/.test(e.message))id='';else throw e}}
  if(!id){
    const B='marcador'+Math.random().toString(36).slice(2);
    const body=`--${B}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name:CARNET,description:'Tu carnet del Marcador de pádel: lo ven los amigos que tienen tu link. Si lo borrás, se vuelve a crear al sincronizar.'})}\r\n--${B}\r\nContent-Type: application/json\r\n\r\n${txt}\r\n--${B}--`;
    id=(await (await api(`${UP}?uploadType=multipart&fields=id`,{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+B},body},tok)).json()).id;
    await api(`${DR}/${id}/permissions`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'reader',type:'anyone'})},tok);
    callado=true;try{Jug.setCarnet(id)}finally{callado=false}
  }
  st.ch=hs;st.cid=id;save();
}
// Los carnets de mis amigos (no hace falta haber entrado con Google): foto al día y partidos que jugaron conmigo.
let leyendo=null;
function amigos(forzar){
  if(!CFG.key||!navigator.onLine||leyendo||!window.Jug)return leyendo||Promise.resolve(0);
  let t0=0;try{t0=+localStorage.getItem(AMK)||0}catch(e){}
  if(!forzar&&Date.now()-t0<15*60e3)return Promise.resolve(0);
  try{_set.call(localStorage,AMK,String(Date.now()))}catch(e){}
  return leyendo=(async()=>{
    await null; // que "leyendo" quede puesto antes de terminar
    const yo=Jug.me(),L=Jug.amigos().filter(a=>a.c).slice(0,150),H=[];let cambio=false,nuevos=0;
    for(const a of L){
      try{const r=await fetch(`${DR}/${encodeURIComponent(a.c)}?alt=media&key=${CFG.key}`);if(!r.ok)continue;const o=await r.json();if(!o||o.v!==1||o.id!==a.id)continue;
        if(Jug.actAmigo(a.id,o))cambio=true;
        if(yo&&Array.isArray(o.h))o.h.forEach(z=>{if(z&&z.c&&(z.c.pi||[]).some(q=>(q||[]).includes(yo.id)))H.push(Object.assign({},z,{me:null,imp:Date.now()}))});
      }catch(e){}
    }
    if(H.length){const R=Jug.unir({v:1,h:H});nuevos=R.nuevos;if(R.cambio)cambio=true}
    leyendo=null;
    if(nuevos)toast(`Tus amigos te pasaron ${nuevos} partido${nuevos===1?'':'s'}`);
    if(cambio)refrescar({});
    return nuevos;
  })();
}
// Después de juntar: si hay algo abierto que mostró datos viejos, se vuelve a dibujar.
function refrescar(R){
  if(R.nuevos)toast(`Google Drive: ${R.nuevos} partido${R.nuevos===1?'':'s'} nuevo${R.nuevos===1?'':'s'}`);
  else if(R.perfil==='nuevo'||R.perfil==='otro')toast('Listo: tu perfil de Google Drive quedó en este dispositivo');
  if($('pfSheet')&&!$('pfSheet').hidden)Jug.openPerfil();
  else if($('meSheet')&&!$('meSheet').hidden)Jug.openMe();
  else if($('hiSheet')&&!$('hiSheet').hidden&&window.Stats)Stats.openHist();
}
function pronto(ms){if(!activo())return;clearTimeout(timer);timer=setTimeout(()=>sincronizar(false),ms||4000)}

// Cada vez que se guarda el perfil, un amigo, un partido o un borrado, se sube en unos segundos.
const _set=Storage.prototype.setItem;let callado=false;
Storage.prototype.setItem=function(k,v){_set.call(this,k,v);if(this===localStorage&&!callado&&WATCH.includes(k)&&activo()){if(!st.sucio){st.sucio=1;save()}pronto()}};

// ---------- Conectar y desconectar ----------
async function conectar(){
  if(nativo()&&!nativoNuevo()){toast('Para esto hace falta la app nueva (0.2.7)');return}
  if(!navigator.onLine){toast('Hace falta internet para conectar');return}
  if(!nativo()&&!gis){toast('Un segundo, cargando Google…');prepararWeb();return}
  st={on:1};save();
  const p=sincronizar(true);pintar();
  const R=await p;
  if(estado){if(!st.last){st={};save()}toast(estado==='offline'?'Sin internet: probá de nuevo':estado==='tocar'?'No se conectó':'No se pudo conectar con Google');pintar();return}
  toast('Listo: '+(st.email||'Google Drive')+' sincronizado'+(R&&R.nuevos?` (${R.nuevos} partido${R.nuevos===1?'':'s'} nuevo${R.nuevos===1?'':'s'})`:''));
}
function desconectar(){
  const tok=st.tok;st={};save();clearTimeout(timer);estado='';
  if(nativoNuevo())try{Android.googleLogout()}catch(e){}
  else if(tok&&window.google&&google.accounts&&google.accounts.oauth2)try{google.accounts.oauth2.revoke(tok,()=>{})}catch(e){}
  toast('Desconectado. Todo sigue guardado en este dispositivo');pintar();
}

// ---------- La caja en "Mi carnet y amigos" ----------
const hace=t=>{const s=Math.round((Date.now()-t)/1000);return s<60?'recién':s<3600?`hace ${Math.round(s/60)} min`:s<86400?`hace ${Math.round(s/3600)} h`:new Date(t).toLocaleDateString('es-AR')};
let armado=0;
function pintar(){
  const b=$('nbBox');if(!b)return;
  if(!activo()){
    b.innerHTML=`<p class="ft">Tu perfil, tus amigos y tus partidos, iguales en el teléfono, la tablet y la compu.</p>
      <button class="b y" id="nbOn">Conectar con Google</button>
      <p class="hint">${nativo()&&!nativoNuevo()?'Para esto hace falta la app nueva (0.2.7). ':''}Se guardan en una carpeta oculta de tu Google Drive que solo ve esta app: no aparece en Drive y la app no puede ver tus otros archivos. Tu carnet (nombre, ícono y foto) también queda en un archivo de tu Drive compartido por link: así tus amigos ven tu foto y reciben solos los partidos que jugaron con vos. Sin internet anda igual y se pone al día cuando vuelve la señal. Si no querés usar Google, seguí con “Pasar mi historial”.</p>`;
    return}
  const linea=estado==='sync'?'Sincronizando…':estado==='offline'?'Sin internet: se sincroniza cuando vuelva la señal.':estado==='tocar'?'Google pide que lo confirmes: tocá “Sincronizar ahora”.':estado==='app-vieja'?'Para esto hace falta la app nueva (0.2.7).':estado==='error'?'No se pudo sincronizar. Se reintenta solo.':st.last?'Al día, '+hace(st.last)+'.':'';
  b.innerHTML=`<p class="ft">Conectado${st.email?' como <b>'+esc(st.email)+'</b>':''}</p><p class="hint" id="nbEst">${esc(linea)}</p>
    <div class="two"><button class="b y" id="nbSync"${estado==='sync'?' disabled':''}>Sincronizar ahora</button><button class="b" id="nbOff">Desconectar</button></div>
    <p class="hint">Se sincroniza solo al terminar un partido, al cambiar tu perfil o tus amigos y al abrir la app. En los otros dispositivos, conectá la misma cuenta.</p>`;
}
function caja(){prepararWeb();pintar()}
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('#nbBox button');if(!b)return;
  if(b.id==='nbOn')conectar();
  else if(b.id==='nbSync')sincronizar(true).then(R=>{if(!estado)toast(R&&R.nuevos?`${R.nuevos} partido${R.nuevos===1?'':'s'} nuevo${R.nuevos===1?'':'s'}`:'Todo al día')});
  else if(b.id==='nbOff'){if(armado&&Date.now()-armado<3000){armado=0;desconectar()}else{armado=Date.now();b.textContent='¿Seguro? Tocá otra vez';setTimeout(()=>{if(b.isConnected)b.textContent='Desconectar'},3000)}}
});
// En el navegador, cuando el permiso de Google venció (dura una hora), se renueva al abrir Ajustes si hay algo para subir.
document.addEventListener('click',e=>{
  if(nativo()||!activo()||!gis||(st.tok&&st.exp>Date.now()))return;
  if(!(e.target.closest&&e.target.closest('#open,#pfOpen,#meOpen')))return;
  if(st.sucio||!st.last||Date.now()-st.last>3600e3)sincronizar(true);
},true);

// Al abrir la app, al volver a ella y cuando vuelve la señal.
function alVolver(){if(activo()&&(st.sucio||!st.last||Date.now()-st.last>120e3))pronto(800)}
addEventListener('online',()=>{if(activo())pronto(1500)});
addEventListener('offline',()=>{if(activo()){estado='offline';pintar()}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')alVolver()});
if(activo()){prepararWeb();setTimeout(alVolver,2500)}
setTimeout(()=>amigos(),3500);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')amigos()});

window.Nube={disponible,activo,caja,sincronizar,amigos:()=>amigos(true),_cfg:CFG,get estado(){return estado},get st(){return st}};
})();
