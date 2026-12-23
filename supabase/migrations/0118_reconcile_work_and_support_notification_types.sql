-- Final reconciliation after the Work and Support notification migrations.
-- Keep every notification type introduced by either feature.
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
    'work_message',
    'support_request',
    'support_reply'
  ]::text[]));
