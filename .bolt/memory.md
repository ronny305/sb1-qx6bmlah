# Project memory

## Product intent & audience

- Equipment rental quoting app (Vite + React): customers request rental quotes; admins review, adjust, and finalize quotes.
- Two audiences: customers (submit quote requests with rental dates/items) and admins (review quotes, apply discounts, set tax/exemption).

## Brand personality & voice

- Trustworthy and transparent; customer-facing copy explains terms plainly (e.g., exemption notes stated directly on forms).

## Visual design & UX direction

- Tailwind CSS + lucide-react icons; JSX with React hooks.
- Multi-step quote flow: form (dates, items, exemption checkbox) → review screen → admin detail page.
- Admin quote detail presents calculations transparently as distinct line items: rental days, equipment subtotal, discount, tax, final total.

## Decisions, constraints & rationale

- Tax logic differs across surfaces — known inconsistency found when verifying a "Piper Films" quote:
  - Admin detail page + downloadable quote document: 7%, labeled "FL Sales Tax (7%)".
  - Customer email PDF + admin notification email: 6% (state rate only); admin email labels it "Miami-Dade Sales Tax" despite using 6%.
  - Correct Miami-Dade combined rate is 7% (6% state + 1% county surtax), so the emails are the wrong ones.
- Agreed fix direction: single shared tax rate constant used by all four surfaces; unify labels (e.g., "Miami-Dade Sales Tax (7%)"); identify and re-send corrected quotes (Piper Films flagged; ~$99 emailed tax implies ~$1,650 pre-tax, ~$16.50 discrepancy vs 7%).
- Tax-exemption is a customer self-declared checkbox at request time; no certificate validation; admin cannot currently override post-submission.
- Tax applies to the whole quote; no per-item taxability; no location-based rate selection.
- Florida's 1% county surtax only applies to the first $5,000 per item — unhandled in current code; may matter for high-value rentals.

## Open questions & assumptions

- Should 7% Miami-Dade tax apply universally, or vary by job location/county?
- Is a re-send mechanism needed for quotes emailed at the incorrect 6% rate?
- Should exemption claims require a certificate number or document upload?
- Should admins be able to toggle the exemption from the quote detail page?
- Auth requirements exist for admin features; secrets must stay in secure storage, never in code or memory.
- Cannot read saved quote data directly; Piper Films figures are inferred from the reported $99 and need confirmation against the actual quote.