# NBJCreative Hub — NBJ Intelligence Change Log

## 2026-12-29 — Discover Business opportunity response drafting

- **Scope:** Public business opportunity discovery at `/business-opportunities`.
- **Change:** Added the shared NBJ Intelligence writing assistant to the existing “Express interest” form. It drafts a professional expression of interest from the selected opportunity's title, type, business, industry, summary, description, location, remote status and stated budget.
- **Guardrails:** The assistant is instructed not to invent credentials, capacity, experience, prices, timelines or commitments. The generated text is only inserted into the existing editable message field after the user chooses “Use this interest draft”. The existing submit action, authentication, response insert, duplicate constraint and notification workflow remain unchanged.
- **Privacy:** The supplied opportunity context is sent to the configured AI provider when the user generates a draft. The user should not include sensitive information.
- **Verification status:** Code committed on branch `feat/nbj-intelligence-discover-business`; PR and production deployment pending. No live user journey was tested and no database, migration, payment or payout change was made.
