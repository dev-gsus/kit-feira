create table if not exists public.marketplace_coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null check (char_length(btrim(code)) between 3 and 32),
  description text not null default '' check (char_length(description) <= 240),
  customer_id uuid references auth.users(id) on delete set null,
  discount_type text not null check (discount_type in ('percent', 'fixed')),
  discount_value numeric(10, 2) not null check (discount_value > 0),
  max_discount numeric(10, 2) check (max_discount is null or max_discount >= 0),
  minimum_order numeric(10, 2) not null default 0 check (minimum_order >= 0),
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  max_redemptions integer check (max_redemptions is null or max_redemptions > 0),
  per_customer_limit integer not null default 1 check (per_customer_limit > 0),
  redemption_count integer not null default 0 check (redemption_count >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (discount_type <> 'percent' or discount_value <= 100),
  check (expires_at is null or expires_at > starts_at)
);

create unique index if not exists marketplace_coupons_code_upper_idx
  on public.marketplace_coupons (upper(code));

alter table public.marketplace_orders
  add column if not exists subtotal numeric(10, 2) not null default 0,
  add column if not exists discount_amount numeric(10, 2) not null default 0,
  add column if not exists coupon_code text not null default '',
  add column if not exists coupon_id uuid references public.marketplace_coupons(id) on delete set null;
update public.marketplace_orders set subtotal = total where subtotal = 0 and discount_amount = 0;

create table if not exists public.marketplace_coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid references public.marketplace_coupons(id) on delete set null,
  coupon_code text not null,
  customer_id uuid references auth.users(id) on delete set null,
  order_id uuid not null unique references public.marketplace_orders(id) on delete cascade,
  discount_amount numeric(10, 2) not null check (discount_amount >= 0),
  redeemed_at timestamptz not null default now()
);

alter table public.marketplace_coupons enable row level security;
drop policy if exists "Admins can manage marketplace coupons" on public.marketplace_coupons;
create policy "Admins can manage marketplace coupons"
  on public.marketplace_coupons for all to authenticated
  using (public.is_feira_admin()) with check (public.is_feira_admin());
grant select, insert, update, delete on public.marketplace_coupons to authenticated;
alter table public.marketplace_coupon_redemptions enable row level security;
drop policy if exists "Admins can view coupon redemptions" on public.marketplace_coupon_redemptions;
create policy "Admins can view coupon redemptions"
  on public.marketplace_coupon_redemptions for select to authenticated
  using (public.is_feira_admin());
grant select on public.marketplace_coupon_redemptions to authenticated;

create or replace function public.admin_update_customer_profile(
  p_user_id uuid,
  p_full_name text,
  p_phone text
)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_email text;
begin
  if not public.is_feira_admin() then
    raise exception using errcode = '42501', message = 'Acesso administrativo necessário.';
  end if;
  if char_length(btrim(coalesce(p_full_name, ''))) > 120 or char_length(v_phone) not in (0, 10, 11, 12, 13, 14, 15) then
    raise exception using errcode = '22023', message = 'Confira nome e telefone do cliente.';
  end if;
  select email into v_email from auth.users where id = p_user_id;
  if not found then raise exception using errcode = 'P0002', message = 'Usuário não encontrado.'; end if;
  insert into public.customer_profiles (user_id, email, full_name, phone)
  values (p_user_id, coalesce(v_email, ''), btrim(coalesce(p_full_name, '')), v_phone)
  on conflict (user_id) do update
    set email = excluded.email, full_name = excluded.full_name, phone = excluded.phone, updated_at = now();
end;
$$;
revoke all on function public.admin_update_customer_profile(uuid, text, text) from public, anon;
grant execute on function public.admin_update_customer_profile(uuid, text, text) to authenticated;

create or replace function public.admin_delete_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if not public.is_feira_admin() then
    raise exception using errcode = '42501', message = 'Acesso administrativo necessário.';
  end if;
  if p_user_id = auth.uid() then
    raise exception using errcode = '42501', message = 'Outro administrador precisa excluir esta conta.';
  end if;
  if exists (select 1 from public.admin_users where user_id = p_user_id)
    and (select count(*) from public.admin_users) <= 1 then
    raise exception using errcode = '42501', message = 'O sistema precisa manter pelo menos um administrador.';
  end if;
  update public.marketplace_coupons set is_active = false, customer_id = null, updated_at = now()
    where customer_id = p_user_id;
  delete from auth.users where id = p_user_id;
  if not found then raise exception using errcode = 'P0002', message = 'Usuário não encontrado.'; end if;
end;
$$;
revoke all on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_delete_user(uuid) to authenticated;

create or replace function public.admin_delete_marketplace_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_coupon_id uuid;
begin
  if not public.is_feira_admin() then
    raise exception using errcode = '42501', message = 'Acesso administrativo necessário.';
  end if;
  select coupon_id into v_coupon_id from public.marketplace_orders where id = p_order_id for update;
  if v_coupon_id is not null then
    update public.marketplace_coupons set redemption_count = greatest(0, redemption_count - 1), updated_at = now()
      where id = v_coupon_id;
  end if;
  delete from public.marketplace_orders where id = p_order_id;
  if not found then raise exception using errcode = 'P0002', message = 'Pedido não encontrado.'; end if;
end;
$$;
revoke all on function public.admin_delete_marketplace_order(uuid) from public, anon;
grant execute on function public.admin_delete_marketplace_order(uuid) to authenticated;

create or replace function public.validate_marketplace_coupon(p_code text, p_subtotal numeric)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_coupon public.marketplace_coupons%rowtype;
  v_discount numeric(10, 2);
  v_customer_id uuid := auth.uid();
begin
  if v_customer_id is null then raise exception using errcode = '42501', message = 'Entre na sua conta para usar um cupom.'; end if;
  if p_subtotal is null or p_subtotal <= 0 then raise exception using errcode = '22023', message = 'O pedido não possui um subtotal válido.'; end if;
  select * into v_coupon
  from public.marketplace_coupons
  where upper(code) = upper(btrim(coalesce(p_code, '')))
  for update;
  if not found or not v_coupon.is_active then raise exception using errcode = 'P0001', message = 'Cupom inválido ou inativo.'; end if;
  if v_coupon.customer_id is not null and v_coupon.customer_id <> v_customer_id then raise exception using errcode = '42501', message = 'Este cupom foi emitido para outro cliente.'; end if;
  if now() < v_coupon.starts_at or (v_coupon.expires_at is not null and now() > v_coupon.expires_at) then raise exception using errcode = 'P0001', message = 'Este cupom está fora do prazo de validade.'; end if;
  if p_subtotal < v_coupon.minimum_order then raise exception using errcode = 'P0001', message = format('O pedido mínimo para este cupom é R$ %s.', to_char(v_coupon.minimum_order, 'FM999999990D00')); end if;
  if v_coupon.max_redemptions is not null and v_coupon.redemption_count >= v_coupon.max_redemptions then raise exception using errcode = 'P0001', message = 'Este cupom já atingiu o limite de utilizações.'; end if;
  if (select count(*) from public.marketplace_coupon_redemptions where coupon_id = v_coupon.id and customer_id = v_customer_id) >= v_coupon.per_customer_limit then raise exception using errcode = 'P0001', message = 'Você já utilizou este cupom o número máximo de vezes.'; end if;
  v_discount := case when v_coupon.discount_type = 'percent' then round(p_subtotal * v_coupon.discount_value / 100, 2) else v_coupon.discount_value end;
  if v_coupon.max_discount is not null then v_discount := least(v_discount, v_coupon.max_discount); end if;
  v_discount := least(v_discount, p_subtotal);
  return jsonb_build_object('coupon_id', v_coupon.id, 'code', v_coupon.code, 'discount_amount', v_discount, 'subtotal', p_subtotal, 'total', p_subtotal - v_discount);
end;
$$;
revoke all on function public.validate_marketplace_coupon(text, numeric) from public, anon;
grant execute on function public.validate_marketplace_coupon(text, numeric) to authenticated;

create or replace function public.create_marketplace_order_with_coupon(
  p_customer_name text, p_phone text, p_delivery_address text, p_address_number text,
  p_neighborhood text, p_complement text, p_postal_code text, p_city text,
  p_payment_method text, p_items jsonb, p_coupon_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_order jsonb;
  v_coupon jsonb;
  v_order_id uuid;
  v_subtotal numeric(10, 2);
  v_discount numeric(10, 2) := 0;
begin
  v_order := public.create_marketplace_order(
    p_customer_name, p_phone, p_delivery_address, p_address_number, p_neighborhood,
    p_complement, p_postal_code, p_city, p_payment_method, p_items
  );
  v_order_id := (v_order ->> 'order_id')::uuid;
  v_subtotal := (v_order ->> 'total')::numeric;
  if nullif(btrim(coalesce(p_coupon_code, '')), '') is not null then
    v_coupon := public.validate_marketplace_coupon(p_coupon_code, v_subtotal);
    v_discount := (v_coupon ->> 'discount_amount')::numeric;
    insert into public.marketplace_coupon_redemptions (coupon_id, coupon_code, customer_id, order_id, discount_amount)
    values ((v_coupon ->> 'coupon_id')::uuid, v_coupon ->> 'code', auth.uid(), v_order_id, v_discount);
    update public.marketplace_coupons set redemption_count = redemption_count + 1, updated_at = now()
    where id = (v_coupon ->> 'coupon_id')::uuid;
  end if;
  update public.marketplace_orders
  set subtotal = v_subtotal, discount_amount = v_discount,
      coupon_code = coalesce(v_coupon ->> 'code', ''),
      coupon_id = nullif(v_coupon ->> 'coupon_id', '')::uuid,
      total = v_subtotal - v_discount
  where id = v_order_id;
  return v_order || jsonb_build_object(
    'subtotal', v_subtotal, 'discount_amount', v_discount,
    'coupon_code', coalesce(v_coupon ->> 'code', ''), 'total', v_subtotal - v_discount
  );
end;
$$;
revoke all on function public.create_marketplace_order_with_coupon(text, text, text, text, text, text, text, text, text, jsonb, text) from public, anon;
grant execute on function public.create_marketplace_order_with_coupon(text, text, text, text, text, text, text, text, text, jsonb, text) to authenticated;

create or replace function public.admin_update_marketplace_order_with_discount(
  p_order_id uuid, p_order jsonb, p_items jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_subtotal numeric(10, 2);
  v_discount numeric(10, 2);
begin
  if not public.is_feira_admin() then raise exception using errcode = '42501', message = 'Acesso administrativo necessário.'; end if;
  perform public.admin_update_marketplace_order(p_order_id, p_order, p_items);
  select coalesce(sum(round(item.quantity * item.unit_price, 2)), 0)
    into v_subtotal
    from jsonb_to_recordset(p_items) as item(kit_id uuid, kit_name text, quantity numeric, unit_label text, unit_price numeric);
  select discount_amount into v_discount from public.marketplace_orders where id = p_order_id for update;
  v_discount := least(coalesce(v_discount, 0), v_subtotal);
  update public.marketplace_orders
    set subtotal = v_subtotal, discount_amount = v_discount, total = v_subtotal - v_discount, updated_at = now()
    where id = p_order_id;
end;
$$;
revoke all on function public.admin_update_marketplace_order_with_discount(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.admin_update_marketplace_order_with_discount(uuid, jsonb, jsonb) to authenticated;

notify pgrst, 'reload schema';
