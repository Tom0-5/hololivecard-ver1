/* ホーム・デッキ管理・カード図鑑 UI。対戦エンジン(script.js)とは独立。 */
(() => {
  const $ = (s) => document.querySelector(s);
  const cardDB = window.HOLO_CARD_LIBRARY || {};
  const deckDB = window.HOLO_DECKS || {};
  const STORE_KEY = 'holoca_user_decks_v1';
  const HISTORY_KEY = 'holoca_match_history_v1';
  let page = 'home', editingId = null, draftName = '', draft = {oshiId:'',main:{},cheers:{}};
  const pages = ['home','battle-page','builder-page','decks-page','cards-page','history-page','archive-page'];
  const names = {home:'ホーム', 'battle-page':'CPU対戦','builder-page':'デッキ作成','decks-page':'デッキ確認','cards-page':'全カード確認','history-page':'対戦履歴','archive-page':'対戦アーカイブ'};
  function read(key,fallback){try{return JSON.parse(localStorage.getItem(key)) ?? fallback}catch{return fallback}}
  function save(key,value){localStorage.setItem(key,JSON.stringify(value))}
  function entries(){return Object.values(cardDB)}
  function isHolomem(c){return c.kind==='holomem'}
  function levelName(c){return ({1:'Debut',2:'1st',3:'2nd'})[c.level]||'その他'}
  function supportGroup(c){if(c.limited||c.subtype==='limited')return 'Limited';if(c.subtype==='item'||/パソコン/.test(c.name)||c.isPC)return 'パソコン系カード';return 'その他のサポートカード'}
  function mainGroup(c){if(c.kind==='oshi')return '推しホロメン';if(isHolomem(c))return 'ホロメン';if(c.kind==='support')return 'サポート';if(c.kind==='cheer')return 'エールデッキ';return 'その他'}
  function imageCard(c){const b=document.createElement('button');b.className='catalog-card';b.type='button';const img=document.createElement('img');img.src=c.image||'';img.alt=c.name;img.onerror=()=>{img.style.display='none'};const title=document.createElement('b');title.textContent=c.name;const meta=document.createElement('small');meta.textContent=c.kind==='holomem'?`${levelName(c)} / HP ${c.hp||'—'}`:c.kind==='oshi'?'推しホロメン':c.kind==='cheer'?`${c.color||''}エール`:supportGroup(c);b.append(img,title,meta);b.addEventListener('click',()=>showCardInfo(c));return b}
  function showCardInfo(c){$('#site-card-title').textContent=c.name;$('#site-card-content').replaceChildren();const img=document.createElement('img');img.className='detail-card-image';img.src=c.image||'';img.onerror=()=>img.style.display='none';const p=document.createElement('p');let desc=`カード番号：${c.cardNumber||'—'}\n分類：${mainGroup(c)}\n`;if(isHolomem(c))desc+=`レベル：${levelName(c)}\nHP：${c.hp}\nアーツ：${c.art?.name||'—'} / ${c.art?.power??'—'}\n必要エール：${JSON.stringify(c.art?.cost||{})}\n`;desc+=`効果：${c.effect||c.art?.effect||c.bloomEffect||c.collabEffect||'カード画像・公式テキストを確認してください。'}`;p.textContent=desc;const official=document.createElement('a');official.className='button-link';official.target='_blank';official.rel='noopener noreferrer';official.href=c.officialUrl||(window.HOLO_CARD_REGISTRY?.officialUrl(c.cardNumber)||'https://hololive-official-cardgame.com/cardlist/');official.textContent='公式カードリストで確認 ↗';$('#site-card-content').append(img,p,official);$('#site-card-dialog').showModal()}
  function go(next){page=next;for(const id of pages){const el=$('#'+id);if(el)el.hidden=id!==next}const battle=next==='battle-page';$('#site-topbar').hidden=!battle;$('#site-homebar').hidden=battle||next==='home';$('#site-page-title').textContent=names[next]||'';window.scrollTo({top:0,behavior:'instant'});if(next==='cards-page')renderCatalog('cards');if(next==='builder-page')renderBuilder();if(next==='decks-page')renderDecks();if(next==='history-page')renderRecords('history');if(next==='archive-page')renderRecords('archive')}
  function navButton(label,target){const b=document.createElement('button');b.className='home-tile';b.type='button';b.innerHTML=`<strong>${label}</strong><span>開く →</span>`;b.addEventListener('click',()=>go(target));return b}
  // 初期化が重複して呼ばれてもホームメニューを6個に保つ
  function initHome(){
    const root=$('#home-menu');
    if(!root)return;
    root.replaceChildren();
    [['CPU対戦','battle-page'],['デッキ作成','builder-page'],['デッキ確認','decks-page'],['全カード確認','cards-page'],['対戦履歴','history-page'],['対戦アーカイブ','archive-page']].forEach(([n,id])=>root.append(navButton(n,id)));
  }
  function filterControls(prefix){return `<div class="catalog-filters"><label>分類<select id="${prefix}-category"><option>すべて</option><option>推しホロメン</option><option>ホロメン</option><option>サポート</option><option>エールデッキ</option></select></label><label>詳細<select id="${prefix}-sub"><option>すべて</option></select></label><label>カード名<input id="${prefix}-search" placeholder="カード名・カード番号で検索"></label></div><div class="catalog-grid" id="${prefix}-grid"></div>`}
  function bindFilters(prefix,mode){const cat=$('#'+prefix+'-category'),sub=$('#'+prefix+'-sub'),search=$('#'+prefix+'-search');function updateSubs(){const c=cat.value;let opts=['すべて'];if(c==='ホロメン')opts.push('Debut','1st','2nd','期生','所属グループ');if(c==='サポート')opts.push('Limited','パソコン系カード','その他のサポートカード');if(c==='エールデッキ')opts.push(...new Set(entries().filter(x=>x.kind==='cheer').map(x=>`${x.color||'不明'}エール`)));if(c==='推しホロメン')opts.push('すべて');sub.innerHTML=opts.map(x=>`<option>${x}</option>`).join('')}
    function render(){const q=search.value.trim().toLowerCase(),category=cat.value,detail=sub.value;const root=$('#'+prefix+'-grid');root.replaceChildren();let list=entries().filter(c=>{if(mode==='builder'&&c.kind==='oshi')return false;const group=mainGroup(c);if(category!=='すべて'&&group!==category)return false;if(detail!=='すべて'){if(group==='ホロメン'&&['Debut','1st','2nd'].includes(detail)&&levelName(c)!==detail)return false;if(group==='ホロメン'&&detail==='所属グループ'&&!c.tags?.some(t=>!['EN'].includes(t)))return false;if(group==='ホロメン'&&detail==='期生'&&!c.generation)return false;if(group==='サポート'&&supportGroup(c)!==detail)return false;if(group==='エールデッキ'&&`${c.color||'不明'}エール`!==detail)return false}return !q||`${c.name} ${c.cardNumber||''}`.toLowerCase().includes(q)});list.forEach(c=>{const card=imageCard(c);if(mode==='builder'){const count=(c.kind==='cheer'?draft.cheers:draft.main)[c.id]||0;const add=document.createElement('button');add.className='count-add';add.textContent=`＋ ${count}枚`;add.addEventListener('click',()=>{const zone=c.kind==='cheer'?draft.cheers:draft.main;zone[c.id]=(zone[c.id]||0)+1;draftName=$('#draft-name')?.value||draftName;renderBuilderSummary();render()});const wrap=document.createElement('div');wrap.className='builder-card';wrap.append(card,add);root.append(wrap)}else root.append(card)});if(!list.length)root.innerHTML='<p class="empty-state">該当するカードがありません。</p>'}
    cat.addEventListener('change',()=>{updateSubs();render()});sub.addEventListener('change',render);search.addEventListener('input',render);updateSubs();render();return render}
  let rerenderBuilder=()=>{};
  function renderBuilder(){if(!draft.oshiId)draft.oshiId=Object.values(cardDB).find(c=>c.kind==='oshi')?.id||'';$('#builder-filters').innerHTML=filterControls('build');rerenderBuilder=bindFilters('build','builder');renderBuilderSummary();bindDecklogImport()}
  function renderBuilderSummary(){const root=$('#builder-summary');if(!root)return;const total=o=>Object.values(o).reduce((a,b)=>a+b,0);const main=total(draft.main),cheers=total(draft.cheers);root.innerHTML=`<div class="summary-top"><label>デッキ名 <input id="draft-name" value="${(draftName|| (editingId?deckDB[editingId]?.name:'' )||'').replaceAll('&','&amp;').replaceAll('"','&quot;')}" placeholder="新しいデッキ"></label><label>推しホロメン <select id="draft-oshi">${entries().filter(c=>c.kind==='oshi').map(c=>`<option value="${c.id}" ${draft.oshiId===c.id?'selected':''}>${c.name}</option>`).join('')}</select></label><span>メイン ${main}/50枚　エール ${cheers}/20枚</span></div><div class="summary-zones"><div><b>メインデッキ</b>${Object.entries(draft.main).map(([id,n])=>`<p>${cardDB[id]?.name||id} ×${n} <button data-zone="main" data-id="${id}">－</button></p>`).join('')||'<p>カードを追加してください</p>'}</div><div><b>エールデッキ</b>${Object.entries(draft.cheers).map(([id,n])=>`<p>${cardDB[id]?.name||id} ×${n} <button data-zone="cheers" data-id="${id}">－</button></p>`).join('')||'<p>カードを追加してください</p>'}</div></div><button id="save-draft" class="primary">デッキを保存</button><button id="clear-draft">クリア</button><p class="hint">ホロメン・サポートはメイン50枚、エールは20枚。通常カードは同じカード番号4枚まで（特例カードを除く）。</p>`;
    root.querySelectorAll('[data-zone]').forEach(b=>b.onclick=()=>{const z=draft[b.dataset.zone],id=b.dataset.id;z[id]--;if(z[id]<=0)delete z[id];renderBuilderSummary();rerenderBuilder()});$('#draft-oshi').onchange=e=>draft.oshiId=e.target.value;$('#save-draft').onclick=saveDraft;$('#clear-draft').onclick=()=>{editingId=null;draftName='';draft={oshiId:draft.oshiId,main:{},cheers:{}};renderBuilder();};}
  function saveDraft(){const name=$('#draft-name').value.trim()||draftName||'マイデッキ',main=Object.entries(draft.main),cheers=Object.entries(draft.cheers),sum=x=>x.reduce((a,v)=>a+v[1],0);if(sum(main)!==50||sum(cheers)!==20){alert(`枚数を確認してください。メイン ${sum(main)}/50、エール ${sum(cheers)}/20`);return}if(!main.some(([id])=>cardDB[id]?.kind==='holomem'&&cardDB[id].level===1)){alert('メインデッキにDebutホロメンを1枚以上入れてください。');return}for(const [id,n] of main){const c=cardDB[id];if(!c||!['holomem','support'].includes(c.kind)){alert(`${id}はメインデッキに入れられません`);return}if(c.extra!=='unlimited_deck'&&n>4){alert(`${c.name}は最大4枚です`);return}}if(!cheers.every(([id])=>cardDB[id]?.kind==='cheer')){alert('エールデッキにエール以外のカードが含まれています');return}let id=editingId||('custom-'+Date.now());deckDB[id]={id,name,oshiId:draft.oshiId,main,cheers};draftName='';save(STORE_KEY,Object.values(deckDB).filter(d=>d.id!=='kronii'));if(typeof populateDeckSelectors==='function')populateDeckSelectors();editingId=null;alert('デッキを保存しました。');go('decks-page')}
  function decklogCodeFromInput(value){
    const raw=String(value||'').trim();
    if(!raw)throw new Error('デッキコードを入力してください。');
    let code=raw;
    if(/^https?:\/\//i.test(raw)){
      let u;try{u=new URL(raw)}catch{throw new Error('URLの形式が正しくありません。');}
      if(!['decklog.bushiroad.com','www.decklog.bushiroad.com'].includes(u.hostname.toLowerCase()))throw new Error('DECKLOG日本語版のURLのみ利用できます。');
      const m=u.pathname.match(/\/(?:view|deck|complete)\/([A-Za-z0-9]{6})/i)||u.search.match(/[?&](?:id|code)=([A-Za-z0-9]{6})/i);
      if(!m)throw new Error('URLから6文字のデッキコードを読み取れませんでした。');code=m[1];
    }
    if(!/^[A-Za-z0-9]{6}$/.test(code))throw new Error('デッキコードは英数字6文字で入力してください。');
    return code.toUpperCase();
  }
  const DECKLOG_WORKER_URL='https://hidden-sound-e50f.zhishuabu6.workers.dev/';
  function normalizeCardNumber(value){return String(value||'').toUpperCase().replace(/[_ -](?:C|U|R|RR|SR|OSR|OUR|UR|SEC|PR|P)$/,'').replace(/[^A-Z0-9-]/g,'')}
  function normalizeImageKey(value){
    if(!value)return '';
    let path=String(value).replace(/\\/g,'/').split(/[?#]/)[0];
    try{path=decodeURIComponent(path)}catch{}
    return path.split('/').pop().replace(/\.(png|jpe?g|webp)$/i,'').toLowerCase();
  }
  function rowsFrom(data,key){return Array.isArray(data?.[key])?data[key]:Array.isArray(data?.data?.[key])?data.data[key]:[]}
  function rowNumber(row){return String(row?.card_number||row?.cardNumber||row?.number||'').trim()}
  function rowCount(row){const n=Number(row?.num??row?.count??row?.quantity??1);return Number.isFinite(n)&&n>0?Math.floor(n):1}
  function findDeckCard(row,expectedKind){
    const number=normalizeCardNumber(rowNumber(row));
    const name=String(row?.name||row?.card_name||'').trim();
    let matches=Object.values(cardDB).filter(c=>number&&normalizeCardNumber(c.cardNumber)===number);
    if(expectedKind)matches=matches.filter(c=>c.kind===expectedKind);

    // DECKLOGの画像ファイル名を使い、同じカード番号の別イラスト・PR版を区別する
    const rowImage=normalizeImageKey(row?.img||row?.image||row?.image_url||row?.card_image||row?.image_path);
    if(rowImage){
      const imageMatches=matches.filter(c=>{
        const cardImage=normalizeImageKey(c.image);
        const cardId=normalizeImageKey(c.id);
        return (cardImage&&cardImage===rowImage)||(cardId&&cardId===rowImage);
      });
      if(imageMatches.length===1)return imageMatches[0];
      if(imageMatches.length>1)matches=imageMatches;
    }
    if(matches.length===1)return matches[0];
    // DECKLOG側の画像名が別イラスト・再録版のファイル名でも、
    // カード番号とカード種別が一致する登録カードへ照合する。
    // 同番号の複数イラストはゲーム上同一カードとして扱う。
    if(matches.length>1){
      const preferred=matches.find(c=>/_C$/i.test(c.id)) ||
        matches.find(c=>/_OSR$/i.test(c.id)) || matches[0];
      if(preferred)return preferred;
    }
    if(name){
      let byName=Object.values(cardDB).filter(c=>c.name===name);
      if(expectedKind)byName=byName.filter(c=>c.kind===expectedKind);
      if(number)byName=byName.filter(c=>normalizeCardNumber(c.cardNumber)===number);
      if(byName.length===1)return byName[0];
    }
    return null;
  }
  function bindDecklogImport(){
    const btn=$('#decklog-import-button');if(!btn||btn.dataset.bound)return;btn.dataset.bound='1';
    btn.addEventListener('click',async()=>{
      const status=$('#decklog-import-status'),input=$('#decklog-code');let code;
      try{code=decklogCodeFromInput(input?.value)}catch(e){status.textContent=e.message;status.className='error';return;}
      btn.disabled=true;status.textContent=`DECKLOGのデッキ ${code} を取得しています…`;status.className='loading';
      try{
        const response=await fetch(`${DECKLOG_WORKER_URL}?code=${encodeURIComponent(code)}`,{method:'GET',mode:'cors',credentials:'omit',cache:'no-store'});
        const body=await response.text();
        if(!response.ok)throw new Error(`DECKLOG取得エラー (${response.status})：${body.slice(0,180)}`);
        let data;try{data=JSON.parse(body)}catch{throw new Error('DECKLOGからJSONデータを受け取れませんでした。Cloudflare Workerの応答を確認してください。');}
        if(data?.error)throw new Error(`DECKLOG取得エラー：${data.error}`);
        const mainRows=rowsFrom(data,'list'),cheerRows=rowsFrom(data,'sub_list'),oshiRows=rowsFrom(data,'p_list');
        if(!mainRows.length&&!cheerRows.length&&!oshiRows.length){
          if(code==='1Q491A'&&deckDB.kronii){
            const recipe=deckDB.kronii;draft={oshiId:recipe.oshiId,main:Object.fromEntries(recipe.main),cheers:Object.fromEntries(recipe.cheers)};
            draftName=recipe.name;editingId=null;renderBuilder();status.textContent='登録済みの「オーロ・クロニー（Promise）」デッキを復元しました。内容を確認して保存してください。';status.className='success';return;
          }
          throw new Error('デッキ内容を読み取れませんでした。ホロカのデッキコードか確認してください。');
        }
        const main={},cheers={},unknown=[];let oshiId='',recognized=0;
        const importRows=(rows,kind,zone)=>{
          for(const row of rows){
            const count=rowCount(row),card=findDeckCard(row,kind);
            if(!card){unknown.push(`${rowNumber(row)||row?.name||'番号不明'} ×${count}`);continue;}
            if(card.kind==='oshi'){oshiId=card.id;continue;}
            zone[card.id]=(zone[card.id]||0)+count;recognized+=count;
          }
        };
        importRows(mainRows,null,main);importRows(cheerRows,'cheer',cheers);importRows(oshiRows,'oshi',{});
        if(oshiId)draft.oshiId=oshiId;
        if(!Object.keys(main).length&&!Object.keys(cheers).length)throw new Error('このサイトのカードデータと一致するカードがありません。cards.js側にカード情報が登録されているか確認してください。');
        draft.main=main;draft.cheers=cheers;draftName=String(data.title||data.name||data.deck_name||`DECKLOG ${code}`);editingId=null;renderBuilder();
        const mainCount=Object.values(main).reduce((a,b)=>a+b,0),cheerCount=Object.values(cheers).reduce((a,b)=>a+b,0);
        let msg=`読み込み結果：一致 ${recognized}枚／メイン ${mainCount}枚・エール ${cheerCount}枚。`;
        if(unknown.length)msg+=` 未登録カード ${unknown.length}種類：${unknown.slice(0,8).join('、')}${unknown.length>8?' ほか':''}。`;
        if(!oshiId)msg+=' 推しホロメンは登録カードから選択してください。';
        if(mainCount!==50||cheerCount!==20)msg+=' 未登録カードがある場合はカードデータ追加後に不足分を補ってください。';
        status.textContent=msg;status.className=unknown.length?'warning':'success';
      }catch(e){status.textContent=e.message||'読み込みに失敗しました。';status.className='error';}
      finally{btn.disabled=false;}
    });
  }
  function loadSaved(){const saved=read(STORE_KEY,[]);for(const d of saved)if(d?.id&&d.main&&d.cheers)deckDB[d.id]=d}
  function renderDecks(){const root=$('#decks-list');root.replaceChildren();Object.values(deckDB).forEach(d=>{const box=document.createElement('article');box.className='saved-deck';const title=document.createElement('h3');title.textContent=d.name;const info=document.createElement('p');info.textContent=`推し：${cardDB[d.oshiId]?.name||'未設定'} / メイン ${d.main.reduce((a,x)=>a+x[1],0)}枚 / エール ${d.cheers.reduce((a,x)=>a+x[1],0)}枚`;const edit=document.createElement('button');edit.textContent='編集';edit.onclick=()=>{editingId=d.id;draftName=d.name||'';draft={oshiId:d.oshiId,main:Object.fromEntries(d.main),cheers:Object.fromEntries(d.cheers)};go('builder-page')};const battle=document.createElement('button');battle.textContent='このデッキでCPU対戦';battle.onclick=()=>{populateDeckSelectors();$('#human-deck-select').value=d.id;go('battle-page');if(typeof setup==='function')setup();};const duplicate=document.createElement('button');duplicate.textContent='複製';duplicate.onclick=()=>{const id=`custom-${Date.now()}`;deckDB[id]={...d,id,name:`${d.name}（コピー）`,main:d.main.map(x=>[...x]),cheers:d.cheers.map(x=>[...x])};save(STORE_KEY,Object.values(deckDB).filter(x=>x.id!=='kronii'));populateDeckSelectors();renderDecks()};const del=document.createElement('button');del.textContent='削除';del.className='danger';del.onclick=()=>{if(!confirm(`${d.name}を削除しますか？`))return;delete deckDB[d.id];save(STORE_KEY,Object.values(deckDB).filter(x=>x.id!=='kronii'));populateDeckSelectors();renderDecks()};box.append(title,info,edit,duplicate,battle);if(d.id!=='kronii')box.append(del);root.append(box)})}
  function renderCatalog(mode){$('#cards-filters').innerHTML=filterControls('cards');bindFilters('cards','cards')}
  function renderRecords(kind){const root=$('#'+kind+'-list');const data=read(kind==='history'?HISTORY_KEY:'holoca_archive_v1',[]);root.replaceChildren();if(!data.length){root.innerHTML='<p class="empty-state">まだ記録がありません。</p>';return}data.forEach((x,index)=>{const box=document.createElement('article');box.className='saved-deck';const title=document.createElement('b');title.textContent=`${x.date||''}　${x.result||'対戦記録'}`;const detail=document.createElement('p');detail.textContent=`${x.deck||''} vs ${x.cpu||''}　${x.turns||''}`;box.append(title,detail);if(kind==='history'){const archive=document.createElement('button');archive.textContent='アーカイブに保存';archive.onclick=()=>{const saved=read('holoca_archive_v1',[]);if(saved.some(v=>v.archiveKey===x.archiveKey&&x.archiveKey))return alert('この対戦はすでに保存されています。');saved.unshift({...x,archiveKey:x.archiveKey||`${x.date}-${index}`,archivedAt:new Date().toLocaleString('ja-JP')});save('holoca_archive_v1',saved.slice(0,200));archive.textContent='保存済み';archive.disabled=true};box.append(archive)}else{const remove=document.createElement('button');remove.textContent='アーカイブから削除';remove.onclick=()=>{const saved=read('holoca_archive_v1',[]);saved.splice(index,1);save('holoca_archive_v1',saved);renderRecords('archive')};box.append(remove)}root.append(box)})}
  document.addEventListener('DOMContentLoaded',()=>{loadSaved();if(typeof populateDeckSelectors==='function')populateDeckSelectors();initHome();const originalFinish=window.finish;if(typeof originalFinish==='function'){window.finish=function(winner,reason){const result=originalFinish(winner,reason);const history=read(HISTORY_KEY,[]);history.unshift({date:new Date().toLocaleString('ja-JP'),result:winner?.name==='あなた'?'勝利':winner?.name==='CPU'?'敗北':'引き分け',deck:$('#human-deck-select')?.selectedOptions[0]?.textContent||'',cpu:$('#cpu-deck-select')?.selectedOptions[0]?.textContent||'',turns:$('#turn-label')?.textContent||''});save(HISTORY_KEY,history.slice(0,100));return result}};$('#home-button').onclick=()=>go('home');$('#home-back').onclick=()=>go('home');$('#site-card-close').onclick=()=>$('#site-card-dialog').close();$('#home-page-button').onclick=()=>go('home');const exportExternal=$('#external-cards-export');if(exportExternal)exportExternal.onclick=()=>window.HOLO_CARD_REGISTRY?.exportRegistry();const clearExternal=$('#external-cards-clear');if(clearExternal)clearExternal.onclick=()=>{if(confirm('自動登録した追加カードと画像URLを消去しますか？')){window.HOLO_CARD_REGISTRY?.clearRegistry();location.reload();}};go('home')});
})();
