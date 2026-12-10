-- Record which administrator reviewed and completed each vendor payout.
alter table public.vendor_payout_requests
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null,
  add column if not exists paid_by uuid references public.profiles(id) on delete set null;

create index if not exists vendor_payout_requests_reviewed_by_idx
  on public.vendor_payout_requests(reviewed_by) where reviewed_by is not null;
create index if not exists vendor_payout_requests_paid_by_idx
  on public.vendor_payout_requests(paid_by) where paid_by is not null;
