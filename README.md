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

| Login | Who uses it | URL | Purpose |
|---|---|---|---|
| **Sympho Admin** | SymphoKart platform team | `admin.symphokart.com` | Onboard merchants, monitor every store, billing, abuse, support |
| **Merchant login** | Store owner and their staff | `storename.symphokart.com/admin` | Merchant's own space: products, orders, payments, customers, shipping, offers |
| **Customer login** | Shoppers | `storename.symphokart.com` | Buy from that one store: cart, checkout, orders, profile |

- **Sympho Admin accounts** belong to the platform, not to any store.
- **Merchant and customer accounts** belong to exactly one store (`store_id`). A customer who shops at two stores has two separate accounts.

---

## Domains

| Domain | What it serves |
|---|---|
| `symphokart.com` | Marketing site, pricing, merchant signup form |
| `admin.symphokart.com` | Sympho Admin (platform team only) |
| `storename.symphokart.com` | A merchant's storefront and customer login |
| `storename.symphokart.com/admin` | That merchant's admin space |
| `mystore.com` and `mystore.com/admin` | Merchant's own custom domain, which works the same as the subdomain |

**Reserved subdomains:** `admin`, `www`, `api` and other platform names can never be used as a store name.

---

## Architecture

The platform is split into these modules:

| Module | Covers |
|---|---|
| **Identity** | Auth for all three logins, roles (RBAC), sessions, merchant staff |
| **Tenant** | Business, store, subdomains, custom domains, plans, limits |
| **Commerce** | Products, categories, inventory, cart, checkout, orders, customers |
| **Storefront** | 5 themes, customization, domain routing, responsive UI |
| **Payment** | Razorpay (first), later PayU, BillDesk, PayGlocal. Webhooks, refunds |
| **Shipping** | Shipping partners, AWB, tracking, returns and exchanges |
| **Offers** | Offers, discount coupons, eligible products |
| **Billing** | SymphoKart's own subscriptions: trials, plans, invoices, renewals |
| **Communication** | Email, WhatsApp, notifications |
| **AI** | Product descriptions, SEO, recommendations, WhatsApp AI |
| **Platform Ops** | Sympho Admin, CRM, analytics, support, reports |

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

| Phase | Name | Includes | Milestone |
|---|---|---|---|
| **0** | Foundation | Multi-tenant data model, subdomain routing, reserved names, Sympho Admin login, merchant onboarding and basic monitoring, merchant login with invite, transactional email | Sympho Admin onboards a merchant into an isolated store |
| **1** | Catalog setup | Onboarding wizard (store details, GSTIN), dashboard shell, inventory (products, variants, SKU, MOQ, stock, images, categories, tags), HSN/SAC and GST rate, connect Razorpay | Merchant store fully configured |
| **2** | Storefront and checkout | 1 theme, product pages, basic search, customer login, cart, checkout, Razorpay payment and webhooks, orders, GST invoice, order emails, publish store | First real order |
| **3** | Order operations | Orders workflow, payments and refunds, customers, shipping partners, AWB, tracking, returns and exchanges, dashboard with real data | Pilot merchants |
| **4** | Monetization and launch | Subscription billing, custom domains with SSL, staff roles for merchants and the SymphoKart team, full Sympho Admin, marketing site with signup | Public launch (paid) |
| **5** | Customer experience and offers | Customer profile, home page sections, search filters and sort, reviews, offers and coupons, referral, remaining 4 themes | Better conversion |
| **6** | Growth and AI | AI engine, WhatsApp notifications, more payment gateways, advanced analytics | Competitive edge |

**Current phase:** Phase 0

The full plan is in [`docs/SymphoKart-Phase-Plan.pdf`](docs/SymphoKart-Phase-Plan.pdf).

---

## Product decisions

| Decision | Choice |
|---|---|
| Product name | SymphoKart |
| Revenue model | Monthly merchant subscription, no commission |
| Who holds payments | The merchant, through their own gateway account |
| First payment gateway | Razorpay |
| Merchant onboarding | Done by the SymphoKart team in Sympho Admin. The Phase 4 signup form feeds into the same flow |
| Sympho Admin URL | `admin.symphokart.com` |
| Merchant admin URL | `storename.symphokart.com/admin` |
| Customer accounts | One account per store |
| Market | India (INR, GST) |
| Tech stack | TypeScript, SvelteKit, Tailwind CSS, Neon Postgres (Drizzle) |
| Hosting | Vercel |
| Auth | Own session layer, separate per login type. Not better-auth, whose user table allows each email only once, but SymphoKart needs one customer or merchant account per store |
| Design language | SymphoZen ([`design.md`](design.md)). Storefront and marketing pages are always light; the admin consoles follow the viewer's theme |

---

## Glossary

| Term | Meaning |
|---|---|
| **Tenant** | One merchant's store and everything in it |
| **SKU** | Stock Keeping Unit: a unique code for each product or variant |
| **MOQ** | Minimum Order Quantity |
| **GST** | Goods and Services Tax (India) |
| **GSTIN** | A business's GST registration number |
| **HSN** | Tax classification code for goods |
| **SAC** | Tax classification code for services |
| **AWB** | Air Waybill: the courier's shipment tracking number |

---

## Tech stack

| Layer | Choice |
|---|---|
| Language | TypeScript |
| Frontend and backend | Svelte 5 (runes) and SvelteKit 2 |
| Styling | Tailwind CSS 4, tokens from [`design.md`](design.md) in [`src/routes/layout.css`](src/routes/layout.css) |
| Database | Neon Postgres, via Drizzle ORM and the Neon HTTP driver |
| Auth | Our own session layer: one user table, session table and cookie per login type. Passwords use argon2id, and only token hashes are stored |
| Email | SMTP through Nodemailer. Without SMTP in local dev, emails are written to `./.mail` |
| Hosting | Vercel (`@sveltejs/adapter-vercel`, Node 22) |
| Tests | Vitest |

### Getting started

```sh
npm install
cp .env.example .env              # then set DATABASE_URL to a Neon dev branch
npm run db:migrate                # create the tables
npm run platform:seed -- you@symphozen.com "Your Name"   # first Sympho Admin account (asks for a password)
npm run dev
```

Browsers resolve `*.localhost` on their own, so every host works locally with no hosts-file changes:

| URL | Serves |
|---|---|
| `http://localhost:5173` | Marketing site |
| `http://admin.localhost:5173` | Sympho Admin |
| `http://{store}.localhost:5173` | That store's storefront |
| `http://{store}.localhost:5173/admin` | That store's merchant admin |

### Commands

| Command | Does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build (Vercel output) |
| `npm run check` | Type-check Svelte and TypeScript |
| `npm test` | Unit tests |
| `npm run db:generate` | Write a SQL migration from changes to `src/lib/server/db/schema.ts` |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` |
| `npm run db:studio` | Browse the database |
| `npm run platform:seed` | Create a Sympho Admin account or reset its password |

### How a request finds its store

1. `src/hooks.ts` (`reroute`) maps the host to a route folder. `admin.` goes to `src/routes/platform`, `{store}.` to `src/routes/store`, the root domain to `src/routes/site`, and anything else to a 404. Every path is prefixed, so no host can reach another host's pages.
2. `src/hooks.server.ts` looks up the store by its subdomain, loads the session for that host's login type, and redirects signed-out visitors away from the `(app)` route groups. It does this before form actions run.
3. Store-owned queries always take the store id from `locals.store`, never from the request body or query string.

The host rules live in `src/lib/tenant/host.ts`, and the reserved subdomains in `src/lib/tenant/reserved.ts`.

### Deploying to Vercel

- Add `symphokart.com` and `*.symphokart.com` to the Vercel project. Wildcard domains need the domain's nameservers to point at Vercel.
- Set `DATABASE_URL` (the Neon production branch, pooled), `PUBLIC_ROOT_DOMAIN=symphokart.com`, `SMTP_URL` and `MAIL_FROM`.
- Preview deployments on `*.vercel.app` don't match the root domain, so they show a 404. To use previews, give them a wildcard preview domain and set `PUBLIC_ROOT_DOMAIN` for the Preview environment.
- Run `npm run db:migrate` against each Neon branch before deploying code that needs it.
