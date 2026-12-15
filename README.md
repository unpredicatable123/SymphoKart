# SymphoKart

SymphoKart is a **multi-tenant e-commerce platform** for businesses in India. Any merchant can run their own online store on it. Each merchant gets an **isolated store**: their own subdomain, products, orders and customers, which no other store can see.

- **Payments go directly to the merchant**, through the merchant's own payment gateway account. SymphoKart never holds or routes the money.
- **SymphoKart earns from a monthly subscription** paid by each merchant, not from a commission on sales.

---

## How it works

1. The SymphoKart team **onboards a merchant** in Sympho Admin. This creates the merchant, their store and their subdomain, then emails the merchant an invite.
2. The merchant **logs in** at `storename.symphokart.com/admin` and sets up the store: details, GST info, products, and their own Razorpay account.
3. The merchant **publishes** the store, which goes live at `storename.symphokart.com`.
4. **Customers** visit that store, sign up or check out, and pay. They only ever see that one store.
5. The payment goes **straight to the merchant's account**. The merchant gets the order in their admin, then packs and ships it.
6. SymphoKart **bills the merchant** a monthly subscription and monitors all stores from Sympho Admin.

---

## Three logins

SymphoKart has three separate types of user. Each has its own accounts, its own login and its own sessions. A login for one never works for another.

| Login              | Who uses it                 | URL                              | Purpose                                                                       |
| ------------------ | --------------------------- | -------------------------------- | ----------------------------------------------------------------------------- |
| **Sympho Admin**   | SymphoKart platform team    | `admin.symphokart.com`           | Onboard merchants, monitor every store, billing, support tickets              |
| **Merchant login** | Store owner and their staff | `storename.symphokart.com/admin` | Merchant's own space: products, orders, payments, customers, shipping, offers |
| **Customer login** | Shoppers                    | `storename.symphokart.com`       | Buy from that one store: cart, checkout, orders, profile                      |

- **Sympho Admin accounts** belong to the platform, not to any store.
- **Merchant and customer accounts** belong to exactly one store (`store_id`). A customer who shops at two stores has two separate accounts.

---

## Domains

| Domain                                | What it serves                                                      |
| ------------------------------------- | ------------------------------------------------------------------- |
| `symphokart.com`                      | Marketing site, pricing, merchant signup form                       |
| `admin.symphokart.com`                | Sympho Admin (platform team only)                                   |
| `storename.symphokart.com`            | A merchant's storefront and customer login                          |
| `storename.symphokart.com/admin`      | That merchant's admin space                                         |
| `mystore.com` and `mystore.com/admin` | Merchant's own custom domain, which works the same as the subdomain |

**Reserved subdomains:** `admin`, `www`, `api` and other platform names can never be used as a store name.

---

## Architecture

The platform is split into these modules:

| Module            | Covers                                                               |
| ----------------- | -------------------------------------------------------------------- |
| **Identity**      | Auth for all three logins, roles (RBAC), sessions, merchant staff    |
| **Tenant**        | Business, store, subdomains, custom domains, plans, limits           |
| **Commerce**      | Products, categories, inventory, cart, checkout, orders, customers   |
| **Storefront**    | 5 themes, customization, domain routing, responsive UI               |
| **Payment**       | Razorpay (first), later PayU, BillDesk, PayGlocal. Webhooks, refunds |
| **Shipping**      | Shipping partners, AWB, tracking, returns and exchanges              |
| **Offers**        | Offers, discount coupons, eligible products                          |
| **Billing**       | SymphoKart's own subscriptions: trials, plans, invoices, renewals    |
| **Communication** | Email, WhatsApp, notifications                                       |
| **AI**            | Product descriptions, SEO, recommendations, WhatsApp AI              |
| **Platform Ops**  | Sympho Admin, CRM, analytics, support, reports                       |

---

## Core rules

These rules apply to every part of the product.

1. **Tenant isolation.** Every store-owned table has a `store_id`, and every query on that data is filtered by `store_id`. Data from one store must never appear in another, whether in an API response, a search, a report, a cache or a log.
2. **Store from the request.** The current store is worked out from the domain of the request (subdomain or custom domain), never from a value the client sends.
3. **Separate logins.** Sympho Admin, merchant and customer auth are separate: separate user tables, separate sessions, and separate cookies.
4. **The platform never touches the money.** Customer payments use the merchant's own gateway keys. Those keys are stored encrypted, scoped to their `store_id`, and never sent to the browser or written to logs.
5. **Support access is audited.** If the SymphoKart team needs to see inside a store, the merchant must approve it and the access is logged.
6. **GST compliance.** Products carry an HSN/SAC code and GST rate, and customer orders produce a GST tax invoice.

---

## Phase plan

| Phase | Name                           | Includes                                                                                                                                                                     | Milestone                                               |
| ----- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| **0** | Foundation                     | Multi-tenant data model, subdomain routing, reserved names, Sympho Admin login, merchant onboarding and basic monitoring, merchant login with invite, transactional email    | Sympho Admin onboards a merchant into an isolated store |
| **1** | Catalog setup                  | Onboarding wizard (store details, GSTIN), dashboard shell, inventory (products, variants, SKU, MOQ, stock, images, categories, tags), HSN/SAC and GST rate, connect Razorpay | Merchant store fully configured                         |
| **2** | Storefront and checkout        | 3 themes, product pages, basic search, customer login, cart, checkout, Razorpay payment and webhooks, orders, GST invoice, order emails, publish store                       | First real order                                        |
| **3** | Order operations               | Orders workflow, payments and refunds, customers, shipping partners, AWB, tracking, returns and exchanges, dashboard with real data                                          | Pilot merchants                                         |
| **4** | Monetization and launch        | Subscription billing, custom domains with SSL, staff roles for merchants and the SymphoKart team, full Sympho Admin, marketing site with signup                              | Public launch (paid)                                    |
| **5** | Customer experience and offers | Customer profile, home page sections, search filters and sort, reviews, offers and coupons, referral, 2 more themes                                                          | Better conversion                                       |
| **6** | Growth and AI                  | AI engine, WhatsApp notifications, more payment gateways, advanced analytics                                                                                                 | Competitive edge                                        |

**Current phase:** Phase 4 (monetization and launch), merchant side: staff roles and custom domains are done. Phases 1 to 3 are done. Sympho Admin, including its Phase 4 billing and team work, is handled separately by the platform team.

The full plan is in [`docs/SymphoKart-Phase-Plan.pdf`](docs/SymphoKart-Phase-Plan.pdf).

---

## Product decisions

| Decision                  | Choice                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product name              | SymphoKart                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Revenue model             | Monthly merchant subscription, no commission                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Subscription plans        | Kept in the database and edited in Billing → Plans; launched with 1 month ₹5,000, 3 months ₹13,500, 6 months ₹25,000, 1 year ₹50,000, plus 18% GST. Editing a plan changes only new payment requests: each subscription keeps the name, length and price it was sold at. A plan that has been sold is retired, not deleted. Paid by UPI to SymphoKart, confirmed by hand with the UPI transaction ID. The subscription starts on the day the payment is confirmed                                                                                                                                                                                                                                                                                                      |
| Subscription invoices     | A GST tax invoice for every paid subscription, issued automatically when the team marks the payment as paid, numbered SK/26-27/00001 (one series per financial year, apart from merchants' own INV/ series). It copies SymphoKart's details from Billing settings and the merchant's from their business profile, falling back to the owner's name; CGST + SGST in SymphoKart's state, IGST elsewhere. Sent to the owner in the same email as their setup invite (on its own if they have already joined), with a link to view or save it as PDF. Opened from the store's page in Sympho Admin (Stores → store → Invoice, or Create invoice if it was not issued); no invoices or subscriptions list page. Never edited, and a store with an invoice cannot be deleted |
| Who holds payments        | The merchant, through their own gateway account                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| First payment gateway     | Razorpay                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Merchant onboarding       | Done by the SymphoKart team in Sympho Admin: basic details, store name and a plan. The owner is emailed a UPI QR code for SymphoKart; the invite link goes out only after the team confirms the payment. The Phase 4 signup form feeds into the same flow. Started from the Onboard merchant button on Stores (`/stores/new`), not a sidebar item. Store names are unique (ignoring case and spaces), like store addresses; the form says so under the field while typing. There is no Signup requests page for now                                                                                                                                                                                                                                                    |
| Sympho Admin URL          | `admin.symphokart.com`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Merchant admin URL        | `storename.symphokart.com/admin`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Customer accounts         | One account per store                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Market                    | India (INR, GST)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Tech stack                | TypeScript, SvelteKit, Tailwind CSS, Neon Postgres (Drizzle)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Hosting                   | Vercel                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Auth                      | Own session layer, separate per login type. Not better-auth, whose user table allows each email only once, but SymphoKart needs one customer or merchant account per store                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Sympho Admin sign-in      | Password, plus optional two-step login (app codes, 10 backup codes). 5 wrong tries in 15 min blocks that email for 15 min. Sessions end after 8 h idle or 30 days. Reset links last 30 min                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Store goes offline        | Only automatically, when the merchant's subscription ends (Billing, Phase 4). No manual suspend in Sympho Admin                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Renewal reminders         | Email to the merchant 5 days and 3 days before their subscription ends, asking them to renew. The store goes offline on the end date                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Renewals                  | The store owner renews from Settings → Subscription in their admin: they choose a plan on offer, get the same UPI QR as at onboarding (on the page and by email), and can cancel it until it is paid. One unpaid request per store. It shows on Sympho Admin → Stores under Awaiting payment marked Renewal; confirming it with the UTR starts the new period when the paid one ends (today if it has ended), brings a store that went offline back to setup, and emails the GST invoice. Every invoice is listed on that page to view or save as PDF. Staff and support visits never see it                                                                                                                                                                           |
| Design language           | SymphoZen ([`design.md`](design.md)). Storefront and marketing pages are always light; the admin consoles follow the viewer's theme                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Email provider            | Resend. For now sent from `team@symphozen.com` (already verified); move to a verified `mail.symphokart.com` subdomain before public launch. Transactional email only on that sender; any future marketing email uses a separate one so it cannot hurt inbox placement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Money and tax storage     | Prices in integer paise; GST rates in basis points; prices include GST by default (a per-store setting)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Gateway secrets           | Merchant Razorpay key secrets are encrypted with AES-256-GCM (`GATEWAY_SECRETS_KEY`), bound to their store, checked with Razorpay before saving, and only the store owner can change them                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| File storage              | Cloudflare R2. One bucket, files under `stores/{store_id}/`, served from a public custom domain. Uploads go through the server, one file per request (Vercel's 4.5 MB limit)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Storefront themes         | 3 themes for now (Lotus, Studio, Bazaar), chosen by the merchant in Storefront settings; 2 more in Phase 5. Every theme is light and built from the design.md tokens: a theme changes the accent colour and layout, never the components                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Customer checkout         | Guest checkout is allowed; a customer account (one per store) is optional and keeps orders and invoices together. Guests open their order from a signed link in the confirmation email                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Order and invoice numbers | Orders run #1001, #1002… per store. Invoice numbers are assigned when an order is paid, one series per store per financial year: INV/26-27/00001 (GST rule 46, at most 16 characters)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Delivery charges          | One flat charge per order, optionally free above an order value. GST on delivery follows the principal supply: the highest GST rate among the items                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| GST on orders             | Same state as the seller: CGST + SGST; other states: IGST, decided by the delivery address. Split line by line so invoice rows add up exactly. Sellers not registered for GST charge none                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Stock                     | Checked when adding to cart and at checkout, taken off when the payment is captured. Not held while the customer pays, so two buyers can rarely take the last unit; the merchant then cancels and refunds one                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Payment confirmation      | Razorpay Checkout's signature is verified with the merchant's key secret and the payment is captured on the merchant's account. A Razorpay webhook (per store, signed with a secret the merchant saves) confirms payments if the customer closes the page; each delivery is handled once                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Publishing                | The store owner publishes from Storefront settings once business details, one active product and Razorpay are in place. Before that, only the merchant's signed preview can see the storefront. A suspended store stays offline                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Shipping                  | Manual for now: the merchant packs, ships with any courier and enters its name, AWB and tracking link; the customer is emailed at each step and the merchant marks the order delivered. No courier integration (Shiprocket or similar) until it is needed, e.g. for cash on delivery                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Refunds                   | Full or partial, through the merchant's own Razorpay, from the order page. The amount is reserved on the order before Razorpay is called, so refunds can never add up to more than was paid. Cancelling an order before it ships refunds it in full and puts its stock back                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Credit notes              | GST-registered sellers get a credit note for every refund: CN/26-27/00001, one series per store per financial year, tax reversed in the same proportion as the invoice (GST rule 53)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Returns and exchanges     | The customer asks from their order page within the store's return window (7 days after delivery by default, 0 turns returns off). The merchant approves with instructions or declines with a reason, marks the parcel received, then refunds or ships a replacement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Customers                 | Everyone with an account at the store plus every guest who has paid, one row per email. Customer pages are addressed by account or order id, never by email in the URL                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Merchant staff            | The store owner invites staff from Settings → Staff with one of three fixed roles: Manager (everything except payment keys, staff and publishing), Orders (orders, shipping, returns, customers; no refunds) or Catalog (products, categories, inventory). Checked on every admin page and form action; role changes and removed access apply at once. Up to 25 staff per store. Roles live in the store-owned `merchant_staff` table, so `schema.ts` is unchanged                                                                                                                                                                                                                                                                                                     |
| Custom domains            | One per store, connected by hand. The owner adds it in Settings → Domain and creates two DNS records: a TXT record (`_symphokart.{domain}`) proving ownership, and an A record (main domain) or CNAME (subdomain) pointing at Vercel. Once the TXT record is found the store answers on the domain and the SymphoKart team adds it to the Vercel project, which issues SSL; an HTTPS check then marks it live. A main domain's `www.` redirects to it. The subdomain always keeps working, so a lapsed domain never takes a store offline. No Vercel API yet                                                                                                                                                                                                           |
| Support tickets           | Merchants (owner and every staff role) raise tickets from Help in their admin with a title, a topic and a description; the SymphoKart team works them in Sympho Admin → Tickets (needs reply, waiting on merchant, resolved; priority and owner). Each side is emailed when the other replies, and a merchant reply reopens a resolved ticket. Tickets are numbered T-1001 onwards across the platform. A ticket holds only what the merchant wrote; new tickets and replies are also sent to `PLATFORM_ALERT_EMAIL` if set                                                                                                                                                                                                                                            |
| Support access            | Asked for from a ticket in Sympho Admin (Support access button) with a reason and a time limit (1 hour, 4 hours, 1 day or 3 days); the store owner is emailed and approves or declines on that ticket in their admin (or Settings → Support access), and a request not answered in 3 days lapses. Approved access is read-only: the team member opens the store admin with its own `sk_support` cookie (never a merchant session), every request that is not a page view is refused, and payment keys, staff, domain, preview and Help stay closed. Every page viewed is written to the audit log before it is shown, and the owner sees the full log and can end access at any time. No separate Support access or Abuse reports page in Sympho Admin                 |

---

## Glossary

| Term       | Meaning                                                       |
| ---------- | ------------------------------------------------------------- |
| **Tenant** | One merchant's store and everything in it                     |
| **SKU**    | Stock Keeping Unit: a unique code for each product or variant |
| **MOQ**    | Minimum Order Quantity                                        |
| **GST**    | Goods and Services Tax (India)                                |
| **GSTIN**  | A business's GST registration number                          |
| **HSN**    | Tax classification code for goods                             |
| **SAC**    | Tax classification code for services                          |
| **AWB**    | Air Waybill: the courier's shipment tracking number           |

---

## Tech stack

| Layer                | Choice                                                                                                                                   |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Language             | TypeScript                                                                                                                               |
| Frontend and backend | Svelte 5 (runes) and SvelteKit 2                                                                                                         |
| Styling              | Tailwind CSS 4, tokens from [`design.md`](design.md) in [`src/routes/layout.css`](src/routes/layout.css)                                 |
| Database             | Neon Postgres, via Drizzle ORM and the Neon HTTP driver                                                                                  |
| Auth                 | Our own session layer: one user table, session table and cookie per login type. Passwords use argon2id, and only token hashes are stored |
| Email                | [Resend](https://resend.com) HTTP API. Without `RESEND_API_KEY` in local dev, emails are written to `./.mail`                            |
| Files                | Cloudflare R2 (S3 API, signed with `aws4fetch`). Without R2 in local dev, uploads are saved to `./.uploads`                              |
| Hosting              | Vercel (`@sveltejs/adapter-vercel`, Node 22)                                                                                             |
| Tests                | Vitest                                                                                                                                   |

### Getting started

```sh
npm install
cp .env.example .env              # then set DATABASE_URL to a Neon dev branch
npm run db:migrate                # create the tables
npm run platform:seed -- you@symphozen.com "Your Name"   # first Sympho Admin account (asks for a password)
npm run dev
```

Browsers resolve `*.localhost` on their own, so every host works locally with no hosts-file changes:

| URL                                   | Serves                      |
| ------------------------------------- | --------------------------- |
| `http://localhost:5173`               | Marketing site              |
| `http://admin.localhost:5173`         | Sympho Admin                |
| `http://{store}.localhost:5173`       | That store's storefront     |
| `http://{store}.localhost:5173/admin` | That store's merchant admin |

### Commands

| Command                 | Does                                                                |
| ----------------------- | ------------------------------------------------------------------- |
| `npm run dev`           | Dev server                                                          |
| `npm run build`         | Production build (Vercel output)                                    |
| `npm run check`         | Type-check Svelte and TypeScript                                    |
| `npm test`              | Unit tests                                                          |
| `npm run db:generate`   | Write a SQL migration from changes to `src/lib/server/db/schema.ts` |
| `npm run db:migrate`    | Apply migrations to `DATABASE_URL`                                  |
| `npm run db:studio`     | Browse the database                                                 |
| `npm run platform:seed` | Create a Sympho Admin account or reset its password                 |

### How a request finds its store

1. `src/hooks.ts` (`reroute`) maps the host to a route folder. `admin.` goes to `src/routes/platform`, `{store}.` and any other public domain name (a possible custom domain) to `src/routes/store`, the root domain to `src/routes/site`, and anything else (IPs, localhost, nested subdomains) to a 404. Every path is prefixed, so no host can reach another host's pages.
2. `src/hooks.server.ts` looks up the store by its subdomain, or by a custom domain that a store has verified (otherwise there is no store and the page is a 404), loads the session for that host's login type, and redirects signed-out visitors away from the `(app)` route groups. It does this before form actions run.
3. Store-owned queries always take the store id from `locals.store`, never from the request body or query string.

The host rules live in `src/lib/tenant/host.ts`, and the reserved subdomains in `src/lib/tenant/reserved.ts`.

### Code layout

Each login type gets its own route folder, and server code is grouped by the modules in [Architecture](#architecture).

```
src/
├─ hooks.ts                    host → route folder (reroute)
├─ hooks.server.ts             store from host, sessions, sign-in guard, headers
├─ routes/
│  ├─ site/                    symphokart.com: marketing (Phase 4 signup)
│  ├─ platform/                admin.symphokart.com: Sympho Admin
│  │  ├─ (auth)/login
│  │  ├─ (app)/                signed-in pages, one folder per section
│  │  └─ logout
│  ├─ store/                   {store}.symphokart.com
│  │  ├─ (storefront)/         storefront: home, products, cart, checkout, orders, account
│  │  ├─ webhooks/razorpay     that store's Razorpay webhook
│  │  └─ admin/                merchant admin: (auth)/login, (auth)/invite, (app)/…
│  └─ unknown/                 every other host: 404
├─ lib/
│  ├─ navigation.ts            the section map for each console, tagged by phase
│  ├─ components/              shared UI (design.md): Button, TextField, SelectField, ConsoleShell…
│  │  ├─ merchant/             merchant admin form pieces (business details, address)
│  │  └─ storefront/           storefront shell, product cards, totals, GST invoice, credit note
│  ├─ identity/                merchant staff roles: who can open which admin section
│  ├─ tenant/                  host and store-name rules, custom domain rules, GST rules (GSTIN, HSN/SAC, rates)
│  ├─ commerce/                product and checkout form rules, GST maths (tax.ts), refund and return rules, order status labels
│  ├─ storefront/              the storefront themes
│  ├─ money.ts                 rupees ↔ paise
│  └─ server/                  server-only, grouped by module
│     ├─ db/                   Drizzle schema (schema.ts platform + identity, schema-store.ts store-owned) and Neon client
│     ├─ identity/             sessions, passwords and guards for each login type (customers since Phase 2), merchant staff
│     ├─ tenant/               stores, onboarding, store URLs, business profile, publishing, custom domains
│     ├─ commerce/             catalog, carts, orders, fulfilment, refunds, returns, customers, dashboard
│     ├─ payment/              merchant's Razorpay connection, checkout, webhooks, secret encryption
│     ├─ storefront/           what shoppers can see, merchant preview
│     ├─ storage/              file uploads: Cloudflare R2, local folder in dev
│     ├─ communication/        email and templates
│     └─ platform-ops/         audit log, activity, support access
└─ static/brand/               logo files
```

New modules (`billing/`, `shipping/`, `offers/`, `ai/`) get a folder under `src/lib/server/` when their phase starts.

### Sympho Admin sections

Every section is listed in `platformNav` (`src/lib/navigation.ts`) with the phase that builds it. A section from a later phase opens a planned page saying what it will do and which core rules it must follow, so the whole structure is visible now.

| Group     | Section                                                 | Path                                        | Phase              |
| --------- | ------------------------------------------------------- | ------------------------------------------- | ------------------ |
| Overview  | Dashboard                                               | `/`                                         | 0 ✅               |
| Merchants | Stores, store detail                                    | `/stores`, `/stores/[id]`                   | 0 ✅               |
| Merchants | Onboard merchant (button on Stores, not in the sidebar) | `/stores/new`                               | 0 ✅               |
| Billing   | Plans, Billing settings                                 | `/billing/plans`, `/billing/settings`       | 0 ✅ (built early) |
| Support   | Tickets (with support access)                           | `/support/tickets`, `/support/tickets/[id]` | 4 ✅               |
| Insights  | Analytics (subscription revenue, renewals)              | `/insights/analytics`                       | 4 ✅               |
| Insights  | Reports                                                 | `/insights/reports`                         | 4                  |
| Platform  | Activity                                                | `/activity`                                 | 0 ✅               |
| Platform  | Team, Settings                                          | `/team`, `/settings`                        | 4                  |

**Adding or building a section:**

1. Add it to the navigation map with its phase.
2. Create its folder under `src/routes/platform/(app)/`. Until its phase starts, the page renders `<PlannedPage>`.
3. When the phase starts, replace `<PlannedPage>` with the real page, and put its server code in that module's folder.

`npm test` fails if a navigation item has no page. The storefront (Phase 2) follows the same pattern.

### Merchant admin sections

Listed in `merchantNav` (`src/lib/navigation.ts`); pages live in `src/routes/store/admin/(app)/`.

| Group      | Section                                        | Path                                                             | Phase |
| ---------- | ---------------------------------------------- | ---------------------------------------------------------------- | ----- |
| Store      | Home (work queue, sales, best sellers)         | `/admin`                                                         | 3 ✅  |
| Store      | Setup wizard (business, GSTIN, address)        | `/admin/setup`                                                   | 1 ✅  |
| Catalog    | Products, add / edit product, photos           | `/admin/products`, `/admin/products/new`, `/admin/products/[id]` | 1 ✅  |
| Catalog    | Categories                                     | `/admin/categories`                                              | 1 ✅  |
| Catalog    | Inventory                                      | `/admin/inventory`                                               | 1 ✅  |
| Sales      | Orders, shipping, refunds, credit notes        | `/admin/orders`                                                  | 3 ✅  |
| Sales      | Customers                                      | `/admin/customers`                                               | 3 ✅  |
| Sales      | Offers                                         | `/admin/offers`                                                  | 5     |
| Fulfilment | Shipping, Returns                              | `/admin/shipping`, `/admin/returns`                              | 3 ✅  |
| Settings   | Business details                               | `/admin/settings/business`                                       | 1 ✅  |
| Settings   | Payments (Razorpay)                            | `/admin/settings/payments`                                       | 1 ✅  |
| Settings   | Storefront (publish, theme, delivery, returns) | `/admin/settings/storefront`                                     | 2 ✅  |
| Settings   | Staff (invite, roles, remove access)           | `/admin/settings/staff`                                          | 4 ✅  |
| Settings   | Domain (custom domain, DNS check)              | `/admin/settings/domain`                                         | 4 ✅  |
| Settings   | Subscription (plan, renew, invoices; owner)    | `/admin/settings/subscription`                                   | 4 ✅  |
| Help       | Help: raise and answer tickets                 | `/admin/help`, `/admin/help/[id]`                                | 4 ✅  |
| Help       | Support access (approve, decline, log)         | `/admin/settings/support`                                        | 4 ✅  |

Catalog rules: every product has at least one variant (one per combination of up to 3 options). Money is stored as integer paise, GST rates as basis points (1800 = 18%). SKUs are unique per store. Up to 10 photos per product (JPEG, PNG or WebP, 4 MB each, type checked from the file's bytes), stored under `stores/{store_id}/` in R2. HSN codes have 4, 6 or 8 digits, SAC codes 6 digits starting with 99. A GSTIN is checked with its checksum and must match the business address's state.

### Storefront pages

Served at `{store}.symphokart.com` from `src/routes/store/(storefront)/`. While a store is unpublished, every page except the home page (which says the store is getting ready) redirects there, and nothing about the store is loaded. The merchant sees it through **Preview** in the admin, which sets a short-lived signed cookie.

| Page                | Path                                                                 | Notes                                                                                                                      |
| ------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Home                | `/`                                                                  | Hero and latest products, in the store's theme                                                                             |
| Products and search | `/products?q=&category=`                                             | Active products only                                                                                                       |
| Product             | `/products/[slug]`                                                   | Photos, options, MRP saving, stock, MOQ, add to cart, buy now                                                              |
| Cart                | `/cart`                                                              | Quantities, problems (out of stock, below MOQ), totals with GST                                                            |
| Checkout            | `/checkout`                                                          | Contact and delivery address, optional business GSTIN, Razorpay Checkout                                                   |
| Order               | `/orders/[id]`                                                       | Opened by the customer's account or the signed link in their email; tracking, updates, refunds, return or exchange request |
| Invoice             | `/orders/[id]/invoice`                                               | GST tax invoice, printable                                                                                                 |
| Credit note         | `/orders/[id]/credit-notes/[refundId]`                               | GST credit note for a refund, printable                                                                                    |
| Account             | `/account`, `/account/login`, `/account/register`, `/account/forgot` | Customer login, separate from merchants (`sk_customer` cookie)                                                             |
| Webhook             | `/webhooks/razorpay`                                                 | Razorpay payment and refund events for that store, checked with its webhook secret                                         |

### Deploying to Vercel

- Add `symphokart.com` and `*.symphokart.com` to the Vercel project. Wildcard domains need the domain's nameservers to point at Vercel.
- Set `DATABASE_URL` (the Neon production branch, pooled), `PUBLIC_ROOT_DOMAIN=symphokart.com`, `RESEND_API_KEY`, `MAIL_FROM`, `MAIL_REPLY_TO`, the `R2_*` variables and `GATEWAY_SECRETS_KEY` (a separate random key per environment; never change it once merchants have connected Razorpay, or their saved secrets can no longer be read), and `ENCRYPTION_KEY` (32 random bytes, base64, a different one per environment; it encrypts Sympho Admin two-step login keys, and losing it makes them unreadable). Enter SymphoKart's legal name, GSTIN, address, SAC code and UPI ID in Sympho Admin → Billing settings. `SYMPHOKART_UPI_ID` (and `SYMPHOKART_UPI_NAME`) is only a fallback for when no UPI ID is saved there.
- Email deliverability (so invites reach the inbox, not Spam or Promotions):
  - Verify `mail.symphokart.com` in Resend and add its SPF, DKIM and MX records to DNS.
  - Add a DMARC record for the domain, e.g. `_dmarc` TXT `v=DMARC1; p=none; rua=mailto:dmarc@symphokart.com`, and tighten to `p=quarantine` once reports look clean.
  - Turn off open and click tracking for the domain in Resend. Click tracking rewrites invite links through another domain, which spam filters distrust.
  - Templates in `src/lib/server/communication/` stay transactional: text wordmark, no remote images, one call to action, a plain-text part, factual subjects.
- Set `PLATFORM_ALERT_EMAIL` to the team inbox: it gets an email for every new support ticket and merchant reply (and for custom domains, below).
- Custom domains are added by hand. When a merchant proves a domain, it shows in Sympho Admin → Activity ("Proved a custom domain: add it in Vercel"), and an email goes to `PLATFORM_ALERT_EMAIL` if set. Add the domain (and `www.` for a main domain) in the Vercel project's Domains settings; the merchant then presses Check DNS. Remove it there when the merchant removes it. If Vercel shows a project-specific CNAME target, set `CUSTOM_DOMAIN_CNAME` (and `CUSTOM_DOMAIN_A` if it differs from `76.76.21.21`).
- Preview deployments on `*.vercel.app` don't match the root domain, so they show a 404. To use previews, give them a wildcard preview domain and set `PUBLIC_ROOT_DOMAIN` for the Preview environment.
- Run `npm run db:migrate` against each Neon branch before deploying code that needs it.
- Each merchant adds a Razorpay webhook to `https://{store}.symphokart.com/webhooks/razorpay` (the Payments page shows the URL and steps), with the payment.captured, order.paid, refund.processed and refund.failed events. Razorpay must be able to reach it, so it does not work against `localhost`.
