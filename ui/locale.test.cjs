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
for(let y=1;y<17;y++)for(let x=12;x<22;x++)capePixels.data.set([10,230,30,255],(y*64+x)*4);
const capeImg={naturalWidth:64,naturalHeight:32};viewer.capeImg=capeImg;viewer.capePixels=capePixels;
vm.runInContext('skin3dPixelCache.set(capeImg,capePixels)',viewer);canvas._capeImage=capeImg;
vm.runInContext("drawSkin(argumentsCanvas,argumentsImage,false,5)",viewer);
let green=0;for(let i=0;i<lastFrame.data.length;i+=4)if(lastFrame.data[i+1]>200&&lastFrame.data[i]<50)green++;
assert(green>50,'active cape texture should be visible from behind');canvas._capeImage=null;
canvas._skinYaw=.38;canvas._skinPitch=-.12;
const oldPainted=painted;listeners.pointerdown({button:0,pointerId:1,clientX:10,clientY:10,stopPropagation(){}});
listeners.pointermove({pointerId:1,clientX:30,clientY:5});assert(painted>oldPainted);assert(canvas._skinYaw>.38);assert(canvas._skinPitch>-.12,'dragging up must invert the previous pitch direction');
listeners.pointerup({pointerId:1});assert.equal(canvas._skinDrag,null);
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
  assert.match(skinBox.innerHTML,/class="cape-thumb"/);assert.match(skinBox.innerHTML,/data-act="cape-set"/);
  assert.match(skinBox.innerHTML,/data-cape="api\/capetexture\?hash=/);
  assert.equal(vm.runInContext("capeTextureUrl({url:'https://evil.example/texture/"+hash+"'})",skinContext),'');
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
