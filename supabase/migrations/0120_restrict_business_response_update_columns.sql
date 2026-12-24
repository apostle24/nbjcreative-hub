-- Restore the status-only UPDATE privilege originally defined in migration 0086.
-- Migration 0101 unintentionally granted table-wide UPDATE. Existing RLS
-- policies continue to control which response statuses each participant may set.
-- The existing BEFORE UPDATE trigger maintains updated_at automatically.

revoke update on table public.business_opportunity_responses from authenticated;
grant update (status) on table public.business_opportunity_responses to authenticated;
