-- Allow the existing NBJ Work conversation API to create inbox alerts.
-- The account notifications page already reads customer_notifications for Work.
-- Keep all previously supported Marketplace and NBJ Work notification types.
alter table public.customer_notifications
  drop constraint if exists customer_notifications_notification_type_check;

alter table public.customer_notifications
  add constraint customer_notifications_notification_type_check
  check (notification_type in (
    'order_paid',
    'download_ready',
    'review_status',
    'account',
    'announcement',
    'work_application',
    'refund_status',
    'work_message'
  ));
