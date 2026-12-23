-- Keep all notification types introduced by the merged Work and Support migrations.
-- 0104 adds work_message; 0110 adds support_request and support_reply.
-- This follow-up must run after both migrations so neither feature is disabled.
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