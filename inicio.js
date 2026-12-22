// Pantalla de inicio: lo primero que se ve al abrir la app.
// Si quedó un partido a medias, la app abre directo en el marcador y el inicio queda a un toque (botón Inicio).
(function(){
const $=id=>document.getElementById(id);
const M=()=>window.MP,ST=()=>window.Stats,J=()=>window.Jug;
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

// ---------- Dibujos propios: pelota y paleta de pádel ----------
let nb=0;
function ball(s){const r=s/2-1,id='hb'+(nb++);return`<svg width="${s}" height="${s}" viewBox="${-s/2} ${-s/2} ${s} ${s}" aria-hidden="true"><defs><radialGradient id="${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#f4ffb8"/><stop offset=".45" stop-color="#d4f53a"/><stop offset="1" stop-color="#8db816"/></radialGradient></defs><circle r="${r}" fill="url(#${id})"/><path d="M${-r*.78} ${-r*.6}C${-r*.15} ${-r*.25} ${-r*.15} ${r*.25} ${-r*.78} ${r*.6}M${r*.78} ${-r*.6}C${r*.15} ${-r*.25} ${r*.15} ${r*.25} ${r*.78} ${r*.6}" stroke="#fff" stroke-width="${Math.max(1.2,r*.12)}" fill="none" opacity=".9" stroke-linecap="round"/></svg>`}
function racket(){let h='';
  for(let y=22;y<=78;y+=8)for(let x=22;x<=78;x+=8){const dx=(x-50)/34,dy=(y-50)/36;if(dx*dx+dy*dy<.78)h+=`<circle cx="${x+(y/8%2?4:0)-2}" cy="${y}" r="2.2"/>`}
  return`<svg viewBox="0 0 100 160" aria-hidden="true"><defs><linearGradient id="hmRk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a74c9"/><stop offset="1" stop-color="#0e2b57"/></linearGradient></defs>
  <path d="M50 4C76 4 92 24 92 50c0 22-12 36-28 44l-6 14H42l-6-14C20 86 8 72 8 50 8 24 24 4 50 4z" fill="url(#hmRk)"/>
  <path d="M36 94C20 86 8 72 8 50 8 24 24 4 50 4s42 20 42 46c0 22-12 36-28 44" fill="none" stroke="#d4f01c" stroke-width="3"/>
  <g fill="#000" fill-opacity=".45">${h}</g><path d="M40 92h20l-3 18H43z" fill="#0e2b57"/>
  <rect x="42" y="108" width="16" height="44" rx="5" fill="#111827"/><path d="M42 114l16 6M42 122l16 6M42 130l16 6M42 138l16 6" stroke="#2b3447" stroke-width="2"/><rect x="40" y="150" width="20" height="7" rx="3" fill="#d4f01c"/></svg>`}
const IC={
  play:'<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" fill="currentColor"/></svg>',
  chev:'<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  bolt:'<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="currentColor"/></svg>',
  pen:'<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round"/></svg>',
  chart:'<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M5 20V12M12 20V5M19 20v-5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  hist:'<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="2.2" fill="none"/><path d="M12 7.5V12l3 2" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
  users:'<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><circle cx="9" cy="8.5" r="3.4" stroke="currentColor" stroke-width="2.1" fill="none"/><path d="M2.8 19.5c.7-3.4 3.2-5.2 6.2-5.2s5.5 1.8 6.2 5.2M16 5.6a3.2 3.2 0 0 1 0 6.1M18 14.6c1.7.7 2.8 2.3 3.2 4.9" stroke="currentColor" stroke-width="2.1" fill="none" stroke-linecap="round"/></svg>',
  gear:'<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z" stroke="currentColor" stroke-width="2" fill="none"/><path d="M19.4 13.5l1.6 1.2-2 3.4-1.9-.7a7.6 7.6 0 0 1-2 1.2L14.8 21h-4l-.3-2a7.6 7.6 0 0 1-2-1.2l-1.9.7-2-3.4 1.6-1.2a7.7 7.7 0 0 1 0-2.4L4.6 9.9l2-3.4 1.9.7a7.6 7.6 0 0 1 2-1.2l.3-2h4l.3 2a7.6 7.6 0 0 1 2 1.2l1.9-.7 2 3.4-1.6 1.2a7.7 7.7 0 0 1 0 2.4z" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/></svg>',
  trophy:'<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1.5A3 3 0 0 0 7 10.5M17 6h3v1.5a3 3 0 0 1-3 3M12 14v4M8 21h8" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  home:'<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linejoin="round"/></svg>'
};

// ---------- Estilos (siguen el modo Día / Noche de la app) ----------
document.head.insertAdjacentHTML('beforeend',`<style>
#home{--hb:#060b16;--hc:#111a2c;--hi:#f2f6fc;--hm:#8fa1bd;--hl:rgba(255,255,255,.08);--hs1:rgba(0,0,0,.4);--hs2:rgba(0,0,0,.6);--hbg:#c8ff2e;--hbt:#10200a;--htop:#0f2248;--hw:#4be38f;--hp:#ff7a95;--hk:#7fb4ff;--hor:#ff9a5c;--hlime:#c8ff2e;
  position:fixed;inset:0;z-index:4;background:var(--hb);color:var(--hi);overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;font-family:Barlow,sans-serif}
[data-estilo=dia] #home{--hb:#eef2f7;--hc:#fff;--hi:#0b1a33;--hm:#5b6b83;--hl:#e2e8f0;--hs1:rgba(11,26,51,.07);--hs2:rgba(11,26,51,.28);--hbg:#0b1a33;--hbt:#fff;--htop:#dfe8f4;--hw:#1f9d55;--hp:#d6335a;--hk:#1a559c;--hor:#e4602a;--hlime:#d4f01c}
#home[hidden]{display:none}
#home:before{content:"";position:absolute;left:0;right:0;top:0;height:380px;background:linear-gradient(180deg,var(--htop),transparent);pointer-events:none}
#home button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}
#home button:focus-visible{outline:2px solid var(--hlime);outline-offset:2px}
#home button:active{transform:scale(.97)}
.hm{position:relative;max-width:640px;min-height:100%;box-sizing:border-box;margin:0 auto;padding:calc(8px + env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px)) calc(24px + env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px));display:flex;flex-direction:column}
.hmL{display:flex;flex-direction:column;flex:1 0 auto}
.hmHd{display:flex;align-items:center;gap:8px;min-height:48px;padding:0 4px}
.hmWm{display:flex;align-items:center;gap:8px;font:800 18px "Barlow Condensed",sans-serif;letter-spacing:.12em}
#home .hmMe{margin-left:auto;display:flex;align-items:center;gap:8px;background:var(--hc);border-radius:24px;padding:4px 14px 4px 4px;min-height:40px;font:600 15px Barlow,sans-serif;box-shadow:0 1px 2px var(--hs1);max-width:55%}
#home .hmMe .ava.sm{width:32px;height:32px}
.hmMe b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hmGr{padding:12px 4px}
.hmGr small{font:600 14px Barlow,sans-serif;color:var(--hm)}
.hmGr h1{font:800 34px/1.02 "Barlow Condensed",sans-serif;margin:4px 0 0;letter-spacing:.005em;color:var(--hi)}
.hmSt{display:flex;flex-wrap:wrap;align-items:center;gap:10px 12px;background:var(--hc);border-radius:18px;padding:10px 14px;margin-bottom:16px;box-shadow:0 1px 2px var(--hs1);min-height:64px}
.hmSt .rg{position:relative;width:44px;height:44px;flex:none}.hmSt .rg svg{position:absolute;inset:0}.hmSt .rg b{position:absolute;inset:0;display:grid;place-items:center;font:800 14px "Barlow Condensed",sans-serif}
.hmSt .t{flex:1;min-width:0}.hmSt .t b{display:block;font:600 15px Barlow,sans-serif}.hmSt .t small{color:var(--hm);font-size:13px}
.hmStM{display:flex;align-items:center;gap:12px;flex:1 1 150px;min-width:0}
.hmStX{display:flex;gap:6px}.hmStX>span{display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:50px;padding:5px 8px;border-radius:12px;background:var(--hl);box-sizing:border-box;min-width:0}
.hmStX b{font:800 19px/1.1 "Barlow Condensed",sans-serif;white-space:nowrap;max-width:110px;overflow:hidden;text-overflow:ellipsis}.hmStX b.w{color:var(--hw)}.hmStX b.p{color:var(--hp)}.hmStX small{font:700 10px Barlow,sans-serif;letter-spacing:.1em;color:var(--hm);white-space:nowrap}
.hmDots{display:flex;align-items:center;gap:4px;margin-top:4px}.hmDots i{width:8px;height:8px;border-radius:50%;background:var(--hw)}.hmDots i.l{background:var(--hp)}.hmDots i.e{background:var(--hl);box-shadow:inset 0 0 0 1px var(--hl)}.hmDots small{margin-left:6px;line-height:8px}
#home .hmStB{background:var(--hbg);color:var(--hbt);font:800 15px "Barlow Condensed",sans-serif;letter-spacing:.05em;padding:10px 14px;border-radius:12px;white-space:nowrap}
.hmHero{position:relative;flex:1 0 auto;display:flex;flex-direction:column;justify-content:flex-end;border-radius:28px;background:radial-gradient(120% 100% at 100% 0%,#1d4f99 0%,#0f2a57 45%,#0b1a33 100%);color:#fff;padding:24px 20px 20px;overflow:hidden;box-shadow:0 24px 40px -20px rgba(11,26,51,.55)}
[data-estilo=noche] .hmHero{background:radial-gradient(120% 100% at 100% 0%,#2a64c0 0%,#143a78 45%,#0d2554 100%);box-shadow:0 24px 48px -20px rgba(42,100,192,.55),inset 0 0 0 1px rgba(255,255,255,.1)}
.hmHero .ln{position:absolute;left:-20%;top:-30%;width:90%;height:170%;transform:rotate(-24deg);pointer-events:none}
.hmHero .rk{position:absolute;right:14px;top:14px;width:92px;transform:rotate(28deg);transform-origin:50% 40%;filter:drop-shadow(0 18px 18px rgba(0,0,0,.45));pointer-events:none}
.hmHero .bl{position:absolute;right:122px;top:26px;filter:drop-shadow(0 8px 10px rgba(0,0,0,.4));pointer-events:none}
.hmK{position:relative;font:700 12px "Barlow Condensed",sans-serif;letter-spacing:.18em;color:#d4f01c}
.hmHero h2{position:relative;font:800 40px/.95 "Barlow Condensed",sans-serif;margin:8px 0 0;color:#fff}
.hmHero p{position:relative;color:#b9c9e2;font-size:15px;margin:8px 0 0;max-width:210px;line-height:1.3}
.hmSeg{position:relative;display:grid;grid-template-columns:1fr 1fr;background:rgba(255,255,255,.1);border-radius:14px;padding:4px;margin-top:20px}
#home .hmSeg button{height:40px;border-radius:10px;display:flex;align-items:center;justify-content:center;gap:6px;font:600 15px Barlow,sans-serif;color:#c9d6ea;text-align:center}
#home .hmSeg button.on{background:#fff;color:#0b1a33;-webkit-text-fill-color:#0b1a33;font-weight:600;box-shadow:0 2px 6px rgba(0,0,0,.2)}
#home .hmGo{position:relative;display:flex;margin-top:8px;height:56px;border-radius:16px;background:#d4f01c;color:#13240a;align-items:center;justify-content:space-between;padding:0 8px 0 20px;font:800 19px "Barlow Condensed",sans-serif;letter-spacing:.04em;box-shadow:inset 0 1px 0 rgba(255,255,255,.6);width:100%}
[data-estilo=noche] #home .hmGo{background:#c8ff2e}
.hmGo i{width:40px;height:40px;border-radius:12px;background:#13240a;color:#d4f01c;display:grid;place-items:center;font-style:normal;flex:none}
.hmTk{position:relative;margin-top:16px;display:grid;grid-template-columns:1fr 112px;background:var(--hc);border-radius:22px;box-shadow:0 1px 2px var(--hs1),0 12px 24px -16px var(--hs2)}
.hmTk:before,.hmTk:after{content:"";position:absolute;right:104px;width:16px;height:16px;border-radius:50%;background:var(--hb)}
.hmTk:before{top:-8px}.hmTk:after{bottom:-8px}
.hmTk .l{padding:16px 12px 16px 16px;border-right:2px dashed var(--hl);min-width:0}
.hmLab{font:700 12px "Barlow Condensed",sans-serif;letter-spacing:.16em;color:var(--hor);display:flex;align-items:center;gap:6px}
.hmSn{margin-left:auto;color:var(--hm);letter-spacing:.12em}
.hmSv{display:inline-flex;flex:none;margin-left:-2px}
.hmSc{margin-left:auto;display:flex;align-items:center;gap:8px;padding-left:8px;font:800 20px "Barlow Condensed",sans-serif}.hmSc .ps{color:var(--hm);font-size:17px}.hmSc .g{min-width:12px;text-align:center}
.hmSc .pt{min-width:36px;height:26px;padding:0 4px;box-sizing:border-box;border-radius:8px;background:rgba(255,122,46,.16);color:var(--hor);display:grid;place-items:center;font-size:17px}
.hmLab i{width:7px;height:7px;border-radius:50%;background:#ff5a2a;font-style:normal}
.hmRow{display:flex;align-items:center;gap:8px;margin-top:10px;font:600 15px Barlow,sans-serif;white-space:nowrap}
.hmRow .nm{overflow:hidden;text-overflow:ellipsis;min-width:0}
.hmRow .s{margin-left:auto;font:800 20px "Barlow Condensed",sans-serif;letter-spacing:.12em;padding-left:8px}
.hmRow.lo,.hmRow.lo .s{color:var(--hm)}
.hmAv{display:inline-flex;align-items:center;flex:none}
.hmAv>span{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;overflow:hidden;font:800 13px "Barlow Condensed",sans-serif;color:#0b1a33;box-shadow:0 0 0 2px var(--hc)}
.hmAv>span:first-child{position:relative;z-index:1}.hmAv>span+span{margin-left:-6px}.hmAv .ava{width:28px;height:28px}.hmAv .ava .ico{font-size:17px}.hmAv .ava img{border-radius:50%}
#home .hmTk .r{text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:12px}
.hmTk .r .hc{width:72px;height:72px;border-radius:50%;background:#ff7a2e;color:#fff;display:grid;place-items:center;box-shadow:0 10px 20px -8px rgba(255,122,46,.8)}
.hmTk .r .hc.hv{background:var(--hbg);color:var(--hbt);box-shadow:0 10px 20px -8px var(--hs2)}
.hmTk .r .hlb{font:800 15px "Barlow Condensed",sans-serif;letter-spacing:.06em;color:var(--hor)}
.hmTk .r .hlb.hv{color:var(--hi)}
.hmQ{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:16px}
#home .hmQ button{display:block;text-align:center;font:600 13px Barlow,sans-serif;color:var(--hi)}
.hmQ .qi{position:relative;height:68px;border-radius:20px;background:var(--hc);display:grid;place-items:center;margin-bottom:8px;box-shadow:0 1px 2px var(--hs1),0 8px 16px -12px var(--hs2)}
.hmQ em{position:absolute;top:-6px;right:-4px;min-width:22px;height:22px;padding:0 6px;box-sizing:border-box;border-radius:11px;background:var(--hbg);color:var(--hbt);font:600 12px/22px Barlow,sans-serif;font-style:normal}
.hmRe{display:flex;flex-direction:column;margin-top:16px;background:var(--hc);border-radius:22px;padding:14px 16px 6px;box-shadow:0 1px 2px var(--hs1)}
.hmRe h3{display:flex;justify-content:space-between;align-items:center;font:700 12px "Barlow Condensed",sans-serif;letter-spacing:.16em;color:var(--hm);margin:0 0 4px}
#home .hmRe h3 button{color:var(--hk);letter-spacing:.04em;font:700 14px "Barlow Condensed",sans-serif;padding:4px 0}
#home .hmRr{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;border-top:1px solid var(--hl);min-height:60px;padding:8px 0;width:100%}
#home .hmRr:first-of-type{border-top:0}
.hmRr b{display:block;font:600 15px Barlow,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hmRr small{color:var(--hm);font-size:13px}
.hmRr .s{font:800 18px "Barlow Condensed",sans-serif;letter-spacing:.04em;text-align:right;white-space:nowrap}.hmRr .s small{display:block;font:600 11px Barlow,sans-serif;letter-spacing:.06em}
.hmRx{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;color:var(--hm);font-size:14px;line-height:1.35;padding:18px 24px 14px;border-top:1px solid var(--hl)}.hmRx span{max-width:260px}.hmRx svg{opacity:.8}
.hmRr .s.w{color:var(--hw)}.hmRr .s.p{color:var(--hp)}
[data-estilo=noche] .hmTk,[data-estilo=noche] .hmQ .qi,[data-estilo=noche] .hmRe,[data-estilo=noche] #home .hmMe,[data-estilo=noche] .hmSt{box-shadow:inset 0 0 0 1px var(--hl)}
.q1{color:#2a9d2a}.q2{color:#1a8fc2}.q3{color:#e4602a}.q4{color:#6d4fd6}
[data-estilo=noche] .q1{color:#4be38f}[data-estilo=noche] .q2{color:#45d4ff}[data-estilo=noche] .q3{color:#ff8a3d}[data-estilo=noche] .q4{color:#b07bff}
/* Pantallas anchas (tablet acostada, computadora): la cancha a la izquierda y lo demás a la derecha */
@media(min-width:600px) and (orientation:landscape){
.hm{max-width:1240px;display:grid;grid-template-columns:minmax(0,1fr) minmax(360px,440px);grid-template-rows:auto auto 1fr;column-gap:24px;min-height:100%;box-sizing:border-box}
.hmHd{grid-column:1/-1}.hmL{grid-column:1;grid-row:2/4;display:flex;flex-direction:column}.hmR{grid-column:2;grid-row:2/4;display:flex;flex-direction:column;padding-top:12px}
.hmL .hmSt{display:none}.hmR .hmSt{display:flex}
.hmHero{padding:40px 36px 32px;min-height:440px}.hmHero .ln g{stroke-opacity:.11}
.hmR .hmStX{width:100%}.hmR .hmStX>span{flex:1}
.hmHero h2{font-size:clamp(48px,7vh,72px)}.hmHero p{font-size:17px;max-width:340px}
.hmHero .rk{width:clamp(150px,20vw,230px);right:7%;top:6%}.hmHero .bl{right:calc(7% + clamp(170px,23vw,260px));top:18%}
.hmSeg,#home .hmGo{max-width:460px}#home .hmSeg button{height:48px;font-size:17px}#home .hmGo{height:64px;font-size:22px}
.hmTk{margin-top:0}.hmRe{flex:1 0 auto}
}
.hmR .hmSt{display:none}
@media(min-width:600px) and (orientation:landscape){.hmR .hmSt{display:flex}}
@media(min-width:600px) and (orientation:portrait){.hmGr h1{font-size:44px}.hmHero{padding:32px 28px 28px}.hmHero h2{font-size:56px}.hmHero{min-height:480px}.hmHero .rk{width:150px;right:44px;top:26px}.hmHero .bl{right:230px;top:60px}.hmHero p{max-width:none}}
/* Teléfono acostado: todo entra a la vista, la cancha queda fija a la izquierda y lo demás a la derecha */
@media(min-width:600px) and (orientation:landscape) and (max-height:560px){
.hm{grid-template-columns:minmax(0,1fr) minmax(340px,400px);grid-template-rows:auto 1fr;column-gap:16px;padding-bottom:calc(12px + env(safe-area-inset-bottom,0px))}
.hmHd{min-height:44px}.hmGr{display:none}
.hmL{grid-row:2/3;align-self:start;position:sticky;top:8px;height:calc(100dvh - 72px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));min-height:250px}
.hmR{grid-row:2/3;padding-top:0}
.hmHero{min-height:0;padding:16px 20px 16px;border-radius:22px}
.hmHero h2{font-size:34px}.hmHero h2 br{display:none}.hmHero p{display:none}
.hmSeg{margin-top:12px}#home .hmSeg button{height:38px;font-size:15px}#home .hmGo{height:50px;font-size:19px}
.hmHero .rk{width:84px;right:22px;top:10px}.hmHero .bl{right:142px;top:54px}
.hmR .hmSt{min-height:0;padding:8px 12px;margin-bottom:10px;flex-wrap:nowrap}.hmR .hmStX{width:auto}.hmR .hmStX>span{flex:none}.hmStMx,.hmStC{display:none!important}
.hmTk .l{padding:10px 12px 10px 14px}.hmRow{margin-top:6px}.hmTk .r .hc{width:54px;height:54px}#home .hmTk .r{gap:4px;padding:8px}
.hmQ{margin-top:10px;gap:6px}.hmQ .qi{height:46px;border-radius:16px;margin-bottom:4px}#home .hmQ button{font-size:12px}
.hmRe{margin-top:10px;padding:10px 14px 4px}#home .hmRr{min-height:50px;padding:6px 0}.hmRx{padding:10px 16px}
}
/* Teléfono: el ticket del partido a medias deja más lugar a los nombres */
@media(max-width:599px){.hmStMx,.hmStC{display:none!important}.hmTk{grid-template-columns:1fr 84px}.hmTk:before,.hmTk:after{right:76px}#home .hmTk .r{padding:10px 4px}.hmTk .r .hc{width:56px;height:56px}.hmRow .nm{font-size:14px}.hmTk .l{padding:14px 10px 14px 14px}.hmRow{gap:6px}.hmSc{gap:6px;padding-left:4px}.hmSc .pt{min-width:32px}}
@media(max-width:420px){.hmSv{display:none!important}}
/* Botón para volver al inicio desde el marcador */
#toHome{display:flex;align-items:center;justify-content:center;gap:6px}
@media(orientation:portrait){.bar{grid-template-columns:52px}#toHome span{display:none}}
.toast{z-index:7}
</style>`);

// ---------- Datos ----------
const enJuego=()=>{const m=M();return !!(m&&m.S&&m.S.win===null&&m.L.length)};
const hist=()=>{try{return ST().histR?ST().histR():ST().hist()}catch(e){return[]}};
const DIAS=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'],MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const hoy=()=>{const d=new Date();return`${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`};
function cuando(t){if(!t)return'';const d=new Date(t),a=new Date();a.setHours(0,0,0,0);const x=new Date(d);x.setHours(0,0,0,0);const n=Math.round((a-x)/864e5);
  return n===0?'Hoy':n===1?'Ayer':n<7?DIAS[d.getDay()]:`${d.getDate()} ${MESES[d.getMonth()].slice(0,3)}${d.getFullYear()!==a.getFullYear()?' '+d.getFullYear():''}`}
const cuandoR=r=>r.man===3?'Sin fecha':cuando(r.t0);
const PAL=['#ff8a3d','#45d4ff'];
// Íconos de una pareja: el de su perfil si es amigo o sos vos; si no, la inicial con el color de la pareja.
function pareja(c,t){const pl=(c.players||[])[t]||[],ids=(c.pids||[])[t]||[],col=(c.col&&c.col[t])||PAL[t];
  const one=k=>{const a=J()&&J().avaDe(ids[k]);if(a)return`<span class="ava">${a}</span>`;const n=(pl[k]||'').trim();return`<span style="background:${col}">${esc((n||'?').charAt(0).toUpperCase())}</span>`};
  return`<span class="hmAv">${one(0)}${pl[1]?one(1):''}</span>`}
const sets=(r,q)=>{const a=(r.sets||[]).map(x=>x.sup?x.t[q]:x.g[q]);return a};

// ---------- Armado ----------
let det=false,armado=0;
function draw(){
  const m=M();if(!m)return;const S=m.S,R=J()?J().resumen():{p:null,amigos:0,pj:0,pg:0,res:[],racha:0},H=hist(),p=R.p;
  det=!!S.cfg.det;
  // Franja con tus números
  let st;
  if(!p)st=`<div class="t"><b>Tus números, en un vistazo</b><small>Creá tu perfil y la app suma tus partidos.</small></div><button class="hmStB" data-a="perfil">CREAR</button>`;
  else if(!R.pj)st=`<div class="t"><b>Hola, ${esc(p.name)}</b><small>Tus números aparecen después de tu primer partido.</small></div>`;
  else{const pc=Math.round(R.pg*100/R.pj),r=19,C=2*Math.PI*r;
    st=`<div class="rg"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="${r}" stroke="var(--hl)" stroke-width="5" fill="none"/><circle cx="22" cy="22" r="${r}" stroke="var(--hw)" stroke-width="5" fill="none" stroke-linecap="round" stroke-dasharray="${(C*pc/100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 22 22)"/></svg><b>${pc}%</b></div>`;
    const u5=R.res.slice(0,5).reverse(),rs=R.rs||0,sw=(R.sets||[0,0]);
    st=`<div class="hmStM">${st}<div class="t"><b>Ganaste ${R.pg} de ${R.pj}</b><div class="hmDots" aria-label="Últimos partidos">${'<i class="e"></i>'.repeat(5-u5.length)}${u5.map(g=>`<i class="${g?'':'l'}"></i>`).join('')}<small>Últimos 5</small></div></div></div>
    <div class="hmStX"><span><b class="${rs>0?'w':'p'}">${rs>=2?'🔥':''}${Math.abs(rs)}${rs>0?'G':'P'}</b><small>RACHA</small></span>${sw[0]+sw[1]?`<span><b>${sw[0]}-${sw[1]}</b><small>SETS</small></span>`:''}${R.mejor>=2?`<span class="hmStMx"><b>${R.mejor}</b><small>MEJOR RACHA</small></span>`:''}${R.comp?`<span class="hmStC"><b>${esc(R.comp.n)}</b><small>COMPAÑERO</small></span>`:''}</div>`}
  const strip=`<div class="hmSt" role="group" aria-label="Tus números">${st}</div>`;
  // Partido a medias, o el último que se jugó
  let tk='';
  if(enJuego()){const c=S.cfg,pt=typeof ptLabels==='function'?ptLabels():['',''],ns=(S.sets||[]).length+1;
    // Marcador completo: sets anteriores (chicos), juegos del set que se juega y los puntos del game.
    tk=`<div class="hmTk"><div class="l"><div class="hmLab"><i></i>PARTIDO A MEDIAS<span class="hmSn">${S.tb?'TIE-BREAK':'SET '+ns}</span></div>${[0,1].map(q=>`<div class="hmRow">${pareja(c,q)}<span class="nm">${esc(c.names[q])}</span>${S.srv===q?`<span class="hmSv" aria-label="saca">${ball(12)}</span>`:''}<span class="hmSc">${sets(S,q).map(v=>`<span class="ps">${v}</span>`).join('')}<span class="g">${S.g[q]}</span><span class="pt">${esc(pt[q])}</span></span></div>`).join('')}</div>
      <button class="r" data-a="seguir" aria-label="Seguir el partido"><span class="hc">${IC.play}</span><span class="hlb">SEGUIR</span></button></div>`}
  else{const r=H.find(x=>x.win!=null);
    if(r){const y=J()&&J().yo(r),t=y?y[0]:null,lab=t==null?`ÚLTIMO PARTIDO · ${esc(cuandoR(r)).toUpperCase()}`:r.win===t?'ÚLTIMO · GANASTE':'ÚLTIMO · PERDISTE';
      tk=`<div class="hmTk"><div class="l"><div class="hmLab" style="color:${t!=null&&r.win!==t?'var(--hp)':'var(--hw)'}">${IC.trophy}${lab}</div>${[0,1].map(q=>`<div class="hmRow ${r.win===q?'':'lo'}">${pareja(r.cfg,q)}<span class="nm">${esc(r.cfg.names[q])}</span><span class="s">${sets(r,q).join(' ')||(r.win===q?'🏆':'')}</span></div>`).join('')}</div>
        <button class="r" data-a="ver" data-id="${esc(r.id)}" aria-label="Ver las estadísticas del último partido"><span class="hc hv">${IC.chart}</span><span class="hlb hv">VER</span></button></div>`}}
  // Accesos
  // En Historial, número solo si hay partidos nuevos sin ver (no el total).
  const nh=ST().sinVer?ST().sinVer():0;
  const q=`<div class="hmQ"><button data-a="stats"><span class="qi q1">${IC.chart}</span>Estadísticas</button><button data-a="hist"><span class="qi q2">${IC.hist}${nh?`<em>${nh}</em>`:''}</span>Historial</button><button data-a="amigos"><span class="qi q3">${IC.users}</span>Amigos</button><button data-a="ajustes"><span class="qi q4">${IC.gear}</span>Ajustes</button></div>`;
  // Últimos partidos
  const fin=H.filter(x=>x.win!=null),skip=enJuego()?0:1,L=fin.slice(skip,skip+8);
  const re=L.length?`<div class="hmRe"><h3>ÚLTIMOS PARTIDOS<button data-a="hist">Historial ›</button></h3>${L.map(r=>{const y=J()&&J().yo(r),t=y?y[0]:null,g=t!=null?r.win===t:null;
    return`<button class="hmRr" data-a="ver" data-id="${esc(r.id)}">${pareja(r.cfg,t==null?r.win:1-t)}<span><b>${t==null?esc(r.cfg.names[0])+' vs '+esc(r.cfg.names[1]):'vs '+esc(r.cfg.names[1-t])}</b><small>${esc(cuandoR(r))}${t==null&&!(r.sets||[]).length?' · ganó '+esc(r.cfg.names[r.win]):''}</small></span><span class="s ${g===true?'w':g===false?'p':''}">${(r.sets||[]).map(x=>{const v=x.sup?x.t:x.g,o=t==null?r.win:t;return`${v[o]}-${v[1-o]}`}).join(' ')}${g!=null?`<small>${g?'GANADO':'PERDIDO'}</small>`:''}</span></button>`}).join('')}${L.length<3?`<div class="hmRx">${ball(28)}<span>Cada partido que termines se suma acá, con tu racha y tus números.</span></div>`:''}</div>`:'';
  const hero=`<div class="hmHero"><svg class="ln" viewBox="0 0 200 400" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#fff" stroke-opacity=".07" stroke-width="1.5"><rect x="10" y="10" width="180" height="380"/><path d="M10 200h180M10 71h180M10 329h180M100 71v258"/></g></svg><div class="rk">${racket()}</div><div class="bl">${ball(44)}</div>
    <div class="hmK">NUEVO PARTIDO</div><h2>A LA<br> CANCHA</h2><p>Elegí quién juega y el marcador hace el resto.</p>
    <div class="hmSeg" role="radiogroup" aria-label="Cómo se anota"><button role="radio" data-a="det0" class="${det?'':'on'}" aria-checked="${!det}">${IC.bolt}Rápido</button><button role="radio" data-a="det1" class="${det?'on':''}" aria-checked="${det}">${IC.pen}Con anotador</button></div>
    <button class="hmGo" data-a="nuevo"><span id="hmGoT">ELEGIR JUGADORES</span><i>${IC.chev}</i></button></div>`;
  $('home').innerHTML=`<div class="hm"><div class="hmHd"><div class="hmWm">${ball(18)}MARCADOR</div><button class="hmMe" data-a="perfil">${p?`<span class="ava sm">${J().ava(p)}</span><b>${esc(p.name)}</b>`:'<b style="padding-left:10px">Crear perfil</b>'}</button></div>
    <div class="hmL"><div class="hmGr"><small>${hoy()}</small><h1>¿Jugamos${p?', '+esc(p.name):''}?</h1></div>${strip}${hero}</div>
    <div class="hmR">${strip}${tk}${q}${re}</div></div>`;
  ajustar();
}
// La lista de últimos partidos muestra los que entran sin tener que bajar (mínimo 3).
function ajustar(){const h=$('home');if(h.hidden)return;const rr=h.querySelectorAll('.hmRr');let n=rr.length;
  while(n>3&&h.scrollHeight>h.clientHeight+1){rr[--n].remove()}}
// Al girar la pantalla llegan muchos resize seguidos: se dibuja una sola vez por cuadro.
let rz=0;addEventListener('resize',()=>{if(!visible())return;cancelAnimationFrame(rz);rz=requestAnimationFrame(()=>{if(visible())draw()})});
const visible=()=>!$('home').hidden;
// En el inicio el reloj del partido queda en pausa; al volver a la cancha sigue.
const clk=()=>{try{M().clkSync()}catch(e){}};
function show(){$('home').hidden=false;draw();$('home').scrollTop=0;clk()}
function hide(){$('home').hidden=true;clk()}

document.body.insertAdjacentHTML('beforeend','<div id="home" hidden></div>');
$('home').addEventListener('click',e=>{
  const b=e.target.closest('button[data-a]');if(!b)return;const a=b.dataset.a,m=M();
  if(a==='det0'||a==='det1'){det=a==='det1';$('home').querySelectorAll('.hmSeg button').forEach(x=>{const on=x.dataset.a===a;x.classList.toggle('on',on);x.setAttribute('aria-checked',on)});return}
  if(a==='nuevo'){
    // Si hay un partido a medias, pide un segundo toque: ese queda en el historial como sin terminar.
    if(enJuego()&&Date.now()-armado>3000){armado=Date.now();$('hmGoT').textContent='¿DEJAR EL OTRO? TOCÁ DE NUEVO';setTimeout(()=>{if($('hmGoT')&&Date.now()-armado>=2900)$('hmGoT').textContent='ELEGIR JUGADORES'},3000);return}
    armado=0;m.S.cfg.det=det;m.newMatch();hide();
    const R=J()&&J().resumen();if(J()&&!(R.p||R.amigos))setTimeout(()=>J().openJug(),0);
    m.toast(det?'Partido con anotador':'Partido sin anotador');return}
  if(a==='seguir'){hide();return}
  if(a==='ver'){const r=hist().find(x=>x.id===b.dataset.id);if(r)ST().openStats(r,true);return}
  if(a==='stats'){J().openMe();return}
  if(a==='hist'){ST().openHist();return}
  if(a==='amigos'){J().openAmigos();return}
  if(a==='perfil'){J().openPerfil();return}
  if(a==='ajustes'){$('open').click();return}
});
// Al cerrar una ventana (perfil, historial…) el inicio se actualiza con lo nuevo.
new MutationObserver(ms=>{if(visible()&&ms.some(x=>x.target.classList&&x.target.classList.contains('sheet')&&x.target.hidden))draw()})
  .observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden']});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&visible())draw()});

// Botón Inicio en el marcador
const bar=document.querySelector('.bar');
if(bar){bar.insertAdjacentHTML('afterbegin',`<button class="b" id="toHome" aria-label="Inicio">${IC.home}<span>Inicio</span></button>`);$('toHome').onclick=show}
window.Inicio={show,hide,draw};
// Al abrir: si quedó un partido a medias, directo al marcador; si no, el inicio.
try{M().render()}catch(e){}
if(!enJuego())show();
})();
