create table if not exists public.marketplace_suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  contact_name text not null default '',
  phone text not null default '',
  email text not null default '',
  categories text not null default '',
  notes text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (char_length(contact_name) <= 120),
  check (char_length(phone) <= 30),
  check (char_length(email) <= 254),
  check (char_length(categories) <= 300)
);
alter table public.marketplace_suppliers enable row level security;
drop policy if exists "Admins can manage marketplace suppliers" on public.marketplace_suppliers;
create policy "Admins can manage marketplace suppliers"
  on public.marketplace_suppliers for all to authenticated
  using (public.is_feira_admin())
  with check (public.is_feira_admin());
grant select, insert, update, delete on public.marketplace_suppliers to authenticated;

create or replace function public.admin_list_users()
returns table (
  user_id uuid,
  email text,
  full_name text,
  phone text,
  created_at timestamptz,
  is_admin boolean
)
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if not public.is_feira_admin() then
    raise exception 'Acesso administrativo necessário.' using errcode = '42501';
  end if;
  return query
  select u.id,
         coalesce(nullif(p.email, ''), u.email, ''),
         coalesce(nullif(p.full_name, ''), u.raw_user_meta_data ->> 'full_name', ''),
         coalesce(p.phone, ''),
         u.created_at,
         (a.user_id is not null)
  from auth.users u
  left join public.customer_profiles p on p.user_id = u.id
  left join public.admin_users a on a.user_id = u.id
  order by a.user_id is not null desc, u.created_at desc;
end;
$$;
revoke all on function public.admin_list_users() from public;
grant execute on function public.admin_list_users() to authenticated;

create or replace function public.admin_set_user_role(p_user_id uuid, p_is_admin boolean)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if not public.is_feira_admin() then
    raise exception 'Acesso administrativo necessário.' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'Usuário não encontrado.';
  end if;
  if p_is_admin then
    insert into public.admin_users(user_id) values (p_user_id)
    on conflict (user_id) do nothing;
  else
    if p_user_id = auth.uid() then
      raise exception 'Para remover seu próprio acesso, outro administrador precisa fazer isso.';
    end if;
    if (select count(*) from public.admin_users) <= 1 then
      raise exception 'O sistema precisa manter pelo menos um administrador.';
    end if;
    delete from public.admin_users where user_id = p_user_id;
  end if;
end;
$$;
revoke all on function public.admin_set_user_role(uuid, boolean) from public;
grant execute on function public.admin_set_user_role(uuid, boolean) to authenticated;

create or replace function public.admin_update_customer_profile(
  p_user_id uuid,
  p_full_name text,
  p_phone text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
begin
  if not public.is_feira_admin() then
    raise exception 'Acesso administrativo necessário.' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_full_name, ''))) > 120 or char_length(v_phone) not in (0, 10, 11, 12, 13, 14, 15) then
    raise exception 'Confira nome e telefone do cliente.';
  end if;
  update public.customer_profiles
  set full_name = btrim(coalesce(p_full_name, '')),
      phone = v_phone,
      updated_at = now()
  where user_id = p_user_id;
  if not found then raise exception 'Perfil de cliente não encontrado.'; end if;
end;
$$;
revoke all on function public.admin_update_customer_profile(uuid, text, text) from public;
grant execute on function public.admin_update_customer_profile(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
