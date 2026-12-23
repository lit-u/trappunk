"use strict";
(function(root){
 const validSlug=s=>typeof s==="string"&&/^[a-z0-9][a-z0-9_-]{1,23}$/.test(s);
 const validHandle=s=>typeof s==="string"&&/^[a-z0-9][a-z0-9_-]{2,23}$/.test(s);
 function findPublicClubs(data,handle){
  if(!validHandle(handle)||data?.enabled!==true||!Array.isArray(data.clubs))return [];
  return data.clubs.filter(c=>c&&validSlug(c.slug)&&typeof c.name==="string"&&c.name.trim()&&Array.isArray(c.publicMembers)&&c.publicMembers.some(m=>m?.handle===handle))
   .map(c=>({slug:c.slug,name:c.name,city:typeof c.city==="string"?c.city.trim():"",country:typeof c.country==="string"?c.country:""}));
 }
 function inferCountry(raw,city,locations,countries){
  const wanted=locations.fold(city);if(!wanted)return "";
  const codes=new Set();
  for(const line of raw.split("\n")){const [name,code,native]=line.split("\t");if(countries.valid(code)&&(locations.fold(name)===wanted||locations.fold(native)===wanted))codes.add(code);}
  return codes.size===1?[...codes][0]:"";
 }
 async function load(handle,fetcher,locations,countries){
  const res=await fetcher("/api/club-access?directory=1",{cache:"no-store",credentials:"omit"});
  if(!res.ok)throw Error("unavailable");
  const clubs=findPublicClubs(await res.json(),handle);
  const buckets=new Map();
  async function getBucket(bucket){
   if(!buckets.has(bucket))buckets.set(bucket,(async()=>{try{const r=await fetcher("/assets/profile-cities/"+bucket+".txt",{credentials:"omit"});return r.ok?await r.text():"";}catch{return "";}})());
   return buckets.get(bucket);
  }
  return Promise.all(clubs.map(async c=>{
   if(countries.valid(c.country))return c;
   const bucket=locations.bucket(c.city);
   const country=bucket?inferCountry(await getBucket(bucket),c.city,locations,countries):"";
   return {...c,country};
  }));
 }
 let handle=null,clubs=[],language="lt",generation=0;
 function draw(){
  const target=root.document?.getElementById("public-profile-club");if(!target)return;
  target.replaceChildren();target.hidden=!clubs.length;
  for(const club of clubs){
   const line=root.document.createElement("div");line.className="public-profile-club-row";
   const link=root.document.createElement("a");link.textContent=club.name;link.href="/club/"+encodeURIComponent(club.slug)+"?lang="+language;
   const label=root.document.createElement("span");label.className="public-profile-club-label";label.textContent=language==="lt"?"Klubas: ":"Club: ";line.append(label,link);
   const place=[club.city,root.ProfileCountries.name(club.country,language)].filter(Boolean).join(", ");
   if(place){const span=root.document.createElement("span");span.textContent=" · "+place;line.append(span);}
   target.append(line);
  }
 }
 function sync({profile,publicView,lang}){
  language=lang==="en"?"en":"lt";
  const next=publicView&&validHandle(profile?.handle)?profile.handle:null;
  if(handle===next){draw();return;}
  handle=next;clubs=[];const current=++generation;draw();
  if(!next)return;
  load(next,root.fetch.bind(root),root.ProfileLocations,root.ProfileCountries).then(rows=>{if(current!==generation)return;clubs=rows;draw();}).catch(()=>{if(current!==generation)return;clubs=[];draw();});
 }
 const api={findPublicClubs,inferCountry,load,sync};
 if(typeof module==="object"&&module.exports)module.exports=api;else root.TrapPublicProfileClub=api;
})(typeof globalThis!=="undefined"?globalThis:this);