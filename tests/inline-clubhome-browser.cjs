// Run with Playwright/Chromium installed. Mock APIs; real profile and embedded UI.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const origin='https://preview.example',token='a'.repeat(64),clubId='aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const profile={id:'TF-100000',name:'BENINO',restrictedPilot:true,card:{city:'',age:null,gunSerial:null,gender:null,country:null,countryPublic:false},settings:{handle:null,isPublic:false,skin:'play',avatar:'silhouette'},handleChangesRemaining:3,best:[],history:[]};
const club={name:'Test Club',city:'Šventoji',country:'LT',emblem:'bolt',theme:'sunset',members:1,mySeries:32};
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{for(const lang of ['lt','en'])for(const width of [320,1440]){
  const context=await browser.newContext({viewport:{width,height:900}}),errors=[],calls=[],teams=[];
  await context.addInitScript(t=>localStorage.setItem('trapfan-participant-recovery-v1',t),token);
  await context.route(origin+'/**',async route=>{
   const req=route.request(),p=new URL(req.url()).pathname,send=(d,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(d)});
   if(p.startsWith('/api/')){const b=req.method()==='POST'?req.postDataJSON():null;
    if(p==='/api/result-receipt'&&b)return send({profile});
    if(p==='/api/owner-club')return send(b?{club,canCreate:false}:{enabled:true});
    if(p==='/api/clubhome'){if(!b)return send({enabled:true});assert.equal(b.recoveryToken,token);calls.push(b.action);
     if(b.action==='createTeam')teams.push({id:'aaaaaaaa-bbbb-cccc-dddd-000000000001',name:b.name,format:b.format,size:2,emblem:b.emblem,theme:b.theme,state:'draft',ready:0,charts:false});
     if(b.action==='lifeLoad')return send({owner:true,rights:{chat:true,events:true,pm:false},posts:[],events:[],honors:[],birthdays:[],perfect:[],prefs:{share:false,birthday:''}});
     return send({canCreate:false,clubs:[{...club,id:clubId,owner:true,membership:'accepted',members:[{id:'self',self:true,handle:'benino',avatar:'silhouette',state:'accepted'}],teams}]});
    }
    return send({enabled:false});
   }
   const f=path.join(__dirname,'..',p==='/me'?'result.html':p);
   if(!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404,body:''});
   return route.fulfill({path:f,contentType:{'.js':'application/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml'}[path.extname(f)]||'application/octet-stream'});
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/me?lang='+lang);await page.locator('#tab-club').click();const home=page.locator('#owner-club-home');
  await home.locator('.roster').waitFor({state:'visible'});assert.equal(await home.locator('.member').count(),1);assert.equal(await home.locator('.club-head').count(),0);assert.equal(await page.locator('#clubhome-demo').count(),0);
  assert.equal(await home.locator('.life-nav button').count(),2);assert.equal(await page.locator('#owner-club-card strong').innerText(),club.name);
  await home.getByRole('button',{name:lang==='lt'?'+ Komanda':'+ Team',exact:true}).click();await home.locator('#editor input[name=name]').fill('Test Team');await home.locator('#editor #save').click();await home.locator('.team h4').filter({hasText:'Test Team'}).waitFor();
  await home.locator('[data-tab=chat]').click();await home.locator('.life-body').waitFor({state:'visible'});await page.waitForFunction(()=>document.querySelector('#owner-club-home')?.shadowRoot?.querySelector('.life-form'));
  assert(calls.includes('load'));assert(calls.includes('createTeam'));assert(calls.includes('lifeLoad'));assert.equal(new URL(page.url()).pathname,'/me');assert(await page.locator('#owner-club-open').isVisible());assert.deepEqual(errors,[]);
  await page.locator('#tab-achievements').click();assert(!(await home.isVisible()));await page.locator('#tab-club').click();assert(await home.locator('.team h4').filter({hasText:'Test Team'}).isVisible());
  await context.close();
 }console.log('PASS inline CLUBHOME LT/EN 320/1440, teams, chat, tab switch, no navigation');}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
