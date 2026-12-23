-- NBJ Business: narrow direct table privileges to the operations required by
-- current workspace, budget and financial-record flows. Existing RLS policies
-- continue to enforce workspace membership and manager/owner boundaries.
--
-- Public business enquiry submissions use the service-role API route and the
-- SECURITY DEFINER RPC below. Correct the email-domain separator expression so
-- ordinary addresses such as a@example.com pass database validation.

revoke all privileges on table
  public.business_budgets,
  public.business_financial_transactions,
  public.business_workspace_members,
  public.business_workspaces
from anon, authenticated;

-- Budgets and financial transactions: authenticated workspace members may
-- select, create and update only rows permitted by the existing RLS policies.
-- Anonymous clients receive no direct access to either private table.
grant select, insert, update on table public.business_budgets to authenticated;
grant select, insert, update on table public.business_financial_transactions to authenticated;

-- Membership rows are read by signed-in workspace members. Membership changes
-- remain mediated by the existing invitation/admin server-side flows.
grant select on table public.business_workspace_members to authenticated;

-- Public directory reads remain available; workspace writes remain authenticated
-- and are restricted by the existing owner/admin RLS policies.
grant select on table public.business_workspaces to anon;
grant select, insert, update on table public.business_workspaces to authenticated;

create or replace function public.submit_business_enquiry(
  p_business_slug text,
  p_sender_name text,
  p_sender_email text,
  p_sender_phone text,
  p_subject text,
  p_message text
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_workspace_id uuid;
  v_enquiry_id uuid;
begin
  if p_business_slug is null or char_length(trim(p_business_slug)) < 2 then
    raise exception 'Business profile is invalid.';
  end if;

  if p_sender_name is null or char_length(trim(p_sender_name)) not between 2 and 120 then
    raise exception 'Enter your name (2 to 120 characters).';
  end if;

  if p_sender_email is null
     or char_length(trim(p_sender_email)) not between 5 and 254
     or trim(p_sender_email) !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' then
    raise exception 'Enter a valid email address.';
  end if;

  if p_sender_phone is not null and char_length(trim(p_sender_phone)) > 40 then
    raise exception 'Phone number is too long.';
  end if;

  if p_subject is null or char_length(trim(p_subject)) not between 2 and 160 then
    raise exception 'Enter a subject (2 to 160 characters).';
  end if;

  if p_message is null or char_length(trim(p_message)) not between 10 and 5000 then
    raise exception 'Your message must be between 10 and 5,000 characters.';
  end if;

  select b.id into v_workspace_id
  from public.business_workspaces b
  where b.business_slug = lower(trim(p_business_slug))
    and b.is_public = true
    and b.status = 'active'
  limit 1;

  if v_workspace_id is null then
    raise exception 'This business is not currently accepting public enquiries.';
  end if;

  insert into public.business_enquiries (
    workspace_id, sender_name, sender_email, sender_phone, subject, message
  )
  values (
    v_workspace_id,
    trim(p_sender_name),
    lower(trim(p_sender_email)),
    nullif(trim(coalesce(p_sender_phone, '')), ''),
    trim(p_subject),
    trim(p_message)
  )
  returning id into v_enquiry_id;

  return v_enquiry_id;
end;
$function$;

comment on table public.business_budgets is
  'NBJ Business budgets. Authenticated workspace access and manager writes are enforced by existing RLS policies; anonymous direct table access is disabled.';
comment on table public.business_financial_transactions is
  'NBJ Business financial records. Authenticated workspace access and manager writes are enforced by existing RLS policies; anonymous direct table access is disabled.';
comment on table public.business_workspace_members is
  'NBJ Business workspace membership. Authenticated read access is constrained by existing membership RLS; membership changes are mediated by approved server-side flows.';
comment on table public.business_workspaces is
  'NBJ Business workspaces. Public reads are limited to active public workspaces by RLS; authenticated writes are owner/admin constrained.';
