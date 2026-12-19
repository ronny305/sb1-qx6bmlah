# Project memory

## Product intent & audience

- Production/equipment rental shop ("One Stop Rentals"); admin-access only, not customer-facing; also has an unlinked "hidden" event catering page for a separate audience.
- ~173 real equipment items, photos, pricing, quote requests (~67), admin login, quote PDF generation, email notifications, email preview page.
- Connected to the user's original Supabase DB via Bolt; DB is the live single source of truth. No sample data.
- Non-technical owner; expects plain-language, step-by-step explanations.

## Brand personality & voice

- Practical, trustworthy business tool; plain-language communication with the user.

## Visual design & UX direction

- Customer pages organized by category (Production, Home Ec); items show photos, categories, descriptions, prices.
- Quote outputs (PDF, admin detail, emails) show tax label "FL Sales Tax (7%)"; totals sections render in all caps — accepted as-is.
- Return Check-In section on admin quote page above Activity History; info badges ("Awaiting Return" / "Returned - No Issues" / "Returned - Issues Found") with matching quote-list filter.
- Additional Items section on admin quote page: below Requested Equipment, above Discount; card layout matching inventory items minus image/category.
- Event Catering Equipment page at `/event-catering-equipment` (unlinked/hidden — no home/nav/footer/phone-menu links): mirrors Production/Home Ec layout with search, quick-jump buttons, photo cards, "Add to Quote"; shared quote basket (catering items appear under their original category heading).
- Six event-style groupings: Tents & Seating (10), Cooking Equipment (16), Cold Storage & Beverage (14), Prep & Work Tables (7), Smallwares & Serving (13), Cleanup, Water & Safety (12); 72 items pre-ticked.

## Decisions, constraints & rationale

- User chose reconnect (Bolt "Change database") over migration; guardrails: avoid Disconnect/Change database buttons, untick "Use Bolt database" when duplicating, republish so live site uses original DB.
- Tax: 7% FL sales tax, label "FL Sales Tax (7%)" everywhere; historical 6% quotes untouched; exemption flag zeroes tax across outputs.
- Changing email code requires republishing the email sender.
- Quote emails: customer confirmation → form address; "NEW QUOTE REQUEST" team alert → three hardcoded addresses; both send from noreply@onestopproductionrentals.com; team list hardcoded — changes need code edit.
- Return Check-In (built, admin-only): per-item records, split quantities, partial saves, complete/lock + Reopen, validation warnings; internal only; charges separate from quote totals/tax/PDF; status never auto-changes; logged in Activity History; POST-able structure to feed invoicing. Future invoice charges will include 7% tax (per-order checkbox, ticked by default).
- Inventory items have no replacement-value field; charges are manual.
- Additional Items (built): quote-scoped, never in inventory/shop; per-day pricing only; Name required, Units per Item default 1; days from quote rental dates; covered by unsaved-changes Save/Cancel bar; counts toward subtotal/discount/tax; in PDF, Resend email, team email, Return Check-In.
- Catering page (built, pending republish + live check): per-item admin controls "Show on Catering page" checkbox + event group picker; "Catering" tag in inventory list; "On Catering Page" filter option; ticked items also remain on Production/Home Ec pages. User requested event-style groupings and pre-ticked suggested items.
- SECURITY (implemented, pending republish + live test): quote requests admin-only rules (insert as pending only); email sender hardened — builds emails only from saved quote, auto-emails only for quotes created within 15 min, Resend requires signed-in admin. Tested as outsider: read/update/delete blocked, spoofed approved quote rejected, old-quote resend refused.
- User must republish; until then live quote submission and Resend error. Then submit one logged-out test quote + try Resend.
- Optional follow-up offered: admin-only check on PDF download; user hasn't responded.
- Google Sheets integration (planned, awaiting user answers): Apps Script web app from user's own sheet; webhook URL stored securely server-side; failures don't break emails/site; row data = customer/job/date/item/financial summary incl. Additional Items; open: update-on-edit by quote ID, backfill (~67 quotes, old at 6%), row-per-quote vs row-per-item; requires republish + user deploys script.

## Open questions & assumptions

- Awaiting: user republish; live check of catering page; logged-out test quote (emails, admin visibility, Resend); optional PDF hardening decision.
- Sheets plan pending answers: update-on-edit? backfill? row-per-quote vs row-per-item?
- Assumption: original DB remains single source of truth; invoicing next sprint applies 7% tax to damage/loss charges. Admin pages (quote list, edits, Additional Items, Return Check-In, PDFs, item forms) not yet click-tested by assistant.