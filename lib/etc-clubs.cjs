"use strict";
const adult=g=>["18+","22+","60+"].includes(g);
const themes=["ocean","forest","amber","violet"];
function slugFor(value){
 const slug=typeof value==="string"?value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,""):"";
 return /^[a-z0-9][a-z0-9-]{1,39}$/.test(slug)?slug:null;
}
function founderEligible({age_group,suspended},linked,verified){return !linked&&!suspended&&adult(age_group)&&verified===true;}
function manageClub(actor,club,membership,{linked=false,admin=false}={}){
 if(linked||actor.suspended||!adult(actor.age_group))return false;
 return club.founder_id==null?admin:club.founder_id===actor.id&&membership==="accepted";
}
module.exports={adult,themes,slugFor,founderEligible,manageClub};
