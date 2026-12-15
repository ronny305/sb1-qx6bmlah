# Project memory

## Product intent & audience

- Production/equipment rental shop ("One Stop Rentals") with customer-facing shop pages ("Production" and "Home Ec") plus an admin area for inventory and quote management.
- ~173 real equipment items (film gear like Sony FX6, RED Komodo; kitchen gear like KitchenAid mixers), photos, pricing, quote requests (~67), admin login, quote PDF generation, email notifications, email preview page.
- Connected to the user's original Supabase DB via Bolt; DB is the live single source of truth. No sample data.
- Non-technical owner; expects plain-language, step-by-step explanations.

## Brand personality & voice

- Practical, trustworthy business tool; plain-language communication with the user.

## Visual design & UX direction

- Customer pages organized by category (Production, Home Ec); items show photos, categories, descriptions, prices.
- Quote outputs (PDF, admin detail, emails) show tax label "FL Sales Tax (7%)"; totals sections render in all caps — accepted as-is.

## Decisions, constraints & rationale

- User chose reconnect (Bolt "Change database") over migration; migration plans moot.
- Guardrails: avoid "Disconnect"/"Change database" buttons; when duplicating/remixing, untick "Use Bolt database"; republish so live site uses original DB.
- Tax policy: 7% FL sales tax with label "FL Sales Tax (7%)" everywhere. Historical 6% quotes untouched. Tax exemption flag (customer-ticked) zeroes tax across outputs.
- Changing email code requires republishing the email sender.
- Quote emails: customer confirmation goes to the address entered on the form; "NEW QUOTE REQUEST" team alert goes to three hardcoded addresses (ONESTOPSUPPLIESMIAMI@gmail.com, caymana@gmail.com, fodaleinc@mac.com). Both send from noreply@onestopproductionrentals.com. Team list is hardcoded — changes need a code edit.
- Return Check-In (approved plan, admin-only, section on admin quote page above Activity History):
  - Per-item return records linked to quote: quantities out / returned OK / damaged / missing, problem description, severity (minor/major/unusable), charge amount (always manually entered — no replacement-value field needed), who/when checked in.
  - Split quantities supported; "Mark all returned OK" shortcut; partial saves; quantity validation warning.
  - No photo uploads. No customer-facing report or email — stays internal.
  - Charges summary kept separate from quote totals, tax, and PDF.
  - Info badge on quote page ("Awaiting Return" / "Returned - No Issues" / "Returned - Issues Found"); never auto-changes order status — status stays manual. Damage filter on quote list; actions logged in Activity History.
  - Built as a POST-able record structure intended to feed invoicing next sprint (itemized charges with descriptions/amounts, no re-entry).
- Inventory items have no replacement-value field; not needed since charges are manual.

## Open questions & assumptions

- Open (return check-in): should the section appear on every quote or only after status reaches "Approved"/"In Progress"/"Completed"? Should loss/damage charges be taxed on the future invoice? (Setting only saved now; no effect until invoicing exists.)
- Open: verify all quote outputs show 7% after implementation; confirm email sender and site republished; user hasn't answered offer to change hardcoded team email recipients.
- Assumption: original DB remains the single source of truth. Invoicing is next sprint's work.