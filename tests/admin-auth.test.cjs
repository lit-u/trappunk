"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const A=require("../lib/admin-auth.cjs");
const {hashToken}=require("../lib/participant-registration.cjs");
const root="a".repeat(64),other="b".repeat(64);
const env={VERCEL_ENV:"preview",TF_ADMIN_ENABLED:"1",DATABASE_URL:"mock",TF_ADMIN_ID:"42",TF_ADMIN_ROOT_HASH:hashToken(root),TF_ADMIN_ORIGIN:"https://preview.example"};
const c=A.config(env);
test("admin fail closed, Preview only",()=>{
  assert.ok(c);
  for(const [k,v] of Object.entries({VERCEL_ENV:"production",TF_ADMIN_ENABLED:"0",DATABASE_URL:"",TF_ADMIN_ID:"0",TF_ADMIN_ROOT_HASH:"bad",TF_ADMIN_ORIGIN:"http://preview.example"}))assert.equal(A.config({...env,[k]:v}),null);
});
test("only pinned primary credential; same origin; strict cookie",()=>{
  assert.ok(A.rootMatches(root,c));assert.equal(A.rootMatches(other,c),false);
  assert.equal(A.rootMatches(null,c),false);
  assert.ok(A.originAllowed({origin:c.origin,host:"preview.example"},c));
  assert.equal(A.originAllowed({origin:"https://evil.example",host:"preview.example"},c),false);
  assert.equal(A.sessionToken("__Host-tf-admin="+root+"; __Host-tf-admin="+other),null);
  assert.equal(A.sessionToken("foo=x; __Host-tf-admin="+root),root);
  assert.match(A.cookie(root),/Secure; HttpOnly; SameSite=Strict; Max-Age=900/);
  assert.match(A.cookie(null),/Max-Age=0$/);
});
test("issue hashes session, replaces previous; authorization checks identity and expiry; revoke",async()=>{
  let session=null,expired=false,owner=true;
  const db={query:async(sql,args)=>{
    if(sql.startsWith("SELECT id")){assert.deepEqual(args,[42,hashToken(root)]);return {rowCount:owner?1:0};}
    if(sql.startsWith("INSERT")){assert.match(sql,/15 minutes/);session=args[0];assert.equal(args[1],42);return {rowCount:1};}
    if(sql.startsWith("DELETE")){session=null;return {rowCount:1};}
    assert.match(sql,/p.recovery_hash=\$3 AND s.expires_at>now\(\)/);
    assert.deepEqual(args.slice(1),[42,hashToken(root)]);
    return {rowCount:owner&&!expired&&session===args[0]?1:0};
  }};
  assert.equal(await A.issue(db,c,other),null);
  const a=await A.issue(db,c,root);assert.equal(session,hashToken(a));assert.notEqual(a,root);
  assert.ok(await A.authorized(db,c,a));
  const b=await A.issue(db,c,root);assert.equal(await A.authorized(db,c,a),false);
  assert.ok(await A.authorized(db,c,b));
  expired=true;assert.equal(await A.authorized(db,c,b),false);expired=false;
  owner=false;assert.equal(await A.authorized(db,c,b),false);assert.equal(await A.issue(db,c,root),null);owner=true;
  await A.revoke(db,c,b);assert.equal(await A.authorized(db,c,b),false);
});
