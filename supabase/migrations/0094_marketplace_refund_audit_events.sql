create or replace function public.capture_payout_audit_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_action text;
  v_entity_type text;
  v_entity_id text;
  v_before jsonb;
  v_after jsonb;
  v_metadata jsonb := '{}'::jsonb;
begin
  if tg_table_name = 'vendor_payout_requests' then
    v_entity_type := 'vendor_payout_request';
    v_entity_id := new.id::text;
    if tg_op = 'INSERT' then
      select owner_id into v_actor_id from public.vendor_profiles where id = new.vendor_id;
      v_action := 'vendor_payout.requested';
      v_after := jsonb_build_object('status',new.status,'amount',new.amount,'currency',new.currency);
      v_metadata := jsonb_build_object('method_type',new.payout_method_snapshot->>'method_type');
    elsif old.status is distinct from new.status then
      v_actor_id := coalesce(new.paid_by,new.reviewed_by);
      v_action := 'vendor_payout.' || new.status;
      v_before := jsonb_build_object('status',old.status);
      v_after := jsonb_build_object('status',new.status,'amount',new.amount,'currency',new.currency);
      v_metadata := jsonb_build_object('method_type',new.payout_method_snapshot->>'method_type');
    else
      return new;
    end if;
  elsif tg_table_name = 'work_freelancer_payout_requests' then
    v_entity_type := 'work_freelancer_payout_request';
    v_entity_id := new.id::text;
    if tg_op = 'INSERT' then
      v_actor_id := new.freelancer_id;
      v_action := 'work_freelancer_payout.requested';
      v_after := jsonb_build_object('status',new.status,'amount',new.amount,'currency',new.currency);
      v_metadata := jsonb_build_object('method_type',new.payout_method_snapshot->>'method_type');
    elsif old.status is distinct from new.status then
      v_actor_id := coalesce(new.paid_by,new.reviewed_by);
      v_action := 'work_freelancer_payout.' || new.status;
      v_before := jsonb_build_object('status',old.status);
      v_after := jsonb_build_object('status',new.status,'amount',new.amount,'currency',new.currency);
      v_metadata := jsonb_build_object('method_type',new.payout_method_snapshot->>'method_type');
    else
      return new;
    end if;
  elsif tg_table_name = 'vendor_payout_methods' then
    v_entity_type := 'vendor_payout_method';
    v_entity_id := new.vendor_id::text;
    select owner_id into v_actor_id from public.vendor_profiles where id = new.vendor_id;
    v_action := case when tg_op = 'INSERT' then 'vendor_payout_method.created' else 'vendor_payout_method.updated' end;
    if tg_op = 'UPDATE' then
      v_before := jsonb_build_object('method_type',old.method_type,'country_code',old.country_code,'currency',old.currency,'provider_name',old.provider_name);
    end if;
    v_after := jsonb_build_object('method_type',new.method_type,'country_code',new.country_code,'currency',new.currency,'provider_name',new.provider_name);
  elsif tg_table_name = 'work_freelancer_payout_methods' then
    v_entity_type := 'work_freelancer_payout_method';
    v_entity_id := new.freelancer_id::text;
    v_actor_id := new.freelancer_id;
    v_action := case when tg_op = 'INSERT' then 'work_freelancer_payout_method.created' else 'work_freelancer_payout_method.updated' end;
    if tg_op = 'UPDATE' then
      v_before := jsonb_build_object('method_type',old.method_type,'country_code',old.country_code,'currency',old.currency,'provider_name',old.provider_name);
    end if;
    v_after := jsonb_build_object('method_type',new.method_type,'country_code',new.country_code,'currency',new.currency,'provider_name',new.provider_name);
  elsif tg_table_name = 'marketplace_refund_requests' then
    v_entity_type := 'marketplace_refund_request';
    v_entity_id := new.id::text;
    if tg_op = 'INSERT' then
      v_actor_id := new.customer_id;
      v_action := 'marketplace_refund.requested';
      v_after := jsonb_build_object('status',new.status,'amount',new.amount,'currency',new.currency,'order_id',new.order_id);
      v_metadata := jsonb_build_object('seller_settlement_conflict',new.seller_settlement_conflict_at_request);
    elsif old.status is distinct from new.status then
      v_actor_id := new.admin_id;
      v_action := 'marketplace_refund.' || new.status;
      v_before := jsonb_build_object('status',old.status);
      v_after := jsonb_build_object('status',new.status,'amount',new.amount,'currency',new.currency,'order_id',new.order_id,'paystack_status',new.paystack_status);
      v_metadata := jsonb_build_object('seller_settlement_conflict',new.seller_settlement_conflict_at_request);
    elsif old.seller_settlement_reconciled_at is distinct from new.seller_settlement_reconciled_at then
      v_actor_id := new.seller_settlement_reconciled_by;
      v_action := 'marketplace_refund.seller_settlement_reconciled';
      v_before := jsonb_build_object('reconciled_at',old.seller_settlement_reconciled_at);
      v_after := jsonb_build_object('reconciled_at',new.seller_settlement_reconciled_at,'status',new.status,'amount',new.amount,'currency',new.currency);
    else
      return new;
    end if;
  else
    return new;
  end if;

  insert into public.platform_audit_logs(actor_id,action,entity_type,entity_id,before_data,after_data,metadata)
  values (v_actor_id,v_action,v_entity_type,v_entity_id,v_before,v_after,coalesce(v_metadata,'{}'::jsonb));
  return new;
end;
$$;

drop trigger if exists marketplace_refund_requests_audit on public.marketplace_refund_requests;
create trigger marketplace_refund_requests_audit
after insert or update of status, seller_settlement_reconciled_at on public.marketplace_refund_requests
for each row execute function public.capture_payout_audit_event();
