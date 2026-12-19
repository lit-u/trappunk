"use strict";
(function(root,factory){const m=factory();if(typeof module==="object"&&module.exports)module.exports=m;else root.TrapSchoolDemo=m;})(globalThis,()=>{
 const limits=[25,50,100,200],code=/^(?:[1-9]|1[0-2])[A-Z]?$/;
 function parse(input,max){if(!limits.includes(max)||typeof input!=="string"||input.length>3000)throw Error("Netinkama lentelė");const seen=new Set(),rows=[];
 for(const raw of input.split(/\r?\n/)){if(!raw.trim())continue;const parts=raw.trim().split(/[\t;]/).map(s=>s.trim());if(parts.length!==2)throw Error("Kiekvienoje eilutėje reikia klasės ir rezultato");const [label,scoreText]=parts;const name=label.toUpperCase();if(!code.test(name)||seen.has(name)||!/^\d{1,3}$/.test(scoreText)||Number(scoreText)>max)throw Error("Patikrink klasę, pasikartojimus ir rezultatą");seen.add(name);rows.push({name,score:Number(scoreText)});}
 if(!rows.length||rows.length>36)throw Error("Reikia 1–36 klasių");return rows.sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));}
 function validateSnapshot(s){if(!s||s.version!==1||!limits.includes(s.max)||!Array.isArray(s.rows)||s.rows.some(x=>!x||typeof x.name!=="string"||!Number.isInteger(x.score)))throw Error("Netinkama nuoroda");return {version:1,max:s.max,rows:parse(s.rows.map(x=>x.name+"\t"+x.score).join("\n"),s.max)};}
 return {parse,validateSnapshot};
});