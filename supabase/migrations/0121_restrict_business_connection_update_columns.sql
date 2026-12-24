-- Restore the original 0087 column-level privileges, expanded to table-wide UPDATE by 0101.
-- The Business connections page updates both status and responded_at.
-- Existing RLS policies and the updated_at trigger remain unchanged.
revoke update on table public.business_connections from authenticated;
grant update (status, responded_at) on table public.business_connections to authenticated;
