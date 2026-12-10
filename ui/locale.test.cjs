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
