# FarmConnect

The React frontend and Express backend are independent npm projects.
Use Node.js 22.13+ (Node 24 LTS recommended) for built-in SQLite.

## Structure

- `frontend/`: the existing React application, assets, and dependencies.
- `backend/`: Express, SQLite by default or opt-in PostgreSQL, session cookies and server-side provider integrations.

## Selling and planning

- **Market** has Buy, Sell, Requirements and Prices tabs. Open a seller or
  operator profile on a listing and choose **Public business profile** to see
  their public name, photo, active listings and accepted deal count. This count
  includes buying and selling, not proof of completed sales. The profile is
  unavailable without active listings and excludes contact and negotiation details.
- **Market → Prices → Smart selling advisor** compares the same lot at different markets.
  Enter prices per kg and total transport and fees per market (enter 0 if none).
  **Mandi prices → Trends & value** also offers this comparison for matching
  dated reports, converting prices per 100 kg using the harvest weight.
  Highest net means estimated sale proceeds after selling costs, not farm profit.
- **Market → Requirements** requires a completed mobile
  profile. Buyers post a crop, kg and target ₹/kg in their profile district.
  Each grower can offer once for the full lot. Only the recipient can counter
  or accept the current price. Either participant can end that negotiation.
  Acceptance closes the request and reveals phone numbers only to the matched
  pair on this board; it does not place an order or process payment. Open crop
  listings and buyer requests refresh every 30 seconds while visible and online.
  Manual refresh remains available. Do not put contact details in crop names.
- Profile setup, **Sell** and new buyer requests use **Continue** and **Back**.
  **Show all fields** switches to a single form without losing entered values.
- **Home → Smart farm planner → Crop profitability calculator** uses acres,
  expected kg/acre, total season costs (including selling costs) and price/kg.
  Break-even rounds up to the next paise. Calculator inputs stay on the page.

Restart the backend after upgrading. SQLite creates the tables on startup.
For existing PostgreSQL installations, run `backend/postgres-requests.sql`
once as the schema owner, then reapply `backend/postgres-grants.sql`.
Fresh `npm.cmd run db:postgres` installations include both tables.

## First run without paid services

Open two PowerShell terminals at the repository root. Run `npm.cmd ci` in
each application directory on a fresh checkout. Stop old development servers
before restarting; the React proxy is loaded only at startup.

Backend terminal:

```powershell
cd .\backend
npm.cmd run dev:local
```

Frontend terminal:

```powershell
cd .\frontend
npm.cmd run dev
```

Open http://localhost:3000/account. Enter a fictional 10-digit Indian mobile
number starting with 6–9. **No SMS is sent in local mode.** Read the six-digit
code in the backend terminal; it expires after five minutes or five attempts.
Save your name, state and district. Local mode uses `backend/data/development.sqlite`,
separate from `backend/data/farm.sqlite`. Never expose the local server or use
real personal information in test mode. Anyone with access to its terminal
can sign in to test accounts. Local mode refuses production startup.

1. Home, Market, My Farm and Tools are the four main tabs.
   Home shows local weather, voice search, guides and shortcuts. Signed-in farmers
   see acreage, active crop count, overdue and pending task counts, the first two
   unfinished tasks and up to three upcoming harvests with days remaining.
   Tap a task or harvest to open its calendar day. The private Home summary
   excludes the ledger; financial reports stay in My Farm.
   When Gemini is configured, signed-in users can choose **Scan crop** on Home,
   select a crop and preview a photo. Analysis requires explicit consent and submission.
   Home shows district-available demo supplies using this browser's shopping
   preferences. Select **Home → Shop** (`/fertilizers`) to browse the full catalogue.
   Enter a delivery PIN first for dealer stock. Expand **Crop input guide** for
   educational examples, or choose a crop to open matching references automatically.
   **Sort & filter** in the demo shop, Market and Tools shows the number of
   active options inside it, even when closed.
   Open a product for details or tap the heart to save it.
   Add a pack on the product page and adjust the quantity to see that
   product's subtotal. View cart shows the total for all products.
   Signed-in favourites are stored in the selected database (`favourites`) and refreshed
   when opening the shop or Favourites. Existing account saves are imported
   once from this browser. Guest favourites and the last six views stay local.
   Use A+ for larger text; A− restores the default. Under Seeds and supplies,
   My crop shows matching examples and general supplies, not a prescription.
   Suggestions rank categories by recent views, favourites and products
   in the signed-in account's last six non-cancelled test orders. The shop requests only
   product IDs from those orders. It excludes those products, viewed and
   saved items, cart items and anything outside the selected district's
   stock. These are shopping suggestions, not crop advice.
   Photos show related plants or materials,
   not actual merchandise. Use the bin button to remove a whole cart line.
   Use the Demo shop shortcut to skip the crop guide. Filter demo products
   by shop, category or maximum pack price. Search can combine shop, product
   and pack size (for example, `Green Acre 5kg`). Compare prices per kg or
   litre on cards and product pages. Sort and budget use the full pack price.
   The cart shows pack price
   times quantity and lists products unavailable in the chosen district.
   On mobile, use Order summary to skip multiple cart lines. Review each line
   total and enter a fictional address and a valid six-digit test PIN to enable submission.
   Sign in to save a cash-on-delivery test order. Use fictional addresses
   only. The cart stays in the current browser tab; order history is stored
   per account in the selected database (`demo_orders`). No payment, delivery or real sale
   occurs. Open My orders from the cart or profile to cancel a test order.
   On My orders, expand **Delivery address** to see the address and PIN for
   an individual test or dealer order.
   Confirmed cancellations remain in history with their cancellation time;
   no refund is needed because no payment was collected. Find local weather on Home.
   The location selector defaults to the signed-in profile. A manual selection
   applies across tabs until reload and does not change your profile. Your
   district and state are sent to Open-Meteo for weather; device coordinates
   are used only if you choose the location button. Device location requires
   browser permission and device location services; a granted browser permission
   alone does not guarantee a position. On Windows, check **Settings > Privacy &
   security > Location**. If the integrated browser cannot provide a position,
   open the site in Edge or Chrome and allow location, or enter a nearby town.
   **Farm reminders** use Open-Meteo observations and up to seven days
   of forecasts, or up to three days from WeatherAPI.com when enabled.
   These are planning prompts, not official weather warnings.
   Heat starts at 35°C, wind at 20 km/h, likely rain at a 60% daily
   maximum probability, and high humidity above 85%. Warm days (30°C or
   higher) with at most 20% rain chance prompt a root-zone moisture check,
   not automatic watering. The outlook uses forecast highs and maximum wind.

   For signed-in users, current heat or wind and today's likely rain are
   grouped into one bell reminder after a weather check. It stays in memory
   in the current tab for up to an hour, not in the order database. Changing
   farm area or signing out clears it. Check Home again for fresh conditions;
   there is no background location tracking, SMS or push delivery.
   The weather card distinguishes blocked permission, unavailable device location
   and timeouts. District demo stock is
   defined in `backend/shop.js`. Changing districts can block checkout for unavailable items.
   In Tools, choose **Offer a service** and post one listing per tool with
   the operator's rate per acre or hour, including the operator. **Browse by tool**
   shows illustrated cards with matching service counts and rate ranges.
   Scroll across or choose **View all**, then filter by tool and **Per acre**
   or **Per hour**. Select a tool again to remove just that filter. **Offer a service**
   starts with the selected tool and rate unit. Operators can preview and
   publish one optional public equipment photo (JPEG, PNG or WebP up to
   15 MB) per listing. Only upload photos you have permission to publish.
   Photos are resized, stripped of metadata and hidden when the listing
   is deactivated or the account is suspended. The operator's profile
   photo is separate. **My bookings & requests** expands above the gallery.
   The separate [Tamil Nadu
   Agricultural Engineering Department schedule](https://aed.tn.gov.in/en/services/evaadagai/land-developement/)
   is an undated reference, not a local operator quote. It never sets booking totals.
   Machinery references for the illustrations (TNAU AgriTech):
   [groundnut harvester](https://agritech.tnau.ac.in/agricultural_engineering/agriengg_fmp_harvesting_td_gnut_harvester.html),
   [seed planter](https://agritech.tnau.ac.in/agricultural_engineering/agriengg_fmp_sowing_bd_seed_planter.html),
   [rotary weeder](https://agritech.tnau.ac.in/agricultural_engineering/agriengg_fmp_weeding_interculture_power_rotary_weeder.html),
   [mini combine](https://agritech.tnau.ac.in/agricultural_engineering/agriengg_fmp_harvesting_minicombine.html),
   [chisel plough](https://agritech.tnau.ac.in/agricultural_engineering/agriengg_fmp_tillage_chiselplough.html),
   [turmeric harvester](https://agritech.tnau.ac.in/agricultural_engineering/agriengg_fmp_harvesting_td_turmeric_harvester.html),
   [broadcaster](https://agritech.tnau.ac.in/agricultural_engineering/agriengg_fmp_sowing_broadcaster.html),
   [groundnut thresher](https://agritech.tnau.ac.in/agricultural_engineering/agriengg_fmp_harvesting_gnut_thresher.html),
   [cono weeder](https://agritech.tnau.ac.in/agricultural_engineering/agriengg_fmp_weeding_interculture_conoweeder.html),
   [trencher](https://agritech.tnau.ac.in/agricultural_engineering/agriengg_fmp_tillage_tdtrencher.html),
   [dryland weeder](https://agritech.tnau.ac.in/agricultural_engineering/agriengg_fmp_weeding_interculture_dryland_weeder.html),
   [iron plough](https://agritech.tnau.ac.in/agricultural_engineering/agriengg_fmp_tillage_ironplough.html).
   In Market and Tools, filter for uploaded listing photos or sort by price
   within each unit. Seller and operator profiles link to the same member's
   other offers in the current results. These are not verification badges.
   Use Today or Tomorrow (India time) or choose another preferred service
   date. Selecting a date does not submit a request or guarantee availability.
   On Sign in, choose an optional goal to continue to the right page after
   signing in and completing name, state and district. Selling and equipment
   services require mobile sign-in. A goal is a shortcut, not a permanent role.
   Profile photos are optional. No listing is published by choosing a goal.
   Empty Market or Tools results offer wider searches without changing your
   saved location, and links to prices or equipment information. A failed
   request offers retry and offline guides instead of invented results.
   Under Market, select a crop type and enter the crop or variety
   name. Choose **Other crops** for produce outside the list. An optional
   public photo (JPEG, PNG or WebP up to 15 MB) is resized, stripped of
   metadata and stored in the selected database. Deactivation stops public photo access.
   Listings without photos use labeled illustrations, not seller images.
   The crop picker filters listings, not the separate dated mandi reports.
   Listings are publicly searchable by
   text, state and district. Signed-in users can retrieve a crop seller's
   phone number. Don't put private
   information in public descriptions.
2. With a second account, request a service using acres or hours (up to two
   decimal places), field location and preferred date (India time). The
   server calculates the total from the listing rate, rounded to the nearest
   paise. The operator sees the location and may approve multiple jobs on
   one day. After approval both parties can call to agree on timing.
   Approved jobs block listing removal until completed or cancelled.
   Old daily rentals are hidden from search, but their bookings remain
   accessible with the original inclusive date range and daily pricing.
   There are no online payments.
3. Choose English, Tamil, Telugu or Hindi in the header. Voice search uses
   the browser's speech recognition service if supported. Microphone access
   requires permission and localhost or HTTPS. Speech may be processed by
   the browser provider. Legacy catalog details, sample posts and some
   provider messages remain in English. Listings retain their original text.

## Smart farm planner

The crop guide keeps soil and season information visible. Expand **Varieties,
tips & more** for additional context. Crop and supply examples are not
customer-reviewed products; only the moderated dealer catalogue shows
customer ratings.

Open **Home → Smart farm planner** (`/planner`) without signing in. Soil type
and Kharif/Rabi filters compare the eight existing crop guide examples.
The planner previews the first three matches; **Show all crops** expands
the remaining matches. In Seeds and supplies, expand **Usage, benefits &
example price** for the additional reference information.
Named state examples (including Telangana [rice](https://invest.telangana.gov.in/sectors/food-processing/)
and [cotton](https://invest.telangana.gov.in/sectors/textiles-and-apparel/))
and [Coimbatore district crops](https://coimbatore.nic.in/agriculture/)
are prioritised where available; other matches are general examples, not
district suitability predictions. Confirm local conditions with an extension
officer. The planner uses up to three fresh district forecast days and skips
weather-specific advice for stale forecasts.

Enter pH and the **lab's own** low/medium/high N, P and K ratings manually.
These inputs stay in page memory. The planner explains results without
prescribing doses. Select a need to find a scheme and verify eligibility,
deadlines and local participation on the official site.

## Search and sharing

Use **Share** on a crop or equipment listing, a dealer product, or a demo
product detail page. Copy its link, download a QR code as a PNG, or open
WhatsApp with the item title and link ready for review. Sending is manual.
QR generation runs locally. Links use the current site origin; use the
production site for printed codes. No contact record, search filters or
delivery PIN is attached.

`/marketplace?offer=ID` and `/tools?offer=ID` look up a single public
listing by kind and ID, independent of district filters. Removed or hidden
listings are unavailable. `/fertilizers?stock=ID` checks availability at
the recipient's PIN. `/fertilizers?product=ID` is a separate demo catalogue
link subject to district availability. Deploy the API and frontend together;
no database migration or WhatsApp API key is required.

Page links also work with a trailing slash, without losing headings, district
controls or query filters. Unknown routes show a localized recovery page with
Home and Market links instead of an empty screen. If this tab's saved demo cart
contains damaged data, the app resets that cart and displays a warning; saved
order history is unaffected.

Loading indicators show a slow-server explanation after ten seconds without
delaying ready content. A loading bar beneath the navigation stays visible
while page content is loading, including Home's farm supplies. It disappears
on completion or failure and respects reduced-motion preferences. Cached
pages that are ready immediately do not get an artificial loading delay.
API read requests stop after 90 seconds and can be
retried; writes such as orders are not automatically timed out or retried.
Account and district connection failures have separate in-page retry buttons,
so retrying does not reload the page or discard form inputs. Shopping stays
unavailable until the account check succeeds, preserving the saved cart.
Dealer stock checks show a pending label and prevent duplicate submissions
for the PIN currently being checked.

Profile edits and crop/equipment listing forms warn before leaving, closing an
edited listing form, signing out with profile edits, or reloading the browser.
Choosing **Stay on page** keeps the current form intact. Saving, publishing,
or explicitly discarding removes the warning. Browser reload/close warnings
use browser-provided wording and may require a prior user interaction.

Public listing text is restored from this tab's session storage, separately
for each account and listing kind. Failed publishing keeps the draft; successful
publishing, **Discard draft**, or signing out clears it. Closing a form keeps its
text for reopening. Listing photos have an unchecked **Keep this photo in my
draft on this device** option. Opting in keeps the prepared photo only in this
tab's account-scoped draft, not on the server; publishing, discarding or signing
out clears it. Unchecking or removing the photo removes it from the draft.
Without opting in, photos must be chosen again. Profile details, profile photos,
login codes and operator consent are never saved as drafts.
Storage failures show a warning instead of claiming the draft was saved.
The mobile header keeps the **Sign in / Profile** label visible.

`npm run build` in `frontend` runs `postbuild.js` to generate public page
metadata, the sitemap and a `noindex` fallback for non-public routes. Vercel
serves these HTML files before React runs, including for social crawlers.
Keep `src/pages.json` and `vercel.json` in sync when adding public paths.
Change the canonical origin in `src/pages.json` if the production domain moves.
After deployment, verify ownership in Google Search Console and submit
`https://farm-connect-oybh.vercel.app/sitemap.xml`. Indexing is not automatic
or guaranteed. `noindex` is not an access control.

## District discovery and agricultural sources

Expand **Local farm services** on Home for nearby searches and official links.

On Home, **Find nearby districts** requests location only after a tap. It
compares coordinates locally with approximate reference towns, showing up to
three supported districts within about 60 km of a reference point. This is
not a boundary lookup: confirm the district or use the manual selector.
The finder does not upload or store coordinates or edit the saved profile.
The separate weather location button still requests a coordinate forecast.
Reference points are rounded and adapted from [GeoNames](https://www.geonames.org/export/)
under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

When district snapshots are empty, Home checks saved statewide reports and
labels the other districts explicitly, without calling the live government feed.
Map searches open Google Maps only on click with the selected district and
state, not device coordinates. These are external results, not approved dealers
or bookable FarmConnect offers. Confirm availability before travelling.

Sources: [Telangana district directory](https://www.telangana.gov.in/about/districts/),
[state agriculture contacts](https://www.telangana.gov.in/departments/agriculture-and-co-operation/),
[Nizamabad laboratories](https://nizamabad.telangana.gov.in/departments/agriculture/),
[Jagtial extension services](https://jagtial.telangana.gov.in/agriculture-department/),
[Coimbatore crops](https://coimbatore.nic.in/agriculture/),
[FARMS machinery hire](https://agrimachinery.nic.in/Index/farmsapp),
[PPQS references](https://ppqs.gov.in/divisions/cib-rc/major-uses-of-pesticides)
and [myScheme](https://www.myscheme.gov.in/search). Directory links are not
real-time inventory, crop prescriptions or eligibility determinations.

## Install and use offline

Open the production site over HTTPS while connected. On supported browsers,
choose **Install FarmConnect** on Home when offered, or use the browser's
install menu. On iPhone or iPad use Safari → Share → Add to Home Screen.
Installation is optional. The development server does not register a worker.

Wait for **Offline guides** on Home before disconnecting. After setup, opening
the app without a connection leads to `/offline`. Crop guides, the sample
calendar, pest information, scheme summaries and the loan calculator work in
all four languages. Official links and voice recognition may require internet.
Use **Return online** after reconnecting. An open page is not automatically
reloaded on connection loss; save any work after reconnecting.

The service worker caches the production app shell and icons only, not API
responses, accounts, farm records, photos or orders. It never queues writes.
Online pages such as Market, My Farm, Tools and dealer administration load
their code on demand. If a page download fails, reconnect and use **Reload
page**. Reloading discards unsaved input; it does not resubmit an order.
Notification polling pauses offline and refreshes on reconnect in a visible tab.
Clearing site data or browser storage eviction requires another online visit.
Close all FarmConnect windows and reopen online to activate a pending update.

## Live providers

Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to
`frontend/.env.local` as needed. Restart both servers. Never put server keys,
service-account credentials or secrets in React environment variables.

- Weather: Open-Meteo geocoding and forecasts need no key for supported
  non-commercial use. Type an Indian town or explicitly allow location access.
  Review [commercial terms](https://open-meteo.com/en/pricing) before launch.
  The backend shares concurrent lookups and reuses forecasts for 30 minutes
  by coordinates rounded to two decimals. Town searches are reused for six
  hours. Both caches hold up to 256 entries each per process and reset on
  restart. During provider failures, a saved forecast less than six hours
  old can be displayed with its save time but without new farm reminders.
  If town search is unavailable and not cached, try **Use my location**.
- Optional backup forecast: sign up for a [WeatherAPI.com free key](https://www.weatherapi.com/signup)
  and check [plan limits](https://www.weatherapi.com/pricing). Add `WEATHERAPI_KEY`
  only to the Render backend under **Environment > Edit > Add variable** and
  select **Save and deploy**. For local use set it in `backend/.env` and restart.
  Never put this key in Vercel, React or Git. When Open-Meteo forecasts are
  rate-limited, unavailable or incomplete, the backend sends only coordinates
  rounded to one decimal place as the location to WeatherAPI.com. Town lookup
  still uses Open-Meteo. Leave the key unset to disable the second provider.
- Home market highlights show up to three distinct commodities from saved
  reports for the selected district over the last seven Indian calendar days.
  Each quote includes its observation date and modal price per 100 kg.
  Home never requests a live statewide report. Open **Market** for full reports.
- Mandi prices (Market): set
  `DATA_GOV_IN_API_KEY` in `backend/.env`, restart the backend, then use
  **Refresh prices**. This connects directly to the daily government mandi feed.
  Without the key, the app shows a setup notice; it does not fetch mirror data
  or invent prices. `/api/prices/states` returns the state directory and
  `configured` flag; `/api/prices?state=Tamil%20Nadu` returns state reports
  and their fetch timestamp. Optional filters include `district` and `commodity`.
  Crop cards show locally rendered illustrations (not seller photos), modal
  prices per quintal (100 kg), market locations, and report dates directly in
  the app, without outgoing source links. Valid minimum/maximum prices appear
  when supplied by the feed. Earlier reports are explicitly marked, and newly
  fetched reports are not automatically treated as today's prices.
  Refresh preserves filters; rows are ordered by latest report date first.
  These are published daily reports, not real-time trading quotes.
  **Trends & value** compares available markets in the selected state for
  the same date, commodity, variety and grade. Prices are sorted high to
  low. Enter kilograms to estimate gross value (modal price × kg / 100);
  actual sale prices, transport costs and fees may differ.

  Complete statewide requests collect shared history in `mandi_snapshots`
  using 31 rotating daily slots per state. No background job runs. Reports
  use observation dates, not fetch dates. Filtered requests, partial pages
  and outage fallbacks never populate history. The chart shows reported
  dates only. A 7- or 30-day percentage requires matching quotes for both
  today (IST) and the exact earlier date. Ambiguous same-day quotes are
  excluded. No history is invented before reports have been collected.

  Signed-in users can save an exact market and crop as a favourite, with
  an optional inclusive upper or lower trigger in rupees per quintal.
  Watches sync through private `farmData` even before farm setup. The
  in-app bell checks today's collected prices while the app is open.
  A threshold match shows one alert per watch for that date; deleting
  the watch or clearing its target stops alerts. No SMS, push service,
  extra key or SQL migration is needed on an existing My Farm installation.

  Reports start statewide and page by actual record
  count (1,000 requested per page). A 100-page safety cap flags partial results;
  a stalled or failed page raises an error. Filters use the returned districts,
  crops and mandis, not an assumed list of prices. Telangana also lists
  [all 33 government districts](https://www.telangana.gov.in/about/districts/)
  and marks missing reports. Rangareddy is displayed as Ranga Reddy for
  compatibility. A directory entry does not imply dealer or market coverage.
  The last complete unfiltered Telangana government response is saved
  in the selected database. During upstream outages or rate limits the UI identifies
  saved responses fetched within seven days; observation dates can be older.
  Filtered API requests never receive the unfiltered fallback. Check each report
  date; the data can be delayed and is not a guaranteed sale price.
  Catalog example prices are not live market quotes.
- Home guide cards use arrows for page navigation and chevrons for expandable
  tools. Guides and expanded tools appear before local weather. The weather card
  keeps town search and location controls together, with current conditions and
  metrics side by side on wider screens. The forecast starts collapsed; expand
  it to see the daily outlook. Weather and town searches retry temporary provider
  failures once after a short delay; rate limits and persistent failures remain
  visible as errors. Use Check to try again after an outage.
- Government schemes: Home > Government schemes links to official registration, insurance,
  soil health and credit application resources in a new tab. FarmConnect
  does not process applications or check eligibility.
- AI: create a [Gemini API key](https://aistudio.google.com/api-keys), set
  `GEMINI_API_KEY` in `backend/.env`, restart Express and refresh Home.
  From `backend`, run `npm.cmd run check:gemini` to check key presence
  and model name format offline. The optional `npm.cmd run check:gemini -- --live`
  sends one fixed mulch question to Gemini, consumes provider quota and
  verifies the response format. It does not send any account or farm data.
  `GEMINI_MODEL` defaults to `gemini-3.1-flash-lite`. Check [pricing and
  free-tier availability](https://ai.google.dev/gemini-api/docs/pricing);
  free-tier inputs may be used to improve Google's products. Never put this
  key in React or Vercel frontend settings. Existing OpenAI configurations
  are used only if Gemini is not configured. Without either key, the Home
  chat answers common questions using built-in guides for crops, fertilizers,
  irrigation, pests, markets, equipment, weather and schemes. Suggested
  questions update as you type; tap one to send it. Open-ended answers and
  conversational follow-ups require a configured provider.
  Signed-in AI chat sends the question, language, optional crop selection
  and up to three previous accepted exchanges to the provider. Choose the
  crop before the first message; **New chat** resets it. Switching between
  AI and **Built-in guides** starts a fresh conversation. Guide questions
  are not sent to Gemini.
  After an AI reply, start typing to see suggested questions again.
  In AI chat, **Add details (optional)** previews district weather and dated
  saved mandi quotes, including the actual source district. Stale weather
  is excluded. Opening chat from a My Farm crop also offers the percentage
  of planned time elapsed, not a measured growth stage. Nothing is checked
  by default. **Send** appends only checked lines to the question; the
  feature does not attach GPS, farm name, acreage, tasks or finances.
  Selections clear after sending or closing chat. Sent details may be
  reused in follow-ups; use **New chat** to clear conversation history.
- In Home chat, select a language, tap **Speak**, and allow microphone
  access. Dictation appends to your draft; edit it before pressing **Send**.
  Use **Listen** on a reply or turn on **Read replies aloud** for new replies.
  Close chat to stop dictation and playback. Speech recognition and playback
  depend on browser support and available language voices. The browser
  may use online speech services. FarmConnect sends text, not audio, to
  its chat API. Typed chat works without microphone access.
  The server uses the model's farming-topic decision to
  suppress unrelated answers. This classification is not infallible. Don't
  submit personal data. Verify important advice with a local expert.
- Phone authentication: enable [Firebase phone sign-in](https://firebase.google.com/docs/auth/web/phone-auth)
  with India permitted and an authorized domain. Use the same Firebase project
  ID on both sides, and copy only the public Firebase web configuration to
  the frontend template fields. Use `npm.cmd run dev` in the backend instead
  of `dev:local`. Firebase verifies SMS and reCAPTCHA; the backend verifies
  the ID token before issuing a seven-day HTTP-only cookie. Check SMS billing,
  quotas and consent requirements. Live SMS is not guaranteed free. Without
  a project ID normal login stays disabled.

### Optional Google sign-in alongside phone OTP

1. In the same Firebase project as the web app, open **Authentication >
   Sign-in method > Add new provider > Google**. Enable it, select a support
   email and save. Confirm the active frontend hostname under **Authentication >
   Settings > Authorized domains**. Use the existing Firebase web settings
   and backend `FIREBASE_PROJECT_ID`; Google login does not send SMS.
2. For an **existing phone-only PostgreSQL database**, back up first.
   As schema owner run [postgres-google.sql](backend/postgres-google.sql)
   once in the intended Supabase SQL Editor before enabling Google. This
   preserves phone accounts and adds a separate unique Google identity.
   Fresh installs using the current `postgres.sql` already include it.
   SQLite upgrades automatically on startup; back up existing files first.
3. Deploy both app updates. Set `GOOGLE_SIGN_IN_ENABLED=true` on the
   **backend only** and restart or redeploy. Confirm `/api/ready` is ready
   and `/api/session` reports `googleEnabled: true`. On `/account`, allow
   pop-ups, select **Continue with Google**, save a profile, sign out and
   sign back in to verify the same profile returns. Setting the flag to
   `false` disables new Google logins; existing sessions expire normally.
   Local OTP mode never enables Google.

For local Google sign-in, fill `frontend/.env.local` from the frontend
template using the same public Firebase web settings as the live app.
Set the matching `FIREBASE_PROJECT_ID` and `GOOGLE_SIGN_IN_ENABLED=true`
in `backend/.env`, authorize your local hostname in Firebase, and use
`npm.cmd run dev`, not `dev:local`, in the backend. Restart both development
servers after changing these files. Keep `DB_ENGINE=sqlite` locally to
avoid connecting development sign-ins to the hosted database.

Google and phone sign-ins create **separate accounts**. A Google login
requires a recent Firebase-verified Google sign-in with verified email.
FarmConnect stores a digest of the Firebase project and UID, not the Google
email or a placeholder phone number. Profiles, chat, favourites and demo
orders work without a phone. Publishing listings, booking equipment, dealer
registration and real checkout require phone sign-in. Google accounts do
not inherit phone-based administrator privileges.

### Admin dashboard

To designate one Google administrator, enable Google sign-in and copy the
dedicated account's **User UID** from Firebase Authentication > Users in the
same project. Set `DEALER_ADMIN_GOOGLE_UID` on the backend only (not an
email, project ID or Google provider ID). Restart the backend and refresh
the account page. Open **Profile > Admin dashboard** (`/admin`).
The existing Firebase phone admin can also use this dashboard.

The overview counts registered accounts, active dealers, pending applications
and all dealer and demo orders separately, including cancelled orders.
**User management** lists ten accounts per page, highest account ID first.
Search by profile name, district or state (stored English location names)
and filter by Google or phone sign-in. The directory shows the
FarmConnect account ID, name, location and sign-in method, not contact
details or Firebase identifiers.

**Profile photos:** In My profile, choose an optional JPEG, PNG or WebP
(up to 15 MB), preview it and select **Save profile**. Profile and listing
uploads include **Crop / zoom** with original, square and 4:3 shapes and position
controls. **Apply crop** prepares the image but does not upload or save it.
Use **Crop / zoom** on a saved profile photo to adjust it without uploading
another file. **Apply crop** updates the preview; **Save profile** stores it.
Unsaved-photo feedback distinguishes local previews from stored profile photos
and optional listing drafts. Crop listings now preview photos before publishing.
Changes and removals
only take effect on save. The photo is public on your active crop and
equipment listings, including existing listings. Only upload a photo you
have permission to publish. Crop photos remain separate. The server stores
a metadata-stripped JPEG up to 320 × 320 in the database. Older backups
can still contain photos after removal.

Before deploying profile photos to an existing PostgreSQL database, verify
a fresh backup and run [postgres-profile-photo.sql](backend/postgres-profile-photo.sql)
once as schema owner. Deploy the backend before the frontend. SQLite
upgrades automatically.

Before deploying account moderation to an existing PostgreSQL database,
verify a fresh backup and run [postgres-suspension.sql](backend/postgres-suspension.sql)
once as schema owner. SQLite upgrades automatically. Existing accounts
start active. **Suspend** and **Reactivate** require confirmation. Admins
cannot suspend themselves or other configured admins.

Suspension applies to the selected FarmConnect account, not its Firebase
identity or a separate phone/Google profile. It blocks new activity on
subsequent requests without ending existing sessions. Refresh an open tab
to see the status change. Users retain notifications, sign-out, and normal
management of existing orders and bookings. Public crop listings, equipment
and dealer stock are hidden until reactivation; withdrawn listings, expired
licences and unavailable stock remain subject to the usual visibility rules.

**Order analytics** shows the last 7 or 30 calendar days including today in
India. Daily counts include all dealer orders placed that day, including
cancellations. Delivered and cancelled counts use the current status of those
orders. Delivered value uses the original pack price times quantity, not
verified payments. Demo orders count separately and never contribute value.
Use Refresh to reload the dashboard.

**Order management** is read-only. Choose dealer or demo orders before
searching by exact order ID (the two types have independent IDs). Filter
by status and expand an order for the original products, quantities,
prices and timeline. Demo orders only support placed and cancelled states.
The admin order list excludes customer contact and delivery details.

**Dealer management** defaults to pending and approved applications. Filter by
status and search within that list by shop, owner, licence number or delivery
PIN. Rejected and revoked applications share one read-only status. Reapplying
replaces the previous application; this is not a historical audit log.
Dealer approval and product review moderation still require manual decisions.

In **Order analytics**, expand **Growth & marketplace activity** to compare
non-cancelled dealer orders placed in the last seven complete IST days with
the preceding seven. Buyers and products are distinct IDs in the recent
period. The separate snapshot counts visible sellers, crop listings,
equipment listings with at least one pending or approved request (any service
date), and approved product reviews. It does not count views, shares, crop
sales or visits. No tracking, additional tables or migration are required.
Google admin access does not bypass phone-only actions. Clear the UID and
restart to revoke Google admin access, including for existing sessions.

### Dealer portal and PIN search

Open **Home → Shop → Dealer portal** or `/dealer`. One account can apply
for one shop and licence category. Provide the registered address, issuing
authority, licence number, expiry date and up to 50 six-digit delivery PINs.
The account phone becomes available to signed-in farmers for matching stock.
Local OTP is for fictional applications only. It uses a separate database,
and cannot approve dealers. Test applications do not transfer to Firebase.

For real phone sign-in:

1. In Firebase Console, register a Web app. Enable Phone authentication.
   In Authentication > Settings > SMS region policy, allow India (+91)
   and save. New projects block all regions by default. If Firebase reports
   `auth/operation-not-allowed`, check this policy and the Phone provider
   in the same project as the Web app. Authorize your frontend domain.
   Check billing and SMS quotas before sending messages.
2. Copy the public Web settings `projectId`, `authDomain`, `apiKey`, `appId`
   into the corresponding `REACT_APP_FIREBASE_*` fields in `frontend/.env.local`
   (see `frontend/.env.example`). Set `FIREBASE_PROJECT_ID` to the same
   project ID in `backend/.env`. Never put service account credentials in React.
   From `backend`, run `npm.cmd run check:sms` to check the five fields and
   matching project IDs without requiring a dealer admin. This does not
   contact Firebase or send SMS. In Firebase mode the sign-in form stays
   hidden if any public Web setting is missing.
3. Restart both dev servers with `npm.cmd run dev` in their respective
   directories, **not** `dev:local`. Verify `/api/session` reports `firebase`
   before testing on an authorized domain. Leave both `DEALER_ADMIN_PHONE`
   and `DEALER_ADMIN_GOOGLE_UID` empty
   to collect applications without enabling reviews.
4. When ready, set `DEALER_ADMIN_PHONE` on the backend to a dedicated admin's
   verified Indian number (`+91` and ten digits), restart Express and sign
   in as that account. Never use a Firebase fictional test number as admin.
   Independently confirm licence details, category, premises and validity
   with the issuing authority before approval. The app does not perform
   government verification. The admin cannot review their own application.

For `auth/billing-not-enabled`, real SMS requires Firebase's Blaze plan.
For testing, check **Authentication > Sign-in method > Phone > Phone numbers
for testing** in the same project. Save the fictional number with `+91` in
Firebase and enter only the ten digits in FarmConnect. To test without
Firebase, restart the backend with `npm.cmd run dev:local` and refresh
the account page. Use the terminal code, not the Firebase test code.

From `backend`, run `npm.cmd run check:setup` to check the Firebase fields,
matching project IDs and admin phone format. It returns a nonzero status for
missing or inconsistent settings, including an intentionally blank admin
phone. It does not change settings, contact Firebase or test SMS. Before
launch, check authorized domains, India SMS permissions and quota, then
test sign-in on a real device. For each application the admin must confirm
the owner and premises, licence number and validity with the issuer, and
the permitted product category. These are manual attestations, not an
automated licence check.

### Telangana pre-launch checks

Administrators can expand **Admin dashboard → Launch readiness** to read the
current dealer COD switch, stocked dealer/product/PIN counts across all regions,
Telangana districts without crop or equipment listings, and the date and coverage
of saved Telangana mandi reports. Use **Refresh** while expanded to reload.
This view makes no provider calls, changes no settings and does not certify
SMS delivery, licence validity, actual stock or delivery coverage.

Use `npm.cmd run check:mandi` from `backend` after setting `DATA_GOV_IN_API_KEY`
in the private backend environment. The command queries data.gov.in directly,
never the mirror or saved snapshots. It reads all available Telangana pages
and prints report counts, missing districts, commodity names and latest date.
A missing key, incomplete response, incorrect state, provider error or no
observation dated today in IST returns a nonzero status. It does not write
the database. A successful check does not imply every district is reporting.

Keep `dev:local` strictly for fictional data. Rehearse the **Dealer portal**
checklist, **Tools → Offer a service** and **Market → Sell**
with separate test accounts. Approvals and SMS remain off in local mode.
New dealer applications and renewals require `contactConsent: true` for
signed-in farmer contact. The first equipment listing requires a tool and
`operatorConsent: true`. The server records the registration timestamp in
the same transaction as publishing; subsequent listings use that registration.
No existing account is automatically enrolled by migration. Registration is
not an endorsement or operator identity check. Booking contacts remain
private until approval.

Run `npm.cmd run check:launch` from `backend`. This reads PostgreSQL when
`DB_ENGINE=postgres`, otherwise `farm.sqlite` in `DATA_DIR` (default `backend/data`),
not `development.sqlite`. It never enables services, sends SMS, or modifies
the schema. If the SQLite schema is old, stop writes,
take a consistent SQLite backup including pending WAL changes, and verify it
restores to an isolated directory. Rehearse startup on the restored copy
using `DATA_DIR` and `npm.cmd start` on loopback with live settings disabled.
Only upgrade the intended database after checking the copy. Schema updates
run at normal backend startup.

The command returns nonzero for missing setup, no direct mandi key, missing
schema, no reports dated today (IST), no stocked approved dealer, or missing
active crop or service listings in any target district. Open Telangana mandi
prices on the target backend to refresh its snapshot. Holidays and outages can
leave gaps. The report is an operational checklist, not a launch certificate.
Before claiming statewide coverage:

- Audit actual crop/market coverage across trading days, including cotton,
  chilli, paddy, maize, tomato and green gram. Never fill gaps with estimates.
- Confirm operator availability and prices and verify live farmer bookings.
  Active listings alone cannot establish that providers will fulfil them.
- Map approved dealer delivery PINs to districts independently and verify
  availability with the shop. The reported dealer and PIN counts are nationwide.
- Test real SMS, manual approvals, licence expiry, stock visibility and
  restore procedures. Complete legal, privacy and operational review before
  accepting real orders. Demo checkout does not qualify.

In **Dealer dashboard → Add product** or an existing stock form, select only
crops printed on the pack under **Crops on product label**. Leave it blank
if unknown. Crop filters in Shop show only matching dealer-reported
products for the entered PIN, excluding demo and unclassified products.
This is not an independent label verification or a recommendation.

In the same form, select a
photo you have permission to publish (JPEG, PNG or WebP, up to 15 MB).
Save to add or replace it, or select **Remove photo on save** to delete it.
The browser downsizes before upload. Express re-encodes to JPEG without
metadata (960 px maximum edge). Photos live in the selected database, so include the
database in backups and use persistent storage. Public photos follow the
same PIN and availability rules as the listing.

Approved dealers can add products and update whole-rupee prices and pack
counts. Zero stock, expiry (India time) or revocation hides listings and
disables contact lookup. Resubmitting after rejection or expiry clears old
stock and requires review again. Farmers enter a PIN in **Local dealers**
and call to confirm delivery. These listings never enter demo checkout.
**View shop** opens the dealer's public profile for the selected PIN only.
Dealer inventory supports search, delivery PIN changes, low-stock counts
(1–5 packs), out-of-stock counts and reversible archiving. Archived items
are hidden from profiles, search and contact lookup. Once reviewed, an
item's name and pack are locked to prevent transferring reviews to a
different product; price and quantity remain editable.

Signed-in farmers can leave one 1–5 rating and comment per available
dealer product, but cannot review their own listings. A delivery match means
the same account had an order for that product marked delivered by the dealer
by the last review edit. This is not independent proof of purchase or payment.
Other reviews are marked unverified. Phone sign-in on a listing profile does
not verify identity or ownership. New and edited reviews are private until the configured admin
publishes them in the dealer dashboard. With no admin, they stay pending.
Only approved reviews contribute to ratings on product cards and in
the seller's inventory. Reject personal details,
abusive content and misleading claims during moderation. Reapplying for
a licence with existing stock requires explicit confirmation before
permanently clearing that stock and its associated reviews.

Pending sellers can check their submitted details and delivery PINs.
Seller and admin dashboards warn when 30 days or fewer remain on a
licence. It is valid through its expiry date in India. Expired licences
cannot be approved and their stock is hidden. PIN search results show
the matching product count and a manual licence review badge, not a
government endorsement or a delivery guarantee.

Before commercial launch, obtain a local compliance review for regulated
products, seller permissions and handling of private applicant data.

### Dealer COD and delivery tracking

Real dealer checkout is **off by default**, separate from the test cart,
and unavailable in local OTP mode. Only after compliance, seller readiness
and privacy review, set `DEALER_COD_ENABLED=true` in the backend environment
and restart the Firebase-mode backend. Use HTTPS. Remove Firebase fictional
accounts and test numbers from the production project before accepting orders.
Turning the flag off stops new orders without hiding existing deliveries.

- Signed-in buyers enter a supported PIN under **Home → Shop → Local dealers**,
  select **Buy now**, choose 1–99 available packs of one product and provide
  an address. They must consent to sharing their phone and address with
  the seller. Checkout reserves stock at the current price with no added
  fees. Cash is collected on delivery, not by FarmConnect.
- **Dealer dashboard → Incoming orders** lets the seller confirm, mark
  dispatched and mark delivered, in that order. Confirmation and dispatch
  require a current approved licence. Both parties may cancel before
  dispatch; cancellation restores available stock once. Resolve reservations
  before replacing a licence. Stock counts exclude reserved packs.
- **My orders → Delivery tracking** shows the recorded stages and timestamps.
  Refresh to see changes. These are seller reports, not GPS or courier events.
  Seller access to buyer delivery details ends at cancellation or delivery.
  Order records including addresses remain in the selected database and its backups.

### Announcements and in-app order notifications

Before deploying announcements to an **existing PostgreSQL database**, take
and verify a fresh data backup, then run [postgres-announcements.sql](backend/postgres-announcements.sql)
once as the schema owner. Do not rerun the fresh schema initializer. SQLite
migrates the inbox automatically. Deploy the backend and check readiness
before sending anything. No new environment settings are needed.

In **Admin dashboard > Announcements**, preview up to 500 characters of
plain text, then explicitly confirm to send. All accounts present at send
time, including admins, receive the same text in their inbox. Messages are
not automatically translated. Later registrations do not receive old
broadcasts. Retrying from the same preview does not duplicate delivery.
There is no recall. Use an isolated test database for practice.

Signed-in users can open the header bell to see unread alerts and the 30
most recent notifications. Buyers receive placement, confirmation, dispatch,
delivery and seller cancellation updates. Sellers receive new orders and
buyer cancellations. Test order placements and cancellations are labelled
separately. Order entries open My orders or the dealer dashboard.

**Mark all as read** applies only through the newest displayed alert and
syncs across devices. The bell checks on navigation, when the tab becomes
visible and every 30 seconds while visible. No SMS or push service is used.
Alerts start with new events after the update; past events are not backfilled.

### SQLite backup and recovery

Run from `backend` in PowerShell. For testing without any customer records:

```powershell
npm.cmd run test:recovery
```

The tests create disposable databases for command-line restore, committed WAL
data, deletion, corrupted files, interrupted transactions, photos, inventory,
orders, bookings and legacy migrations. They do not benchmark production size.

For an intentional backup of a database you manage, choose **one**:

```powershell
npm.cmd run db:backup -- --local  # development.sqlite only
npm.cmd run db:backup             # farm.sqlite under DATA_DIR or backend\data
```

SQLite `VACUUM INTO` captures committed data in a new `backups` subfolder
beside the database. Keep the printed folder and its manifest together.
Check free space first. A failed run may leave an incomplete folder; use
only backups that pass verification. To verify or rehearse a restore:

```powershell
$backup = Read-Host 'Enter the full backup folder path'
npm.cmd run db:verify -- "$backup"
if ($LASTEXITCODE -eq 0) { npm.cmd run db:restore -- "$backup" }
```

Verification checks SHA-256, SQLite integrity, foreign keys and core tables.
Restore writes a separate `restored-...` directory, preserves the database
type and clears restored sessions. It does not replace or switch live files.
Test migrations and business records on the copy before any manual cutover.
Keep the original and its WAL files together for rollback. Recheck account
and licence changes since the backup before reopening access.

Backups contain sensitive data. Keep them outside source control on protected
storage. A checksum detects accidental damage; it is not encryption or proof
of origin. These commands do not enable scheduled backups, retention, or
encrypted offsite storage. Configure those separately and measure restoration
time with production-sized data before launch.

### Illustrated crop input guide

The crop input guide in Shop uses original generic illustrations.
These educational examples are separate from stock, checkout, popularity
rankings and current approvals. Check the registered label before use.
Tamil Nadu Agricultural University sources:

- [Crop boosters](https://agritech.tnau.ac.in/agriculture/agri_crop_boosters.html)
- [Tomato fertigation](https://agritech.tnau.ac.in/horticulture/horti_vegetables_tomato_fertigation.html)
  and [chilli cultivation](https://agritech.tnau.ac.in/horticulture/horti_vegetables_chili_culture_practise.html)
- Crop protection: [cotton](https://agritech.tnau.ac.in/crop_protection/cotton/crop_prot_crop_insectpest%20_cotton_1.html),
  [chilli](https://agritech.tnau.ac.in/crop_protection/chilli/chilli_1.html),
  [maize](https://agritech.tnau.ac.in/crop_protection/maize/crop_prot_maize_fall_armyworm.html),
  [paddy](https://agritech.tnau.ac.in/crop_protection/rice/crop_prot_crop_insectpest%20_cereals_paddy_12.html),
  [tomato](https://agritech.tnau.ac.in/crop_protection/tomato/tomato_1.html)
  and [green gram](https://agritech.tnau.ac.in/crop_protection/greenblack/crop_prot_crop_insect_pul_bla_and%20green_1.html).

### Tools gallery photos

The cropped WebP covers in `frontend/public/tools` illustrate fieldwork,
equipment families and crops, not specific machines offered for hire.
The inset drawings identify the tools. Sources:

- WordPress Photos (CC0): [tractor](https://wordpress.org/photos/photo/8096a96a28/),
  [rice combine](https://wordpress.org/photos/photo/8126a5f244/),
  [turmeric](https://wordpress.org/photos/photo/159694d23a/),
  [paddy field](https://wordpress.org/photos/photo/74365c615e/),
  [farmland](https://wordpress.org/photos/photo/2456857079/),
  [ploughing](https://wordpress.org/photos/photo/8136a27f65/).
- Wikimedia Commons (CC0): [seed drill, Blonder1984](https://commons.wikimedia.org/?curid=15488390),
  [subsoiler, Choi Kwang-mo](https://commons.wikimedia.org/?curid=89081255),
  [drainage trencher, Nationaal Archief](https://commons.wikimedia.org/?curid=66536843).
- Wikimedia Commons (public domain): [peanut harvester, Niceplaza](https://commons.wikimedia.org/?curid=7285049),
  [rotary tiller, Fev](https://commons.wikimedia.org/?curid=3879410),
  [broadcast seeder, USFWS Mountain-Prairie](https://commons.wikimedia.org/?curid=48455262),
  [groundnuts, USDA](https://commons.wikimedia.org/?curid=104311741).

### Demo catalog images

The shop serves AVIF images with JPEG fallbacks at 720 × 540 pixels.
The six images in `frontend/public/products` are cropped, illustrative
photos from [WordPress Photos](https://wordpress.org/photos/) and Wikimedia
Commons (CC0). Pack graphics are original. Sources in product ID order:
[seedling](https://wordpress.org/photos/photo/739699184e/),
[neem](https://wordpress.org/photos/photo/73659c3f60/),
[compost preparation by Binod Gurung](https://wordpress.org/photos/photo/3616a1183a/),
[orchid tree](https://wordpress.org/photos/photo/5976b2165e/),
[seaweed](https://commons.wikimedia.org/wiki/File:Seaweed_rock_pool_%2828507894085%29.jpg),
[neem foliage](https://commons.wikimedia.org/wiki/File:Neem_leaves_images.jpg).

### Windows networks using a system proxy

On Windows, development startup uses an existing `HTTPS_PROXY` or checks
the Windows proxy for Open-Meteo via PowerShell on supported Node versions.
This assumes a single proxy for HTTPS services. For different routing rules,
configure the environment explicitly. Production skips automatic detection.
If Windows reports HTTP 407, sign back in to the approved network proxy or
contact your network administrator, then restart the backend and retry Check.
If Windows can reach Open-Meteo but Node times out, use your organization's
approved proxy configuration. For Node 24.5+ or 22.21+ with a single system
proxy, run the following in the backend PowerShell session before starting
the server. This does not disable TLS verification or persist system changes.

```powershell
$target = [uri]'https://geocoding-api.open-meteo.com'
$proxy = [System.Net.WebRequest]::DefaultWebProxy
if (!$proxy.IsBypassed($target)) {
  $env:HTTPS_PROXY = $proxy.GetProxy($target).GetLeftPart([System.UriPartial]::Authority)
  $env:NO_PROXY = 'localhost,127.0.0.1'
  $env:NODE_USE_ENV_PROXY = '1'
  $env:NODE_USE_SYSTEM_CA = '1'
}
```

### Manual PostgreSQL data backups

For a small FarmConnect database, use the backend with development dependencies
installed (includes embedded PostgreSQL). No separate database server or paid
backup service is required for the offline check. From `backend`:

```powershell
npm.cmd run test:postgres                  # fictional records only, offline
npm.cmd run db:pg-backup -- --confirm      # reads the configured PostgreSQL database
```

The second command requires `DB_ENGINE=postgres` and the application role's
`POSTGRES_URL`. It takes one read-only snapshot of 11 application tables,
including photos, orders and notifications, but **not login sessions**.
It writes a new folder under `backend/data/backups`, checks SHA-256 hashes,
then restores into a temporary in-memory PostgreSQL instance and checks row
counts and relationships. Keep only backups that report success. A failed
run may leave an incomplete folder. To check a saved copy again offline:

```powershell
$backup = Read-Host 'Full path to the postgres-... backup folder'
npm.cmd run db:pg-verify -- "$backup"
```

**Files are not encrypted.** Use a private, encrypted disk, keep a second
encrypted copy away from the computer and never upload records to Git.
Keep the matching code and schema version. Files contain personal information;
checksums detect corruption, not malicious replacement. Only verify trusted
copies. Run manually before changes and regularly as data accumulates.

#### Optional daily Windows backups

On a private encrypted Windows computer set to India Standard Time, install
backend dependencies including dev dependencies, configure the backend as
above and run `.\schedule-backup.ps1` in PowerShell from `backend`. It
registers **FarmConnect Daily PostgreSQL Backup** for the current user at
21:00 local time. No password or database URL is stored in the task.
Keep the checkout, Node installation and backend configuration in place.
The computer must be powered on, online and signed in (locking is fine).
Windows can catch up after a missed start and retry failures three times
at 15-minute intervals. The task does not wake a sleeping computer.

After offline verification, automatic snapshots are renamed to
`backend/data/backups/scheduled/verified-postgres-...`. Only the newest
30 verified automatic snapshots are retained. Manual backups are separate.
Unfinished `postgres-...` folders never count toward retention. Review
failed runs and remove incomplete snapshots only after checking them.
Check **Last Run Result** in Task Scheduler (`0` means success), the next
run time and the newest verified folder. Disable or delete this task in
Task Scheduler before moving the checkout or retiring this computer.
This is local storage, not off-site recovery.

This is an application data backup, not a full Supabase project archive.
It does not preserve roles, grants, exact sequence positions, external
services or changes made after the snapshot. Verification rebuilds identities
from existing IDs and discards the temporary database. It never switches
or overwrites the live database. Live disaster recovery, scheduling and
retention are separate tasks. Use native PostgreSQL backups for larger
databases that cannot fit in memory.

### PostgreSQL staging (opt-in)

The default is SQLite. `npm.cmd run dev:local` always uses development
SQLite, even when PostgreSQL is configured for the normal backend. From
`backend`, run `npm.cmd run test:postgres` to rehearse the migration offline.
The backend test suite also runs these checks. They use PGlite (PostgreSQL
in WebAssembly) and an in-memory SQLite database with fictional records.
They do not read the application's database files or connect to Supabase.
The transfer rehearsal excludes login sessions and checks schema parity,
rollback, ID sequences, photos and notification triggers.

To provision an **empty** staging schema later:

1. Use a separate test PostgreSQL database and a role allowed to create a
   schema. For Supabase use a direct or session-mode connection. Do not
   expose the `farmconnect` schema through the public Data API.
2. Set `POSTGRES_MIGRATION_URL` only in the backend environment, never in
   React or source control. Use `postgresql://USER:PASSWORD@HOST:PORT/DATABASE`
   with URL-encoded credentials and no query string. Remote connections
   require verified TLS. If needed, configure `NODE_EXTRA_CA_CERTS` with
   the provider's trusted CA file before starting Node.
3. From `backend`, run `npm.cmd run db:postgres -- --empty`. This creates
   the `farmconnect` schema in a transaction and refuses to overwrite it.
   It does not copy records. Verify the 12 tables in that schema, then
   remove the migration credential from the environment.

#### Running the backend against an initialized staging schema

1. Do not rerun the empty-schema command. Create a dedicated `farmconnect_app`
   login with a strong password, no elevated privileges and no membership in
   privileged roles. As the schema owner, run [postgres-grants.sql](backend/postgres-grants.sql)
   once in the intended database. Keep this schema out of the public Data API.
2. In the backend environment only, set `DB_ENGINE=postgres` and `POSTGRES_URL`
   to the application role's URL. For Supabase session pooling use
   `postgresql://farmconnect_app.PROJECT_REF:ENCODED_PASSWORD@POOLER_HOST:5432/postgres`.
   Use the project's exact host. Do not use the `postgres` administrator,
   the migration URL, or the transaction pooler. If needed, set
   `POSTGRES_CA_FILE` to the absolute path of the provider's PEM CA certificate.
   Remote TLS certificate verification is mandatory.
3. Use a separate staging Firebase project for sign-in. Start with
   `npm.cmd start` from `backend`. Check the startup engine and `/api/ready`
   before testing with fictional accounts. Keep dealer COD disabled. The
   pool uses up to five connections per process. Multi-step writes in the
   same domain (dealer operations, marketplace or sign-in) are serialized
   with PostgreSQL transaction locks. Load-test before production.
4. To switch back, set `DB_ENGINE=sqlite` and restart. There is no automatic
   fallback, data replication or live-data import. Records and sessions
   remain in their original database. Use PostgreSQL-native backups and
   rehearse a restore separately; SQLite recovery commands do not protect
   PostgreSQL data.

`npm.cmd test` also runs an offline API workflow using embedded PostgreSQL,
the runtime grants, mocked authentication and fictional records. It does
not verify the hosted network connection, pooler or concurrent clients.

## My Farm

Open **My Farm** from Home or Profile (`/my-farm`). Each active Google
or phone account has one private farm. Enter its name and area in acres,
add crop cycles, and record dated activities and income or expenses in INR.
The timeline measures elapsed calendar time in India between the two dates
you enter, not observed plant health or a prediction. The balance is all
recorded income minus expenses, not verified sales or payments.

**My crop calendar** automatically schedules five planning checks for each
new crop cycle and for existing cycles that have not ended: sowing, soil
moisture at 25%, fertilizer needs at 50%, irrigation and drainage at 75%,
and harvest readiness. These are checkpoints, not recommended treatment
dates. Verify field conditions, soil tests and local advice. Editing the
dates moves pending checks; removing or replacing a crop keeps completed
history and independently added activities. Select a day to see its work
or add an activity. **All activities** restores the full list.

The in-app bell shows incomplete work through seven days ahead, including
today and overdue activities. Opening an alert selects its date. Marking
it read is separate from completing it; it becomes unread again when due
or overdue. The bell refreshes while the app is visible, not by push,
SMS or email. Important current weather alerts for the selected location
appear on today's calendar, not as predictions for later dates.
Scheduling and read status reuse `farmData`; if My Farm is already deployed,
no new SQL migration, scheduler or provider key is required.

Weather uses the existing selected location. **Ask assistant** opens a
crop-specific chat when AI is configured. Only sending a question starts
a chat request; the dashboard does not attach your farm records.
Refresh to pick up changes from another device. Stale saves are rejected.

Before deploying to an existing PostgreSQL database, verify a fresh backup,
then run [postgres-my-farm.sql](backend/postgres-my-farm.sql) once in Supabase
as schema owner. Deploy the API before the frontend. The nullable `farmData`
column is included in account backups but not in session or listing responses.
SQLite upgrades automatically. No additional provider keys are needed.

### Farm analytics

In **My Farm**, open **Farm analytics** to compare a full calendar year
with the previous year, or a month with the preceding month. Select a month
on the chart to filter the report, then select it again to reset. Annual charts
use the same scale for income and expenses. The overview above the report
always covers all dates. Profit/loss is recorded income minus expenses,
not a verified profit statement. All dates use the transaction date.

Crop and category are optional. Expand **Farm transactions** and use **Edit tags** to
assign or clear them without changing the original transaction. Crop totals
combine all cycles of that crop; unassigned entries remain in totals and
are shown separately, not apportioned across crops. Category percentages
use only the selected period's expenses. Existing records need no migration.

Choose **Print / Save as PDF**, then select **Save as PDF** in your browser.
Only the report is printed, including its comparison period; calendar entries,
transaction descriptions and the rest of the dashboard are excluded.
No external reporting service receives your data.

### Crop photo checks

With Gemini configured, open **My Farm → Crop timeline → Check crop photo**.
Preview a JPEG, PNG or WebP (up to 15 MB) locally. Avoid faces and personal
details. Only after consent and **Analyse photo** does FarmConnect send a
resized, metadata-stripped JPEG, crop name and language to Google Gemini.
Google's data policies and usage limits apply. No other farm records are sent.
FarmConnect stores no photo or result history. Closing clears the preview
and result, but cannot recall a submission. The authenticated endpoint
`POST /api/crop-check` allows five attempts per minute per account per instance.
AI suggestions are not a diagnosis; consult a local agricultural officer
before treatment. No database migration is required for this check.

## Netlify Free pilot (separate from the Vercel test site)

[Netlify Free](https://www.netlify.com/pricing/) allows a limited pilot,
not guaranteed uptime. Production deploys, bandwidth, requests and function
compute all use credits. Exhausting the free allowance can pause the site.
Keep the account on Free and check usage before inviting users. Database,
SMS, weather and AI quotas and terms are independent of hosting.

1. Import the GitHub repository into Netlify as a new project. Use the
   root [netlify.toml](netlify.toml) without a framework override. The base
   is `backend`, the publish directory is `../frontend/build` and the API
   is one Node 24 function. Only the frontend build is public. Do not
   upload a Windows-built function: Netlify installs native Sharp on Linux.
2. Disable branch deploys and deploy previews before adding private settings.
   Use a test database for the pilot, not real customer data. Set `POSTGRES_URL`
   privately in Netlify to the restricted application role's Supabase session
   pooler URL (port 5432). The function uses the bundled Supabase CA and
   requires PostgreSQL. Never set `POSTGRES_MIGRATION_URL`, expose database
   settings via `REACT_APP_`, or commit secrets. Leave `DEALER_COD_ENABLED`
   false. Do not enable local OTP.
   If the API returns `Database configuration unavailable`, check the `api`
   function logs. `POSTGRES_URL_MISSING` means the production function did
   not receive a value; `POSTGRES_URL_INVALID` means it could not parse the
   value as a URL. Check the Functions scope and production context, then
   deploy again after changes. Never share the connection string.
3. Verify `/api/health`, `/api/ready`, `/api/session` and a direct refresh
   of `/tools` on the new `netlify.app` URL. For Google sign-in, authorize
   that hostname in Firebase and configure `FIREBASE_PROJECT_ID`,
   `GOOGLE_SIGN_IN_ENABLED=true` and the four public `REACT_APP_FIREBASE_*`
   settings used by the frontend. Redeploy and test with fictional data.
   Keep the existing test deployment until the new one passes checks.
4. Before taking real orders, review the provider terms and quotas,
   test phone authentication and checkout, and plan for outages. Each
   function instance has its own connection pool, caches and rate limits;
   monitor aggregate database connections and address shared limits before
   scaling. A free deployment does not enable SMS or real checkout.

## Vercel frontend and persistent Express backend

### Free test deployment (not for live sales)

1. Review `git status --short -uall` before committing the project restructure.
   Include both app directories, lockfiles, `.github/workflows/release-checks.yml`,
   `render.yaml` and the **public** Supabase root certificate. Keep actual env
   files, private keys, backups and build output out of Git. Wait for release
   checks to pass on GitHub before deploying.
2. In Render select **New > Blueprint**, connect the repository and review
   [render.yaml](render.yaml). Confirm one **Free** web service in Singapore
   and no additional resources. Supply only the staging application role's
   `POSTGRES_URL` in the secret prompt, never `POSTGRES_MIGRATION_URL`.
   The blueprint uses the existing database, not Render's ephemeral disk.
   It disables automatic redeploys. Check `/api/health` and `/api/ready`
   on the assigned HTTPS URL before continuing.
3. For a personal, non-commercial demo on Vercel Hobby, import the repo,
   select `frontend` as the root and use the Create React App preset.
   The first rewrite in `frontend/vercel.json` points to the Render test
   service. No `BACKEND_ORIGIN` variable is needed. Leave Firebase and paid provider keys unset for
   the first guest-only preview. Check `/api/ready`, `/api/session`
   (`mode: "disabled"`) and refresh `/account` through the Vercel URL.
   Never enable local OTP online. Use fictional data only.

[Render Free](https://render.com/docs/free) sleeps after 15 idle minutes;
allow about a minute for startup. Check usage limits and
[Vercel plan eligibility](https://vercel.com/docs/plans/hobby) before deploying.
Hosting links can be public. Do not connect previews to production data.

### Deployment with Firebase and Gemini

1. Deploy `backend` as a **single** Node web service with HTTPS, `npm ci`
   and `npm start`. Set `NODE_ENV=production`, `HOST=0.0.0.0` on managed
   container hosts, `FIREBASE_PROJECT_ID` and `GEMINI_API_KEY`. Use the port
   assigned by the host. For SQLite, mount persistent writable storage and set `DATA_DIR`
   to its absolute mount path. Keep the SQLite database and WAL files together.
   Never run `dev:local` online. Check `/api/health` and `/api/ready` on the service.
2. Import the repository into Vercel with **Root Directory** `frontend`.
   For a different backend, change the first destination in `frontend/vercel.json`
   to the service HTTPS origin followed by `/api/:path*`. This affects every
   deployment using that configuration. Set the four public `REACT_APP_FIREBASE_*` variables
   from `frontend/.env.example`. Add the deployed frontend domain in Firebase
   Authentication's authorized domains and enable phone auth for India.
3. Deploy or rebuild after changing settings. `frontend/vercel.json` forwards
   `/api/*` to Express so the browser can use same-origin session cookies.
   Other page routes load React. Verify `/api/health`, `/api/ready`, `/api/session`
   (`mode: "firebase"`, `aiProvider: "Gemini"`), a direct `/account` refresh,
   sign-in, an agricultural follow-up and an unrelated question through the
   Vercel domain. Preview deployments should use a separate test backend.

This setup is not a production certification.
Set forwarded client addresses correctly. Use persistent storage and tested
database backups, monitoring, privacy and retention policies, moderation,
provider quotas, abuse controls and load testing. The Community page is a
sample feed, not a persistent social network. Search and topic filters work
together. New posts and reactions stay on the current page only.

### Production monitoring

- **Liveness:** `GET /api/health` returns HTTP 200 `{"status":"ok"}` when
  Express responds. Use this for process restart checks.
- **Readiness:** `GET /api/ready` returns HTTP 200 `{"status":"ready"}` if
  the selected database can read the users and sessions tables and is not
  in read-only mode.
  Otherwise it returns HTTP 503 `{"status":"unavailable"}`. Use this for
  routing traffic, not automatic restarts. It does not test disk space,
  actual writes, all tables or third-party providers.
- Both probes are uncached and require no login. Configure the hosting
  platform or uptime monitor to check readiness every 30 seconds with a
  5-second timeout and alert after three consecutive failures. No external
  alert destination is configured by the application.
- With `NODE_ENV=production`, API request logs are JSON lines with UTC time,
  event, method, route template, HTTP status and duration in milliseconds.
  Aborted requests have a null status. Monitor `request_aborted`, 429s,
  5xx responses and latency in your host's logs. Request logs omit raw URLs,
  headers and bodies. Review separate proxy and hosting logs before launch.

## Frontend

In **My profile**, edit your name, state and district. District suggestions
follow the entered state; you can also type an unlisted location. **Discard
changes** restores your last saved details. Your sign-in number is read-only.

Choose English, தமிழ், తెలుగు or हिन्दी in the header. The browser remembers
the choice. Crop and supply guides, scheme search, community examples, and
supported district names use the selected language. Switching languages
keeps the underlying district and mandi filter values unchanged. Recognized
mandi crops retain the source name alongside the translation. Farmer posts,
seller text, unfamiliar provider labels and unrecognized error details remain
in their original language; no translation service receives them.

Open a PowerShell terminal in this project's root:

```powershell
cd .\frontend
npm.cmd install
npm.cmd run dev
```

Open http://localhost:3000. `npm.cmd start` is also supported.
If dependencies are already installed, you can skip the install command.

## Backend

Open a second PowerShell terminal in this project's root:

```powershell
cd .\backend
npm.cmd install
npm.cmd run dev
```

The API runs at http://localhost:5000. Development mode restarts the server
when its files change. Use `npm.cmd start` to run without watching.

Check http://localhost:5000/api/health for:

```json
{ "status": "ok" }
```

If you change the backend port, update the proxy in `frontend/package.json`
and restart the frontend.
Press Ctrl+C in each terminal to stop that application.

`npm.cmd` works in PowerShell without changing the script execution policy.
Run npm commands inside the appropriate application folder, not this root.

## Validation

[Release checks](.github/workflows/release-checks.yml) runs on pull requests,
pushes to `main`, and manually from **Actions → Release checks → Run workflow**.
Two independent Ubuntu jobs use Node 24 and `npm ci` with each project's
committed lockfile. The frontend runs tests and a production build. The
backend runs all Node tests, including SQLite backup, verification and
restore tests using temporary data. No provider secrets, live database or
deployment are needed. Both jobs should pass before release.

To repeat the checks locally with dependencies installed, set
`$env:CI='true'` in PowerShell and run:

- In `frontend/`, run `npm.cmd run build` for a production build.
- In `backend/`, run `npm.cmd test` for accounts, persistence, marketplace,
  rentals and mocked provider tests.
- In `frontend/`, run `npm.cmd test -- --watchAll=false --runInBand`.
