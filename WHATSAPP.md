# CampusFix student and staff bot

**Project status.** Use the [public web assistant](https://campusfix-rb-workspace.balancedcacao32.chatgpt.site/bot) to try CampusFix. WhatsApp is an optional developer demonstration. Two real inbound issues were classified and a separate provider template was delivered. Free-form automatic replies did not reach the tester. See [test evidence](docs/TESTING.md).

## Twilio trial

The [trial](https://www.twilio.com/docs/usage/trials/try-out-whatsapp) accepts one approved tester until a fixed expiry time. The handler generates TwiML guidance for HELP, LIST and example issues using the 28 topics. It has no access to report records, staff commands or account linking. Test with synthetic messages only.

For an independent deployment, replace the example site origin in `app/trial-whatsapp.ts` and the matching offline test URL in `scripts/check-trial.mjs`. Configure the signed inbound POST on your own host at `/api/whatsapp-demo`. The complete URL must match for signature verification. The endpoint stays disabled without private settings. Use a dedicated test account, an approved phone, the trial signing secret and an expiry. Keep credentials outside chat and source. Remove the webhook and temporary settings when finished.

For direct configuration, keep `TWILIO_TRIAL_AUTH_TOKEN`, `TWILIO_TRIAL_FROM` (one tester with country code) and `TWILIO_TRIAL_UNTIL` (UTC ISO 8601) in server secrets. To exercise the handler with fictional input, run `npm test`.

The manager panel also supports a 48-hour test without a permanent Twilio credential in Site settings. Use a fresh server-only 32-byte TRIAL_SEAL_KEY encoded as hex. Keep the three direct TWILIO_TRIAL settings unset. In Team desk, open WhatsApp staff and the Twilio sandbox panel. Enter the verified test number and sandbox number with country codes and the dedicated trial signing token. The settings are encrypted in private object storage. Only the expiry is returned. Use Disconnect sandbox to remove them immediately. Access stops at expiry and the next check clears the expired object. Only signed text requests from the approved phone to the assigned number are eligible for a reply. Never post a join code or the sandbox number publicly.

## Meta Cloud API for students

The public web assistant is at https://campusfix-rb-workspace.balancedcacao32.chatgpt.site/bot. It uses keyword matching for 28 campus topics in English, Hindi and Hinglish. Anyone can explore topics. A signed-in account is required to submit and track reports. Reports stay inside the project. Topic routing does not imply an arrangement with a college or an emergency service.

WhatsApp delivery requires an authorized Meta integration. Once connected, a student can use HELP or LIST without linking an account. Connect WhatsApp in the signed-in bot generates a single-use code valid for five minutes. LINK followed by the code connects the sender for 24 hours. The student link table stores a keyed digest of the sender identifier. Approved staff numbers have the staff command menu instead.

| Student message | Result |
| --- | --- |
| Hostel ka wifi nahi chal raha | Suggest a team and topic |
| REPORT wifi \| Main library \| Internet keeps dropping | Create an internal report for the linked account |
| MY | Five most recently updated reports |
| STATUS CF-A123456 | Check a report belonging to the linked account |
| UNLINK | Remove the number link |

The bot accepts text messages. Photos, feedback and reopening are on the web. Keep personal, sensitive and urgent matters out of the repair queue. Keyword matching cannot identify every sensitive situation.

## Connection status and limits

The callback check only needs WA_VERIFY_TOKEN. Team desk managers can request a 10-minute callback verification code under WhatsApp staff. Only paste it into the verification field in Meta. This code cannot authorize incoming or outgoing messages. Incoming messages remain disabled until the server has all five settings. The included bot test uses a simulated reply function. It never contacts a phone.

## Deployment reference

1. In a Meta business app set up WhatsApp Cloud API and an authorized business phone number. Use a dedicated number. Confirm consent with participating staff before assigning a number.
2. In the CampusFix Site server settings create the following secrets. Keep the values outside the ZIP, browser, chat and Git history.
   - WA_APP_SECRET is the Meta app secret for webhook signature verification.
   - WA_VERIFY_TOKEN is a private, unpredictable verification string also supplied to Meta.
   - WA_PHONE_ID is the numeric sending phone number ID, not its displayed phone number.
   - WA_ACCESS_TOKEN is a valid access token authorized to send WhatsApp messages.
   - WA_GRAPH_VERSION is a supported version selected in Meta, in vXX.X format.
3. Publish the updated Site environment and replace YOUR-HOST with your deployment hostname and register this HTTPS callback for WhatsApp Business Account messages.

   `https://YOUR-HOST/api/whatsapp`

4. Verify the callback, subscribe to the messages field and ensure the app is subscribed to the correct business account. The manager panel reports whether settings are present. It cannot certify actual delivery.
5. In Team desk open WhatsApp staff. Save a test employee name, full international WhatsApp number and one assigned team. Confirm that the correct employee has access before using student data. Removing the number stops staff access. Public student help stays available. Saving it again replaces its team.
6. From the approved handset, send HELP, then LIST. Test a dedicated sample first. Confirm status in the app and verify that a second team cannot access the same job. Check delivery on the phone. No automatic broadcasts or outbound job alerts are implemented.

## Employee reference

| Send | Result |
| --- | --- |
| HELP | Short menu |
| LIST or KAAM | Five active jobs, urgent ones first |
| LIST 2 | Next five jobs |
| VIEW CF-A123456 | Title, location, priority and state |
| START CF-A123456 | Start an open job |
| NOTE CF-A123456 Valve ordered | Add a student-visible note |
| DONE CF-A123456 Replaced valve | Resolve a job in progress |

Replace the sample ID with one from LIST. Use only job information. An employee can see titles and locations within their team. Photographs, details, student identities and other queues stay out of bot replies. Students and managers can read repair notes. An employee can also use DEKHO, SHURU and PURA for VIEW, START and DONE.

## Technical checks

GET checks the verification challenge. POST checks the HMAC signature on raw bytes, the phone number ID, message timestamp and sender. Staff actions also check the assigned team. Student actions check the active account link and report owner. Edits require the current revision. The event ID in the private history prevents duplicate status edits on retries. Replies are synchronous. If delivery fails after an update, use VIEW to check the current state. Use a monitored delivery queue before relying on this for high-volume operations.

[Meta webhook verification](https://developers.facebook.com/docs/graph-api/webhooks/getting-started/) · [Meta Cloud API text messages](https://www.postman.com/meta/whatsapp-business-platform/request/8gvd47s/send-text-message)
