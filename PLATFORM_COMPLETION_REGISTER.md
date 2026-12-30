# NBJCreative Hub — Platform Completion Register

## App favicon and installation identity (2026-12-30)

- Added a new NBJ monogram SVG icon and web app manifest with app name, theme and standalone display. Browser and installation behavior still require live verification after deployment. No existing business flows changed.

## Vendor AI writing quality follow-up (2026-12-30)

- Implemented on a feature branch: title-only product copy guidance improved after owner testing showed generic output. Pending CI, deployment and live retest; existing vendor publishing flow unchanged.

Last reviewed: 2026-12-10
Repository: apostle24/nbjcreative-hub

This register separates code presence from verified user journeys. A route, migration or database function is not automatically considered production-ready.

## Status definitions

- **Confirmed working:** the project owner has reported a successful live test.
- **Implemented; more testing required:** code and supporting database/API foundations exist, but the complete user journey has not been demonstrated.
- **Not yet implemented / not found in repository snapshot:** no sufficient implementation was identified in the inspected route inventory.
- **Deferred:** deliberately postponed until final launch preparation.

## Confirmed working from project history

### Marketplace and Vendor Centre
- Seller onboarding and product publishing.
- Physical, digital and online-service product types.
- Marketplace cart and checkout foundations.
- Paystack payment flow has completed successfully in a real user test.
- Seller can see paid orders.
- Vendor payout page now checks the saved server-masked payout destination and blocks requests until a destination exists and its currency matches the selected earnings balance.
- Admin payout decisions now record the reviewing administrator and the administrator who records the external transfer; the allowed transitions are pending → approved/rejected and approved → paid. The Admin Centre displays those identities.
- Live payout readiness data: 2 approved vendors, 0 saved payout methods, 0 payout requests, and GHS 22.00 in paid vendor-attributed sales. No payout transfer has yet been performed or verified.
- Digital product download from customer order history.
- Stock reservation and expiry handling have been applied and checked.
- Shipment tracking foundations are deployed.
- Customer order and seller order pages load.

### NBJ Business
- Business workspace creation and public listing.
- Public business directory and profile.
- Business profile sharing.
- Customer enquiry submission and owner inbox.
- Published Marketplace offerings displayed on public business profiles.
- Organic business spotlights and published-offering counts.
- Performance overview connected to listings, enquiries, orders and sales.

### Platform and administration
- Owner-restricted Admin Centre foundations deployed.
- Shared Supabase authentication and database infrastructure are in use.
- Render deployment is connected to GitHub.

## Implemented areas requiring end-to-end acceptance testing

### Marketplace / Vendor Centre
- Physical product purchase through delivery confirmation.
- Partial fulfilment and multiple-vendor order behaviour.
- Online-service delivery and customer acceptance.
- Returns, cancellations, refunds and dispute handling.
- Seller payout eligibility, reconciliation and settlement.
- Payment failure, duplicate webhook and recovery scenarios.
- International payment methods and currency behaviour.

### NBJ Work
Repository routes exist for jobs, employer workspaces, talent profiles, applications, CV handling, application review and employer verification.
- Complete employer-to-hire journey.
- Candidate application and status notifications.
- Employer verification lifecycle.
- Messaging, interviews, contracts and freelancer project/payment lifecycle.

### NBJ Academy
Repository routes and migrations exist for course creation, instructor management, student learning, assessments, certificates, reviews, notifications and instructor payout foundations.
- Complete instructor publish-to-earn journey.
- Complete student purchase/enrol-to-completion journey.
- Paid course checkout and payment fulfilment.
- Assessment completion and certificate verification.
- Instructor earnings, payout approval and settlement.

### NBJ Business
- Customer enquiry email delivery: application workflow exists, but provider/domain configuration is deferred.
- CRM/customer records, follow-up history and sales pipeline.
- Business-to-business connections and opportunity workflows.
- Deeper business analytics and promotion controls.

### Admin Centre
- End-to-end checks for each moderation and administrative action.
- Platform-wide user/role management and audit trail.
- Disputes, refunds and operational case management.
- Consistent reporting across Marketplace, Work, Academy and Business.

## Gaps identified in repository-level inspection

- The repository now has a Vitest test script, focused unit tests under `tests/`, and a GitHub Actions CI workflow that runs tests, TypeScript checks and a production build on pull requests and main-branch pushes. Coverage remains partial; a complete integration/E2E suite is still outstanding.
- README and project blueprint had become stale and described the platform as an early digital storefront. They have now been updated to reflect the ecosystem vision and current implementation status.
- A full schema/RLS/grant review and a complete route-by-route security review remain outstanding.

## Shared platform work still required

- Verify one consistent account identity and role experience across all modules.
- Verify navigation and dashboard journeys for customers, vendors, employers, candidates, instructors, students and business owners.
- Centralise and test notification delivery and user preferences.
- Complete security, privacy, upload validation, abuse prevention and access-control review.
- Add automated unit/integration/end-to-end testing.
- Verify backups, monitoring, error reporting and recovery procedures.
- Complete accessibility, responsive/mobile, performance and SEO review.

## Future expansion — not part of core completion yet

- NBJ Network.
- NBJ Intelligence.

These should be scoped after the core ecosystem modules are stable; do not let them delay core marketplace, work, learning and business journeys.

## Deferred until final launch preparation

- Purchase and connect the permanent platform domain.
- Configure professional domain email.
- Configure Resend and enable real transactional email delivery.
- Final international market, payment, legal and operational readiness checks.

The current Render URL remains the development/testing address until then.

## Immediate next audit sequence

1. Inspect package scripts and establish a safe automated testing baseline.
2. Audit Marketplace/Vendor Centre payment, fulfilment, refunds and payout routes against database functions and RLS.
3. Audit NBJ Work journeys and database permissions.
4. Audit NBJ Academy payment, learning and payout journeys.
5. Audit NBJ Business and Admin permissions, notifications and operations.
6. Build a role-based end-to-end acceptance checklist and execute it against the live application.

## Change-control rule

Before implementing a new feature, inspect the existing code, database schema, RLS policies and connected user journey. Reuse existing systems. Record the exact code commit, database migration confirmation, deployment status and user test result separately. Never label a workflow complete based on code presence alone.


## Detailed audit findings — 2026-11-24

### Marketplace / Vendor Centre — source inspection

**Implemented foundations confirmed in source**
- Marketplace payment initialization checks the signed-in customer owns the order, validates pending status, checks active stock reservations for physical items, and uses the configured public site URL for Paystack callback.
- Payment verification/webhook fulfilment was previously inspected: Paystack is verified server-side, amount/currency are checked, fulfilment is idempotent, and the fulfilment database function is service-role-only.
- Purchase-time `order_items.vendor_id` snapshot is populated during order creation. Migration 0046 backfills it and replaces the seller order query so seller order visibility and shipment updates use the order-item vendor snapshot, not the current product owner.
- Physical shipment updates check approved vendor ownership, paid status, physical product type, and forward-only fulfilment transitions.
- Online-service transitions check seller ownership, paid status, valid state transitions, and customer ownership for acceptance/revision. Private deliverables are stored in a private bucket and accessed through server routes.
- Vendor payout destination details are accessed through server routes using service_role; table access is revoked from anon/authenticated. Payout requests snapshot the destination details at request time.
- Vendor payout requests reserve balances while pending/approved/paid. External transfers are manual and an admin explicitly confirms the transfer before marking a request paid.

**Correction / integrity risks requiring a planned fix**
- **Resolved in the live database:** `get_vendor_earnings()` and `request_vendor_payout()` use the purchase-time `order_items.vendor_id` snapshot (migration 0061). The live function definitions were inspected on 10 December 2026 and both use `oi.vendor_id`; the earlier warning in this register was stale and must not be treated as an open defect.
- The Marketplace admin payout PATCH route reads the current status and then updates the row in a separate request. It does not include the prior status in the update condition or use an atomic locked database function. Concurrent admin decisions can race. Replace with an atomic conditional transition, retaining the external-transfer confirmation requirement.
- No complete buyer-facing returns/refunds/disputes workflow was found in the inspected Marketplace routes and migrations. The existence of a refunded payment enum/status is not a refund workflow.
- Multi-vendor physical fulfilment, payment failure/retry and webhook replay, and full delivery acceptance remain live-test requirements.

### NBJ Academy — source inspection

**Implemented foundations confirmed in source**
- Paid course initialization creates a pending transaction, verifies the signed-in student, checks published course and course price/currency, and prevents already-active/completed duplicate enrolment.
- Instructor earnings are created idempotently when a payment transaction changes to paid. Earnings remain pending review until an administrator reconciles the platform fee.
- Instructor payout requests lock available earnings and reserve them. Admin payout functions lock payout requests, enforce allowed transitions, update reserved earnings, and write an audit record transactionally.
- Admin Academy finance API checks the signed-in user's database profile role before using privileged service-role RPCs. The privileged finance functions are not executable by anon/authenticated roles.
- Private lesson material and quiz-answer access protections were found in earlier migration inspection.

**Correction / integrity risks requiring a planned fix**
- Academy payment initialization builds its Paystack callback from `new URL(request.url).origin`. Align it with the canonical hosted-site callback setting used by Marketplace (`NEXT_PUBLIC_SITE_URL`) before accepting Academy payments in production.
- Instructor payout account details are stored directly on payout request records and surfaced to the admin finance API. Access is restricted by server-side admin checks, but the retention, masking and operational handling of those sensitive destination details need a dedicated review.
- Academy course purchase-to-completion, certificate issuance/verification, and instructor payout settlement remain live-test requirements. Admin payout functions record a paid status but do not themselves execute an external bank/mobile-money transfer.

### Admin identity and payout controls

- Admin middleware currently uses a hard-coded owner email allowlist, while sensitive admin API routes also check the user's database `profiles.role = 'admin'`. These are different gates. Verify the intended owner account and make the identity strategy consistent before broadening admin access; do not change the allowlist or roles without checking the actual database state.
- Marketplace payout API status changes need atomic concurrency protection as described above.
- Academy finance uses database-locked transitions and an audit log, which is a stronger pattern to reuse.

### Migration inventory issue

- The repository currently contains 57 migration files, with two different files using version prefix `0016`: `0016_product_reviews.sql` and `0016_vendor_order_management.sql`.
- This is a migration-history/CLI risk. Do not rename, reorder, or reapply either file until the live Supabase migration history is checked. Existing manually applied SQL must not be replayed blindly.

### Audit boundaries

- These are repository/source findings, not confirmation that the live database has every migration or that every route has been exercised.
- No application-code correction or database migration was applied as part of this audit update.
- The next checks are the remaining RLS/grant and route authorization review across Work, Academy, Business and Admin, followed by a consolidated prioritized correction plan and live acceptance checklist.


### Work / Academy / Business — RLS and route authorization review

**NBJ Work**
- Core employer, job and application tables have RLS enabled. Published jobs and public employer/candidate profiles are readable publicly; private application records are restricted to the applicant, the employer who owns the job, or an administrator.
- Application insert policy binds `applicant_id` to the signed-in user. Application updates/deletes are revoked from ordinary authenticated users; employer review is performed through a server route that checks the job's employer owner against the signed-in user.
- CV access route checks that the signed-in user owns the employer profile associated with the application before issuing a short-lived signed URL. Candidate documents are otherwise owner/admin restricted.
- Employer verification evidence uses owner/admin storage policies, and the admin verification API checks the database admin role.
- Remaining checks: inspect the complete applicant insert policy and application submission route together; test candidate-to-employer access boundaries with separate accounts; verify that public profile fields contain only intended public information. The full job-to-hire journey is still untested.

**NBJ Academy**
- Core course, section, lesson, enrolment and progress tables have RLS policies scoped to instructors, enrolled students and the student who owns progress/enrolment records.
- Quiz answer keys have instructor-only row policies despite authenticated table grants. Quiz attempts and responses are tied to the student and active enrolment; answer submission is limited to unsubmitted attempts.
- Private lesson-material storage policies restrict reads to the instructor or enrolled students (including completed enrolments), and restrict uploads/updates/deletes to the course instructor.
- Academy notifications are recipient-scoped; users can update their own read timestamp, while insert/delete are revoked from ordinary users.
- Continue reviewing certificate and notification function grants and test student/instructor separation against the live database.

**NBJ Business**
- Workspace reads and updates use workspace membership/owner checks. Customer enquiries are not directly writable by anon/authenticated roles; public submission goes through a validating security-definer function that accepts enquiries only for active public businesses. Enquiry status updates require an authenticated workspace manager.
- Public directory/profile/offerings are exposed through dedicated security-definer read functions rather than direct unrestricted access to private workspace records.
- Business performance function checks authentication and workspace-management permission.
- Public enquiry endpoint currently has no identified rate limit, CAPTCHA, or abuse throttling. Add an abuse-control design before public launch; do not block current working enquiry flow without a replacement.
- Email sending remains intentionally deferred until domain and sender configuration.

**Admin Centre**
- Admin API routes inspected for Marketplace products/reviews, vendor approval/review, Work verification, vendor payouts and Academy finance check the signed-in user's database profile role before using the service-role client or privileged finance functions.
- Middleware additionally applies the single-owner email allowlist to `/admin` and `/api/admin`. The database admin role and middleware allowlist must be kept aligned. The single-owner migration sets the owner account to admin and demotes other admin-role profiles; confirm the live account/role state before changing this policy.
- Work verification PATCH currently saves the verification status and then separately updates the employer's public `is_verified` flag. If the second write fails, the route reports partial failure; consider moving both writes into one database transaction.
- Admin route authorization is present in the inspected endpoints, but the remaining Admin pages/routes and their underlying table grants still require a complete review.



### Additional Academy certificate review

- Certificate issuance function checks that the requesting user owns an active enrolment, requires lesson completion and passing all published quizzes, and creates one certificate per enrolment.
- The certificate issuance function is declared `SECURITY DEFINER` with `search_path = public`, unlike the stricter empty-search-path convention used by most newer functions. Review and harden its search path and explicit execute grants/revokes in a later migration after confirming the live migration state.
- Certificate verification as a public, tamper-resistant lookup journey has not yet been confirmed; the current inspected migration establishes issuance and owner/instructor read access, not a complete public verification workflow.


### Final route-level checks and additional defects to verify

- NBJ Work employer application review converts `interviewAt` to ISO format before validating it. A malformed date can throw and return a generic 500 rather than a 400 validation response. Fix input validation order when the Work API correction pass begins.
- Work verification submission checks employer ownership and confirms the uploaded evidence object exists before saving the request. The review endpoint uses a service-role client only after authenticated owner/admin checks.
- Marketplace vendor review and approval endpoints both check the database admin role. The general review endpoint should also validate the vendor ID as a UUID and enforce allowed transition rules; it currently accepts any non-empty ID and writes one of the allowed statuses without checking the prior state.
- Academy finance GET returns payout account details to verified admins. This is intentional for transfer processing but should be masked in general UI responses and revealed only when needed for an actual payout.
- Business public enquiry endpoint has basic field validation and HTML escaping for email content. It does not currently enforce request throttling or a bot challenge. The SQL email-address regex in migration 0052 appears to contain a doubled backslash before the dot; verify the live RPC accepts a normal address before altering it. The user previously confirmed a successful enquiry, so treat this as a verification item rather than assuming a live defect.
- Academy payment initialization uses the request origin for the callback; the shared payment callback page does support both Marketplace orders and Academy course references through the central verification endpoint. This reduces duplicated callback logic, but the origin should still be canonicalized before production.
- No separate public certificate-verification route was found in the API/page inventory inspected. Certificate issuance and private student/instructor visibility exist; public verification remains unconfirmed.
- There is no current test runner or automated test suite in `package.json`. Establish a minimal test strategy (unit/integration plus Playwright or equivalent end-to-end coverage) before adding more platform surface area.

### Audit readiness and remaining external checks

The repository-level audit is now broad enough to move into a controlled correction plan. The following cannot be confirmed from GitHub source alone:
1. Which migrations are recorded as applied in the live Supabase project, especially the duplicate `0016` version.
2. Whether live RLS policies and function grants exactly match the repository migrations.
3. Whether current production data contains legacy order items with null or incorrect vendor snapshots.
4. Whether Academy Paystack callback and all payout/fulfilment paths pass real live end-to-end tests.
5. Whether the live owner account and `profiles.role` are aligned with the middleware owner allowlist.

Do not apply any migration, rename a migration, or change admin roles until these live-state checks are completed.


## Consolidated source audit update — 2026-11-25

The current `main` tree contains 171 files, 23 API route handlers and 66 SQL migration files. Vitest is configured, but the existing test suite still has only a setup smoke test; feature-level coverage is minimal.

### Earlier findings rechecked against current source

The following items listed as open in the earlier notes are already addressed in the current source and should not be treated as active defects:
- Vendor earnings and payout-balance functions use the purchase-time `order_items.vendor_id` snapshot (migration 0061), rather than the current product owner.
- Marketplace admin payout updates use a conditional status predicate to reject stale updates.
- Academy payment initialization uses `NEXT_PUBLIC_SITE_URL` with a hosted-forwarded-host fallback for the Paystack callback.
- Work interview date validation occurs before conversion to ISO.
- Public Business enquiries call `consume_business_enquiry_rate_limit` before accepting an enquiry.

### Current confirmed correction

- The Admin Vendor page's Approve button called the review API without `status: "approved"`, although the API required a status. This caused the approval action to be rejected as invalid input.
- The same review endpoint did not compare the vendor's previously displayed status during the update. A stale admin page could overwrite a newer decision.
- The correction sends the displayed status as `expectedStatus`, sends `status: "approved"` from the Approve action, and applies the update only when the database row still has the expected status. Stale decisions return HTTP 409 and require a refresh.
- Added focused unit coverage for accepted and rejected vendor status values.

### Outstanding items requiring live or broader testing

- The two migration files with prefix `0016` remain a Supabase migration-history/CLI risk. Do not rename or replay them until the live migration ledger is inspected.
- The current Admin identity still has two gates: the middleware owner-email allowlist and the database `profiles.role = 'admin'`. Verify the live owner account alignment before changing either.
- Returns/refunds/disputes, full multi-vendor fulfilment, global payment method coverage, complete Work-to-hire, Academy purchase-to-certificate, and instructor/vendor external payout settlement remain end-to-end acceptance items.
- Public certificate verification has not been confirmed in the route inventory.
- Review upload MIME/type enforcement, private bucket configuration, backup/recovery, monitoring and complete role-based RLS grants before public launch.

This update is based on the current GitHub source tree. It does not prove live Supabase migration parity, live production data integrity, Render deployment health or completion of user journeys.

## Full platform audit update — 2026-12-10

This section is the current audit baseline and supersedes older status notes where they conflict. Historical notes above are retained for traceability. Do not reopen modules marked working below unless new evidence identifies a defect.

### Audit evidence and current deployment

- Reviewed the current GitHub source tree, 37 API route handlers, key module pages, payment and fulfilment functions, live Supabase schema/data, Supabase security/performance advisors, Render service configuration, environment-variable names, deployment history and CI.
- Current main application commit: `233eaa281be64a83012af7e90218efbff93eca10` (Render deployment `dep-dcdcnlt9fdbs73f7tul0` is **LIVE**).
- The Paystack webhook signature fallback correction and the country-aware Paystack currency guards are merged and **LIVE on Render**.
- Dependency remediation is also merged and **LIVE on Render**: Vitest 5.1.2 and PostCSS 8.5.34 (including Next.js's nested PostCSS override). The latest full and production-only npm audits both report **zero vulnerabilities**.
- CI passed automated tests, TypeScript checking and the production build. The CI workflow now reports full and production-only dependency audits.
- The current suite has 6 test files and 25 test cases. Coverage is still unit-level; there is no complete browser-based end-to-end suite. The CI workflow does not currently run the lint script.

### Current module status from live data and source

#### Marketplace and Vendor Centre

- Marketplace checkout and Paystack payment were already tested successfully by the owner. Do not rebuild checkout or repeat that payment test.
- A provider-aware Marketplace payment layer and Flutterwave hosted checkout, server-side transaction verification, signed webhook, payment-attempt table and duplicate-payment guard are deployed. Paystack remains the default for supported currencies, including GHS.
- Flutterwave is deliberately disabled: Render has no `FLW_SECRET_KEY`, `FLW_SECRET_HASH` or `FLW_ENABLED_CURRENCIES`. Enable only currencies for which the verified merchant account has both collection and a confirmed settlement/vendor-payout route. The USD Marketplace product remains listed and unchanged until this is configured.
- Live data: 2 approved vendor profiles and 6 published products (5 priced in GHS and 1 in USD).
- Seller onboarding and direct product publishing are implemented. Physical, digital and online-service product types are present.
- There is 1 paid order and 13 pending orders. The paid digital item has a valid, non-revoked download entitlement; its private storage object exists and a download has been recorded.
- The online-service item in the paid test order is still `not_started` with no deliverable. This is awaiting seller fulfilment, not a checkout defect.
- The customer refund workflow exists, but it only accepts successfully paid Paystack orders and currently supports full-order refunds. A pending order is not eligible for a refund request.
- Vendor payout logic and administrator review exist. The Vendor Centre now blocks payout requests until a destination is saved and its currency matches the selected earnings balance. Admin decisions record the reviewer and the administrator who confirms the external transfer. Live data still shows 0 saved vendor payout methods and 0 vendor payout requests; paid seller-attributed sales total GHS 22. The manual external-transfer process has not yet been exercised end to end.
- Currency gap and new gateway status: a provider-aware Marketplace payment layer and Flutterwave hosted checkout, transaction verification, signed webhook, payment-attempt table and idempotent fulfilment are now merged and **LIVE on Render**. The additive Supabase migration `marketplace_provider_agnostic_payments` is applied. Paystack remains the default for supported currencies, including the owner-tested GHS flow. Render currently has no `FLW_SECRET_KEY`, `FLW_SECRET_HASH` or `FLW_ENABLED_CURRENCIES`, so Flutterwave is deliberately disabled. Do not enable a foreign currency merely because Flutterwave can collect it: the verified merchant account must also have an approved settlement and vendor-payout path for that currency. The existing USD product remains listed and unchanged; it cannot be purchased until that path is configured. The new gateway currently covers Marketplace only; Academy and Work remain Paystack-only.

#### NBJ Academy

- The owner has confirmed Academy's course creation, lessons, learning and certificate flows as working; do not rebuild or reopen them without new evidence.
- Live data shows 2 published courses and 1 active enrolment. One published course is priced in USD and currently has no enrolments or paid transactions; the Paystack currency guard blocks its unsupported checkout until another provider is enabled.
- A public certificate verification page and the `verify_academy_certificate` RPC exist in the current source/database.
- There are currently no instructor earnings or payout requests, so paid-course settlement and instructor payout remain untested with live transactions.

#### NBJ Work

- The employer application visibility issue is resolved and was confirmed by the owner. Do not reopen it.
- Employer application decisions now use conditional status updates; accepted and rejected decisions are terminal so an active engagement cannot be contradicted by a later application-status change.
- Milestone checkout URLs are stored in a private server-only session table, reused for retries, and deleted after payment resolution. Failed initialization attempts can be safely retried.
- Freelancer payouts are now supported separately from Vendor Centre: freelancers can save a masked payout destination, request their full available balance by currency, and view request status. Admins can approve/reject and confirm external transfers; rejection releases reserved earnings. No automatic bank transfer is initiated.
- Live data shows 2 verified employers, 1 published job, 3 applications (2 submitted and 1 accepted), 1 offered engagement and 1 planned/unpaid milestone. There are 0 milestone payments, 0 freelancer earnings rows and 0 Work payout requests. The existing offered GHS 10 test engagement remains untouched. The Work payout flow is deployed but cannot yet be live-tested because no freelancer earnings have been generated.
- The complete candidate-to-employer-to-paid-milestone-to-completion-to-freelancer-payout journey still needs controlled end-to-end acceptance with separate employer and candidate accounts.

#### NBJ Business

- Live data shows 2 active business workspaces and 7 enquiries (6 new and 1 in progress).
- Business profile, enquiry, team, finance, opportunities and connections screens/schema are present and linked from the Business workspace. Database notifications now alert workspace owners/admins/managers about opportunity responses and incoming connection requests, and notify respondents when their opportunity response is reviewed and connection request senders when requests are accepted/declined. Opportunities and connections currently have no records, so those journeys have not yet been exercised with real participants.
- Public enquiry abuse protection exists. Email notification code is present, but real email delivery is not configured.

#### Admin Centre

- The live owner identity passes both administrator gates: the platform owner email allowlist and `profiles.role = 'admin'`.
- Admin pages/routes exist for product management, vendor review, Work employer verification, vendor payouts, Work freelancer payouts, refunds, product reviews, support and Academy finance. Vendor and Work payout decisions record administrator attribution and require confirmation of external transfers before marking requests paid.
- **Now implemented and live:** a read-only platform user directory at `/admin/users` (search, role/status filters, pagination, email confirmation and sign-in history); a protected financial audit trail at `/admin/audit-logs` covering vendor and freelancer payout requests, administrator decisions, payout-destination changes and Marketplace refund events. These are read-only oversight tools; they do not manage user roles or initiate payments. A dedicated disputes console and cross-module reporting dashboard remain unbuilt and should be evaluated against launch needs.

#### Notifications and support

- Unified account notifications and module-specific notification surfaces exist.
- Live unread counts at audit time: 5 customer, 7 vendor and 3 Academy notifications.
- Support inbox/conversation code exists; live data contains 1 support message and 1 reply.

### Security, data and infrastructure findings

- Live Supabase schema: 63 public tables, all 63 with RLS enabled; 123 public policies; 68 public routines.
- All 65 public SECURITY DEFINER functions have an explicit `search_path`.
- Seven RLS-enabled tables have no policies, but they also have no direct table privileges for `anon` or `authenticated`; these are currently accessed through protected server-side routes. Do not add broad client policies to them.
- The 37 API route handlers were inventoried. Administrator routes use the platform-admin authorization helper; user-specific routes authenticate the user; the public business-enquiry route has abuse-rate protection; the Paystack webhook verifies signatures.
- The 14 advisor warnings for anonymous-executable SECURITY DEFINER functions are not automatically vulnerabilities: the inspected functions expose public listings/profiles/reviews, certificate verification or boolean permission checks. Keep their outputs limited to intentionally public data; do not revoke them wholesale.
- One privacy point remains for review before broad launch: the public Academy course-review RPC currently returns the reviewer's profile full name. Confirm that public name display is intentional/consented or add an anonymous display option.
- Supabase advisors also report 35 foreign keys without covering indexes, 30 RLS auth-initplan warnings, 61 multiple-permissive-policy warnings and 30 unused indexes. These are performance/maintainability work items; prioritize using query patterns and plans rather than adding/removing indexes or policies blindly.
- Storage has 6 buckets. Product covers are public; product downloads, Academy materials, service deliverables, candidate files and employer verification evidence are private.
- Supabase leaked-password protection remains a plan-gated setting on the current project plan.
- Repository inventory contains 86 SQL migration files, while the live migration ledger currently shows 21 applied entries (timestamped entries from 2026-11-28 through 2026-12-04). The repository also contains two different `0016` migrations. The live schema is already populated; do not replay, rename or reorder the old migration files until a safe baseline/history reconciliation is designed.
- Render currently runs on the free plan with one instance, the `onrender.com` subdomain and no configured health-check path. No custom domain is attached.
- Render currently has the Supabase and Paystack API variables, including `PAYSTACK_MERCHANT_COUNTRY=GH`, but no `PAYSTACK_WEBHOOK_SECRET`, `RESEND_API_KEY` or `RESEND_FROM_EMAIL`. The webhook code now accepts the legacy Paystack signature while the API secret key remains configured. Generate/configure the new webhook signing secret before removing the legacy secret key.
- Resend integration hooks exist for business enquiries and team invitations, but real transactional email requires a verified sender/domain and the missing environment variables.
- No OpenAI, Gemini or other AI integration was found in the repository or current Render environment. NBJ Intelligence remains future work, not a completed feature.
- The repository does not currently commit an npm lockfile. The current audit is clean, but dependency resolution is not fully reproducible across future installs; add and maintain a lockfile as a separate hardening task.

### Verified platform update — 10 December 2026

- Added migration `0095_business_growth_notifications`; database triggers are applied and the notification feature is deployed live in commit `233eaa281be64a83012af7e90218efbff93eca10` (deployment `dep-dcdcnlt9fdbs73f7tul0`). No test opportunity, response, connection or notification data was left in production.
- Added a lightweight public `/api/health` process endpoint and deployed it live as commit `562170030e8aff7ecec544b395c53b3ea7b90922` (deployment `dep-dcdclldiufvc73fhtrqg`). The Render service Health Check Path remains unset; set it to `/api/health` in the Render service settings. The endpoint confirms the web process responds and does not claim database/provider health.
- Admin Centre user directory merged and deployed live: commit `e94cc6fae25a10ce4b383c3c8015dc3931dfcda8`, deployment `dep-dcdbqdm7bikc73bvng0g`.
- Financial audit trail extended to Marketplace refund requests and settlement reconciliation; migration `0094_marketplace_refund_audit_events` is applied and deployment `dep-dcdboimc6qcc73d8jbe0` is live.
- Existing-account Business team invitations now create an in-app account notification and can be accepted without Resend being configured. New-account invitations still rely on Supabase Auth email; optional Resend delivery is used when configured. Deployment `dep-dcdbmhm7bikc73bvf25g` is live.
- Vendor earnings and payout functions were inspected in the live database: both use the purchase-time seller snapshot from `order_items.vendor_id`. The earlier warning about joining current products was outdated.
- Live Vendor Centre snapshot: 2 approved seller profiles; the `josh` store owns 4 published products and the `NB` store owns none; 0 saved payout methods and 0 payout requests. Do not create or alter a payout destination on the seller's behalf. A controlled payout acceptance test requires the owner to save a real destination and authorize the small-value transfer.

### Fixed in this audit

- Hardened Paystack webhook verification to accept either the modern signing-secret signature or the legacy `X-Paystack-Signature` during the transition period.
- Added focused tests for legacy, modern, fallback, invalid and stale signatures.
- Merged as commit `938a3b0f5e7841b44bb116d365d87f240a2c5690`; CI passed and Render deployment is live.

### Remaining work — fixed order, no module rotation

1. **International payments:** verify the Ghana Flutterwave merchant account, configure server-side credentials and webhook secret, confirm each collection currency has a matching settlement/vendor-payout route, enable only those currencies, then complete sandbox and small-value live acceptance tests. Extend the verified gateway to Academy and Work only after Marketplace acceptance. The code and additive database layer are already deployed; account activation is the remaining dependency.
2. **Vendor payout readiness:** configure a payout method for the seller account and complete a controlled small-value payout acceptance test; preserve manual-transfer confirmation until a verified transfer integration exists.
3. **NBJ Work acceptance:** use a dedicated controlled employer/candidate journey to verify offer → candidate response → milestone payment → delivery → employer approval → freelancer earnings → payout request → administrator transfer confirmation. Do not alter the existing offered GHS 10 test engagement.
4. **Business growth workflows:** exercise opportunities and connections; decide whether CRM/customer follow-up history and sales pipeline are part of the first release.
5. **Admin completion:** evaluate whether a dedicated disputes console and cross-module reporting are required for launch. The read-only user directory and financial audit trail are already live; do not rebuild them.
6. **Transactional email:** connect the permanent domain, verify the sender, configure Resend and test enquiry/team invitation delivery.
7. **AI integration:** scope and implement NBJ Intelligence after the core journeys and provider dependencies are stable.
8. **Launch hardening:** configure health checks, backups/recovery, monitoring/error reporting, accessibility, mobile/responsive checks, performance, SEO, legal/market readiness and final role-based acceptance.

The Marketplace, Academy, Business and confirmed Work visibility fixes are not to be restarted as audit tasks. Continue from the first genuinely incomplete item above and update this register when a change is actually verified.


## Continuing audit log — 2026-12-10 (reconciled against live state)

This entry is appended to preserve the historical record above while correcting statements that no longer match the current repository or live services. It does not authorize a feature rebuild or change any production data.

### Evidence baseline

- Repository: `apostle24/nbjcreative-hub`; branch: `main`.
- Current application commit at time of review: `a39d1c247509ebc733f4e9a286e4e75cc01fdce5` (`a39d1c2`).
- Render service `srv-dbv0ggqjnfac73c7htr0` reports this commit as LIVE.
- CI for the current commit passed automated tests, TypeScript checking and production build.
- The current CI workflow runs dependency audit reporting, tests, typecheck and build; it does not run lint.
- Repository test directory currently contains seven test files: Paystack currency, Paystack webhook signature, Flutterwave currency helper, Flutterwave webhook signature, product downloads, test setup and vendor review. Presence of Flutterwave helper tests does not mean Flutterwave is enabled in production.
- No npm lockfile is committed; dependency installation is therefore not fully reproducible.

### Live Supabase snapshot — rechecked 2026-12-10

- 64 public base tables; all 64 have RLS enabled; 0 public tables have RLS disabled.
- 123 public RLS policies and 70 public routines.
- 67 public SECURITY DEFINER functions; the live query found no SECURITY DEFINER function missing an explicit `search_path` setting.
- 28 migration-ledger entries are applied, from `20261128212403` through `20261210155625`. This is the live ledger count, not the number of SQL files in the repository. Do not replay or rename repository migrations based only on file counts.
- 12 RLS-enabled tables have no policies. A separate live table-privilege query returned no direct `anon` or `authenticated` privileges on those 12 tables. This is not, by itself, evidence of public exposure; retain default-deny and review their server-side access paths before any policy change.
- Six storage buckets were confirmed:
  - Public: `product-covers` (5 MB; JPEG/PNG/WebP).
  - Private: `product-downloads` (50 MB), `academy-materials` (200 MB), `service-deliverables` (50 MB), `work-candidate-files` (10 MB), `work-employer-verification` (10 MB).
- Live counts at this check: products 6; vendor profiles 2; orders 14; order items 21; refund requests 0; vendor payout methods 0; vendor payout requests 0; Academy courses 2, enrolments 1, certificates 1; Work job posts 1, applications 3, engagements 1, milestone payments 0, freelancer earnings 0; Business workspaces 2, enquiries 7, opportunities 0, connections 0; support messages 1, replies 1.
- All 14 Marketplace orders currently record provider `paystack`: 1 paid order (GHS 22.00) and 13 pending orders (GHS 2,127.63). The owner's successful Paystack purchase/payment test remains owner-confirmed.

### Corrections to historical register statements

- The earlier 2026-12-10 entry says Flutterwave hosted checkout and its provider-agnostic Marketplace layer are deployed, while also saying Flutterwave is disabled because credentials are absent. The live Render environment-variable names show Paystack configuration and no Flutterwave credentials or enablement variables. The live order rows show Paystack for all 14 orders. **Operational conclusion: Flutterwave is not configured or active in the current live service.** Its helper/test code is not proof of live activation. Do not configure or enable Flutterwave unless the owner explicitly approves it.
- The previous entry's live counts (63 tables, 21 migration entries, 68 routines, 7 no-policy tables) are superseded by the current live snapshot above: 64 tables, 28 migration entries, 70 routines, 12 no-policy tables. Historical values are retained only for traceability.
- The previous entry's stated current main commit `233eaa281be64a83012af7e90218efbff93eca10` is not the current main commit at this review. Current main is `a39d1c247509ebc733f4e9a286e4e75cc01fdce5`, and Render reports that commit LIVE.
- The current Render health-check path remains unset. The repository health endpoint `/api/health` checks process responsiveness only; it does not establish database or payment-provider health.
- Leaked-password protection remains unavailable on the current Supabase plan (plan-gated). Do not mark this as fixed.
- No code, migration, database row, payment setting or production service configuration was changed during this review.

### Status classification — current review

- **Owner-confirmed working:** Marketplace Paystack purchase/payment; Academy course/lesson/certificate experience; Work employer application visibility correction.
- **Source/CI/deployment verified:** current main commit is live; CI tests/typecheck/build passed; the Work milestone approval identity fix is included in the deployed commit.
- **Live database observed:** module records and counts above; these counts establish data presence only, not completion of every user journey.
- **Still requires controlled acceptance:** Vendor payout to a seller-supplied destination; Work paid milestone through freelancer earnings and payout; Business opportunity/connection flows; notification delivery; end-to-end support workflow; production backup/recovery and monitoring.
- **Production hardening:** configure Render health-check path after reviewing the endpoint; add and maintain npm lockfile; include lint in CI if the project owner approves; verify backup/recovery and monitoring. These are review recommendations, not changes made here.

### Record-keeping and change-control commitment

For every subsequent NBJCreative Hub review or approved correction, append the date, exact scope, findings, action taken (or explicitly “no change”), verification evidence, commit/migration/deployment identifiers where applicable, owner test result, and remaining work to this register. Keep historical entries; add dated corrections rather than silently rewriting history. Do not rebuild owner-confirmed working modules. Do not change payment providers, production data, migrations, roles or deployment settings without explicit approval.


### Continuing Vendor Centre audit — 2026-12-10

**Scope reviewed:** seller order listing and fulfilment, online-service deliverables, payout destination handling, vendor earnings calculation, payout request reservation, and administrator payout decisions. Reviewed current main-branch source and fresh live Supabase definitions/data. No application code, database rows, migrations, payment configuration or production settings were changed.

**Implemented and source/live verified**
- The live `get_vendor_orders()` function returns only order items whose purchase-time `order_items.vendor_id` belongs to the signed-in approved vendor. It uses the seller snapshot, not the current product owner.
- Physical fulfilment RPC checks signed-in approved seller ownership, paid order status and physical item type; it prevents backwards status transitions and requires a tracking number or link before marking shipped. Mixed physical/service order status is recalculated.
- Online-service fulfilment checks seller ownership, paid status and allowed state transitions. Sellers can start/resume work, upload delivery files and submit work with a delivery note. Customer acceptance/revision is handled separately in the existing database workflow.
- Service deliverables use the private `service-deliverables` bucket. Upload route checks seller ownership, paid order, in-progress service state, allowed filename extension/MIME pairing, 50 MB per-file limit and 10 files per order item. Customer download route checks signed-in customer ownership and paid order, then issues a 60-second signed URL.
- Vendor payout destination GET/PUT routes authenticate the user, require an approved vendor, use the server-side admin client, and return only a masked destination reference. The payout-method table has RLS enabled and no direct anon/authenticated table privileges; reads/writes are through the protected server route.
- Live `get_vendor_earnings()` and `request_vendor_payout()` both use purchase-time `order_items.vendor_id`. The request function locks the vendor profile row, checks approved status, requires a saved destination with matching currency, checks available paid-sales balance, reserves pending/approved/paid requests, and snapshots payout destination details at request time.
- The admin payout PATCH route requires platform-admin authorization, requires explicit confirmation that an external transfer has already happened before marking paid, and updates with both request ID and the previously-read status in the WHERE condition. This compare-and-set condition prevents a stale concurrent decision from silently overwriting a newer status.
- Vendor payout requests are manual review records. The platform does not automatically transfer money to a bank or mobile-money wallet.

**Fresh live data observed**
- 0 vendor payout methods; 0 vendor payout requests.
- 11 order items have a purchase-time vendor attribution; 2 vendor-attributed items belong to paid orders.
- These are record counts only. They do not prove a seller has successfully fulfilled an order or received a payout.
- No seller destination was created, no payout was requested, and no external transfer was attempted.

**Correction to older register wording**
- Earlier historical text says the Marketplace admin payout PATCH route lacked a prior-status condition and could race. Current source inspection shows the update includes `.eq("id", id).eq("status", current.status)` before returning the saved status. The earlier race warning is stale for the current source snapshot and must not be treated as a confirmed open defect.
- Earlier historical text says Marketplace payout status changes need atomic concurrency protection. The current route has a conditional compare-and-set update; a separate locked database function is not currently required solely to prevent stale status overwrites. Retain the manual-transfer confirmation and continue testing the administrator workflow.
- Older register snapshots of vendor payout methods/requests are superseded by this fresh check: both remain at zero.

**Still requires controlled acceptance**
- A vendor owner must save their own valid payout destination and, if they choose, request a small payout against actual available earnings. An administrator must verify an actual external transfer before recording the request as paid. Do not create destination details or initiate a transfer on the owner's behalf.
- Test a real seller physical order through shipment and customer delivery confirmation.
- Test an online-service order through start, private file upload, submission, customer download, acceptance or revision, and final completion.
- Review upload MIME/magic-byte validation and concurrent upload limits as hardening items; this source review did not perform adversarial file testing.
- No user-facing journey was exercised as part of this source/database audit. No code or database correction was required or applied.



### NBJ Business growth workflow audit — 2026-12-10

**Scope reviewed:** business opportunity publishing, public opportunity discovery and expressions of interest, business connection requests, response handling, notification triggers, current RLS policies, constraints and live record counts. This was a source/database review only; no application code or production data was changed.

**Implemented and verified in source/live database**
- Workspace owners/admins/managers can create and manage opportunities. The owner-side page supports publish, pause, close and review/accept/decline of responses.
- Public opportunity discovery calls `get_public_business_opportunities()`. The live function returns only published, unexpired opportunities belonging to active, public business workspaces.
- Signed-in users can express interest. The live RLS policy binds the response to `auth.uid()`, requires the opportunity to be published and unexpired, and prevents a member of the opportunity's own workspace from responding. A unique constraint prevents duplicate responses by the same user to the same opportunity.
- Business connection requests can be initiated by workspace owners/admins/managers and only target active, public workspaces. RLS limits request viewing to workspace participants and permits only the target workspace to accept/decline or the requester workspace to cancel.
- A unique index on the unordered workspace pair prevents duplicate connection records in either direction.
- Migration `0095_business_growth_notifications` defines database notifications for new opportunity responses, reviewed/accepted/declined responses, incoming connection requests, and accepted/declined connection requests. It writes to the existing `customer_notifications` table; it does not depend on a separate `business_notifications` table.
- The relevant live RLS policies and uniqueness indexes are present. No broad access policy change is indicated by this review.

**Fresh live data observed**
- 2 public business workspaces.
- 0 business opportunities, 0 opportunity responses and 0 business connections.
- The absence of records means the complete opportunity/connection journeys have not yet been proven with real participants; it does not mean the features are missing.

**Usability / product decision to retain**
- The management pages select the owner's workspace or fall back to the first workspace membership with owner/admin/manager role. There is no explicit active-workspace selector on these pages. This is not an observed access-control defect with the current data, but should be revisited if users need to manage multiple workspaces from one account.
- The connection-pair unique index allows only one connection record for a pair of workspaces, even after a request is declined or cancelled. Confirm whether a later re-request should be allowed before changing this behavior.

**Acceptance still outstanding**
- Create a controlled opportunity from a test workspace; confirm it appears publicly only while published, active, public and unexpired.
- Respond from a separate account; confirm the owner receives an in-app notification and can review/accept/decline; confirm the respondent receives the outcome notification.
- Send a connection request between two separate workspaces; confirm incoming notification, accept/decline permissions and sender notification.
- No test opportunities, responses or connection records were created during this audit.



### Shared notifications and customer-support audit — 2026-12-10

**Scope reviewed:** customer/vendor/Academy notification inbox, notification creation triggers, mark-read access, support request submission, customer/admin ticket views, two-way support replies, live RLS/grants, and Render service environment-variable names. This was a read-only source/database/configuration review. No application code, database records, migrations, user messages, notification read states, or environment variables were changed.

**In-app notifications — implemented**
- `/account/notifications` combines three existing sources: `customer_notifications` (Marketplace and NBJ Work), `academy_notifications` (Academy), and `vendor_notifications` (Vendor Centre). It provides all/unread/read filters, per-item mark-read, mark-all-read and refresh.
- Live database contains 5 customer notifications, 3 Academy notifications and 7 vendor notifications. All 15 currently have `read_at IS NULL`. These are existing live records; this audit did not create or mark any as read.
- Live RLS policies scope customer notifications to the recipient, Academy notifications to the recipient, and vendor notifications to the owner of the vendor profile. Insert/delete are not exposed to ordinary users for customer/Academy notifications; event creation is handled by server/database workflows.
- Existing source triggers cover Marketplace paid orders, download readiness and review moderation; Academy enrolment, course completion, quiz result, certificate, review and payment; vendor paid-order activity; NBJ Work application, engagement and messaging events; and NBJ Business opportunity/connection events. The live database contains the expected event triggers checked in this review.

**Notification permission hardening finding — requires correction review**
- The live database reports table-level UPDATE privilege for `authenticated` on all three notification tables. A direct privilege check confirms an authenticated user can UPDATE not only `read_at`, but also notification content fields such as `title` and the ownership column (customer_id / recipient_id / vendor_id).
- Existing RLS WITH CHECK conditions still bind each updated row to the same signed-in recipient/vendor owner, so this is not evidence that one user can edit another user's notification. However, users can alter the content and action link of their own notification records. The original customer and Academy migration intent was to grant only `read_at` updates, so the live table-level grants are broader than intended. This is a confirmed data-integrity hardening issue, not a demonstrated cross-account disclosure.
- No grant or policy was changed during this audit. Before correcting, inspect default privileges and all grants, then use a narrowly scoped migration and verify the effective privileges after deployment. Preserve recipient-scoped SELECT and read_at-only updates.

**Customer support — implemented**
- Signed-in customers can submit support tickets with subject and message; tickets are stored against their authenticated customer ID.
- Customers can list/search/filter their own tickets and continue two-way conversations. Admin support inbox lists tickets, filters by status, supports replies and status transitions (open, in progress, closed).
- Live RLS restricts customer ticket reads to their own records, admin ticket management to the platform admin, and support replies to the ticket owner/admin. Customer replies are blocked for closed tickets; administrators can still respond.
- A database trigger updates the ticket's `updated_at` timestamp after each reply.
- Fresh live data: 1 support ticket (status open) and 1 support reply. Record presence does not by itself prove the full customer/admin journey; no reply or ticket was created or changed during this audit.

**Support alerting gap — not yet implemented/verified**
- The current support submission and reply component writes directly to `support_messages` and `support_replies`. The live database has no support-specific notification trigger on either table, and the reviewed support UI has no email-send action. Consequently the current support workflow has no confirmed automatic in-app or email alert to the customer/admin when a ticket or reply arrives; the admin inbox relies on opening/refreshing the page.
- The Render service-level environment variable list currently contains no `RESEND_API_KEY` or `RESEND_FROM_EMAIL`. Existing Resend code is limited to Business enquiries and existing-account team invitations, and those paths explicitly skip or report failed delivery when the provider is not configured. Supabase Auth invitation/confirmation email is a separate configuration path and was not verified by this Render variable check.
- No claim is made that SMS, push notifications or universal email delivery are active.

**Deployment and acceptance**
- The previous Business audit documentation deployment (commit `4933ab4`) was confirmed live before this review.
- No product changes were made. The notification UPDATE grant hardening and support alerting are documented as outstanding review items, not silently applied.
- Future acceptance should verify recipient A cannot read or alter recipient B's notifications; recipients can mark only their own notification read; a support ticket and reply produce appropriate in-app/email alerts once an approved delivery design/provider is configured; customer/admin can exchange replies and close/reopen only permitted ticket states.


## NBJ Work lifecycle audit — 2026-12-10

**Audit scope:** employer job listing management; candidate application submission and withdrawal; employer application review; engagement offers and candidate responses; milestone funding, submission and review; Paystack verification/webhook handling; freelancer payout setup and requests; Work messaging and database access controls.

**Change boundary:** read-only source and live-database review. No application code, database rows, migrations, RLS policies, grants, payment settings or user records were changed or created.

### Implemented and source-verified

- Employer job listings are created as drafts, edited by the employer, published and closed from the employer workspace. The browser uses the signed-in Supabase client; live RLS policies restrict job creation and updates to the owner of the linked employer profile. Public reads are limited to published listings, with owner/admin visibility.
- Candidate applications are inserted under RLS only for the signed-in applicant, with initial status `submitted`, no employer note, and only for a published, non-expired job owned by a different employer. Applicants can read their own applications; employers can read applications for their own jobs.
- Employer review route verifies ownership through the job/employer relationship, validates status, score and interview date, enforces allowed status transitions, and uses a compare-and-set update against the previously read status. Hiring changes create an in-app notification for the candidate.
- Candidate withdrawal checks applicant ownership and allowed states, then conditionally updates only that applicant's application. It attempts to notify the employer.
- Engagement offers can be created only by the owner of the employer profile for an accepted application. The route validates the total and milestone amounts, dates, content and Paystack-supported currency. Candidate accept/decline is restricted to the invited applicant and uses a conditional update from `offered`.
- Milestone funding route checks employer ownership, accepted engagement, milestone state and sequence (earlier milestones must be approved), and Paystack configuration/currency. It reuses an existing pending checkout session where available and controls retry of stale/failed attempts.
- Work Paystack verification checks the signed-in employer, transaction reference and Work metadata, then calls the service-role-only fulfilment RPC with gateway transaction ID, amount and currency. The shared Paystack webhook validates its signature, re-verifies the transaction with Paystack, and routes Work milestone payments through the same fulfilment RPC.
- Candidate milestone submission requires the assigned candidate, accepted engagement and a paid milestone. Employer approval uses the authenticated session for the database RPC so `auth.uid()` is retained; the RPC independently checks employer ownership, engagement and payment before creating earnings. Revision requests use a conditional state update.
- Freelancer payout destination reads and writes are server-side, authenticated and owner-scoped; destination references are masked in the user response. Payout requests call the authenticated database RPC. Admin review is gated by platform-admin authorization and calls the database review RPC; marking paid requires explicit confirmation that the external transfer has already happened.
- Work messaging routes authenticate users and verify that the sender is an application participant before accessing or sending conversation messages. Live RLS provides participant-scoped reads. The messaging tables have no direct authenticated INSERT/UPDATE grants; message writes are mediated by the checked server route.
- Live RLS policies were inspected for jobs, applications, engagements, milestones, milestone payments, earnings and messaging. Payout methods, payout requests and milestone payment sessions have no direct anon/authenticated table privileges; retain this default-deny design.

### Live database snapshot — 2026-12-10

| Work record | Live status/count |
|---|---:|
| Job posts | 1 published |
| Applications | 3 total: 1 accepted, 2 submitted |
| Engagements | 1 offered |
| Engagement milestones | 1 planned |
| Milestone payments | 0 |
| Freelancer earnings | 0 |
| Freelancer payout methods | 0 |
| Freelancer payout requests | 0 |
| Application conversations | 0 |
| Application messages | 0 |

These counts confirm records exist, not that the user journey has been completed. In particular, the accepted application and offered engagement have not yet produced an accepted engagement, paid milestone, approved earning or payout.

### Verification classification

- **Source/code verified:** the workflow foundations and authorization checks listed above.
- **Database verified:** live records and RLS policies listed above; payout/payment tables remain default-deny to direct anon/authenticated table access.
- **Owner-confirmed working:** no new Work end-to-end live test was performed in this audit. The previously recorded fix to employer milestone approval remains part of the live application baseline.
- **Not yet proven end-to-end:** public job discovery through application; employer decision and notifications across two separate accounts; engagement offer acceptance; Paystack milestone checkout and webhook/return verification; candidate submission; employer approval and earning creation; payout request and manually confirmed external settlement; messaging between separate employer and candidate accounts.
- No production test payment, payout or messaging record was created.

### Outstanding acceptance and follow-up

1. Use two separate test accounts to exercise job discovery, application, employer review, candidate notification and withdrawal.
2. Exercise engagement offer acceptance/decline and milestone sequencing.
3. With an approved, controlled test amount, verify Paystack milestone payment through both browser return and webhook paths; do not create a production charge without explicit owner approval.
4. Verify milestone submission, employer approval/revision, earnings creation, payout destination masking, payout request and admin audit trail. Do not mark a payout paid unless an actual external transfer has been completed.
5. Exercise participant-only messaging and unread/read behaviour.

**Next audit area:** continue the agreed cross-module review with NBJ Academy's existing payment, learning and instructor finance connections. Do not rebuild NBJ Work, Marketplace checkout or Academy learning foundations based on this audit.

**Deployment note:** this register update is documentation only. The preceding documentation commit `c50fb006772aefc020b0ddd2865ff9983b5f57b0` was confirmed live on Render on 2026-12-10. No new deployment was triggered by this audit entry until this register commit is pushed.


## NBJ Academy commercial and instructor-finance audit — 2026-12-10

**Audit scope:** preserve the existing Academy learning module; inspect paid-course checkout, Paystack callback/webhook fulfilment, enrolment activation, instructor revenue reporting, earnings reconciliation, payout requests, admin payout decisions, notifications and related RLS/grants.

**Change boundary:** read-only source and live-database review. No application code, database rows, migrations, RLS policies, grants, course content, payment settings or user records were changed or created.

### Existing Academy learning module — preserved

The existing course, curriculum, lesson-progress, quiz, certificate and notification structures remain present. The user previously confirmed the Academy learning experience was finalized and working; this audit did not reopen or rebuild its lesson/certificate UI.

Live snapshot:
- 2 published courses.
- 1 active enrolment, attached to the free course `Build Websites and Apps with AI — Beginner to Practical Developer` (GHS 0.00).
- 1 certificate.
- 1 lesson-progress row.
- 3 Academy notifications, all unread at the earlier 2026-12-10 notification snapshot.

The other published course, `Web dev`, is priced at USD 66.75 and currently has no enrolment.

### Commercial and finance workflow — source verified

- Paid-course checkout requires a signed-in student and email, loads only a published course, validates price/currency, prevents duplicate active/completed enrolment and creates a pending Academy payment transaction before initializing Paystack.
- Checkout metadata binds the reference, student and course. The return verification route requires the signed-in student, independently verifies the transaction with Paystack, checks the reference/student/course against the pending Academy transaction and calls `fulfill_academy_course_payment`.
- The Paystack webhook validates the signature, re-verifies the transaction with Paystack and calls the same Academy fulfilment RPC for Academy course payments.
- The fulfilment RPC locks the pending transaction, checks exact amount and currency, binds the reference to the first verified Paystack transaction, checks the course remains published, and activates the student's enrolment idempotently.
- An after-update trigger creates an instructor earning only when an Academy payment transaction first transitions to `paid`; duplicate earning creation is prevented by the payment-transaction uniqueness constraint.
- Instructor revenue page reads only the instructor's own courses and payment records; the earnings/payout page reads the instructor's own earnings and payout requests.
- Admin Academy finance endpoints require platform-admin authorization. Earnings reconciliation locks the earning row, only accepts `pending_review`, validates the platform fee is below gross, calculates the instructor share, marks it available and writes an audit entry.
- Instructor payout RPC requires `auth.uid()`, validates destination details, locks available earning rows, reserves the available balance into a payout request and marks those earnings requested.
- Admin payout RPC locks the request and permits approval/rejection only from pending, and paid only from approved. Rejection releases reserved earnings; marking paid updates the reserved earnings and writes an audit entry. The admin API also requires explicit confirmation that the external transfer has already occurred before accepting `paid`.
- Actual bank/Mobile Money transfers are not integrated; payout settlement remains a manual external finance operation.

### Currency compatibility finding

The shared Paystack currency helper maps Ghana (`GH`) to GHS only; USD is supported in the helper for selected other merchant countries, not for GH. Therefore, if the live Paystack merchant country is GH, the published USD 66.75 `Web dev` course will be rejected by the checkout initializer with `UNSUPPORTED_PAYMENT_CURRENCY`. This is a known compatibility limitation, not evidence that the existing GHS Marketplace Paystack checkout is broken. No currency/provider settings were changed. A global currency/payment strategy needs a separate approved decision before implementation.

### Live database snapshot — 2026-12-10

| Academy record | Count |
|---|---:|
| Published courses | 2 |
| Enrolments | 1 active |
| Certificates | 1 |
| Lesson progress | 1 |
| Payment transactions | 0 |
| Instructor earnings | 0 |
| Instructor payout requests | 0 |
| Finance audit entries | 0 |
| Quiz attempts | 0 |
| Academy notifications | 3 |

The one active enrolment belongs to the free GHS 0.00 course; the USD 66.75 course has no enrolment. Thus zero payment transactions and zero instructor earnings are consistent with the current observed enrolment data. They do not establish that paid checkout is broken, nor do they prove a successful paid checkout. No paid Academy transaction or payout journey was available to validate end-to-end from the live data.

### Access-control observations

- RLS is enabled on all inspected `academy_*` tables.
- Student enrolments and lesson progress are scoped to the signed-in student; instructor course, review, payment, earnings and payout reads are scoped to course/instructor ownership; certificate reads are scoped to student or course instructor.
- `academy_finance_audit_log` has RLS enabled and no policies; no direct anon/authenticated table grants were found for it. The finance API uses the server-side admin client after platform-admin authorization.
- `academy_payment_transactions` has RLS enabled and only student/instructor SELECT policies. The table also has broad table-level anon/authenticated privileges including INSERT/UPDATE/DELETE, but no corresponding RLS write policies were found. Current RLS therefore denies those direct writes; this is a least-privilege grant-hardening item, not evidence of a successful unauthorized write. Do not change grants without a narrow reviewed migration and regression check.
- Academy notification updates remain subject to the previously documented cross-cutting notification-column grant review: the intended action is marking one's own notification read, not editing its content or recipient. This remains recorded in the Notifications and Support audit; no policy/grant was changed here.

### Verification classification

- **Source/code verified:** checkout initialization, Paystack callback verification, webhook verification, enrolment fulfilment RPC, earning trigger, instructor revenue/payout pages, admin reconciliation and payout routes/functions.
- **Database verified:** live records, RLS enablement/policies, direct grants and function definitions described above.
- **Owner-confirmed working:** Academy learning/course/certificate experience was previously confirmed by the owner; no new live paid-purchase test was performed in this audit.
- **Not yet proven end-to-end:** paid course purchase from a separate student account; Paystack callback and webhook reconciliation; paid transaction to instructor earning; fee reconciliation; instructor payout request; admin approval and manually completed external transfer.
- No production test charge, enrolment, payout or audit record was created.

### Outstanding acceptance and next steps

1. Decide and document the supported global course-currency/payment strategy before changing the current merchant-country currency rules. Do not silently enable another gateway or alter the existing Paystack Marketplace configuration.
2. After approval, run a controlled low-value paid Academy test with a supported currency and separate student account; verify callback/webhook idempotency and course access.
3. Verify the paid transaction creates one instructor earning, reconcile the platform fee, request a payout, and test admin approval/rejection. Mark paid only after the real external transfer.
4. Review and, if approved, narrow direct table grants on `academy_payment_transactions` while preserving the existing RLS read paths.
5. Resolve the already-recorded notification update-column privilege hardening as a shared platform change, not an Academy-only workaround.

**Conclusion:** the Academy learning foundation remains intact. Its paid-course and instructor-finance architecture is implemented in source, but the current live data contains no paid Academy transactions or earnings, so the commercial finance journey remains unproven by production records. No rebuild or production change is justified by this audit alone.

**Next audit area:** continue with the shared platform admin/financial operations and production-readiness review, keeping the existing Marketplace Paystack checkout and Academy learning module intact.


## Shared platform administration and production-readiness audit — 2026-12-10

**Audit scope:** Admin Centre route inventory and authorization; platform-owner identity alignment; financial audit trail and refund/payout controls; live admin/financial records; Render deployment, service configuration, environment-variable key presence, logs/metrics; CI and test baseline.

**Change boundary:** read-only repository, Render and live Supabase inspection. No application code, database rows, migrations, RLS policies, grants, secrets, roles, payment settings or Render service settings were changed.

### Admin Centre — implemented and verified in source

- Existing Admin Centre pages/routes are present for the dashboard, product moderation, vendor review, Marketplace refunds, vendor payouts, Work freelancer payouts, Academy finance, Work employer verification, support, platform users and financial audit logs.
- Shared `requirePlatformAdmin()` checks a valid Supabase session, the single configured platform-owner email identity, and a matching `profiles.role = 'admin'` record before privileged API routes use the service-role client.
- Middleware also protects `/admin` and `/api/admin` using the same single-owner email allowlist. The dashboard itself checks both the owner identity and database admin role.
- Live database comparison confirmed exactly one admin profile matching the configured platform-owner identity. Current profile role totals: 1 admin and 3 customer profiles. No identity mismatch was found; no role or allowlist change is indicated.
- The platform user directory at `/admin/users` is read-only: it lists accounts, email confirmation, status and sign-in history. It does not currently provide user-role changes or suspension actions. Do not treat it as a user-management console.
- A dedicated disputes console and consolidated cross-module reporting dashboard are not present in the inspected Admin Centre route inventory. Existing refunds and support pages remain separate operational tools.

### Financial audit trail — installed and protected

- Live Supabase migration ledger contains 28 entries; the latest entries include `platform_financial_audit_logs` and `marketplace_refund_audit_events`.
- Live triggers are installed for vendor payout requests, Work freelancer payout requests, vendor payout-method changes, Work freelancer payout-method changes, and Marketplace refund requests.
- `platform_audit_logs` has RLS enabled and no direct anon/authenticated table grants. Admin retrieval is server-side and gated by `requirePlatformAdmin()`.
- The audit page supports event filtering for vendor payouts, Work payouts, payout-destination changes and Marketplace refunds. Its event list is read-only.
- Current live `platform_audit_logs` row count is 0. This is consistent with the current live counts of 0 vendor payout requests, 0 Work freelancer payout requests and 0 Marketplace refund requests, and the previously observed 0 saved vendor payout destinations. It means the audit trail has no events to display yet; it does not mean the triggers or page are absent.
- Audit coverage is financial-event-focused. It is not a complete log of every administrator action or every platform user action.

### Refunds and payout operations — implemented, not end-to-end proven

- Marketplace refund admin route is Paystack-specific, checks the platform-admin gate, rechecks seller payout/settlement conflicts, claims a refund request before calling Paystack, uses a stable refund reference to avoid blind duplicate retries, and finalizes the refund through the database RPC. The database trigger records refund request/status/settlement-reconciliation events.
- Vendor and Work payout decisions require explicit confirmation that the external transfer has already happened before marking paid. Vendor payout updates use a conditional status update; Work and Academy payout decisions use their database finance functions.
- Academy payout details are masked in the admin response unless the request has been approved. The actual external bank/mobile-money transfer remains manual; the application does not send funds itself.
- Current live counts: Marketplace refund requests 0; vendor payout requests 0; Work freelancer payout requests 0; Academy instructor payout requests 0. No refund, payout approval, payout settlement or cross-module reconciliation was executed in this audit.
- The separate customer refund request journey and admin refund settlement remain acceptance-test items. The absence of a refund request is not evidence of a broken admin refund page.

### Production service and deployment

- Latest documentation commit `e0ecec2786122797d882daf65eb5042146e6836f` is confirmed **live** on Render (deployment `dep-dcde3cmtlv9c73ejt9cg`). The service started successfully and reported ready in the Render logs.
- Render service is active on the free plan, Frankfurt region, one instance, with automatic deploys from `main`.
- Render Health Check Path is currently blank. The repository contains `/api/health` for process-level health and `/api/health/supabase` for a database query check, but the Render service has not been configured to use a health-check path. The simple process endpoint does not prove Paystack, email or database health.
- Render service-level environment-variable key listing includes the existing Supabase and Paystack keys, including `PAYSTACK_SECRET_KEY` and `PAYSTACK_MERCHANT_COUNTRY`. It does not include `PAYSTACK_WEBHOOK_SECRET`, `RESEND_API_KEY` or `RESEND_FROM_EMAIL`. This check read key names only and did not expose secret values. Existing Paystack webhook compatibility and transactional-email limitations remain as previously recorded; no provider setting was changed.
- Render log query returned no application warning/error entries and no HTTP 5xx request entries in the available queried window. Render metrics returned no HTTP request/latency or CPU time-series points in that query, and only a single memory sample. This is insufficient to establish sustained uptime or performance.
- A direct web fetch of the health URLs was not available through the web inspection channel; therefore no independent external HTTP response is claimed from that attempt.

### Automated checks and test baseline

- `package.json` contains `test` (Vitest), `typecheck` and `build` scripts, plus a lint script.
- The CI workflow runs automated tests, TypeScript checking and a production build, and reports dependency advisories. Lint is not currently a CI step.
- The seven existing test files cover Paystack currency/webhook signatures, Flutterwave helper currency/webhook signatures, product downloads, setup and vendor review. Flutterwave test/helper presence does not mean Flutterwave is configured or active.
- GitHub Actions CI for commit `e0ecec2786122797d882daf65eb5042146e6836f` completed successfully (run 48604985916). This confirms the workflow's tests, typecheck and build passed for that commit; it does not replace live role-based acceptance tests.
- The Render build command is `npm install && npm run build`. A committed npm lockfile was not identified in the current repository baseline; reproducible dependency installation remains a hardening item.

### Classification and outstanding work

**Working / verified:** admin identity gates are aligned with the one live owner admin profile; existing Admin Centre route families are present; financial audit triggers and access restrictions are installed; latest CI passed; latest Render deployment is live.

**Implemented but not end-to-end tested:** customer refund submission through Paystack refund completion; vendor/Work/Academy payout requests through admin decision and actual external settlement; audit-event display after a real event; admin operational workflows across separate customer/vendor/employer/instructor accounts.

**Outstanding production-readiness items:**
1. Configure Render health-check path to `/api/health` after confirming the endpoint response in the live browser; separately monitor database/provider health rather than treating process health as full health.
2. Decide and configure the Paystack webhook signing-secret transition deliberately; do not rotate/remove the existing key until the deployed webhook verification path is confirmed.
3. Configure a verified sender/domain and approved transactional-email provider before claiming email alerts are active.
4. Add/confirm monitoring, alerting, backup and recovery procedures; current log/metrics evidence is not sufficient for an uptime claim.
5. Add a committed dependency lockfile and include lint in CI after verifying the current lint command is compatible with the installed Next.js version.
6. Execute controlled, separately-accounted role-based acceptance tests for refunds, payout, admin review, audit events and account boundaries. Do not create real charges or send real payouts without explicit approval.
7. Decide whether user-role administration, a disputes console and consolidated cross-module reporting are launch requirements; current user directory is read-only and should not be rebuilt.

**Conclusion:** The existing Admin Centre and financial audit foundations are present, the configured owner identity matches the live admin role, and the latest application deployment and CI run are successful. The most concrete production-readiness gaps are the unset Render health-check path, absent webhook signing-secret and transactional-email keys, limited observability evidence, missing lockfile, and unexecuted live financial acceptance journeys. No rebuild or production mutation is justified by this read-only audit alone.

**Next audit focus:** complete the remaining shared launch-hardening checks and consolidate the outstanding role-based acceptance checklist. Preserve the existing Marketplace Paystack checkout, Vendor Centre, Work, Academy learning and Business workflows.


## End-to-end integration review — Academy student journey — 2026-12-10

**Review purpose:** Follow the student course journey across catalogue, course details, free enrolment, paid checkout, lessons, lesson progress, assessments, completion notifications, certificate issue and instructor reporting. Preserve existing Academy learning and certificate presentation.

**Live evidence from Supabase:**
- Two published courses are currently present.
- `Build Websites and Apps with AI — Beginner to Practical Developer`: GHS 0.00, 1 lesson, 1 enrolment, 1 lesson-progress row, 0 published assessments.
- `Web dev`: USD 66.75, 0 lessons, 0 enrolments, 0 published assessments.
- Academy payment transactions: 0; instructor earnings: 0; instructor payout requests: 0.
- The live counts above are current at this audit time and supersede earlier assumed lesson counts. No course, enrolment, lesson, payment or certificate data was modified.

### Confirmed integration gap — published empty course can reach students

- The public Academy catalogue previously selected every course with `status = 'published'` without verifying that it had lessons.
- The course detail page showed a "preparing lessons" message when no lessons were available, but still displayed free-enrolment or paid-purchase actions.
- The paid checkout initializer validated published status, amount and Paystack currency, but did not check for lesson content before creating a payment transaction.
- The free-enrolment RLS policy checked that the course was published and free, but did not require at least one lesson.
- The instructor curriculum page already prevented initial publication from its UI when there were no lessons. However, it allowed the final lesson or its containing section to be deleted later. The database RLS policy allowed the instructor to manage their own lessons and sections and had no corresponding final-lesson guard.
- This explains how a published course can exist with zero lessons even though the initial publish button has a content check. It is a real readiness gap: a student could see or enrol in a course that has no learning content.

### Academy lifecycle dependency — do not patch in isolation

- The lesson-completion database trigger currently creates student/instructor notifications when all lesson-progress rows exist; it does not change the enrolment status to `completed`.
- The live enrolment status constraint allows `active`, `completed` and `cancelled`, but source and live function review did not find a normal student journey that changes an enrolment to `completed`.
- Lesson-progress RLS and quiz-attempt creation currently require an `active` enrolment. The certificate-issue function also requires an `active` enrolment.
- Therefore, automatically changing the enrolment to `completed` immediately after lessons finish could block later assessment attempts, lesson-progress changes, or certificate issuance. This PR deliberately does not change enrolment-status semantics. A coordinated lifecycle design and regression tests are required before changing this state model.
- Certificate issuance separately checks that all lessons are complete and all published quizzes have a passed attempt. The current live courses have no published assessments, so the present free course's certificate eligibility is lesson-based.

### Focused correction prepared — pull request #55

- Branch: `fix/academy-empty-course-protection`.
- PR: https://github.com/apostle24/nbjcreative-hub/pull/55
- Changes proposed:
  1. Add a secure database readiness function for a course's lesson content and a batched readiness query for published catalogue courses.
  2. Hide published courses with zero lessons from the public catalogue.
  3. Disable free enrolment and paid purchase on a direct course page when the course has no lessons.
  4. Recheck lesson availability on the server before creating any paid Academy payment transaction.
  5. Protect publication and last-lesson deletion with database triggers; protect direct free enrolment with an RLS readiness condition.
  6. Add a unit test for the readiness helper.
- Current PR head `4bf6c1427973e62d397d62c8489470daa1963ad1` completed GitHub Actions CI run 48613225831 successfully: dependency install, automated tests, TypeScript check and production build all passed. This is source/CI verification, not a live database migration or authenticated browser journey.
- The SQL migration `0096_academy_course_readiness_guards.sql` is part of the PR and has **not** been applied to the live Supabase project. The PR remains a draft and has not been merged or deployed. Application code calls the new database functions, so the migration must be reviewed and applied before the app code is merged/deployed.
- The existing Marketplace Paystack checkout and existing Academy learning/certificate UI are not changed by this proposal.

### End-to-end verification status and acceptance gates

The repository CI currently covers unit tests, TypeScript and production build; it does not run authenticated browser journeys across multiple roles. Passing CI is necessary but is not proof that a customer, student, vendor, employer or instructor can complete every real workflow.

| Journey | Current evidence | Required end-to-end acceptance |
|---|---|---|
| Academy student | Source and live schema reviewed; one free enrolment and one progress row; no paid Academy transaction | Separate student account: catalogue → course → free/paid enrolment → lesson access → progress → assessment (if published) → certificate → public certificate verification |
| Academy instructor/finance | Checkout, earning, reconciliation and payout source verified; zero live earnings/payout requests | Instructor account: create course → add content → publish → student enrolment → one earning → admin reconciliation → payout request → admin review and manual external settlement |
| Marketplace customer | Owner previously confirmed Paystack checkout, payment and receipt worked; preserve this verified flow | Regression check product listing → cart → Paystack payment → order confirmation → digital/physical/service entitlement and delivery |
| Vendor | Seller ownership, order filtering, fulfillment and payout controls source-reviewed; no payout destination/request in live data | Separate vendor account: publish product → receive paid order → fulfill physical or online service → customer receives/accepts delivery → earnings → payout request and admin review |
| NBJ Work | Source and access controls reviewed; live 1 published job, 3 applications, 1 offered engagement, 1 planned milestone, 0 milestone payments/earnings/payouts | Employer and candidate accounts: job → application → review → offer → accept → Paystack milestone funding → submission → approval/revision → earning → payout |
| NBJ Business | Source and access controls reviewed; 2 public workspaces, 0 live opportunities/responses/connections in the snapshot | Two separate business workspaces: publish opportunity → public discovery → response → owner review/notification → connection request → accept/decline |
| Notifications/support | In-app aggregation and ticket/reply routes source-reviewed; support alerts remain limited | Trigger each event from its source journey and confirm the intended recipient sees the correct notification or support reply without cross-account leakage |

**Safety boundary:** Do not run real payment charges, create test customer/vendor/employer/instructor data in production, transfer money, change payment providers, alter live course content or apply database migrations without a safe test account/environment and explicit operational approval.

**Current classification:** The empty-course enrolment gap is confirmed and a focused, isolated correction is under CI review. The Academy completion-status lifecycle needs coordinated design. Marketplace Paystack remains owner-confirmed working and is not being rebuilt. Work, Vendor payouts, Academy paid finance and Business cross-account journeys are implemented in source but remain unproven end-to-end by current live records.

**Next action:** Complete CI on PR #55, review the migration separately, then perform controlled role-based acceptance testing in a safe test environment. Continue module-by-module integration review without reopening or rebuilding already working features.


## Academy readiness PR migration review — 2026-12-10

**Review scope:** Static review of all seven files in draft PR #55, with particular attention to the database migration, privilege boundaries, course-readiness checks, and the rollout dependency.

- PR #55 (`Protect Academy enrolment from empty courses`) remains open and draft. Its current head is `4bf6c1427973e62d397d62c8489470daa1963ad1`; GitHub reports the branch as mergeable with a clean merge state.
- The current head's CI run `48613225831` completed successfully. The workflow covers dependency installation, automated tests, TypeScript checking and production build.
- The readiness RPCs return only boolean readiness/course IDs for published courses (or the signed-in instructor's own course in the single-course check). The migration uses schema-qualified objects and an empty `search_path` for its SECURITY DEFINER functions.
- The free-enrolment policy calls the readiness function. The paid checkout route independently counts lessons server-side before creating a payment transaction. Database triggers protect publication and prevent deleting the final lesson from a published or enrolled course.
- Static review did not identify a clear cross-account data exposure in the readiness functions. This is not a substitute for executing the migration and testing its RLS/trigger behavior against a disposable database.
- The new unit test covers the lesson-count helper only. It does not exercise PostgreSQL policy behavior, trigger execution, cascade deletion, or concurrent lesson deletion/publication. Those remain required migration/integration acceptance checks.
- Migration `0096_academy_course_readiness_guards.sql` remains unapplied. PR #55 remains draft and has not been merged or deployed. Do not deploy the application changes before the migration is applied in the agreed safe environment.
- No production data, migration ledger, RLS policy, payment setting, Academy content, Marketplace checkout, or Render service configuration was changed during this review.

**Classification:** Static migration review completed; CI passed; database-level behavior and authenticated student/instructor acceptance remain unverified. The correction is prepared but not released.

**Next action:** Validate the migration in a disposable/staging Supabase project, including empty-course publication, free-enrolment denial, paid-checkout denial, final-lesson deletion (including section cascade), and concurrent changes. Then complete role-based Academy acceptance before considering production rollout. Continue the agreed Work/Vendor/Business acceptance review without rebuilding existing features.


### Staging availability check — 2026-12-10

- Supabase account currently lists one project, `nbjcreative-hub`; no separate staging project or development branch exists.
- The live project has no Supabase development branches. No branch/project was created because branch creation can incur additional usage cost and requires a separate cost review/approval.
- PR #55's two readiness RPCs are SECURITY DEFINER functions in the exposed `public` schema and intentionally grant execution to `anon` so the public catalogue/course page can check whether a published course has lessons. The returned data is limited to readiness booleans/course IDs, but this public callable surface must be explicitly tested with the anon role and reviewed with Supabase security advisors before rollout. Do not treat the current static review as final security approval.
- No staging database is currently available to validate the migration's PostgreSQL triggers, RLS behavior, or concurrency. The live production database remains untouched.

**Next required decision:** authorize a safe staging environment (and any quoted cost) before the Academy migration can be exercised. Until then, PR #55 stays draft and unreleased.


## Academy readiness migration — isolated database validation and correction — 2026-12-10

**Authorization and environment**
- User authorized proceeding with a safe validation environment after the Supabase development-branch quote of $0.01344/hour.
- Supabase development branches are unavailable on the current plan (branching requires Pro or above). No branch was created.
- Supabase quoted a separate project at $0/month. A separate project, `nbjcreative-hub-academy-validation`, was created in `eu-west-1` (project ref `xuhqtnubspmferixuzxh`). It contains no production data. A minimal Academy schema fixture was created solely to validate the migration logic.
- The production project `bawlacbsqcbylisjvmwp` was not changed. No live migrations, tables, policies, course rows, enrolments, payments, secrets, or settings were modified.

**Defect found by real database testing**
- The first migration test showed that direct deletion of the final lesson was blocked, but deleting its containing section could cascade-delete the lessons and bypass the lesson-level trigger. This was a real defect in the first PR draft.
- Cause: during a cascading delete, the parent section row is no longer visible when the child lesson trigger attempts to look up the course through that section.
- Correction added a BEFORE DELETE guard on `academy_sections`. It locks the course row, counts course and section lessons, checks active/completed enrolments, and blocks deletion when the section contains the final lessons of a published or enrolled course.
- The guard still allows deleting a section when another lesson remains in another section.

**Security hardening**
- Supabase security checks initially flagged the two public SECURITY DEFINER readiness RPCs and three trigger functions.
- Trigger-only SECURITY DEFINER functions now revoke EXECUTE from PUBLIC, anon and authenticated.
- Readiness SECURITY DEFINER logic was moved to the non-exposed `private` schema. The public RPC endpoints are SECURITY INVOKER wrappers with explicit grants to anon/authenticated; private internal functions have fixed empty search paths and explicit execute grants.
- Re-running Supabase security checks on the validation project returned no SECURITY DEFINER execution warnings. Two informational RLS/no-policy findings remain on fixture-only lesson/section tables because the minimal fixture did not recreate their full production read policies. This is not a finding about the production schema.

**Isolated database verification**
- Empty-course publication rejected by the database trigger.
- Deleting the final lesson directly from a published course rejected.
- Deleting the final lesson section with cascading lessons from a published course rejected.
- Deleting the final lesson section from an enrolled draft course rejected.
- Deleting one of multiple lessons allowed.
- Deleting a section while another section retains a lesson allowed.
- Free enrolment succeeded for a populated published course under the authenticated role.
- Free enrolment was rejected by RLS for a legacy published empty course.
- Anonymous readiness calls returned only published course IDs and lesson-readiness booleans; draft course IDs were omitted.
- The exact updated PR migration was applied successfully to the isolated validation project. This validates the DDL against a representative fixture, not against a full production schema clone. Concurrent transaction stress testing and authenticated browser journeys remain outstanding.

**Current PR and CI**
- PR #55 remains open and draft: https://github.com/apostle24/nbjcreative-hub/pull/55
- Latest PR head: `608a886537094797d7a66468003686c0a095867b`.
- Latest CI run `48616349208`: automated tests, TypeScript check and dependency install completed successfully; production build was still running at the last check. Do not label CI fully passed until the run completes successfully.
- The application code and migration remain unmerged and undeployed. The migration has been applied only to the separate validation project.
- Marketplace Paystack checkout and existing Academy lessons/certificate UI remain untouched.

**Classification**
- **Fixed in draft PR:** final-section cascade bypass; direct trigger-function execution exposure; public SECURITY DEFINER readiness endpoints.
- **Verified in isolated database:** publication, lesson deletion, section cascade, free-enrolment RLS and anonymous readiness checks listed above.
- **Still outstanding:** full production-schema compatibility review; concurrent delete/publication stress test; CI final result; separate-account browser journey; production migration approval and rollout.
- **Deployment:** no application code or database migration deployed to production.

**Next action:** wait for PR #55 CI to finish, review the final migration against production schema/grants, then continue the agreed Work, Vendor and Business role-based acceptance review. Do not merge/deploy PR #55 or apply its migration to production until the migration and rollout are explicitly approved.


### CI completion addendum — 2026-12-10

- Follow-up check confirms PR #55 head `608a886537094797d7a66468003686c0a095867b` completed CI run `48616349208` successfully.
- Dependency installation, automated tests, TypeScript checking and production build all completed successfully.
- This closes the CI-pending item above. It does not change the remaining database concurrency, full-schema, authenticated browser acceptance or production rollout gates.
- PR #55 remains draft, unmerged and undeployed; its migration remains applied only in the separate validation project.


## NBJ Work integration review and milestone retry correction — 2026-12-10

**Review scope**
- Read-only review of the live Work schema, status counts, RLS policies, storage policies, constraints, key lifecycle RPC definitions and application routes for employer application review, candidate offer response, engagement creation, milestone payment, Paystack verification/webhook, milestone submission/review, messaging and freelancer payouts.
- No production rows, payment records, payout destinations, migration ledger, RLS policies, storage objects, provider settings or secrets were changed.

**Live database snapshot (current at review time)**
- Job posts: 1 published.
- Applications: 3 total — 1 accepted, 2 submitted.
- Engagements: 1 offered.
- Engagement milestones: 1 planned.
- Milestone payments: 0.
- Freelancer earnings: 0.
- Freelancer payout methods: 0.
- Freelancer payout requests: 0.
- Work conversations/messages: 0.
- The current live engagement is `offered`, not accepted. The candidate must accept it before the milestone can be funded. Earlier snapshots are not a substitute for this live state.

**Source and database controls verified**
- Job applications: applicants can submit only to published, unexpired jobs owned by a different account; duplicate applications are constrained by a unique (job, applicant) key. Employer review checks employer ownership, allowed state transitions and uses a compare-and-set status update.
- Engagement offer: route validates application ownership/status, currency, milestone totals and milestone count; the database enforces one engagement per application and unique milestone sequence. If milestone insertion fails, route attempts to remove the newly created engagement.
- Candidate offer response: only the assigned applicant can accept/decline; update is conditional on the offered state.
- Milestone funding: only the hiring employer can initiate; engagement must be accepted; milestone order is enforced; amount/currency are taken from stored records; Paystack currency is checked; duplicate payment per milestone is constrained; checkout references and Paystack transaction IDs are unique.
- Paystack verification and webhook: both independently verify the transaction with Paystack and call the same service-role-only fulfillment RPC. The RPC checks the exact reference, amount and currency and binds a transaction ID idempotently. The webhook signature is validated before processing.
- Candidate submission: assigned candidate only; accepted engagement; paid milestone required; allowed milestone states are conditional; submission note and HTTPS URL are validated.
- Employer milestone approval: authenticated employer session calls the RPC; RPC independently checks `auth.uid()`, employer ownership, accepted engagement, submitted state and matching paid payment. Earning creation is unique per milestone/payment; engagement moves to completed only when all milestones are approved.
- Revision requests: employer ownership and submitted state are checked; update is conditional and revision note is length-limited.
- Messaging: route checks the applicant/employer relationship and rejects same-account messaging; conversation is unique per application; message rows enforce distinct sender/recipient and body length. RLS limits reads to the applicant or employer owner. Notifications are attempted after sending.
- Candidate files: private bucket; owner upload/read/delete policies and a separate employer read policy tied to the employer-owned job application and exact resume storage path.
- Employer verification evidence: private bucket; owner upload and owner/admin read policies.
- Payout methods and payout request tables have RLS enabled with no direct anon/authenticated table policies/grants in the prior privilege audit; APIs use authenticated identity and server-side admin client. Freelancer-facing API masks destination references.
- Payout request RPC requires the signed-in freelancer, matching payout currency, an existing payout method, available earnings and no pending/approved duplicate request; it locks the profile row and reserves earnings. Admin review route requires the platform-admin gate. The payout review RPC is executable only by service_role; the route supplies the authenticated admin identity after the server-side owner-email and profile-role checks. Marking paid requires explicit confirmation that the external transfer happened.
- Manual bank/mobile-money settlement only; no automated transfer integration is claimed.

**Defect found and correction prepared**
- The milestone checkout route used immutable `created_at` as the stale-attempt retry guard. Concurrent retries after the two-minute wait could both match the same pending payment row and race while replacing the Paystack reference and inserting the single checkout-session row.
- A separate draft PR #56 was opened: https://github.com/apostle24/nbjcreative-hub/pull/56
- Branch: `fix/work-milestone-retry-claim`; head `b4dcafa7476e105ef72c1867ad516e99b2bfeb4a`.
- The route now uses `updated_at` for the retry age and includes `updated_at < cutoff` in the conditional update while setting `updated_at` to the new attempt time. This is a database compare-and-set claim so only one concurrent retry should claim a stale row.
- Added a pure retry-window helper and unit tests for the two-minute boundary and invalid timestamps.
- PR #56 is draft, unmerged and undeployed. CI had not yet appeared when checked. No production payment was initiated; no migration is required.

**Outstanding end-to-end acceptance**
- No real Work payment, earning, payout, or messaging journey has yet been exercised in a safe multi-account browser test.
- Need separate employer and candidate accounts in a disposable Work test environment to prove: job publication → application → employer review → offer → candidate acceptance → Paystack test milestone funding → submission → approval/revision → earning → payout request → admin review/manual settlement.
- Also verify both directions of messaging, notification recipient accuracy, cross-account denial, duplicate/parallel checkout behavior and webhook/return idempotency.
- Do not use live funds or make a manual transfer for acceptance testing without explicit approval.

**Classification**
- **Working by source/database review:** application and engagement ownership checks, milestone state/payment checks, Paystack verification paths, messaging participant checks, private candidate/employer file access and payout reservation/review gates.
- **Defect correction prepared:** concurrent stale milestone checkout retry claim (PR #56).
- **Still outstanding:** CI for PR #56; disposable database concurrency test; authenticated two-account browser acceptance; real lifecycle evidence for milestone payment, earnings, payouts and messages.
- **Deployment:** no Work application change or production database change deployed.

**Next action:** complete PR #56 CI and a safe concurrency test, then proceed with the agreed Vendor Centre and Business acceptance review. Keep Marketplace checkout and the existing Academy learning UI unchanged.


## Vendor Centre fulfilment and payout integration review — 2026-12-10

**Review scope**
- Read-only review of live vendor/order/fulfilment/payout records, vendor and customer order pages, vendor deliverable upload/download routes, payout APIs, customer service acceptance flow, relevant RLS/storage policies and database RPC definitions.
- Marketplace Paystack checkout was not rebuilt, modified, reconfigured or re-tested. The user-confirmed working checkout remains preserved.
- No production orders, payment records, vendor data, payout destinations, storage files, migrations, RLS policies, provider settings or secrets were changed.

**Live data snapshot**
- Approved vendor profiles: 2.
- Orders: 14 total — 1 paid, 13 pending.
- Order items: 21 total — 11 vendor-attributed, 10 without a vendor attribution. The 10 unattributed items are pending; no paid item is missing vendor attribution.
- Vendor-attributed paid items: 2 across 1 paid order (one digital item and one online-service item).
- The paid online-service item is still `not_started`; no service deliverables have been uploaded.
- All 21 items currently show `item_fulfillment_status = unfulfilled`; this field is not the fulfillment mechanism for digital or online-service products.
- Service-deliverable rows: 0.
- Vendor payout methods: 0.
- Vendor payout requests: 0.
- This is evidence that the payment/order record exists, not evidence that seller fulfilment or payout has been exercised.

**Source/database controls verified**
- Vendor order list uses the authenticated owner's approved vendor profile and `get_vendor_orders()`, which scopes order items by purchase-time `vendor_id` and approved vendor ownership.
- Physical fulfilment RPC locks the item and order, checks seller ownership and paid status, rejects non-physical items and backward status transitions, requires tracking information before `shipped`, and recalculates mixed-order fulfillment state.
- Online-service fulfilment RPC locks the item and order, checks approved vendor ownership and paid status, requires valid transitions (`not_started`/`revision_requested` → `in_progress` → `submitted`), and requires a delivery note before submission.
- Vendor deliverable upload route checks signed-in approved vendor, item/vendor ownership, online-service type, paid order and `in_progress` state; limits each file to 50 MB and 10 files per order item; stores in the private `service-deliverables` bucket and removes the uploaded object if metadata insertion fails.
- Customer order API only attaches service-deliverable metadata to the customer's own paid/refunded order and service items in submitted/completed/refunded states. Download route independently checks the signed-in customer owns the paid order and that the service is submitted/completed before issuing a 60-second signed URL.
- Customer service response RPC checks `auth.uid()` owns the order, requires a paid online-service item and submitted state, then permits either revision request (with a note) or completion. Completion recomputes overall mixed-order fulfilment.
- Vendor payout details API requires an approved vendor and masks destination references in responses. Payout requests snapshot payout details so later method changes do not rewrite an existing request.
- Vendor earnings RPC derives gross sales from paid vendor-attributed order items and subtracts pending/approved/paid payout requests from available balance. Payout request RPC locks the vendor row, validates destination/currency and available balance, then records the request. Admin payout API uses the platform-admin guard and compare-and-set status update; marking paid requires explicit confirmation that an external transfer has already happened.
- Vendor payout remains a manual external settlement process; no automated bank/mobile-money transfer is claimed.
- Candidate/employer and service-deliverable buckets remain private. Vendor/customer routes and storage policies restrict access to the owning vendor, customer, or authorised employer as appropriate.

**Classification**
- **Working by source/database review:** vendor order attribution, physical/service fulfilment state guards, private service file delivery path, customer revision/completion path, payout balance reservation and admin manual settlement gate.
- **Still outstanding:** actual vendor/customer two-account browser acceptance for a paid physical shipment and customer receipt; paid online-service start → file upload → submit → customer download → revision → resubmit → customer completion; vendor earnings → payout destination → payout request → admin review/manual transfer; notification delivery and cross-account denial tests.
- **Deployment:** no Vendor Centre or Marketplace application/database changes deployed.

**Next action:** continue with the agreed Business workspace/opportunity/connection integration review. Preserve Marketplace Paystack and existing vendor publishing flows.


## NBJ Business workspace, enquiry and growth integration review — 2026-12-10

**Review scope**
- Read-only review of current Business workspace, team, invitation, enquiry, finance, opportunity and connection data; RLS policies; workspace authorization helpers; enquiry submission/rate-limit functions; opportunity/connection notification triggers; and API/page flows for enquiries, team invitations, opportunities and connections.
- No production workspaces, members, invitations, enquiries, finance records, opportunities, connections, notifications, policies, functions, migrations, secrets or deployment settings were changed.

**Live database snapshot**
- Business workspaces: 2 active; 2 owner memberships.
- Customer enquiries: 7 total — 6 new, 1 in progress.
- Enquiry email notification state: 6 skipped, 1 pending. No rows currently show `sent` in the observed snapshot. This is not proof of email delivery; the current API intentionally records skipped/failed states when mail configuration or delivery is unavailable.
- Team invitations: 0.
- Budgets: 0.
- Business financial transactions: 0.
- Opportunities: 0.
- Opportunity responses: 0.
- Connections: 0.
- The current database therefore supports a meaningful enquiry inbox test, but has no live opportunity, response, connection or team-invitation records to prove those journeys end-to-end.

**Controls verified**
- Public enquiry API validates fields, includes a honeypot, hashes the client IP for rate limiting, calls a service-role-only 5-per-15-minute rate-limit RPC, then calls a service-role-only submission RPC that independently checks active/public workspace and persists the enquiry.
- Enquiry status updates require an authenticated workspace manager via `can_manage_business_workspace`.
- Enquiry inbox RLS limits reads to workspace managers. Public enquiry insert is not directly exposed by table policy; the server API/RPC owns submission.
- Workspace authorization helper recognises owner/admin/manager roles; member-read helper is separate. Workspace overview RPC checks authenticated user, manager permission and active workspace before returning workspace-specific published offerings, enquiry totals, paid/pending orders and sales by currency.
- Team API requires owner/admin for invitations and prevents admins from appointing another admin. Invitation acceptance binds the signed-in email to the pending invitation, checks expiry, upserts membership, then marks the invitation accepted. Pending invitation uniqueness is enforced per workspace and normalized email. Invite emails depend on configured Supabase Auth SMTP/Resend; in-app notification is the fallback.
- Opportunity RLS restricts create/update/delete to workspace managers; public browse requires published, unexpired opportunities belonging to active public workspaces. Respondents can respond only to published/unexpired opportunities outside their own workspace; a unique (opportunity, respondent user) index prevents duplicate responses.
- Opportunity/connection notification triggers exist and notify the relevant workspace owner and admin/manager recipients on new responses/connection requests and outcomes.
- Connection RLS permits managers to request a connection to another active public workspace; only target-side managers can accept/decline and requester-side managers can cancel. A unique unordered workspace-pair index prevents reverse-direction duplicate connection rows.
- Business finance tables are workspace-scoped: managers can create/update; members can read. No current budgets or finance transactions exist to verify the workflow.

**Outstanding context-selection issue**
- Some Business pages and the team API select an owned workspace or silently fall back to the earliest membership. In a multi-workspace account, different pages may therefore select different workspaces or select a membership with a role that does not grant the requested action.
- The live snapshot has only two owner memberships and no user with multiple workspace memberships, so this does not currently affect observed users. It remains a multi-workspace readiness gap; a shared explicit active-workspace selector/context should be implemented before multi-workspace memberships are enabled or relied upon. Do not silently change current workspace data.

**Classification**
- **Working by source/database review:** workspace-scoped enquiry submission/rate limiting/status management, role-based team invite controls, public opportunity visibility and response rules, connection acceptance/cancellation rules, and notification triggers.
- **Still outstanding:** two-workspace user acceptance for team invitation/role enforcement; public enquiry → email/in-app delivery → owner response; opportunity publication → external response → owner review → notification; connection request → accept/decline/cancel → notifications; finance transaction/budget create/read/update; explicit multi-workspace selection consistency.
- **Deployment:** no Business application or production database change deployed.

**Next action:** complete the remaining safe role-based acceptance plan for Work, Vendor and Business using separate test identities. Do not create test opportunities, memberships, transactions, customer enquiries or connections in production merely to simulate acceptance.


### Work milestone retry PR CI completion — 2026-12-10

- PR #56 head `b4dcafa7476e105ef72c1867ad516e99b2bfeb4a` completed CI run `48617435356` successfully.
- Dependency installation, automated tests, TypeScript checking and production build all passed.
- PR #56 remains open and draft; no merge or deployment occurred.
- The retry-window unit tests passed. The actual concurrent database compare-and-set behavior still needs a disposable Work schema integration test and is not yet marked end-to-end verified.


## Isolated role-based acceptance environment and multi-module validation — 2026-12-10

**Environment prepared**
- Dedicated validation project: `nbjcreative-hub-academy-validation`, Supabase project ref `xuhqtnubspmferixuzxh`, separate from production `bawlacbsqcbylisjvmwp`.
- Direct SQL identity checks confirmed the validation database is separate, initially had only the minimal Academy fixture and zero Auth users, and did not contain production Marketplace/Work/Business records. An earlier table-listing response appeared to show production-like rows; that response was treated as inconsistent and not trusted. Direct project-specific SQL checks were used before any writes.
- Replayed the repository's relevant Marketplace/Vendor, Work and Business migrations into the validation project. Academy migrations outside the existing minimal Academy readiness fixture were intentionally not replayed. Production's public-business-discovery policy was found in the live policy set but its source migration was absent from the repository; migration 0102 now idempotently restores the same policy for fresh environments.
- Validation database currently has 51 public tables, all 51 with RLS enabled. Eight synthetic Auth identities were created with `.invalid` email addresses and no usable password credentials. They are SQL-only role identities, not browser-login accounts.
- Validation-only security hardening mirrored production's trigger-only function grants and explicit function search paths. No production setting or grant was changed. The security advisor still reports intentionally callable public/authenticated SECURITY DEFINER RPCs and disabled leaked-password protection; these are not silently treated as resolved or blindly revoked.

**NBJ Work database/RLS/RPC acceptance**
- Synthetic employer created a draft job and published it using the permitted owner update transition.
- A separate candidate submitted an application. Employer and candidate could read the application; an unrelated identity saw zero rows.
- Synthetic engagement and milestone were advanced through accepted, paid, submitted and approved states using the relevant database functions and test-only transaction identifiers. No Paystack API call or charge occurred.
- Milestone approval created the expected freelancer earning.
- Found two production RPC defects: `request_work_freelancer_payout` used ambiguous unqualified `currency`/`amount` columns despite same-named output variables; `review_work_freelancer_payout` used ambiguous unqualified `status` in earnings updates.
- Fixed in draft PR #57: https://github.com/apostle24/nbjcreative-hub/pull/57 (migrations 0097 and 0098). Validation passed: payout request reserved earnings; rejection released earnings; a second request and admin approval succeeded; attempting to mark it paid without external-transfer confirmation was rejected and left it approved/reserved.
- PR #57 CI run `48621078094` passed dependency installation, automated tests, TypeScript check and production build.
- PR #56 concurrent stale milestone checkout retry correction remains draft; CI run `48617435356` passed. Actual concurrent database retry stress test and browser/API acceptance remain outstanding.

**Marketplace / Vendor Centre database/RLS/RPC acceptance**
- Existing Marketplace checkout UI and Paystack configuration were not changed.
- Synthetic customer created an online-service order through `create_pending_order`; a service-role-only fulfillment RPC was given test-only verified-payment data. No Paystack API call or real charge occurred.
- Vendor moved service to `in_progress` and `submitted`. Customer revision request initially failed due ambiguous `service_revision_count` output variable/column. Fixed in draft PR #58, migration 0099. After applying it in validation, revision count incremented, vendor resumed and resubmitted, and customer completion set the service and order to completed/fulfilled.
- PR #58 CI run `48621506352` passed dependency installation, automated tests, TypeScript check and production build.
- Synthetic physical-product order reserved stock correctly. Initial post-payment fulfillment failed due ambiguous `order_id` output variable/stock-reservation column. Fixed in draft PR #59, migration 0100. After applying it in validation, the same test-only fulfillment reference succeeded; vendor advanced the item through processing → shipped (tracking required) → delivered. Final test state: paid order, delivered item, fulfilled order.
- PR #59 CI run `48621881376` passed dependency installation, automated tests, TypeScript check and production build.
- Synthetic vendor earnings showed GHS 80 gross, GHS 50 reserved and GHS 30 available after a GHS 50 test payout request. No external transfer was made.
- Actual private service-deliverable file upload, signed-download HTTP flow, physical customer receipt/confirmation, and vendor payout admin review remain outstanding.

**NBJ Business database/RLS/RPC acceptance**
- Two synthetic business owners created separate active/public workspaces; owner memberships were created.
- Workspace A published a synthetic opportunity; workspace B responded. Owner A and respondent B could read the response; an unrelated user saw zero rows.
- Found production permission gap: the opportunity and connection pages use authenticated Supabase `.update()`, but production granted no UPDATE table privilege on `business_opportunity_responses` or `business_connections`, despite matching RLS UPDATE policies. Fixed in draft PR #60, migration 0101, granting UPDATE only to authenticated users; existing RLS policies continue to govern rows and transitions.
- Found the public active workspace SELECT policy in production but not in the repository migration replay. Migration 0102 idempotently restores the exact existing policy for fresh environments.
- After applying 0101/0102 in validation, owner A accepted the response, workspace A requested a connection and workspace B accepted it. Notifications were created for the correct recipients. Reverse-direction duplicate connection insertion was rejected by the unique workspace-pair constraint.
- Anonymous public opportunity discovery returned the published opportunity/business. Enquiry rate limit allowed five requests and blocked the sixth; a synthetic public enquiry was created and the owner successfully changed its status.
- PR #60: https://github.com/apostle24/nbjcreative-hub/pull/60. CI run `48622762912` was in progress at the last check.
- Business team invitation acceptance/email delivery, finance budget/transaction workflows, explicit multi-workspace selector consistency and email delivery remain outstanding.

**PR and deployment status**
- PR #55 Academy empty-course protection: draft, unmerged, undeployed; prior CI passed; validation project only.
- PR #56 Work stale checkout retry claim: draft, unmerged, undeployed; CI passed.
- PR #57 Work payout request/review RPC fixes: draft, unmerged, undeployed; CI passed.
- PR #58 Vendor service revision RPC fix: draft, unmerged, undeployed; CI passed.
- PR #59 Marketplace physical stock reservation fulfillment fix: draft, unmerged, undeployed; CI passed.
- PR #60 Business growth UPDATE grants and public workspace discovery policy: draft, unmerged, undeployed; CI in progress at last check.
- No production database migration, grant, policy, order, payment, payout destination, customer record, provider setting or secret was changed. No application change was deployed.

**Acceptance limits and next sequence**
- These are isolated database/RLS/RPC acceptance tests with synthetic SQL role identities. They do not constitute authenticated browser/API end-to-end testing because no separate validation app deployment and usable test login sessions have been provisioned.
- Next: finish PR #60 CI; complete Vendor private file upload/download, physical customer receipt and payout review tests; complete Business team invitation and finance tests; then provision an isolated app/auth test surface for full browser/API journeys.
- Keep Marketplace Paystack checkout and the working Academy learning experience unchanged.


### Business growth update migration CI completion — 2026-12-10

- PR #60 CI run `48622762912` completed successfully: dependency installation, automated tests, TypeScript check and production build passed.
- PR #60 remains open and draft; no merge or deployment occurred.
- The latest completion-register documentation commit is `a4958f5c703a66065a96e7d74bfbb08e3d4ad165`; its Render documentation-only deployment was `dep-dcdfe5fb9u1s73b19jp0`, still `build_in_progress` at the last status check. Do not treat this as an application release.


## Vendor and Business isolated acceptance follow-up — 2026-12-10

**Validation environment**
- All new test records below were created only in the separate validation project `xuhqtnubspmferixuzxh`. Production project `bawlacbsqcbylisjvmwp` was not modified.
- Test identities remain synthetic `.invalid` SQL-only identities without usable password credentials. These checks are not authenticated browser/API end-to-end tests.

**Vendor Centre follow-up**
- Confirmed the validation project's `service-deliverables` bucket exists, is private, has a 50 MiB limit and restricts allowed MIME types.
- Inspected the vendor upload and customer download route source: upload uses the private bucket and records metadata only after upload; the customer download route independently checks customer ownership and paid order state before issuing a 60-second signed URL.
- Actual file upload, object existence, signed URL generation and customer download were not executed because this environment does not currently provide a connected Storage object upload/download action or usable authenticated test session. This remains unverified.
- A synthetic GHS 50 vendor payout request was advanced from pending to approved in validation and records the synthetic platform administrator as reviewer. It remains approved, not paid. No external transfer was made. The admin PATCH route source was checked: it uses platform-admin authorization, compare-and-set status updates, requires approval before paid, and requires explicit external-transfer confirmation before marking paid.
- **Physical customer receipt confirmation is not implemented in the inspected order journey.** The customer order API selects delivery status/tracking and `delivered_at`; the customer order page displays these values but contains no receipt-confirmation action. The `order_items` schema has no customer-received timestamp/actor field and no customer receipt RPC was found. Vendor marking an item delivered is therefore not equivalent to customer confirming receipt. This is a concrete feature gap to scope and implement additively before calling the physical delivery journey complete.
- Do not change the existing Marketplace checkout or Paystack configuration while addressing this gap.

**NBJ Business follow-up**
- Created and accepted two synthetic invitations in validation, matching the signed-in test user's exact email, expiry and pending status. The acceptance sequence created membership in two separate workspaces, with the invited roles `member` and `manager`.
- Created a synthetic GHS 500 monthly budget, recorded a GHS 75 expense, then voided the test transaction. The void action retained the record and timestamped it as voided.
- The synthetic member now belongs to two workspaces in the database. This confirms membership data can represent multi-workspace membership; it does not prove that every Business page uses a consistent active-workspace selector. UI/context consistency remains outstanding.
- These are database-level state transition tests. The invitation API's signed-in email matching, owner/admin invitation creation, browser session flow, role-based RLS reads/writes and finance UI actions still need authenticated API/browser verification. No real invitation email was sent.

**Updated acceptance classification**
- **Passed in isolated database:** vendor payout pending → approved with reviewer attribution; business invitation pending → accepted with matching synthetic identity; multi-workspace membership rows; budget create; finance transaction create → voided.
- **Confirmed configuration/source only:** private service-deliverables bucket settings and route-level ownership/paid-order checks.
- **Not yet verified:** actual private object upload/download and signed URL; physical customer receipt confirmation (feature absent in inspected implementation); payout admin route over authenticated HTTP; real two-account browser journeys; notification/email delivery; consistent multi-workspace UI selection.
- **Production/deployment:** no production database or application changes; no real payment, refund, payout transfer or email; no PR merged and no application release.

**Next sequence**
1. Scope an additive physical-order customer receipt confirmation flow (customer-owned paid physical item, delivered-only transition, audit timestamp/actor, idempotent response, mixed-order recalculation, customer UI/API and tests).
2. Provision a safe authenticated validation app/test login surface and complete the private deliverable upload/download and admin payout HTTP journeys.
3. Continue Business UI/API multi-workspace selector consistency checks and authenticated finance/invitation flows.
4. Continue Work retry concurrency stress test.
5. Keep all changes in reviewed draft PRs and validation only until explicit production rollout approval.



### NBJ Business active workspace consistency — 2026-12-21

- Replaced independent "owner workspace or earliest membership" lookup logic across the Business overview, enquiries, finance, connections, opportunities and team pages with one shared accessible-workspace resolver.
- Added a shared active-workspace selector. The chosen workspace is retained in browser local storage and reused across Business pages; an invalid or stale selection falls back to the first workspace the signed-in account can access.
- The resolver lists workspaces owned by the signed-in user and workspaces where the user has an active membership, retaining each workspace's role and profile fields.
- Updated the team API to accept a selected workspace ID and verify the signed-in user owns or belongs to that workspace before returning team data or processing invitations/removals. A browser-stored ID is not treated as authorization.
- Added unit tests for explicit workspace selection, stale-selection fallback and accounts with no accessible workspaces.
- Source implementation only at this checkpoint. CI and authenticated multi-workspace browser verification (switching between two actual memberships, plus role-specific access checks) remain outstanding. No production database, payment, deployment or live invitation was changed.


### Business workspace role-selection correction — 2026-12-21

- Follow-up source review found that the connections and opportunities pages filtered member-only workspaces out of the selector, then silently selected another manager/owner workspace and overwrote the shared active-workspace choice. This could make the visible workspace selection inconsistent across Business pages.
- Corrected both pages to show all accessible workspaces and preserve the selected workspace. When a member-only workspace is selected, the page now explains that management actions require owner/admin/manager access instead of silently switching the user's active workspace.
- Changes committed on PR #64: `aa264b03323a6eafb9c9beb5444a3c51d18f1657` and `654cb28d4bdb963fcc625f9953f6d1a5037d410a`.
- CI for the latest source commit is queued (run 50838645903); it has not yet passed. Authenticated multi-workspace browser verification remains outstanding. No production changes, merge or deployment occurred.


### Business member-only workspace data isolation — 2026-12-21

- Extended the active-workspace role correction to the Enquiries page: member-only workspace selection now shows a clear management-access message instead of relying on an RLS error.
- Connections and Opportunities now clear previously displayed manager-workspace records when a member-only workspace is selected, preventing stale data from the previously selected workspace remaining visible under the new workspace context.
- Source commits: `91717aeb0f166dbaad667559e68a7eaeefc12ba4`, `9ebd091550a6fbc2f79412c5f231ece2b79abf03`, `adfdbd605fecfc3285603d3191c17245d0248114`.
- CI for these latest source changes is pending. Authenticated multi-workspace browser verification remains outstanding. No production changes, merge or deployment occurred.


### NBJ Business workspace role-isolation CI result — 2026-12-21

- Latest PR #64 source head `6fa5e11a8e46dc6b499713e5b723edd59ce628f2` completed GitHub CI successfully (run `50839418578`, job `Test, typecheck and build`: success).
- The passing CI covers automated tests, TypeScript and production build for the workspace role-selection and member-only data-isolation changes.
- This is source/CI validation only. Authenticated multi-workspace browser verification, including switching between actual memberships and confirming role-specific permissions, remains outstanding.
- PR #64 remains draft/open/unmerged. No production database, live invitation, payment configuration or production deployment was changed.
### NBJ Work application notification deduplication — 2026-12-21

- Source review found that migration 0075 already creates database-trigger notifications when a candidate applies, withdraws, or an employer changes a hiring status.
- The employer review API also inserted a candidate notification for the same status transition, and the candidate withdrawal API also inserted an employer notification for the same withdrawal. Those paths could therefore create duplicate inbox entries.
- Draft PR #62 removes the redundant route-level inserts and preserves the route notification only for an interview-time-only change where the status remains unchanged (the existing database trigger does not cover that case).
- PR: https://github.com/apostle24/nbjcreative-hub/pull/62
- Source change only. CI had not yet reported a run at the time of this entry. No database migration, production setting, payment, merge or deployment was performed.
- NBJ Work application flow source review also confirmed public listing/search/filter, internal application submission with optional CV, employer application review, candidate profile/CV access endpoints, candidate withdrawal, hiring status and interview scheduling. These source findings are not proof that every authenticated browser/API journey or notification delivery is end-to-end verified.


### NBJ Work message notification constraint correction — 2026-12-21

- Further source review found that `app/api/work/messages/route.ts` inserts `notification_type = 'work_message'` after saving a conversation message, but the active `customer_notifications_notification_type_check` constraint (last revised in migration 0078) did not allow `work_message`.
- This could leave the message saved while its notification insert fails. The shared account inbox already reads `customer_notifications`, so no separate inbox or UI is needed.
- Added draft migration `0104_allow_work_message_notifications.sql` to preserve all existing allowed types and add `work_message`.
- PR #62 latest commit CI passed after the original notification deduplication change. The new migration still requires its own CI and isolated database validation.
- No production database change, merge, or deployment has occurred.


### NBJ Work message notification constraint validation — 2026-12-21

- Applied the migration's revised notification-type check inside a transaction on isolated Supabase project `xuhqtnubspmferixuzxh`.
- Inserted a temporary `work_message` notification successfully under the revised check, then rolled the transaction back.
- Follow-up query confirmed zero temporary rows remain and the isolated project's original constraint is unchanged. This is isolated SQL validation only; the migration has not been applied persistently.
- Latest PR #62 CI run for commit `9ec9fd4828594f52660125c0ce9f3ea6ec3f6fe4` was queued at the time of this entry; await its final result.


### NBJ Work notification PR CI and application journey source review — 2026-12-21

- PR #62 latest head `90f49bd879ad602fe31a72601e83f3cebfd38706` completed GitHub CI successfully (workflow run 50828427547: tests, TypeScript and production build).
- Reviewed the PR branch's employer review and candidate withdrawal routes: status-transition and withdrawal duplicate inserts are removed; interview-time-only updates retain their route notification.
- Reviewed candidate application tracker and employer application workspace source: status filters, interview date display, candidate CV/profile access, application messaging, hiring review and milestone engagement controls are present.
- Reviewed message API access checks: only the applicant or owning employer can open/send; signed-in checks and recipient unread handling are present. The PR's migration 0104 allows the existing `work_message` notification type; its constraint logic passed isolated transactional SQL validation.
- These are source/CI/isolated-SQL findings, not a complete authenticated two-account browser test. No production DB change, merge or deployment was performed.


### NBJ Business review checkpoint — 2026-12-21

- Rechecked PR #60. Its migration changes remain narrowly scoped to authenticated UPDATE grants for opportunity responses/connections and restoration of the existing public active-workspace discovery policy. Isolated validation and CI run 48622762912 passed; PR remains draft/open/unmerged.
- Reviewed Business opportunity publishing and response management, public workspace discovery and connection requests, workspace team invitation/role controls, enquiry access, finance transaction and budget flows, and overview navigation.
- Confirmed source paths exist for workspace profile, opportunities, connections, enquiries, team invitations, and finance.
- Remaining consistency concern: pages that support team memberships generally select the earliest membership when a user belongs to multiple workspaces; there is no consistent active-workspace selector across the Business area. This is a source-review finding and should be addressed as a coherent workflow, not by changing individual pages inconsistently.
- Email delivery for invitations depends on Supabase Auth SMTP for new accounts and optional Resend configuration for existing accounts; delivery must be confirmed in the deployment environment before claiming email is working.
- No production changes, merges or deployments performed.


### Admin Centre source/security review checkpoint — 2026-12-21

- Reviewed the platform-admin server guard: privileged admin APIs require a valid Supabase session, the configured platform-owner email allowlist and the matching `profiles.role = admin`.
- Reviewed admin product management, vendor review, customer refunds, vendor payouts and Work freelancer payout source paths.
- Refund approval uses a conditional claim before Paystack submission, a stable refund reference, settlement-conflict confirmation and the refund finalization RPC; uncertain network outcomes remain in processing for reconciliation rather than blindly retrying.
- Vendor payout administration records approval/rejection and requires explicit confirmation that an external transfer already occurred before marking paid. Work payout source has the same external-transfer confirmation concept.
- This is source review only. No live refund, payout, admin account, permission, production database or production configuration was changed. Authenticated admin browser testing and production operational checks remain separate.


### NBJ Work application, messaging and paid-engagement source review — 2026-12-21

**Application and private candidate information**
- Candidate application insertion is constrained by RLS to the signed-in applicant, submitted status and a published job whose deadline has not passed; migration 0085 also blocks applying to the applicant's own employer listing.
- Candidate CV files are stored in the private `work-candidate-files` bucket. The application trigger snapshots only a CV document owned by that applicant. Employer CV access is checked against the owner of the job's employer profile before a 60-second signed URL is issued.
- Candidate-profile API access independently verifies that the signed-in user owns the employer profile for the application.

**Hiring, notifications and messaging**
- Employer review validates interview dates before ISO conversion, validates status transitions and uses a conditional update to avoid overwriting a concurrent review. Candidate withdrawal is similarly ownership-checked and conditional.
- Migration 0075 already sends notifications for application creation, withdrawal and hiring-status changes. PR #62 removes duplicate route-level notifications while retaining the interview-time-only alert.
- PR #62 migration 0104 adds the `work_message` notification type used by the existing private message API. Conversation access is restricted to the applicant and the employer who owns the listing; message sending checks both participants.

**Paid-work engagement and milestones**
- Engagement offers require the employer who owns the listing and an accepted application. Candidates must accept an offer before submitting work. Employers must fund milestones through Paystack; candidates can submit only paid milestones, and employer approval calls the database RPC that records the approval and creates freelancer earnings.
- PR #56 hardens stale milestone checkout retry claims so only the compare-and-set winner deletes the previous checkout session. It also now validates engagement and milestone calendar dates. CI run `50838960970` passed tests, TypeScript and production build on the source commit; the PR remains draft/unmerged.
- PR #57's payout RPC corrections passed isolated validation and CI. Payout requests reserve earnings; rejection releases the reservation; approval does not mark funds paid without external-transfer confirmation.

**Acceptance boundary**
- The above is source review plus the previously recorded isolated database/RPC validations. It is not a full authenticated two-account browser test of candidate application → employer review → messaging → engagement offer → Paystack milestone payment → submission/review → payout. No real Paystack payment, payout transfer, production migration, merge or deployment was performed as part of this review.


### NBJ Work notification constraint live-schema compatibility review — 2026-12-21

- Read-only inspection of the production and isolated Supabase schemas confirmed that both currently define `customer_notifications_notification_type_check` with the seven existing values preserved by draft migration 0104; neither schema has yet been changed by that migration.
- Read-only aggregation of existing notification rows found only `download_ready`, `order_paid` and `work_application` in production, and `account`, `order_paid` and `work_application` in the isolated project. No existing rows would be excluded by the proposed constraint.
- PR #62 latest head CI run `50839297906` completed successfully; automated tests, TypeScript and production build passed. Migration 0104 remains transaction-tested in isolation only and has not been applied persistently to either project.
- This confirms current-schema compatibility, not runtime message-notification delivery. PR #62 remains draft/open/unmerged; no production schema, message, payment or deployment was changed.
### NBJ Work engagement date validation — 2026-12-21

- Source review found that engagement start and target dates were checked for string shape only, and optional milestone due dates were passed to the database without calendar or project-range validation.
- Added a strict date-only validator that rejects impossible dates (for example, 2026-02-31) while accepting valid leap days.
- The engagement API now validates start/target calendar dates, validates each optional milestone due date, and rejects milestone due dates outside the supplied project start/target range. Invalid non-string due-date values are rejected rather than silently discarded.
- Added unit tests for valid dates, leap days, impossible dates and malformed formats.
- Source commits: helper `87fb465a6dde15bc8cbdbf5688e741c79d603cfd`, tests `3479a6562d9dd30eda6137d7c0e0815f29c8bee9`, API correction `ed0a490c24d8075781362ccf490d104cd381734b`.
- PR #56 CI run `50838960970` is pending at this checkpoint. No production data, payment flow, merge or deployment was changed.


### NBJ Work engagement date validation CI result — 2026-12-21

- CI run `50838960970` completed successfully on source commit `ed0a490c24d8075781362ccf490d104cd381734b`: automated tests, TypeScript check and production build all passed.
- The subsequent register-only commit does not change application source or tests. PR #56 remains draft/open/unmerged; no deployment or production change occurred.


### NBJ Work date validation database compatibility edge case — 2026-12-21

- Follow-up review found JavaScript accepts the ISO date `0000-01-01`, while PostgreSQL date input does not support year 0000. Without an explicit guard, this API edge case could reach the database and produce a database error instead of a clean validation response.
- Updated the shared Work date-only validator to reject year 0000 and added a unit test.
- Commits: validator `654bed2daab9e18db99f363d89ebbd628184ecda`; test `feb3244617291a9cde71c987b0b0a23b4b5a91fa`.
- No workflow run or commit status was returned for the latest test commit at this checkpoint; CI is therefore not claimed as passed for this additional change. The previously passing CI run `50838960970` covered the earlier date-validation implementation.
- No production database, payment, merge or deployment was changed.


## NBJ Work application table least-privilege correction — 2026-12-22

- Production and isolated Supabase inspection found that `work_job_applications` had inherited broad default table ACLs for `authenticated`. The effective privileges included INSERT and SELECT (required), but also TRUNCATE, REFERENCES, TRIGGER and MAINTAIN (not required); UPDATE and DELETE were already unavailable.
- RLS was enabled and the existing policies correctly constrained application SELECT and INSERT rows. RLS does not govern TRUNCATE, so the extra table-level privilege was an unnecessary security exposure.
- Added migration `0105_restrict_work_application_table_privileges.sql` on branch `fix/work-applications-least-privilege`. It revokes all table privileges from anon/authenticated, then grants authenticated only SELECT and INSERT, and preserves service_role's privileged access. Existing RLS policies and application workflow logic are unchanged.
- Isolated transactional privilege assertion passed: anon has no access; authenticated retains SELECT/INSERT; authenticated lacks UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER and MAINTAIN; service_role retains privileged access. The transaction was rolled back, so the validation database was not persistently changed.
- Production and isolated persistent ACLs remain unchanged pending migration review, CI and explicit rollout approval.
- PR and CI validation are pending at this checkpoint.


### NBJ Work application privilege correction — merge and CI result — 2026-12-22

- PR #65 was merged into `main` at merge commit `bbf0a903ba6a34a67e5fa87e652eed16373c916e`.
- CI run `51041390625` completed successfully after the merge; the PR-head CI run `51041390625` also completed with conclusion `success`.
- Migration `0105_restrict_work_application_table_privileges.sql` is now present in the main codebase. It has **not** been applied to production or the isolated database; the ACL assertion was transactional and rolled back.
- Production rollout remains pending explicit approval and an ordered migration application. No production deployment, database write, payment or payout was performed.


### CI checkpoint clarification — 2026-12-22

- Correction to the preceding merge note: PR #65 head CI run `51041390625` completed successfully before/at merge. The separate push-triggered CI run on merge commit `bbf0a903ba6a34a67e5fa87e652eed16373c916e`, run `51070875769`, was still in progress at the time of this checkpoint. It is not yet recorded as passed.
- PR #61 head CI run `50898359225` completed successfully. The PR branch is 3 commits behind `main`, diverged and currently reported not mergeable. Its description has been updated to reflect the completed authenticated preview test and the remaining integration/CI work.


### NBJ Work application privilege merge-commit CI final status — 2026-12-22

- Push-triggered CI run `51070875769` for merge commit `bbf0a903ba6a34a67e5fa87e652eed16373c916e` finished with conclusion `cancelled`; it is not a passing result.
- The PR-head CI run `51041390625` remains successful and validated the PR changes before merge. No failing test is reported by the cancelled merge-commit run; the merge-commit run itself did not complete.


## Customer physical-order receipt confirmation — implementation draft — 2026-12-10

**Scope and design**
- Added migration `0103_customer_physical_receipt_confirmation.sql` with nullable `order_items.customer_received_at` and `customer_received_by` audit fields.
- Added `confirm_physical_order_receipt(uuid)`, a SECURITY DEFINER RPC with an empty search path. It requires an authenticated caller, verifies the order belongs to that caller, requires paid order status, physical item type and seller-delivered state, and locks the order item before writing the confirmation.
- Confirmation is idempotent: repeated calls return the original timestamp and do not replace the original actor or timestamp.
- Function execution is revoked from PUBLIC/anon and granted to authenticated. No direct authenticated table UPDATE grant was added.
- Added `POST /api/account/orders/confirm-receipt` using the signed-in session client and the protected RPC. Added the confirmation state/action to Customer → My Orders and included the audit fields in the order-history API response.
- Seller delivery and customer receipt remain separate states. The feature does not modify payment state, Paystack checkout, stock, vendor shipment status or order-level fulfilment calculations.

**Isolated validation**
- Applied migration 0103 only to validation project `xuhqtnubspmferixuzxh`; production project `bawlacbsqcbylisjvmwp` was not modified.
- Synthetic customer successfully confirmed the delivered, paid physical validation item.
- Retry returned the same original timestamp with `already_confirmed=true`.
- A different synthetic user was denied when attempting to confirm the item.
- The same customer was denied when attempting to confirm an online-service item.
- Confirmed function privilege boundary: anon cannot execute; authenticated can execute.
- No real orders, customer accounts, payments or shipments were changed.

**Not yet verified**
- CI/typecheck/build for this feature branch.
- Authenticated HTTP endpoint and browser/UI interaction; validation identities are SQL-only and cannot sign in.
- Negative-case tests for unpaid and not-yet-delivered physical items were subsequently completed successfully; see the additional validation note below.
- Production migration and release have not been approved or performed.

**Next**
1. Complete CI and review the draft PR.
2. Provision an isolated authenticated app session to verify the POST endpoint and My Orders button end to end.
3. Keep production unchanged until explicit rollout approval.

**Additional negative-case validation — 2026-12-10**
- In a transaction against the validation fixture, temporarily changed the delivered physical item to shipped and verified the RPC rejected confirmation; restored the fixture to delivered.
- Temporarily changed the same order to pending and verified the RPC rejected confirmation; restored the fixture to paid.
- Both negative tests passed and all fixture state was restored. No production data was touched.


### Customer receipt confirmation CI and source review — 2026-12-10

- Latest PR #61 head: `6b86f18e8936db03713fbb0956e5c0ad6384042d`.
- Latest CI run `48626228011` completed successfully: dependency installation, automated tests, TypeScript check and production build all passed.
- Reviewed the migration, signed-in API route, customer order-history API and My Orders UI on the feature branch. The order-history query is constrained to the authenticated customer's order IDs; it exposes only the receipt timestamp, not the audit actor ID. The receipt action appears only for paid physical items marked delivered.
- No PR review threads or submitted reviews were present at the time of review.
- Isolated SQL/RPC acceptance remains passed as documented above: correct customer succeeds; retry is idempotent; wrong customer, online-service item, unpaid order and non-delivered item are rejected; anon cannot execute the RPC.
- **Still not verified:** signed-in HTTP/API execution and the actual browser button journey. The validation identities are SQL-only and have no usable login credentials. CI success is not a substitute for this acceptance.
- PR #61 remains draft, open, unmerged and undeployed. Migration 0103 is sequentially dependent on the earlier pending migrations 0096–0102; do not merge/apply it ahead of those dependencies.
- No production Supabase project, Render service, Paystack setting, live order or customer record was changed.


### Authenticated validation preview and customer receipt browser acceptance preparation — 2026-12-12

- A separate Render validation service is live at https://nbjcreative-hub-receipt-validation.onrender.com, on branch `feat/customer-physical-receipt-confirmation`, with auto-deploy disabled and isolated Supabase project `xuhqtnubspmferixuzxh`. Production Render service and production Supabase project remain unchanged.
- User successfully registered and confirmed email in the validation environment, then reached the authenticated NBJCreative Hub dashboard. Auth user email confirmation timestamp was present in the validation project's Auth record; the account has the customer role and matching profile.
- PR #61 latest CI run `48628542959` completed successfully: dependency installation, automated tests, TypeScript check and production build all passed.
- Created one clearly labelled synthetic paid/delivered physical order fixture, reference `TEST-RECEIPT-VALIDATION-001`, for the validation-only customer account. Amount GHS 15.00 is a test fixture only; no payment was taken, no Paystack API was called, and no production order was created.
- The fixture is intended to make the customer receipt-confirmation action visible in the signed-in My Orders page so the user can exercise the real authenticated HTTP endpoint and UI.
- **Still awaiting browser acceptance:** user opens Customer → My Orders in the validation preview, sees the clearly labelled test item, and clicks Confirm receipt. Afterward verify the receipt timestamp, reload/idempotent state and the database audit actor. No browser click or endpoint success is claimed yet.
- PR #61 remains draft/open/unmerged/undeployed to production. Migrations 0096–0102 remain prerequisites before migration 0103 is eligible for production rollout. No production configuration or data was changed.



### Customer order-history product-type labels — 2026-12-15

- Corrected the order summary so the “Digital access” card appears only when an order actually contains a digital product. Physical-only and online-service-only orders now show order and payment status without an irrelevant digital-access status card.
- Corrected the item-level empty-download message so it appears only for digital products. Physical and online-service items no longer display “No downloadable files…” messages.
- Updated on the existing isolated validation feature branch in commit `ff245edfc9eaebe7bf9778b7effa20d957b99296`; no production deployment or database changes.
- This is a source change only at this point. CI and preview visual verification are still required.
- Vendor service-deliverable inspection remains: private bucket and upload/download routes exist; the only synthetic approved vendor account uses a reserved `.invalid` address and has no usable login, and its only paid service item is already completed. No account was created and no existing fixture was altered.
- Next validation must provision a separate usable test vendor session and a separate paid/in-progress synthetic online-service item in the isolated environment, then exercise authenticated upload, customer download, revision request, resubmission and completion. No real payment or production order is needed.


### Vendor service submission button visibility — 2026-12-16

- User reported that the seller's **Submit work to customer** action was difficult to see until highlighted/focused.
- Updated the online-service submit action in `app/vendor/orders/page.tsx` with a persistent high-contrast teal background, explicit white text, stronger border, larger minimum height/padding, visible shadow, and a clear keyboard-focus ring.
- Disabled state now remains legible and visibly disabled rather than relying on reduced opacity alone.
- Source committed on the existing isolated validation feature branch in commit `25c76e5e8287ce7d73493bdc2f7be75dd7659ad0`.
- User has already submitted the synthetic service order once; the order state is correctly `submitted` and the seller sees the waiting-for-customer-review state. This fix concerns the visibility of the action when an order is `in_progress`, including after a customer requests a revision and the vendor resumes work.
- CI and preview visual verification for this latest button styling change are pending. The isolated preview has auto-deploy disabled; no deployment was triggered.
- No production code, database, order, payment or configuration was changed.


## 2026-12-21 — Vendor service submit button visibility hardening
- User confirmed a delivery PDF was uploaded successfully in the isolated Vendor Centre test order, but reported that the final submit button was not visible.
- Updated the in-progress service action to use explicit inline high-contrast teal/white colors, larger dimensions, stronger typography, and an uppercase action label so global button styles cannot make it blend into the page.
- Source commit: fe9365ab4e759d410e9ee600a2e734a00c315a88.
- Status: source change committed to PR #61 branch; CI and isolated preview deployment pending. No production changes.

### NBJ Work core table privilege review — 2026-12-22

- Read-only production ACL inventory found excessive table-level privileges on multiple public tables. This is not evidence that standard PostgREST CRUD bypasses RLS; however, RLS does not govern table-level privileges such as TRUNCATE, REFERENCES, TRIGGER or MAINTAIN.
- Reviewed the existing RLS policies and direct application operations for NBJ Work candidate documents, candidate profiles, employer profiles and job posts. Existing user flows require candidate-document SELECT/INSERT/DELETE; candidate-profile SELECT/INSERT/UPDATE; employer-profile SELECT/INSERT/UPDATE; and job-post SELECT/INSERT/UPDATE. Existing RLS policies also preserve the admin/owner restrictions and the public read paths. The migration retains DELETE grants on candidate/employer profiles and job posts where existing RLS policies permit the action.
- Added migration `0106_restrict_work_core_table_privileges.sql`: revoke broad anon/authenticated table grants and restore only the required table operations; anon retains SELECT only on candidate profiles, employer profiles and job posts, with row visibility still governed by RLS. Candidate document metadata remains unavailable to anon.
- Isolated transactional privilege assertions passed for migrations 0105 and 0106 together. Assertions confirmed the required authenticated operations remain available, anon receives only the intended public reads, and excessive privileges are absent. The transaction was rolled back; no persistent isolated changes were made.
- Production ACLs and deployment remain unchanged. Migration 0106 is a proposed source correction only; CI, PR review and migration-order reconciliation are still required. Academy, Marketplace and Business tables were not changed.


### NBJ Business core privilege and enquiry validation review — 2026-12-23

- Read-only production review identified excessive direct table grants on `business_budgets`, `business_financial_transactions`, `business_workspace_members` and `business_workspaces`. In particular, anonymous access to private finance tables and broad authenticated TRUNCATE/REFERENCES/TRIGGER privileges are not required by the existing RLS policies.
- Reviewed the live RLS policies and the Business enquiry API route. The route uses the service-role client for rate limiting and enquiry submission; authenticated workspace users need only read membership rows, while budgets and financial records need SELECT/INSERT/UPDATE, and workspace records need public SELECT plus authenticated SELECT/INSERT/UPDATE.
- Found that the database-side `submit_business_enquiry` function used an incorrectly escaped email-domain separator. A normal address such as `a@example.com` failed the function's regex expression even though the API route's validation accepted it.
- Added migration `0107_restrict_business_core_table_privileges.sql` to revoke broad anon/authenticated table grants and restore only the operations above, while retaining existing RLS policies. The migration also corrects the enquiry email validation expression. No RLS policy or Marketplace/Academy table was changed.
- Isolated transactional validation passed: the migration compiled; valid email pattern assertion passed; public workspace SELECT remained; anonymous finance access and workspace writes were absent; required authenticated budget/finance/workspace operations remained; direct membership mutation and excessive TRUNCATE privileges were absent. The transaction was rolled back; no persistent isolated changes were made.
- Production remains unchanged. This is a source correction under review only; CI, PR review and migration-order reconciliation are still required before any production rollout.


### NBJ Admin Centre support and payout privilege review — 2026-12-23

- Reviewed the live RLS policies and direct application usage for `support_messages`, `support_replies`, `vendor_payout_requests` and `academy_instructor_payout_requests`.
- Found broad anonymous table grants on support and vendor payout tables despite RLS policies being limited to authenticated users; support tables also had excessive direct table privileges for authenticated users. RLS is still the row boundary, but it does not govern table-level operations such as TRUNCATE.
- Confirmed current support UI requires authenticated ticket SELECT/INSERT/UPDATE and reply SELECT/INSERT. Existing RLS limits ticket reads/creation to ticket owners and administration to `is_admin()`; reply policies limit read/send to ticket owners and administrators.
- Confirmed vendor payout requests are created by the authenticated `request_vendor_payout` RPC and vendors directly read their own request history; admin review uses server-side service-role routes. Academy payout requests are similarly RPC-created and owner-read only; admin finance uses server-side service-role routes.
- Added migration `0108_restrict_admin_support_payout_privileges.sql`: removes anonymous access and unnecessary direct mutation privileges, restoring only support ticket SELECT/INSERT/UPDATE, support reply SELECT/INSERT, and vendor/Academy payout request SELECT for authenticated users. Existing RLS policies and RPC flows are unchanged.
- Isolated transactional assertions passed for support and vendor payout grants. The transaction was rolled back. The isolated validation snapshot does not contain `academy_instructor_payout_requests`, so the migration guards that optional table and its Academy-specific grant assertion remains unverified in this snapshot; the production table was confirmed present during the read-only inventory.
- No production data, grants, settings or deployment were changed.
- Separate existing support workflow gap remains: no confirmed automatic customer/admin notification when a support ticket or reply is submitted. This is not included in this ACL migration and needs a separate decision/implementation.
- Admin source review continues for the remaining privileged endpoints and database RPCs; this entry does not claim the entire Admin Centre is fully verified.


### NBJ account profile table privilege review — 2026-12-23

- Read-only production review found broad table-level grants on `public.profiles` for both `anon` and `authenticated`, including INSERT, DELETE, TRUNCATE, REFERENCES, TRIGGER and MAINTAIN. This is not evidence of a successful unauthorized write through standard PostgREST; the existing RLS policies still constrain ordinary row access, but the table grants exceed the direct profile editor's requirements.
- Reviewed the live profile RLS policies and source usage. The customer profile editor directly reads profile rows and updates only `full_name` and `phone_number`. Account creation and trusted role/email synchronization do not require ordinary authenticated or anonymous table INSERT/UPDATE access.
- Prepared migration `0109_restrict_profile_table_privileges.sql`: revoke all direct table privileges from anon/authenticated, restore authenticated SELECT, and grant column-level UPDATE only on `full_name` and `phone_number`. Existing RLS policies remain unchanged.
- Isolated transaction assertions passed: authenticated SELECT and the two required column updates remain available; anonymous SELECT and authenticated INSERT/DELETE/table-wide UPDATE, role UPDATE and email UPDATE are absent. The transaction was rolled back.
- Production database and Render service remain unchanged. Migration 0109 is a proposed source correction only; no production migration, deployment or account change was performed.


### NBJ support ticket and reply notifications — 2026-12-23

- Confirmed the support submission and two-way reply UI writes directly to `support_messages` and `support_replies`; the production database had no notification triggers on either table. Customers saw an immediate submit confirmation, but administrators had no confirmed automatic in-app alert for new tickets, and neither side had an alert when the other party replied.
- Reviewed the existing `customer_notifications` table and notification centre. Its RLS allows recipients to read their own notifications and platform administrators to read admin alerts. The existing notification type constraint did not yet include support events.
- Prepared migration `0110_support_ticket_reply_notifications.sql`: add `support_request` and `support_reply` notification types; notify every platform admin when a ticket is submitted; notify the customer when an admin replies; and notify platform admins when a customer replies. Notification creation runs through restricted SECURITY DEFINER trigger functions; no client insert grant is added.
- Isolated transaction validation passed: migration statements compiled, the support notification type constraint was accepted, and both notification triggers were present within the test transaction. The transaction was rolled back. This was schema/trigger validation, not a simulated authenticated browser delivery test.
- Existing support ticket ownership/RLS and reply policies are unchanged. No email notification is claimed; this correction adds in-app notifications to the existing notification centre.
- No production database, customer data, notification rows, Render service or deployment was changed. Source PR review and CI are pending.


### NBJ Work and support notification/privilege PR merge status — 2026-12-23

- PR #66, “Restrict NBJ Work core table privileges,” is now merged into `main` (merge commit `a4de4ee29b36bd55dca9b53b6ea6bdaa3108fd96`). The PR's isolated transaction validation and CI passed. Migration 0106 remains source-only and has not been applied to production.
- PR #70, “Add in-app notifications for NBJ support conversations,” is now merged into `main` (merge commit `09fa2d4f7eaec11921523475f333a54c51922265`). CI run `51352141863` completed successfully. Migration 0110 remains source-only and has not been applied to production. Notification delivery was validated at schema/trigger level in an isolated rolled-back transaction, not by an authenticated two-party browser test.
- At the time of this review, GitHub reports no open pull requests for this repository. The previously reviewed PRs #65–#70 are merged; this records source-repository status only, not production rollout.
- No production Supabase migration, Render deployment, Paystack operation, or customer-data change was performed as part of this status update.


### NBJ payment event audit table privilege review — 2026-12-23

- Read-only production review found broad anon/authenticated direct grants on `payment_events`, including INSERT/UPDATE/DELETE and table-level TRUNCATE/REFERENCES/TRIGGER. RLS currently has an authenticated-admin SELECT policy, but no browser client needs direct payment-event access.
- Reviewed repository references: the only application read found is in the authenticated customer refund API route using the trusted service-role client to verify a processed provider event. Payment webhook fulfillment and payment processing also run through trusted server/database paths.
- Added migration `0112_restrict_payment_event_table_privileges.sql`: revoke all direct privileges from PUBLIC, anon and authenticated, and retain full service-role access. Existing RLS policy is unchanged; service-role routes remain able to verify payment events.
- No Marketplace checkout or Paystack flow was changed or retested. Production remains unchanged; isolated privilege assertions and CI are pending.


### NBJ notification inbox table privilege review — 2026-12-23

- Read-only production review found broad direct anon/authenticated privileges on `customer_notifications` and `vendor_notifications`, including direct notification creation/deletion and table-level privileges not required by browser clients. Existing RLS policies still govern row visibility, but do not remove unnecessary table-level privileges.
- Reviewed account-wide and Vendor Centre notification page operations. Browser clients require SELECT and UPDATE of `read_at` only. Notification creation is handled by trusted server routes and SECURITY DEFINER database triggers, including the support notification triggers from migration 0110.
- Added migration `0111_restrict_notification_table_privileges.sql`: revoke direct privileges from PUBLIC, anon and authenticated; restore authenticated SELECT and column-level UPDATE of `read_at`; retain full service-role access. Existing RLS policies are unchanged.
- Isolated transactional assertions passed: anon cannot read/insert; authenticated can read and update only `read_at`, cannot insert/delete or update the customer/vendor ownership columns; service_role retains insert access. The transaction was rolled back.
- CI run `51360356294` passed automated tests, TypeScript and production build. The first isolated assertion attempt referenced a non-existent `user_id` column; schema inspection identified the actual `customer_id` and `vendor_id` columns, and the corrected assertions passed. No persistent isolated changes were made.
- No production database, customer data, notification rows, Render service or deployment was changed. The original PR branch became non-mergeable after `main` advanced; this corrected branch is based on current `main` and preserves the same migration and evidence.


### NBJ Academy payment and notification table privilege review — 2026-12-23

- Read-only production inspection confirmed academy_payment_transactions has only two authenticated SELECT RLS policies: students can read their own transactions and instructors can read transactions for their own courses. The payment initialization and verification routes use the trusted service-role client for transaction creation and status updates; instructor revenue uses authenticated SELECT. No browser payment write is required.
- Read-only production inspection confirmed academy_notifications is recipient-scoped by RLS. The notification centre reads rows and updates only read_at; notification creation is performed by trusted database triggers. Existing trigger-driven Academy notifications must continue to work.
- Added migration 0113_restrict_academy_payment_notification_privileges.sql: revoke direct privileges from PUBLIC, anon and authenticated on both tables; restore authenticated SELECT on Academy payment transactions; restore authenticated SELECT and column-level UPDATE on academy_notifications.read_at; retain full service_role privileges. Existing RLS policies and triggers are unchanged.
- The isolated validation project does not contain either Academy table, so migration-level privilege assertions could not be run there. No substitute test against unrelated tables is claimed. Production catalog inspection and source-path review are complete; isolated validation remains pending a representative Academy schema snapshot.
- No production database, Academy records, payment, notification state, Render service or deployment was changed. Migration 0113 is source-only and awaits PR review/CI; it does not change Academy checkout, payment verification, instructor revenue or notification UI logic.


### NBJ shared catalogue and wishlist table privilege review — 2026-12-23

- Read-only production review confirmed categories has public active-category SELECT and an authenticated admin-manage RLS policy. Current storefront, product detail and admin product editor use category reads; migration/seed code creates or updates categories outside browser roles. The migration retains authenticated CRUD grants for the existing admin RLS capability while limiting anon to SELECT.
- Reviewed the customer wishlist page and product detail save/remove controls. Browser operations are SELECT, INSERT and DELETE only; the existing RLS policies scope rows to the signed-in customer. No client UPDATE operation was found.
- Added migration 0114_restrict_category_wishlist_table_privileges.sql: remove broad direct privileges from PUBLIC, anon and authenticated; retain category SELECT for anon/authenticated and category CRUD for authenticated (still governed by existing admin RLS); retain wishlist SELECT/INSERT/DELETE for authenticated only. Existing RLS policies are unchanged.
- Isolated transactional privilege assertions passed for both tables: public category reads and authenticated admin CRUD grants remain; anonymous category mutation is absent; wishlist access remains authenticated SELECT/INSERT/DELETE only. The transaction was rolled back. This is grant-level validation, not an authenticated browser journey.
- No production database, catalogue data, wishlist records, Render service or deployment was changed. Migration 0114 is source-only; CI passed on the reviewed migration commit. Production application remains pending approved release.

### NBJ Marketplace core commerce table privilege review — 2026-12-23

- Read-only production review found broad direct anon/authenticated privileges on products, orders, order_items and download_entitlements. Existing RLS policies continue to scope rows, but ordinary users do not need the full table-level privilege set.
- Reviewed application usage and current policies. Public storefront/cart/product pages require published-product SELECT; approved vendors and admins require product SELECT/INSERT/UPDATE/DELETE subject to existing RLS. Customer order and order-item policies remain SELECT-only; order creation, payment updates, fulfilment and download entitlement management use trusted server routes/database functions. The customer account order API uses the service-role client and returns only the signed-in customer’s data.
- Added migration 0115_restrict_marketplace_commerce_table_privileges.sql: products retain anon/authenticated SELECT and authenticated INSERT/UPDATE/DELETE; orders, order_items and download_entitlements retain authenticated SELECT only; anon has no direct access to the latter three. Trusted service_role privileges are not changed by this migration. Existing RLS policies are unchanged.
- Isolated transactional privilege assertions passed for all four tables: public product reads and authenticated vendor/admin product operations remain; customer order/item/entitlement reads remain; anonymous order/entitlement access and direct authenticated commerce mutations are absent; service-role order/entitlement writes remain. The transaction was rolled back. This is grant-level validation, not an end-to-end Marketplace test.
- No production database, order, product, entitlement, payment, Render service or deployment was changed. Migration 0115 is source-only; CI passed on the reviewed migration commit. Existing user-confirmed Paystack checkout was not changed or retested.


### Vendor Centre production security recheck — 2026-12-23

**Scope reviewed:** live production RLS and table grants for vendor profiles, products, orders, order items, service deliverables, vendor payout methods and vendor payout requests; live vendor order, fulfilment and payout RPC definitions; current Vendor Centre seller, order, service-delivery and payout-detail routes. This was a read-only review. No application code, database rows, payout destination, migration, payment setting or production configuration was changed.

**Live database findings**
- RLS is enabled and forced on all seven reviewed tables.
- Direct grants are restricted: authenticated users have SELECT on vendor profiles, orders and order items; product reads remain public for marketplace display and authenticated product writes remain governed by vendor/admin RLS policies; payout requests expose authenticated SELECT only.
- No direct anon/authenticated table grants were found for service_deliverables or vendor_payout_methods. Their operations use protected server routes.
- Live vendor RPCs `get_vendor_orders()`, `update_vendor_order_fulfillment(...)`, `update_vendor_service_fulfillment(...)`, `get_vendor_earnings()` and `request_vendor_payout(...)` are SECURITY DEFINER functions with an explicitly empty search_path and authenticated execution grants.
- `get_vendor_orders()` filters by the purchase-time `order_items.vendor_id` snapshot and the signed-in owner of an approved vendor profile.
- Physical and online-service fulfilment RPCs check the signed-in owner, approved vendor status, paid order and correct item type; service submission requires a delivery note and valid state transition. Physical shipment requires tracking information when marked shipped and prevents backwards transitions.
- Payout requests lock the vendor profile row, require an approved vendor and saved destination with matching currency, check available paid-sales balance, reserve pending/approved/paid requests and snapshot payout destination details.
- The service-deliverables API authenticates the seller, checks purchase-time item ownership, paid status and in-progress service state, enforces the 50 MB per-file and 10-file limits, and stores files in the private bucket. Payout-detail routes authenticate approved vendors and return masked destination references.

**Status and boundaries**
- No new production security defect was confirmed in this focused recheck; no migration or code change is indicated by the evidence reviewed.
- The previously owner-confirmed Vendor Centre service-delivery test is not being repeated. This source/database review does not claim a new authenticated production two-account E2E test.
- Controlled seller payout acceptance remains outstanding because the seller must supply their own payout destination and any actual transfer must be separately authorised and verified.
- Adversarial file-content/magic-byte testing and concurrent upload-limit testing remain hardening items.
- Existing payout amounts are gross paid-sales balances before fees, refunds, taxes or adjustments; do not describe them as net earnings or automatic transfers.


### NBJ Work production journey and security review — 2026-12-23

**Scope reviewed:** public opportunity discovery and detail/application UI; employer profile and listing management; employer application inbox and review endpoint; candidate withdrawal; engagement offer response; milestone payment and review routes; live production Work RLS policies, table grants, notification triggers, RPC security configuration and aggregate live journey counts. Read-only review only; no production rows, payment records, payout details, settings or application code were changed.

**Existing implementation confirmed in source**
- Candidate journey: browse published opportunities, view detail, authenticate, attach an optional saved CV, submit a cover letter, and view/withdraw own applications.
- Employer journey: maintain an employer profile, submit verification evidence, create draft opportunities, publish/close listings, view applications, inspect candidate profile/CV and update hiring status.
- Hiring transitions are constrained; accepted/rejected decisions are final in the review route, and interview status requires a future date/time.
- New applications, status changes and withdrawals are notified through the existing Work database trigger. The review route only sends an extra notification when interview scheduling changes without a status transition.
- Accepted applications can progress to engagement offers, candidate acceptance/decline, employer-funded Paystack milestones, candidate submissions, employer approval/revision, and freelancer earnings/payout request flows.

**Live production evidence**
- 2 verified employer profiles.
- 1 published opportunity.
- 3 applications: 2 submitted and 1 accepted.
- 1 engagement offer and 1 planned/unpaid milestone.
- No milestone payments, freelancer earnings or Work payout requests yet. The existing offered GHS 10 test engagement remains untouched.
- RLS is enabled on all 11 reviewed Work tables. Authenticated/anon table grants are restricted: applications have INSERT/SELECT only; messages, engagements, milestones, payments and earnings have SELECT only; payout methods and payout requests have no direct anon/authenticated table grants. Candidate/employer profiles and job posts retain their intended owner/public read and owner-write access under RLS.
- Application submission policy requires the signed-in applicant, published job, non-expired deadline, submitted status and a different employer owner. Employer review and candidate withdrawal routes independently verify ownership and use conditional updates to avoid stale concurrent status changes.
- Work application notification trigger is installed for insert and status updates; its SECURITY DEFINER function has an empty search_path and no anon/authenticated execute grant.
- All reviewed Work tables have RLS enabled but not FORCE RLS. This is not by itself a demonstrated exposure because browser grants and row policies are restricted; do not apply FORCE or broaden/revoke policies without a specific bypass finding.

**Current completion status**
- Source/database review found no confirmed defect requiring a Work production migration or code change.
- The live data demonstrates the hiring funnel has been used, but does not demonstrate the complete paid milestone journey. The accepted GHS 10 offer has a planned/unpaid milestone and was not modified.
- Full candidate-to-employer-to-funded milestone-to-approved completion-to-freelancer payout acceptance remains pending a controlled run with separate authorised employer and candidate accounts. Do not create another payment or alter the existing offer as part of this review.
- No existing working Marketplace Paystack checkout or Academy flow was touched.
- This is a source/catalog/data-state review, not a fresh authenticated two-account browser E2E test.


### Admin Centre production security review — 2026-12-24

**Scope reviewed:** Admin dashboard and login authorization; product and review moderation; vendor and Work employer verification; support inbox and replies; Marketplace refund handling; Vendor, Work and Academy payout administration; platform audit log API; live production RLS, table grants, privileged RPC definitions and relevant trigger inventory. Read-only source and production catalog/data review. No production code, records, refunds, payouts, credentials, settings or migrations were changed.

**Authorization and privileged actions**
- The shared server-side `requirePlatformAdmin()` gate validates the Supabase session, the configured platform-owner email and the matching `profiles.role = 'admin'`. Reviewed privileged admin APIs use this gate, including refunds, payouts, Work verification, Academy finance, audit logs, users, vendor review and moderation.
- The database `is_admin()` helper independently checks the authenticated user ID, admin profile role and same owner email. It has an empty search_path and returns only a boolean.
- Reviewed finance and verification SECURITY DEFINER RPCs (`review_work_freelancer_payout`, `admin_review_work_employer_verification`, `admin_update_academy_payout`, `admin_reconcile_academy_earning`, `finalize_marketplace_refund`) have empty search_path and no anon/authenticated EXECUTE grant; execution is limited to service_role. The Work payout RPC also validates the supplied admin profile role; the HTTP API performs the stronger owner identity check before invoking it.
- Vendor review uses an expected-status compare-and-set update to reject stale admin decisions. Work employer verification is processed through its protected admin API and database RPC.
- Refund approval rechecks seller settlement exposure, claims the refund request before contacting Paystack, uses a stable refund reference and leaves ambiguous network outcomes in processing for reconciliation rather than blindly retrying. The UI distinguishes queued from processed refunds.
- Vendor, Work and Academy payout APIs require explicit confirmation that an external transfer has already occurred before recording a payout as paid. These are manual external transfers; the platform does not initiate bank/mobile-money payouts.
- Support ticket status changes are made under the admin RLS policy; support replies require the signed-in sender ID and an admin identity or ticket ownership as appropriate.
- Platform and Academy finance audit tables are RLS-enabled and have no browser-role policies; their direct table grants are restricted to service_role. Admin audit access is through the owner-gated server API. Audit triggers are installed for Marketplace refund requests, Vendor payout methods/requests and Work freelancer payout methods/requests.

**Live production data snapshot**
- One profile has the admin role.
- One support ticket and one support reply exist.
- No Vendor payout requests, Work freelancer payout requests, Academy instructor payout requests or Marketplace refund requests currently exist.
- `platform_audit_logs` currently contains zero rows. This is consistent with the absence of payout/refund requests in the live snapshot; it is not evidence that a live financial audit event has been exercised end-to-end.
- Because there are no current payout/refund requests, approval, rejection, paid-settlement and Paystack refund acceptance paths were source/catalog reviewed but not exercised with live financial actions.

**Separate least-privilege hardening finding**
- Production `product_reviews` and multiple Academy tables retain unnecessary anon/authenticated table-level `TRUNCATE`, `REFERENCES` and `TRIGGER` grants, despite RLS policies governing ordinary row access. RLS does not govern TRUNCATE, so these grants exceed the intended browser/API privilege surface and should be removed in a separately scoped, reviewed grant-hardening migration after confirming application dependencies. This review did not attempt a destructive operation, alter grants, or change the Academy module. The finding is recorded as a cross-cutting database hardening item, not as a confirmed successful API exploit.

**Status and boundaries**
- No confirmed Admin Centre authorization bypass or incorrect privileged RPC execute grant was found in the reviewed source/catalog evidence.
- The owner-only gate and server-side admin APIs are supported by source inspection and live database privilege inspection; this is not a new authenticated browser test of every Admin Centre screen.
- Real refund/payout state transitions remain untested because production contains no pending requests and no real money movement was authorized.
- The broader anon/authenticated TRUNCATE/REFERENCES/TRIGGER grants remain an outstanding least-privilege hardening task. No production changes were made during this review.


### NBJ Intelligence foundation (PR #91 — draft)
- Authenticated navigation-only assistant UI and server endpoint added on the feature branch.
- Persistent service-role-only hourly quota (10 requests per user), bounded request and response sizes, same-origin checks and provider timeout added.
- No account data access, payment actions or production activation included.
- Input and output moderation now fail closed. Trusted-origin unit tests added; the previous CI run passed, and the latest commit still requires CI verification.
- Production migration approval, trusted Render/custom-domain origin configuration, API credentials and controlled live acceptance remain outstanding. No production activation or completion claim.

### NBJ Intelligence — OpenRouter free pilot (pending)

- OpenRouter free router integration proposed after OpenAI quota failure. Uses only `openrouter/free`; no paid fallback or paid add-ons. OpenRouter key name verified on Render; value and live inference not verified.
- Existing origin, authentication, request-size and database quota controls retained. Local heuristic screening replaces remote moderation for the proposed pilot; it is not equivalent to comprehensive moderation and requires review before public deployment.
- Free capacity is shared and limited; do not treat as production-ready or a guaranteed service. Review provider privacy, model behavior and safety before public launch. Verify payout navigation and multi-turn behavior separately.
- Production deployment and successful live assistant response remain unverified.

### NBJ Intelligence phase one — in review

- Added curated platform navigation knowledge and bounded recent conversation context (up to six messages; no persistent history).
- Added vendor product description drafting from vendor-provided facts, with explicit review and use action. Existing product save/publish flow unchanged.
- Uses existing authenticated, rate-limited OpenRouter free endpoint. No database migration. Automated CI and live acceptance pending.
- OpenRouter free capacity remains shared and limited. Local screening is not comprehensive moderation; provider privacy and safety review remain outstanding. Do not send sensitive account data or treat generated product claims as verified.


### 2026-12-29 — NBJ Intelligence phase-one follow-up
- Reviewed existing conversation context, curated knowledge and Vendor Centre product-writing integration. No rebuild of product save, upload or publish flow.
- Branch `fix/nbj-intelligence-phase-one`: prevent stale product drafts from being applied after product facts/type change; require explicit confirmation before replacing an existing description; reject overlong facts rather than silently truncating. Clarify that chat context is session-only and may be sent to the AI provider. Align history bounds and product prompt formatting.
- Source commits: 02d87c1b7ac01ce1ce70d17f26d7787497a5157e, 7446dc26c2f4dcea026ffa6d5b6021e35ada6d7b, 06a1fa08c934cc93fc10331957a5ebb1215cebdf.
- Verification: source inspection only at time of entry; CI, authenticated browser acceptance and production deployment pending. No migration, payment or production data changes. OpenRouter free capacity and incomplete heuristic safety screening remain limitations. Verify provider privacy and improve moderation before public scale.


### 2026-12-29 — NBJ Intelligence platform-wide capability improvements (PR pending)
- Expanded the verified assistant guide beyond basic navigation to cover Marketplace buyer/seller journeys, Vendor Centre, Academy learners/instructors, NBJ Work candidates/employers, NBJ Business and Discover Business, writing support and safe capability boundaries.
- Reworked the assistant response instructions to prioritize substantive, structured answers, useful follow-up understanding, grounded platform guidance and ready-to-use writing. Increased the normal response budget from 400 to 1,000 tokens and product-description budget from 300 to 500 tokens.
- Added current-page context to chat requests and quick-start prompts for Marketplace, Vendor Centre, Academy, Work, Business and writing support. Added readable rendering for basic Markdown bold, headings and ordered/bulleted lines to prevent literal formatting artifacts.
- Made the existing Vendor Centre product-description control easier to identify and clarified its location and that it does not publish listings. Existing product save/publish workflow remains unchanged.
- Source changes are on branch feat/nbj-intelligence-platform-wide. Automated CI, build/typecheck, production deployment and authenticated live acceptance remain pending. OpenRouter free capacity remains shared and non-guaranteed; current heuristic screening is not comprehensive moderation. No database migration, payment flow, payout, or production data was changed.


### NBJ Intelligence — Work and Academy writing integration (2026-12-29)

- Added a reusable, review-before-use NBJ Intelligence writing panel for existing forms; generated content is not auto-saved or published.
- Added AI-assisted opportunity-description drafting to the existing NBJ Work employer job form, using the entered title, type, work setting, location and compensation/application details as context.
- Added AI-assisted course-description drafting to the existing NBJ Academy instructor course form, using the entered course title, summary, category, level and language.
- Extended the existing authenticated, origin-checked, quota-limited NBJ Intelligence API with a bounded writing mode. No database schema, payment, payout or existing publishing workflow changes.
- Provider remains OpenRouter free routing; availability and quality depend on shared free model capacity. Deployment and live acceptance checks remain pending until this change is merged and deployed.


### NBJ Intelligence — vendor response reliability (2026-12-29)

- Investigated the Vendor Centre product-description assistant. The API's `No response available` message is returned when the upstream free-model provider responds without usable message content; Render logs also show a prior OpenRouter HTTP 429 capacity/rate-limit event. This points to shared free-provider availability, not a product-form save or publishing failure.
- Added one bounded retry for temporary OpenRouter capacity/server errors and empty responses, normalized supported text-block response content, and replaced the empty-response message with actionable feedback. No extra user quota is claimed for the retry.
- Improved Vendor Centre AI panel typography and readable Markdown rendering for generated descriptions. Existing source-change guard and confirmation before replacing a description are preserved.
- Added NBJ Intelligence-assisted business profile description drafting to the existing NBJ Business workspace form. The owner reviews and chooses whether to use the draft; the existing save flow remains unchanged.
- No database, payment, payout, product publishing or business save logic changed. OpenRouter free routing remains subject to shared capacity.


## 2026-12-29 — Render build failure correction
- **Found:** PR #98 deployment failed Next.js type validation because `app/vendor/products/page.tsx` accidentally default-exported the `renderAiDraft` helper (returning a string-prop function) instead of the page component.
- **Fix prepared:** keep `renderAiDraft` as a local helper and default-export `VendorProductsPage`; no product listing, storage, publishing, payment, payout, or database behavior changed.
- **Status:** correction committed to `fix/nbj-vendor-products-page-export`; awaiting review/merge and a successful Render deployment.


### NBJ Intelligence — Business Enquiries and Opportunities assistance (2026-12-29)
- Added an AI-assisted reply drafting panel to each existing business enquiry. It uses the enquiry subject/message and business name as context; the owner reviews the draft and can open their email app with the draft inserted. The assistant does not send the email or change enquiry status.
- Added an AI-assisted full-description writer to the existing Business Opportunities publishing form. It uses entered opportunity details and returns a draft for owner review; the existing publish action remains separate.
- Updated the shared writing assistant wording and action label to disclose that supplied context is sent to the AI provider when generating a draft, advise against including sensitive details, and clarify that drafts are not saved, published or sent automatically.
- Updated the verified NBJ Intelligence guide with the existing Business Enquiries and Business Opportunities routes and workflows.
- No database, enquiry records, opportunity records, payments, payouts or existing publish/status workflows were changed. This change requires CI, merge, Render deployment and focused acceptance checks.


### NBJ Intelligence — My Account and customer-support guidance (2026-12-29)
- Expanded the assistant's verified knowledge with existing account sign-in/registration/reset, profile/settings, orders/downloads, Work applications, professional profile, notifications, support tickets and Help Centre routes.
- Added grounded troubleshooting guidance for missing downloads, pending payments, refund requests, physical fulfilment and online-service delivery. The assistant is explicitly prevented from implying it can inspect private records, promise refunds, or perform account/financial actions.
- No account UI, order, refund, payment, payout, support-ticket, database or migration workflow changed. Source review only; CI, production deployment and authenticated response quality remain to be verified.


### NBJ Intelligence — Goal-based cross-platform journeys (2026-12-29)
- Added outcome-led journeys for selling, finding work/getting hired, learning/teaching, business growth/partnerships, buying/accessing purchases and account support.
- The guide connects existing module routes in a practical sequence and explicitly separates user actions from assistant capabilities; it avoids claiming access to private records or promising business, hiring, learning, payment or payout outcomes.
- Knowledge-only change. No UI, database, payment, payout, account or module workflow changed. Source review only; CI, Render deployment and user acceptance remain to be verified.


### NBJ Intelligence — automated regression baseline (2026-12-29)
- Extracted the assistant's limited input-screening check and provider-response normalization into deterministic, independently testable helpers.
- Added Vitest regression coverage for common credential/payment-card and prompt-extraction patterns, ordinary safe prompts, plain-text provider responses, text-block responses and empty/unsupported provider content.
- Updated the API route to use the tested helpers. Text blocks are joined with real newline characters; no live provider call is used by these unit tests.
- Existing GitHub Actions CI already runs npm run test, TypeScript typecheck and production build on pull requests and pushes to main; no duplicate workflow was added.
- Verification status: source committed on branch test/nbj-intelligence-safety-regression; CI and PR review are pending. These tests cover only deterministic helper behavior and do not establish comprehensive moderation or end-to-end provider reliability. No database, payment, payout or customer data changed.


### 2026-12-29 — Live database privilege re-check and business helper hardening
- Re-queried production table grants: no `TRUNCATE`, `REFERENCES` or `TRIGGER` privileges are currently granted to `anon` or `authenticated` on public tables. The earlier broad table-grant finding is resolved in the current live database.
- Re-checked the 13 public tables flagged by the advisor as RLS-enabled without policies. All 13 currently deny direct SELECT/INSERT/UPDATE/DELETE to both browser roles; these are intentionally service/server-only tables, so no blanket policies were added.
- Reviewed live SECURITY DEFINER function ACLs and definitions. Public directory, public storefront, public opportunity, public candidate search, published course-review and certificate-verification functions are intentionally public read/verification endpoints. Authenticated operational RPCs inspected have an empty search_path and explicit signed-in ownership/role checks.
- Found two business authorization predicates with unnecessary anonymous EXECUTE inherited from default grants: `can_manage_business_workspace(uuid)` and `is_business_workspace_member(uuid)`. Their application use is in authenticated RLS policies and authenticated business workflows; no anonymous workflow needs them.
- Prepared migration `0124_restrict_anonymous_business_helpers.sql` to revoke EXECUTE from both `PUBLIC` and `anon`, while retaining EXECUTE for `authenticated`. This does not change row policies or signed-in business access.
- Preserved anonymous EXECUTE on `is_admin()` because an existing product-review RLS policy calls it for anonymous reads; preserved other public read/verification RPCs.
- **Status:** migration prepared on branch security/restrict-anonymous-business-helpers; PR, production application and post-change privilege verification pending. No live database grants have been changed yet. No payment, payout, order, product, or customer data was changed.


### 2026-12-29 — Business helper grant hardening applied and verified
- PR #106 merged: restrict anonymous EXECUTE on `can_manage_business_workspace(uuid)` and `is_business_workspace_member(uuid)`.
- Applied production migration `0124_restrict_anonymous_business_helpers`; Supabase migration ledger records version `20261229173216`.
- Post-migration privilege query confirms for both functions: `anon_can_execute = false`, `authenticated_can_execute = true`, `service_role_can_execute = true`.
- No table grants, RLS policies, business membership records, payment, payout, order or customer data were changed. Authenticated business access remains granted.


### 2026-12-29 — NBJ Academy anonymous-access hardening (PR #107)
- Production catalog review found Academy policies for certificates, enrolments, lesson progress, instructor course/lesson management, quiz attempts/questions/answer keys and sections/quizzes assigned to the database `public` role even though their predicates require `auth.uid()`. The existing row-ownership checks were present; this was unnecessary role exposure, not a demonstrated anonymous bypass.
- PR #107 merged; migration `0125_harden_academy_anonymous_access.sql` applied to production. Supabase migration ledger records version `20261229174431`.
- Post-migration verification: all 15 targeted authenticated-only policies now target `authenticated` (zero remain assigned to `public`); anonymous Academy INSERT/UPDATE/DELETE grants = 0; anonymous SELECT grants on the nine private student/instructor/quiz tables = 0.
- Preserved public SELECT policies for published courses, published course reviews, published curriculum and preview lessons. Anonymous EXECUTE on the dedicated public certificate-verification function remains enabled.
- Work tables remain restricted to intended public job/profile reads; no Work policy or grant was changed in this migration.
- No course, student, certificate, payment, payout or Work records changed. This verifies database policy/grant state, not a new two-account browser acceptance test.


### 2026-12-29 — NBJ Work public-profile column hardening (PR #108)
- Source/catalog review found anonymous direct SELECT on `work_candidate_profiles`, which exposes the internal `user_id` column despite public candidate pages using the narrower `search_public_work_candidates` and `get_public_work_candidate` RPCs.
- Public employer-profile SELECT also exposed the internal `owner_id` column. Public pages need only company identity, description, website/logo and verification fields; the opportunity page used `owner_id` only to detect the employer's own listing.
- PR #108 merged; migration `0126_restrict_public_work_profile_columns.sql` applied to production. Supabase migration ledger records version `20261229174702`.
- Post-migration checks confirm: anon cannot SELECT candidate-profile table; anon can still execute both public candidate directory/profile RPCs; anon can SELECT employer public fields but cannot SELECT `owner_id`; authenticated retains owner_id access and can execute the new `is_work_job_owner(uuid)` helper; anon cannot execute that helper.
- Existing candidate/employer ownership RLS policies, job-application self-application database guard, private CV storage and employer application authorization remain in place.
- **Status:** database grants and helper ACL verified. Render deployment for the page change is in progress and GitHub CI is still running; public page and signed-in ownership behavior have not yet been browser-verified. No candidate, employer, application, CV, job or payment records changed.


### 2026-12-30 — Work and Academy storage authorization review
- PR #108 database migration 0126 verified in production; Render deployment dep-dcpv44rqlpks73btr3tg confirmed live. Latest register commit CI run 412 passed.
- Production storage review: academy-materials, work-candidate-files, and work-employer-verification buckets all have public=false. No broad anonymous/PUBLIC storage policy was returned by the targeted policy check.
- Academy material reads are restricted to authenticated instructors, enrolled students, and authenticated preview access; instructor writes require course ownership. Work candidate files are owner-accessible; employer CV reads require a matching application and job ownership. Employer verification evidence is restricted to its owner or an administrator.
- No storage policies or files changed. Browser-level cross-account access testing and Auth leaked-password protection configuration remain unverified.


### 2026-12-30 — NBJ Intelligence private Academy summary (proposed)
- Added explicit signed-in learning summary: enrollment count, five recent course titles/statuses where accessible, and completed lesson record count for those five enrollments.
- Uses session-bound Supabase client and student_id ownership filter; no service role or browser-supplied user ID. No writes, transactions, or external AI-provider access for this lookup.
- Private summary messages are excluded from subsequent AI-provider conversation history. General chat remains separate.
- Pending PR review, CI and deployment; cross-account isolation and signed-in browser acceptance not yet verified. Other account modules remain out of scope.

## 2026-12-30 — NBJ Intelligence private Marketplace order summary

- Added an explicit customer action to display up to five recent order references, payment statuses and fulfillment statuses, plus the total order count. Full order details remain on My Orders.
- The endpoint uses the authenticated Supabase session and filters by the verified customer ID. Production orders RLS was inspected and confirmed enabled with a customer-own SELECT policy. No service role, external AI call, payment mutation or order mutation is used. Private messages are excluded from general AI chat history.
- Source changes committed; CI, deployment and authenticated/cross-account browser acceptance remain pending. Existing checkout and payment flows are unchanged.

## 2026-12-30 — NBJ Intelligence private Work application summary

- Added an explicit candidate-only action showing total applications and up to five recent opportunity titles and statuses. CVs, cover letters, messages, employer notes and interview details are not fetched.
- Uses the verified Supabase session, applicant ID filter and existing RLS; private chat entries are excluded from general AI history. No external AI provider, privileged client or application mutation.
- Source changes committed; CI, deployment and signed-in/cross-account browser acceptance remain pending.


- Vendor Intelligence: session-scoped approved-vendor listing and order-line summary added; no customer details, payouts or AI-provider transmission. CI and authenticated browser verification pending.


- Business Intelligence: private managed-workspace enquiry, opportunity and connection summary implemented; excludes confidential messages, contact and financial data. CI and authenticated browser verification pending.


## 2026-12-30 — Work opportunity relevance (proposed)

- Source implemented on `feat/work-opportunity-relevance`: explainable keyword ranking on the existing Work listing search and unit tests. Uses explicit user search terms and public listings only; no profile personalization, external AI, application changes or database migration.
- PR #115 merged as 848f01e5ee821c6c0316eeed85704adf76174fbc. Render deploy dep-dcqjpkmk1f9s73916c6g is live (finished 2026-12-30T17:19:42Z). Browser acceptance and CI status remain unverified.
