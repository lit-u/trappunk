"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,".."),read=p=>fs.readFileSync(path.join(root,p),"utf8");
const pages=["build.html","challenge.html","coach.html","community.html","compete.html","faq.html","index.html","install.html","order.html","docs/coach-storage.html","docs/external-fire.html","docs/index.html","docs/lt.html","docs/product.html","docs/results-qr.html","docs/tf-compete.html","docs/tfgun.html","docs/trap-history-lt.html","docs/trap-history.html","docs/troubleshooting.html","privacy.html","register.html"];
test("every website page has exactly one profile entry in the header, except the profile itself",()=>{
 for(const page of pages){const header=read(page).match(/<header\b[\s\S]*?<\/header>/i)?.[0];assert.ok(header,page);const links=[...header.matchAll(/<a\b[^>]*href="\/me(?:\?lang=(?:en|lt))?"[^>]*>[^<]*<\/a>/g)];assert.equal(links.length,1,page);assert.match(links[0][0],/PROFILES|PROFILIAI/,page);}
 assert.doesNotMatch(read("result.html").match(/<header\b[\s\S]*?<\/header>/i)[0],/href="\/me/);
 assert.equal(JSON.parse(read("vercel.json")).rewrites.find(r=>r.source==="/me").destination,"/result.html");
});
test("localized navigation carries profile locale without public enrollment",()=>{
 assert.match(read("assets/i18n.js"),/target\.pathname === "\/me"/);
 assert.match(read("assets/i18n-lt.js"),/"PROFILES": "PROFILIAI"/);
 assert.match(read("register.js"),/myProfile:"PROFILES"/);
 assert.match(read("register.js"),/myProfile:"PROFILIAI"/);
 assert.match(read("assets/sales-config.js"),/enabled:\s*false/);
});
