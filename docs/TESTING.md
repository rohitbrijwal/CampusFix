# Verification notes

The repository includes a runnable classroom demonstration, a public web assistant and two optional WhatsApp integrations. The tests below distinguish simulated requests from messages observed on a real phone.

## Reproduce the checks

From a clean checkout, run `npm run install:ci`, then `npm run verify`. Use a short Windows path and leave ports 8790 through 8792 available. Testing uses fictional accounts, a temporary local database and a local photo store. The messaging tests make no external sends.

| Check | How to run | What passed |
| --- | --- | --- |
| Static analysis | `npm run lint` and `npm run typecheck` | ESLint and TypeScript |
| Routing and bot logic | `npm test` | 28 topic keys, multilingual examples, sensitive topics, signed requests, duplicate events, staff access and account linking |
| Trial handler | `npm test` | 19 trial checks plus temporary configuration, encrypted storage, expiry and disconnect |
| Production bundle | `npm run build` | Worker, pages and API routes |
| Local integration | `npm run test:integration` after building | Student and manager permissions, stale updates, report state, photos, cross-account isolation, deletion and CSV comparison |

To watch a repair in the interface, run `npm run demo` and open the two local tabs listed in the [README](../README.md). In a second terminal, `npm run test:demo` creates one labelled repair, walks through its states and withdraws it. The full integration suite uses its own temporary directory under the system temp folder.

## Why location matters

A bathroom can contain a broken bulb, a leaking tap or an empty soap dispenser. Routing every message containing “bathroom” to the washroom queue misses the actual fault. [The routing tests](../scripts/check-bot.mjs) include English, Hindi and Hinglish examples that combine a location with a specific item. Keyword rules still miss unfamiliar wording. The student reviews the suggestion before filing.

<img src="mobile.png" width="290" alt="A student describes a hostel Wi-Fi outage in Hinglish and sees the IT support suggestion before signing in">

## Survey regression test

The [public survey sample](../tests/survey/README.md) contains 108 responses from the [NYC 311 Resolution Satisfaction Survey](https://data.cityofnewyork.us/d/5ijn-vbdv). It contains 12 rows for each of three categories in each year from 2023 to 2025. The fixture uses a public reference, month, year, borough, issue and answer, plus the project's expected category and team.

| Run | Comparisons matched | Sum of ratings | Duplicate ratings blocked | Simulated reopenings |
| --- | ---: | ---: | ---: | ---: |
| 1 | 108 / 108 | 271 | 108 | 61 |
| 2 | 108 / 108 | 271 | 108 | 61 |
| 3 | 108 / 108 | 271 | 108 | 61 |

The [replay](../tests/survey/replay.mjs) submits each labelled civic category, checks team assignment, simulates resolution, saves the score and tries to rate it twice. For scores of 1 or 2, the test requests a reopening. The app lets the reporter make this decision. Each result is compared with the [324-row reference CSV](replay.csv).

This is a repeatability check on a fixed sample. It cannot establish language accuracy, student satisfaction, real repair outcomes or college participation.

## WhatsApp observations

On 27 December 2026, a single approved tester sent a Hindi library Wi-Fi issue and a Hinglish tap leak. Twilio recorded both inbound messages. The manager panel showed **IT support** and **Maintenance**, respectively, about two seconds after receipt in each example. Two observations do not establish a latency guarantee.

A separately selected provider template showed **Delivered**. Free-form automatic replies from the custom handler did not reach the test phone. The [trial](https://www.twilio.com/docs/usage/trials/try-out-whatsapp) stayed restricted to the tester. The Meta route was tested with simulated events. Live Meta delivery remains unverified. The public demo runs on the web.

No personal phone numbers, verification codes, provider logs, private credentials or student complaints are part of the test fixtures.
