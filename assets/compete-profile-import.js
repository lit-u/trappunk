"use strict";
(function(root){
  const countries=typeof module==="object"&&module.exports?require("./profile-countries.js"):root.ProfileCountries;
  const avatars=Object.freeze(["","silhouette","punk","goth","emo","ghost","neon","diva","witch","rockabilly","grandpa","professor","alien","robot","vampire"]);
  const groups=Object.freeze(["","2+","5+","10+","15+","18+","22+","60+"]);
  function parse(hash){
    if(typeof hash!=="string"||!hash.startsWith("#tfimport=")||hash.length>160)return null;
    const a=hash.slice(10).split("~");
    if(a.length!==8||a[0]!=="1")return null;
    const [,n,c,g,serial,country,sex,preset]=a;
    const name=n.replaceAll("_"," "),city=c.replaceAll("_"," "),ageGroup=g.replace(/P$/,"+");
    if(!/^[A-Z0-9][A-Z0-9 -]{0,19}$/.test(name)||
       (city&&!/^[A-Z0-9][A-Z0-9 -]{0,19}$/.test(city))||
       !groups.includes(ageGroup)||(serial&&!/^\d{1,3}$/.test(serial))||
       (country&&!countries.valid(country))||!["M","F","-"].includes(sex)||
       !/^(?:[0-9]|1[0-4])$/.test(preset))return null;
    return Object.freeze({name,city,ageGroup,gunSerial:serial,country,gender:sex==="M"?"male":sex==="F"?"female":"",avatar:avatars[Number(preset)]});
  }
  const api=Object.freeze({parse,avatars,groups});
  if(typeof module==="object"&&module.exports)module.exports=api;else root.CompeteProfileImport=api;
})(typeof globalThis!=="undefined"?globalThis:this);
