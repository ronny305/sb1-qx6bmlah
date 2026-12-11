# Project memory

## Product intent & audience

- Equipment rental quoting app (Vite + React): customers submit rental quote requests; admins review, adjust, and finalize quotes.
- Two audiences: customers (submit quote requests with rental dates/items) and admins (review quotes, apply discounts, set tax/exemption).

## Brand personality & voice

- Trustworthy and transparent; customer-facing copy explains terms plainly (e.g., exemption notes stated directly on forms).

## Visual design & UX direction

- Tailwind CSS + lucide-react icons; JSX with React hooks.
- Multi-step quote flow: form (dates, items, exemption checkbox) → review screen → admin detail page.
- Admin quote detail presents calculations transparently as line items: rental days, equipment subtotal, discount, tax, final total.

## Decisions, constraints & rationale

- **Tax rate decision (resolved):** 7% Miami-Dade combined rate applies universally to every quote. Implemented as a shared constant across all surfaces.
- Prior inconsistency: admin detail page + PDF quote used 7% ("FL Sales Tax (7%)") while customer email, admin notification email, and email preview page used 6% — fixed by unifying on 7% with label "Miami-Dade Sales Tax (7%)".
- Email function is triggered both by database events (new quote) and the admin "resend" action; it now accepts both trigger paths. Publishing required a setting for the email function.
- Tax-exempt quotes still show $0 tax after the fix.
- Tax-exemption is customer self-declared via checkbox at request time; no certificate validation; admin cannot currently override post-submission.
- Tax applies to the whole quote; no per-item taxability; no location-based rate selection.
- Florida's 1% county surtax only applies to the first $5,000 per item — unhandled; may matter for high-value rentals.
- Auth requirements exist for admin features; secrets must stay in secure storage, never in code or memory.

## Open questions & assumptions

- Prior emailed quotes keep old amounts; resend from the admin quote page to issue corrected versions (e.g., Piper Films: $99 at 6% implies ~$115.50 at 7%).
- Should exemption claims require a certificate number or document upload?
- Should admins be able to toggle the exemption from the quote detail page?
- Cannot read saved quote data directly; Piper Films figures are inferred from the reported $99 and need confirmation against the actual quote.