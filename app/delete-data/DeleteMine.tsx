"use client";
import { useInitialRequest } from "../useInitialRequest";
import {useState} from "react";
export default function DeleteMine(){
 const [count,setCount]=useState<number|null>(null),[busy,setBusy]=useState(false),[typed,setTyped]=useState(""),[note,setNote]=useState(""),[confirm,setConfirm]=useState(false);
 async function act(method:"GET"|"DELETE"|"UNLINK"){
  setBusy(true); setNote("");
  try{
   const unlink=method==="UNLINK";
   const res=await fetch(unlink?"/api/pair":"/api/my-data",{method:unlink?"DELETE":method,cache:"no-store",headers:{"x-campusfix":"1","content-type":"application/json"},body:method==="DELETE"?JSON.stringify({count,confirm:typed}):undefined});
   const result=await res.json() as {count:number;error?:string};
   if(!res.ok)throw new Error(result.error||"Reload and try again.");
   if(!unlink)setCount(result.count);
   if(method!=="GET"){setNote(unlink?"WhatsApp link and pending codes removed.":"Your student records and WhatsApp link were removed.");setTyped("");setConfirm(false)}
  }catch(e){setNote(e instanceof Error?e.message:"Reload and try again.")}finally{setBusy(false)}
 }
 useInitialRequest(() => act("GET"));
 return <div className="cfDelete">
  <b>{count===null?"Checking your records…":count+" saved "+(count===1?"report":"reports")}</b>
  {!confirm?<div><button className="outline" disabled={busy} onClick={()=>act("UNLINK")}>Disconnect WhatsApp</button>
   <button className="danger" disabled={busy||count===null} onClick={()=>{setNote("");setConfirm(true)}}>Review deletion</button></div>:
   <section><label>Type DELETE to remove all your records<input autoComplete="off" value={typed} onChange={e=>setTyped(e.currentTarget.value)}/></label>
    <div><button className="outline" disabled={busy} onClick={()=>{setTyped("");setConfirm(false)}}>Cancel</button>
    <button className="red" disabled={busy||typed!=="DELETE"} onClick={()=>act("DELETE")}>Permanently delete my data</button></div></section>}
  <p role="status">{note}</p>
 </div>
}
