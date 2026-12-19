// Run with Playwright/Chromium installed. Mock APIs; real profile and embedded UI.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const origin='https://preview.example',token='a'.repeat(64),clubId='aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const profile={id:'TF-100000',name:'BENINO',restrictedPilot:true,card:{city:'',age:null,gunSerial:null,gender:null,country:null,countryPublic:false},settings:{handle:null,isPublic:false,skin:'play',avatar:'silhouette'},handleChangesRemaining:3,best:[],history:Array.from({length:10},(_,i)=>({h:1,c:2,program:1,first:18+i%4,second:1,score:19+i%4,end:1796100000+i*3600,outcomes:[...Array(19+i%4).fill(1),...Array(6-i%4).fill(3)]}))};
const club={name:'Test Club',city:'Šventoji',country:'LT',emblem:'bolt',theme:'sunset',members:1,mySeries:32};
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{for(const lang of ['lt','en'])for(const width of [320,1440]){
  const context=await browser.newContext({viewport:{width,height:900}}),errors=[],calls=[],teams=[];let photo=null,photoSaves=0,events=[];const edits=[];const current={...club};
  await context.addInitScript(t=>localStorage.setItem('trapfan-participant-recovery-v1',t),token);
  await context.route(origin+'/**',async route=>{
   const req=route.request(),p=new URL(req.url()).pathname,send=(d,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(d)});
   if(p.startsWith('/api/')){const b=req.method()==='POST'?req.postDataJSON():null;
    if(p==='/api/result-receipt'&&b)return send({profile});
    if(p==='/api/owner-club'){if(b?.action==='edit'){edits.push(b);Object.assign(current,{name:b.name,theme:b.theme,emblem:b.emblem});}return send(b?{club:current,canCreate:false}:{enabled:true});}
    if(p==='/api/club-avatar'){if(!b)return send({enabled:true});if(b.action==='save'){photo=b.image;photoSaves++;}if(b.action==='remove')photo=null;return send({image:photo});}
    if(p==='/api/clubhome'){if(!b)return send({enabled:true});assert.equal(b.recoveryToken,token);calls.push(b.action);
     if(b.action==='createTeam')teams.push({id:'aaaaaaaa-bbbb-cccc-dddd-000000000001',name:b.name,format:b.format,size:2,emblem:b.emblem,theme:b.theme,state:'draft',ready:0,charts:false});
     if(b.action==='calendarAdd')events.push({id:'aaaaaaaa-bbbb-cccc-dddd-000000000009',title:b.title,kind:b.kind,occurrence:b.date,response:null});
     if(b.action==='rsvp')events[0].response=b.response;
     if(['lifeLoad','calendarAdd','rsvp'].includes(b.action))return send({owner:true,rights:{chat:true,events:true,pm:false},posts:[],events,honors:[],birthdays:[],perfect:[],prefs:{share:false,birthday:''}});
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
  await page.locator('#owner-club-open').click();
  await page.locator('#club-avatar-editor').waitFor({state:'visible'});
  assert.equal(await page.locator('#owner-club-emblems button').count(),13); // 12 new + currently saved legacy emblem
  assert.equal(await page.locator('#owner-club-themes button').count(),7);
  for(const key of ['alien','stone','chili','skull','tooth','cockroach','mushroom','shrimp','ufo','lobster','underpants','troll'])assert.equal(await page.locator('#owner-club-emblems [data-value='+key+']').count(),1);
  await page.locator('#owner-club-emblems [data-value=troll]').click();assert.equal(await page.locator('#owner-club-emblems button').count(),12);
  await page.locator('#owner-club-themes [data-value=lime]').click();
  assert.equal(await page.locator('#club-avatar-preview').getAttribute('data-theme'),'lime');assert.equal(await page.locator('#club-avatar-preview-fallback').innerText(),'🧌');
  const bytes=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=180;c.height=100;const ctx=c.getContext('2d');ctx.fillStyle='red';ctx.fillRect(0,0,180,100);ctx.fillStyle='blue';ctx.fillRect(40,0,100,100);return c.toDataURL('image/png').split(',')[1];});
  await page.locator('#club-avatar-file').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(bytes,'base64')});
  await page.locator('#club-avatar-preview-canvas').waitFor({state:'visible'});
  assert.equal(await page.locator('#club-avatar-canvas').isVisible(),false);assert.equal(photoSaves,0);
  assert.equal(await page.locator('#club-avatar-preview-canvas').evaluate(c=>c.width===c.height&&c.width===100),true);
  const a=await page.locator('#club-avatar-file').boundingBox(),b=await page.locator('#club-avatar-preview').boundingBox();assert(b.x>a.x&&Math.abs(a.y-b.y)<25);
  await page.locator('#club-avatar-save').click();await page.locator('#club-avatar-canvas').waitFor({state:'visible'});assert.equal(photoSaves,1);assert(photo.length<=53336);
  await page.locator('#owner-club-save').click();await page.locator('#owner-club-form').waitFor({state:'hidden'});assert.equal(edits.length,1);assert.equal(edits[0].theme,'lime');assert.equal(edits[0].emblem,'troll');
  assert.equal(await page.locator('#owner-club-card .owner-club-display').getAttribute('data-theme'),'lime');
  await page.locator('#owner-club-open').click();await page.locator('#club-avatar-preview-canvas').waitFor({state:'visible'});assert.equal(photoSaves,1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  assert.deepEqual(await page.locator('#profile-tabs button:not([hidden])').evaluateAll(es=>es.map(e=>e.id)),['tab-achievements','tab-club','tab-charts','tab-events','tab-profile']);
  assert.equal(await page.locator('#tab-training,#panel-training,#training-file').count(),0);
  await page.locator('#tab-charts').click();await page.locator('#panel-charts').waitFor();
  const pro=page.locator('#my-chart-overview tbody tr').filter({hasText:'PRO'});assert.deepEqual(await pro.locator('td').allTextContents(),['PRO','164/200','164/200','10']);
  await page.locator('#tab-events').click();const calendar=page.locator('#profile-event-calendars');await calendar.locator('.life-form').waitFor();
  await calendar.locator('input[name=title]').fill('QA Match');await calendar.locator('input[name=date]').fill('2027-01-09');await calendar.locator('select[name=kind]').selectOption('match');await calendar.locator('.life-form button[type=submit]').click();
  await calendar.locator('.life-event').filter({hasText:'QA Match'}).waitFor();
  await calendar.getByRole('button',{name:lang==='lt'?'Dalyvausiu':'Going',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.profile-calendar-host')?.shadowRoot?.querySelector('.life-event button[aria-pressed=true]'));
  await page.locator('#tab-achievements').click();assert.equal(await page.locator('.profile-calendar-host').count(),0);
  await page.locator('#tab-events').click();await calendar.locator('.life-event').filter({hasText:'QA Match'}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  await context.close();
 }console.log('PASS profile navigation LT/EN 320/1440, real QR overview, training removed, club calendar create/RSVP/reopen, club editor regression');}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
