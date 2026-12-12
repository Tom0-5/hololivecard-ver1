/* Hololive OCG deck image exporter - recursive repository image lookup.
 * Keeps battle engine, deck building and saved-deck data untouched.
 */
(() => {
'use strict';
const DB=()=>window.HOLO_CARD_LIBRARY||{};
const STORE='holoca_user_decks_v1';
const TREE_API='https://api.github.com/repos/Tom0-5/hololivecard-ver1/git/trees/main?recursive=1';
let treePromise=null;
const clean=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/\.(png|jpe?g|webp)$/i,'').replace(/[\s_\-（）()・]/g,'');
const basename=s=>String(s||'').split(/[?#]/)[0].replace(/\\/g,'/').split('/').pop();

function patchBlueCheer(){
 const db=DB(), blue=db['blue-cheer'];
 if(blue&&blue.kind==='cheer'){
  blue.cardNumber=blue.cardNumber||'hY04-001';
  blue.name=blue.name||'青エール';
  blue.color=blue.color||'blue';
  // Official image path is only a fallback; recursive repository lookup runs before it.
  blue.image=blue.image||'';
 }
}
function getTree(){
 if(!treePromise) treePromise=fetch(TREE_API,{headers:{Accept:'application/vnd.github+json'}})
  .then(r=>{if(!r.ok)throw Error(`GitHub API ${r.status}`);return r.json();})
  .then(data=>(data.tree||[]).filter(x=>x.type==='blob'&&/\.(png|jpe?g|webp)$/i.test(x.path)))
  .catch(err=>{console.warn('[deck-image-export] repository image index unavailable',err);return [];});
 return treePromise;
}
function imageLoad(src){
 return new Promise(resolve=>{
  if(!src)return resolve(null);
  const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>resolve(null);
  try{
   const url=/^(data:|blob:|https?:)/i.test(src)?src:new URL(src.replace(/^\.?\//,''),document.baseURI).href;
   if(/^https?:/i.test(url)&&new URL(url).origin!==location.origin)img.crossOrigin='anonymous';
   img.src=url;
  }catch{resolve(null);}
 });
}
function candidateSources(c){
 const map=window.HOLO_CARD_IMAGES||{},raw=c.image||'',file=basename(raw),id=String(c.id||''),no=String(c.cardNumber||'');
 return [...new Set([map[file],map[file?.toLowerCase()],map[id],map[id+'.png'],map[id+'.webp'],map[no],raw]
  .filter(x=>typeof x==='string'&&x.trim()))];
}
async function findCardImage(c,files){
 for(const src of candidateSources(c)){const im=await imageLoad(src);if(im)return im;}
 const no=clean(c.cardNumber||'');
 if(no){
  // Match the full card number in any folder; filename may include rarity/print suffix.
  const matches=files.filter(f=>clean(basename(f.path)).includes(no));
  for(const f of matches){
   const raw=`https://raw.githubusercontent.com/Tom0-5/hololivecard-ver1/main/${f.path.split('/').map(encodeURIComponent).join('/')}`;
   const im=await imageLoad(raw);if(im)return im;
  }
 }
 // Name matching is accepted only for a unique filename to avoid selecting another card art.
 const names=[c.name,c.baseName].filter(x=>typeof x==='string'&&x.trim().length>=4).map(clean);
 for(const n of names){
  const matches=files.filter(f=>clean(basename(f.path))===n||clean(basename(f.path)).includes(n));
  if(matches.length===1){
   const raw=`https://raw.githubusercontent.com/Tom0-5/hololivecard-ver1/main/${matches[0].path.split('/').map(encodeURIComponent).join('/')}`;
   const im=await imageLoad(raw);if(im)return im;
  }
 }
 // Last known official blue cheer location.
 if(c.kind==='cheer'&&c.color==='blue'){
  const im=await imageLoad('https://hololive-official-cardgame.com/wp-content/images/cardlist/hEB01/hY04-001_S.png');
  if(im)return im;
 }
 return null;
}
const pairs=v=>Array.isArray(v)?v:(v&&typeof v==='object'?Object.entries(v):[]);
function normalize(d){
 if(!d)return null;
 return {name:d.name||'マイデッキ',oshiId:d.oshiId||'',
  main:pairs(d.main).map(([id,n])=>[id,Math.max(0,Math.floor(+n||0))]).filter(x=>x[1]),
  cheers:pairs(d.cheers).map(([id,n])=>[id,Math.max(0,Math.floor(+n||0))]).filter(x=>x[1])};
}
function builderDeck(){
 const root=document.querySelector('#builder-summary');if(!root)return null;
 const main={},cheers={};
 root.querySelectorAll('.summary-zones > div').forEach((zone,i)=>{
  zone.querySelectorAll('button[data-id]').forEach(b=>{
   const m=b.closest('p')?.textContent.match(/×\s*(\d+)/);
   if(m)(i===0?main:cheers)[b.dataset.id]=+m[1];
  });
 });
 return normalize({name:root.querySelector('#draft-name')?.value||'マイデッキ',
  oshiId:root.querySelector('#draft-oshi')?.value||'',main,cheers});
}
function savedDeck(article){
 const name=article.querySelector('h3')?.textContent.trim();
 try{const a=JSON.parse(localStorage.getItem(STORE)||'[]');const d=Array.isArray(a)&&a.find(x=>x.name===name);if(d)return normalize(d);}catch{}
 return Object.values(window.HOLO_DECKS||{}).map(normalize).find(d=>d&&d.name===name)||null;
}
function rounded(ctx,x,y,w,h,r=7){ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);}
function fallback(ctx,c,x,y,w,h){
 ctx.fillStyle='#eef2f7';rounded(ctx,x,y,w,h);ctx.fill();
 ctx.save();ctx.beginPath();ctx.rect(x+8,y+12,w-16,h-24);ctx.clip();
 ctx.fillStyle='#1d2939';ctx.font='bold 16px sans-serif';
 const text=String(c.name||'画像未登録'),max=w-20;let line='',lines=[];
 for(const ch of text){if(ctx.measureText(line+ch).width>max&&line){lines.push(line);line=ch;}else line+=ch;}
 if(line)lines.push(line);lines.slice(0,5).forEach((v,i)=>ctx.fillText(v,x+10,y+42+i*22));
 ctx.font='12px sans-serif';ctx.fillText(c.cardNumber||'',x+10,y+h-12);ctx.restore();
}
async function exportDeck(input,button){
 patchBlueCheer();const d=normalize(input);if(!d){alert('デッキ情報を取得できませんでした。');return;}
 const db=DB(),oshi=db[d.oshiId]||null;
 const main=d.main.flatMap(([id,n])=>Array.from({length:n},()=>db[id]).filter(Boolean));
 const cheers=d.cheers.flatMap(([id,n])=>Array.from({length:n},()=>db[id]).filter(Boolean));
 if(!oshi&&!main.length&&!cheers.length){alert('出力するカードがありません。');return;}
 const old=button?.textContent;if(button){button.disabled=true;button.textContent='画像を検索中…';}
 try{
  const files=await getTree();
  const unique=[...new Map([oshi,...main,...cheers].filter(Boolean).map(c=>[c.id,c])).values()];
  const results=await Promise.all(unique.map(async c=>[c.id,await findCardImage(c,files)]));
  const images=new Map(results),missing=unique.filter(c=>!images.get(c.id));
  const margin=42,cw=132,ch=185,gap=12,cols=10,rowH=ch+36;
  const mainRows=Math.ceil(main.length/cols),cheerRows=Math.ceil(cheers.length/cols);
  const titleY=margin+76, oshiTitleY=titleY+48, oshiCardY=oshiTitleY+18;
  const mainTitleY=oshi?oshiCardY+ch+48:titleY+55;
  const mainCardY=mainTitleY+22, cheerTitleY=mainCardY+mainRows*rowH+42, cheerCardY=cheerTitleY+22;
  const canvas=document.createElement('canvas');canvas.width=margin*2+cols*cw+(cols-1)*gap;
  canvas.height=cheerCardY+cheerRows*rowH+margin;const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Canvasを利用できません。');
  ctx.fillStyle='#101827';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#fff';ctx.font='bold 32px sans-serif';ctx.fillText(d.name,margin,margin+30);
  ctx.fillStyle='#c4cfdd';ctx.font='17px sans-serif';ctx.fillText(`推し ${oshi?1:0}枚 / メイン ${main.length}枚 / エール ${cheers.length}枚`,margin,titleY);
  function heading(label,count,y){ctx.fillStyle='#fff';ctx.font='bold 24px sans-serif';ctx.fillText(`${label} ${count}枚`,margin,y);}
  function draw(c,x,y,n){
   const im=images.get(c.id);
   if(im){ctx.save();rounded(ctx,x,y,cw,ch);ctx.clip();const s=Math.max(cw/im.width,ch/im.height),w=im.width*s,h=im.height*s;ctx.drawImage(im,x+(cw-w)/2,y+(ch-h)/2,w,h);ctx.restore();}
   else fallback(ctx,c,x,y,cw,ch);
   ctx.fillStyle='#f5c451';rounded(ctx,x+cw-27,y+4,23,21,5);ctx.fill();
   ctx.fillStyle='#172033';ctx.font='bold 13px sans-serif';ctx.textAlign='center';ctx.fillText(String(n),x+cw-15,y+19);ctx.textAlign='left';
  }
  if(oshi){heading('推しホロメン',1,oshiTitleY);draw(oshi,margin,oshiCardY,1);}
  heading('メインデッキ',main.length,mainTitleY);
  main.forEach((c,i)=>draw(c,margin+(i%cols)*(cw+gap),mainCardY+Math.floor(i/cols)*rowH,i+1));
  heading('エールデッキ',cheers.length,cheerTitleY);
  cheers.forEach((c,i)=>draw(c,margin+(i%cols)*(cw+gap),cheerCardY+Math.floor(i/cols)*rowH,i+1));
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('PNGの生成に失敗しました。');
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;
  a.download=`${d.name.replace(/[\\/:*?"<>|]/g,'_')}_デッキ.png`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  if(missing.length)alert(`画像が見つからなかったカード：${missing.length}種類\n`+missing.map(c=>`${c.name||c.id}（${c.cardNumber||'番号なし'}）`).join('\n'));
  else alert('すべてのカード画像を取得できました。');
 }catch(e){console.error('[deck-image-export]',e);alert(`画像出力に失敗しました。\n${e.message||e}`);}
 finally{if(button){button.disabled=false;button.textContent=old||'デッキ画像を出力（PNG）';}}
}
function addButtons(){
 const root=document.querySelector('#builder-summary');
 if(root&&!root.querySelector('#deck-image-export-builder')){
  const b=document.createElement('button');b.id='deck-image-export-builder';b.className='primary';b.type='button';b.textContent='デッキ画像を出力（PNG）';
  b.addEventListener('click',()=>exportDeck(builderDeck(),b));
  const save=root.querySelector('#save-draft');if(save)save.after(b);else root.append(b);
 }
 const list=document.querySelector('#decks-list');
 list?.querySelectorAll('article.saved-deck').forEach(article=>{
  if(article.querySelector('.deck-image-export-saved'))return;
  const b=document.createElement('button');b.className='deck-image-export-saved';b.type='button';b.textContent='デッキ画像を出力（PNG）';
  b.addEventListener('click',()=>exportDeck(savedDeck(article),b));article.append(b);
 });
}
function init(){
 patchBlueCheer();const b=document.querySelector('#builder-summary'),d=document.querySelector('#decks-list');
 if(b)new MutationObserver(addButtons).observe(b,{childList:true,subtree:true});
 if(d)new MutationObserver(addButtons).observe(d,{childList:true,subtree:true});
 addButtons();
}
patchBlueCheer();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
