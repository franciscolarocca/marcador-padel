// Marcador de referencia, escrito aparte del de la app, con las reglas FIP.
function mk(cfg){return{cfg,sets:[],g:[0,0],p:[0,0],tb:null,srv:0,tbSrv:0,ps:[0,0],dc:0,win:null}}
const C=o=>JSON.parse(JSON.stringify(o));
function wonSets(s,i){return s.sets.filter(x=>x.w===i).length}
function needS(s){return s.cfg.best===5?3:2}
function isDec(s){return wonSets(s,0)===needS(s)-1&&wonSets(s,1)===needS(s)-1}
function passServe(s){if(!s.cfg.single)s.ps[s.srv]^=1;s.srv^=1}
function closeSet(s,i,tbPts,sup){
  s.sets.push({g:sup?[i===0?1:0,i===1?1:0]:s.g.slice(),t:tbPts,w:i,sup:!!sup});
  s.g=[0,0];s.p=[0,0];s.tb=null;
  if(wonSets(s,i)>=needS(s)){s.win=i;return}
  if(isDec(s)&&(s.cfg.dec==='super'||s.cfg.dec==='tbd')){s.tb=s.cfg.dec;s.tbSrv=s.srv}
}
function play(s,i){
  if(s.win!==null)throw new Error('punto con partido terminado');
  const j=1-i;
  if(s.tb){
    s.p[i]++;const tot=s.p[0]+s.p[1];
    if(tot%2===1)passServe(s);
    const tgt=s.tb==='super'?10:7;
    if(s.p[i]>=tgt&&s.p[i]-s.p[j]>=2){
      const t=s.p.slice(),sup=s.tb!=='tb7';
      // Después del tie-break saca primero la pareja que recibió primero en el tie-break.
      s.srv=1-s.tbSrv;
      if(!sup)s.g[i]++;
      closeSet(s,i,t,sup);
    }
    return;
  }
  const m=s.cfg.adv,deuceDecisive=s.p[0]===3&&s.p[1]===3&&(m==='oro'?s.dc>=1:m==='star'?s.dc>=3:false);
  s.p[i]++;
  if(s.p[i]>=4&&(deuceDecisive||s.p[i]-s.p[j]>=2)){
    s.g[i]++;s.p=[0,0];s.dc=0;passServe(s);
    const a=s.g[i],b=s.g[j],G=s.cfg.mini?4:6;
    if(a>=G&&a-b>=2){closeSet(s,i,null,false);return}
    if(a===G&&b===G&&!(isDec(s)&&s.cfg.dec==='largo')){s.tb='tb7';s.tbSrv=s.srv}
    return;
  }
  if(s.p[0]===4&&s.p[1]===4){s.p=[3,3]}
  if(s.p[0]===3&&s.p[1]===3)s.dc++;
}
// Qué define el punto si lo gana t: 3 partido, 2 set, 1 juego, 0 nada.
function level(s,t){const c=C(s),ns=c.sets.length,ng=c.g[0]+c.g[1],tb=c.tb;play(c,t);return c.win!==null?3:c.sets.length>ns?2:(c.g[0]+c.g[1]!==ng)?1:0}
module.exports={mk,play,level,C};
