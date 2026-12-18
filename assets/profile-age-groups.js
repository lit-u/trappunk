"use strict";
(function(root){
  const groups=Object.freeze([2,5,10,15,18,22,60].map((min,i,a)=>Object.freeze({id:min+"+",min,max:i+1<a.length?a[i+1]-1:120})));
  const valid=value=>groups.some(g=>g.id===value);
  const adult=value=>groups.some(g=>g.id===value&&g.min>=18);
  const fromAge=age=>Number.isInteger(age)&&age>=2&&age<=120?(groups.find(g=>age>=g.min&&age<=g.max)?.id??null):null;
  const api=Object.freeze({groups,valid,adult,fromAge});
  if(typeof module==="object"&&module.exports)module.exports=api;else root.ProfileAgeGroups=api;
})(typeof globalThis!=="undefined"?globalThis:this);
