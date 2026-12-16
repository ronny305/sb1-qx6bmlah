# Project memory

## Product intent & audience

- Production/equipment rental shop ("One Stop Rentals") with customer-facing shop pages ("Production" and "Home Ec") plus an admin area for inventory and quote management.
- ~173 real equipment items (film gear like Sony FX6, RED Komodo; kitchen gear like KitchenAid mixers), photos, pricing, quote requests (~67), admin login, quote PDF generation, email notifications, email preview page.
- Connected to the user's original Supabase DB via Bolt; DB is the live single source of truth. No sample data.
- Site is admin-access only, not customer-facing (user confirmed). Non-technical owner; expects plain-language, step-by-step explanations.

## Brand personality & voice

- Practical, trustworthy business tool; plain-language communication with the user.

## Visual design & UX direction

- Customer pages organized by category (Production, Home Ec); items show photos, categories, descriptions, prices.
- Quote outputs (PDF, admin detail, emails) show tax label "FL Sales Tax (7%)"; totals sections render in all caps — accepted as-is.
- Return Check-In section on admin quote page above Activity History; info badges ("Awaiting Return" / "Returned - No Issues" / "Returned - Issues Found") with matching quote-list filter.
- Additional Items section on admin quote page: below Requested Equipment, above Discount; card layout matching inventory items minus image/category.

## Decisions, constraints & rationale

- User chose reconnect (Bolt "Change database") over migration; guardrails: avoid Disconnect/Change database buttons, untick "Use Bolt database" when duplicating, republish so live site uses original DB.
- Tax: 7% FL sales tax, label "FL Sales Tax (7%)" everywhere; historical 6% quotes untouched; exemption flag zeroes tax across outputs.
- Changing email code requires republishing the email sender.
- Quote emails: customer confirmation → address entered on form; "NEW QUOTE REQUEST" team alert → three hardcoded addresses (ONESTOPSUPPLIESMIAMI@gmail.com, caymana@gmail.com, fodaleinc@mac.com); both send from noreply@onestopproductionrentals.com. Team list hardcoded — changes need code edit.
- Return Check-In (built, admin-only): per-item records (quantities out/returned OK/damaged/missing, description, severity, manual charge, who/when), split quantities, partial saves, complete/lock + Reopen, validation warnings; no photos; internal only; charges separate from quote totals/tax/PDF; status never auto-changes; logged in Activity History; POST-able structure to feed invoicing. Future invoice charges will include 7% tax (per-order checkbox, ticked by default).
- Inventory items have no replacement-value field; charges are manual.
- Additional Items (built): quote-scoped table, never in inventory/shop; per-day pricing only; fields Name (required), Description, Quantity, Rate per Unit per Day, Units per Item (default 1); days from quote rental dates; covered by unsaved-changes Save/Cancel bar; counts toward subtotal/discount/tax; appears in PDF, Resend email, team email, and Return Check-In.
- SECURITY (implemented, pending republish + live test): quote requests rules enabled admin-only (insert allowed as pending only); unused post-submit read-back removed from both quote forms; email sender hardened — builds emails only from the saved quote (not request payload), auto-emails only for quotes created within 15 min, Resend requires signed-in admin credentials and only sends quote ID. Tested as outsider: read/update/delete blocked, spoofed approved quote rejected, old-quote resend refused. Quote form still works (submits new pending quotes).
- User must republish; until then live site quote submission and Resend will error. Then user should submit one logged-out test quote (verifies both emails + admin visibility) and try Resend on it.
- Optional follow-up offered: add same admin-only check to PDF download (low risk now that quote IDs are hidden); user hasn't responded.
- Google Sheets integration (planned, awaiting user answers): Apps Script web app from user's own sheet; webhook URL stored securely server-side; hooked into new-quote flow so failures don't break emails/site; row data = customer/job/date/item/financial summary incl. Additional Items; open options: update-on-edit by quote ID, one-time backfill (~67 quotes, old ones keep 6%), row-per-quote vs row-per-item; requires republish + user must deploy script.

## Open questions & assumptions

- Awaiting: user republish + logged-out test quote (emails, admin visibility, Resend); optional PDF hardening decision.
- Sheets plan pending answers: update-on-edit? backfill? row-per-quote vs row-per-item?
- Open: confirm email sender republished and all outputs show 7%; hardcoded team email recipients unchanged.
- Assumption: original DB remains single source of truth; invoicing next sprint applies 7% tax to damage/loss charges. Admin pages (quote list, edits, Additional Items, Return Check-In, PDFs) should work unchanged under admin login — not yet click-tested by assistant.