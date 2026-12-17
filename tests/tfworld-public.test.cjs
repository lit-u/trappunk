"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
test("TFWorld keeps default public map and explicit demo separate",()=>{
 const html=read("challenge.html"),forest=read("assets/challenge.js"),map=read("assets/challenge-map.js"),world=read("assets/challenge-world.js");
 for(const [name,src] of Object.entries({forest,map,world}))assert.doesNotThrow(()=>new vm.Script(src,{filename:name+".js"}));
 assert.match(html,/id="explorer"[^>]*hidden/);
 assert.match(html,/id="world-demo-banner"[^>]*hidden/);
 assert.match(html,/id="world-open-demo"[^>]*demo=1/);
 assert.match(html,/id="world-club-search-field"[^>]*hidden/);
 assert.match(html,/id="competition-challenges" hidden/);
 assert.match(forest,/window\.tfWorldDemo = demo/);
 assert.match(forest,/if \(demo\) render\(\)/);
 assert.match(map,/if \(!window\.tfWorldDemo\)/);
 assert.match(world,/if\(!demo\)/);
 assert.ok(world.indexOf("showComp(\"challenges\");show(")<world.indexOf("const clubs=["));
 assert.doesNotMatch(world,/href="\/records\.html/);
});
test("restored Quick Tips and all shared navigation",()=>{
 const faq=read("faq.html");
 for(const id of ["quick-tip-startup-en","quick-tip-difficulty-en","quick-tip-sd-export-en","quick-tip-offline-qr-en","quick-tip-eye-dominance-en","quick-tip-startup-lt","quick-tip-difficulty-lt","quick-tip-sd-export-lt","quick-tip-offline-qr-lt","quick-tip-eye-dominance-lt"]) assert.ok(faq.includes('id="'+id+'"'),id);
 for(const p of ["index.html","build.html","challenge.html","coach.html","community.html","compete.html","faq.html","install.html","order.html"]) assert.match(read(p),/<a href="challenge\.html"[^>]*>TFWorld<\/a>/,p);
 const home=read("index.html"); assert.match(home,/href="\/me\?lang=en"/);assert.match(home,/href="\/me\?lang=lt"/);
});
