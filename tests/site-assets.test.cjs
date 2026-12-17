"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,".."),read=p=>fs.readFileSync(path.join(root,p),"utf8");
const pages=["index.html","order.html","coach.html","faq.html","challenge.html","community.html","build.html","install.html","compete.html"];
const photos=["assets/photos/home/home-hero-blue.webp","assets/photos/fly/fly-gameplay.webp","assets/photos/mosquito/mosquito-overview.webp","assets/photos/trap/trap-gameplay.webp","assets/photos/order/trapfangun-stickers.webp","assets/photos/coach/coach-speed-side.webp","assets/photos/coach/coach-trajectory.webp","assets/photos/coach/coach-stats.webp","assets/photos/coach/coach-results-grid.webp","assets/photos/coach/coach-paused-trajectory.webp"];
const eventArt=["assets/photos/home/e-trap-world-champ-2027.webp","assets/photos/home/e-trap-player-palanga-2027-v2.webp"];
const site=pages.map(read).join("\n");
const imgRefs=[...site.matchAll(/<img\b[^>]*\bsrc="([^"]+)"[^>]*>/gi)].map(m=>m[1].split(/[?#]/)[0]);
for(const p of [...photos,...eventArt]){
 assert.ok(fs.existsSync(path.join(root,p)), "missing photo: "+p);
 assert.equal(imgRefs.filter(x=>x===p).length,1,"photo must appear in one img: "+p);
}
assert.equal(site.split("Illustrative product render; final appearance may vary.").length-1,photos.length);
assert.match(read("index.html"),/Event concept · Palanga 2027/);
assert.match(read("index.html"),/Illustrative event artwork · Palanga 2027/);
const rewrites=JSON.parse(read("vercel.json")).rewrites||[];
for(const page of pages){
 const html=read(page),nav=html.match(/<nav aria-label="Main menu">([\s\S]*?)<\/nav>/);
 assert.ok(nav,"missing primary menu: "+page);
 for(const name of ["HOME","BUY DEVICE","TFWorld","FAQ"])assert.ok(nav[1].includes(">"+name+"</a>"),page+" missing "+name);
 for(const m of html.matchAll(/\b(?:src|href)="([^"]+)"/g)){
  const raw=m[1].replace(/&amp;/g,"&");
  if(/^(?:[a-z]+:|\/\/|#|\?)/i.test(raw))continue;
  const target=new URL(raw,"https://trapfan.com/"+page).pathname;
  if(target.startsWith("/_vercel/"))continue;
  const mapped=rewrites.find(x=>x.source===target)?.destination||target;
  assert.ok(fs.existsSync(path.join(root,mapped)),page+" missing local file/route "+target);
 }
}
const order=read("order.html");
assert.match(order,/Not included:<\/strong> microSD card/);
assert.match(order,/Shipping is additional/);
console.log("PASS: product and event art, current navigation, local links and order disclosures.");
