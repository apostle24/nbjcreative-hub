# NBJCreative Hub — NBJ Intelligence Change Log

## 2026-12-30 — Vendor AI empty completion recovery (proposed)

- Production Render logs showed the free AI provider ending an empty vendor draft with finish reason `length`. Increased the vendor-only completion token budget from 250 to 1200; this is a maximum, not a required response length.
- Reject provider responses marked `length` rather than returning incomplete product copy. Existing concise writing prompt, store privacy and product review safeguards remain unchanged.
- No database, publishing, payment or payout changes. CI, deployment and live provider acceptance pending; free-model availability and latency are not guaranteed.


## 2026-12-30 — Vendor AI approved store context (proposed)

- Product-description drafting now reads only the signed-in approved vendor's store name and public description through the session-bound Supabase client. No contact email, payout or order data is sent to the provider.
- Store context is treated as untrusted background, not as product facts or instructions. The AI may adapt voice and audience when relevant, but must not invent features or promises. Restricted store text is omitted.
- No UI, database migration, publishing, payment or payout changes. Provider output and cross-account isolation still require live acceptance; PR/CI/deployment pending.


## 2026-12-30 — NBJ Work explainable opportunity matching (proposed)

- Added local keyword relevance ranking to existing Work search, with title matches weighted above descriptions and location/company matches. Shows matched terms; existing type and workplace filters remain.
- No private profile, AI provider, database writes, application or payment changes. Recommendations are based only on explicit search terms and the existing public listing data; not personalized profile matching.
- Source committed on branch `feat/work-opportunity-relevance`; PR review, CI and live verification pending.


## 2026-12-30 — Vendor AI title-only product descriptions

- Improved the existing product writing prompt to produce concise buyer-facing copy from a title without inventing product details or turning missing information into a checklist.
- Vague titles may receive one optional, separate question; existing publishing and review safeguards are unchanged.
- Prompt change committed; CI, deployment and live acceptance remain pending.

## 2026-12-30 — NBJ Intelligence private Work application summary

- Added an explicit candidate-only action showing total applications and up to five recent opportunity titles and statuses. CVs, cover letters, messages, employer notes and interview details are not fetched.
- Uses the verified Supabase session, applicant ID filter and existing RLS; private chat entries are excluded from general AI history. No external AI provider, privileged client or application mutation.
- Source changes committed; CI, deployment and signed-in/cross-account browser acceptance remain pending.


## 2026-12-30 — NBJ Intelligence private Marketplace order summary

- Added an explicit customer action to display up to five recent order references, payment statuses and fulfillment statuses, plus the total order count. Full order details remain on My Orders.
- The endpoint uses the authenticated Supabase session and filters by the verified customer ID. Production orders RLS was inspected and confirmed enabled with a customer-own SELECT policy. No service role, external AI call, payment mutation or order mutation is used. Private messages are excluded from general AI chat history.
- Source changes committed; CI, deployment and authenticated/cross-account browser acceptance remain pending. Existing checkout and payment flows are unchanged.


## 2026-12-29 — Discover Business opportunity response drafting

- **Scope:** Public business opportunity discovery at `/business-opportunities`.
- **Change:** Added the shared NBJ Intelligence writing assistant to the existing “Express interest” form. It drafts a professional expression of interest from the selected opportunity's title, type, business, industry, summary, description, location, remote status and stated budget.
- **Guardrails:** The assistant is instructed not to invent credentials, capacity, experience, prices, timelines or commitments. The generated text is only inserted into the existing editable message field after the user chooses “Use this interest draft”. The existing submit action, authentication, response insert, duplicate constraint and notification workflow remain unchanged.
- **Privacy:** The supplied opportunity context is sent to the configured AI provider when the user generates a draft. The user should not include sensitive information.
- **Verification status:** Code committed on branch `feat/nbj-intelligence-discover-business`; PR and production deployment pending. No live user journey was tested and no database, migration, payment or payout change was made.

## 2026-12-29 — Page-aware assistant suggestions

- **Change:** The floating NBJ Intelligence assistant now adds relevant quick prompts based on the current route: Marketplace/product/store discovery, Vendor Centre listing and seller guidance, Academy course planning and learner study support, Work CV/application help, and Business growth/proposal support.
- **Fallback:** General platform-wide prompts remain available on every page.
- **Guardrails:** Prompts do not claim the assistant can see live catalogue results, user records, applications or account data. Users are asked to provide the facts needed for comparisons or personalised drafts. Existing chat API, authentication, quotas, provider configuration and session handling are unchanged.
- **Verification status:** Source committed on branch `feat/nbj-intelligence-contextual-guidance`; PR and deployment pending. No database, payment or payout changes.


## 2026-12-29 — My Account and customer-support guidance

- Expanded NBJ Intelligence's verified platform guide with the existing account access, profile/settings, orders/downloads, Work applications, professional profile, notifications, support tickets and Help Centre routes.
- Added practical, bounded guidance for missing downloads, pending payments, refunds, physical fulfilment and online-service delivery, while clearly distinguishing what the assistant cannot inspect or do.
- Reinforced privacy boundaries: use only non-sensitive order references when seeking help; never request passwords, OTPs, PINs, card numbers or full banking details. Refund and payout outcomes are not guaranteed.
- This is a knowledge-only improvement to the existing assistant. No account UI, order processing, refund, payment, payout, support-ticket, database or migration workflow was changed. Source review only; CI, deployment and authenticated response quality remain to be verified.


## 2026-12-29 — Goal-based cross-platform journeys

- Expanded the verified platform guide with practical, outcome-led journeys for starting to sell, finding work/getting hired, learning/teaching, growing a business/finding partners, buying/accessing purchases and getting account help.
- Each journey connects only relevant existing modules and gives a sensible sequence of next steps, while distinguishing user actions from things the assistant cannot do or verify.
- Reinforces truthful drafting and avoids promises about listing publication, hiring, enrolment, certificates, business connections, order state or payouts.
- Knowledge-only change; no UI, database, payment, payout, account or module workflow changed. Source review only; CI, deployment and user acceptance remain pending.


## 2026-12-29 — Automated safety and provider-response regression tests
- Extracted the NBJ Intelligence local screening predicate and provider answer normalizer into small deterministic helpers used by the API route.
- Added unit tests for common sensitive-input and prompt-extraction patterns, ordinary user prompts, string responses, provider text-block responses and empty/unsupported content.
- Provider text blocks are now joined with actual newline characters rather than a literal backslash-n sequence.
- The existing GitHub Actions workflow already runs Vitest, TypeScript typecheck and production build for pull requests and main pushes; no second workflow was introduced.
- These are limited regression checks, not comprehensive moderation or a live OpenRouter availability test. No database, payment, payout or product publishing flow changed.


### 2026-12-30 — NBJ Intelligence private Academy summary (proposed)
- Added explicit signed-in learning summary: enrollment count, five recent course titles/statuses where accessible, and completed lesson record count for those five enrollments.
- Uses session-bound Supabase client and student_id ownership filter; no service role or browser-supplied user ID. No writes, transactions, or external AI-provider access for this lookup.
- Private summary messages are excluded from subsequent AI-provider conversation history. General chat remains separate.
- Pending PR review, CI and deployment; cross-account isolation and signed-in browser acceptance not yet verified. Other account modules remain out of scope.


- Vendor Intelligence: session-scoped approved-vendor listing and order-line summary added; no customer details, payouts or AI-provider transmission. CI and authenticated browser verification pending.


- Business Intelligence: private managed-workspace enquiry, opportunity and connection summary implemented; excludes confidential messages, contact and financial data. CI and authenticated browser verification pending.
