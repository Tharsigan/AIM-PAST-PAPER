create table public.admin_memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'editor', 'reviewer', 'publisher')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.admin_memberships enable row level security;
revoke all on public.admin_memberships from anon, authenticated;
grant select on public.admin_memberships to authenticated;

create or replace function public.current_admin_role()
returns text
language sql
stable
security definer
set search_path = pg_catalog, public, auth
set row_security = off
as $function$
  select admin_memberships.role
  from public.admin_memberships
  where admin_memberships.user_id = auth.uid()
$function$;

create or replace function public.has_admin_role(p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
set row_security = off
as $function$
  select coalesce(public.current_admin_role() = any(p_roles), false)
$function$;

revoke all on function public.current_admin_role() from public, anon;
revoke all on function public.has_admin_role(text[]) from public, anon;
grant execute on function public.current_admin_role() to authenticated;
grant execute on function public.has_admin_role(text[]) to authenticated;

create policy "Administrators can read their own membership"
  on public.admin_memberships
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.has_admin_role(array['admin']::text[])
  );

create table public.paper_languages (
  paper_id uuid not null references public.papers(id) on delete cascade,
  locale_code text not null references public.locales(code),
  configured_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (paper_id, locale_code)
);

alter table public.paper_languages enable row level security;
grant select on public.paper_languages to anon, authenticated;
grant insert, update, delete on public.paper_languages to authenticated;

create policy "Public can read languages of published papers"
  on public.paper_languages
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.papers
      where papers.id = paper_languages.paper_id
        and papers.is_published
    )
  );

create policy "Administrators can read all paper languages"
  on public.paper_languages
  for select
  to authenticated
  using (
    public.has_admin_role(array['admin', 'editor', 'reviewer', 'publisher']::text[])
  );

create policy "Editors can manage paper languages"
  on public.paper_languages
  for all
  to authenticated
  using (public.has_admin_role(array['admin', 'editor']::text[]))
  with check (public.has_admin_role(array['admin', 'editor']::text[]));

create table public.paper_sources (
  id uuid primary key default gen_random_uuid(),
  paper_id uuid not null references public.papers(id) on delete cascade,
  source_name text not null check (length(trim(source_name)) > 0),
  file_name text not null check (length(trim(file_name)) > 0),
  storage_path text not null unique,
  authorization_note text not null check (length(trim(authorization_note)) > 0),
  uploaded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.paper_sources enable row level security;
revoke all on public.paper_sources from anon, authenticated;
grant select, insert, update, delete on public.paper_sources to authenticated;

create policy "Editors can manage private paper sources"
  on public.paper_sources
  for all
  to authenticated
  using (public.has_admin_role(array['admin', 'editor']::text[]))
  with check (public.has_admin_role(array['admin', 'editor']::text[]));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'question-sources',
  'question-sources',
  false,
  52428800,
  array['application/pdf']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Editors can read private question sources"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'question-sources'
    and public.has_admin_role(array['admin', 'editor']::text[])
  );

create policy "Editors can upload private question sources"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'question-sources'
    and public.has_admin_role(array['admin', 'editor']::text[])
  );

create policy "Editors can update private question sources"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'question-sources'
    and public.has_admin_role(array['admin', 'editor']::text[])
  )
  with check (
    bucket_id = 'question-sources'
    and public.has_admin_role(array['admin', 'editor']::text[])
  );

create policy "Editors can delete private question sources"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'question-sources'
    and public.has_admin_role(array['admin', 'editor']::text[])
  );

create policy "Anonymous users cannot access private question sources"
  on storage.objects
  as restrictive
  for all
  to anon
  using (bucket_id <> 'question-sources')
  with check (bucket_id <> 'question-sources');

create policy "Private question sources require editor role"
  on storage.objects
  as restrictive
  for all
  to authenticated
  using (
    bucket_id <> 'question-sources'
    or public.has_admin_role(array['admin', 'editor']::text[])
  )
  with check (
    bucket_id <> 'question-sources'
    or public.has_admin_role(array['admin', 'editor']::text[])
  );

create policy "Editors can upload public question media"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'question-media'
    and public.has_admin_role(array['admin', 'editor']::text[])
  );

create policy "Editors can update public question media"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'question-media'
    and public.has_admin_role(array['admin', 'editor']::text[])
  )
  with check (
    bucket_id = 'question-media'
    and public.has_admin_role(array['admin', 'editor']::text[])
  );

create policy "Editors can delete public question media"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'question-media'
    and public.has_admin_role(array['admin', 'editor']::text[])
  );

alter table public.questions
  add column workflow_status text not null default 'draft'
    check (workflow_status in ('draft', 'review', 'approved', 'published')),
  add column approved_by uuid references auth.users(id),
  add column approved_at timestamptz,
  add column published_by uuid references auth.users(id),
  add column published_at timestamptz;

update public.questions
set workflow_status = 'published'
where is_published;

alter table public.questions
  add constraint questions_parent_same_paper_fk
  foreign key (parent_question_id, paper_id)
  references public.questions(id, paper_id)
  on delete cascade;

create table public.admin_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('insert', 'update', 'delete')),
  entity_type text not null,
  entity_id text,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

alter table public.admin_audit_log enable row level security;
revoke all on public.admin_audit_log from anon, authenticated;
grant select on public.admin_audit_log to authenticated;

create policy "Administrators can read audit history"
  on public.admin_audit_log
  for select
  to authenticated
  using (public.has_admin_role(array['admin']::text[]));

create or replace function public.write_admin_audit_log()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
set row_security = off
as $function$
declare
  v_old_data jsonb;
  v_new_data jsonb;
  v_entity_id text;
begin
  if tg_op <> 'INSERT' then
    v_old_data := to_jsonb(old);
  end if;
  if tg_op <> 'DELETE' then
    v_new_data := to_jsonb(new);
  end if;

  v_entity_id := coalesce(
    v_new_data ->> 'id',
    v_old_data ->> 'id',
    v_new_data ->> 'question_id',
    v_old_data ->> 'question_id',
    v_new_data ->> 'unit_id',
    v_old_data ->> 'unit_id',
    v_new_data ->> 'paper_id',
    v_old_data ->> 'paper_id'
  );

  insert into public.admin_audit_log (
    actor_id,
    action,
    entity_type,
    entity_id,
    old_data,
    new_data
  )
  values (
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    v_entity_id,
    v_old_data,
    v_new_data
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$function$;

create or replace function public.guard_question_workflow()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
set row_security = off
as $function$
declare
  v_role text := public.current_admin_role();
  v_content_changed boolean;
begin
  if tg_op = 'INSERT' then
    if v_role is null or v_role not in ('admin', 'editor') then
      raise exception 'Only editors can create questions.'
        using errcode = '42501';
    end if;
    if new.workflow_status <> 'draft' or new.is_published then
      raise exception 'New questions must start as drafts.'
        using errcode = '22023';
    end if;
    new.is_published := false;
    new.approved_by := null;
    new.approved_at := null;
    new.published_by := null;
    new.published_at := null;
    return new;
  end if;

  v_content_changed := row(
    new.paper_id,
    new.parent_question_id,
    new.slug,
    new.question_number,
    new.display_order,
    new.kind,
    new.marks
  ) is distinct from row(
    old.paper_id,
    old.parent_question_id,
    old.slug,
    old.question_number,
    old.display_order,
    old.kind,
    old.marks
  );

  if new.workflow_status = old.workflow_status then
    if v_content_changed and (
      old.workflow_status <> 'draft'
      or v_role not in ('admin', 'editor')
    ) then
      raise exception 'Move the question to draft before editing its content.'
        using errcode = '55000';
    end if;
    new.is_published := old.workflow_status = 'published';
    new.approved_by := old.approved_by;
    new.approved_at := old.approved_at;
    new.published_by := old.published_by;
    new.published_at := old.published_at;
    return new;
  end if;

  if v_content_changed then
    raise exception 'Change workflow status separately from question content.'
      using errcode = '22023';
  end if;

  if old.workflow_status = 'draft' and new.workflow_status = 'review'
    and v_role in ('admin', 'editor') then
    if not exists (
      select 1
      from public.question_translations
      where question_translations.question_id = old.id
        and jsonb_array_length(question_translations.content_blocks) > 0
    ) then
      raise exception 'Add a translated question statement before review.'
        using errcode = '55000';
    end if;

    if new.kind = 'mcq' and not exists (
      select 1
      from public.question_answers as answers
      join public.question_translations as translations
        on translations.question_id = answers.question_id
       and jsonb_array_length(translations.content_blocks) > 0
      join public.question_answer_translations as answer_translations
        on answer_translations.question_id = answers.question_id
       and answer_translations.locale_code = translations.locale_code
      where answers.question_id = old.id
        and answers.correct_option_number is not null
        and jsonb_array_length(answer_translations.solution_blocks) > 0
        and (
          select count(*)
          from public.question_options as options
          join public.question_option_translations as option_translations
            on option_translations.question_id = options.question_id
           and option_translations.option_number = options.option_number
           and option_translations.locale_code = translations.locale_code
          where options.question_id = old.id
            and jsonb_array_length(option_translations.content_blocks) > 0
        ) = 5
    ) then
      raise exception 'Complete five translated options, an answer key, and an explanation before review.'
        using errcode = '55000';
    end if;

    if new.kind in ('structured', 'essay') and not exists (
      select 1
      from public.question_answers as answers
      join public.question_translations as translations
        on translations.question_id = answers.question_id
       and jsonb_array_length(translations.content_blocks) > 0
      join public.question_answer_translations as answer_translations
        on answer_translations.question_id = answers.question_id
       and answer_translations.locale_code = translations.locale_code
      where answers.question_id = old.id
        and (
          jsonb_array_length(answers.answer_data) > 0
          or jsonb_array_length(answer_translations.solution_blocks) > 0
          or jsonb_array_length(answer_translations.marking_scheme_blocks) > 0
        )
    ) then
      raise exception 'Add an answer, worked solution, or marking scheme before review.'
        using errcode = '55000';
    end if;

    new.approved_by := null;
    new.approved_at := null;
    new.published_by := null;
    new.published_at := null;
  elsif old.workflow_status = 'review' and new.workflow_status = 'approved'
    and v_role in ('admin', 'reviewer') then
    new.approved_by := auth.uid();
    new.approved_at := now();
    new.published_by := null;
    new.published_at := null;
  elsif new.workflow_status = 'draft'
    and (
      (old.workflow_status = 'review' and v_role in ('admin', 'editor', 'reviewer'))
      or (old.workflow_status in ('approved', 'published') and v_role in ('admin', 'editor'))
    ) then
    if old.workflow_status = 'published'
      and exists (
        select 1
        from public.papers
        where papers.id = old.paper_id
          and papers.is_published
          and (
            select count(*)
            from public.questions as published_questions
            where published_questions.paper_id = old.paper_id
              and published_questions.workflow_status = 'published'
          ) = 1
      ) then
      raise exception 'Unpublish the paper before moving its only published question to draft.'
        using errcode = '55000';
    end if;
    new.approved_by := null;
    new.approved_at := null;
    new.published_by := null;
    new.published_at := null;
  elsif old.workflow_status = 'approved' and new.workflow_status = 'published'
    and v_role in ('admin', 'publisher')
    and old.approved_by is not null then
    new.published_by := auth.uid();
    new.published_at := now();
  else
    raise exception 'This role cannot perform the requested workflow transition.'
      using errcode = '42501';
  end if;

  new.is_published := new.workflow_status = 'published';
  return new;
end;
$function$;

create trigger questions_workflow_guard
  before insert or update on public.questions
  for each row execute function public.guard_question_workflow();

create or replace function public.guard_draft_question_content()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
set row_security = off
as $function$
declare
  v_question_id uuid;
  v_workflow_status text;
begin
  if public.current_admin_role() is null
    or public.current_admin_role() not in ('admin', 'editor') then
    raise exception 'Only editors can manage question content.'
      using errcode = '42501';
  end if;

  if tg_op = 'DELETE' then
    v_question_id := old.question_id;
  else
    v_question_id := new.question_id;
  end if;

  select questions.workflow_status
  into v_workflow_status
  from public.questions
  where questions.id = v_question_id;

  if v_workflow_status is distinct from 'draft' then
    raise exception 'Question content can only be edited while the question is a draft.'
      using errcode = '55000';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$function$;

create trigger question_translations_draft_guard
  before insert or update or delete on public.question_translations
  for each row execute function public.guard_draft_question_content();

create trigger question_options_draft_guard
  before insert or update or delete on public.question_options
  for each row execute function public.guard_draft_question_content();

create trigger question_option_translations_draft_guard
  before insert or update or delete on public.question_option_translations
  for each row execute function public.guard_draft_question_content();

create trigger question_answers_draft_guard
  before insert or update or delete on public.question_answers
  for each row execute function public.guard_draft_question_content();

create trigger question_answer_translations_draft_guard
  before insert or update or delete on public.question_answer_translations
  for each row execute function public.guard_draft_question_content();

create trigger question_units_draft_guard
  before insert or update or delete on public.question_units
  for each row execute function public.guard_draft_question_content();

create or replace function public.guard_question_unit_subject()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
set row_security = off
as $function$
declare
  v_question_subject_id uuid;
  v_unit_subject_id uuid;
begin
  select papers.subject_id
  into v_question_subject_id
  from public.questions
  join public.papers on papers.id = questions.paper_id
  where questions.id = new.question_id;

  select syllabus_versions.subject_id
  into v_unit_subject_id
  from public.syllabus_units
  join public.syllabus_versions
    on syllabus_versions.id = syllabus_units.syllabus_version_id
  where syllabus_units.id = new.unit_id;

  if v_question_subject_id is distinct from v_unit_subject_id then
    raise exception 'A question and its syllabus unit must belong to the same subject.'
      using errcode = '23514';
  end if;
  return new;
end;
$function$;

create trigger question_unit_subject_guard
  before insert or update on public.question_units
  for each row execute function public.guard_question_unit_subject();

create or replace function public.guard_paper_publication()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
set row_security = off
as $function$
begin
  if new.is_published and not exists (
    select 1
    from public.questions
    where questions.paper_id = new.id
      and questions.workflow_status = 'published'
  ) then
    raise exception 'A paper needs at least one published question.'
      using errcode = '55000';
  end if;
  return new;
end;
$function$;

create trigger papers_publication_guard
  before insert or update of is_published on public.papers
  for each row execute function public.guard_paper_publication();

create or replace function public.guard_published_question_delete()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
set row_security = off
as $function$
begin
  if old.workflow_status = 'published'
    and exists (
      select 1
      from public.papers
      where papers.id = old.paper_id
        and papers.is_published
    ) then
    raise exception 'Unpublish the paper before deleting a published question.'
      using errcode = '55000';
  end if;
  return old;
end;
$function$;

create trigger published_question_delete_guard
  before delete on public.questions
  for each row execute function public.guard_published_question_delete();

create or replace function public.guard_syllabus_unit_parent()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
set row_security = off
as $function$
declare
  v_parent_version_id uuid;
  v_would_cycle boolean;
begin
  if exists (
    select 1
    from public.syllabus_units as child
    where child.parent_unit_id = new.id
      and child.syllabus_version_id <> new.syllabus_version_id
  ) then
    raise exception 'A syllabus unit with children cannot change versions.'
      using errcode = '23514';
  end if;

  if new.parent_unit_id is null then
    return new;
  end if;

  select syllabus_units.syllabus_version_id
  into v_parent_version_id
  from public.syllabus_units
  where syllabus_units.id = new.parent_unit_id;

  if v_parent_version_id is distinct from new.syllabus_version_id then
    raise exception 'A syllabus parent must belong to the same version.'
      using errcode = '23514';
  end if;

  with recursive ancestors as (
    select id, parent_unit_id
    from public.syllabus_units
    where id = new.parent_unit_id
    union all
    select parent.id, parent.parent_unit_id
    from public.syllabus_units as parent
    join ancestors on parent.id = ancestors.parent_unit_id
  )
  select exists (
    select 1
    from ancestors
    where ancestors.id = new.id
  )
  into v_would_cycle;

  if v_would_cycle then
    raise exception 'A syllabus unit cannot be nested beneath itself.'
      using errcode = '23514';
  end if;

  return new;
end;
$function$;

create trigger syllabus_unit_parent_guard
  before insert or update of parent_unit_id, syllabus_version_id
  on public.syllabus_units
  for each row execute function public.guard_syllabus_unit_parent();

create or replace function public.guard_paper_subject_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
set row_security = off
as $function$
begin
  if new.subject_id is distinct from old.subject_id
    and exists (
      select 1
      from public.questions
      join public.question_units
        on question_units.question_id = questions.id
      join public.syllabus_units
        on syllabus_units.id = question_units.unit_id
      join public.syllabus_versions
        on syllabus_versions.id = syllabus_units.syllabus_version_id
      where questions.paper_id = old.id
        and syllabus_versions.subject_id is distinct from new.subject_id
    ) then
    raise exception 'Paper subject conflicts with one or more linked syllabus units.'
      using errcode = '23514';
  end if;
  return new;
end;
$function$;

create trigger paper_subject_change_guard
  before update of subject_id on public.papers
  for each row execute function public.guard_paper_subject_change();

create or replace function public.transition_question_status(
  p_question_id uuid,
  p_workflow_status text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
set row_security = off
as $function$
begin
  if public.current_admin_role() is null then
    raise exception 'Administrator access is required.'
      using errcode = '42501';
  end if;

  update public.questions
  set workflow_status = p_workflow_status
  where id = p_question_id;

  if not found then
    raise exception 'Question not found.'
      using errcode = 'P0002';
  end if;
end;
$function$;

create or replace function public.admin_save_paper(
  p_paper_id uuid,
  p_paper jsonb
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
set row_security = off
as $function$
declare
  v_paper_id uuid;
  v_locale text;
begin
  if not public.has_admin_role(array['admin', 'editor']::text[]) then
    raise exception 'Editor access is required.'
      using errcode = '42501';
  end if;
  if jsonb_typeof(p_paper) <> 'object' then
    raise exception 'Paper payload must be an object.'
      using errcode = '22023';
  end if;

  if p_paper_id is null then
    insert into public.papers (
      subject_id,
      exam_year,
      paper_number,
      paper_format,
      is_published
    )
    values (
      (p_paper ->> 'subjectId')::uuid,
      (p_paper ->> 'examYear')::smallint,
      (p_paper ->> 'paperNumber')::smallint,
      p_paper ->> 'paperFormat',
      false
    )
    returning id into v_paper_id;
  else
    update public.papers
    set subject_id = (p_paper ->> 'subjectId')::uuid,
        exam_year = (p_paper ->> 'examYear')::smallint,
        paper_number = (p_paper ->> 'paperNumber')::smallint,
        paper_format = p_paper ->> 'paperFormat',
        is_published = coalesce((p_paper ->> 'isPublished')::boolean, false)
    where id = p_paper_id
    returning id into v_paper_id;

    if v_paper_id is null then
      raise exception 'Paper not found.'
        using errcode = 'P0002';
    end if;

    delete from public.paper_languages
    where paper_id = v_paper_id;
  end if;

  for v_locale in
    select value
    from jsonb_array_elements_text(
      coalesce(p_paper -> 'languages', '[]'::jsonb)
    )
  loop
    insert into public.paper_languages (paper_id, locale_code, configured_by)
    values (v_paper_id, v_locale, auth.uid());
  end loop;

  return v_paper_id;
end;
$function$;

create or replace function public.admin_save_syllabus_version(
  p_version_id uuid,
  p_version jsonb
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
set row_security = off
as $function$
declare
  v_version_id uuid;
begin
  if not public.has_admin_role(array['admin', 'editor']::text[]) then
    raise exception 'Editor access is required.'
      using errcode = '42501';
  end if;
  if jsonb_typeof(p_version) <> 'object' then
    raise exception 'Syllabus version payload must be an object.'
      using errcode = '22023';
  end if;

  if p_version_id is null then
    insert into public.syllabus_versions (subject_id, version_label, is_active)
    values (
      (p_version ->> 'subjectId')::uuid,
      p_version ->> 'versionLabel',
      coalesce((p_version ->> 'isActive')::boolean, false)
    )
    returning id into v_version_id;
  else
    update public.syllabus_versions
    set subject_id = (p_version ->> 'subjectId')::uuid,
        version_label = p_version ->> 'versionLabel',
        is_active = coalesce((p_version ->> 'isActive')::boolean, false)
    where id = p_version_id
    returning id into v_version_id;

    if v_version_id is null then
      raise exception 'Syllabus version not found.'
        using errcode = 'P0002';
    end if;
  end if;
  return v_version_id;
end;
$function$;

create or replace function public.admin_save_syllabus_unit(
  p_unit_id uuid,
  p_unit jsonb
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
set row_security = off
as $function$
declare
  v_unit_id uuid;
  v_translation record;
begin
  if not public.has_admin_role(array['admin', 'editor']::text[]) then
    raise exception 'Editor access is required.'
      using errcode = '42501';
  end if;
  if jsonb_typeof(p_unit) <> 'object' then
    raise exception 'Syllabus unit payload must be an object.'
      using errcode = '22023';
  end if;

  if p_unit_id is null then
    insert into public.syllabus_units (
      syllabus_version_id,
      parent_unit_id,
      slug,
      unit_code,
      sort_order,
      is_published
    )
    values (
      (p_unit ->> 'syllabusVersionId')::uuid,
      nullif(p_unit ->> 'parentUnitId', '')::uuid,
      p_unit ->> 'slug',
      nullif(p_unit ->> 'unitCode', ''),
      (p_unit ->> 'sortOrder')::integer,
      coalesce((p_unit ->> 'isPublished')::boolean, false)
    )
    returning id into v_unit_id;
  else
    update public.syllabus_units
    set syllabus_version_id = (p_unit ->> 'syllabusVersionId')::uuid,
        parent_unit_id = nullif(p_unit ->> 'parentUnitId', '')::uuid,
        slug = p_unit ->> 'slug',
        unit_code = nullif(p_unit ->> 'unitCode', ''),
        sort_order = (p_unit ->> 'sortOrder')::integer,
        is_published = coalesce((p_unit ->> 'isPublished')::boolean, false)
    where id = p_unit_id
    returning id into v_unit_id;

    if v_unit_id is null then
      raise exception 'Syllabus unit not found.'
        using errcode = 'P0002';
    end if;
    delete from public.syllabus_unit_translations
    where unit_id = v_unit_id;
  end if;

  for v_translation in
    select key as locale_code, value as translation
    from jsonb_each(coalesce(p_unit -> 'translations', '{}'::jsonb))
  loop
    insert into public.syllabus_unit_translations (
      unit_id,
      locale_code,
      title,
      description
    )
    values (
      v_unit_id,
      v_translation.locale_code,
      v_translation.translation ->> 'title',
      coalesce(v_translation.translation ->> 'description', '')
    );
  end loop;
  return v_unit_id;
end;
$function$;

create or replace function public.admin_save_question(
  p_question_id uuid,
  p_question jsonb
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
set row_security = off
as $function$
declare
  v_question_id uuid;
  v_translation record;
  v_option jsonb;
  v_option_translation record;
  v_answer_translation record;
  v_unit_id uuid;
begin
  if not public.has_admin_role(array['admin', 'editor']::text[]) then
    raise exception 'Editor access is required.'
      using errcode = '42501';
  end if;
  if jsonb_typeof(p_question) <> 'object' then
    raise exception 'Question payload must be an object.'
      using errcode = '22023';
  end if;

  if p_question_id is null then
    insert into public.questions (
      paper_id,
      parent_question_id,
      slug,
      question_number,
      display_order,
      kind,
      marks,
      workflow_status,
      is_published
    )
    values (
      (p_question ->> 'paperId')::uuid,
      nullif(p_question ->> 'parentQuestionId', '')::uuid,
      p_question ->> 'slug',
      p_question ->> 'questionNumber',
      (p_question ->> 'displayOrder')::integer,
      p_question ->> 'kind',
      nullif(p_question ->> 'marks', '')::smallint,
      'draft',
      false
    )
    returning id into v_question_id;
  else
    update public.questions
    set paper_id = (p_question ->> 'paperId')::uuid,
        parent_question_id = nullif(p_question ->> 'parentQuestionId', '')::uuid,
        slug = p_question ->> 'slug',
        question_number = p_question ->> 'questionNumber',
        display_order = (p_question ->> 'displayOrder')::integer,
        kind = p_question ->> 'kind',
        marks = nullif(p_question ->> 'marks', '')::smallint
    where id = p_question_id
      and workflow_status = 'draft'
    returning id into v_question_id;

    if v_question_id is null then
      raise exception 'Question not found or is no longer a draft.'
        using errcode = '55000';
    end if;

    delete from public.question_answer_translations
    where question_id = v_question_id;
    delete from public.question_answers
    where question_id = v_question_id;
    delete from public.question_option_translations
    where question_id = v_question_id;
    delete from public.question_options
    where question_id = v_question_id;
    delete from public.question_translations
    where question_id = v_question_id;
    delete from public.question_units
    where question_id = v_question_id;
  end if;

  for v_translation in
    select key as locale_code, value as translation
    from jsonb_each(coalesce(p_question -> 'translations', '{}'::jsonb))
  loop
    insert into public.question_translations (
      question_id,
      locale_code,
      short_title,
      content_blocks
    )
    values (
      v_question_id,
      v_translation.locale_code,
      nullif(v_translation.translation ->> 'shortTitle', ''),
      coalesce(v_translation.translation -> 'contentBlocks', '[]'::jsonb)
    );
  end loop;

  for v_option in
    select value
    from jsonb_array_elements(coalesce(p_question -> 'options', '[]'::jsonb))
  loop
    insert into public.question_options (
      question_id,
      option_number,
      display_order
    )
    values (
      v_question_id,
      (v_option ->> 'optionNumber')::smallint,
      (v_option ->> 'optionNumber')::smallint
    );

    for v_option_translation in
      select key as locale_code, value as content_blocks
      from jsonb_each(coalesce(v_option -> 'translations', '{}'::jsonb))
    loop
      insert into public.question_option_translations (
        question_id,
        option_number,
        locale_code,
        content_blocks
      )
      values (
        v_question_id,
        (v_option ->> 'optionNumber')::smallint,
        v_option_translation.locale_code,
        v_option_translation.content_blocks
      );
    end loop;
  end loop;

  if jsonb_typeof(p_question -> 'answer') = 'object' then
    insert into public.question_answers (
      question_id,
      correct_option_number,
      answer_data
    )
    values (
      v_question_id,
      nullif(p_question #>> '{answer,correctOptionNumber}', '')::smallint,
      coalesce(p_question #> '{answer,answerData}', '[]'::jsonb)
    );

    for v_answer_translation in
      select key as locale_code, value as translation
      from jsonb_each(
        coalesce(p_question #> '{answer,translations}', '{}'::jsonb)
      )
    loop
      insert into public.question_answer_translations (
        question_id,
        locale_code,
        solution_blocks,
        marking_scheme_blocks
      )
      values (
        v_question_id,
        v_answer_translation.locale_code,
        coalesce(v_answer_translation.translation -> 'solutionBlocks', '[]'::jsonb),
        coalesce(v_answer_translation.translation -> 'markingSchemeBlocks', '[]'::jsonb)
      );
    end loop;
  end if;

  for v_unit_id in
    select value::uuid
    from jsonb_array_elements_text(coalesce(p_question -> 'unitIds', '[]'::jsonb))
  loop
    insert into public.question_units (question_id, unit_id)
    values (v_question_id, v_unit_id);
  end loop;

  return v_question_id;
end;
$function$;

revoke all on function public.transition_question_status(uuid, text)
  from public, anon;
revoke all on function public.admin_save_question(uuid, jsonb)
  from public, anon;
revoke all on function public.admin_save_paper(uuid, jsonb)
  from public, anon;
revoke all on function public.admin_save_syllabus_version(uuid, jsonb)
  from public, anon;
revoke all on function public.admin_save_syllabus_unit(uuid, jsonb)
  from public, anon;
grant execute on function public.transition_question_status(uuid, text)
  to authenticated;
grant execute on function public.admin_save_question(uuid, jsonb)
  to authenticated;
grant execute on function public.admin_save_paper(uuid, jsonb)
  to authenticated;
grant execute on function public.admin_save_syllabus_version(uuid, jsonb)
  to authenticated;
grant execute on function public.admin_save_syllabus_unit(uuid, jsonb)
  to authenticated;

create policy "Administrators can manage subjects"
  on public.subjects
  for all
  to authenticated
  using (public.has_admin_role(array['admin', 'editor']::text[]))
  with check (public.has_admin_role(array['admin', 'editor']::text[]));

create policy "Administrators can manage subject translations"
  on public.subject_translations
  for all
  to authenticated
  using (public.has_admin_role(array['admin', 'editor']::text[]))
  with check (public.has_admin_role(array['admin', 'editor']::text[]));

create policy "Administrators can manage syllabus versions"
  on public.syllabus_versions
  for all
  to authenticated
  using (public.has_admin_role(array['admin', 'editor']::text[]))
  with check (public.has_admin_role(array['admin', 'editor']::text[]));

create policy "Administrators can manage syllabus units"
  on public.syllabus_units
  for all
  to authenticated
  using (public.has_admin_role(array['admin', 'editor']::text[]))
  with check (public.has_admin_role(array['admin', 'editor']::text[]));

create policy "Administrators can manage syllabus translations"
  on public.syllabus_unit_translations
  for all
  to authenticated
  using (public.has_admin_role(array['admin', 'editor']::text[]))
  with check (public.has_admin_role(array['admin', 'editor']::text[]));

create policy "Administrators can read all papers"
  on public.papers
  for select
  to authenticated
  using (
    public.has_admin_role(array['admin', 'editor', 'reviewer', 'publisher']::text[])
  );

create policy "Editors can create papers"
  on public.papers
  for insert
  to authenticated
  with check (public.has_admin_role(array['admin', 'editor']::text[]));

create policy "Editors can update papers"
  on public.papers
  for update
  to authenticated
  using (public.has_admin_role(array['admin', 'editor']::text[]))
  with check (public.has_admin_role(array['admin', 'editor']::text[]));

create policy "Editors can delete papers"
  on public.papers
  for delete
  to authenticated
  using (public.has_admin_role(array['admin', 'editor']::text[]));

create policy "Administrators can read all questions"
  on public.questions
  for select
  to authenticated
  using (
    public.has_admin_role(array['admin', 'editor', 'reviewer', 'publisher']::text[])
  );

create policy "Editors can create questions"
  on public.questions
  for insert
  to authenticated
  with check (public.has_admin_role(array['admin', 'editor']::text[]));

create policy "Editors can update questions"
  on public.questions
  for update
  to authenticated
  using (public.has_admin_role(array['admin', 'editor']::text[]))
  with check (public.has_admin_role(array['admin', 'editor']::text[]));

create policy "Editors can delete questions"
  on public.questions
  for delete
  to authenticated
  using (public.has_admin_role(array['admin', 'editor']::text[]));

create policy "Administrators can read all question translations"
  on public.question_translations
  for select
  to authenticated
  using (
    public.has_admin_role(array['admin', 'editor', 'reviewer', 'publisher']::text[])
  );

create policy "Editors can manage question translations"
  on public.question_translations
  for all
  to authenticated
  using (public.has_admin_role(array['admin', 'editor']::text[]))
  with check (public.has_admin_role(array['admin', 'editor']::text[]));

create policy "Administrators can read all question options"
  on public.question_options
  for select
  to authenticated
  using (
    public.has_admin_role(array['admin', 'editor', 'reviewer', 'publisher']::text[])
  );

create policy "Editors can manage question options"
  on public.question_options
  for all
  to authenticated
  using (public.has_admin_role(array['admin', 'editor']::text[]))
  with check (public.has_admin_role(array['admin', 'editor']::text[]));

create policy "Administrators can read all option translations"
  on public.question_option_translations
  for select
  to authenticated
  using (
    public.has_admin_role(array['admin', 'editor', 'reviewer', 'publisher']::text[])
  );

create policy "Editors can manage option translations"
  on public.question_option_translations
  for all
  to authenticated
  using (public.has_admin_role(array['admin', 'editor']::text[]))
  with check (public.has_admin_role(array['admin', 'editor']::text[]));

create policy "Editors and reviewers can read question answers"
  on public.question_answers
  for select
  to authenticated
  using (public.has_admin_role(array['admin', 'editor', 'reviewer']::text[]));

create policy "Editors can manage question answers"
  on public.question_answers
  for all
  to authenticated
  using (public.has_admin_role(array['admin', 'editor']::text[]))
  with check (public.has_admin_role(array['admin', 'editor']::text[]));

create policy "Editors and reviewers can read answer translations"
  on public.question_answer_translations
  for select
  to authenticated
  using (public.has_admin_role(array['admin', 'editor', 'reviewer']::text[]));

create policy "Editors can manage answer translations"
  on public.question_answer_translations
  for all
  to authenticated
  using (public.has_admin_role(array['admin', 'editor']::text[]))
  with check (public.has_admin_role(array['admin', 'editor']::text[]));

create policy "Administrators can read question-unit links"
  on public.question_units
  for select
  to authenticated
  using (
    public.has_admin_role(array['admin', 'editor', 'reviewer', 'publisher']::text[])
  );

create policy "Editors can manage question-unit links"
  on public.question_units
  for all
  to authenticated
  using (public.has_admin_role(array['admin', 'editor']::text[]))
  with check (public.has_admin_role(array['admin', 'editor']::text[]));

grant select, insert, update, delete on public.subjects to authenticated;
grant select, insert, update, delete on public.subject_translations to authenticated;
grant select, insert, update, delete on public.syllabus_versions to authenticated;
grant select, insert, update, delete on public.syllabus_units to authenticated;
grant select, insert, update, delete on public.syllabus_unit_translations to authenticated;
grant select on public.question_answers to authenticated;
grant select on public.question_answer_translations to authenticated;
grant insert, update, delete on public.papers to authenticated;
revoke insert, update, delete on public.questions from authenticated;
revoke insert, update, delete on public.question_translations from authenticated;
revoke insert, update, delete on public.question_options from authenticated;
revoke insert, update, delete on public.question_option_translations from authenticated;
revoke insert, update, delete on public.question_answers from authenticated;
revoke insert, update, delete on public.question_answer_translations from authenticated;
revoke insert, update, delete on public.question_units from authenticated;

create trigger papers_admin_audit
  after insert or update or delete on public.papers
  for each row execute function public.write_admin_audit_log();

create trigger paper_languages_admin_audit
  after insert or update or delete on public.paper_languages
  for each row execute function public.write_admin_audit_log();

create trigger questions_admin_audit
  after insert or update or delete on public.questions
  for each row execute function public.write_admin_audit_log();

create trigger syllabus_units_admin_audit
  after insert or update or delete on public.syllabus_units
  for each row execute function public.write_admin_audit_log();

create trigger subjects_admin_audit
  after insert or update or delete on public.subjects
  for each row execute function public.write_admin_audit_log();

create trigger subject_translations_admin_audit
  after insert or update or delete on public.subject_translations
  for each row execute function public.write_admin_audit_log();

create trigger syllabus_versions_admin_audit
  after insert or update or delete on public.syllabus_versions
  for each row execute function public.write_admin_audit_log();

create trigger syllabus_unit_translations_admin_audit
  after insert or update or delete on public.syllabus_unit_translations
  for each row execute function public.write_admin_audit_log();

create trigger paper_sources_admin_audit
  after insert or update or delete on public.paper_sources
  for each row execute function public.write_admin_audit_log();

create trigger question_translations_admin_audit
  after insert or update or delete on public.question_translations
  for each row execute function public.write_admin_audit_log();

create trigger question_options_admin_audit
  after insert or update or delete on public.question_options
  for each row execute function public.write_admin_audit_log();

create trigger question_option_translations_admin_audit
  after insert or update or delete on public.question_option_translations
  for each row execute function public.write_admin_audit_log();

create trigger question_answers_admin_audit
  after insert or update or delete on public.question_answers
  for each row execute function public.write_admin_audit_log();

create trigger question_answer_translations_admin_audit
  after insert or update or delete on public.question_answer_translations
  for each row execute function public.write_admin_audit_log();

create trigger question_units_admin_audit
  after insert or update or delete on public.question_units
  for each row execute function public.write_admin_audit_log();
