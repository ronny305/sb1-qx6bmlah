# Project memory

## Product intent & audience

- Production/equipment rental shop ("One Stop Rentals") with customer-facing shop pages ("Production" and "Home Ec") plus an admin area for inventory and quote management.
- Features: ~173 real equipment items (film gear like Sony FX6, RED Komodo; kitchen gear like KitchenAid mixers), photos, pricing, quote requests (~67), admin login, quote PDF generation, email notifications, email preview page.
- Connected to the user's original Supabase DB via Bolt; DB is the live single source of truth. No sample data present.
- Non-technical owner; expects plain-language explanations and step-by-step guidance.

## Brand personality & voice

- Practical, trustworthy business tool; communications with the user are plain-language and step-by-step.

## Visual design & UX direction

- Customer pages organized by category (Production, Home Ec); equipment items show photos, categories, descriptions, prices.
- Quote documents (PDF, admin detail page, emails) show tax lines labeled "FL Sales Tax (7%)"; totals sections render in all caps ("FL SALES TAX (7%)"), accepted as-is.

## Decisions, constraints & rationale

- User chose reconnect (Bolt "Change database") over data migration; migration plans are moot.
- Guardrails: avoid "Disconnect"/"Change database" buttons; when duplicating/remixing, untick "Use Bolt database" so copies point at One Stop Rentals; republish so the live site uses the original DB.
- Tax policy: 7% FL sales tax with label "FL Sales Tax (7%)" everywhere. Historical quotes sent at 6% left untouched per user instruction. Tax exemption flag (customer-ticked) correctly zeroes tax across all quote outputs.
- Changing email code requires republishing the email sender to affect outgoing emails.
- Quote email flow: customer confirmation goes to the address entered on the quote form; a "NEW QUOTE REQUEST" team alert goes to three hardcoded addresses (ONESTOPSUPPLIESMIAMI@gmail.com, caymana@gmail.com, fodaleinc@mac.com). Both send from noreply@onestopproductionrentals.com. Team recipient list is hardcoded in the app — changes require a code edit.
- Return/loss-and-damage handling (proposed, pending approval): a "Return Check-In" section on the existing admin quote page (above Activity History), admin-only, invisible to customers. Per-item return records linked to the quote track quantities out / returned OK / damaged / missing, with notes, severity, charge amounts, photo uploads (private storage), and who/when checked in. Split quantities supported; "Mark all returned OK" shortcut; partial saves allowed. Loss/damage charges kept separate from original quote totals, tax, and PDF. Status badge on quote ("Awaiting Return" / "Returned - No Issues" / "Returned - Issues Found"), optional open-damage filter on quote list, actions logged in Activity History. Optional printable "Return and Damage Report" PDF plus optional email to customer with team copy.
- Inventory items currently have no replacement-value field; suggested charges for missing items would require adding one.

## Open questions & assumptions

- Resolved: tax rate/label standardization; leave older 6% quotes unflagged.
- Unresolved (return check-in plan, awaiting user's answers before implementation): whether missing-item charges should be auto-suggested from a new "Replacement Value" field or always manually entered; whether the client-facing damage report/email should be enabled or stay internal; whether orders with found issues should auto-move to "Completed" or stay manual.
- Unresolved: verification that all quote outputs display 7% after implementation; whether email sender and site have been republished; whether the user wants the hardcoded team email recipients changed (offer made).
- Assumption: original DB remains the single source of truth.