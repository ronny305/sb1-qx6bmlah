# Project memory

## Product intent & audience

- Equipment rental quoting app (Vite + React): customers request rental quotes; admins review, adjust, and finalize quotes.
- Two audiences: customers (submit quote requests with rental dates/items) and admins (review quotes, apply discounts, set tax/exemption).

## Brand personality & voice

- Trustworthy and transparent; customer-facing copy explains terms plainly (e.g., exemption notes stated directly on forms).

## Visual design & UX direction

- Tailwind CSS + lucide-react icons; JSX with React hooks.
- Multi-step quote flow: form (dates, items, exemption checkbox) → review screen confirming choices → admin detail page.
- Admin quote detail presents calculations transparently: rental days, equipment subtotal, discount, tax, final total as distinct line items.

## Decisions, constraints & rationale

- Tax logic (current implementation): flat 7% Florida state sales tax on the discounted subtotal; tax = 0 if customer is tax-exempt.
  - Rental days = days between start/end dates minus one, minimum 1.
  - Item line = qty × units per item × unit price × rental days; discount applied before tax.
- Tax-exemption is a customer self-declared checkbox ("Florida State Tax Exemption") at request time; no certificate upload or validation; admin cannot currently override it post-submission.
- Tax applies to the whole quote; no per-item taxability (e.g., delivery fees can't be made non-taxable).
- Only state rate used — no county surtax or location-based rates.

## Open questions & assumptions

- Assumption: emailed quotes and PDFs use the same 7% rule (unconfirmed).
- Should tax include county surtax or vary by job location?
- Should exemption claims require a certificate number or document upload?
- Should admins be able to toggle the exemption from the quote detail page?
- Auth requirements exist for admin features; secrets must stay in secure storage, never in code or memory.