"use strict";
// Temporary closed pilot. Explicit synthetic profile allowlist, fail closed if missing.
function ids(env){const raw=env.TF_CLUBHOUSE_QA_IDS||"";return /^[1-9][0-9]{0,8}(?:,[1-9][0-9]{0,8}){1,9}$/.test(raw)?new Set(raw.split(",").map(Number)):new Set();}
function enabled(env){return env.TF_CLUBHOUSE_QA_ONLY==="1"&&ids(env).size>=2;}
function allowed(env,id){return enabled(env)&&ids(env).has(id);}
module.exports={enabled,allowed};
