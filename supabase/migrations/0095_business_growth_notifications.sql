-- Notify business workspace managers when opportunity and connection activity occurs.
-- Uses the existing account notification type; no new notification schema is required.

create or replace function public.notify_business_growth_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_workspace_id uuid;
  v_business_name text;
  v_opportunity_title text;
  v_status_label text;
  v_recipient_id uuid;
begin
  if tg_table_name = 'business_opportunity_responses' then
    if tg_op = 'INSERT' then
      select o.workspace_id, o.title, w.business_name
        into v_workspace_id, v_opportunity_title, v_business_name
      from public.business_opportunities o
      join public.business_workspaces w on w.id = o.workspace_id
      where o.id = new.opportunity_id;

      for v_recipient_id in
        select distinct recipients.user_id
        from (
          select w.owner_id as user_id
          from public.business_workspaces w
          where w.id = v_workspace_id
          union
          select m.user_id
          from public.business_workspace_members m
          where m.workspace_id = v_workspace_id
            and m.role in ('admin','manager')
        ) recipients
        where recipients.user_id <> new.respondent_user_id
      loop
        insert into public.customer_notifications
          (customer_id, notification_type, title, message, action_url)
        values
          (v_recipient_id, 'account', 'New business opportunity response',
           'A user has expressed interest in "' || coalesce(v_opportunity_title,'your opportunity') ||
           '". Review the response in ' || coalesce(v_business_name,'your business') || '.',
           '/business/opportunities');
      end loop;
    elsif old.status is distinct from new.status then
      v_status_label := case new.status
        when 'reviewing' then 'is being reviewed'
        when 'accepted' then 'has been accepted'
        when 'declined' then 'was declined'
        when 'withdrawn' then 'was withdrawn'
        else 'was updated'
      end;
      if new.respondent_user_id is distinct from v_actor_id then
        select o.title, w.business_name
          into v_opportunity_title, v_business_name
        from public.business_opportunities o
        join public.business_workspaces w on w.id = o.workspace_id
        where o.id = new.opportunity_id;

        insert into public.customer_notifications
          (customer_id, notification_type, title, message, action_url)
        values
          (new.respondent_user_id, 'account', 'Business opportunity response updated',
           'Your response to "' || coalesce(v_opportunity_title,'a business opportunity') ||
           '" ' || v_status_label || ' by ' || coalesce(v_business_name,'the business') || '.',
           '/business-opportunities');
      end if;
    end if;
  elsif tg_table_name = 'business_connections' then
    if tg_op = 'INSERT' then
      select owner_id, business_name
        into v_workspace_id, v_business_name
      from public.business_workspaces
      where id = new.target_workspace_id;

      for v_recipient_id in
        select distinct recipients.user_id
        from (
          select w.owner_id as user_id
          from public.business_workspaces w
          where w.id = new.target_workspace_id
          union
          select m.user_id
          from public.business_workspace_members m
          where m.workspace_id = new.target_workspace_id
            and m.role in ('admin','manager')
        ) recipients
        where recipients.user_id <> new.requested_by
      loop
        insert into public.customer_notifications
          (customer_id, notification_type, title, message, action_url)
        values
          (v_recipient_id, 'account', 'New business connection request',
           'A business has requested to connect with ' || coalesce(v_business_name,'your business') ||
           '. Review the request in Business Connections.',
           '/business/connections');
      end loop;
    elsif old.status is distinct from new.status
      and new.status in ('accepted','declined')
    then
      v_status_label := case new.status when 'accepted' then 'accepted' else 'declined' end;
      select owner_id, business_name
        into v_workspace_id, v_business_name
      from public.business_workspaces
      where id = new.requester_workspace_id;

      for v_recipient_id in
        select distinct recipients.user_id
        from (
          select w.owner_id as user_id
          from public.business_workspaces w
          where w.id = new.requester_workspace_id
          union
          select m.user_id
          from public.business_workspace_members m
          where m.workspace_id = new.requester_workspace_id
            and m.role in ('admin','manager')
        ) recipients
        where recipients.user_id <> coalesce(v_actor_id,new.requested_by)
      loop
        insert into public.customer_notifications
          (customer_id, notification_type, title, message, action_url)
        values
          (v_recipient_id, 'account', 'Business connection request updated',
           'Your business connection request was ' || v_status_label ||
           '. Review the update in ' || coalesce(v_business_name,'your business') || '.',
           '/business/connections');
      end loop;
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.notify_business_growth_activity() from public, anon, authenticated;

drop trigger if exists business_opportunity_responses_notify on public.business_opportunity_responses;
create trigger business_opportunity_responses_notify
after insert or update of status on public.business_opportunity_responses
for each row execute function public.notify_business_growth_activity();

drop trigger if exists business_connections_notify on public.business_connections;
create trigger business_connections_notify
after insert or update of status on public.business_connections
for each row execute function public.notify_business_growth_activity();
