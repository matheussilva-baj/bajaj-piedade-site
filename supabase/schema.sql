
-- =====================================================
-- NEWVIA PIEDADE - BANCO DE DADOS DO CATÁLOGO
-- Script preparado para execução repetida
-- =====================================================

begin;

create extension if not exists pgcrypto;

-- =====================================================
-- 1. TABELAS
-- =====================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'staff'
    check (role in ('admin','staff')),
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  store_slug text not null default 'piedade',
  name text not null,
  code text,
  category text,
  description text,
  specifications text,
  price numeric(12,2),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null
    references public.products(id) on delete cascade,
  image_url text not null,
  storage_path text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- =====================================================
-- 2. ÍNDICES
-- =====================================================

create index if not exists products_store_active_idx
on public.products(store_slug, active);

create index if not exists product_images_product_idx
on public.product_images(product_id, sort_order);

-- =====================================================
-- 3. PERFIL AUTOMÁTICO DOS USUÁRIOS
-- =====================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name',''),
    'staff'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute procedure public.handle_new_user();

-- =====================================================
-- 4. FUNÇÃO DE VERIFICAÇÃO DE ADMINISTRADOR
-- =====================================================

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- =====================================================
-- 5. ATIVAR SEGURANÇA DAS TABELAS
-- =====================================================

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;

-- =====================================================
-- 6. REMOVER POLÍTICAS ANTIGAS
-- =====================================================

drop policy if exists "profile self read"
on public.profiles;

drop policy if exists "admin update profiles"
on public.profiles;

drop policy if exists "public read active Piedade products"
on public.products;

drop policy if exists "staff read all Piedade products"
on public.products;

drop policy if exists "staff insert Piedade products"
on public.products;

drop policy if exists "staff update Piedade products"
on public.products;

drop policy if exists "staff delete Piedade products"
on public.products;

drop policy if exists "public read images of Piedade products"
on public.product_images;

drop policy if exists "staff insert product images"
on public.product_images;

drop policy if exists "staff delete product images"
on public.product_images;

drop policy if exists "public view product photos"
on storage.objects;

drop policy if exists "authenticated upload product photos"
on storage.objects;

drop policy if exists "authenticated delete product photos"
on storage.objects;

-- =====================================================
-- 7. POLÍTICAS DOS PERFIS
-- =====================================================

create policy "profile self read"
on public.profiles
for select
to authenticated
using (
  id = auth.uid() or public.is_admin()
);

create policy "admin update profiles"
on public.profiles
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- =====================================================
-- 8. POLÍTICAS DOS PRODUTOS
-- =====================================================

-- Visitantes podem visualizar produtos ativos.
create policy "public read active Piedade products"
on public.products
for select
to anon, authenticated
using (
  store_slug = 'piedade' and active = true
);

-- Usuários autenticados podem consultar também os inativos.
create policy "staff read all Piedade products"
on public.products
for select
to authenticated
using (store_slug = 'piedade');

-- Equipe autenticada pode cadastrar produtos.
create policy "staff insert Piedade products"
on public.products
for insert
to authenticated
with check (store_slug = 'piedade');

-- Equipe autenticada pode editar produtos.
create policy "staff update Piedade products"
on public.products
for update
to authenticated
using (store_slug = 'piedade')
with check (store_slug = 'piedade');

-- Equipe autenticada pode excluir produtos.
create policy "staff delete Piedade products"
on public.products
for delete
to authenticated
using (store_slug = 'piedade');

-- =====================================================
-- 9. POLÍTICAS DAS IMAGENS DOS PRODUTOS
-- =====================================================

create policy "public read images of Piedade products"
on public.product_images
for select
to anon, authenticated
using (
  exists (
    select 1
    from public.products p
    where p.id = product_id
      and p.store_slug = 'piedade'
      and (
        p.active = true
        or auth.uid() is not null
      )
  )
);

create policy "staff insert product images"
on public.product_images
for insert
to authenticated
with check (
  exists (
    select 1
    from public.products p
    where p.id = product_id
      and p.store_slug = 'piedade'
  )
);

create policy "staff delete product images"
on public.product_images
for delete
to authenticated
using (
  exists (
    select 1
    from public.products p
    where p.id = product_id
      and p.store_slug = 'piedade'
  )
);

-- =====================================================
-- 10. ARMAZENAMENTO DAS FOTOS
-- =====================================================

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'product-photos',
  'product-photos',
  true,
  10485760,
  array['image/jpeg','image/png','image/webp']
)
on conflict (id)
do update set
  public = true,
  file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

-- Visitantes podem visualizar as fotos.
create policy "public view product photos"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'product-photos');

-- Usuários autenticados podem enviar fotos.
create policy "authenticated upload product photos"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'product-photos');

-- Usuários autenticados podem excluir fotos.
create policy "authenticated delete product photos"
on storage.objects
for delete
to authenticated
using (bucket_id = 'product-photos');

commit;

-- =====================================================
-- IMPORTANTE:
-- Após criar o primeiro usuário pelo painel Authentication,
-- transforme-o em administrador usando o UUID dele:
--
-- update public.profiles
-- set role = 'admin'
-- where id = 'UUID_DO_USUARIO';
-- =====================================================
