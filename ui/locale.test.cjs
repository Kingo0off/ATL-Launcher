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
const listeners={};let painted=0;
const drawing={clearRect(){},save(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},clip(){},setTransform(){},translate(){},scale(){},drawImage(){painted++},restore(){}};
const canvas={dataset:{skin:'sample.png',variant:'classic',k:'5'},width:0,height:0,classList:{add(){},remove(){}},
  getContext:()=>drawing,addEventListener:(name,fn)=>{listeners[name]=fn},setPointerCapture(){}};
class FakeImage { constructor(){this.naturalHeight=64} set src(value){this.onload()} }
const viewer={Image:FakeImage,document:{},tr:(ru,en)=>en,$$:()=>[canvas],console};vm.createContext(viewer);
vm.runInContext(section('/* Minecraft skin viewer:', '\nfunction skinAcc()'),viewer);
assert.equal(vm.runInContext('skin3dFaces(false,true).length',viewer),72);
assert.equal(vm.runInContext('skin3dFaces(false,false).length',viewer),42);
assert.equal(vm.runInContext('skin3dFaces(true,true).filter(f=>f.outer).length',viewer),36);
assert.equal(vm.runInContext("skin3dFaces(false,false).every(f=>f.uv[1]+f.uv[3]<=32)",viewer),true);
assert.equal(vm.runInContext("skin3dFaces(true,true).find(f=>f.name==='front'&&f.uv[0]===44&&f.uv[1]===20).uv[2]",viewer),3);
assert.equal(vm.runInContext("skin3dFaces(false,true).find(f=>f.name==='front'&&f.uv[0]===44&&f.uv[1]===20).uv[2]",viewer),4);
assert(vm.runInContext('skin3dRotate([0,0,-1],Math.PI,0)[2]',viewer)>.99);
vm.runInContext('hydrateSkins()',viewer);assert(painted>0);assert.equal(canvas.width,120);assert.equal(canvas.height,180);
const oldPainted=painted;listeners.pointerdown({button:0,pointerId:1,clientX:10,clientY:10,stopPropagation(){}});
listeners.pointermove({pointerId:1,clientX:30,clientY:15});assert(painted>oldPainted);assert(canvas._skinYaw>.38);
listeners.pointerup({pointerId:1});assert.equal(canvas._skinDrag,null);
(async()=>{
  skinState.st.accounts=[{uuid:'first',type:'ms',name:'First'},{uuid:'second',type:'ms',name:'Second'}];
  const first=vm.runInContext('loadSkins()',skinContext);
  skinState.sk.uuid='second';
  const second=vm.runInContext('loadSkins()',skinContext);
  calls[2].resolve({skins:[]});calls[3].resolve({name:'Second',variant:'classic',skin_url:'',capes:[]});await second;
  calls[0].resolve({skins:[{id:'stale'}]});calls[1].resolve({name:'First',variant:'slim',skin_url:'',capes:[]});await first;
  assert.equal(skinState.sk.uuid,'second');assert.equal(skinState.sk.profile.name,'Second');
  assert.equal(skinState.sk.list.length,0);assert.match(skinBox.innerHTML,/Second/);
  console.log('Skins page and account switching OK');
})().catch(err=>{console.error(err);process.exitCode=1;});
