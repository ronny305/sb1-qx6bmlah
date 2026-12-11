# Project memory

## Product intent & audience

- Production/equipment rental shop ("One Stop Rentals") with customer-facing shop pages ("Production" and "Home Ec") plus an admin area for inventory and quote management.
- Features: ~173 real equipment items (film gear like Sony FX6, RED Komodo; kitchen gear like KitchenAid mixers), photos, pricing, quote requests (~67), admin login, quote PDF generation, email notifications, email preview page.
- Connected to the user's original Supabase DB via Bolt; DB is the live single source of truth. No sample data present.

## Brand personality & voice

- Practical, trustworthy business tool; user is a non-technical owner relying on plain-language explanations and step-by-step guidance.

## Visual design & UX direction

- Customer pages organized by category (Production, Home Ec); equipment items show photos, categories, descriptions, prices.
- Quote documents (PDF, admin detail page, emails) show tax lines labeled "FL Sales Tax (7%)"; totals sections render in all caps ("FL SALES TAX (7%)"), accepted as-is.

## Decisions, constraints & rationale

- User chose reconnect (Bolt "Change database") over data migration; migration plans are moot.
- Guardrails for the user: avoid "Disconnect"/"Change database" buttons; when duplicating/remixing, untick "Use Bolt database" so copies still point at One Stop Rentals; republish so the live site uses the original DB.
- Tax policy (decided): 7% FL sales tax on quotes, with label "FL Sales Tax (7%)" everywhere. Previously PDF/admin detail were 7% while customer confirmation email, new-quote alert email, and admin email preview used 6%/other labels — plan approved to align all to 7% with the unified label; only the two emails and email preview needed code changes. Historical quotes sent at 6% are left untouched per user instruction.
- Tax exemption flag (customer-ticked) correctly zeroes tax across all quote outputs; only the rate/label was inconsistent.
- Changing email code requires republishing the email sender to affect outgoing emails.

## Open questions & assumptions

- Resolved: tax rate/label standardization — user confirmed "FL Sales Tax (7%)" everywhere and said not to check/flag older 6% quotes.
- Unresolved: verification that all quote outputs (emails, PDF, admin page) display 7% correctly after implementation; whether the email sender and site have been republished.
- Assumption: original DB remains the single source of truth.