"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const base=path.join(__dirname,"..");
const script=fs.readFileSync(path.join(base,"assets/sales.js"),"utf8");
const html=fs.readFileSync(path.join(base,"order.html"),"utf8");
const context={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(base,"assets/sales-config.js"),"utf8"),context);
const draft=context.window.TRAPFAN_SALES;
// Synthetic values only. The test does not contact Stripe, carriers, or real customers.
const configured={...draft,enabled:true,shippingPrice:4.5,shippingMethod:{en:"Courier",lt:"Kurjeris"},deliveryEstimate:{en:"3 working days",lt:"3 darbo dienos"},sdCapacityGb:32,readyStock:2,stripeLimitVerified:true,productReady:true,sellerReady:true,sellerInfoUrl:"seller.html",purchaseTermsUrl:"terms.html",privacyUrl:"privacy.html",shipToMeStripeUrl:"https://buy.stripe.com/ExampleOnly123"};
function render(config,lang="en"){
 const nodes={};
 const get=id=>nodes[id]??={hidden:true,textContent:"",href:"#",removeAttribute(k){delete this[k];}};
 vm.runInNewContext(script,{window:{TRAPFAN_SALES:config,tfLang:lang},document:{getElementById:get},Intl,URL,location:{href:"https://example.test/order.html?lang="+lang}});
 return get;
}
test("current owner-unconfirmed config has no payment links",()=>{
 for(const lang of ["en","lt"]){
  const g=render(draft,lang);assert.equal(g("checkoutSelf").hidden,true);assert.equal(g("checkoutSelf").href,undefined);assert.equal(g("checkoutGift").hidden,true);assert.equal(g("policyLinks").hidden,true);
  assert.equal(g("deliveryTotal").textContent,lang==="lt"?"Bus patvirtinta":"To be confirmed");
 }
});
test("verified configuration can open one self flow without gift link",()=>{
 for(const lang of ["en","lt"]){
  const g=render(configured,lang);
  assert.equal(g("checkoutSelf").hidden,false);assert.equal(g("checkoutSelf").href,configured.shipToMeStripeUrl);
  assert.equal(g("checkoutGift").hidden,true);assert.equal(g("checkoutGift").href,undefined);assert.equal(g("policyLinks").hidden,false);
  assert.match(g("deliveryTotal").textContent,/103[.,]5/);
  assert.match(g("deliveryPrice").textContent,/4[.,]5/);
  assert.equal(g("deliveryCountry").textContent,lang==="lt"?"Lietuva":"Lithuania");
  assert.equal(g("deliveryMethod").textContent,lang==="lt"?"Kurjeris":"Courier");
  assert.match(g("bundleDisclosure").textContent,/32 GB/);
  assert.equal(g("sellerInfo").href,"https://example.test/seller.html?lang="+lang);
 }
});
test("fail closed for missing prerequisites or unsafe Stripe/policy URLs",()=>{
 const bad=[
  {enabled:false},{currency:"USD"},{unitPrice:0},{unitPrice:99.123},{shippingPrice:null},{shippingPrice:-1},
  {shippingCountry:"DE"},{shippingMethod:{en:"Courier",lt:""}},{deliveryEstimate:{}},{readyStock:0},{readyStock:1.5},{sdCapacityGb:null},{sdCapacityGb:5},
  {stripeLimitVerified:false},{productReady:false},{sellerReady:false},{sellerInfoUrl:""},{purchaseTermsUrl:"https://somewhere.test/terms.html"},
  {privacyUrl:"../privacy.html"},{shipToMeStripeUrl:"http://buy.stripe.com/abc"},
  {shipToMeStripeUrl:"https://buy.stripe.com.other.test/abc"},{shipToMeStripeUrl:"https://buy.stripe.com/test_123"},
  {shipToMeStripeUrl:"https://buy.stripe.com/abc?redirect=evil"},{shipToMeStripeUrl:"https://buyer:pass@buy.stripe.com/abc"},
  {shipToMeStripeUrl:"https://buy.stripe.com/"}
 ];
 for(const patch of bad){const g=render({...configured,...patch});assert.equal(g("checkoutSelf").hidden,true,JSON.stringify(patch));assert.equal(g("checkoutSelf").href,undefined);}
});
test("zero fee only when explicitly confirmed, no arithmetic error",()=>{
 const g=render({...configured,shippingPrice:0,unitPrice:99.99});
 assert.equal(g("checkoutSelf").hidden,false);
 assert.match(g("deliveryTotal").textContent,/99[.,]99/);
});
test("HTML keeps checkout hidden without JS and sales script follows locale selector",()=>{
 assert.match(html,/id="checkoutSelf"[^>]+hidden/);
 assert.match(html,/id="checkoutGift"[^>]+hidden/);
 assert.ok(html.indexOf('src="assets/sales.js"')>html.indexOf('src="assets/i18n.js"'));
 for(const id of ["deliveryCountry","deliveryMethod","deliveryEstimate","deliveryPrice","deliveryTotal","policyLinks","sellerInfo","purchaseTerms","privacyPolicy"])assert.match(html,new RegExp('id="'+id+'"'));
});
