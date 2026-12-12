-- One-time setup. Add verified family UUIDs to reading_access separately from a trusted SQL session.
create table public.reading_access (
 uid uuid primary key references auth.users(id) on delete cascade
);
create table public.reading_issues (
 id integer primary key check(id>0),
 available date not null,
 title text not null check(length(title)>0),
 outlet text not null,
 reported date not null,
 data jsonb not null check(jsonb_typeof(data->'paragraphs')='array' and jsonb_array_length(data->'questions')=2 and data ?& array['paragraphs','questions','url','terms','related'])
);
create table public.reading_progress (
 issue integer primary key references public.reading_issues(id),
 state jsonb not null check(jsonb_typeof(state)='object'),
 finished_at timestamptz,
 updated_at timestamptz not null default now()
);
alter table public.reading_access enable row level security;
alter table public.reading_issues enable row level security;
alter table public.reading_progress enable row level security;
revoke all on public.reading_access,public.reading_issues,public.reading_progress from public,anon,authenticated;
grant select on public.reading_access,public.reading_issues,public.reading_progress to authenticated;
grant insert(issue,state), update(issue,state) on public.reading_progress to authenticated;
create policy own_access on public.reading_access for select to authenticated using(uid=(select auth.uid()));
create policy read_family_issue on public.reading_issues for select to authenticated using(
  (select auth.uid()) in (select uid from public.reading_access where uid=(select auth.uid())) and available <= (now() at time zone 'Asia/Seoul')::date
);
create policy read_progress on public.reading_progress for select to authenticated using(
  (select auth.uid()) in (select uid from public.reading_access where uid=(select auth.uid())) and issue in (select id from public.reading_issues)
);
create policy start_progress on public.reading_progress for insert to authenticated with check(
  (select auth.uid()) in (select uid from public.reading_access where uid=(select auth.uid())) and issue in (select id from public.reading_issues)
);
create policy save_progress on public.reading_progress for update to authenticated using(
  (select auth.uid()) in (select uid from public.reading_access where uid=(select auth.uid())) and issue in (select id from public.reading_issues)
) with check((select auth.uid()) in (select uid from public.reading_access where uid=(select auth.uid())) and issue in (select id from public.reading_issues));
create function public.reading_mark_progress() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='UPDATE' then
   if old.finished_at is not null or coalesce((old.state->>'step')::integer,0)>coalesce((new.state->>'step')::integer,0) then return old; end if;
 end if;
 if new.state->>'step'='2' then new.finished_at:=now(); end if;
 new.updated_at:=now();
 return new;
end; $$;
revoke all on function public.reading_mark_progress() from public,anon,authenticated;
create trigger reading_save before insert or update on public.reading_progress for each row execute function public.reading_mark_progress();
