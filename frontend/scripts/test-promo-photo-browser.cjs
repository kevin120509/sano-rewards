// Isolated Chromium smoke test: no network, no real account, no upload.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const tempRoot = path.resolve(os.tmpdir());
const temp = fs.mkdtempSync(path.join(tempRoot, 'sano-photo-test-'));
const bin = process.env.CHROME_BIN || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
async function main() { let child; let ws; try {
  const code = ts.transpileModule(fs.readFileSync(path.join(root,'src/lib/promo-photo.ts'),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText.replace(/\bexport\s+/g,'');
  const html = '<!doctype html><html><body><pre id="result">RUNNING</pre><script type="module">' + code + `
  try {
    const source=document.createElement('canvas');source.width=1800;source.height=2250;
    const ctx=source.getContext('2d');const pixels=ctx.createImageData(source.width,source.height);
    let seed=123456789;for(let i=0;i<pixels.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;pixels.data[i]=seed>>>24;pixels.data[i+1]=(seed>>>16)&255;pixels.data[i+2]=(seed>>>8)&255;pixels.data[i+3]=255;}
    ctx.putImageData(pixels,0,0);
    const original=await new Promise(resolve=>source.toBlob(resolve,'image/png'));
    const input=new File([original],'test.png',{type:'image/png'});
    const result=await optimizePromoImage(input);
    const bitmap=await createImageBitmap(result.file);
    if(input.size<=3*1024*1024 || result.file.type!=='image/webp' || result.file.size>PHOTO_TARGET_BYTES || bitmap.width>1080 || bitmap.height>1350 || Math.abs(bitmap.width/bitmap.height-0.8)>0.005 || result.file.size>=input.size)throw Error('Unexpected conversion result');
    document.getElementById('result').textContent='PASS '+JSON.stringify({input:input.size,output:result.file.size,mime:result.file.type,width:bitmap.width,height:bitmap.height});
    bitmap.close();
  }catch(error){document.getElementById('result').textContent='FAIL '+error.message;}
  <\/script></body></html>`;
  const testFile=path.join(temp,'index.html');fs.writeFileSync(testFile,html);
  const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms));
  child=spawn(bin,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-extensions','--user-data-dir='+path.join(temp,'profile'),'--remote-debugging-port=0',require('url').pathToFileURL(testFile).href],{windowsHide:true,stdio:'ignore'});
  const portFile=path.join(temp,'profile','DevToolsActivePort');
  const deadline=Date.now()+45000;
  while(!fs.existsSync(portFile)&&Date.now()<deadline)await sleep(200);
  if(!fs.existsSync(portFile))throw Error('Chrome did not start.');
  const port=fs.readFileSync(portFile,'utf8').split(/\r?\n/)[0];
  let page;
  while(!page&&Date.now()<deadline) {
    try {const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();page=tabs.find(t=>t.type==='page'&&t.url.startsWith('file:'));} catch {}
    if(!page)await sleep(200);
  }
  if(!page)throw Error('Missing test page.');
  ws=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
  let sequence=0;
  const call=(method,params={})=>new Promise((resolve,reject)=>{
    const id=++sequence; const timeout=setTimeout(()=>{ws.removeEventListener('message',onMessage);reject(Error('CDP timeout'));},5000);
    function onMessage(event){const value=JSON.parse(event.data);if(value.id!==id)return;clearTimeout(timeout);ws.removeEventListener('message',onMessage);if(value.error)reject(Error(value.error.message));else resolve(value.result);}
    ws.addEventListener('message',onMessage);ws.send(JSON.stringify({id,method,params}));
  });
  let report='RUNNING';
  while(Date.now()<deadline&&report==='RUNNING'){
    const result=await call('Runtime.evaluate',{expression:'document.getElementById("result")?.textContent||"RUNNING"',returnByValue:true});
    report=result.result.value;
    if(report==='RUNNING')await sleep(250);
  }
  if(!report.startsWith('PASS '))throw Error('Browser test failed: '+report);
  console.log(report);

} finally { if(ws) ws.close(); if(child) child.kill();
  const resolved=path.resolve(temp);
  if(resolved.startsWith(tempRoot+path.sep)&&path.basename(resolved).startsWith('sano-photo-test-')) {
    try {fs.rmSync(resolved,{recursive:true,force:true,maxRetries:3,retryDelay:100});} catch {}
  }
}

}
main().catch(error=>{console.error(error);process.exitCode=1;});
