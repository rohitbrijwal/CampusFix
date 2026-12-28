import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
const rows=JSON.parse(readFileSync(new URL("survey.json",import.meta.url),"utf8"));
const scores=["Strongly Disagree","Disagree","Neutral","Agree","Strongly Agree"];
const url="http://127.0.0.1:8790/api/reports";
const batch=randomUUID();
const headers=u=>({"oai-authenticated-user-email":u+"@example.invalid","oai-authenticated-user-id":"local-"+u,"x-campusfix":"1"});
async function api(u,method="GET",body,expect=200) {
 const headersObj=headers(u);
 if(method==="PATCH") headersObj["Content-Type"]="application/json";
 const res=await fetch(url,{method,headers:headersObj,body,redirect:'error',signal:AbortSignal.timeout(30000)});
 const json=await res.json();
 assert.equal(res.status,expect,json.error||"unexpected status");return json
}
const outcome=[];
for (const run of [1,2,3]) {
 let next=0;const results=[];
 const worker=async()=>{
 while(next<rows.length){
 const idx=next++;const a=rows[idx];const student=batch+"-"+run+"-"+idx;
 const form=new FormData();
 const rating=scores.indexOf(a.overall_satisfaction)+1;assert.ok(rating);
 for(const [k,v] of Object.entries({area:"Civic",category:a.category,priority:"Normal",title:a.complaint_type,place:a.borough,details:"NYC 311 survey sample "+a.year+"-"+a.month+" "+a.unique_key}))form.set(k,v);
 const {id}=await api(student,"POST",form);
 const first=(await api(student)).reports[0];
 assert.equal(first.team,a.team);assert.equal(first.id,id);
 const update=(u,action,revision,note="",want=200)=>api(u,"PATCH",JSON.stringify({id,action,revision,rating,note,desk:u==="qa-manager"}),want);
 await update("qa-manager","start",1);
 await update("qa-manager","resolve",2,"Simulation only. Closed for survey replay.");
 await update(student,"feedback",3);
 await update(student,"feedback",4,"",409);
 const check=async()=>{const rows=(await api(student)).reports;assert.equal(rows.length,1);return rows[0]}
 const saved=await check();
 assert.equal(saved.history.at(-1).rating,rating);
 assert.equal(saved.status,"Resolved");
 if(rating<=2){await update(student,"reopen",4,"Simulated follow-up for a low score.");const x=await check();assert.equal(x.status,"Open");assert.equal(x.history.at(-2).rating,rating)}
 results.push([idx,a.team,rating,1,1,1,Number(rating<=2)]);
 }
 };
 await Promise.all(Array.from({length:4},worker));
 results.sort((a,b)=>a[0]-b[0]);assert.equal(results.length,108);if(outcome.length)assert.deepEqual(results,outcome[0]);
 outcome.push(results);console.log(run,results.length,results.reduce((n,r)=>n+r[2],0),results.reduce((n,r)=>n+r[6],0));
 writeFileSync(new URL("replay-output.json",import.meta.url),JSON.stringify(outcome));
}
// These fixture columns contain no commas, quotes or line breaks.
const lines = readFileSync(new URL("../../docs/replay.csv", import.meta.url), "utf8").trim().split(/\r?\n/).slice(1);
assert.equal(lines.length, rows.length * outcome.length);
for (const [run, checks] of outcome.entries()) {
  for (const [idx, team, rating, , , , reopened] of checks) {
    const item = rows[idx];
    const expected = [run+1, item.unique_key, item.year, item.complaint_type, item.category,
      item.team, team, rating, rating, "yes", reopened ? "yes" : "not applicable"].join(",");
    assert.equal(lines[run * rows.length + idx], expected);
  }
}
console.log("PASS all three runs agree with the saved 324-row comparison.");
