import NextImage from "next/image";
import DashboardLink from "../DashboardLink";
import { ShieldCheck } from "lucide-react";
export const metadata = { title: "Privacy policy | CampusFix" };
export default function Privacy(){
  return <main className="cfNotice">
    <header><DashboardLink><NextImage alt="" width={30} height={30} src="/favicon.svg" unoptimized />CampusFix</DashboardLink><a href="/delete-data">Delete my data</a></header>
    <article>
      <div className="cfKicker"><ShieldCheck/>Student project · Updated 26 December 2026</div>
      <h1>Privacy policy</h1>
      <p className="cfLead">CampusFix helps students track campus and nearby maintenance problems. Reports stay within this project. We do not forward them to college officials, public agencies or emergency services.</p>
      <h2>What you share</h2>
      <p>You can browse topics without an account. The web assistant suggests topics on your device. Unsubmitted web chat text stays in the open page. Select Clear chat to clear the conversation.</p>
      <p>When you sign in with ChatGPT, the app receives your account identifier, email and display name. We use these to identify your reports, show your account and check staff access. The identifier links your reports to you.</p>
      <p>A report includes your title, description, location, priority, category, optional photo, times, assigned team, status, notes, ratings and updates. Avoid names, faces, contact details, private documents and sensitive complaints.</p>
      <h2>Who can see a report?</h2>
      <p>You and project managers can view your reports and photos. Managers can export report summaries. Other students cannot browse your reports. Staff authorized for a team can receive job references, titles, locations, priorities and status for that team on WhatsApp. Their updates are visible to you and the managers.</p>
      <h2>WhatsApp and Meta</h2>
      <p>The optional Twilio WhatsApp sandbox is a separate demo for one approved tester. Twilio and WhatsApp process test messages and phone numbers. CampusFix uses them to check the sender and return a topic suggestion. This demo cannot read, file or change reports and does not save chats to the project database. A manager can enable a 48-hour session. The server encrypts the two phone numbers and signing credential in private storage, then removes the session on disconnection or on the first check after expiry. Use sample issues only.</p>
      <p>When the WhatsApp channel is enabled, Meta handles messages through its WhatsApp Business Platform. CampusFix processes the sender number, message text, event ID and time to reply, check access and prevent duplicate changes. A submitted WhatsApp report is stored with your web reports. We do not use these details for advertising or sell them.</p>
      <p>A student link stores a keyed identifier for the number, not the full phone number. A code expires after five minutes. Access expires after 24 hours. Expired records can remain until replaced or removed. For approved staff, the project stores their name, number, team and registration date until removed by a manager.</p>
      <p>The trial panel keeps only the latest check time, result and suggested topic for the manager. The next check replaces it. Disconnecting or clearing the expired session removes that result.</p>
      <h2>Storage and your choices</h2>
      <p>CampusFix uses ChatGPT Sites for hosting and sign-in, Cloudflare D1 for records and R2 for photos. Reports remain in the project until removed. Withdrawing a report closes it and keeps its history. You can <a href="/delete-data">remove your own reports, photos and WhatsApp link</a>. Existing exports, messaging history on phones and provider backups are separate from the active database.</p>
      <h2>Contact the project</h2>
      <p>For help with privacy, sign in at <DashboardLink>CampusFix</DashboardLink> and send a report under Other titled “Privacy request”. Use “CampusFix” for the location. Describe the request without including passwords, codes or your phone number. The project manager can answer in My reports.</p>
    </article>
    <footer><a href="/bot">Ask CampusFix</a><a href="/delete-data">Data deletion</a></footer>
  </main>
}
