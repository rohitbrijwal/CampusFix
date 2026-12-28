# CampusFix

A student reports a leaking tap in a hostel bathroom. Which team should see it first? CampusFix suggests **Maintenance**, gives the student a reference number and keeps the repair history in one place.

[Try the web assistant](https://campusfix-rb-workspace.balancedcacao32.chatgpt.site/bot) · [Open the dashboard](https://campusfix-rb-workspace.balancedcacao32.chatgpt.site/) · [Test results](docs/TESTING.md) · [WhatsApp demo](WHATSAPP.md)

![CampusFix assistant with a topic directory and chat in English, Hindi and Hinglish](docs/assistant.png)

## Try it in a minute

Open the assistant and paste one of these messages. The assistant uses keyword rules across 28 topics. Review its suggestion before submitting.

| Example | Suggested category | Team |
| --- | --- | --- |
| Hostel ke bathroom mein nal se paani leak ho raha hai | Water & plumbing | Maintenance |
| लाइब्रेरी में वाई-फाई नहीं चल रहा है | IT & Wi-Fi | IT support |
| The tap in the restroom is dripping | Water & plumbing | Maintenance |

Anyone can explore the assistant. The hosted app uses ChatGPT sign-in for submitting, tracking and rating reports. Use fictional examples and keep private information out of the demo.

**Student project.** Reports stay inside CampusFix. Colleges, municipalities and emergency services receive no dispatches. WhatsApp was tested with one approved phone. Use the web assistant for the public demo.

## Run both sides locally

Use Node.js 22.13 or later and npm. On Windows, extract the full project to a short folder such as `C:\CampusFix` and double-click **Run-CampusFix.cmd**. The first install needs internet access. You can also run the following commands from a terminal.

```sh
git clone https://github.com/rohitbrijwal/CampusFix.git
cd CampusFix
npm run install:ci
npm run build
npm run demo
```

| Open in separate tabs | What to do |
| --- | --- |
| [Student](http://127.0.0.1:8791/) | Choose **New report**, describe the leak and save the CF reference. |
| [Manager](http://127.0.0.1:8792/) | Open **Team desk**, find the reference and start work. Mark it resolved with a repair note. |
| Student | Refresh **My reports**, read the note and rate the repair. Reopen the report if the issue returns. |

Both views use fictional accounts and the same local database. No messaging account or API key is required. Keep ports 8790–8792 on loopback. Press Ctrl+C to stop. Demo records persist under `.wrangler/demo`.

![Local dashboard showing fictional reports at three stages of repair](docs/dashboard.png)

## How it works

| Layer | Implementation |
| --- | --- |
| Interface | React and TypeScript in [Dashboard](app/Dashboard.tsx), [Chat](app/bot/Chat.tsx) and [Staff](app/Staff.tsx). Vinext serves the app on a Cloudflare Worker. |
| Routing | [Shared rules](app/models.ts) weigh the issue and its location. Students can review the team and category. |
| Reports | The [reports API](app/api/reports/route.ts) checks role, ownership, allowed state changes and revision numbers. A stale edit returns HTTP 409. |
| Storage | [Cloudflare D1](db/schema.ts) holds reports and history. Authenticated requests serve optional JPEG attachments from R2. |
| Feedback | One rating per resolution. Earlier scores stay in the timeline after reopening. Managers can filter the queue, print or export a CSV. |

## Verify the project

Stop the local demo, then run `npm run verify` after installation. This runs lint, TypeScript checks, messaging simulations, the production build and an isolated workflow test. It also replays **108 public NYC 311 responses three times** and compares all 324 cases with the [saved results](docs/replay.csv). These records exercise the repair workflow. They cannot measure adoption or satisfaction among students.

See the [test guide](docs/TESTING.md) for the evidence, limitations and a phone-sized preview.

## Hosting boundaries

The hosted copy relies on a trusted identity gateway. The local demo supplies fictional identity headers. Never expose the development ports to the internet. Independent hosting needs a gateway that strips incoming identity headers and sets verified values, D1 binding `DB`, R2 binding `BUCKET`, the migrations in [drizzle](drizzle/) and a server-side manager allowlist in `CAMPUSFIX_MANAGERS`. The sample manifest omits the original deployment ID. Sign-in alone cannot verify college enrollment.

[Privacy](https://campusfix-rb-workspace.balancedcacao32.chatgpt.site/privacy) · [Delete my demo data](https://campusfix-rb-workspace.balancedcacao32.chatgpt.site/delete-data)

Project and workflow design by **Rohit Brijwal**. AI-assisted implementation and testing.
