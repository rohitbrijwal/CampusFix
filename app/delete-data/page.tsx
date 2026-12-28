import NextImage from "next/image";
import DashboardLink from "../DashboardLink";
import { getChatGPTUser, chatGPTSignInPath } from "../chatgpt-auth";
import DeleteMine from "./DeleteMine";
export const dynamic="force-dynamic";
export const metadata={title:"Delete my data | CampusFix"};
export default async function DeletePage(){
  const signedIn=!!(await getChatGPTUser());
  return <main className="cfNotice">
   <header><DashboardLink><NextImage alt="" width={30} height={30} src="/favicon.svg" unoptimized />CampusFix</DashboardLink><a href="/privacy">Privacy policy</a></header>
   <article>
    <div className="cfKicker">Account controls</div>
    <h1>Delete my data</h1>
    <p className="cfLead">Use the same ChatGPT account you used to submit reports or link WhatsApp. You can remove your phone link on its own or delete all your student records from CampusFix.</p>
    <h2>Disconnect WhatsApp</h2>
    <p>Disconnecting deletes your phone link and unused pairing code. Your reports stay in My reports. You can also send UNLINK from a linked WhatsApp number when messaging is available.</p>
    <h2>Delete my student records</h2>
    <p>Removal permanently deletes your reports, including open and withdrawn ones, their photos, history, notes, ratings and your WhatsApp link from the active project. After signing in, review the report count, type DELETE and confirm. You will see an on-screen result.</p>
    {signedIn?<DeleteMine/>:<a className="primary" href={chatGPTSignInPath("/delete-data")}>Sign in to manage my data</a>}
    <h2>Other records</h2>
    <p>This does not delete your ChatGPT or Meta account, earlier exports, provider backups or messages already on a phone. Delete the chat in WhatsApp to clear your local conversation. If you only browsed topics on the web, use Clear chat or close the page.</p>
    <p>To remove staff access, contact the manager who added your number. They can remove the staff entry in Team desk under WhatsApp staff. For help, use the <a href="/privacy">privacy contact instructions</a>.</p>
   </article>
  </main>
}
