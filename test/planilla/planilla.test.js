// Prueba de Importar planilla en la app real. Uso: node test/planilla/planilla.test.js   (necesita playwright)
// CAP=carpeta guarda capturas; XLSX=archivo prueba además un Excel con los mismos 38 partidos.
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const RAIZ=path.join(__dirname,'..','..'),TIPOS={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.woff2':'font/woff2'};
const srv=http.createServer((q,r)=>{const f=path.join(RAIZ,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(RAIZ)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':TIPOS[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
// Planilla con solo fecha y ganador, siempre las mismas dos parejas (como la de Fran).
const F='05/01 Totoral Totoral 03/03 10/03 21/03 10/04 02/05 08/05 14/05 05/06 12/06 19/06 26/06 02/07 09/07 17/07 25/07 07/08 09/08 16/08 17/08 21/08 28/08 30/08 04/09 11/09 18/09 02/10 12/10 17/10 30/10 6/11 14/11 15/11 20/11 27/11 28/11'.split(' '),
  G='MMNMNNNMMNMMNNMNMMMMNNNMMNMMMNMMNNNMMM';
const DUO='\t\t\t\n\tFecha\tGanador\t\n'+F.map((f,i)=>`\t${f}\t${G[i]==='M'?'Matiben':'Nesfran'}\t1`).join('\n');
(async()=>{
  const URL=await new Promise(ok=>srv.listen(0,'127.0.0.1',()=>ok(`http://127.0.0.1:${srv.address().port}/index.html`)));
  const br=await chromium.launch(),er=[];
  const nueva=async()=>{const c=await br.newContext({viewport:{width:412,height:900},deviceScaleFactor:2,locale:'es-AR',timezoneId:'America/Argentina/Buenos_Aires'});const pg=await c.newPage();pg.on('pageerror',e=>er.push(e.message));pg.setDefaultTimeout(5000);pg.on('console',m=>m.type()==='error'&&er.push(m.text())&&console.log(m.text()));
    await pg.clock.setFixedTime(new Date('2026-12-22T12:00:00Z'));
    await pg.addInitScript(()=>{if(!localStorage.getItem('marcador-perfil'))localStorage.setItem('marcador-perfil',JSON.stringify({id:'abcdefghij',name:'Fran',nombre:'Fran'}))});
    await pg.goto(URL);await pg.waitForFunction(()=>window.Jug&&window.Inicio);return pg};
  const cap=async(pg,n)=>{if(process.env.CAP)await pg.screenshot({path:path.join(process.env.CAP,n+'.png')})};
  const abrir=async pg=>{await pg.evaluate(()=>Jug.planilla());await pg.waitForSelector('#plTx')};
  const pegar=async(pg,t)=>{await abrir(pg);await pg.fill('#plTx',t);await pg.click('#plPe');await pg.waitForSelector('#plOk')};
  const H=pg=>pg.evaluate(()=>Stats.hist());

  // 1. Solo ganador, dos parejas fijas, dos sin fecha.
  let pg=await nueva();
  await pg.click('[data-a=hist]');await cap(pg,'1-historial');await pg.click('#hiPlan');await pg.waitForSelector('#plTx');await cap(pg,'2-elegir');
  await pg.fill('#plTx',DUO);await pg.click('#plPe');await pg.waitForSelector('#plOk');
  assert.equal(await pg.textContent('#plOk'),'Cargar 38 partidos');
  assert.equal(await pg.inputValue('[data-e="10"]'),'Fran');
  for(const[k,v]of[['00','Mati'],['01','Benja'],['11','Nes']]){await pg.fill(`[data-e="${k}"]`,v);await pg.dispatchEvent(`[data-e="${k}"]`,'change')}
  assert.equal(await pg.inputValue('#plYo'),'fran');await cap(pg,'3-revisar');
  await pg.evaluate(()=>{document.querySelector('#plSheetB').scrollTop=1e5});await cap(pg,'4-revisar-abajo');
  await pg.click('#plOk');await cap(pg,'5-cargado');
  let h=await H(pg);assert.equal(h.length,38);
  assert.equal(h.filter(r=>r.win===0).length,22);assert.equal(h.filter(r=>r.win===1).length,16);
  const ch=h.slice().reverse();
  assert.deepEqual(ch.map(r=>r.win===0?'M':'N').join(''),G);
  assert.deepEqual(ch.map(r=>r.man).slice(0,4),[2,3,3,2]);
  assert.equal(new Date(ch[37].t0).toDateString(),'Sat Nov 28 2026');
  let R=await pg.evaluate(()=>{const r=Jug.resumen();return[r.pj,r.pg,r.rs,r.comp.n,Stats.sinVer()]});assert.deepEqual(R,[38,16,-3,'Nes',0]);
  // Copia de ida y vuelta, y el partido por QR.
  assert.ok(await pg.evaluate(async()=>{const a=Stats.hist();for(const r of a){const x=await Jug.decode(await Jug.encode(r));if(x.man!==r.man||x.win!==r.win||x.t0!==r.t0||x.cfg.names+''!==r.cfg.names+'')return false}return true}));
  for(const r of ['pdfHist'])assert.ok(await pg.evaluate(()=>Stats.pdfHist(Stats.hist()).length>1000&&Stats.pdfMatch(Stats.hist()[0]).length>500));
  await pg.click('#hiBody .hit');await cap(pg,'6-partido');
  await pg.evaluate(()=>{document.querySelectorAll('.sheet').forEach(x=>x.hidden=true);Inicio.show()});await cap(pg,'7-inicio');
  await pg.evaluate(()=>Jug.openMe());await cap(pg,'8-mis-estadisticas');
  // De nuevo la misma: no repite.
  await pegar(pg,DUO);assert.equal(await pg.textContent('#plOk'),'Cargar 0 partidos');
  // Quitar todo.
  await abrir(pg);await pg.click('#plBo');await pg.click('#plBo');assert.equal((await H(pg)).length,0);

  // 2. Ganadores / perdedores con resultado dado vuelta y fecha con año.
  pg=await nueva();
  await pegar(pg,'Fecha;Ganadores;Perdedores;Resultado\n3/4/2025;Fran y Nes;Mati y Benja;6-4 6-3\n5/4/2025;Mati/Benja;Fran/Nes;4-6 6-7(5)\n6/4/2025;Fran;;');
  assert.equal(await pg.textContent('#plOk'),'Cargar 2 partidos');await pg.click('#plOk');h=await H(pg);
  assert.deepEqual(h[0].sets.map(x=>x.g),[[6,4],[7,6]]);assert.deepEqual(h[0].sets[1].t,[7,5]);assert.deepEqual(h[0].me,[1,0]);assert.equal(new Date(h[1].t0).getMonth(),3);
  // 3. Registro personal: compañero, rivales, gané/perdí.
  pg=await nueva();
  await pegar(pg,'Fecha,Compañero,Rival 1,Rival 2,Resultado\n2025-03-01,Nes,Mati,Benja,Perdido\n2025-03-02,Nes,Mati,Benja,Ganado');
  await pg.click('#plOk');h=await H(pg);assert.deepEqual(h.map(r=>r.win),[0,1]);assert.equal(h[0].cfg.names[0],'Fran / Nes');
  // 4. Parejas y quién ganó, sin fecha.
  pg=await nueva();
  await pegar(pg,'Pareja 1\tPareja 2\tGanador\nFran - Nes\tMati - Benja\tMati - Benja\nFran - Nes\tMati - Benja\t1');
  await pg.click('#plOk');h=await H(pg);assert.deepEqual(h.map(r=>[r.win,r.man]),[[0,3],[1,3]]);
  // 5. Con el historial casi lleno, importar no borra partidos jugados: o entra todo o no entra nada.
  pg=await nueva();
  const lleno=await pg.evaluate(()=>{const rel='x'.repeat(16000),a=Array.from({length:299},(_,i)=>({id:'p'+i,t0:1e12-i,win:0,sets:[],g:[0,0],p:[0,0],log:[{w:0,s:0,o:[0,0],g:[0,0],p:[0,0],n:0,t:1,rel}],cfg:{names:['a','b'],players:[['a',''],['b','']]}}));Stats.putHist(a);const n=Stats.hist().length;const m=Array.from({length:3000},(_,i)=>({id:'m'+i,man:2,t0:1,win:0,sets:[],log:[],rel:'y'.repeat(900),cfg:{names:['a','b'],players:[['a',''],['b','']]}}));return[n,Stats.putHist(a.concat(m),true),Stats.hist().length]});
  assert.deepEqual(lleno,[299,false,299]);
  // 6. Excel.
  if(process.env.XLSX){pg=await nueva();await abrir(pg);await pg.setInputFiles('#plFile',process.env.XLSX);await pg.waitForSelector('#plOk');assert.equal(await pg.textContent('#plOk'),'Cargar 38 partidos');assert.equal(await pg.$('#plAn'),null);await pg.click('#plOk');h=await H(pg);assert.equal(new Date(h[0].t0).toDateString(),'Fri Nov 28 2025');console.log('Excel bien')}
  assert.deepEqual(er,[]);await br.close();srv.close();console.log('Todo bien');
})().catch(e=>{console.error(e);process.exit(1)});
