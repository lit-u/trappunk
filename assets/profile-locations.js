"use strict";
(function(root){
  const countries=typeof module==="object"&&module.exports?require("./profile-countries.js"):root.ProfileCountries;
  const fold=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/ +/g," ");
  const cityValid=s=>typeof s==="string"&&(!s.trim()||/^[a-z0-9][a-z0-9 -]{0,19}$/.test(fold(s)));
  const bucket=q=>/^[a-z0-9]{2}/.test(fold(q))?fold(q)[0]:null;
  const countryResults=(q,lang)=>{const v=fold(q);if(v.length<2)return [];
    return countries.codes.filter(c=>fold(c)===v||fold(countries.name(c,lang)).startsWith(v)||fold(countries.name(c,lang==="lt"?"en":"lt")).startsWith(v)).slice(0,5).map(code=>({city:"",label:countries.name(code,lang),code}));};
  function cityResults(raw,q,limit=10,preferred=null){
    const value=fold(q);if(value.length<2)return [];
    const exact=[],localPrefix=[],prefix=[];
    for(const line of raw.split("\n")){
      const [city,code,local]=line.split("\t");if(!countries.valid(code)||!cityValid(city))continue;
      const name=fold(city),native=fold(local);
      const match=name===value||native===value?exact:name.startsWith(value)||native.startsWith(value)?(code===preferred?localPrefix:prefix):null;
      if(match&&match.length<limit)match.push({city,label:local||city,code});
    }
    return exact.concat(localPrefix,prefix).slice(0,limit);
  }
  const api=Object.freeze({fold,bucket,cityValid,countryResults,cityResults});
  if(typeof module==="object"&&module.exports)module.exports=api;else root.ProfileLocations=api;
})(typeof globalThis!=="undefined"?globalThis:this);
