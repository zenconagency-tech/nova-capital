create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.deposits (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.users(id) on delete cascade,
  amount        numeric(18, 2) not null check (amount > 0),
  status        text not null default 'pending'
                check (status in ('pending','approved','rejected')),
  method        text not null,
  method_meta   jsonb,
  notes         text,
  requested_at  timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists deposits_user_idx on public.deposits (user_id);
create index if not exists deposits_status_idx on public.deposits (status);

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'deposits_set_updated_at') then
    create trigger deposits_set_updated_at before update on public.deposits
      for each row execute function public.set_updated_at();
  end if;
end$$;

notify pgrst, 'reload schema';
