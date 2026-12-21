// Simulador de partidos largos contra la app real (index.html en Chromium), con deshacer/rehacer, faltas,
// pausas, recargas, abandono, retomar y cambio de quién saca. Compara contra un marcador de referencia escrito aparte.
// Uso: node test/simulador/simular.js [partidos=50] [semilla=1]   (necesita playwright con Chromium)
// Sale con código 1 si encuentra algún error.
const {chromium}=require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const R=require('./referencia.js');
const N=+process.argv[2]||50, SEED=+process.argv[3]||1;
// Servidor local de la carpeta del repo (o el que diga U=http://.../index.html).
const RAIZ=path.join(__dirname,'..','..'),TIPOS={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json','.woff2':'font/woff2'};
const srv=http.createServer((q,r)=>{const f=path.join(RAIZ,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(RAIZ)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
  r.writeHead(200,{'content-type':TIPOS[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
let seed=SEED;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
const pick=a=>a[Math.floor(rnd()*a.length)];
const errs=[];let TR=[];const tr=x=>{TR.push(x);if(TR.length>14)TR.shift()};const seen={};
function bug(kind,msg,ctx){const k=kind;seen[k]=(seen[k]||0)+1;if(seen[k]<=6)errs.push(`[${kind}] ${msg} ${ctx?JSON.stringify(ctx).slice(0,600):''}`)}

(async()=>{
  const URL=process.env.U||await new Promise(ok=>srv.listen(0,'127.0.0.1',()=>ok(`http://127.0.0.1:${srv.address().port}/index.html`)));
  const br=await chromium.launch();const pg=await br.newPage({viewport:{width:800,height:1200}});
  pg.on('pageerror',e=>bug('js-error',e.message));
  await pg.addInitScript(()=>{
    const T0=1797639446603;
    window.__T=+(sessionStorage.getItem('__T')||T0);
    const D=Date;Date.now=()=>window.__T;
    window.speechSynthesis&&(window.speechSynthesis.speak=()=>{});
    try{Object.defineProperty(navigator,'vibrate',{value:()=>true})}catch(e){}
  });
  await pg.route('**/index.html',async rt=>{const r=await rt.fetch();let b=await r.text();
    b=b.replace('window.MP={','window.__t={get S(){return S},get H(){return H},point,undo,falta,clockTxt,start};window.MP={');
    b=b.replace('window.Stats={','window.__s={setDurs,durR};window.Stats={');
    await rt.fulfill({response:r,body:b,headers:{...r.headers(),'content-type':'text/html'}})});
  await pg.goto(URL);await pg.waitForFunction(()=>window.MP&&window.Stats&&window.Inicio);
  let T=await pg.evaluate(()=>__T);
  const adv=async ms=>{T+=Math.round(ms);await pg.evaluate(t=>{window.__T=t;sessionStorage.setItem('__T',t)},T)};
  const st=()=>pg.evaluate(()=>({S:(({cfg,...o})=>JSON.parse(JSON.stringify(o)))(MP.S),L:MP.L,H:__t.H.length,clk:__t.clockTxt()}));
  let totalPts=0,totalUndo=0,totalRedo=0,totalPause=0,totalReload=0;
  for(let m=0;m<N;m++){
    const cfg={adv:pick(['star','star','star','oro','ilim']),best:rnd()<.2?5:3,dec:pick(['set','set','super','tbd','largo']),mini:rnd()<.1,single:rnd()<.1,det:rnd()<.35,lado:pick(['auto','set','manual',undefined])};
    await pg.evaluate(c=>{Inicio.hide();const s=MP.S.cfg;Object.assign(s,{adv:c.adv,best:c.best,dec:c.dec,mini:c.mini,det:c.det,lado:c.lado});s.players=c.single?[['Fran',''],['Benja','']]:[['Fran','Waldo'],['Benja','Mati']];MP.setSingle(c.single);MP.newMatch();Inicio.hide()},cfg);
    // Referencia
    let ref=R.mk({adv:cfg.adv,best:cfg.best,dec:cfg.dec,mini:cfg.mini,single:cfg.single});
    let eff=[];       // puntos que valen: {w,t,before}
    let acts=[];      // lo que hay para deshacer, igual que H: 'pt' | 'flt' | 'ret'
    let U=[],mark=-1e15; // puntos deshechos que se pueden rehacer con su hora
    let flt=0;
    const bias=0.5+(rnd()-.5)*0.1;
    let steps=0;
    const check=async(where)=>{
      const x=await st(),S=x.S;
      const want={sets:ref.sets,g:ref.g,p:ref.p,tb:ref.tb||null,win:ref.win,srv:ref.win===null?ref.srv:S.srv,ps:cfg.single?[0,0]:ref.ps};
      const got={sets:S.sets,g:S.g,p:S.p,tb:S.tb||null,win:S.win,srv:S.srv,ps:S.ps};
      if(JSON.stringify(want)!==JSON.stringify(got))bug('marcador',where,{m,want,got,acts:acts.slice(-4),tr:TR.slice(-8)});
      if(x.L.length!==eff.length)bug('log-largo',where,{m,L:x.L.length,eff:eff.length});
      x.L.forEach((e,i)=>{const f=eff[i];if(!f)return;
        if(e.w!==f.w)bug('log-ganador',where,{m,i});
        const b=f.before;
        if(e.n!==b.sets.length||e.g+''!==b.g+''||e.p+''!==b.p+''||(e.tb||0)!==(b.tb||0)||e.s!==b.srv||(!cfg.single&&e.k!==b.ps[b.srv]))bug('log-estado',where,{m,i,e,b:{n:b.sets.length,g:b.g,p:b.p,tb:b.tb,s:b.srv,k:b.ps[b.srv]}});
        const o=[R.level(b,0),R.level(b,1)];if(e.o+''!==o+'')bug('log-o',where,{m,i,e:e.o,o});
        if(e.t!==f.t&&!f.rep){f.rep=1;bug('hora',where+' '+(f.how||''),{m,i,dif:(e.t-f.t)/1000,app:(e.t%1e6)/1000,mod:(f.t%1e6)/1000,tr:TR.slice(-10)})}
        if(i&&e.t<x.L[i-1].t)bug('hora-atras',where,{m,i});
      });
      if(x.H!==acts.length)bug('pila-deshacer',where,{m,H:x.H,acts:acts.length});
      return x;
    };
    const doPoint=async(w)=>{
      const before=R.C(ref);
      // Rehacer: si se deshizo y en menos de 5 s se anota para la misma pareja, vale la hora original.
      let t=T;
      let how='nuevo';if(U.length&&T-mark<5000&&U[U.length-1].w===w){t=U.pop().t;mark=T;totalRedo++;how='rehecho, quedaban '+U.length}else{U=[];}
      R.play(ref,w);eff.push({w,t,before,how,flt});;acts.push('pt');flt=0;
      await pg.evaluate(w=>__t.point(w),w);totalPts++;tr(['pt',eff.length-1,w,(T%1e6)/1000,how]);
    };
    const doUndo=async()=>{
      const a=acts.pop();if(!a)return;
      if(a==='pt'){const f=eff.pop();ref=R.C(f.before);flt=f.flt||0;U.push({w:f.w,t:f.t});}
      else if(a==='flt')flt=0;
      else if(a==='ret'){ref.win=null}
      else if(a.k==='srv'){ref=a.ref;flt=a.flt}
      mark=T;totalUndo++;tr(['undo',a,eff.length,(T%1e6)/1000]);
      await pg.evaluate(()=>__t.undo());
    };
    while(ref.win===null&&steps<3000){
      steps++;
      const r=rnd();
      const srvW=rnd()<0.6?ref.srv:1-ref.srv;const w=rnd()<.15?(rnd()<bias?0:1):srvW;
      if(r<0.80){await adv(8000+rnd()*50000);
        if(cfg.det&&(flt||rnd()<.15)){const was=flt;if(!was){await pg.evaluate(()=>__t.falta());acts.push('flt');flt=1;tr(['falta',(T%1e6)/1000]);await adv(5000+rnd()*15000);}
          if(was||rnd()<.12){// doble falta
            const rw=1-ref.srv;const before=R.C(ref);let t=T;if(U.length&&T-mark<5000&&U[U.length-1].w===rw){t=U.pop().t;mark=T}else U=[];
            R.play(ref,rw);eff.push({w:rw,t,before,flt:1});tr(['doblefalta',rw,(T%1e6)/1000,was]);acts.push('pt');flt=0;await pg.evaluate(()=>__t.falta());totalPts++;await check('doble falta');continue}}
        await doPoint(w);await check('punto');
      }else if(r<0.88){// deshacer (y muchas veces rehacer enseguida)
        await adv(2000+rnd()*20000);await doUndo();await check('deshacer');
        const q=rnd();
        if(q<.55&&U.length){await adv(800+rnd()*3800);await doPoint(U[U.length-1].w);await check('rehacer mismo');}
        else if(q<.7){await adv(800+rnd()*3800);await doPoint(1-(U.length?U[U.length-1].w:w));await check('rehacer otra pareja');}
      }else if(r<0.91){// deshacer varios seguidos y rehacerlos
        const k=2+Math.floor(rnd()*3);for(let i=0;i<k;i++){await adv(700+rnd()*1500);await doUndo()}
        await check('deshacer varios');
        const redo=U.slice().reverse().map(u=>u.w);
        for(const ww of redo){if(rnd()<.85){await adv(700+rnd()*2500);if(ref.win!==null)break;await doPoint(ww);}else break}
        await check('rehacer varios');
      }else if(r<0.935){// pausa en el inicio
        await pg.evaluate(()=>Inicio.show());await adv(60000+rnd()*900000);await pg.evaluate(()=>Inicio.hide());totalPause++;tr(['pausa']);await check('pausa');
      }else if(r<0.95){// Ajustes abierto un rato
        await pg.evaluate(()=>{document.getElementById('open').click()});await adv(20000+rnd()*120000);await pg.evaluate(()=>{document.getElementById('close').click()});await pg.waitForTimeout(5);tr(['ajustes']);await check('ajustes');
      }else if(r<0.96){// recarga de la página
        await pg.reload();await pg.waitForFunction(()=>window.MP&&window.Stats&&window.Inicio);await pg.evaluate(()=>Inicio.hide());totalReload++;tr(['recarga']);
        // Al recargar, lo deshecho sin rehacer ya no está; la pila de deshacer guarda hasta 300.
        U=[];if(acts.length>300)acts=acts.slice(-300);await check('recarga');
      }else if(r<0.965&&eff.length){// abandono y deshacerlo
        await adv(5000);await pg.evaluate(t=>MP.endMatch('win',t),w);acts.push('ret');ref.win=w;tr(['abandono']);await check('abandono');
        await adv(2000);await doUndo();await check('deshacer abandono');
      }else if(r<0.97&&eff.length>3){// suspender y retomar desde el historial
        await adv(5000);
        await pg.evaluate(()=>MP.endMatch('pausa'));await adv(30*60000);
        const ok2=await pg.evaluate(()=>{const r=Stats.histR().find(x=>x.win==null&&!x.fin);return r?MP.resume(r):'sin registro'});
        if(ok2!==true)bug('retomar','no se pudo retomar',{m,ok2});
        acts=eff.map(()=>'pt');U=[];flt=0;tr(['retomar']);
        await adv(3000);await check('retomar');
      }else if(r<0.975&&ref.p[0]+ref.p[1]===0){// cambiar a mano quién saca (botón ¿Quién saca?)
        const t=rnd()<.5?0:1,k=cfg.single?0:(rnd()<.5?0:1);
        acts.push({k:'srv',ref:R.C(ref),flt});
        if(ref.tb&&t!==ref.srv)ref.tbSrv=1-ref.tbSrv;ref.srv=t;ref.ps[t]=k;
        await pg.evaluate(([t,k])=>{document.getElementById('swap').click();document.querySelector(`#whoList button[data-t="${t}"][data-k="${k}"]`).click()},[t,k]);tr(['saca',t,k]);await check('quien saca');
      }else{await adv(30000)}
    }
    // Fin de partido: registro en el historial, estadísticas y pasar por QR/archivo.
    const fin=await pg.evaluate(async()=>{
      const S=MP.S,h=Stats.histR(),r=h.find(x=>x.id===S.id);if(!r)return{err:'no está en el historial'};
      const v=Stats.vr(r),s=Stats.calc(r),sd=(()=>{const L=v.log,end={};L.forEach(e=>{end[e.n]=e.t});let prev=Math.min(v.t0||L[0].t,L[0].t);return Object.keys(end).map(Number).sort((a,b)=>a-b).map(k=>{const o={ms:Math.max(0,end[k]-prev)};prev=end[k];return o})})();
      let rt=null;try{const d=await Jug.decode(await Jug.encode(r));rt={n:d.log.length,same:JSON.stringify(d.log.map(e=>[e.w,e.s,e.k,e.o,e.d,e.tb,e.n,e.g,e.p]))===JSON.stringify(r.log.map(e=>[e.w,e.s,e.k||0,e.o,e.d||0,e.tb||0,e.n,e.g,e.p])),sets:JSON.stringify(d.sets)===JSON.stringify(r.sets.map(x=>({g:x.g,t:x.t||null,w:x.w,sup:!!x.sup}))),dt:Math.max(...d.log.map((e,i)=>Math.abs(e.t-r.log[i].t))),cfg:JSON.stringify(d.cfg)===JSON.stringify({...r.cfg,col:r.cfg.col||null})?1:[d.cfg,r.cfg],pz:(d.pz||0)===(r.pz||0),z:d.log.every((e,i)=>(e.z||0)===(r.log[i].z||0)),ret:!!d.ret===!!r.ret}}catch(e){rt={err:String(e)}}
      return{n:r.log.length,win:r.win,pts:s.pts,games:s.games.length,dur:s.dur,sd:sd&&sd.map(x=>x.ms),clk:__t.clockTxt(),t0:r.t0,t1:r.t1,pz:r.pz,zs:r.log.reduce((a,e)=>a+(e.z||0),0),last:r.log[r.log.length-1].t,l0:r.log[0].t,rt,sets:r.sets};
    });
    if(fin.err){bug('historial',fin.err,{m})}else{
      if(fin.n!==eff.length)bug('historial-log',`${fin.n} vs ${eff.length}`,{m});
      if(fin.pts[0]+fin.pts[1]!==fin.n)bug('stats-pts','',{m,fin});
      const clkS=fin.clk.split(':').reduce((a,v)=>a*60+ +v,0);
      if(Math.abs(clkS-fin.dur/1000)>2)bug('duracion-vs-reloj',`reloj ${fin.clk} vs stats ${Math.round(fin.dur/1000)} s`,{m,pz:fin.pz,zs:fin.zs});
      if(fin.sd){const sum=fin.sd.reduce((a,b)=>a+b,0);if(Math.abs(sum-fin.dur)>2000)bug('sets-vs-total',`suma sets ${Math.round(sum/1000)} s vs total ${Math.round(fin.dur/1000)} s`,{m,pz:fin.pz,zs:fin.zs,t1_last:(fin.t1-fin.last)/1000,t0_L0:(fin.t0-fin.l0)/1000,tr:TR.slice(-6)})}
      if(fin.rt&&(fin.rt.err||!fin.rt.same||!fin.rt.sets||fin.rt.n!==fin.n||fin.rt.dt>1000||fin.rt.cfg!==1||!fin.rt.pz||!fin.rt.z||!fin.rt.ret))bug('qr-ida-vuelta','',{m,rt:fin.rt});
      // Deshacer el último punto ya terminado: tiene que salir del historial como terminado y volver al rehacer.
      await adv(3000);await doUndo();
      const mid=await pg.evaluate(()=>{const r=Stats.histR().find(x=>x.id===MP.S.id);return r?r.win:'nada'});
      if(mid!=='nada'&&mid!=null)bug('historial-deshacer','sigue como terminado después de deshacer',{m,mid});
      await adv(1500);await doPoint(U[U.length-1].w);await check('rehacer final');
      const back=await pg.evaluate(()=>{const r=Stats.histR().find(x=>x.id===MP.S.id);return r?{w:r.win,n:r.log.length,t:r.log[r.log.length-1].t}:null});
      if(!back||back.n!==eff.length||back.t!==eff[eff.length-1].t)bug('historial-rehacer','',{m,back,eff:eff.length,t:eff[eff.length-1].t});
    }
    process.stdout.write(`#${m+1} ${JSON.stringify(cfg)} ${eff.length} pts ${ref.sets.map(s=>s.sup?s.t.join('-'):s.g.join('-')).join(' ')}\n`);
    await adv(600000);
  }
  console.log(`\nPartidos ${N}, puntos ${totalPts}, deshacer ${totalUndo}, rehacer con hora ${totalRedo}, pausas ${totalPause}, recargas ${totalReload}`);
  console.log('ERRORES', JSON.stringify(seen,null,1));errs.forEach(e=>console.log(e));
  await br.close();srv.close();
  process.exit(errs.length?1:0);
})();
