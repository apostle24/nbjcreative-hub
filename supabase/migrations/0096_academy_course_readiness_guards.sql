-- Prevent students from enrolling in empty Academy courses and stop instructors
-- from accidentally publishing or emptying a course that students rely on.
--
-- SECURITY DEFINER data access lives in the non-exposed private schema. The
-- public RPCs are SECURITY INVOKER wrappers so the Data API does not expose a
-- public SECURITY DEFINER endpoint.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create or replace function private.academy_course_has_lessons_internal(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.academy_courses c
    where c.id = p_course_id
      and (c.status = 'published' or c.instructor_id = auth.uid())
      and exists (
        select 1
        from public.academy_sections s
        join public.academy_lessons l on l.section_id = s.id
        where s.course_id = c.id
      )
  );
$$;
revoke all on function private.academy_course_has_lessons_internal(uuid) from public;
grant execute on function private.academy_course_has_lessons_internal(uuid) to anon, authenticated;

create or replace function private.get_published_academy_course_readiness_internal(p_course_ids uuid[])
returns table(course_id uuid, has_lessons boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id,
    exists (
      select 1
      from public.academy_sections s
      join public.academy_lessons l on l.section_id = s.id
      where s.course_id = c.id
    ) as has_lessons
  from public.academy_courses c
  where c.id = any(coalesce(p_course_ids, '{}'::uuid[]))
    and c.status = 'published';
$$;
revoke all on function private.get_published_academy_course_readiness_internal(uuid[]) from public;
grant execute on function private.get_published_academy_course_readiness_internal(uuid[]) to anon, authenticated;

create or replace function public.academy_course_has_lessons(p_course_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.academy_course_has_lessons_internal(p_course_id);
$$;
revoke all on function public.academy_course_has_lessons(uuid) from public;
grant execute on function public.academy_course_has_lessons(uuid) to anon, authenticated;

create or replace function public.get_published_academy_course_readiness(p_course_ids uuid[])
returns table(course_id uuid, has_lessons boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select *
  from private.get_published_academy_course_readiness_internal(p_course_ids);
$$;
revoke all on function public.get_published_academy_course_readiness(uuid[]) from public;
grant execute on function public.get_published_academy_course_readiness(uuid[]) to anon, authenticated;

drop policy if exists "Students enrol themselves in free published courses"
  on public.academy_enrollments;

create policy "Students enrol themselves in free published courses"
on public.academy_enrollments
for insert
to authenticated
with check (
  student_id = auth.uid()
  and exists (
    select 1
    from public.academy_courses c
    where c.id = academy_enrollments.course_id
      and c.status = 'published'
      and c.price = 0
      and public.academy_course_has_lessons(c.id)
  )
);

create or replace function public.prevent_empty_academy_course_publication()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'published'
     and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    if not exists (
      select 1
      from public.academy_sections s
      join public.academy_lessons l on l.section_id = s.id
      where s.course_id = new.id
    ) then
      raise exception using
        errcode = '23514',
        message = 'Add at least one lesson before publishing an Academy course.';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_empty_academy_course_publication() from public, anon, authenticated;

drop trigger if exists academy_course_requires_lesson_before_publish
  on public.academy_courses;

create trigger academy_course_requires_lesson_before_publish
before insert or update of status on public.academy_courses
for each row
execute function public.prevent_empty_academy_course_publication();

create or replace function public.prevent_deleting_last_academy_lesson()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_course_id uuid;
  v_course_status text;
  v_lesson_count integer;
  v_has_enrolments boolean;
begin
  select c.id, c.status
    into v_course_id, v_course_status
  from public.academy_courses c
  join public.academy_sections s on s.course_id = c.id
  where s.id = old.section_id
  for update of c;

  if v_course_id is null then
    return old;
  end if;

  select count(*)::integer
    into v_lesson_count
  from public.academy_lessons l
  join public.academy_sections s on s.id = l.section_id
  where s.course_id = v_course_id;

  select exists (
    select 1
    from public.academy_enrollments e
    where e.course_id = v_course_id
      and e.status in ('active', 'completed')
  ) into v_has_enrolments;

  if v_lesson_count <= 1 and (v_course_status = 'published' or v_has_enrolments) then
    raise exception using
      errcode = '23514',
      message = 'Cannot delete the final lesson of a published or enrolled Academy course.';
  end if;

  return old;
end;
$$;

revoke all on function public.prevent_deleting_last_academy_lesson() from public, anon, authenticated;

drop trigger if exists academy_course_keep_last_lesson
  on public.academy_lessons;

create trigger academy_course_keep_last_lesson
before delete on public.academy_lessons
for each row
execute function public.prevent_deleting_last_academy_lesson();


-- A section DELETE removes its lessons through FK cascade after the section row
-- is no longer visible to child BEFORE DELETE triggers. Guard the parent delete
-- directly so a cascade cannot bypass the final-lesson protection.
create or replace function public.prevent_deleting_last_academy_section()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_course_status text;
  v_total_lessons integer;
  v_section_lessons integer;
  v_has_enrolments boolean;
begin
  select c.status
    into v_course_status
  from public.academy_courses c
  where c.id = old.course_id
  for update;

  if not found then
    return old;
  end if;

  select count(*)::integer
    into v_total_lessons
  from public.academy_lessons l
  join public.academy_sections s on s.id = l.section_id
  where s.course_id = old.course_id;

  select count(*)::integer
    into v_section_lessons
  from public.academy_lessons l
  where l.section_id = old.id;

  select exists (
    select 1
    from public.academy_enrollments e
    where e.course_id = old.course_id
      and e.status in ('active', 'completed')
  ) into v_has_enrolments;

  if v_section_lessons > 0
     and v_total_lessons - v_section_lessons <= 0
     and (v_course_status = 'published' or v_has_enrolments) then
    raise exception using
      errcode = '23514',
      message = 'Cannot delete the final lesson section of a published or enrolled Academy course.';
  end if;

  return old;
end;
$$;

revoke all on function public.prevent_deleting_last_academy_section() from public;

drop trigger if exists academy_course_keep_last_lesson_section
  on public.academy_sections;

create trigger academy_course_keep_last_lesson_section
before delete on public.academy_sections
for each row
execute function public.prevent_deleting_last_academy_section();
