# CLAUDE.md

This repository is SymphoKart, a multi-tenant e-commerce platform. The full product description is in the README, loaded here:

@README.md

## When working on this codebase

- Follow the **Core rules** in the README in every change. Tenant isolation (`store_id` on every store-owned query, store taken from the request domain) comes first.
- Keep the **three logins** separate: Sympho Admin, merchant and customer never share user tables, sessions or cookies.
- Build only what belongs to the **current phase** in the README's phase plan, unless asked otherwise.
- Never log, return to the browser or hard-code payment gateway keys or other secrets.
- Follow `design.md` for every UI change. Use the semantic tokens in `src/routes/layout.css` and the shared components in `src/lib/components` (Button, TextField, Badge, StatTile…) instead of restyling per page.
- When a product decision changes, update the **Product decisions** table in the README.
