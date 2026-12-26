# Halsted Cycles • Chicago repair estimator

[Open the live estimator](https://halsted-cycles.ahmedmustafa9717.chatgpt.site)

This is a single-page, client-side estimator for a fictional bike shop in Lincoln Park. Choose services or tap a symptom, choose a Chicago drop-off slot, and show the resulting pass at the side door. Guests can use every estimator feature, including three editable example quotes. Optional rider accounts save one repair list. Reloading it recalculates the estimate for the selected slot. There are no payments or bookings.

## Run locally

Serve the static `dist` directory over HTTP. No installation or build is required.

```sh
python3 -m http.server 8080 --directory dist
```

Open http://localhost:8080. The static server supports guest estimates. Use Node.js 22.12 or newer for account tests.

```sh
npm ci
npm test
```

## Shop rules and assumptions

The six services, prices, stock, hours and contact details come from the Halsted Cycles client pack. The stock switch previews an order delay only. It does not query a live inventory system.

- All time calculations use America/Chicago. Drop-offs use 15-minute slots through the next 30 days. Sundays are closed. Weekday priority is 8–9:30 AM.
- A tune-up with brake pads, a chain or both gets a single $10 discount. Combined jobs use the latest individual completion time.
- Tune-ups dropped off before 10 AM are ready by 5 PM that day. Later tune-ups and wheel truing use 5 PM the next business day. Saturday deadlines are capped at the 4 PM close.
- Flats require two full hours before closing. Chain replacements use one working hour, resuming at opening if necessary.
- In-stock brake pads are ready by close for drop-offs before 2 PM. Later drop-offs use the next business day's close. Ordered pads use closing time two business days later.
- A drivetrain clean is due at the same time on the next business day, bounded by that day's opening and closing. A pickup at closing is a deadline. Riders are advised to call ahead.
- The estimate uses the selected start time. Pass windows are capped at closing and relevant cutoffs. No holiday exceptions were supplied.

## Files and credits

- `dist/shop.mjs` contains the catalog and scheduling logic. `shop.test.mjs` exercises cutoffs, opening times, daylight saving time, weekend rollover, pricing and all 64 baskets in both stock states.
- `dist/app.mjs`, `index.html` and `style.css` handle the interface. `art.mjs` contains inline SVGs.
- The three shop photos and footer mark are from the client pack. The illustrated Chicago skyline and bicycle are generated artwork. Inter and Anton are served locally with their accompanying font licenses.

## Rider accounts

Netlify serves dist and deploys netlify/functions/rider.mjs with Netlify Blobs. Use the same HTTPS domain and a passkey-capable browser for registration and sign-in. Keep your passkey. There is no email recovery. Sessions expire after seven days.

ChatGPT Sites uses its own sign-in and R2 storage. Run node build-site.mjs for the Sites worker only. Accounts and saved lists are separate between hosts.
