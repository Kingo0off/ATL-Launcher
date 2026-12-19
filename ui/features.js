'use strict';
// Extra pages share the launcher's router, theme, translations and actions.
const atlActions = {};
function atlButton(action,label,data='',style='') {
  return `<button type="button" class="btn ${style}" data-act="${action}" ${data}>${esc(label)}</button>`;
}
function packSelect(selected) {
  return `<option value="">${tr('Не выбрана','None')}</option>`+locals().map(it=>`<option value="${esc(it.key)}" ${it.key===selected?'selected':''}>${esc(it.name)}</option>`).join('');
}
function coverArt(it) {
  if (!it.cover || (matchMedia('(prefers-reduced-motion: reduce)').matches && !['image/png','image/jpeg'].includes(it.cover.type))) return iconArt(it);
  const src=`api/cover?key=${enc(it.key)}&v=${enc(it.cover.v)}`;
  return it.cover.type?.startsWith('video/') ?
    `<video class="atl-cover" src="${src}" autoplay muted loop playsinline preload="metadata"></video>` :
    `<img class="atl-cover" alt="" loading="lazy" src="${src}">`;
}
function coverPanel(it) {
  return `<section class="panel atl-stack" id="atl-cover-panel">
    <h2 class="sec">${tr('Обложка карточки','Card cover')}</h2>
    <div class="atl-line"><div class="card-art atl-preview" style="${iconVars(it)}">${coverArt(it)}</div>
    <div class="atl-stack"><p class="hint">GIF · WebM · MP4 · PNG · JPG · WebP · ${tr('до 32 МБ','up to 32 MB')}</p>
    <div class="atl-line">${atlButton('cover-pick',tr('Выбрать обложку','Choose cover'))}
    ${it.cover?atlButton('cover-clear',tr('Убрать','Remove')):''}</div>
    <input id="atl-cover-file" type="file" accept="image/gif,image/webp,image/jpeg,image/png,video/mp4,video/webm" hidden>
    <p class="hint">${tr('Сохраняется сразу. Значок остаётся в заголовке сборки.','Saved immediately. The icon stays in the instance header.')}</p></div></div></section>`;
}
async function setCover(file) {
  const key=route().key;
  if(file){
    if(file.size>32*1024*1024)throw Error(tr('Максимальный размер — 32 МБ','Maximum file size is 32 MB'));
    await upload('cover',{key},file);
  }else await api('cover.clear',{key});
  await refresh();
  if(route().key===key&&$('#atl-cover-panel'))$('#atl-cover-panel').outerHTML=coverPanel(getItem(key));
}
atlActions['cover-pick']=()=>{
  const f=$('#atl-cover-file');
  f.onchange=()=>{if(f.files.length)setCover(f.files[0]).catch(e=>toast(e.message,'error'))};
  f.click();
};
atlActions['cover-clear']=()=>setCover(null);

function localDay(d) {
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function activityHTML(stats={}) {
  const packs=Object.entries(stats.packs||{}).sort((a,b)=>b[1]-a[1]);
  const total=packs.reduce((t,[,s])=>t+s,0);
  const days=Array.from({length:84},(_,i)=>{const d=new Date();d.setDate(d.getDate()-83+i);return localDay(d)});
  const tiles=days.map(day=>{
    const sec=stats.days?.[day]||0;
    return `<i title="${day} · ${esc(fmtDur(sec))}" style="--level:${sec?Math.min(100,25+sec/140):0}%"></i>`;
  }).join('');
  const metric=(label,v)=>`<div><b>${esc(v)}</b><span>${label}</span></div>`;
  return `<section class="panel atl-stack"><h2 class="sec">${tr('Статистика игрока','Player stats')}</h2>
    <div class="atl-metrics">${metric(tr('В игре','Playtime'),fmtDur(total))}${metric(tr('Сессии','Sessions'),stats.sessions||0)}${metric(tr('Самая длинная игра','Longest session'),fmtDur(stats.longest))}${metric(tr('Дней в игре','Active days'),Object.keys(stats.days||{}).length)}</div>
    <div class="atl-between"><b>${tr('Последние 12 недель','Past 12 weeks')}</b><span class="hint">${days[0]} — ${days.at(-1)}</span></div>
    <div class="atl-days">${tiles}</div>
    ${packs.slice(0,5).map(([k,s])=>`<div><div class="atl-between"><b>${esc(getItem(k)?.name||tr('Удалённая сборка','Deleted instance'))}</b>${fmtDur(s)}</div><div class="atl-track"><i style="width:${100*s/total}%"></i></div></div>`).join('')}
    <p class="hint">${tr('Здесь учитываются завершённые сессии этого аккаунта с момента обновления. Старые часы остались в обзоре сборок.','Completed sessions for this account since the update. Earlier playtime is still in each instance overview.')}</p></section>`;
}
const frames={violet:'#ad8aff',mint:'#52e0ad',gold:'#ffc356',ice:'#68c6ff'};
async function renderProfile(v) {
  const acc=curAccount();
  v.innerHTML=`<div class="page atl-stack"><div class="page-head"><h1>${tr('Мой профиль','My profile')}</h1>${atlButton('nav',tr('Скины','Skins'),'data-to="skins"')}</div><div id="atl-profile" class="atl-stack"><span class="spin"></span></div></div>`;
  const box=$('#atl-profile');
  if(!acc){box.innerHTML=atlButton('ms-login',tr('Войти через Microsoft','Sign in with Microsoft'))+atlButton('ely-login',tr('Войти через Ely.by','Sign in with Ely.by'));return}
  const {profile:p,stats}=await api('profile');
  if(!box.isConnected)return;
  const fav=getItem(p.favorite);
  box.innerHTML=`<div class="atl-banner" style="--frame:${frames[p.frame]||frames.violet}">
    ${p.banner?`<img src="api/banner?t=${Date.now()}" alt="">`:''}
    <div class="atl-person">${avatar(acc)}<div><h1>${esc(acc.name)}</h1><p>${esc(p.status)}</p></div></div>
    ${fav?`<div class="atl-fav"><span>★ ${esc(fav.name)}</span>${playBtn(fav,'sm')}</div>`:''}</div>
    <section class="panel atl-stack">
    <div class="atl-between"><b>${tr('Оформление','Appearance')}</b><div class="atl-line">
      ${atlButton('banner-pick',tr('Выбрать баннер','Choose banner'),'','sm')}
      <input type="file" id="atl-banner-file" accept="image/*" hidden>
      ${p.banner?atlButton('banner-remove',tr('Убрать баннер','Remove banner'),'','sm ghost'):''}</div></div>
    <div class="atl-columns"><label class="fld"><span>${tr('Статус','Status')}</span><input id="atl-status" type="text" maxlength="80" value="${esc(p.status)}" placeholder="${tr('Чем занят?','What are you up to?')}"></label>
    <label class="fld"><span>${tr('Любимая сборка','Favorite instance')}</span><select id="atl-favorite">${packSelect(p.favorite)}</select></label></div>
    <div class="atl-between"><div class="atl-line">${tr('Рамка','Frame')} ${Object.entries(frames).map(([k,color],i)=>`<button class="atl-swatch" style="--frame:${color}" aria-label="${tr(['Фиолетовый','Мятный','Золотой','Голубой'][i],k)}" aria-pressed="${(p.frame||'violet')===k}" data-act="frame" data-frame="${k}"></button>`).join('')}</div>
    ${atlButton('profile-save',tr('Сохранить','Save'),'','primary')}</div>
    <div class="atl-visibility">
      <b>${tr('Видимость профиля','Profile visibility')}</b>
      <label class="chk"><input type="checkbox" id="atl-public" ${p.public?'checked':''}><span>${tr('Показывать ник, статус и рамку всем, у кого есть мой код ATL Friends','Show my name, status and frame to anyone with my ATL Friends code')}</span></label>
      <label class="chk"><input type="checkbox" id="atl-details" ${p.details?'checked':''}><span>${tr('Показывать друзьям любимую сборку, время в игре и число сессий','Show friends my favorite instance, playtime and session count')}</span></label>
      <label class="chk"><input type="checkbox" id="atl-share-banner" ${p.share_banner?'checked':''}><span>${tr('Показывать баннер подтверждённым друзьям','Show my banner to confirmed friends')}</span></label>
      <p class="hint" id="atl-visibility-note" role="status">${tr('Галочки сохраняются сразу. Друзья видят лицо скина, ник, рамку, статус и текущую игру, пока ты в сети. По коду доступны только ник, статус и рамка.','Changes here save automatically. Friends see your skin avatar, name, frame, status and current game while you’re online. Code lookup shows only your name, status and frame.')}</p>
    </div></section>
    ${activityHTML(stats||{})}`;
  hydrateAvatars(box);
  const controls=$$('.atl-visibility input',box),save=$('[data-act="profile-save"]',box);
  for(const field of controls)field.onchange=async()=>{
    controls.forEach(c=>c.disabled=true);
    save.disabled=true;
    try{
      await api('profile.visibility',visibilityParams());
      toast(tr('Видимость обновлена','Visibility updated'),'ok');
    }catch(e){field.checked=!field.checked;toast(e.message,'error')}
    finally{controls.forEach(c=>c.disabled=false);save.disabled=false}
  };
}
function visibilityParams(){
  return {public:$('#atl-public').checked,details:$('#atl-details').checked,share_banner:$('#atl-share-banner').checked};
}
atlActions.frame=el=>{
  $$('.atl-swatch').forEach(b=>b.setAttribute('aria-pressed',String(b===el)));
  $('.atl-banner').style.setProperty('--frame',frames[el.dataset.frame]);
};
atlActions['banner-pick']=()=>{
  const f=$('#atl-banner-file');
  f.onchange=async()=>{
    if(!f.files.length)return;
    try{
      const data=await squareIcon(f.files[0],1200,320,true);
      if(!f.isConnected)return;
      f._blob=data.blob;
      $('.atl-banner img')?.remove();
      $('.atl-banner').insertAdjacentHTML('afterbegin',`<img src="${data.data}" alt="">`);
    }catch(e){toast(e.message,'error')}
  };
  f.click();
};
atlActions['banner-remove']=()=>{$('#atl-banner-file')._blob=null;$('.atl-banner img')?.remove()};
atlActions['profile-save']=async el=>{
  const blob=$('#atl-banner-file')._blob;
  const params={...visibilityParams(),clear:blob===null,status:$('#atl-status').value,frame:$('.atl-swatch[aria-pressed=true]').dataset.frame,favorite:$('#atl-favorite').value};
  const controls=$$('.atl-visibility input');
  controls.forEach(c=>c.disabled=true);
  el.disabled=true;
  try{
    if(blob)await upload('banner',{},new File([blob],'banner.png',{type:'image/png'}));
    if(!el.isConnected)return;
    await api('profile.save',params);
    if(el.isConnected)await renderProfile($('#view'));
    toast(tr('Профиль сохранён','Profile saved'),'ok');
  }finally{el.disabled=false;controls.forEach(c=>c.disabled=false)}
};

let friendsData=null, friendsSeq=0, friendsWriting=false;
const friendAlerts=new Set();
function peerImage(value,label) {
  return typeof value==='string' && /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
    ? `<img src="${value}" alt="">` : esc(label);
}
function friendRow(id,c){
  const a=`data-id="${esc(id)}"`;
  const btn=(act,label,style='sm')=>atlButton(act,label,a,style);
  const title=c.alias||c.name||id.slice(0,12);
  const known=c.confirmed||c.online;
  const status=c.online?(c.playing?tr('Играет в ','Playing ')+c.playing:tr('В сети','Online')):
    known?tr('Не в сети','Offline'):
    c.delivery==='delivered'?tr('Заявка доставлена · ждём ответа','Delivered · awaiting approval'):
    c.delivery==='unreachable'?tr('Нет связи · повторим автоматически','Unreachable · retrying automatically'):
    c.delivery==='unknown'?tr('Доставка не подтверждена','Delivery not confirmed'):
    tr('Отправляем заявку…','Sending request…');
  return `<article class="atl-peer atl-stack">
    <div class="atl-between"><button type="button" class="atl-peer-info atl-peer-link" data-act="friend-profile" ${a} title="${tr('Открыть профиль','View profile')}">
      <span class="atl-avatar">${peerImage(c.avatar,Array.from(title)[0].toUpperCase())}<i class="atl-light ${c.online?'on':''}"></i></span>
      <span><b>${esc(title)}</b><span class="hint">${esc(status)}</span></span></button>
      ${known?btn('friend-share',c.share?tr('Моя сборка','Sharing'):tr('Поделиться','Share pack')):btn('friend-remove',tr('Отменить','Cancel'),'ghost sm')}</div>
    ${c.status?`<p>${esc(c.status)}</p>`:''}
    ${!known && c.delivery!=='delivered'?`<div>${btn('friend-retry',tr('Повторить отправку','Retry'))}</div>`:''}
    ${c.share?`<span class="hint">↑ ${esc(getItem(c.share)?.name||'—')}</span>`:''}
    ${c.share_error?`<p class="err-text">${tr('Не удалось передать список модов. Проверь дубликаты и доступность файлов.','Unable to share this instance. Check for duplicate or unreadable files.')}</p>`:''}
    </article>`;
}
function drawFriends(){
  const box=$('#atl-friends'),d=friendsData;
  if(!box||!d)return;
  const tools=$('#atl-room-tools'),inbox=$('#atl-invitations');
  if(tools)tools.innerHTML='';
  if(inbox)inbox.innerHTML='';
  if(!d.enabled){
    box.innerHTML=`<section class="panel atl-stack">
      <h2 class="sec">ATL Friends</h2>
      <p>${tr('Добавляй друзей по коду устройства без регистрации в ATL. Для связи нужны два открытых лаунчера.','Connect using a device code without an ATL account. Both launchers need to be open.')}</p>
      <p class="hint">${tr('Подтверждённым друзьям видны лицо скина, ник, статус и название запущенной сборки. При прямом соединении участники могут видеть IP друг друга.','Approved friends see your skin avatar, name, status and running instance. Direct connections may reveal IP addresses to peers.')}</p>
      <div class="atl-line">${atlButton('friends-enable',tr('Включить ATL Friends','Enable ATL Friends'),'','primary')}</div></section>`;
    return;
  }
  const opened=new Set(Array.from(box.querySelectorAll('details[open]'),el=>el.dataset.peer));
  const rows=Object.entries(d.contacts).sort((a,b)=>Number(b[1].online)-Number(a[1].online));
  const friends=rows.filter(([,c])=>c.confirmed||c.online), pending=rows.filter(([,c])=>!c.confirmed&&!c.online);
  const online=friends.filter(([,c])=>c.online).length;
  const invites=friends.filter(([,c])=>c.room&&c.room!==S.joinedRoom).map(([id,c])=>`<div class="atl-request atl-between">
    <div><small>${tr('Приглашение в комнату','Room invitation')}</small><h2 class="sec">${esc(c.alias||c.name||id.slice(0,12))}</h2></div>
    ${atlButton('friend-join',tr('Принять приглашение','Accept invitation'),`data-id="${esc(id)}"`,'primary sm')}</div>`).join('');
  const people=friends.filter(([,c])=>c.online||c.invited);
  const host=d.host?`<section class="panel atl-stack atl-world">
    <h2 class="sec">${tr('Пригласить в комнату','Invite to room')}</h2>
    ${people.map(([id,c])=>`<div class="atl-between">
      <div class="atl-peer-info"><span class="atl-avatar">${peerImage(c.avatar,Array.from(c.alias||c.name||id)[0])}</span>
      <b>${esc(c.alias||c.name||id.slice(0,12))}</b></div>
      ${atlButton('friend-invite',c.invited?tr('Отозвать приглашение','Withdraw invite'):tr('Пригласить','Invite'),`data-id="${esc(id)}"`,c.invited?'sm':'sm primary')}</div>`).join('')||
      `<p class="hint">${tr('Друзей в сети пока нет. Можно отправить код комнаты вручную.','No friends online yet. You can still send the room code yourself.')}</p>`}
    </section>`:'';
  const packs=friends.filter(([,c])=>c.pack);
  const actions=host+(packs.length?`<section class="panel atl-stack atl-world"><h2 class="sec">${tr('Сборки друзей','Shared instances')}</h2>
    ${packs.map(([id,c])=>`<div class="atl-between"><div><b>${esc(c.pack.name)}</b> · ${esc(c.alias||c.name||id.slice(0,12))}
      <p class="hint">Minecraft ${esc(c.pack.mc)} · ${esc(c.pack.loader.type)} ${esc(c.pack.loader.version)} · ${tr('Модов','Mods')} ${c.pack.mods.length}</p></div>
      ${atlButton('sync-review',c.installed?tr('Уже установлено','Already installed'):tr('Посмотреть','Review'),`data-id="${esc(id)}"`,'sm')}</div>`).join('')}</section>`:'');
  if(inbox)inbox.innerHTML=invites;
  if(tools)tools.innerHTML=actions;
  box.innerHTML=`<section class="panel atl-roster">
    <div class="atl-between"><h2 class="sec">${tr('Друзья','Friends')} <span class="atl-count">${online} / ${friends.length}</span></h2>
      <button class="btn primary sm" data-act="friend-add">${ic('plus',15)} ${tr('Добавить друга','Add friend')}</button>
    </div>
    <div class="atl-my-code"><div><small>${tr('Мой код ATL Friends','My ATL Friends code')}</small><code title="${esc(d.code)}">${esc(d.code)}</code></div>
      <button class="btn sm" data-act="copy-text" data-text="${esc(d.code)}">${ic('copy',14)} ${tr('Скопировать','Copy')}</button></div>
    <button class="btn sm atl-find-profile" data-act="profile-find">${ic('search',15)} ${tr('Найти профиль по коду','Find profile by code')}</button>
    ${d.connected===false?`<p class="hint">${tr('Подключаемся к сети ATL Friends…','Connecting to ATL Friends…')}</p>`:''}
    ${inbox?'':invites}
    ${tools?'':actions}
    ${d.requests.length?`<h3>${tr('Входящие заявки','Friend requests')} · ${d.requests.length}</h3>
      <p class="hint">${tr('Сверь код устройства с другом перед принятием.','Verify the device code with your friend before accepting.')}</p>`:''}
    ${d.requests.map(id=>`<div class="atl-request atl-stack"><code>${esc(id)}</code><div class="atl-line">${atlButton('friend-add',tr('Принять','Accept'),`data-id="${esc(id)}"`,'sm primary')}${atlButton('friend-dismiss',tr('Отклонить','Decline'),`data-id="${esc(id)}"`,'sm')}${atlButton('friend-profile',tr('Профиль','Profile'),`data-id="${esc(id)}"`,'sm ghost')}</div></div>`).join('')}
    ${friends.map(([id,c])=>friendRow(id,c)).join('')}
    ${pending.length?`<h3>${tr('Отправленные заявки','Sent requests')} · ${pending.length}</h3>`:''}
    ${pending.map(([id,c])=>friendRow(id,c)).join('')}
    ${!rows.length&&!d.requests.length?`<div class="atl-no-friends">${ic('user',28)}<b>${tr('Здесь появятся друзья','Your friends will appear here')}</b></div>`:''}
    ${pending.length||!rows.length?`<p class="hint">${tr('Для доставки заявки откройте оба лаунчера и включите ATL Friends. Передавай свой код только друзьям.','Both launchers must be open with ATL Friends enabled to deliver requests. Only share your code privately.')}</p>`:''}
    <div class="atl-between atl-foot">${atlButton('nav',tr('Мой профиль','My profile'),'data-to="profile"','sm')}${atlButton('friends-disable',tr('Уйти из сети','Go offline'),'','sm ghost')}</div>
    <details data-peer="options"><summary class="hint">${tr('Настройки ATL Friends','ATL Friends settings')}</summary>${atlButton('friends-reset',tr('Сбросить код и удалить контакты','Reset code and remove contacts'),'','sm danger')}</details>
    </section>`;
  for(const el of box.querySelectorAll('details'))el.open=opened.has(el.dataset.peer);
}
async function friendsUpdate(params={}){
  if(friendsWriting && !params.op)return;
  const seq=++friendsSeq;
  let d;
  if(params.op)friendsWriting=true;
  const acc=curAccount();
  const face=acc&&avatarTextures.get(`api/skinurl?uuid=${enc(acc.uuid)}`)?.face;
  try { d=await api('friends',face?{...params,avatar_owner:acc.uuid,avatar:face}:params); }
  finally { if(params.op)friendsWriting=false; }
  if(seq!==friendsSeq)return d;
  const changed=JSON.stringify(friendsData)!==JSON.stringify(d);
  friendsData=d;
  if(changed||params.op||$('#atl-friends .spin'))drawFriends();
  const notify=(key,text)=>{if(!friendAlerts.has(key)){friendAlerts.add(key);if(!$('#atl-friends'))toast(text,'ok')}};
  for(const key of friendAlerts)if(key.startsWith('r')&&!d.requests?.includes(key.slice(1)))friendAlerts.delete(key);
  for(const id of d.requests||[])notify('r'+id,tr('ATL Friends · Новая заявка в друзья','ATL Friends · New friend request'));
  for(const [id,c] of Object.entries(d.contacts||{})){
    if(c.room)notify(id+c.room,tr('Приглашение в комнату от ','Room invitation from ')+(c.alias||c.name||id.slice(0,8)));
    if(c.pack&&!c.installed)notify(id+c.pack.revision,tr('ATL Sync · Доступна сборка ','ATL Sync · Instance available ')+c.pack.name);
  }
  return d;
}
function friendsPage(v){
  v.innerHTML=`<div class="page"><div class="page-head"><h1>ATL Friends</h1>${atlButton('nav',tr('К комнатам','Rooms'),'data-to="network"')}</div><div class="atl-stack" id="atl-friends"><span class="spin"></span></div></div>`;
  mountFriends();
}
function mountFriends(){
  drawFriends();
  friendsUpdate().catch(e=>{if($('#atl-friends'))$('#atl-friends').textContent=e.message});
}
atlActions['friend-retry']=async el=>{
  el.disabled=true;
  try { await friendsUpdate({op:'retry',id:el.dataset.id}); }
  finally {el.disabled=false}
};
atlActions['friends-enable']=()=>friendsUpdate({op:'enable'});
atlActions['friends-disable']=()=>friendsUpdate({op:'disable'});
atlActions['friends-reset']=async()=>{
  if(await confirmBox({title:'ATL Friends',text:tr('Старый код перестанет работать, список друзей будет удалён. Продолжить?','Your old code will stop working and all contacts will be removed. Continue?'),danger:true}))await friendsUpdate({op:'reset'});
};
atlActions['friend-add']=async el=>{
  const id=el.dataset.id||await askText({title:'ATL Friends',maxLength:100,label:tr('Код друга','Friend code')});
  if(!id)return;
  const alias=await askText({title:'ATL Friends',label:tr('Как подписать друга?','Local nickname'),maxLength:40,value:id.trim().slice(0,10),ok:friendsData?.requests?.includes(id)?tr('Принять','Accept'):tr('Отправить заявку','Send request')});
  if(alias)await friendsUpdate({op:'add',id,alias});
};
for(const op of ['remove','dismiss'])atlActions['friend-'+op]=async el=>{
  if(op==='remove'&&!await confirmBox({title:'ATL Friends',text:tr('Удалить контакт и закрыть ему доступ к статусу и сборке?','Remove this contact and revoke access to your status and shared pack?')}))return;
  await friendsUpdate({op,id:el.dataset.id});
};
atlActions['friend-invite']=async el=>{
  const id=el.dataset.id;
  el.disabled=true;
  try {
    const d=await friendsUpdate({op:'invite',id});
    if(!d?.host){toast(tr('Сначала открой комнату','Open a room first'),'error');return}
    const sent=d.contacts[id]?.invited;
    if(el.closest('.modal'))closeModal();
    toast(sent?tr('Приглашение отправлено','Invitation sent'):tr('Приглашение отозвано','Invitation withdrawn'),'ok');
  } finally {el.disabled=false}
};
atlActions['friend-join']=async el=>{
  const id=el.dataset.id, code=friendsData?.contacts?.[id]?.room;
  if(!code||S.joiningRoom)return;
  if(!await confirmBox({title:'ATL Friends',text:tr('Подключиться к комнате друга? Текущая комната будет закрыта.','Join this room? Your current room will close.'),ok:tr('Подключиться','Join')}))return;
  if(friendsData?.contacts?.[id]?.room!==code){toast(tr('Приглашение уже недействительно','Invitation expired'),'error');return}
  S.joiningRoom=true;
  el.disabled=true;
  try {
    toast(tr('Подключаюсь…','Connecting…'));
    if(route().name!=='network')go('network');
    await netRun(()=>api('room.join',{code}));
  } finally {el.disabled=false; S.joiningRoom=false}
};
function showPeerProfile(id,c,friend) {
  const name=c.name||c.alias||id.slice(0,12);
  const frame=Object.hasOwn(frames,c.frame)?frames[c.frame]:frames.violet;
  const live=friend?c.online:true;
  const data=`data-id="${esc(id)}"`;
  const details=friend&&c.details;
  const pending=friendsData?.contacts?.[id]&&!friend;
  const extra=friend&&c.alias&&c.alias!==name?`<span class="hint">${tr('В списке друзей','Saved as')} · ${esc(c.alias)}</span>`:'';
  modal({title:friend?tr('Профиль друга','Friend profile'):tr('Профиль игрока','Player profile'),
    body:`<div class="atl-stack">
      <div class="atl-banner atl-peer-banner" style="--frame:${frame}">
        ${friend?peerImage(c.banner,''):''}
        <div class="atl-person"><span class="atl-monogram">${peerImage(c.avatar,Array.from(name)[0].toUpperCase())}</span>
          <div><h1>${esc(name)}</h1><p>${esc(c.status||'')}</p></div></div>
      </div>
      <div class="atl-between"><div class="atl-line"><i class="atl-light ${live?'on':''}"></i><b>${live?tr('В сети','Online'):tr('Не в сети','Offline')}</b></div>${extra}</div>
      ${!live?`<p class="hint">${tr('Когда друг откроет ATL Friends, здесь появятся его данные.','Profile details will appear when your friend comes online.')}</p>`:''}
      ${friend&&friendsData.host?atlButton('friend-invite',c.invited?tr('Отозвать приглашение','Withdraw invite'):tr('Пригласить в комнату','Invite to room'),data,'sm'):''}
      ${friend&&c.playing?`<div class="atl-between"><span class="hint">${tr('Сейчас играет','Now playing')}</span><b>${esc(c.playing)}</b></div>`:''}
      ${details?`<div class="atl-metrics"><div><b>${esc(details.seconds?fmtDur(details.seconds):tr('0 мин','0 min'))}</b><span>${tr('В игре','Playtime')}</span></div><div><b>${esc(details.sessions)}</b><span>${tr('Сессии','Sessions')}</span></div></div>
        ${details.favorite?`<div class="atl-between"><span class="hint">${tr('Любимая сборка','Favorite instance')}</span><b>${esc(details.favorite)}</b></div>`:''}`:''}
      ${friend&&c.pack?`<div class="atl-between atl-sync"><b>${esc(c.pack.name)}</b>${atlButton('sync-review',tr('Посмотреть сборку','View instance'),data,'sm')}</div>`:''}
      <details class="atl-profile-code"><summary class="hint">${tr('Код устройства','Device code')}</summary><code>${esc(id)}</code></details></div>`,
    foot:friend?atlButton('friend-remove',tr('Удалить из друзей','Remove friend'),data,'ghost')+atlButton('friend-share',c.share?tr('Управление ATL Sync','Manage ATL Sync'):tr('Поделиться сборкой','Share instance'),data,'primary'):
      pending?tr('Заявка отправлена','Request sent'):atlButton('friend-add',friendsData?.requests?.includes(id)?tr('Принять заявку','Accept request'):tr('Добавить друга','Add friend'),data,'primary')});
}
async function viewProfile(code) {
  const id=code.trim().toLowerCase();
  if(id===friendsData?.code){closeModal();go('profile');return}
  const c=friendsData?.contacts?.[id];
  const friend=!!(c?.confirmed||c?.online);
  if(friend&&!c.online){showPeerProfile(id,c,true);return}
  const m=modal({title:tr('Профиль игрока','Player profile'),body:`<div class="atl-line"><span class="spin"></span>${tr('Загружаем профиль…','Loading profile…')}</div>`});
  try {
    const p=await api('friends.profile',{id,friend});
    if(m.isConnected)showPeerProfile(id,friend?{...c,...p,details:p.details,avatar:p.avatar,banner:p.banner}:p,friend);
  } catch(e) {
    if(!m.isConnected)return;
    if(friend){
      if(e.message==='PROFILE_OFFLINE')showPeerProfile(id,c,true);
      else showPeerProfile(id,{alias:c.alias,share:c.share,online:false},true);
      return;
    }
    const errors={
      PROFILE_CODE:tr('Скопируй код ATL Friends целиком.','Copy the entire ATL Friends code.'),
      PROFILE_DISABLED:tr('Сначала включи ATL Friends.','Enable ATL Friends first.'),
      PROFILE_PRIVATE:tr('Профиль закрыт или недоступен.','This profile is private or unavailable.'),
      PROFILE_OFFLINE:tr('Нет ответа. Возможно, игрок не в сети или ему нужно обновить лаунчер.','No response. The player may be offline or using an older launcher.')
    };
    $('.modal-body',m).textContent=errors[e.message]||e.message;
  }
}
atlActions['friend-profile']=el=>viewProfile(el.dataset.id);
atlActions['profile-find']=async()=>{
  const code=await askText({title:tr('Найти профиль','Find a profile'),label:tr('Код ATL Friends','ATL Friends code'),maxLength:100,ok:tr('Открыть','Open')});
  if(code)await viewProfile(code);
};
atlActions['friend-share']=el=>{
  const id=el.dataset.id,c=friendsData?.contacts?.[id];
  if(!c||(!c.confirmed&&!c.online)){toast(tr('Друг недоступен','Friend unavailable'),'error');return}
  const target=c.alias||c.name||id.slice(0,12);
  const key=c.share||'';
  const empty=!locals().length;
  modal({title:'ATL Sync · '+target,body:`<label class="fld"><span>${tr('Сборка для друга','Instance to share')}</span><select id="share-key">${packSelect(key)}</select></label>
    <p class="hint">${empty?tr('Сначала создай или скачай сборку в библиотеке.','Create or download an instance first.'):tr('Друг сможет установить отдельную копию с активными модами из каталогов. Миры и настройки останутся у тебя. Список модов обновляется, пока открыт доступ.','Your friend can install a separate copy with enabled catalog mods. Worlds and settings stay private. The mod list updates while sharing is on.')}</p>
    <p class="err-text" role="alert" id="share-error"></p>`,
    foot:atlButton('modal-close',tr('Отмена','Cancel'))+atlButton('share-save',tr('Поделиться','Share'),`data-id="${esc(id)}"`,'primary'),
    onMount:m=>{
      const select=$('#share-key',m),button=$('[data-act="share-save"]',m);
      select.onchange=()=>{
        button.disabled=select.value===key;
        button.textContent=select.value?tr('Поделиться','Share'):tr('Закрыть доступ','Stop sharing');
        if(!select.value&&!key)button.textContent=tr('Поделиться','Share');
      };
      select.onchange();
    }});
};
atlActions['share-save']=async el=>{
  const select=$('#share-key'), key=select.value, id=el.dataset.id, err=$('#share-error');
  el.disabled=select.disabled=true;
  err.textContent='';
  try {
    const d=await friendsUpdate({op:'share',id,key});
    const c=d?.contacts?.[id];
    if(!c||c.share_error||(c.share||'')!==key)throw new Error(tr('Не удалось изменить доступ. Проверь сборку и попробуй снова.','Could not update sharing. Check your instance and try again.'));
    if(el.isConnected)closeModal();
    toast(key?tr('Доступ к сборке открыт','Instance shared'):tr('Доступ к сборке закрыт','Sharing stopped'),'ok');
  }catch(e){if(el.isConnected)err.textContent=e.message;else toast(e.message,'error')}
  finally{el.disabled=select.disabled=false}
};
atlActions['sync-review']=el=>{
  const id=el.dataset.id,pack=friendsData.contacts[id].pack;
  modal({title:'ATL Sync · '+pack.name,body:`<p>Minecraft ${esc(pack.mc)} · ${esc(pack.loader.type)} ${esc(pack.loader.version)}</p>
    <div class="atl-files">${pack.mods.map(m=>`<p>${esc(m.name)} · ${m.cf?'CurseForge':'Modrinth'}</p>`).join('')}</div>
    <p class="hint">${tr('Создаст отдельную сборку с активными модами из каталогов, без миров и конфигов. Сверяем хеши. Если файл недоступен, установка отменится. Устанавливай моды только от тех, кому доверяешь.','Creates a separate instance with active catalog mods, excluding worlds and configs. Files are checked by hash. Missing files abort the install. Only install mods you trust.')}</p>`,
    foot:atlButton('sync-install',tr('Установить копию','Install copy'),`data-id="${esc(id)}" data-rev="${esc(pack.revision)}"`,'primary')});
};
atlActions['sync-install']=async el=>{
  const {id,rev}=el.dataset;closeModal();toast(tr('Проверяю файлы…','Checking files…'));
  const r=await api('sync.install',{id,revision:rev});await refresh();goInst(r.key);
};

function doctorAdvice(code){
  const messages={
    ram:['Не хватило памяти. Проверь лимит ОЗУ и убери повторные -Xmx в аргументах.','Memory error. Check the RAM limit and remove duplicate -Xmx flags.'],
    java:['Проверь версию Java и аргументы JVM. Попробуй автоматический выбор Java.','Check Java compatibility and JVM options. Try automatic Java selection.'],
    modules:['Две копии классов Minecraft. Обнови лаунчер и проверь, нет ли клиента игры в папке mods.','Duplicate Minecraft classes. Update ATL and check for client jars in mods.'],
    duplicate:['Обнаружены дубликаты. Оставь одну версию мода.','Duplicate mod. Keep a single version.'],
    dependency:['Загрузчик сообщает о несовместимых модах или зависимостях. Проверь требования в консоли.','The loader reports incompatible mods or dependencies. Check the console for required versions.'],
    mixin:['Конфликт модификаций кода. Проверь версии модов и запусти поиск конфликтов.','Mixin failure. Check mod versions and run a conflict search.'],
    class:['Отсутствует класс или метод. Проверь библиотеки и версии модов.','Missing class or method. Check libraries and mod versions.'],
    gpu:['Игра не создала окно OpenGL. Проверь драйвер видеокарты.','OpenGL failed to initialize. Check your graphics driver.'],
    disk:['Освободи место на диске с игрой.','Free space on the game drive.'],
    net:['Ошибка подключения. Проверь интернет и повтори запуск позже.','Connection failed. Check your network and try again later.'],
    auth:['Сессия истекла. Войди в аккаунт ещё раз.','Session expired. Sign in again.'],
    broken:['Не удалось прочитать JAR. Скачай файл заново.','Unreadable JAR. Download it again.'],
    loader:['Проверь, подходит ли мод загрузчику.','Check whether this mod supports your loader.'],
    missing:['Зависимость не найдена отдельно. Она может быть встроена.','Dependency not found separately. It may be bundled.'],
    suspect:['Мод упоминается в ошибке. Это подсказка, а не доказательство.','Mentioned in an error. This is a clue, not proof.']
  };
  return tr(...(messages[code]||['Причина неизвестна','Unknown cause']));
}
async function tabDoctor(it,el){
  el.innerHTML='<span class="spin"></span>';
  const d=await api('doctor',{key:it.key});
  if(!el.isConnected||route().tab!=='doctor'||route().key!==it.key)return;
  const kind=it.loader?.type;
  const suggestions=({fabric:['Sodium','Lithium','FerriteCore'],quilt:['Lithium','FerriteCore'],forge:['Embeddium','FerriteCore'],neoforge:['Sodium','FerriteCore']})[kind]||[];
  const current=it.ram_mb||S.st.settings.ram_mb;
  const mods=suggestions.filter(name=>!d.installed.includes(name.toLowerCase())&&!(name==='Sodium'&&d.installed.includes('embeddium'))&&!(name==='Embeddium'&&d.installed.includes('sodium')));
  const canApply=d.target>0&&d.target!==current;
  const findings=[...d.codes.map(code=>({code})),...d.issues];
  el.innerHTML=`<div class="atl-stack">
    <section class="panel atl-stack"><div class="atl-between"><h2 class="sec">ATL Doctor</h2><div class="atl-line">
      ${atlButton('tab',tr('Консоль','Console'),'data-tab="log"','sm')}${atlButton('doctor-check',tr('Проверить заново','Scan again'),'','sm')}</div></div>
      ${findings.length?`<div class="atl-files">${findings.map(f=>`<div class="atl-issue"><b>${esc(f.name)}</b><p>${doctorAdvice(f.code)}</p></div>`).join('')}</div>`:`<p>${tr('Знакомых признаков ошибок в журнале и модах не найдено.','No known issues found in the log or mod metadata.')}</p>`}
      <p class="hint">${tr('Анализ на этом компьютере. Журнал никуда не отправляется.','Analyzed locally. Your log stays on this device.')}</p>
      <div id="atl-probe"></div>
    </section>
    <section class="panel atl-stack"><h2 class="sec">${tr('Умная оптимизация','Smart optimization')}</h2>
      <div class="atl-line">${[d.memory?Math.round(d.memory/1024)+' GB RAM':'',d.threads+' '+tr('потоков','threads'),d.mods+' '+tr('модов','mods'),d.java?'Java '+d.java:''].filter(Boolean).map(s=>`<span class="chip">${esc(s)}</span>`).join('')}</div>
      <div class="atl-between"><div><b>${tr('Память для игры','Game memory')} · ${current} MB ${canApply?'→ '+d.target+' MB':''}</b>
      <p class="hint">${tr('Оценка по количеству модов и объёму ОЗУ. До половины памяти компьютера.','An estimate based on mod count and system RAM, capped at half of physical memory.')}</p></div>
      ${canApply?atlButton('ram-apply',tr('Применить','Apply'),`data-ram="${d.target}"`,'sm primary'):''}</div>
      <div class="atl-between"><span>Java · ${S.st.settings.java_path?tr('Указана вручную','Custom path'):tr('Автоматический выбор','Automatic selection')}</span>
      ${S.st.settings.java_path?atlButton('java-auto',tr('Выбирать автоматически','Use automatic selection'),'','sm'):''}</div>
      ${mods.length?`<p class="hint">${tr('Найти моды оптимизации для выбранной версии и загрузчика','Find optimization mods for this version and loader')}</p><div class="atl-line">${mods.map(m=>atlButton('doctor-mod',m,`data-q="${m}"`,'sm')).join('')}</div>`:''}
    </section></div>`;
  await probeUI();
}
atlActions['doctor-check']=()=>loadTab(getItem(route().key),'doctor');
atlActions['ram-apply']=async el=>{
  const it=getItem(route().key);
  await api('instances.update',{id:it.id,ram_mb:Number(el.dataset.ram)});
  await refresh();if(el.isConnected)atlActions['doctor-check']();
};
atlActions['java-auto']=async()=>{
  if(await confirmBox({title:'Java',text:tr('Вернуть автоматический выбор Java для всех сборок?','Restore automatic Java selection for all instances?')})){
    await api('settings.set',{java_path:''});await refresh();if(route().tab==='doctor')atlActions['doctor-check']();
  }
};
atlActions['doctor-mod']=el=>{S.optimizeQuery=el.dataset.q;goInst(route().key,'add')};
let probeTimer;
async function probeUI(){
  clearTimeout(probeTimer);
  const el=$('#atl-probe');if(!el)return;
  const state=await api('doctor.status');
  if(!el.isConnected)return;
  const running=['starting','running'].includes(state?.stage);
  const msg={
    starting:tr('Подготовка тестовой папки…','Preparing a temporary folder…'),
    running:tr('Проверка','Trial')+' '+(state?.round||1)+'/16 · '+(state?.count||0)+' '+tr('модов','mods'),
    base:tr('Вылет повторился без модов. Проверь Java и загрузчик.','The game crashed without mods. Check Java and the loader.'),
    clean:tr('Вылет на старте не повторился с полным набором модов.','Startup succeeded with all mods in the test folder.'),
    empty:tr('Нет активных модов','No active mods'),
    result:tr('На этом наборе повторился вылет. Проверь моды вместе с их зависимостями.','This set reproduced a startup crash. Check the mods and their dependencies.'),
    error:state?.error==='cancelled'?tr('Поиск остановлен','Search stopped'):state?.error==='timeout'?tr('За 3 минуты не удалось подтвердить запуск.','Startup could not be confirmed within 3 minutes.'):esc(state?.error)
  };
  el.innerHTML=`<div class="atl-stack">
    ${state?.key===route().key||running?`<div class="atl-issue">${msg[state.stage]||''}${state.names?`<p>${state.names.map(esc).join(' · ')}</p>`:''}</div>`:''}
    <div>${running?atlButton('doctor-cancel',tr('Остановить поиск','Stop search')):atlButton('doctor-start',tr('Найти конфликтующий мод','Find conflicting mods'),'','primary')}</div></div>`;
  if(running)probeTimer=setTimeout(()=>probeUI().catch(e=>toast(e.message,'error')),1800);
}
atlActions['doctor-start']=async()=>{
  const key=route().key;
  const ok=await confirmBox({title:'ATL Doctor',text:tr('Будет до 16 запусков Minecraft с установленными модами в отдельных временных папках без миров и конфигов. Окна будут открываться и закрываться автоматически. Проверяем только вылеты при старте. Используй только доверенные моды.','Up to 16 Minecraft launches will run installed mods in disposable folders without worlds or configs. Windows will open and close automatically. Only startup crashes are tested. Use trusted mods only.'),ok:tr('Начать проверку','Start tests')});
  if(ok){await api('doctor.start',{key});await probeUI()}
};
atlActions['doctor-cancel']=async()=>{await api('doctor.cancel');await probeUI()};
async function crashHint(key){
  const d=await api('doctor',{key});
  const first=d.codes[0]||d.issues[0]?.code;
  const text=first?doctorAdvice(first):tr('Открыть диагностику','Open diagnostics');
  if(getItem(key)) {
    const b=document.createElement('button');
    b.className='toast';b.textContent='ATL Doctor · '+text;
    b.onclick=()=>{b.remove();goInst(key,'doctor')};
    $('#toasts').append(b);setTimeout(()=>b.remove(),14000);
  }
}
