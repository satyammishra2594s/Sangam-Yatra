# Sangam Yatra

A multilingual trip planner for Gaya Ji and Bodh Gaya, with a separate, single-owner desk. This is a manual booking pilot. The temple artwork is illustrative. Real provider listings, rates and contact numbers start empty.

## Client walkthrough

Open **/demo#cart**, choose **Try a sample cart**, then **Purchase → Review purchase → Continue to payment**. UPI is the default. Keep it selected or choose a test card or net banking, then press **Simulate payment**. The optional failure switch demonstrates retry. All amounts, providers and reviews here are fictional. No payment service, bank credentials or real booking API is involved. Use **Track sample ride** after checkout or open **/demo#tracking** to play a sample journey in GPS or keypad mode. Show the receipt, finish the trip and leave a review. **Restart** clears demo data in this tab.

The main cart has a **Purchase · Demo only** shortcut. It maps services to example rates and sample accommodation dates in the demo. It leaves the original plan intact. Direct enquiries and provider applications start paused in production.

## Operating the site

Open **/admin** on the same domain. There is no public registration for owner access. After initial setup, routine changes happen here without editing files, running commands or redeploying.

- **Requests** shows requests, accepted quotes awaiting confirmation, completed trips, reviews, messages and private financial records. Search by caller, phone, date, status or reference. Totals cover the current page of up to 100 requests. The net figure uses recorded receipts less refunds, provider costs and other expenses.
- **Assisted booking** creates a plan with the caller's permission. Copy the private link before leaving. Give it only to the verified traveller. It lets them review and accept the quote and exchange messages. Treat it as a password.
- **Listings** manages stays, Pandas, guides, rides, meals, puja materials and bundles. Start with a draft. Use only authorised HTTPS pictures. Check rates, identity, routes, local facilities and consent before publishing. Specify accessibility, early check-in charges, pickup points, languages and inclusions. Use the equivalent separate price for a package only when you can substantiate the savings. Unpublish services whenever unavailable.
- **Applications** lets you review potential partners, shortlist or decline them, and begin a draft. Applications are private.
- **Settings** controls announcements, help number, hours, budget choices, additional terms, new enquiries and partner intake. Leave the number blank to hide calls. Set a new owner password here to invalidate previous sessions. Use a unique, random password saved in a password manager.

Check the desk regularly. Use **Refresh** for new messages and changes. Before confirming, contact each provider independently and reserve capacity. Specify all charges, exclusions, timings, any optional dakshina, cancellation and refund terms in the quote. A traveller can accept only the latest quote. Only the owner can confirm after acceptance. For material changes after acceptance, agree on cancellation and make a fresh request. Complete the trip after fulfilment to enable one review.

## One-time hosting setup

The planner, local saved plans, multilingual interface, itinerary suggestions and sharing work with no secrets. The API keeps partner listings and online enquiries closed when its database or owner access is missing. A missing phone number displays **Booking help**. No existing customer tables, directory records or users are imported or deleted.

1. Deploy as a Next.js project on a Node 22 server with HTTPS. Use the default project root and lockfile.
2. For the small production pilot, connect a dedicated **private** Vercel Blob store to Production only. Enable Vercel OIDC for that deployment. The SDK uses the store ID and short-lived workload identity. Leave the Supabase service role and the local test flag unset. Redeploy after connecting. Restrict app deployment and storage administration to trusted people with MFA.
3. Open **/admin**. The server initializes one random activation code in the private store. In the project’s Storage dashboard open **Manage Blobs → pilot → access.json**. Privately copy the activation field into the site, enter your username, set a unique password of at least 16 characters and confirm it. Do not send the file, its contents or a screenshot to anyone. The server replaces the code with a salted scrypt verifier and session material. Delete any temporary download. Sign in and use **Settings → Change owner password** for future changes. Do not remove or replace the access record.
4. The optional SY_SUPPORT_PHONE sets the public help number until the first settings save. For a server without a Vercel Blob connection, the previous Supabase backend is still supported using [db/schema.sql](db/schema.sql), NEXT_PUBLIC_SUPABASE_URL and a secret server credential with access to sy_records. The activation field is in the access row. Do not connect unrelated databases or give public and preview clients privileged keys.
5. Test on an isolated staging database first. Verify the public planner, applications, customer messages and booking sequence in a separate private window. Confirm owner access, session expiry and a signed-out request. Check privacy notices, retention, backups, cancellation rules, abuse protection, local support coverage and commercial hosting terms before accepting real customers.

Owner cookies are HttpOnly, same-site and expire after eight hours. An updated password invalidates previous sessions. Keep the host and database accounts protected with MFA. The API rate limits are per process. Configure shared login throttling and body size limits at the hosting edge before a public campaign. Only accept trusted proxy headers.

## Privacy and limitations

- The browser stores city-specific carts, favourites, preferences, plans and private access keys. Clearing browser data removes access. There is no guest account recovery. Never enter documents, payment credentials or secrets in chat. Only the guest capability and the owner can open the request thread. The verification QR discloses a reference, status and amount only. It is a booking check, not a payment receipt.
- Google Maps directions open externally when the owner provides an address. Images use the provider URL. Do not use private addresses or unapproved media.
- Prices are estimates. The planner considers published offers by group size, nights, vehicle capacity and quantities. It leaves unmatched and distance-based items for a quote. Beds and rooms use a minimum of one night. Availability is manual. The app does not allocate rooms or guarantee stock.
- Real payment collection, automated refunds and settlements, automated dispatch, live alerts, third-party sign-in and automated recommendations beyond the price rules remain outside this pilot. The accounts form records offline amounts only. No transfer happens here.

## Local checks

Use Node 22, then run `npm ci`, `npm run typecheck`, `npm test` and `npm run build`. Run `npm run dev` for development or `npm start` after building.

For local testing only, copy .env.example to .env.local and set SY_TEST_STORE to `fictional-only` and activate a disposable local account with the activation field from the access record in .local-data/test.json after opening /admin. Leave both Supabase variables empty. This uses an ignored, single-process JSON file in .local-data and is disabled on Vercel. Use only fictional data and bind to localhost. The automated tests use a separate temporary directory.

## Family travel tools

From **My trips → Family itinerary**, choose a plan for either or both cities. This view sorts stays by check-in, flags overlapping stays, adds the two approximate budgets when both are set and creates a print-friendly plan. The share sheet excludes enquiry links, keys, chats and contact fields. **Help → Maps & directions** opens Google Maps for a landmark, optionally with a selected starting point. Neither tool requires an account.

## Ride updates and limits

Assign a driver only to a confirmed ride, with consent. A keypad driver can report by phone. Verify the caller and enter their milestone and landmark in the owner desk. A pin is optional and labelled as a phone report. For a smartphone, privately share the individual 12-hour driver link. Sharing requires geolocation permission and the driver page in the foreground. Ask drivers to use it only when safely parked. Reassignment invalidates old links. Travellers open My trips → Status & messages. Only the latest fix is kept. After 45 seconds it is marked delayed and after 90 seconds it disappears. It is cleared on a confirmed stop or on the next successful cleanup read after expiry. Interrupted connections can leave an older point in storage until cleanup.

Embedded street maps use Leaflet and OpenStreetMap tiles. Tile requests disclose the network address and viewed map area to the tile provider. Follow the [tile policy](https://operations.osmfoundation.org/policies/tiles/) and arrange production map capacity before launch. The timeline works without map tiles.

The private store uses conditional writes and one file per record type, capped at 4 MB each. It is for limited demonstrations and testing. Ongoing GPS writes can exhaust free storage operations and competing edits can require a refresh. Before commercial use move high-volume records to a transactional store, add shared rate limits and retention cleanup, review hosting terms, and test field conditions. Keep real intake paused during demonstrations.

## Planning, food and local rides

Open **/demo#planner** for the flip cards. Gaya Ji offers accommodation, Pinddaan with a Panda, a ride and meals. Bodh Gaya omits Pinddaan. Guides and puja kits are optional extras where available. Save each choice or skip, then use Review to return to any step. Group size and the budget suggestion are available above the cards. Dates only apply to accommodation, including packages containing a stay. Removing the last stay clears the dates. The owner’s assisted booking form follows the same rule.

For an independent ride use **/#local** or **/demo#local**. A local ride keeps the existing cart intact. Unavailable live service leads to a labelled preview. The demo simulates UPI and shows the gross ride fare as an earnings preview after acceptance. No funds move. Use live bookings only with verified partners and agreed rates.

Choose current location, a landmark, a street map pin or Google Maps for each route. Pickup GPS requests a fresh, high-accuracy fix and requires manual correction or a retry if reported uncertainty exceeds 50 m. Google Maps opens externally for place search. Paste a pin link or decimal coordinates and confirm the point. The parser ignores camera positions. For Google short links only, the server requests the fixed short-link host and reads the redirect without following it. Links that omit the coordinates require manual pinning. Opening route directions shares the chosen stops with Google.

Try the interactive planner in **/demo**, or open **/demo#meal**, **/demo#ride**, **/demo#stay** and **/demo#guide**. Enter one count including children. The approximate budget applies to the group. Plans compare combinations on either side of the target and prefer the cheaper tie. Explicit selections stay fixed. To keep large catalogs responsive the matcher limits the set of intermediate totals, so extreme cases may be approximate. Prices without a listing require a quote.

In **Listings**, add a hotel or restaurant and each dish, price and map coordinates. **Add another dish here** reuses the venue. Use the hotel selector to inherit its coordinates and enable room service where supported. Extras such as drinks can be excluded from automatic meal planning. The pilot supports up to 500 listings within the request size limit. The distance order uses straight-line distance from a landmark, the hotel, or an optional browser location. Confirm the guest with hotel staff before delivery. A food request never grants access to a hotel room or authorizes a room charge.

Set vehicle class, seats and fare in Listings. The ride estimate uses straight-line distance multiplied by 1.3, rounded up to the next 0.1 km. A return trip doubles distance and base fare. This is a planning estimate, not street routing or a guaranteed price. Confirm the actual fare and partner payout before accepting a trip. Pickup and drop-off pins are private trip data. Use fictional places during demos.

**Drivers** creates individual 12-hour shift links. Verify each driver and agree rates first. Deliver each link privately. The driver opens it on a smartphone, grants location access and stays on the page. On an owner-confirmed trip with a priced ride and stops, the traveller chooses **Find nearest driver** when ready. The nearest available driver matching city, vehicle class and group size within 10 km has 35 seconds to accept. The traveller page must stay open for retries. Driver availability expires after 75 seconds without a fresh location. Last known points may remain in storage until a subsequent write. On acceptance, use the driver tracking page. For groups needing multiple vehicles, unavailable drivers or keypad phones, use assisted dispatch in Requests. No background push, calls or SMS are sent automatically. Each driver refresh and tracking update uses hosting operations. Check quotas before recruiting a larger fleet.

The active pilot uses private Vercel Blob. For optional older Supabase installations, a database administrator must allow the additional fleet record kind in the existing table check constraint before enabling shifts. The analytics setup below is independent of the fleet store.

### Visitor choices and meal handoff

Choose multiple purposes in the planner or tick individual services directly. The reasons stay on this device. Local travel suggests just a ride. No accommodation dates are needed for a meal, a guide or a ride alone.

For meals, set the full address, entrance instructions, public kitchen phone if authorised, and the map pin under Listings. The booking takes a snapshot. Before you send a quote, confirm each kitchen, address, landmark, local serving time and Hindi directions, including meals in packages. Changing the address or venue in a quote clears the original pin. The confirmed guest can reopen My trips → Status & messages for a walking or driving route, a Hindi destination card and a link to support. Room service shows hotel instructions instead. Demo prices, locations, rides and payments are illustrative.

## Owner analytics

Open **Owner desk → Analytics**. The main guest interface offers English, Hindi, Thai and Simplified Chinese. Provider descriptions, user-entered text, local names and some secondary strings retain their source language. Select the language in the header or menu. Demo and normal preferences are stored separately.

- **Visitors** measures consenting browsers across 30-minute sessions. The active count uses visible tabs seen in the last two minutes. Date filters use the start of a session in India time. New browsers first appeared in the selected period. Geographic counts use approximate Vercel network locations and can be unknown. Only aggregate counts of distinct booking contacts are returned. Numbers may be shared by a family or change over time. Guest checkout has no registration count.
- **Bookings** uses real requests from every page of the existing store. Confirmed and completed requests contribute booked value. Pending includes requests, quotes and accepted quotes. Conversion counts measured sessions with a linked confirmed or completed booking. Incomplete plans and abandoned carts require 30 minutes without progress and no submitted request in that city. Multi-select reasons and services overlap. Daily, Monday-based weekly, monthly and annual series compare with the preceding period of equal length.
- **Revenue** uses changes to cumulative amounts in **Requests → Private accounts** on the day recorded. Enter receipts, provider costs, refunds, other expenses and any included commissions. Platform revenue is receipts less refunds and provider costs. Net subtracts recorded expenses. This is a cash view and can be incomplete until costs are reconciled. Earlier undated amounts are flagged. Gross booking value uses the original request date. The demo never contributes to reports.
- **Providers** uses the name and type captured from Listings at booking. Use consistent, distinct business names. Record provider decisions, documented complaints and feedback under Private accounts. Direct fleet acceptances and declines are recorded automatically. Single-service ratings also use guest reviews. Multi-service receipts, costs and refunds must be fully allocated to reconcile with totals, or left blank. Rows show the count of unallocated paid lines. Assign an optional promotion name and original price to compare offers. Package savings use published equivalent individual prices.
- **Tourism** accepts a UTF-8 CSV with header `month,destination,domestic,international`. Use YYYY-MM and Gaya, Bodh Gaya or Pitrapaksha Mela Gaya. Provide a publication reference, whole visit counts without separators, blanks for missing counts and no rows for unpublished months. Only enter zero for confirmed zero visits. Verify the source before importing. Preview replacements before saving. An import replaces matching month and destination rows. Use the event checkbox under Private accounts for Gaya Mela requests. Never add event traffic to total city visits. The seasonal baseline requires two prior observations of the same month per destination and segment. It predicts visits and cannot establish unique people, bookings or profit.

### Analytics storage

Use [db/analytics.sql](db/analytics.sql) for a separate Supabase analytics table. The existing Vercel Blob pilot keeps credentials, trips, accounts and catalogue data in its private store. A scoped SQL function accepts a server-only credential for visits and tourism. On a fresh install, provision a high-entropy random token privately, store only its SHA-256 byte verifier under the name `production` in `sy_metrics_private.keys`, and set SY_ANALYTICS_URL, SY_ANALYTICS_PUBLIC (project publishable key) and SY_ANALYTICS_KEY (token) as production server variables. Keep secrets out of code, client variables and logs. Existing all-Supabase installs can also use their server role with the new analytics table. No external analytics tracker is required.

The consent switch is optional and reversible. DNT and Global Privacy Control disable measurement. Visit records use random identifiers, service categories, selected reasons, coarse network location, activity times and progress flags. They exclude raw IP addresses, coordinates, referrers, booking contact details and free text. A booking may reference its session for conversion. Revoking stops future measurements and clears the local identifier. It does not erase prior measurements. Define a retention policy before a public campaign. Back up reports and review storage usage. API reports read in pages of 100 and are designed for pilot traffic. At higher volumes, move to database aggregates and a retention schedule. Restrict hosting logs and database access to trusted administrators.
