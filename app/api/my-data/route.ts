import { env } from "cloudflare:workers";
import {getChatGPTUser} from "../../chatgpt-auth";
export const dynamic="force-dynamic";
const json=(v:unknown,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"private, no-store"}});
async function run(req:Request){
 const size = Number(req.headers.get("content-length"));
 if(size>1024)return json({error:"Request too large."},413);
 const raw = req.method==="DELETE" && size>0 ? await req.text() : "";
 const user=await getChatGPTUser();
 if(!user)return json({error:"Please sign in again."},401);
 const db=env.DB;
 if(!db)return json({error:"Storage unavailable."},503);
 const owner=user.userId;
 const total=async()=>Number((await db.prepare("SELECT count(*) n FROM reports WHERE owner=?").bind(owner).first<{n:number}>())?.n||0);
 try{
  if(req.method==="GET")return json({count:await total()});
  if(req.headers.get("x-campusfix")!=="1"||req.headers.get("sec-fetch-site")==="cross-site"||!req.headers.get("content-type")?.startsWith("application/json"))return json({error:"Please use the CampusFix account controls."},403);
  const input=(raw?JSON.parse(raw):await req.json()) as {count?:number;confirm?:string};
  if(input.confirm!=="DELETE"||!Number.isSafeInteger(input.count))return json({error:"Type DELETE and confirm to continue."},400);
  const list=(await db.prepare("SELECT id,photo FROM reports WHERE owner=?").bind(owner).all<{id:string;photo:string|null}>()).results;
  if(list.length!==input.count)return json({error:"Your reports changed. Reload to review the new count."},409);
  const photos=list.flatMap(r=>r.photo?[r.photo]:[]);
  if(photos.length&&!env.BUCKET)return json({error:"Photo storage unavailable. Try again later."},503);
  // Remove files first. A retry can safely repeat an object deletion.
  for(let i=0;i<photos.length;i+=100)await env.BUCKET!.delete(photos.slice(i,i+100));
  const queries=[db.prepare("DELETE FROM chat_links WHERE owner=?").bind(owner)];
  for(let i=0;i<list.length;i+=75){
   const ids=list.slice(i,i+75).map(x=>x.id);
   queries.push(db.prepare("DELETE FROM reports WHERE owner=? AND id IN ("+ids.map(()=>"?").join(",")+")").bind(owner,...ids))
  }
  await db.batch(queries);
  const count=await total();
  if(count)return json({error:"New reports were added during removal. Reload to check your records."},409);
  return json({count})
 }catch(err){return json({error:"Could not complete the request. Reload and retry."},err instanceof SyntaxError?400:503)}
}
export const GET=run;
export const DELETE=run;
