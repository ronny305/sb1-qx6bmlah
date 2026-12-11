# Project memory

## Product intent & audience

- Production/equipment rental shop ("One Stop Rentals") with customer-facing shop pages ("Production" and "Home Ec") plus an admin area for inventory and quote management.
- Features: ~173 real equipment items (film gear like Sony FX6, RED Komodo; kitchen gear like KitchenAid mixers), photos, pricing, quote requests (~67), admin login, quote PDF generation, email notifications, email preview page.
- Connected to the user's original Supabase DB via Bolt; DB is the live single source of truth. No sample data present.

## Brand personality & voice

- Practical, trustworthy business tool; user is a non-technical owner relying on plain-language explanations and step-by-step guidance.

## Visual design & UX direction

- Customer pages organized by category (Production, Home Ec); equipment items show photos, categories, descriptions, prices.
- Quote documents (PDF, admin detail page) show tax lines labeled "FL Sales Tax (7%)"; emails use mixed labels ("FL Sales Tax", "Miami-Dade Sales Tax").

## Decisions, constraints & rationale

- User chose reconnect (Bolt "Change database") over data migration; migration plans are moot.
- Guardrails for the user: avoid "Disconnect"/"Change database" buttons; when duplicating/remixing, untick "Use Bolt database" so copies still point at One Stop Rentals; republish so the live site uses the original DB.
- Tax policy: 7% FL sales tax is the intended rate on quotes. As of the last codebase check, PDF and admin quote detail apply 7%, but customer confirmation email, new-quote alert email, and admin email preview still compute 6% — a fix plan was proposed (align emails/preview to 7%, republish the email sender so live emails use it).
- Tax exemption flag (customer-ticked) correctly zeroes tax across all quote outputs; only the rate is inconsistent.
- Changing email code requires republishing the email sender to affect outgoing emails.

## Open questions & assumptions

- Unresolved: preferred tax label everywhere ("FL Sales Tax (7%)" vs "Miami-Dade Sales Tax (7%)"); whether historical quotes sent at 6% should be flagged (rate change affects only new quotes).
- Unresolved (prior): user verification that Production/Home Ec pages, photos, admin login, and quote history display correctly post-reconnection; whether site has been republished.
- Assumption: 7% is the correct rate for all quote documents; original DB remains the single source of truth.