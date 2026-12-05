# B. Braun Sample Request: AEM + MuleSoft handoff

A free-sample ordering flow for B. Braun Australia (ostomy and continence products). It is written in plain HTML, CSS and JavaScript with no framework and no build step. The code is split into self-contained components that line up with AEM components and clientlibs. Every backend call goes through one file (`clientlibs/clientlib-integration/js/api-client.js`).

No AEM XML, HTL or Sling Models are included. Use your own archetype. Each `components/<name>/` folder gives you the markup to turn into HTL, the CSS and JS for a clientlib, and comments marking every dialog field.

**To see it running:** open `index.html` straight from disk. With no endpoints configured it uses the built-in catalogue snapshot, the demo submit (nothing is sent) and OpenStreetMap for address lookup.

---

## 1. Folder structure

```
index.html                     Reference page, ASSEMBLED from the partials (don't edit by hand)
HANDOFF.md
tools/
  page.template.html           Page shell: <head>, BBSR_CONFIG, script order
  build-reference-page.mjs     node tools/build-reference-page.mjs -> rebuilds index.html
clientlibs/
  clientlib-base/              Load first, on every page that uses the flow
    css/tokens.css             Design tokens, scoped to .bbsr (--bbsr-*)
    css/fonts.css              @font-face, url() relative to resources/
    css/base.css               Scoped resets + shared patterns (step, pill, button, modal, toast...)
    js/core.js                 Namespace, config, state, component registry, event bus, helpers
    js/i18n.js                 UI microcopy dictionary (labels, validation, status text)
    resources/fonts/           BBraunTypeDigitalWeb-Regular.woff2, -Bold.woff2
  clientlib-integration/
    js/api-client.js           ALL MuleSoft calls (catalogue, submit, address)
  clientlib-catalog/
    js/catalog-snapshot.js     Fallback/mock catalogue rows (copy of the pricing sheet)
    js/catalog.js              Rows -> products; filter options, matches, search
    js/product-media.js        DAM photo URL + SVG fallback drawing
components/<name>/             One folder per AEM component: <name>.html / .css / .js
content/dam/bbraun-sample-request/products/   44 product photos (mirror of the DAM folder)
mulesoft/                      Example request/response payloads for every endpoint
```

## 2. Components

The page is a single-page flow. Elements marked `data-bbsr-flow-step` are the steps, and the Back button walks through them in page order. JS binds each component through `data-cmp-is="bbsr-<name>"`, following the AEM Core Components convention, so a component that isn't on the page is skipped.

| Component | `data-cmp-is` | What it is | Variants / states |
|---|---|---|---|
| **Header** | `bbsr-header` | Sticky bar: title, search slot, persona pill, Contact button, cart button with count | persona pill hidden/shown; cart count |
| **Product Search** | `bbsr-product-search` | Type-ahead over the catalogue, embedded in the Header | results / no results / "+N more"; keyboard combobox |
| **Back Navigation** | `bbsr-back-nav` | Floating Back button under the header | labels: Back / Back to results / Back to products; hidden on step 1 |
| **Persona Hero** (step 1) | `bbsr-persona-hero` | Split hero: ordering for a hospital vs for myself | `__option--clinician`, `__option--individual` |
| **Category Picker** (step 2) | `bbsr-category-picker` | Two cards: Ostomy / Continence | intro text per persona (clinician / individual / default) |
| **Product Filter** (step 3) | `bbsr-product-filter` | Cascading dropdowns built from the catalogue | Ostomy: System → Pouch type → Coupling ring (2-piece only). Continence: Product type |
| **Product Grid** (step 4) | `bbsr-product-grid` | Card grid of matching products ("Card Grid") | single list; two groups (pouches + matching baseplates) for 2-piece; empty state |
| ↳ Product Card | (block inside grid) | `.bbsr-product-card`: photo, short name, "3 options · 2 colours" | photo or drawn SVG fallback |
| **Product Detail** | `bbsr-product-detail` | Embedded in the grid section: badge, name, description, catalogue link, variant table with Order buttons, gallery | columns appear only when data exists; stacked table under 700px; Order / ✓ Added |
| **Cart Drawer** | `bbsr-cart-drawer` | Slide-in list of chosen samples → Checkout | empty / items; subtitle per persona |
| **Checkout** ("Form") | `bbsr-checkout` | Request form + order summary + confirmation | A Individual · B Ward stock · C Discharge pack · D Send to patient; empty cart; submitting; error; success; demo |
| **Persona Modal** | `bbsr-persona-modal` | Asks who they're ordering for at checkout if step 1 was skipped (e.g. arrived via search) | — |
| **Contact Modal** | `bbsr-contact-modal` | Email / phone / website links | each row is a candidate multifield item |

There is no footer in this build. The AEM page's global footer applies.

**Shared patterns** (in `base.css`, not components): `.bbsr-step`, `.bbsr-pill`, `.bbsr-button` (`--secondary`, `--submit`), `.bbsr-icon-button`, `.bbsr-back-link`, `.bbsr-crumbs`, `.bbsr-empty-state`, `.bbsr-modal`, `.bbsr-toast`, `.bbsr-product-media`, `.bbsr-u-sr-only`.

### CSS naming and scoping
- BEM with a `bbsr-` prefix on every class (`.bbsr-product-detail__order`, `.bbsr-button--submit`). No element-only or ID selectors.
- Tokens are CSS custom properties on `.bbsr` (the app root), so nothing leaks into the page.
- Element resets use `:where(.bbsr) h2 {...}`. This keeps them scoped while matching the original's low specificity, so component classes still win.
- Keyframes are prefixed (`bbsr-rise`, `bbsr-slide`, `bbsr-fade-in`). The only global class is `body.bbsr-noscroll`, which is set while a modal is open.
- IDs are prefixed `bbsr-` and used only for JS hooks and ARIA relationships.
- Checkout mode is `.bbsr--checkout` on the app root. It hides every `[data-bbsr-flow-step]`.

## 3. Clientlibs and load order

| Suggested category | Contents | Depends on |
|---|---|---|
| `bbsr.base` | tokens.css, fonts.css, base.css, core.js, i18n.js (+ `resources/fonts`) | — |
| `bbsr.integration` | api-client.js | bbsr.base |
| `bbsr.catalog` | catalog-snapshot.js, catalog.js, product-media.js | bbsr.base |
| `bbsr.components` | every `components/*/*.css` and `*.js` (checkout: address-autocomplete.js **before** checkout.js) | all of the above |

Load CSS in the head and JS at the end of the body. JS order inside `bbsr.components` only affects event-listener order, so keep the order used in `tools/page.template.html`. Component init runs on `DOMContentLoaded`.

The JS is ES2020 (`??`, classes, async/await, template literals). If your clientlib minifier is GCC, set `languageIn` to ES2020 or run the files through your `ui.frontend` build.

## 4. Dependencies

- **Third-party JS:** none. EmailJS (CDN) was removed because MuleSoft now receives the request.
- **Fonts:** B. Braun Type Digital (Regular, plus Bold shipped but not wired up, matching the original). If the site already loads the brand font, delete `fonts.css` and point `--bbsr-font-heading` at the site's family name.
- **Images:** product photos at `<damRoot>/products/<PRID>[_<colour>].jpg`. `PHOTOS` in `product-media.js` lists which exist. Missing photos fall back to a drawn SVG.
- **Browser features:** `fetch`, `AbortController`, `<template>`, CSS `:where()` and `:has()` (`:has()` only hides empty cells in the mobile table). Evergreen browsers only.
- **External services (address lookup only, used only when the MuleSoft address endpoint isn't set):** Google Places API (New) if `address.googleApiKey` is set, otherwise OpenStreetMap Nominatim. **Nominatim is for dev/demo only.** Its usage policy doesn't allow production autocomplete, so set `allowOpenStreetMapFallback:false` in production.

## 5. Configuration (`window.BBSR_CONFIG`)

Render this before the clientlibs load, for example from a context-aware config. Anything you leave out uses the defaults in `core.js`.

```js
window.BBSR_CONFIG = {
  damRoot: '/content/dam/bbraun-sample-request',   // default
  endpoints: {
    catalog:        'https://<mule-host>/sample-shop/v1/catalog',
    sampleRequest:  'https://<mule-host>/sample-shop/v1/sample-requests',
    addressSuggest: 'https://<mule-host>/sample-shop/v1/addresses',         // ?q= is appended
    addressDetails: 'https://<mule-host>/sample-shop/v1/addresses/{id}'
  },
  requestHeaders: { 'client_id': '...' },   // or a CSRF token if you proxy through AEM
  requestCredentials: 'same-origin',        // 'include' if MuleSoft needs cookies
  requestTimeoutMs: 20000,
  address: { googleApiKey: '', allowOpenStreetMapFallback: false }
};
```
An empty endpoint switches that integration to its fallback: catalogue snapshot, demo submit, or Google/OSM address lookup.

## 6. Authoring model

Two kinds of text:

1. **Dialog fields:** marketer copy (headings, intros, CTAs, images, links, legal text, contact details). Every one has a comment above it in the component HTML, for example:
   ```html
   <!-- AEM DIALOG FIELD: Hero Headline (Text) -->
   ```
   Static text is written straight into the markup. Text that JS shows conditionally is authored into inert `<template data-bbsr-copy="key">` elements inside the component, and JS reads them with `BBSR.copyText(root,'key')`. In HTL, render the dialog value into the matching template. `{placeholders}` such as `{count}`, `{query}` and `{reference}` are filled in by JS.
2. **i18n dictionary (`i18n.js`):** form field labels and placeholders, validation messages, status text ("Sending…"), counts and ARIA labels. Map these keys to an AEM i18n dictionary, or render overrides into `window.BBSR_I18N`.

Fixed codes are **not** authorable, because JS logic depends on them: `data-persona` (`nurse|individual`), `data-cat` (`ostomy|continence`), `data-who`, salutation codes (`MR|MRS|NEUTRAL`) and request-type codes.

Catalogue content (product names, descriptions, variants, catalogue links) is data from MuleSoft, not dialog fields.

## 7. MuleSoft integration points

Every call is in `api-client.js`. In the code, look for `MULESOFT INTEGRATION POINT` in JS and `MULESOFT INTEGRATION` in HTML. Example payloads are in `/mulesoft/`. Errors are expected as `{ "error": { "code", "message", "details" } }` with a 4xx or 5xx status.

### 7.1 Catalogue: `GET endpoints.catalog`
- **Trigger:** page load (`ready` event), once.
- **Input:** none. Add query params to the configured URL if needed.
- **Output:** `{ "rows": [ ... ] }` or a bare array (`mulesoft/catalog.response.example.json`). Each row has these fields: `businessArea, category, couplingRing, holeSize, colour, subCategory, baseplateType, pouchType, size, specifications, length, volume, productCode, description, packQty, unitOfMeasure, webShopUrl`. These are the columns of the source pricing sheet. Empty values are `""`.
- **Grouping rule (important):** rows must be in sheet order. A row with `webShopUrl` starts a product, and the following rows with an empty `webShopUrl` are its variants. `webShopUrl` containing "Not promoted"/"Old product" hides the group. The PRID in `webShopUrl` also picks the product photo. If you'd rather send an explicit `productGroupId` and `imageId`, that's a small change in `catalog.js` (`groupRows`) and `product-media.js`.
- **UI states:** shown as `data-bbsr-catalog-state` on the app root and the `bbsr:catalog-state` event.
  `snapshot` (no endpoint) → `loading` (snapshot stays usable, nothing blocks) → `live` (dropdowns and grid re-render) or `error` (snapshot kept, console warning).

### 7.2 Submit sample request: `POST endpoints.sampleRequest` (the main one)
- **Trigger:** Checkout submit, after client-side validation passes (`checkout.js` → `submit()`).
- **Headers:** `Content-Type: application/json`, `Accept: application/json`, `Idempotency-Key: <clientRequestId>`, plus `requestHeaders`. This is a CORS preflight request, so allow these headers.
- **Input:** `mulesoft/sample-request.{ward-stock,send-to-patient,personal-use}.json`. Summary:

  | Field | Notes |
  |---|---|
  | `clientRequestId` | `SR-XXXXXX`, client-generated, use for idempotency |
  | `submittedAt`, `locale`, `source.pageUrl` | |
  | `persona` | `CLINICIAN` \| `INDIVIDUAL` |
  | `requestType` | `WARD_STOCK` \| `DISCHARGE_PACK` \| `SEND_TO_PATIENT` \| `PERSONAL_USE` |
  | `contactEmail` | who to reply to (the patient's email for `SEND_TO_PATIENT`) |
  | `requester` | `salutation` (`MR\|MRS\|NEUTRAL\|null`), `firstName`, `lastName`, `jobTitle`, `organisation`, `mobile`, `email` (unused fields are `null`) |
  | `patient` | `{fullName, mobile, email}` for `SEND_TO_PATIENT`, else `null` |
  | `delivery` | `recipient` (`REQUESTER\|PATIENT`), `address {line1, suburb, state (NSW…), postcode, country:"AU"}`, `instructions` (ward/discharge only) |
  | `comments` | free text ≤1000 chars or `null` |
  | `items[]` | `{productCode, productName, colour, size, quantity:1}`, at least 1 |
  | `consent` | `{marketingOptIn, privacyPolicyAccepted:true}` |

- **Required fields per type** (validated in the browser, please re-validate server-side):
  - all types: at least 1 item and the privacy policy accepted
  - Individual: first name, last name, mobile, email, address
  - Ward stock / Discharge pack: first name, last name, job title, organisation, mobile, email, address
  - Send to patient: first name, last name, organisation, patient name/mobile/email, patient address
- **Output:** `2xx {"reference":"SR-000123","status":"RECEIVED"}`. The confirmation screen shows the server's `reference`, or `clientRequestId` if none comes back.
- **UI states:**
  | State | What the user sees |
  |---|---|
  | submitting | Submit disabled, label "Sending…", `aria-busy="true"` |
  | success | Confirmation: tick, reference, item count, delivery address, "Start a new request" |
  | validation error (4xx with `details[]`) | Field-level messages; `details[].field` paths are mapped by `API_FIELD_MAP` in `checkout.js` (e.g. `requester.email`, `delivery.address`) |
  | other error / timeout / network | Red summary at the top of the form ("Submit Error Message" dialog field with ` (ERROR_CODE)`), form keeps its data, user can retry |
  | demo (no endpoint) | Nothing sent; payload and a plain-text e-mail version logged to the console; title "Request ready (demo)" |
- **Notification e-mail:** the old site e-mailed the samples team directly. `BBSR.api.formatAsEmailText(payload)` reproduces that e-mail. Samples are in `mulesoft/*.email.txt`.

### 7.3 Address autocomplete: `GET endpoints.addressSuggest` + `GET endpoints.addressDetails`
- **Trigger:** typing 4+ characters in a Delivery address field (debounced 250 ms; earlier requests are aborted), then picking a suggestion.
- **Input:** `?q=<text>`, then `{id}` in the details URL.
- **Output:** `{ "suggestions": [ {id, label} ] }`, then `{ street, suburb, state: "NSW", postcode }` (`mulesoft/address-*.json`). Wrapping Google Places, AddressFinder or G-NAF behind MuleSoft keeps API keys out of the browser.
- **UI states:** list closed (under 4 chars) · suggestions (arrow keys + Enter) · "No matching address found…" · "Address lookup is unavailable…" (service error) · "That result has no full street address…" (no street/postcode) · picked (green tick). The visitor must pick a suggestion to submit.

### 7.4 Search (optional, no endpoint today)
Search runs in the browser over the loaded catalogue (`BBSR.catalog.search`). If the catalogue becomes too large to send to the browser, replace that one function with a call to a search API that returns `[{f: product, hit: variant|null}]`. The markup doesn't change.

### 7.5 Product photos (DAM)
Photos aren't from MuleSoft. They're DAM assets under `damRoot`, and `content/dam/bbraun-sample-request/products/` mirrors that folder. To avoid editing the `PHOTOS` manifest for each new photo, add an image field to the catalogue rows.

## 8. Events (for analytics / Adobe Client Data Layer)
These are dispatched on `document` as `CustomEvent('bbsr:<name>', {detail})`: `ready`, `persona-changed`, `cart-changed`, `checkout-changed`, `catalog-state`, `catalog-updated`, `request-submitted {reference, demo, requestType, itemCount}`, `request-failed {code, status}`, `reset`.

## 9. What changed vs. the original V1.0
- **Same look and behaviour:** a side-by-side headless-browser run of the whole flow (desktop 1280px and mobile 390px: hero, filters, grid, detail, cart, all checkout variants, validation, address pick, search, modals) gave pixel-identical screenshots and identical text and state at every step. The one exception is the demo confirmation wording.
- EmailJS removed; submission is now JSON to MuleSoft (§7.2).
- Hard-coded Google Maps API key removed from the code. It's now `address.googleApiKey` in config, and the MuleSoft proxy is preferred.
- Live Google-Sheets CSV option (`LIVE_CSV_URL`) replaced by the MuleSoft catalogue endpoint.
- Form values sent as codes (`MR`, `WARD_STOCK`, ...) with labels in i18n.
- Dead code dropped: unused state/postcode/country fields, unused CSS (`.note`, `.down`, `.detailTop`, swatch picker, the always-hidden back link inside the checkout form).
- Small fix: the detail table's "✓ Added" state now also updates when an item is removed from the checkout summary.

## 10. Notes for the integration team
- **Spam protection:** the submit endpoint is public and collects personal and health-adjacent data (patient details). Add rate limiting or a CAPTCHA at the API gateway, and confirm retention with the privacy policy owner.
- **CORS:** if the browser calls MuleSoft directly, allow the AEM publish origin plus the `Content-Type` and `Idempotency-Key` headers. If you proxy through AEM instead, add the CSRF token via `requestHeaders`.
- **Previous keys:** the Google key and EmailJS IDs were in the old public site's source. If that site is retired, consider rotating them.
