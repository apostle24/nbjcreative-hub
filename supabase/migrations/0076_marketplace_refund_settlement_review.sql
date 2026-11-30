-- 0076: preserve Marketplace refund requests that need seller-settlement review.
-- The administrator attestation records who confirmed external seller recovery
-- before NBJ submits a customer refund to Paystack.
alter table public.marketplace_refund_requests
  add column if not exists seller_settlement_conflict_at_request boolean not null default false,
  add column if not exists seller_settlement_reconciled_at timestamptz,
  add column if not exists seller_settlement_reconciled_by uuid references auth.users(id) on delete restrict;

create index if not exists marketplace_refund_requests_settlement_review_idx
  on public.marketplace_refund_requests(seller_settlement_conflict_at_request, status, requested_at desc)
  where seller_settlement_conflict_at_request = true;

comment on column public.marketplace_refund_requests.seller_settlement_conflict_at_request is
  'True when a vendor/currency payout conflict existed when the customer submitted the refund request; the request remains queued for manual review.';
comment on column public.marketplace_refund_requests.seller_settlement_reconciled_at is
  'Timestamp when the platform administrator explicitly confirmed seller settlement was recovered or otherwise reconciled outside NBJCreative Hub before submitting the customer refund.';
comment on column public.marketplace_refund_requests.seller_settlement_reconciled_by is
  'Administrator who explicitly confirmed external seller settlement reconciliation.';
