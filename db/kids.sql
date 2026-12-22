-- Apply once after parent-scope.sql. Adds children who read alone in their own
-- account. Add each child's id and name, the child's reading_access row and the
-- parents' reading_watch rows privately.
create table public.reading_kids (
 id text primary key check(id ~ '^[a-z][a-z0-9_]*$'),
 name text not null check(length(name)>0)
);
alter table public.reading_access add column child text references public.reading_kids(id);
alter table public.reading_access add constraint reading_access_one_role check(parent_profile is null or child is null);
create table public.reading_watch (
 uid uuid not null references public.reading_access(uid) on delete cascade,
 child text not null references public.reading_kids(id),
 primary key(uid,child)
);
create table public.reading_kid_progress (
 child text not null references public.reading_kids(id),
 issue integer not null references public.reading_issues(id),
 state jsonb not null check(jsonb_typeof(state)='object'),
 finished_at timestamptz,
 updated_at timestamptz not null default now(),
 primary key(child,issue)
);
alter table public.reading_kids enable row level security;
alter table public.reading_watch enable row level security;
alter table public.reading_kid_progress enable row level security;
revoke all on public.reading_kids,public.reading_watch,public.reading_kid_progress from public,anon,authenticated;
grant select on public.reading_kids,public.reading_watch,public.reading_kid_progress to authenticated;
grant insert(child,issue,state),update(child,issue,state) on public.reading_kid_progress to authenticated;
create policy own_watch on public.reading_watch for select to authenticated using(uid=(select auth.uid()));
create policy see_kid on public.reading_kids for select to authenticated using(
 id in (select child from public.reading_access where uid=(select auth.uid()))
 or id in (select child from public.reading_watch where uid=(select auth.uid()))
);
create policy see_kid_progress on public.reading_kid_progress for select to authenticated using(
 (child in (select child from public.reading_access where uid=(select auth.uid()))
  or child in (select child from public.reading_watch where uid=(select auth.uid())))
 and issue in (select id from public.reading_issues)
);
create policy start_kid_progress on public.reading_kid_progress for insert to authenticated with check(
 child in (select child from public.reading_access where uid=(select auth.uid())) and issue in (select id from public.reading_issues)
);
create policy save_kid_progress on public.reading_kid_progress for update to authenticated
 using(child in (select child from public.reading_access where uid=(select auth.uid())) and issue in (select id from public.reading_issues))
 with check(child in (select child from public.reading_access where uid=(select auth.uid())) and issue in (select id from public.reading_issues));
create trigger reading_kid_save before insert or update on public.reading_kid_progress
for each row execute function public.reading_mark_progress();
-- 연서's records stay with the two parent accounts only.
alter policy read_progress on public.reading_progress using(
 exists(select 1 from public.reading_access where uid=(select auth.uid()) and parent_profile is not null) and issue in (select id from public.reading_issues)
);
alter policy start_progress on public.reading_progress with check(
 exists(select 1 from public.reading_access where uid=(select auth.uid()) and parent_profile is not null) and issue in (select id from public.reading_issues)
);
alter policy save_progress on public.reading_progress
 using(exists(select 1 from public.reading_access where uid=(select auth.uid()) and parent_profile is not null) and issue in (select id from public.reading_issues))
 with check(exists(select 1 from public.reading_access where uid=(select auth.uid()) and parent_profile is not null) and issue in (select id from public.reading_issues));
