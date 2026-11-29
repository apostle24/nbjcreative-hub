-- Extend the account notification inbox to cover NBJ Work hiring activity.
-- Keep Work events in the existing account inbox rather than creating another
-- notification table or a parallel notification page.

alter table public.customer_notifications
  drop constraint if exists customer_notifications_notification_type_check;

alter table public.customer_notifications
  add constraint customer_notifications_notification_type_check
  check (notification_type in (
    'order_paid', 'download_ready', 'review_status', 'account',
    'announcement', 'work_application'
  ));

create or replace function public.notify_work_application_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job_title text;
  v_employer_owner uuid;
  v_title text;
  v_message text;
begin
  select jp.title, ep.owner_id
    into v_job_title, v_employer_owner
  from public.work_job_posts jp
  join public.work_employer_profiles ep on ep.id = jp.employer_id
  where jp.id = new.job_id;

  if tg_op = 'INSERT' then
    if v_employer_owner is not null and v_employer_owner <> new.applicant_id then
      insert into public.customer_notifications(customer_id, notification_type, title, message, action_url)
      values (
        v_employer_owner, 'work_application', 'New job application received',
        'A candidate has applied for ' || coalesce(v_job_title, 'one of your jobs') || '. Review the application in NBJ Work.',
        '/work/employer/applications'
      );
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    if new.status = 'withdrawn' then
      if v_employer_owner is not null and v_employer_owner <> new.applicant_id then
        insert into public.customer_notifications(customer_id, notification_type, title, message, action_url)
        values (
          v_employer_owner, 'work_application', 'A candidate withdrew an application',
          'A candidate withdrew their application for ' || coalesce(v_job_title, 'one of your jobs') || '.',
          '/work/employer/applications'
        );
      end if;
    elsif new.status in ('viewed', 'shortlisted', 'interviewing', 'accepted', 'rejected') then
      v_title := case new.status
        when 'viewed' then 'Your application was viewed'
        when 'shortlisted' then 'You have been shortlisted'
        when 'interviewing' then 'Interview update'
        when 'accepted' then 'Your application was accepted'
        when 'rejected' then 'Application status update'
      end;

      v_message := case new.status
        when 'viewed' then 'An employer has viewed your application for ' || coalesce(v_job_title, 'a job') || '.'
        when 'shortlisted' then 'You have been shortlisted for ' || coalesce(v_job_title, 'a job') || '.'
        when 'interviewing' then 'The employer has moved your application for ' || coalesce(v_job_title, 'a job') || ' to the interview stage.'
        when 'accepted' then 'Your application for ' || coalesce(v_job_title, 'a job') || ' has been accepted. Check your application details for next steps.'
        when 'rejected' then 'The employer has updated the status of your application for ' || coalesce(v_job_title, 'a job') || '.'
      end;

      insert into public.customer_notifications(customer_id, notification_type, title, message, action_url)
      values (new.applicant_id, 'work_application', v_title, v_message, '/account/work-applications');
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.notify_work_application_activity() from public, anon, authenticated;

drop trigger if exists work_application_activity_notification on public.work_job_applications;
create trigger work_application_activity_notification
after insert or update of status on public.work_job_applications
for each row execute function public.notify_work_application_activity();

-- Use the purchase-time vendor snapshot for paid-order alerts. Fall back to the
-- current product vendor only for legacy order items without a snapshot.
create or replace function public.notify_vendors_of_paid_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v record;
begin
  if new.payment_status = 'paid' and old.payment_status is distinct from 'paid' then
    for v in
      select distinct vp.id as vendor_id
      from public.order_items oi
      left join public.products p on p.id = oi.product_id
      join public.vendor_profiles vp on vp.id = coalesce(oi.vendor_id, p.vendor_id)
      where oi.order_id = new.id
        and vp.status = 'approved'
    loop
      insert into public.vendor_notifications(vendor_id, notification_type, title, message, action_url)
      values (
        v.vendor_id, 'new_order', 'You have a new paid order',
        'A customer order includes one or more of your products. Open your sales dashboard for details.',
        '/vendor/sales'
      );
    end loop;
  end if;
  return new;
end;
$$;

revoke all on function public.notify_vendors_of_paid_order() from public, anon, authenticated;
