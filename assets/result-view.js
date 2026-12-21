(function(root,factory){const v=factory();if(typeof module==="object"&&module.exports)module.exports=v;else root.TrapResultView=v;})(globalThis,function(){
 "use strict";
 function stamp(r){if(Number.isFinite(r.end)&&r.end>0)return r.end*1000;const t=typeof r.endedAt==="string"?Date.parse(r.endedAt):NaN;return Number.isFinite(t)?t:0;}
 function select(rows,filter,sort,category){
  return rows.filter(r=>filter==="all"||category(r)===filter).map((r,i)=>({r,i})).sort((a,b)=>
   (sort==="best"?b.r.score-a.r.score:0)||stamp(b.r)-stamp(a.r)||a.i-b.i).map(x=>x.r);
 }
 // Display only a server-provided label. Never derive it from a profile or the canonical attempt.
 function seriesLabel(r){
  const v=r?.seriesLabel;
  const m=typeof v==="string"&&/^TFG([0-9]{3}|[1-9][0-9]{3,8})-([1-9][0-9]{0,9})$/.exec(v);
  return m&&Number(m[2])<=0xffffffff?v:"";
 }
 return {select,seriesLabel};
});
