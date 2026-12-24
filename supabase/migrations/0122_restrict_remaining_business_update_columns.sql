-- Restrict browser UPDATE privileges to existing Business workflows.
-- RLS policies, SELECT/INSERT/DELETE grants and timestamp triggers remain unchanged.

revoke update on table public.business_budgets from authenticated;
grant update (status) on table public.business_budgets to authenticated;

revoke update on table public.business_financial_transactions from authenticated;
grant update (status, voided_at) on table public.business_financial_transactions to authenticated;

revoke update on table public.business_opportunities from authenticated;
grant update (status) on table public.business_opportunities to authenticated;

-- owner_id is included in the existing workspace profile payload. The RLS policy
-- prevents owners from transferring ownership; administrators retain their existing path.
revoke update on table public.business_workspaces from authenticated;
grant update (owner_id, business_name, business_slug, description, industry, country, city, website_url, contact_email, contact_phone, default_currency, is_public, status) on table public.business_workspaces to authenticated;
