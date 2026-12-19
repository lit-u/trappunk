const http=require('node:http'), fs=require('node:fs'),path=require('node:path'), assert=require('node:assert/strict');
const {chromium}=require('playwright'),{parse,stats,identity,score}=require('../assets/training-import.js');
const root=path.resolve(__dirname,'..'),server=http.createServer((req,res)=>{
 let f=path.join(root,req.url.split('?')[0]==='/me'?'result.html':req.url.split('?')[0]);
 if(!fs.existsSync(f)){res.writeHead(404);res.end();return}
 res.setHeader('content-type',f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(f));
});
const row={outcomes:[...Array(20).fill(1),2,3,3,3,3]};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('trapfan-participant-recovery-v1','a'.repeat(64)));
 const p={id:'TF-100001',name:'TEST ALPHA',card:{age:null,city:'',gunSerial:null},settings:{handle:'test-alpha',skin:'play',avatar:'silhouette',isPublic:false},history:[{h:2,c:2,program:6,score:21,end:1796317200,outcomes:row.outcomes}],best:[{h:2,c:2,program:6,score:21,series:1}]};
 await page.route('**/api/result-receipt',r=>r.fulfill({json:{profile:p}}));const data=new Map();
 await page.route('**/api/training-profile',r=>{const b=r.request().postDataJSON();let added=0;if(b.action==='import')for(const x of b.rows){const key=identity(x);if(!data.has(key)){data.set(key,x);added++}}const raw=[...data.values()];return r.fulfill({json:{rows:raw.map(x=>({...x,score:score(x)})),stats:stats(raw),isPublic:false,inserted:added}})});
 await page.goto('http://127.0.0.1:'+server.address().port+'/me');await page.locator('#tab-charts').waitFor();assert.equal(await page.locator('#tab-training,#panel-training,#training-file').count(),0);
 assert.equal(await page.locator('#history .series-target').count(),25);
 const before=await page.locator('#badges').innerText();
 await page.locator('#tab-charts').click();await page.locator('#panel-charts').waitFor({state:'visible'});assert.equal(await page.locator('#my-chart-overview tbody tr').count(),6);
 for(const width of [320,390,680]){await page.setViewportSize({width,height:900});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
 await page.locator('#tab-events').click();await page.locator('#panel-events').waitFor({state:'visible'});
 assert.equal(data.size,0);
 await page.locator('#tab-achievements').click();assert.equal(await page.locator('#badges').innerText(),before);await page.locator('#tab-profile').click();assert.equal(await page.locator('#card-name').inputValue(),'TEST ALPHA');
 assert.deepEqual(errors,[]);console.log('Chromium: new profile tabs, TRAINING removed, original 25 targets, CHARTS/EVENTS, no overflow 320/390/680px, QR unchanged PASS');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
