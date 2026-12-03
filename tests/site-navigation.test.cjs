const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const read=name=>fs.readFileSync(path.join(__dirname,"..",name),"utf8");
const pages=["build.html","challenge.html","coach.html","community.html","compete.html","docs/coach-storage.html","docs/index.html","docs/external-fire.html","docs/lt.html","docs/product.html","docs/results-qr.html","docs/tf-compete.html","docs/tfgun.html","docs/trap-history-lt.html","docs/trap-history.html","docs/troubleshooting.html","faq.html","index.html","install.html","order.html"];
test("all 20 main pages retain Customer menu and share profile navigation and contact",()=>{
  for(const name of pages){
    const html=read(name),nav=html.match(/<nav aria-label="Main menu">([\s\S]*?)<\/nav>/)[1];
    const expected=name==="docs/lt.html"||name==="docs/trap-history-lt.html"?
      ["PRADŽIA","PIRKTI","DUK","PROFILIS"]:
      ["HOME","BUY DEVICE","FAQ","PROFILE"];
    assert.deepEqual([...nav.matchAll(/<a [^>]+>([^<]+)<\/a>/g)].map(x=>x[1]),expected,name);
    assert.match(nav,/href="\/me(?:\?lang=(?:en|lt))?"/,name);
    const footer=html.match(/<footer[^>]*>[\s\S]*?<\/footer>/)[0];
    const links=footer.match(/<div class="links">([\s\S]*?)<\/div>/)[1];
    assert.deepEqual([...links.matchAll(/href="([^"]+)"/g)].map(x=>x[1].split("?")[0]),["mailto:info@trapfan.com","/docs/index.html","/challenge.html"],name);
    assert.doesNotMatch(footer,/github\.com|community\.html/,name);
  }
});
test("four help sections survive and support docs are reachable",()=>{
  assert.match(read("faq.html"),/href="https:\/\/github\.com\/lit-u\/trappunk\/discussions"/);
  assert.match(read("faq.html"),/href="https:\/\/github\.com\/lit-u\/trappunk"/);
  assert.match(read("coach.html"),/href="https:\/\/github\.com\/lit-u\/olympic-trap-coach-rag"/);
  assert.match(read("challenge.html"),/ILLUSTRATIVE DATA/);
  for(const name of ["register.html","result.html"]){
    assert.match(read(name),/href="mailto:info@trapfan\.com"/);
    assert.match(read(name),/id="footer-docs"[^>]*href="\/docs\/index\.html\?lang=lt"/);
    assert.match(read(name),/id="footer-tree"[^>]*href="\/challenge\.html\?lang=lt"/);
  }
  for(const name of ["faq.html","docs/index.html","coach.html","compete.html"]){
    const nav=read(name).match(/<nav class="help-tabs"[^>]*>([\s\S]*?)<\/nav>/)[1];
    assert.deepEqual([...nav.matchAll(/<a [^>]+>([^<]+)<\/a>/g)].map(x=>x[1]),["FAQ","DOCS","COACH","COMPETE"],name);
  }
  for(const name of ["faq.html","docs/index.html","llms.txt","llms-full.txt"]){
    const content=read(name);
    assert.match(content,/https:\/\/trapfan\.com\//);
    assert.match(content,/llms-full\.txt/);
    assert.match(content,/info@trapfan\.com/);
    assert.match(content,/AI (?:can|may) make mistakes|AI-generated answers may be incorrect/);
  }
  assert.match(read("assets/i18n-lt.js"),/"PROFILE": "PROFILIS"/);
  assert.match(read("assets/i18n.js"),/target\.pathname === "\/me"/);
});

test("external FIRE document is discoverable in HTML, Markdown and LLM sources",()=>{
  const html=read("docs/external-fire.html"),md=read("docs/external-fire.md"),svg=read("docs/external-fire.svg");
  for(const name of ["docs/index.html","docs/tfgun.html","llms.txt","llms-full.txt","sitemap.xml","README.md"]) assert.match(read(name),/external-fire\.(?:html|md)/,name);
  for(const value of ["J6-6","J6-9","GPIO5","GND","INPUT_PULLUP","PRESSED","RELEASED","Rev1.1"]) {assert.ok(html.includes(value));assert.ok(md.includes(value));}
  assert.match(html,/src="external-fire\.svg"/);assert.match(svg,/6 · IO5/);assert.match(svg,/9 · GND/);
  assert.ok(read("llms-full.txt").includes(md.trim()));assert.match(html,/id="lt"/);assert.match(html,/id="en"/);
  assert.match(md,/physical installation of the external button on a finished TFGUN has not yet been validated/i);
});
