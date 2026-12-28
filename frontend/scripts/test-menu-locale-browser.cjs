// Local visual/interaction regression: all API calls use isolated fictional fixture, never production.
const fs=require('fs'),path=require('path'),os=require('os'),assert=require('assert/strict'),{spawn}=require('child_process');
const root=path.resolve(__dirname,'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'sano-admin-test-'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fixture=`const scenario=new URLSearchParams(location.search).get('scenario')||sessionStorage.getItem('scenario')||'existing';
if(new URLSearchParams(location.search).has('scenario'))sessionStorage.setItem('scenario',scenario);
let hasPassword=true;
let dismissed=scenario==='dismissed';
let hasCard=scenario!=='new';
let registered=0;
let profile={id:'fixture-google',email:'person@example.invalid',full_name:'Persona ficticia',phone:hasCard?'9990000000':null};
const group={id:'g',name:'Familia Sano Bistro',prefix:'C',theme:'classic',benefit:null,primary_color:'#2F7A22',accent_color:'#eee',welcome_message:null};
const card={code:'C-1234',full_name:'Persona ficticia',status:'active',group,tier:{code:'consentido',name:'Familia',expires_at:null},visits_count:2,visits_goal:7,period_ends_at:null,rewards_ready:[],recent_visits:[],card_visits:[],journey_status:'open',coupons:[],promotions:[]};
export const VAPID_PUBLIC_KEY='';
export const api={getSession:async()=>({userId:'fixture-google',email:profile.email,provider:scenario==='otp'?'email':'google',passwordPromptDismissed:dismissed}),onAuthChange:()=>()=>{},myRole:async()=>scenario==='admin'?'owner':null,adminDashboard:async()=>({groups:[],coupons:{drink:{},bakery:{},coldfoam:{}}}),adminReviewList:async()=>[],getProfile:async()=>({...profile}),myCard:async()=>hasCard?card:null,myPasswordStatus:async()=>hasPassword,updateProfile:async(p)=>{profile={...profile,...p}},registerCustomer:async()=>{registered++;hasCard=true;sessionStorage.setItem('registrations',String(registered))},dismissPasswordPrompt:async()=>{dismissed=true;sessionStorage.setItem('dismissed','1')},updatePassword:async()=>{hasPassword=true;sessionStorage.setItem('passwordSaved','1')}};`;
(async()=>{let server,child,ws;try{
const {createServer}=await import('vite');server=await createServer({root,configFile:false,server:{host:'127.0.0.1',port:0,strictPort:false},plugins:[{name:'isolated-admin-fixture',enforce:'pre',resolveId(source){if(source==='../data'||source==='../../data'||source==='./data')return '\0admin-fixture';},load(id){if(id==='\0admin-fixture')return fixture;}}],esbuild:{jsx:'automatic'}});await server.listen();const base='http://127.0.0.1:'+server.httpServer.address().port;
child=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-extensions','--user-data-dir='+path.join(tmp,'profile'),'--remote-debugging-port=0','about:blank'],{windowsHide:true,stdio:'ignore'});
const f=path.join(tmp,'profile','DevToolsActivePort');for(let i=0;i<150&&!fs.existsSync(f);i++)await sleep(200);assert.ok(fs.existsSync(f));const port=fs.readFileSync(f,'utf8').split(/\r?\n/)[0];const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
let id=0;const call=(method,params={})=>new Promise((r,j)=>{const n=++id;const t=setTimeout(()=>{ws.removeEventListener('message',fn);j(Error(method+' timeout'));},10000);function fn(e){const a=JSON.parse(e.data);if(a.id!==n)return;clearTimeout(t);ws.removeEventListener('message',fn);a.error?j(Error(a.error.message)):r(a.result);}ws.addEventListener('message',fn);ws.send(JSON.stringify({id:n,method,params}));});
const ev=async expression=>(await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})).result.value;
await call('Network.enable');await call('Network.setBlockedURLs',{urls:['https://*']});await call('Page.enable');
async function wait(selector){for(let i=0;i<160;i++){if(await ev('Boolean(document.querySelector('+JSON.stringify(selector)+'))'))return;await sleep(200);}throw Error('Missing '+selector);}
async function page(route,selector){await call('Page.navigate',{url:base+route});await wait(selector);await sleep(350);}
async function check(name){const r=await ev(`({width:innerWidth,doc:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('.sp button,.sp .chip,.sp .btn')].filter(e=>e.getBoundingClientRect().width>0&&e.scrollWidth>e.clientWidth+3).map(e=>e.textContent?.trim()).slice(0,6)})`);assert.ok(r.doc<=r.width+2,name+' document overflow '+JSON.stringify(r));assert.deepEqual(r.overflow,[],name+' buttons overflow');}
async function setSearch(value){await ev("(()=>{let e=document.querySelector('input[type=search]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(value)+");e.dispatchEvent(new Event('input',{bubbles:true}));})()");}
async function lang(code){await ev("document.querySelector('.appbar .language-trigger').click()");await wait('.language-options');await ev("document.querySelector('.language-options button[lang="+code+"]').click()");for(let i=0;i<30;i++){if(await ev('document.documentElement.lang')===(code==='en'?'en-US':'es-MX'))return;await sleep(100);}throw Error('language did not change');}
for(const width of [320,390,768,1440]){
 await call('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width<900});
 await page('/menu?scenario=password','.menu-category');
 assert.equal(await ev("document.querySelectorAll('.menu-item').length"),112);
 assert.ok(await ev("document.body.innerText.includes('Bowl de fruta')"));
 const original=await ev("[...document.querySelectorAll('.menu-item b')].map(x=>x.textContent)");
 await lang('en');assert.equal(await ev('document.documentElement.lang'),'en-US');
 assert.ok(await ev("document.body.innerText.includes('Start your day')"));
 assert.ok(await ev("document.body.innerText.includes('Fruit bowl')"));
 assert.ok(await ev("document.body.innerText.includes('Avocado toast')"));
 assert.deepEqual(await ev("[...document.querySelectorAll('.menu-item b')].map(x=>x.textContent)"),original);
 assert.equal(await ev('document.documentElement.scrollWidth <= innerWidth+2'),true);
 await setSearch('avocado toast');await sleep(100);assert.ok(await ev("document.querySelectorAll('.menu-category').length>0 && document.body.innerText.includes('Avocado toast')"));
 assert.ok(await ev("document.querySelectorAll('.menu-category').length<10"));
 await setSearch('');await ev("(()=>{const e=document.querySelector('select');e.value='Inicia tu día';e.dispatchEvent(new Event('change',{bubbles:true}));})()");
 assert.equal(await ev("document.querySelector('select').selectedOptions[0].textContent"),'Start your day');
 assert.equal(await ev("document.querySelectorAll('.menu-category').length"),1);
 await lang('es');assert.equal(await ev("document.querySelector('select').value"),'Inicia tu día');
 assert.equal(await ev("document.querySelector('select').selectedOptions[0].textContent"),'Inicia tu día');
 assert.ok(await ev("document.body.innerText.includes('Bowl de fruta')"));
 assert.equal(await ev('document.documentElement.scrollWidth <= innerWidth+2'),true);
 console.log('PASS '+width+'px: translated product names, search, original category values, prices, ES/EN, no horizontal overflow');
}
}finally{if(ws)ws.close();if(child)child.kill();if(server)await server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});