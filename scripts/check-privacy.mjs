// Local test identities on an isolated Wrangler database. No remote destinations.
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
const origin="http://127.0.0.1:8790";
const a="privacy-"+randomUUID(), b="other-"+randomUUID(), m="qa-manager";
const api=(u,path,method="GET",body,extra={})=>fetch(origin+path,{method,signal:AbortSignal.timeout(12000),redirect:"error",headers:{
 ...(u?{"oai-authenticated-user-id":"test-"+u,"oai-authenticated-user-email":u+"@example.invalid"}:{}),
 "x-campusfix":"1",...extra,...(body&&!(body instanceof FormData)?{"content-type":"application/json"}:{})
},body:body instanceof FormData?body:JSON.stringify(body)});
const expected=async(req,status=200)=>{
 const result=await req;
 assert.equal(result.status,status);
 if(status!==200)await result.arrayBuffer();
 return result
};
for(const [path,heading] of [["/privacy","Privacy policy"],["/delete-data","Delete my data"]]){
 const html=await (await expected(api("",path))).text();assert.ok(html.includes(heading));
}
await expected(api("","/api/my-data"),401);
const q={action:"verifyCallback"};
await expected(api(a,"/api/staff","POST",q),403);
await expected(api(m,"/api/staff","POST",q,{"sec-fetch-site":"cross-site"}),403);
const grant=(await (await expected(api(m,"/api/staff","POST",q))).json()).grant;
assert.ok(grant.startsWith("cf1."));
const challenge=await expected(api("","/api/whatsapp?hub.mode=subscribe&hub.challenge=07654&hub.verify_token="+grant));
assert.equal(await challenge.text(),"07654");
console.log("PASS public policy, deletion page, no anonymous data, manager-only temporary grant, exact challenge.");
const create=async u=>{
 const form=new FormData();
 for (const [k,v] of Object.entries({area:"Campus",title:"Test leak",category:"Water & plumbing",priority:"Normal",place:"Sample room",details:"Local test fixture"}))form.append(k,v);
 form.set("photo",new Blob([new Uint8Array([255,216,255,0,255,217])],{type:"image/jpeg"}),"test.jpg");
 return (await (await expected(api(u,"/api/reports","POST",form))).json()).id;
};
const aId=await create(a), bId=await create(b);
const photo=id=>"/api/reports?photo="+id;
const endpoint="/api/my-data";
const count=async u=>(await (await expected(api(u,endpoint))).json()).count;
await expected(api(a,photo(aId)));
await expected(api(b,photo(aId)),404);
const confirm={confirm:"DELETE",count:1};
await expected(api("",endpoint,"DELETE",confirm),401);
await expected(api(a,endpoint,"DELETE",{...confirm,confirm:""}),400);
await expected(api(a,endpoint,"DELETE",{...confirm,count:0}),409);
await expected(api(a,endpoint,"DELETE",confirm,{"sec-fetch-site":"cross-site"}),403);
assert.equal(await count(a),1);
await expected(api(a,endpoint,"DELETE",{...confirm,owner:"test-"+b}));
assert.equal(await count(a),0);
assert.equal(await count(b),1);
await expected(api(m,photo(aId)),404);
await expected(api(b,photo(bId)));
await expected(api(b,endpoint,"DELETE",confirm));
console.log("PASS explicit deletion, photo, role isolation, forged owner ignored, stale count, cross-site and anonymous blocks.");
