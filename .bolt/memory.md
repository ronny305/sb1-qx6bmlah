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
- Return Check-In section lives on the admin quote page above Activity History; info badges ("Awaiting Return" / "Returned - No Issues" / "Returned - Issues Found") on quote page, matching filter on quote list.

## Decisions, constraints & rationale

- User chose reconnect (Bolt "Change database") over migration; migration plans moot.
- Guardrails: avoid "Disconnect"/"Change database" buttons; when duplicating/remixing, untick "Use Bolt database"; republish so live site uses original DB.
- Tax policy: 7% FL sales tax with label "FL Sales Tax (7%)" everywhere. Historical 6% quotes untouched. Tax exemption flag (customer-ticked) zeroes tax across outputs.
- Changing email code requires republishing the email sender.
- Quote emails: customer confirmation goes to the address entered on the form; "NEW QUOTE REQUEST" team alert goes to three hardcoded addresses (ONESTOPSUPPLIESMIAMI@gmail.com, caymana@gmail.com, fodaleinc@mac.com). Both send from noreply@onestopproductionrentals.com. Team list is hardcoded — changes need a code edit.
- Return Check-In (built, admin-only):
  - Per-item return records: quantities out / returned OK / damaged / missing, problem description, severity, manually entered charge amount, who/when checked in. Split quantities; "Mark all returned OK"; partial saves; complete/lock + "Reopen"; quantity validation warning.
  - No photo uploads; internal only, no customer-facing report or email. Charges kept separate from quote totals/tax/PDF. Appears on every quote. Status never auto-changes. Logged in Activity History.
  - Built as POST-able record structure to feed invoicing next sprint. Charges on future invoice will include 7% tax (per-order checkbox, ticked by default).
- Activity History had a missing DB part; added, now records check-ins.
- Inventory items have no replacement-value field; charges are manual, so not needed.
- Additional Items feature (approved plan, in progress):
  - "Additional Items" section on admin quote page, below Requested Equipment, above Discount. For one-off items not in inventory; quote-scoped only — never added to inventory or shown on shop pages.
  - Same card layout/fields as inventory items (name, description, category, quantity with +/- controls, rate/units/days/subtotal, Remove) minus image. Days from quote rental dates.
  - "Add Additional Item" form: Name (required), Description, Category, Quantity, Rate per Unit per Day, Units per Item (default 1). Editable/removable; covered by existing unsaved-changes Save/Cancel bar; validation for missing name, zero qty, negative price.
  - Count toward subtotal, discount, and 7% tax (respecting exemption). Will appear in quote PDF and customer/team emails under an "Additional Items" heading (previously non-inventory items were silently omitted); email sender + PDF need republish.
  - Included in Return Check-In like inventory items.

## Open questions & assumptions

- Open security issue: quote requests aren't locked down — anyone could read customer name/email/phone. Fix requires changing quote form submission; user hasn't answered the offer.
- Open (Additional Items, awaiting user answers): flat-price option vs per-day only; whether items appear on customer-facing PDF/resend email (assumed yes); Category as dropdown vs free text.
- Open: verify all quote outputs show 7%; confirm email sender and site republished; user hasn't answered offer to change hardcoded team email recipients.
- Assumption: original DB remains the single source of truth. Invoicing is next sprint's work and will apply 7% tax to damage/loss charges.