# NYC 311 repair feedback sample

[City of New York, 311 Resolution Satisfaction Survey](https://data.cityofnewyork.us/d/5ijn-vbdv) · [Public API](https://data.cityofnewyork.us/resource/5ijn-vbdv.json)

Run `npm run verify` from the project root after installation. The replay uses a local database. Read the [verification notes](../../docs/TESTING.md) for the complete method.

For each of 2023, 2024 and 2025, take the first 12 rows by ascending unique_key with a borough and satisfaction answer for each of three issues. Keep only the reference, year, month, borough, issue type and rating. Category and team are CampusFix annotations. Street Condition maps to Roads & paths and Public works. Dirty Condition maps to Cleaning and Waste services. Water Leak maps to Water & plumbing and Water services.

Strongly Disagree through Strongly Agree are mapped to 1–5. Routing is checked against the three explicit mappings. Resolution and reopening are simulated to test the code. Actual municipal routing, repair success, satisfaction of campus users and student adoption cannot be inferred. This is an intentionally balanced test fixture, not a random sample.

The saved JSON reproduces the exact run even if the public source is updated.
