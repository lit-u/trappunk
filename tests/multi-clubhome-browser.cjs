// Mock HTTP with two independent browser contexts; actual profile and CLUBHOME UI.
const {chromium}=require("playwright"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const origin="https://preview.example",ownerToken="a".repeat(64),memberToken="b".repeat(64),clubId="aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",teamId="aaaaaaaa-bbbb-cccc-dddd-000000000001";
const profile=(owner)=>({id:owner?"TF-100000":"TF-100001",name:owner?"QA OWNER":"QA MEMBER",restrictedPilot:true,...(!owner?{clubMemberPilot:true}:{}),card:{city:"",age:null,ageGroup:"22+",gunSerial:null,gender:null,country:null,countryPublic:false},settings:{handle:owner?"qa-owner":"qa-member",isPublic:false,skin:"play",avatar:"silhouette"},handleChangesRemaining:3,best:[],history:[]});
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
try{for(const [lang,width] of [["lt",1440],["en",320]]){
 let joined=true,team=null,posts=[],errors=[],calls=[];
 const club={name:"QA Club",city:"Test City",country:"LT",emblem:"bolt",theme:"sunset",mySeries:0};
 const roster=owner=>[{self:owner,handle:"qa-owner",avatar:"silhouette",state:"accepted"},...(joined?[{self:!owner,handle:"qa-member",avatar:"robot",state:"accepted",...(owner?{memberId:2}:{})}]:[])];
 const teamView=owner=>team?[{...team,membership:owner?team.ownerState:team.memberState,members:[...(team.ownerState?[{self:owner,handle:"qa-owner",state:team.ownerState}]:[]),...(team.memberState?[{self:!owner,handle:"qa-member",state:team.memberState}]:[])]}]:[];
 const load=owner=>({canCreate:false,clubs:owner||joined?[{...club,id:clubId,owner,membership:"accepted",members:roster(owner),teams:teamView(owner)}]:[]});
 const life=owner=>({owner,moderation:true,rights:{chat:true,events:true,pm:false},posts:posts.map(p=>({...p,self:p.sender===owner})),events:[],honors:[],birthdays:[],perfect:[],prefs:{share:false,birthday:""}});
 async function context(owner){
  const ctx=await browser.newContext({viewport:{width,height:900}});await ctx.addInitScript(t=>localStorage.setItem("trapfan-participant-recovery-v1",t),owner?ownerToken:memberToken);
  await ctx.route(origin+"/**",async route=>{const req=route.request(),p=new URL(req.url()).pathname,send=(d,status=200)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify(d)});
   if(p.startsWith("/api/")){const b=req.method()==="POST"?req.postDataJSON():null;
    if(p==="/api/result-receipt"&&b)return send({profile:profile(owner)});
    if(p==="/api/owner-club")return send(b?{club:{...club,members:joined?2:1},canCreate:false}:{enabled:true});
    if(p==="/api/club-access")return send(b?{listed:false,pending:0}:{enabled:true});
    if(p==="/api/club-membership"&&b){assert.equal(b.recoveryToken,owner?ownerToken:memberToken);calls.push([owner,b.action]);if(b.action==="remove"){assert(owner);assert.equal(b.memberId,2);joined=false;team=null;}return send(load(owner));}
    if(p==="/api/clubhome"){if(!b)return send({enabled:true,multi:true});assert.equal(b.recoveryToken,owner?ownerToken:memberToken);if(!owner){assert.equal(b.clubId,clubId);if(!joined)return send({error:"forbidden"},403);}calls.push([owner,b.action]);
     if(b.action==="createTeam"){assert(owner);team={id:teamId,name:b.name,format:b.format,size:2,emblem:b.emblem,theme:b.theme,state:"draft",ready:0,charts:false};}
     if(b.action==="inviteTeam"){assert(owner);if(b.self)team.ownerState="invited";else{assert.equal(b.handle,"qa-member");team.memberState="invited";}}
     if(b.action==="respondTeam"){if(owner)team.ownerState="accepted";else team.memberState="accepted";team.ready=[team.ownerState,team.memberState].filter(s=>s==="accepted").length;team.state=team.ready===2?"active":"draft";}
     if(b.action==="lifeLoad")return send(life(owner));
     if(b.action==="post"){posts.push({id:"post",kind:b.kind,text:b.text,handle:owner?"qa-owner":"qa-member",sender:owner});return send(life(owner));}
     return send(load(owner));
    }
    return send({enabled:false});
   }
   const f=path.join(__dirname,"..",p==="/me"?"result.html":p);if(!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404,body:""});
   return route.fulfill({path:f,contentType:{".js":"application/javascript",".html":"text/html",".css":"text/css",".json":"application/json",".webp":"image/webp",".svg":"image/svg+xml"}[path.extname(f)]||"application/octet-stream"});
  });const page=await ctx.newPage();page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());await page.goto(origin+"/me?lang="+lang);await page.locator("#tab-club").click();return {ctx,page};
 }
 const o=await context(true),m=await context(false),oh=o.page.locator("#owner-club-home"),mh=m.page.locator("#member-club-list");
 const L=(a,b)=>lang==="lt"?a:b;
 await oh.locator(".roster").waitFor();await mh.locator(".roster").waitFor();assert.equal(await oh.locator(".member").count(),2);assert.equal(await mh.locator(".member").count(),2);assert.equal(await mh.getByRole("button",{name:L("+ Komanda","+ Team"),exact:true}).count(),0);
 await oh.getByRole("button",{name:L("+ Komanda","+ Team"),exact:true}).click();await oh.locator("#editor input[name=name]").fill("QA Team");await oh.locator("#editor #save").click();await oh.locator(".team h4").filter({hasText:"QA Team"}).waitFor();
 await oh.getByRole("button",{name:L("+ Aš","+ Me"),exact:true}).click();await oh.getByRole("button",{name:L("Prisijungti","Join"),exact:true}).click();
 await oh.getByRole("button",{name:L("+ Narys","+ Member"),exact:true}).click();await oh.locator("#editor select[name=handle]").selectOption("qa-member");await oh.locator("#editor #save").click();
 await mh.getByRole("button",{name:L("Atnaujinti","Refresh"),exact:true}).click();await mh.getByRole("button",{name:L("Prisijungti","Join"),exact:true}).click();await mh.locator(".format").filter({hasText:"2/2"}).waitFor();
 await mh.locator("[data-tab=chat]").click();await mh.locator(".life-form textarea").fill("QA shared chat");await mh.locator(".life-form button[type=submit]").click();await mh.locator(".life-post").filter({hasText:"QA shared chat"}).waitFor();
 await oh.locator("[data-tab=chat]").click();await oh.locator(".life-post").filter({hasText:"QA shared chat"}).waitFor();
 await oh.getByRole("button",{name:L("Pašalinti","Remove"),exact:true}).click();await oh.locator(".roster .member").filter({hasText:"@qa-member"}).waitFor({state:"detached"});
 await mh.getByRole("button",{name:L("Atnaujinti","Refresh"),exact:true}).click();await mh.locator(".roster").waitFor({state:"detached"});assert.equal(new URL(m.page.url()).pathname,"/me");assert.deepEqual(errors,[]);
 assert(calls.some(([o,a])=>!o&&a==="respondTeam"));assert(calls.some(([o,a])=>o&&a==="remove"));await o.ctx.close();await m.ctx.close();
}console.log("PASS multi-member MY CLUB LT/EN, independent contexts, invitation, acceptance, chat, removal, stale access denied");}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
