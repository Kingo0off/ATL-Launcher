const fs=require('fs');const vm=require('vm');const assert=require('assert');
const source=fs.readFileSync(process.argv[2]||'ui/app.js','utf8');
const section=(start,end)=>{let a=source.indexOf(start),b=source.indexOf(end,a);assert(a>=0&&b>a, 'Missing '+start);return source.slice(a,b)};
const state={theme:{lang:'ru'}};
const context={S:state,esc:s=>String(s),ic:()=>'',console};vm.createContext(context);
vm.runInContext("const tr = (ru, en) => (S.theme?.lang === 'en' ? en : ru);\n"+section('function playBtn(', '\n/* ====================== рейка')+'\n'+section('function newsHTML()', '\nfunction drawNews()'),context);
const play=()=>vm.runInContext('playBtn({key:"test",phase:"idle"})',context);
const news=()=>vm.runInContext('newsHTML()',context);
assert.match(play(),/Играть/);assert.match(play(),/data-act="play"/);assert.doesNotMatch(play(),/disabled/);assert.match(news(),/Mojang одобрили/);
state.theme.lang='en';assert.match(play(),/Play/);assert.match(play(),/data-act="play"/);assert.match(news(),/Mojang has approved/);
state.theme.lang='ru';assert.match(play(),/Играть/);
console.log('Language switching, news and launch controls OK');

state.st={settings:{ram_mb:4096,java_path:'',cf_api_key:''},version:'test',data_dir:'test'};
context.loc=s=>s;
vm.runInContext(section('const SET_TABS =', '\n/* ====================== сеть:'),context);
const settings=()=>vm.runInContext('settingsHTML()',context);
state.theme.lang='en'; state.setTab='game'; assert.match(settings(),/Privacy policy/);
for (const tab of ['accounts','data','about']) {state.setTab=tab;assert.doesNotMatch(settings(),/Privacy policy/);}
assert.match(source,/tr\("Журнал","Console"\)/);
assert.match(source,/tr\("Сборки","Modpacks"\)/);
assert.doesNotMatch(source,/Do you have the latest version\?/);
assert.match(source,/inp\.value\.trim\(\) !== tr\('УДАЛИТЬ', 'DELETE'\)/);
assert.match(source,/confirm: 'УДАЛИТЬ'/);
console.log('English terminology and privacy settings OK');

// Custom menus keep native select values/events and support keyboard navigation.
const selectListeners={};let selectionEvents=[];
const fakeDocument={activeElement:null,body:{children:[],append(el){this.children.push(el)}},
  addEventListener:(type,fn)=>{selectListeners[type]=fn},createElement(tag){return new FakeNode(tag)}};
class FakeNode {
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.dataset={};this.attrs={};this.disabled=false;this.handlers={};this.classList={add:v=>{this.added=v}};}
  append(el){this.children.push(el)} remove(){this.removed=true} setAttribute(k,v){this.attrs[k]=v}
  getAttribute(k){return this.attrs[k]||null} addEventListener(k,fn){this.handlers[k]=fn}
  focus(){fakeDocument.activeElement=this} scrollIntoView(){} contains(el){return this===el||this.children.includes(el)}
  getBoundingClientRect(){return {height:140}}
  querySelector(q){return this.children.find(x=>x.tagName==='BUTTON'&&!x.disabled&&(q.includes('aria-selected')?x.attrs['aria-selected']==='true':true))||null}
  querySelectorAll(){return this.children.filter(x=>x.tagName==='BUTTON'&&!x.disabled)}
}
const selectContext={document:fakeDocument,window:{addEventListener(){}},innerWidth:800,innerHeight:600,
  MutationObserver:class {observe(){} disconnect(){}},Event:class {constructor(type,opts){this.type=type;this.bubbles=opts.bubbles}},console};
vm.createContext(selectContext);vm.runInContext(section('/* Custom dropdown uses', '\n/* ====================== всплывающие элементы'),selectContext);
const parent={tagName:'SELECT'},options=[{textContent:'One',parentElement:parent},{textContent:'Two',parentElement:parent},{textContent:'Disabled',parentElement:parent,disabled:true}];
const select={tagName:'SELECT',options,selectedIndex:0,size:0,multiple:false,disabled:false,isConnected:true,attrs:{},
  getAttribute(k){return k==='aria-label'?'Test':null},setAttribute(k,v){this.attrs[k]=v},getBoundingClientRect(){return {top:500,bottom:540,left:30,width:220}},
  focus(){fakeDocument.activeElement=this},dispatchEvent(e){selectionEvents.push(e.type)},closest(q){return q==='select'?this:null}};
selectContext.testSelect=select;vm.runInContext('openAtlSelect(testSelect)',selectContext);
const dropdown=vm.runInContext('atlSelectOpen.menu',selectContext);assert.equal(select.attrs['aria-expanded'],'true');assert.equal(dropdown.children.length,3);assert.equal(dropdown.children[2].disabled,true);
assert.equal(vm.runInContext('atlSelectPlacement({top:500,bottom:540,left:30,width:220},800,600).down',selectContext),false);
dropdown.children[1].handlers.click();assert.equal(select.selectedIndex,1);assert.deepEqual(selectionEvents,['input','change']);assert.equal(select.attrs['aria-expanded'],'false');
vm.runInContext('openAtlSelect(testSelect)',selectContext);let stopped=false;selectListeners.keydown({key:'Escape',preventDefault(){},stopImmediatePropagation(){stopped=true}});
assert(stopped);assert.equal(vm.runInContext('atlSelectOpen',selectContext),null);assert.equal(fakeDocument.activeElement,select);
let prevented=false;selectListeners.pointerdown({target:select,preventDefault(){prevented=true},stopPropagation(){}});
assert(prevented);assert.equal(select.attrs['aria-expanded'],'true');
const opened=vm.runInContext('atlSelectOpen.menu',selectContext);assert.equal(fakeDocument.activeElement,opened.children[1]);
selectListeners.keydown({key:'ArrowUp',preventDefault(){},stopPropagation(){}});assert.equal(fakeDocument.activeElement,opened.children[0]);
opened.children[0].handlers.click();assert.equal(select.selectedIndex,0);assert.deepEqual(selectionEvents,['input','change','input','change']);
vm.runInContext('openAtlSelect(testSelect)',selectContext);vm.runInContext('atlSelectOpen.menu',selectContext).children[0].handlers.click();
assert.equal(selectionEvents.length,4,'selecting the same option must not dispatch a new change');
assert.match(source,/<input type=\\"text\\" id=\\"sk-name\\"/);

// Skin page is reachable and old requests cannot overwrite a newly selected account.
const skinState={theme:{lang:'en'},st:{accounts:[],selected:''}};
const skinBox={innerHTML:''};
const calls=[];
const skinContext={S:skinState,esc:s=>String(s??''),enc:encodeURIComponent,ic:()=>'',console,
  $:selector=>selector==='#skins-box'?skinBox:null, hydrateSkins:()=>{},
  api:(name,args)=>new Promise((resolve,reject)=>calls.push({name,args,resolve,reject}))};
vm.createContext(skinContext);
vm.runInContext("const tr=(ru,en)=>S.theme.lang==='en'?en:ru;\n"+section('function skinAcc()', '\nfunction skinEdit(id)'),skinContext);
const skinHTML=vm.runInContext('skinsHTML()',skinContext);
assert.match(skinHTML,/data-act="skin-upload"/);assert.match(skinHTML,/data-act="skin-lookup"/);
assert.match(skinHTML,/id="skin-file"/);assert.match(skinHTML,/id="skins-box"/);
assert.match(source,/r\.name === 'skins'.*loadSkins\(\)/);
assert.doesNotMatch(source,/r\.name === 'skins'\)\.replace/);
const listeners={};let painted=0,lastFrame=null;
const texture={width:64,height:64,data:new Uint8ClampedArray(64*64*4)};
const drawing={createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData(frame){painted++;lastFrame=frame}};
const canvas={dataset:{skin:'sample.png',variant:'classic',k:'5'},width:0,height:0,classList:{add(){},remove(){}},
  getContext:()=>drawing,addEventListener:(name,fn)=>{listeners[name]=fn},setPointerCapture(){}};
class FakeImage { constructor(){this.naturalWidth=64;this.naturalHeight=64} set src(value){this.onload()} }
const viewer={Image:FakeImage,document:{createElement:()=>({width:0,height:0,getContext:()=>({drawImage(){},getImageData:()=>texture})})},tr:(ru,en)=>en,$$:()=>[canvas],console};vm.createContext(viewer);
vm.runInContext(section('/* Minecraft skin viewer:', '\nfunction skinAcc()'),viewer);
assert.equal(vm.runInContext('skin3dFaces(false,true).length',viewer),72);
assert.equal(vm.runInContext('skin3dFaces(false,false).length',viewer),42);
assert.equal(vm.runInContext("skin3dFaces(false,true,true).filter(f=>f.texture==='cape').length",viewer),6);
assert.equal(vm.runInContext("skin3dFaces(false,true,true).find(f=>f.texture==='cape'&&f.name==='back').uv[0]",viewer),1);
assert.equal(vm.runInContext('skin3dFaces(true,true).filter(f=>f.outer).length',viewer),36);
assert.equal(vm.runInContext("skin3dFaces(false,false).every(f=>f.uv[1]+f.uv[3]<=32)",viewer),true);
assert.equal(vm.runInContext("skin3dFaces(true,true).find(f=>f.name==='front'&&f.uv[0]===44&&f.uv[1]===20).uv[2]",viewer),3);
assert.equal(vm.runInContext("skin3dFaces(false,true).find(f=>f.name==='front'&&f.uv[0]===44&&f.uv[1]===20).uv[2]",viewer),4);
assert(vm.runInContext('skin3dRotate([0,0,-1],Math.PI,0)[2]',viewer)>.99);
// Blue base faces and a red back-of-head outer layer: both must remain visible from behind.
const fillUv=(uv,rgba)=>{for(let y=uv[1];y<uv[1]+uv[3];y++)for(let x=uv[0];x<uv[0]+uv[2];x++)texture.data.set(rgba,(y*64+x)*4)};
const faces=vm.runInContext('skin3dFaces(false,true)',viewer);
faces.filter(f=>!f.outer).forEach(f=>fillUv(f.uv,[20,40,220,255]));
const backOverlay=faces.find(f=>f.outer&&f.name==='back'&&f.uv[0]===56&&f.uv[1]===8);
assert(backOverlay);fillUv(backOverlay.uv,[240,20,20,255]);
vm.runInContext('hydrateSkins()',viewer);assert(painted>0);assert.equal(canvas.width,120);assert.equal(canvas.height,180);
canvas._skinYaw=Math.PI;canvas._skinPitch=0;vm.runInContext("drawSkin(argumentsCanvas,argumentsImage,false,5)",Object.assign(viewer,{argumentsCanvas:canvas,argumentsImage:canvas._skinImage}));
let red=0,blue=0;for(let i=0;i<lastFrame.data.length;i+=4){if(lastFrame.data[i]>200&&lastFrame.data[i+2]<50)red++;if(lastFrame.data[i+2]>200&&lastFrame.data[i]<50)blue++;}
assert(red>50,'back outer layer should be visible');assert(blue>50,'base layer should remain visible');
const capePixels={width:64,height:32,data:new Uint8ClampedArray(64*32*4)};
for(let y=1;y<17;y++)for(let x=1;x<11;x++)capePixels.data.set([10,230,30,255],(y*64+x)*4);
const capeImg={naturalWidth:64,naturalHeight:32};viewer.capeImg=capeImg;viewer.capePixels=capePixels;
vm.runInContext('skin3dPixelCache.set(capeImg,capePixels)',viewer);canvas._capeImage=capeImg;
vm.runInContext("drawSkin(argumentsCanvas,argumentsImage,false,5)",viewer);
let green=0;for(let i=0;i<lastFrame.data.length;i+=4)if(lastFrame.data[i+1]>200&&lastFrame.data[i]<50)green++;
assert(green>50,'active cape texture should be visible from behind');canvas._capeImage=null;
const largeCape={width:128,height:64,data:new Uint8ClampedArray(128*64*4)};
for(let y=2;y<34;y++)for(let x=2;x<22;x++)largeCape.data.set([10,230,30,255],(y*128+x)*4);
const largeCapeImage={naturalWidth:128,naturalHeight:64};viewer.largeCape=largeCape;viewer.largeCapeImage=largeCapeImage;
vm.runInContext('skin3dPixelCache.set(largeCapeImage,largeCape)',viewer);canvas._capeImage=largeCapeImage;
vm.runInContext('drawSkin(argumentsCanvas,argumentsImage,false,5)',viewer);
let largeGreen=0;for(let i=0;i<lastFrame.data.length;i+=4)if(lastFrame.data[i+1]>200&&lastFrame.data[i]<50)largeGreen++;
assert(largeGreen>50,'high resolution cape should use the exterior face');canvas._capeImage=null;
// The back-facing side of an outer layer remains visible through transparent base pixels.
const innerLayer={width:64,height:64,data:new Uint8ClampedArray(64*64*4)};
for(let y=8;y<16;y++)for(let x=56;x<64;x++)innerLayer.data.set([240,20,20,255],(y*64+x)*4);
const innerImage={naturalWidth:64,naturalHeight:64};viewer.innerImage=innerImage;viewer.innerLayer=innerLayer;
vm.runInContext('skin3dPixelCache.set(innerImage,innerLayer)',viewer);canvas._skinYaw=0;canvas._skinPitch=0;
vm.runInContext('drawSkin(argumentsCanvas,innerImage,false,5)',viewer);
let innerRed=0;for(let i=0;i<lastFrame.data.length;i+=4)if(lastFrame.data[i]>200&&lastFrame.data[i+3])innerRed++;
assert(innerRed>50,'outer layer should render on both sides');
canvas._skinYaw=.38;canvas._skinPitch=-.12;
const oldPainted=painted;listeners.pointerdown({button:0,pointerId:1,clientX:10,clientY:10,stopPropagation(){}});
listeners.pointermove({pointerId:1,clientX:30,clientY:5});assert(painted>oldPainted);assert(canvas._skinYaw>.38);assert(canvas._skinPitch>-.12,'dragging up must invert the previous pitch direction');
listeners.pointerup({pointerId:1});assert.equal(canvas._skinDrag,null);

// Only large previews animate. Drive the real renderer with a deterministic clock.
assert.match(source,/class="skin-view big"><canvas data-idle="editor"/);
assert.doesNotMatch(source,/class="skin-view"><canvas data-idle/);
let nextFrame, outside=false, modalOpen=false;
const reduced={matches:false};
Object.assign(viewer,{innerHeight:800,matchMedia:()=>reduced,
  requestAnimationFrame:cb=>{assert(!nextFrame,'duplicate animation loop');nextFrame=cb}});
viewer.document.querySelector=()=>modalOpen;
const tick=ms=>{const frame=nextFrame;nextFrame=null;frame(ms)};
const preview={...canvas,_skinControls:false,isConnected:true,
  dataset:{skin:'test.png',variant:'classic',k:'5',idle:'profile'},
  getBoundingClientRect:()=>({height:180,top:outside?-200:0,bottom:outside?-20:180})};
viewer.$$=()=>[preview];
vm.runInContext('hydrateSkins();hydrateSkins()',viewer);
tick(0);
const firstPixels=lastFrame.data.slice(),firstPaint=painted;
tick(10);assert.equal(painted,firstPaint,'limit idle frame rate');
for(let ms=100;ms<=1000;ms+=100)tick(ms);
assert.notDeepEqual(firstPixels,lastFrame.data);
assert.deepEqual(firstPixels.slice(150*120*4),lastFrame.data.slice(150*120*4),'feet stay planted');
assert.equal(preview._skinTime,1);
const beforePause=painted;
outside=true;tick(1100);outside=false;
modalOpen=true;tick(1200);modalOpen=false;
viewer.document.hidden=true;tick(1300);viewer.document.hidden=false;
listeners.pointerdown({button:0,pointerId:2,clientX:0,clientY:0,stopPropagation(){}});
tick(1400);assert.equal(painted,beforePause);
listeners.pointermove({pointerId:2,clientX:50,clientY:10});
assert.equal(painted,beforePause+1);
const draggedYaw=preview._skinYaw;
listeners.pointerup({pointerId:2});tick(1500);
assert.equal(preview._skinTime,1,'resume without jumping');
tick(1600);assert.equal(preview._skinYaw,draggedYaw);
reduced.matches=true;tick(1700);assert.equal(preview._skinTime,null);
const still=painted;tick(1800);assert.equal(painted,still);
reduced.matches=false;tick(1900);assert(painted>still);
preview.isConnected=false;tick(2000);assert.equal(nextFrame,null);
const pose=vm.runInContext('skinIdlePose(1,true)',viewer);
assert(Math.abs(pose.cape([0,8,-2.65])[1]-pose.body([0,8,0])[1])<1e-6);
assert(pose.cape([0,24,-2.65])[2]<-2.65,'cape swings behind the body');
assert(pose.rightArm([-5.5,20,0])[0]<-5.5 && pose.leftArm([5.5,20,0])[0]>5.5);
console.log('Skin idle pose, drag, visibility and reduced motion OK');
(async()=>{
  skinState.st.accounts=[{uuid:'first',type:'ms',name:'First'},{uuid:'second',type:'ms',name:'Second'}];
  const first=vm.runInContext('loadSkins()',skinContext);
  skinState.sk.uuid='second';
  const second=vm.runInContext('loadSkins()',skinContext);
  const hash='a'.repeat(64);
  calls[2].resolve({skins:[]});calls[3].resolve({name:'Second',variant:'classic',skin_url:'',capes:[{id:'one',alias:'Example cape',url:'http://textures.minecraft.net/texture/'+hash,active:true}]});await second;
  calls[0].resolve({skins:[{id:'stale'}]});calls[1].resolve({name:'First',variant:'slim',skin_url:'',capes:[]});await first;
  assert.equal(skinState.sk.uuid,'second');assert.equal(skinState.sk.profile.name,'Second');
  assert.equal(skinState.sk.list.length,0);assert.match(skinBox.innerHTML,/Second/);
  assert.match(skinBox.innerHTML,/data-idle="profile"/);
  assert.match(skinBox.innerHTML,/class="cape-thumb"/);assert.match(skinBox.innerHTML,/data-act="cape-set"/);
  assert.match(skinBox.innerHTML,/data-cape="api\/capetexture\?hash=/);
  assert.equal(vm.runInContext("capeTextureUrl({url:'https://evil.example/texture/"+hash+"'})",skinContext),'');
  assert.match(source,/data-act="ely-login"/);
  skinState.st.accounts.push({uuid:'third',type:'ely',name:'Third'});
  skinState.st.selected='third';
  assert.equal(skinContext.skinAcc(),null);
  const oldCalls=calls.length;
  const reload=skinContext.loadSkins(true);
  for(const req of calls.slice(oldCalls))req.resolve({skins:[]});
  await reload;
  assert.equal(calls.slice(oldCalls).some(c=>c.name==='skins.profile'),false);
  assert.match(skinBox.innerHTML,/https:\/\/ely\.by\/skins/);
  assert.doesNotMatch(skinBox.innerHTML,/data-act="cape-set"/);
  skinState.st.selected='first';
  assert.equal(skinContext.skinAcc().uuid,'first');
  console.log('Skins page and account switching OK');
})().catch(err=>{console.error(err);process.exitCode=1;});

// Account avatar uses the launcher's live skin texture and renders face plus outer layer.
const avatarLoads=[],avatarDraws=[];
class AvatarImage { set src(value){this.url=value;avatarLoads.push(this)} }
const avatarElement=()=>({dataset:{skin:'api/skinurl?uuid=abc'},isConnected:true,
  classList:{add(){}},prepend(c){this.canvas=c}});
const av1=avatarElement(),av2=avatarElement();
const avatarContext={Image:AvatarImage,Date,Map,Promise,encodeURIComponent,enc:encodeURIComponent,esc:s=>String(s),
  $$:()=>[av1,av2],document:{createElement:()=>({getContext:()=>({drawImage:(...args)=>avatarDraws.push(args)})})}};
vm.createContext(avatarContext);
vm.runInContext(section('const avatarTextures =', "\ndocument.addEventListener('error'"),avatarContext);
assert.match(vm.runInContext("avatar({type:'ms',uuid:'abc',name:'Steve'})",avatarContext),/api\/skinurl\?uuid=abc/);
vm.runInContext('hydrateAvatars()',avatarContext);assert.equal(avatarLoads.length,1);
avatarLoads[0].onload();

// Loading a new page hides both stale pagers and animates the results when the response arrives.
const pages={'#br-pg-top':{innerHTML:'old'},'#br-pg-bot':{innerHTML:'old'}};
const pending=[];const redraw=[];
const browserState={br:{seq:0,page:1,total:100,loading:true,err:'',src:'modrinth',type:'mod',q:'',mc:'',loader:'',sort:'relevance',tags:new Set(),limit:20}};
const browserContext={S:browserState,$:id=>pages[id],tr:(ru,en)=>en,ic:()=>'',console,
 api:()=>new Promise(resolve=>pending.push(resolve)),drawHits:flag=>redraw.push(flag)};
vm.createContext(browserContext);
vm.runInContext(section('async function brSearch(', '\nfunction drawHits('),browserContext);
vm.runInContext('drawPager()',browserContext);assert.equal(pages['#br-pg-bot'].innerHTML,'');assert.equal(pages['#br-pg-top'].innerHTML,'');
browserState.br.loading=false;vm.runInContext('drawPager()',browserContext);assert.match(pages['#br-pg-bot'].innerHTML,/data-act="br-page"/);
const hitNodes=[0,1].map(()=>({style:{setProperty(k,v){this[k]=v}},classList:{add(v){this.value=v}}}));
const hitBox={innerHTML:'',querySelectorAll:()=>hitNodes};
const hitState={br:{hits:[{project_id:'x',title:'X',author:'A',description:'D',categories:[],downloads:1}],installed:new Set(),busy:new Set(),type:'mod',src:'curseforge',detail:null}};
const hitContext={S:hitState,$:()=>hitBox,tr:(ru,en)=>en,ic:()=>'',esc:s=>String(s??''),fmtNum:String,art:()=>'',drawPager:()=>{},console};
vm.createContext(hitContext);vm.runInContext(section('function drawHits(', '\nasync function installTo('),hitContext);
vm.runInContext('drawHits(true)',hitContext);assert.equal(hitNodes[0].classList.value,'stag');assert.equal(hitNodes[1].style['--i'],1);
(async()=>{
  await Promise.resolve();await Promise.resolve();
  assert.equal(avatarDraws.length,4);assert.deepEqual(avatarDraws.slice(0,2).map(x=>x[1]),[8,40]);
  assert.equal(av1.canvas.width,8);assert.equal(av2.canvas.height,8);
  vm.runInContext("invalidateAvatar('abc')",avatarContext);
  assert.equal(vm.runInContext('avatarTextures.size',avatarContext),0);
  const search=vm.runInContext('brSearch(false)',browserContext);
  assert.equal(browserState.br.loading,true);vm.runInContext('drawPager()',browserContext);assert.equal(pages['#br-pg-bot'].innerHTML,'');
  pending[0]({hits:[{project_id:'x'}],total:40});await search;
  assert.equal(browserState.br.loading,false);assert.equal(redraw.at(-1),true);
  vm.runInContext('drawPager()',browserContext);assert.match(pages['#br-pg-bot'].innerHTML,/data-act="br-page"/);
  console.log('Live avatar, search animations and loading pagination OK');
})().catch(err=>{console.error(err);process.exitCode=1});

// Separate feature script is bundled by the HTTP server and runs before app.js.
const featureSource=fs.readFileSync(require('node:path').join(__dirname,'features.js'),'utf8');
const extras={tr:(_,en)=>en,esc:s=>String(s??'').replaceAll('<','&lt;'),enc:encodeURIComponent,
  getItem:()=>null,fmtDur:String,matchMedia:()=>({matches:false}),iconArt:()=>'<icon>'};
vm.createContext(extras);vm.runInContext(featureSource,extras);
assert.match(extras.coverArt({cover:{type:'video/webm'}}),/<video .*muted loop/);
assert.match(extras.coverArt({cover:{type:'image/gif'}}),/<img /);
assert.equal(extras.coverArt({}),'<icon>');
assert.equal((extras.activityHTML({}).match(/<i title=/g)||[]).length,84);
assert.doesNotMatch(extras.friendRow('peer',{name:'<img>',online:true,status:'<script>'},false),/<img>|<script>/);
assert.match(extras.doctorAdvice('ram'),/memory/i);
assert.match(hitBox.innerHTML,/<article class="hit" data-act="br-open" data-pid="x">/);
assert.match(hitBox.innerHTML,/data-act="br-install"/);
assert.match(source,/\['shaders', tr\('Шейдеры','Shaders'\)\]/);
assert.match(section('function networkHTML()', 'async function loadNetwork'),/id="atl-friends"/);
const waiting=extras.friendRow('peer',{alias:'Alex',delivery:'delivered'},false);
assert.match(waiting,/Delivered/);assert.doesNotMatch(waiting,/friend-share/);
assert.match(extras.friendRow('peer',{alias:'Alex',delivery:'unreachable'},false),/friend-retry/);
assert.match(extras.friendRow('peer',{alias:'Alex',confirmed:true},false),/Offline/);
for(const mode of ['run','walk','wave','jump','crouch']){
  const pose=viewer.skinMotion(.35,false,mode);
  const a=pose.rightArm([-6,9.5,0]), b=pose.rightArm([-6,19.5,0]);
  assert(Math.abs(Math.hypot(...a.map((v,i)=>v-b[i]))-10)<.00001);
  const leg=pose.leftLeg([2,32,0]);
  assert(leg.every(Number.isFinite));
}
console.log('Friends escaping, animated covers, activity and articulated motions OK');

// Do not submit a loader belonging to the previous Minecraft release.
(async()=>{
  const fields={}, submit={}, requests=[];
  const field=id=>fields[id]??={};
  const ctx=vm.createContext({
    $:field,$$:()=>[],LOADER_NAMES:{forge:'Forge'},esc:String,tr:(ru,en)=>en,
    setTimeout:()=>0,clearTimeout:()=>{},
    api:(name,p)=>new Promise(resolve=>requests.push({name,p,resolve}))
  });
  vm.runInContext(section('function versionPicker(', '\n/* ====================== создание и импорт'),ctx);
  const finish=async (req,versions)=>{req.resolve({versions});await new Promise(setImmediate)};
  ctx.versionPicker({}, {mc:'26.4.1',loader:{type:'forge',version:'68.0.0'}}, submit);
  assert(submit.disabled);
  await finish(requests.shift(),['26.4.1','1.20.1','1.21']);
  await finish(requests.shift(),['68.0.0']);
  assert.equal(submit.readVersions().loader.version,'68.0.0');
  const mc=field('#vp-mc');
  mc.value='1.21';mc.onchange();
  mc.value='1.20.1';mc.onchange();
  assert(submit.disabled);
  assert.throws(()=>submit.readVersions());
  assert.equal(requests[1].p.mc,'1.20.1');
  await finish(requests.pop(),['47.4.29','47.4.9']);
  await finish(requests.pop(),['51.0.0']);
  assert(!submit.disabled);
  assert.equal(submit.readVersions().mc_version,'1.20.1');
  assert.equal(submit.readVersions().loader.version,'47.4.29');
  const lv=field('#vp-lv');
  lv.value='47.4.9';lv.onchange();
  assert.equal(submit.readVersions().loader.version,'47.4.9');
  console.log('Loader selection, stale responses and manual pin OK');
})().catch(err=>{console.error(err);process.exitCode=1});

// Exercise the actual handlers, including the formerly undefined share contact.
(async()=>{
  let dialog,joined;
  const ui={...extras, S:{}, locals:()=>[{key:'local:sky',name:'Sky'}],modal:cfg=>{dialog=cfg;return {isConnected:true}},
    route:()=>({name:'network'}),toast:()=>{},confirmBox:async()=>true,
    api:async(name,p)=>{if(name==='friends.profile'){assert.equal(p.friend,true);return {name:'Example',avatar:'data:image/png;base64,AAAA',banner:'data:image/png;base64,BBBB',details:{sessions:2,seconds:3600,favorite:'Sky'}}}assert.equal(name,'room.join');return {mode:'guest',code:p.code,listen_port:27654}},
    netRun:async run=>{joined=await run()}};
  vm.createContext(ui);
  vm.runInContext(featureSource,ui);
  const a=vm.runInContext("friendsData={contacts:{peer:{confirmed:true,alias:'Alex',name:'Example',online:true,share:'local:sky',room:'xyz'}}};atlActions",ui);
  const el={dataset:{id:'peer'}};
  a['friend-share'](el);
  assert.match(dialog.body,/value="local:sky" selected/);
  assert.match(dialog.foot,/data-act="share-save"/);
  await a['friend-profile'](el);
  assert.match(dialog.body,/Example/);
  assert.match(dialog.body,/src="data:image\/png;base64,AAAA"/);
  assert.match(dialog.body,/src="data:image\/png;base64,BBBB"/);
  assert.match(dialog.body,/Sky/);
  assert.doesNotMatch(extras.friendRow('peer',{name:'Alex',online:true,avatar:'https://example.test/face.png'}),/https:/);
  await a['friend-join'](el);
  assert.equal(joined.code,'xyz');
  assert.equal(joined.listen_port,27654);
  console.log('Sharing, profile and room actions OK');
})().catch(err=>{console.error(err);process.exitCode=1});
