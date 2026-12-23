-- Notify the intended recipient whenever a support ticket or reply arrives.
-- Notifications use the existing customer_notifications inbox, whose RLS allows
-- recipients to read their own rows and platform admins to read admin alerts.

alter table public.customer_notifications
  drop constraint if exists customer_notifications_notification_type_check;

alter table public.customer_notifications
  add constraint customer_notifications_notification_type_check
  check (notification_type = any (array[
    'order_paid',
    'download_ready',
    'review_status',
    'account',
    'announcement',
    'work_application',
    'refund_status',
    'support_request',
    'support_reply'
  ]::text[]));

create or replace function public.notify_admins_of_support_ticket()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.customer_notifications(
    customer_id, notification_type, title, message, action_url
  )
  select
    p.id,
    'support_request',
    'New customer support request',
    'A customer submitted a support request: ' || new.subject,
    '/admin/support'
  from public.profiles p
  where p.role = 'admin';

  return new;
end;
$$;

revoke all on function public.notify_admins_of_support_ticket()
  from public, anon, authenticated;

drop trigger if exists support_ticket_admin_notification
  on public.support_messages;

create trigger support_ticket_admin_notification
after insert on public.support_messages
for each row execute function public.notify_admins_of_support_ticket();

create or replace function public.notify_support_reply_recipient()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer_id uuid;
  v_subject text;
begin
  select t.customer_id, t.subject
    into v_customer_id, v_subject
  from public.support_messages t
  where t.id = new.ticket_id;

  if new.sender_role = 'admin' then
    if v_customer_id is not null then
      insert into public.customer_notifications(
        customer_id, notification_type, title, message, action_url
      )
      values (
        v_customer_id,
        'support_reply',
        'Support team replied to your request',
        'There is a new reply on your support request: ' ||
          coalesce(v_subject, 'Support request'),
        '/account/support'
      );
    end if;
  elsif new.sender_role = 'customer' then
    insert into public.customer_notifications(
      customer_id, notification_type, title, message, action_url
    )
    select
      p.id,
      'support_reply',
      'Customer replied to a support request',
      'A customer sent a new reply on: ' ||
        coalesce(v_subject, 'Support request'),
      '/admin/support'
    from public.profiles p
    where p.role = 'admin';
  end if;

  return new;
end;
$$;

revoke all on function public.notify_support_reply_recipient()
  from public, anon, authenticated;

drop trigger if exists support_reply_recipient_notification
  on public.support_replies;

create trigger support_reply_recipient_notification
after insert on public.support_replies
for each row execute function public.notify_support_reply_recipient();

comment on function public.notify_admins_of_support_ticket() is
  'Creates an in-app customer_notifications alert for each platform admin when a new support ticket is submitted.';
comment on function public.notify_support_reply_recipient() is
  'Creates an in-app support reply alert for the other party: customer replies notify admins; admin replies notify the ticket customer.';
