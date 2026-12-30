# Sangam Yatra

A bilingual trip planner for Gaya Ji and Bodh Gaya, with a separate, single-owner desk. This is a manual booking pilot. The temple artwork is illustrative. No providers, testimonials, rates, contact numbers or login credentials are seeded.

## Operating the site

Open **/admin** on the same domain. There is no public registration for owner access. After initial setup, routine changes happen here without editing files, running commands or redeploying.

- **Requests** shows requests, accepted quotes awaiting confirmation, completed trips, reviews, messages and private financial records. Search by caller, phone, date, status or reference. Totals cover the current page of up to 100 requests. The net figure uses recorded receipts less refunds, provider costs and other expenses.
- **Assisted booking** creates a plan with the caller's permission. Copy the private link before leaving. Give it only to the verified traveller. It lets them review and accept the quote and exchange messages. Treat it as a password.
- **Listings** manages stays, Pandas, guides, rides, meals, puja materials and bundles. Start with a draft. Use only authorised HTTPS pictures. Check rates, identity, routes, local facilities and consent before publishing. Specify accessibility, early check-in charges, pickup points, languages and inclusions. Use the equivalent separate price for a package only when you can substantiate the savings. Unpublish services whenever unavailable.
- **Applications** lets you review potential partners, shortlist or decline them, and begin a draft. Applications are private.
- **Settings** controls announcements, help number, hours, budget choices, additional terms, new enquiries and partner intake. Leave the number blank to hide calls. Set a new owner password here to invalidate previous sessions. Use a unique, random password saved in a password manager.

Check the desk regularly. Use **Refresh** for new messages and changes. Before confirming, contact each provider independently and reserve capacity. Specify all charges, exclusions, timings, any optional dakshina, cancellation and refund terms in the quote. A traveller can accept only the latest quote. Only the owner can confirm after acceptance. For material changes after acceptance, agree on cancellation and make a fresh request. Complete the trip after fulfilment to enable one review.

## One-time hosting setup

The planner, local saved plans, bilingual interface, itinerary suggestions and sharing work with no secrets. The API keeps partner listings and online enquiries closed when its database or owner access is missing. A missing phone number displays **Booking help**. No existing customer tables, directory records or users are imported or deleted.

1. Deploy as a Next.js project on a Node 22 server with HTTPS. Use the default project root and lockfile.
2. Review [db/schema.sql](db/schema.sql) and apply it once in the SQL editor of the intended Supabase project. It adds a separate sy_records table with row-level security and service-only grants. Do not reuse an unrelated table with that name.
3. In your hosting dashboard set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SY_ADMIN_PASSWORD. Use a server-only secret key and a unique random initial password of 16–256 characters. Keep credentials out of GitHub, client code and chat. SY_SUPPORT_PHONE is optional and seeds the public number before settings are first saved. Leave SY_TEST_STORE unset.
4. Redeploy for the initial environment change. Sign in through /admin and rotate the initial password in Settings. The host password remains the signing secret. Once rotated, the database password verifier supersedes the initial password. Changing the host secret invalidates cookies and does not override the new password.
5. Test on an isolated staging database first. Verify the public planner, applications, customer messages and booking sequence in a separate private window. Confirm owner access, session expiry and a signed-out request. Check privacy notices, retention, backups, cancellation rules, abuse protection, local support coverage and commercial hosting terms before accepting real customers.

Owner cookies are HttpOnly, same-site and expire after eight hours. An updated password invalidates previous sessions. Keep the host and database accounts protected with MFA. The API rate limits are per process. Configure shared login throttling and body size limits at the hosting edge before a public campaign. Only accept trusted proxy headers.

## Privacy and limitations

- The browser stores city-specific carts, favourites, preferences, plans and private access keys. Clearing browser data removes access. There is no guest account recovery. Never enter documents, payment credentials or secrets in chat. Only the guest capability and the owner can open the request thread. The verification QR discloses a reference, status and amount only. It is a booking check, not a payment receipt.
- Google Maps directions open externally when the owner provides an address. Images use the provider URL. Do not use private addresses or unapproved media.
- Prices are estimates. The planner considers published offers by group size, nights, vehicle capacity and quantities. It leaves unmatched and distance-based items for a quote. Beds and rooms use a minimum of one night. Availability is manual. The app does not allocate rooms or guarantee stock.
- Payment collection, automated refunds and settlements, provider dispatch, GPS tracking, live alerts, third-party sign-in and automated recommendations beyond the price rules remain outside this pilot. The accounts form records offline amounts only. No transfer happens here.

## Local checks

Use Node 22, then run `npm ci`, `npm run typecheck`, `npm test` and `npm run build`. Run `npm run dev` for development or `npm start` after building.

For local testing only, copy .env.example to .env.local and set SY_TEST_STORE to `fictional-only` with a disposable local owner password. Leave both Supabase variables empty. This uses an ignored, single-process JSON file in .local-data and is disabled on Vercel. Use only fictional data and bind to localhost. The automated tests use a separate temporary directory.

## Family travel tools

From **My trips → Family itinerary**, choose a plan for either or both cities. This view sorts by arrival, flags overlaps, adds the two budget ceilings when both are set and creates a print-friendly plan. The share sheet excludes enquiry links, keys, chats and contact fields. **Help → Maps & directions** opens Google Maps for a landmark, optionally with a selected starting point. Neither tool requires an account.
