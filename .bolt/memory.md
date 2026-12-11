# Project memory

## Product intent & audience

- Production rental/equipment rental shop (film gear like Sony FX6, RED Komodo; kitchen/Home Ec equipment like KitchenAid mixers) with customer-facing shop pages ("Production" and "Home Ec") plus an admin area.
- Features: equipment listings, quote requests, admin login for managing inventory.
- App is now reconnected to the user's original Supabase database ("One Stop Rentals"), resolving the earlier DB-switch issue. Content includes ~173 real equipment items (dating to July 2025), recent Motorola CP200 combos plus Delivery/Pickup Fee entries, 4 user accounts, 67 quote requests, and pricing schema in place. No sample data present.

## Brand personality & voice

- Practical, trustworthy business tool; user is a non-technical owner relying on plain-language explanations and step-by-step guidance.

## Visual design & UX direction

- Admin area for inventory management; customer-facing pages organized by category (Production, Home Ec).
- Equipment items display photos, categories, descriptions, and prices; pricing schema confirmed present in the connected DB.

## Decisions, constraints & rationale

- User chose the reconnect path (Bolt "Change database") over migrating data into the Bolt database; migration plans are now moot and can be dropped.
- Data lives in Supabase, connected via Bolt; no temporary/Bolt DB in use anymore.
- Operational guardrails given to the user: avoid "Disconnect"/"Change database" buttons; if duplicating/remixing the project, untick "Use Bolt database" so the copy keeps pointing at One Stop Rentals; republish the site so the live version uses the original DB.

## Open questions & assumptions

- Unresolved: user verification that Production/Home Ec pages, photos, admin login, and quote history all display correctly after reconnection; also whether the published site has been republished.
- Earlier questions about migration, sample-item cleanup, and account counts are resolved/no longer relevant.
- Assumption: original DB is the single source of truth going forward; it serves as the live (not backup) database.