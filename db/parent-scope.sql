-- Apply once after parent-progress.sql. Populate parent_profile on each
-- verified reading_access row privately. Null denies parent data by default.
alter table public.reading_access add column parent_profile text unique check(parent_profile in ('dad','mom'));
alter policy parent_family_access on public.reading_parent_progress
 using (
   profile=(select parent_profile from public.reading_access where uid=(select auth.uid()))
   and issue in (select id from public.reading_issues)
 )
 with check (
   profile=(select parent_profile from public.reading_access where uid=(select auth.uid()))
   and issue in (select id from public.reading_issues)
 );
