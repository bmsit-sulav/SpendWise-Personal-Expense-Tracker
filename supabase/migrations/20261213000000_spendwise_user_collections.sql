create table if not exists public.spendwise_user_collections (
  user_id uuid not null references auth.users (id) on delete cascade,
  collection text not null check (
    collection in ('expenses', 'budgets', 'savings-goals', 'debts', 'recurring-expenses')
  ),
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, collection)
);

alter table public.spendwise_user_collections enable row level security;

create policy "Users can read their own SpendWise data"
  on public.spendwise_user_collections
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own SpendWise data"
  on public.spendwise_user_collections
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own SpendWise data"
  on public.spendwise_user_collections
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own SpendWise data"
  on public.spendwise_user_collections
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.spendwise_user_collections from anon, public;
grant select, insert, update, delete on public.spendwise_user_collections to authenticated;
