// Prueba del sorteo de rondas: node test/americano.test.js
const A=require('../americano.js');
const assert=require('assert');
function jugar(T){T.rondas[T.rondas.length-1].m.forEach(m=>{const x=Math.floor(Math.random()*25);m.s=T.pts?[x%(T.pts+1),T.pts-x%(T.pts+1)]:[x,7]})}
let out=[];
for(const modo of ['americano','mexicano'])for(let n=4;n<=24;n++)for(const canch of [0,1,2]){
  const jug=Array.from({length:n},(_,i)=>'J'+i);
  const can=canch===0?undefined:Math.max(1,A.maxCanchas(n)-canch);
  const L=A.ciclo(n);
  const T=A.nuevo({modo,jug,pts:24,canchas:can,total:L});
  jugar(T);
  while(T.rondas.length<L){T.rondas.push(A.generar(T));jugar(T)}
  const k=Math.min(T.canchas,A.maxCanchas(n));
  T.rondas.forEach(R=>{
    assert.equal(R.m.length,k);
    const all=[...R.d,...R.m.flatMap(m=>[...m.a,...m.b])];
    assert.equal(all.length,n,'each once'); assert.equal(new Set(all).size,n);
  });
  const H=A.historial(T,T.rondas.length);
  const d=H.desc, rmax=Math.max(...d), rmin=Math.min(...d);
  let maxPar=0,pairsCovered=0;
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){maxPar=Math.max(maxPar,H.comp[i][j]);if(H.comp[i][j])pairsCovered++}
  let maxRiv=0;for(let i=0;i<n;i++)for(let j=0;j<n;j++)maxRiv=Math.max(maxRiv,H.riv[i][j]);
  if(modo==='americano'&&canch===0&&n%4===0){assert.ok(maxPar<=1,'partner repeat n='+n); if(n%4===0) assert.equal(pairsCovered,n*(n-1)/2)}
  assert.ok(rmax-rmin<=1,`rest balance ${modo} n=${n} c=${T.canchas}: ${d}`);
  const tb=A.tabla(T); assert.equal(tb.length,n);
  out.push(`${modo} n=${n} canchas=${T.canchas} rondas=${L} maxComp=${maxPar} maxRiv=${maxRiv} desc=${rmin}-${rmax} cubre=${pairsCovered}/${n*(n-1)/2}`);
}
// console.log(out.join('\n'));
assert.deepEqual(A.nombres('Ana, Beto\nana\n  Caro  ;Dani'),['Ana','Beto','ana 2','Caro','Dani']);
// compensation
const T=A.nuevo({modo:'americano',jug:['a','b','c','d','e'],pts:24});
T.rondas[0].m[0].s=[15,9];const tb=A.tabla(T);
assert.equal(tb.find(x=>x.i===T.rondas[0].d[0]).pts,12);
console.log('OK');
