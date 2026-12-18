"use strict";
const kinds=["celebration","training","meeting","match"],honors=["founder","contribution","progress","fair_play","team_spirit"];
function dateOK(s){
 if(typeof s!=="string"||!/^20\d\d-\d\d-\d\d$/.test(s))return false;
 const d=new Date(s+"T00:00:00Z");
 return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s;
}
const birthdayOK=s=>typeof s==="string"&&dateOK("2000-"+s);
function nextAnnual(md,today){
 if(!birthdayOK(md)||!dateOK(today))return null;
 const year=Number(today.slice(0,4));
 for(let y=year;y<=Math.min(year+8,2099);y++){const d=y+"-"+md;if(dateOK(d)&&d>=today)return d;}
 return null;
}
function occurrence(date,annual,today){
 if(!dateOK(date)||!dateOK(today))return null;
 if(date>=today)return date;
 return annual?nextAnnual(date.slice(5),today):null;
}
module.exports={kinds,honors,dateOK,birthdayOK,nextAnnual,occurrence};
