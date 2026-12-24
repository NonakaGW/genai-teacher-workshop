(() => {
  'use strict';
  const data = window.WORKSHOP, view = document.getElementById('view');
  const {slides,sections,groups,common,sources} = data;
  const $ = (s,base=document) => base.querySelector(s);
  const $$ = (s,base=document) => [...base.querySelectorAll(s)];
  const esc = x => String(x ?? '').replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const num = n => String(n).padStart(3,'0');
  const img = n => './slides/'+num(n)+'.png';
  const section = n => sections.find(s=>n>=s.start&&n<=s.end)||sections[0];
  const clamp = n => Math.min(slides.length,Math.max(1,Math.trunc(n)||1));
  const tools = [
    {id:'seating',title:'条件指定付き席替えツール',desc:'固定席・近づけないペアなどを設定して、ランダムに席替えできます。',path:'./tools/seating/index.html',admin:'./tools/seating/admin.html',page:58,preview:'seating'},
    {id:'projectile',title:'放物運動シミュレーター',desc:'発射角度や初速度などを変えて、ボールの運動を観察できます。',path:'./tools/projectile.html',page:59,preview:'projectile'},
    {id:'break-even',title:'損益分岐点シミュレーター',desc:'販売価格・費用・販売個数を変え、売上高と総費用の関係を確認できます。',path:'./tools/break-even.html',page:60,preview:'break-even'}
  ];
  const promptForPage = {
    43:'s3-1',46:'s3-1',47:'s3-1',51:'s3-2',
    70:'s5-1',71:'s5-1',72:'s5-1',73:'s5-2',74:'s5-2',75:'s5-2',76:'s5-3',77:'s5-3',78:'s5-3',
    85:'s6-1',86:'s6-1',87:'s6-1',88:'s6-1',89:'s6-2',90:'s6-2',91:'s6-3',92:'s6-4',93:'s6-4',94:'s6-4',
    101:'s7-1',102:'s7-1',103:'s7-1',104:'s7-1',105:'s7-1',106:'s7-1',107:'s7-1',108:'s7-1',109:'s7-1',110:'s7-2',111:'s7-2',112:'s7-2',113:'s7-3',114:'s7-3'
  };
  const videos={3:{title:'オープニングCM',path:'./media/opening.mp4'},93:{title:'Gemini Notebookの動画解説',path:'./media/notebook.mp4'}};
  const copyIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>';
  let active='slides', currentPage=1, currentTool='seating', seatMode='public', currentPrompt='s5-1', zoom=false, answerShown=false, toastTimer, pageListOpen=false, lastSection='', dialogReturnFocus=null, dialogMode=null;
  const external=(url,label,cls='btn btn-outline')=>'<a class="'+cls+'" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' <span aria-hidden="true">↗</span></a>';
  const button=(label,attrs='',cls='btn btn-outline')=>'<button type="button" class="'+cls+'" '+attrs+'>'+label+'</button>';
  const header=(title,desc,actions='')=>'<div class="page-head"><div><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p></div><div class="page-head-actions">'+actions+'</div></div>';
  const route = () => {
    const [mode,param,extra] = location.hash.slice(1).split('/');
    if(mode==='tools') return {mode,id:tools.some(x=>x.id===param)?param:'seating',sub:extra==='admin'?'admin':'public'};
    if(mode==='prompts'){ const ids=groups.flatMap(g=>g.exercises.map(e=>e.id));return {mode,id:ids.includes(param)?param:'s5-1'} }
    return {mode:'slides',id:clamp(Number(param)||1)};
  };
  function setHash(hash,replace=false){
    const url='#'+hash;
    if(location.hash===url){render(false);return}
    if(replace){history.replaceState(null,'',url);render(false)}
    else location.hash=url;
  }
  function navState(){
    for(const t of ['slides','tools','prompts']){
      const a=$('#nav-'+t);
      if(active===t)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
    }
    $('#nav-slides').href='#slides/'+currentPage;
    $('#nav-tools').href='#tools/'+currentTool+(currentTool==='seating'&&seatMode==='admin'?'/admin':'');
    $('#nav-prompts').href='#prompts/'+currentPrompt;
  }
  function secList(){
    return ['午前','午後'].map(period=>'<div class="period">'+period+'</div><div class="sec-list">'+sections.filter(s=>s.period===period).map(s=>'<button type="button" class="sec-button '+(section(currentPage).id===s.id?'active':'')+'" data-page="'+s.start+'" '+(section(currentPage).id===s.id?'aria-current="true"':'')+'><span class="sec-num">'+s.n+'</span><span><span class="sec-name">'+esc(s.name)+'</span><span class="sec-pages">P.'+s.start+'–'+s.end+'</span></span></button>').join('')+'</div>').join('');
  }
  function sectionSelect(){
    return '<div class="mobile-selector"><label for="section-select">SECTIONを選択</label><select id="section-select">'+sections.map(s=>'<option value="'+s.start+'" '+(section(currentPage).id===s.id?'selected':'')+'>'+s.n+'　'+esc(s.name)+'（P.'+s.start+'–'+s.end+'）</option>').join('')+'</select></div>'
  }
  function slideActions(){
    const a=[];
    if(videos[currentPage])a.push(button('▶ 動画を再生','id="play-video"','btn btn-primary'));
    if(currentPage===31)a.push(button(answerShown?'答えを隠す':'答えを見る','id="toggle-answer"','btn btn-primary'));
    const t=tools.find(t=>t.page===currentPage);
    if(t)a.push('<a class="btn btn-primary" href="#tools/'+t.id+'">このツールを試す　→</a>');
    if(promptForPage[currentPage])a.push('<a class="btn btn-primary" href="#prompts/'+promptForPage[currentPage]+'">演習プロンプトへ　→</a>');
    (slides[currentPage-1].links||[]).forEach(l=>a.push(external(l.url,l.label)));
    return a.join('');
  }
  function pageList(){
    const sec=section(currentPage);
    return Array.from({length:sec.end-sec.start+1},(_,i)=>sec.start+i).map(n=>'<button type="button" class="thumb-btn '+(n===currentPage?'selected':'')+'" data-page="'+n+'" '+(n===currentPage?'aria-current="true"':'')+'><span class="thumb-image"><img src="'+img(n)+'" loading="lazy" decoding="async" width="1280" height="720" alt=""></span><span class="thumb-caption"><b>'+n+'</b><span>'+esc(slides[n-1].title)+'</span></span></button>').join('')
  }
  function renderSlides(){
    const s=slides[currentPage-1],sec=section(currentPage);
    if(lastSection!==sec.id){pageListOpen=false;lastSection=sec.id}
    view.innerHTML=header('研修スライド','講義中に手元で資料を確認できます。SECTIONまたはページ番号から移動してください。','<span class="count-chip">全 '+slides.length+' ページ</span>')+
      sectionSelect()+
      '<div class="layout"><aside class="side" aria-label="研修の目次"><h2 class="side-heading">SECTION一覧</h2>'+secList()+'</aside><section class="content"><div class="panel viewer-panel">'+
      '<div class="viewer-top"><div class="slide-meta"><span class="slide-section">'+(sec.id==='op'?'OP':('SECTION '+sec.n))+'　'+esc(sec.name)+'</span><span class="slide-title" id="slide-title">P.'+currentPage+'　'+esc(s.title)+'</span></div><div class="viewer-utils">'+button(zoom?'縮小':'拡大','id="zoom" aria-pressed="'+zoom+'"')+button('大画面','id="full-slide"','btn btn-outline')+'</div></div>'+
      '<div class="stage '+(zoom?'zoom':'fit')+'" id="stage" tabindex="0" aria-label="スライド表示、拡大時はスクロールできます"><div class="slide-wrap"><img id="slide-img" src="'+img(currentPage)+'" alt="資料 '+currentPage+'ページ：'+esc(s.title)+'" width="1280" height="720" draggable="false">'+(currentPage===31&&!answerShown?'<div class="answer-cover" aria-hidden="true">答えは講師の説明後に確認しましょう</div>':'')+'</div></div>'+
      '<div class="progress-track" role="progressbar" aria-label="スライドの進捗" aria-valuemin="1" aria-valuemax="'+slides.length+'" aria-valuenow="'+currentPage+'"><span style="width:'+currentPage/slides.length*100+'%"></span></div>'+
      '<div class="viewer-controls"><div class="nav-buttons">'+button('← 前へ','id="prev" '+(currentPage===1?'disabled':''))+button('次へ →','id="next" '+(currentPage===slides.length?'disabled':''),'btn btn-primary')+'</div>'+
      '<form class="page-jump" id="page-jump"><label for="page-number">ページ</label><input id="page-number" type="number" inputmode="numeric" min="1" max="'+slides.length+'" value="'+currentPage+'" required><span>/ '+slides.length+'</span><button type="submit" class="btn btn-outline btn-small">移動</button></form></div></div>'+
      '<div class="context-actions">'+slideActions()+'</div>'+
      '<details class="panel pages-panel" id="pages-panel" '+(pageListOpen?'open':'')+'><summary>このSECTIONのページ一覧（P.'+sec.start+'–'+sec.end+'）</summary><div class="thumb-list">'+(pageListOpen?pageList():'')+'</div></details>'+
      '<p class="mini-note">パソコンでは ← → キーでページを送れます。Web版は静止画表示で、動画は個別に再生できます。</p></section></div>';
    $('#page-jump').addEventListener('submit',e=>{e.preventDefault();gotoPage(Number($('#page-number').value))});
    $('#prev').onclick=()=>gotoPage(currentPage-1);
    $('#next').onclick=()=>gotoPage(currentPage+1);
    $('#zoom').onclick=()=>{zoom=!zoom;const st=$('#stage');st.classList.toggle('zoom',zoom);st.classList.toggle('fit',!zoom);$('#zoom').textContent=zoom?'縮小':'拡大';$('#zoom').setAttribute('aria-pressed',String(zoom));if(!zoom){st.scrollLeft=0;st.scrollTop=0}};
    $('#full-slide').onclick=()=>openSlide();
    const play=$('#play-video');if(play)play.onclick=()=>openVideo(currentPage);
    const answer=$('#toggle-answer');if(answer)answer.onclick=()=>{answerShown=!answerShown;const cover=$('.answer-cover');if(cover)cover.remove();else $('.slide-wrap').insertAdjacentHTML('beforeend','<div class="answer-cover" aria-hidden="true">答えは講師の説明後に確認しましょう</div>');answer.textContent=answerShown?'答えを隠す':'答えを見る'};
    $('#section-select').onchange=e=>gotoPage(Number(e.target.value));
    const details=$('#pages-panel');
    details.addEventListener('toggle',()=>{pageListOpen=details.open;if(details.open&&!$('.thumb-list',details).children.length)$('.thumb-list',details).innerHTML=pageList()});
    const prefetch=document.createElement('link');prefetch.rel='prefetch';prefetch.href=img(Math.min(slides.length,currentPage+1));const old=$('link[data-slide-prefetch]');if(old)old.remove();prefetch.dataset.slidePrefetch='1';document.head.append(prefetch);
  }
  function gotoPage(n){
    const newPage=clamp(n);if(newPage===currentPage)return;
    currentPage=newPage;answerShown=false;setHash('slides/'+newPage,true);
  }
  function renderTools(){
    const t=tools.find(t=>t.id===currentTool)||tools[0], src=t.id==='seating'&&seatMode==='admin'?t.admin:t.path;
    view.innerHTML=header('体験ツール','SECTION 4で紹介する、Geminiが作成したWebアプリケーションです。','<a href="#slides/54" class="btn btn-outline btn-small">SECTION 4資料 →</a>')+
      '<div class="notice"><b>研修用データのみ</b><span>生徒の実名・成績や校内の非公開情報は入力しないでください。</span></div>'+
      '<div class="tool-grid" role="group" aria-label="体験するツール">'+tools.map(x=>'<button type="button" class="tool-card '+(x.id===t.id?'active':'')+'" data-tool="'+x.id+'" aria-pressed="'+(x.id===t.id)+'"><img class="tool-img" src="./assets/'+x.preview+'.png" alt="" loading="lazy"><span class="tool-card-copy"><strong>'+esc(x.title)+'</strong><small>'+esc(x.desc)+'</small></span></button>').join('')+'</div>'+
      '<section class="panel" aria-label="選択した体験ツール"><div class="tool-head"><div><h2>'+esc(t.title)+'</h2><p>'+esc(t.desc)+'</p></div><div class="tool-actions">'+external(src,'別タブで開く')+'<a class="btn btn-outline" href="#slides/'+t.page+'">解説スライド</a></div></div>'+
      (t.id==='seating'?'<div class="mode-tabs" role="group" aria-label="席替えツールのモード">'+button('座席表示・席替え','data-seat-mode="public" aria-pressed="'+(seatMode==='public')+'"','btn btn-outline '+(seatMode==='public'?'active':''))+button('管理画面・条件設定','data-seat-mode="admin" aria-pressed="'+(seatMode==='admin')+'"','btn btn-outline '+(seatMode==='admin'?'active':''))+'</div>':'')+
      '<iframe sandbox="allow-scripts allow-same-origin allow-downloads allow-modals" class="tool-frame" src="'+esc(src)+'" title="'+esc(t.title)+(seatMode==='admin'&&t.id==='seating'?' 管理画面':'')+'"></iframe></section>'+
      '<p class="mini-note">席替えツールは条件や座席設定をこのブラウザ内に保存します。表示領域が狭い場合は「別タブで開く」を利用してください。</p>';
  }
  const groupOf = id => groups.find(g=>g.exercises.some(e=>e.id===id))||groups[1];
  const groupNum = id => id.slice(1).padStart(2,'0');
  function renderPrompts(scrollToCard){
    const group=groupOf(currentPrompt);
    const isNotebook=group.id==='s6'; const commonIncluded=group.id==='s7';
    const appLink=isNotebook?'https://notebooklm.google.com/':'https://gemini.google.com/';
    const links=external(appLink,isNotebook?'Gemini Notebookを開く':'Geminiを開く','btn btn-primary');
    const sidebar='<aside class="side prompt-side" aria-label="演習の目次"><h2 class="side-heading">演習一覧</h2>'+groups.map(g=>'<div class="prompt-nav-group"><button type="button" data-prompt="'+g.exercises[0].id+'" class="sec-button '+(g.id===group.id?'active':'')+'"><span class="sec-num">'+groupNum(g.id)+'</span><span class="sec-name">'+esc(g.title)+'</span></button>'+(g.id===group.id?'<div class="prompt-nav-links">'+g.exercises.map((e,i)=>'<a class="prompt-anchor '+(e.id===currentPrompt?'selected':'')+'" href="#prompts/'+e.id+'">'+(i+1)+'　'+esc(e.title)+'</a>').join('')+'</div>':'')+'</div>').join('')+'</aside>';
    const mobile='<div class="mobile-selector"><label for="prompt-select">演習を選択</label><select id="prompt-select">'+groups.map(g=>'<optgroup label="SECTION '+groupNum(g.id)+'　'+esc(g.title)+'">'+g.exercises.map(e=>'<option value="'+e.id+'" '+(e.id===currentPrompt?'selected':'')+'>'+esc(e.title)+'</option>').join('')+'</optgroup>').join('')+'</select></div>';
    const commonBox=commonIncluded?'<details class="common-box"><summary>全演習共通の作成条件（各演習の最初のプロンプトに自動で追加）</summary><div class="common-content prompt-block"><div class="prompt-block-head"><strong>共通条件</strong><button class="copy-btn" type="button" data-copy="common">'+copyIcon+' コピー</button></div><pre class="prompt-text">'+esc(common)+'</pre></div></details>':'';
    const sourceBox=isNotebook?'<section class="source-box"><h3>最初に追加する資料（文部科学省）</h3><p class="mini-note">ノートブックに資料Aと資料Bを1件ずつ追加します。</p>'+sources.map((s,i)=>'<div class="source-row"><div><span class="label">'+esc(s.label)+'</span><span class="url">'+esc(s.url)+'</span></div>'+external(s.url,'資料を開く','btn btn-outline btn-small')+'<button type="button" class="copy-btn" data-copy="source:'+i+'">'+copyIcon+' URLをコピー</button></div>').join('')+'</section>':'';
    const cards=group.exercises.map((e,i)=>'<article class="panel prompt-card" id="'+e.id+'"><div class="prompt-card-head"><div><span class="exercise-no">'+(group.id==='s3'?'参考例':'演習')+' '+String(i+1).padStart(2,'0')+'</span><h3>'+esc(e.title)+'</h3></div><a class="slide-link" href="#slides/'+e.page+'">資料 P.'+e.page+' ↗</a></div><p>'+esc(e.desc)+'</p>'+e.blocks.map((b,j)=>'<div class="prompt-block"><div class="prompt-block-head"><strong>'+esc(b.label)+(e.common&&j===0?'（共通条件を追加）':'')+'</strong><button type="button" class="copy-btn" data-copy="'+e.id+':'+j+'">'+copyIcon+' '+(e.common&&j===0?'共通条件込みでコピー':'コピー')+'</button></div><pre class="prompt-text">'+esc(b.text)+'</pre></div>').join('')+'</article>').join('');
    view.innerHTML=header('演習プロンプト','使いたい演習を選び、コピーしてGeminiに貼り付けてください。',links)+
      '<div class="notice"><b>入力時の注意</b><span>練習では架空のデータや公開資料を使い、実際の個人情報・機密情報は入力しないでください。</span></div>'+mobile+
      '<div class="layout prompt-layout">'+sidebar+'<section class="content prompt-content"><div class="prompt-toolbar"><div><span class="head-tag">SECTION '+groupNum(group.id)+'</span><h2>'+esc(group.title)+'</h2></div></div>'+sourceBox+commonBox+cards+'</section></div>';
    $('#prompt-select').onchange=e=>setHash('prompts/'+e.target.value);
    if(scrollToCard&&currentPrompt!==group.exercises[0].id)requestAnimationFrame(()=>document.getElementById(currentPrompt)?.scrollIntoView({block:'start'}));
  }
  function showToast(msg){const toast=$('#toast');toast.textContent=msg;toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,2600)}
  function copyText(key){
    if(key==='common')return common;
    if(key.startsWith('source:'))return sources[Number(key.split(':')[1])]?.url;
    const [id,index]=key.split(':');const e=groups.flatMap(g=>g.exercises).find(e=>e.id===id);const j=Number(index);
    const b=e?.blocks[j];if(!b)return null;
    return b.text+(e.common&&j===0?'\n\n'+common:'');
  }
  async function copyFrom(button){
    const str=copyText(button.dataset.copy);if(!str)return;
    let success=false;
    try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(str);success=true}}catch{}
    if(!success){
      const t=document.createElement('textarea');t.value=str;t.setAttribute('readonly','');t.style.position='fixed';t.style.left='-9999px';document.body.append(t);t.select();try{success=document.execCommand('copy')}catch{}t.remove();
    }
    if(success){const prev=button.innerHTML;button.innerHTML='✓ コピー済み';button.classList.add('copied');showToast('コピーしました。Geminiに貼り付けてください。');setTimeout(()=>{if(button.isConnected){button.innerHTML=prev;button.classList.remove('copied')}},1700)}
    else{showToast('コピーできませんでした。文章を選択してコピーしてください。'); const text=button.closest('.prompt-block')?.querySelector('pre');if(text){const range=document.createRange();range.selectNodeContents(text);const selection=getSelection();selection.removeAllRanges();selection.addRange(range)}}
  }
  const dialog=$('#media-dialog'), stage=$('#media-stage'), dialogControls=$('#slide-dialog-controls');
  function openDialog(mode,title,content){
    dialogReturnFocus=document.activeElement;
    dialogMode=mode;
    dialog.classList.toggle('slide-dialog',mode==='slide');
    dialogControls.hidden=mode!=='slide';
    $('#media-title').textContent=title;
    stage.innerHTML=content;
    if(mode==='slide')refreshSlideDialog();
    if(!dialog.open){if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','')}
    $('#close-media').focus();
  }
  function afterDialogClose(){
    const previousMode=dialogMode;
    dialogMode=null;
    stage.innerHTML='';
    dialogControls.hidden=true;
    dialog.classList.remove('slide-dialog');
    const returnFocus=dialogReturnFocus?.isConnected?dialogReturnFocus:
      previousMode==='slide'?$('#full-slide'):$('#play-video');
    dialogReturnFocus=null;
    returnFocus?.focus();
  }
  function closeDialog(){
    if(dialog.close&&dialog.open)dialog.close();
    else {dialog.removeAttribute('open');afterDialogClose()}
  }
  $('#close-media').onclick=closeDialog;
  dialog.addEventListener('close',afterDialogClose);
  dialog.addEventListener('click',e=>{if(e.target===dialog)closeDialog()});
  function openVideo(n){
    const v=videos[n];
    openDialog('video',v.title,'<video src="'+esc(v.path)+'" controls playsinline preload="metadata" aria-label="'+esc(v.title)+'"></video>');
  }
  function refreshSlideDialog(){
    const s=slides[currentPage-1];
    $('#media-title').textContent='P.'+currentPage+'　'+s.title;
    stage.innerHTML='<div class="slide-wrap"><img src="'+img(currentPage)+'" alt="資料 '+currentPage+'ページ：'+esc(s.title)+'" width="1280" height="720" draggable="false">'+(currentPage===31&&!answerShown?'<div class="answer-cover" aria-hidden="true">答えは講師の説明後に確認しましょう</div>':'')+'</div>';
    $('#dialog-page-count').textContent=currentPage+' / '+slides.length;
    $('#dialog-prev').disabled=currentPage===1;
    $('#dialog-next').disabled=currentPage===slides.length;
    const answer=$('#dialog-answer');
    answer.hidden=currentPage!==31;
    answer.textContent=answerShown?'答えを隠す':'答えを見る';
  }
  $('#dialog-prev').onclick=()=>gotoPage(currentPage-1);
  $('#dialog-next').onclick=()=>gotoPage(currentPage+1);
  $('#dialog-answer').onclick=()=>{
    if(currentPage!==31)return;
    answerShown=!answerShown;
    render(false);
  };
  function openSlide(){
    openDialog('slide','', '');
  }
  function render(scrollToCard=true){
    const r=route(),previous=active,previousPrompt=currentPrompt;active=r.mode;
    if(active==='slides'){if(r.id!==currentPage)answerShown=false;currentPage=r.id;renderSlides()}
    else if(active==='tools'){currentTool=r.id;seatMode=r.sub;renderTools()}
    else {currentPrompt=r.id;const differentGroup=groupOf(previousPrompt).id!==groupOf(currentPrompt).id;renderPrompts(scrollToCard);if(scrollToCard&&differentGroup&&currentPrompt===groupOf(currentPrompt).exercises[0].id)window.scrollTo({top:0,behavior:'instant'});else if(scrollToCard&&!differentGroup&&currentPrompt!==previousPrompt&&currentPrompt===groupOf(currentPrompt).exercises[0].id)requestAnimationFrame(()=>document.getElementById(currentPrompt)?.scrollIntoView({block:'start'}))}
    navState();
    if(dialog.open&&dialogMode==='slide'){if(active==='slides')refreshSlideDialog();else closeDialog()}
    if(previous!==active){window.scrollTo({top:0,behavior:'instant'});if(active==='prompts'&&scrollToCard&&currentPrompt!==groupOf(currentPrompt).exercises[0].id)requestAnimationFrame(()=>document.getElementById(currentPrompt)?.scrollIntoView({block:'start'}))}
  }
  view.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.page){const fromThumb=b.classList.contains('thumb-btn');gotoPage(Number(b.dataset.page));if(fromThumb)requestAnimationFrame(()=>document.querySelector('.viewer-panel')?.scrollIntoView({block:'start'}));return}
    if(b.dataset.tool){currentTool=b.dataset.tool;seatMode='public';setHash('tools/'+currentTool);return}
    if(b.dataset.seatMode){seatMode=b.dataset.seatMode;setHash('tools/seating'+(seatMode==='admin'?'/admin':''));return}
    if(b.dataset.prompt){setHash('prompts/'+b.dataset.prompt);return}
    if(b.dataset.copy){copyFrom(b);return}
  });
  document.addEventListener('keydown',e=>{
    if(active!=='slides'||(dialog.open&&dialogMode!=='slide')||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)||document.activeElement?.isContentEditable)return;
    if(dialog.open&&dialogMode==='slide'&&e.key==='Escape'&&!dialog.showModal){e.preventDefault();closeDialog();return}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();gotoPage(currentPage+(e.key==='ArrowLeft'?-1:1))}
  });
  window.addEventListener('hashchange',()=>render(true));
  if(!location.hash)history.replaceState(null,'','#slides/1');
  render(true);
})();
