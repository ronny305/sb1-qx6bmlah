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
- Return Check-In section on admin quote page above Activity History; info badges ("Awaiting Return" / "Returned - No Issues" / "Returned - Issues Found") with matching quote-list filter.
- Additional Items section on admin quote page: below Requested Equipment, above Discount; card layout matching inventory items minus image/category.

## Decisions, constraints & rationale

- User chose reconnect (Bolt "Change database") over migration; guardrails: avoid Disconnect/Change database buttons, untick "Use Bolt database" when duplicating, republish so live site uses original DB.
- Tax: 7% FL sales tax, label "FL Sales Tax (7%)" everywhere; historical 6% quotes untouched; exemption flag zeroes tax across outputs.
- Changing email code requires republishing the email sender.
- Quote emails: customer confirmation → address entered on form; "NEW QUOTE REQUEST" team alert → three hardcoded addresses (ONESTOPSUPPLIESMIAMI@gmail.com, caymana@gmail.com, fodaleinc@mac.com); both send from noreply@onestopproductionrentals.com. Team list hardcoded — changes need code edit; user hasn't answered offer to change it.
- Return Check-In (built, admin-only): per-item records (quantities out/returned OK/damaged/missing, description, severity, manual charge, who/when), split quantities, partial saves, complete/lock + Reopen, validation warnings; no photos; internal only; charges separate from quote totals/tax/PDF; status never auto-changes; logged in Activity History; POST-able structure to feed invoicing. Future invoice charges will include 7% tax (per-order checkbox, ticked by default).
- Inventory items have no replacement-value field; charges are manual.
- Additional Items (built): quote-scoped table, never in inventory/shop; per-day pricing only; fields Name (required), Description, Quantity, Rate per Unit per Day, Units per Item (default 1); days from quote rental dates; covered by unsaved-changes Save/Cancel bar; counts toward subtotal/discount/tax; appears in PDF, Resend email, team email, and Return Check-In.
- Not yet browser-tested: add item to a quote and download PDF.
- Google Sheets integration (planned, awaiting user answers): Apps Script web app from user's own sheet; webhook URL stored securely server-side; hooked into new-quote flow so failures don't break emails/site; row data = customer/job/date/item/financial summary incl. Additional Items; open options: update-on-edit by quote ID, one-time backfill (~67 quotes, old ones keep 6%), row-per-quote vs row-per-item; requires republish + user must deploy script.
- SECURITY (current focus): quote requests table's access rules exist but are disabled — with the public anon key anyone can read, edit, or delete all quotes (customer PII exposed). Root cause: post-submit read-back of the new quote fails with rules on; that read-back is unused and can be removed. Related hole: the email-sending edge function accepts unauthenticated requests (spoofable sender) and should verify quote server-side and restrict triggers to the new-quote flow + admin Resend. Proposed plan given: remove read-back in both quote forms, enable admin-only rules (insert allowed as pending only), harden email sender, test, republish. User has not yet approved.

## Open questions & assumptions

- Security fixes pending user approval: quote lock plan and whether to include the email-sender hardening; also asked whether customers ever log in to view their own quotes (if not, quotes become fully admin-only).
- Sheets plan pending answers: update-on-edit? backfill? row-per-quote vs row-per-item?
- Open: confirm email sender republished and all outputs show 7%; hardcoded team email recipients unchanged.
- Assumption: original DB remains single source of truth; invoicing next sprint applies 7% tax to damage/loss charges.