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
- Additional Items section on admin quote page: below Requested Equipment, above Discount. Card layout matching inventory items (name, description, quantity +/-, rate/units/days/subtotal, Remove) minus image and category.

## Decisions, constraints & rationale

- User chose reconnect (Bolt "Change database") over migration; migration plans moot.
- Guardrails: avoid "Disconnect"/"Change database" buttons; when duplicating/remixing, untick "Use Bolt database"; republish so live site uses original DB.
- Tax policy: 7% FL sales tax with label "FL Sales Tax (7%)" everywhere. Historical 6% quotes untouched. Tax exemption flag (customer-ticked) zeroes tax across outputs.
- Changing email code requires republishing the email sender.
- Quote emails: customer confirmation goes to the address entered on the form; "NEW QUOTE REQUEST" team alert goes to three hardcoded addresses (ONESTOPSUPPLIESMIAMI@gmail.com, caymana@gmail.com, fodaleinc@mac.com). Both send from noreply@onestopproductionrentals.com. Team list is hardcoded — changes need a code edit.
- Return Check-In (built, admin-only):
  - Per-item return records: quantities out / returned OK / damaged / missing, problem description, severity, manually entered charge amount, who/when checked in. Split quantities; "Mark all returned OK"; partial saves; complete/lock + "Reopen"; quantity validation warning.
  - No photo uploads; internal only, no customer-facing report or email. Charges kept separate from quote totals/tax/PDF. Appears on every quote. Status never auto-changes. Logged in Activity History.
  - Built as POST-able record structure to feed invoicing next sprint. Future invoice charges will include 7% tax (per-order checkbox, ticked by default).
- Inventory items have no replacement-value field; charges are manual.
- Additional Items feature (built):
  - One-off items stored quote-scoped in their own table; never in inventory or on shop pages. Per-day pricing only; no category field (user decisions).
  - Fields: Name (required), Description, Quantity, Rate per Unit per Day, Units per Item (default 1). Days from quote rental dates; editable/removable; covered by unsaved-changes Save/Cancel bar.
  - Count toward subtotal, discount, and 7% tax (respecting exemption); appear in customer PDF, "Resend Quote to Customer" email, and team email. Included in Return Check-In.
- Not yet browser-tested: add an item to a quote and download the PDF.
- Google Sheets integration (planned, awaiting answers):
  - No native Bolt–Sheets connection; approach is an Apps Script web app deployed from the user's own sheet; the returned webhook URL is stored securely server-side (never exposed on the site).
  - Hook into the existing new-quote flow (same step that sends emails) so sheet failures don't break emails or the site.
  - Row data: date, customer name/company/email/phone, job name, job & PO numbers, rental dates/days, locations, items (compact list incl. Additional Items), subtotal, discount, tax, total, exemption, status.
  - Options offered: live updates on quote edit (matched by quote ID, no duplicates), one-time backfill of ~67 existing quotes (older ones keep original 6% amounts), one-row-per-quote vs one-row-per-item.
  - Requires site republish after build; user must create the sheet and deploy the script.

## Open questions & assumptions

- Open security issue: quote requests aren't locked down — anyone could read customer name/email/phone. Fix requires changing quote form submission; user hasn't answered the offer.
- Sheets plan pending user answers: update-on-edit? backfill existing quotes? row-per-quote vs row-per-item?
- Open: confirm email sender and site republished after Additional Items work; verify all outputs show 7%; user hasn't answered offer to change hardcoded team email recipients.
- Assumption: original DB remains the single source of truth. Invoicing is next sprint's work and will apply 7% tax to damage/loss charges.