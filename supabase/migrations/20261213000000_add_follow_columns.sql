alter table public.follow
  add column if not exists follower_id uuid references auth.users(id) on delete cascade,
  add column if not exists following_id uuid references auth.users(id) on delete cascade;

alter table public.follow
  alter column follower_id set not null,
  alter column following_id set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'follow_no_self_follow'
      and conrelid = 'public.follow'::regclass
  ) then
    alter table public.follow
      add constraint follow_no_self_follow check (follower_id <> following_id);
  end;
end $$;

create unique index if not exists follow_unique_pair
  on public.follow (follower_id, following_id);

alter table public.follow enable row level security;

drop policy if exists "follow rows are readable" on public.follow;
create policy "follow rows are readable"
  on public.follow for select
  using (true);

drop policy if exists "users can create their follows" on public.follow;
create policy "users can create their follows"
  on public.follow for insert
  to authenticated
  with check (auth.uid() = follower_id);

drop policy if exists "users can delete their follows" on public.follow;
create policy "users can delete their follows"
  on public.follow for delete
  to authenticated
  using (auth.uid() = follower_id);
