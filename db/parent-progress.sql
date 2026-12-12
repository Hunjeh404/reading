-- Apply once after schema.sql. Keep the child's existing records and clients intact.
create table public.reading_parent_progress (
 profile text not null check(profile in ('dad','mom')),
 issue integer not null references public.reading_issues(id),
 state jsonb not null check(jsonb_typeof(state)='object'),
 finished_at timestamptz,
 updated_at timestamptz not null default now(),
 primary key(profile,issue)
);
alter table public.reading_parent_progress enable row level security;
revoke all on public.reading_parent_progress from public,anon,authenticated;
grant select on public.reading_parent_progress to authenticated;
grant insert(profile,issue,state),update(profile,issue,state) on public.reading_parent_progress to authenticated;
create policy parent_family_access on public.reading_parent_progress for all to authenticated
 using (
   (select auth.uid()) in (select uid from public.reading_access where uid=(select auth.uid()))
   and issue in (select id from public.reading_issues)
 )
 with check (
   (select auth.uid()) in (select uid from public.reading_access where uid=(select auth.uid()))
   and issue in (select id from public.reading_issues)
 );
create trigger reading_parent_save before insert or update on public.reading_parent_progress
for each row execute function public.reading_mark_progress();
