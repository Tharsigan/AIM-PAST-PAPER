create extension if not exists pg_trgm with schema extensions;

insert into public.subjects (slug, sort_order)
values
  ('combined-mathematics', 2),
  ('pure-mathematics', 3),
  ('applied-mathematics', 4)
on conflict (slug) do update
set sort_order = excluded.sort_order;

insert into public.subject_translations (
  subject_id,
  locale_code,
  name,
  description
)
select
  subjects.id,
  translations.locale_code,
  translations.name,
  translations.description
from (
  values
    ('combined-mathematics', 'en', 'Combined Mathematics', 'Practise published Combined Mathematics questions.'),
    ('combined-mathematics', 'ta', 'இணைந்த கணிதம்', 'வெளியிடப்பட்ட இணைந்த கணித வினாக்களைப் பயிற்சி செய்யுங்கள்.'),
    ('pure-mathematics', 'en', 'Pure Mathematics', 'Practise published Pure Mathematics questions.'),
    ('pure-mathematics', 'ta', 'தூய கணிதம்', 'வெளியிடப்பட்ட தூய கணித வினாக்களைப் பயிற்சி செய்யுங்கள்.'),
    ('applied-mathematics', 'en', 'Applied Mathematics', 'Practise published Applied Mathematics questions.'),
    ('applied-mathematics', 'ta', 'பிரயோக கணிதம்', 'வெளியிடப்பட்ட பிரயோக கணித வினாக்களைப் பயிற்சி செய்யுங்கள்.')
) as translations(subject_slug, locale_code, name, description)
join public.subjects on subjects.slug = translations.subject_slug
on conflict (subject_id, locale_code) do update
set name = excluded.name,
    description = excluded.description;

alter table public.questions
  add column difficulty text
  check (difficulty is null or difficulty in ('easy', 'medium', 'hard'));

create index question_translations_search_trgm_idx
  on public.question_translations
  using gin (
    (lower(coalesce(short_title, '') || ' ' || content_blocks::text))
    extensions.gin_trgm_ops
  );

create index syllabus_unit_translations_search_trgm_idx
  on public.syllabus_unit_translations
  using gin (lower(title) extensions.gin_trgm_ops);

create table public.student_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (length(display_name) <= 120),
  preferred_locale text not null default 'en' references public.locales(code),
  preferred_subject_id uuid references public.subjects(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.create_student_profile()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  insert into public.student_profiles (
    user_id,
    display_name,
    preferred_locale
  )
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    case
      when new.raw_user_meta_data ->> 'preferred_locale' in ('en', 'ta')
        then new.raw_user_meta_data ->> 'preferred_locale'
      else 'en'
    end
  )
  on conflict (user_id) do nothing;
  return new;
end;
$function$;

create trigger auth_user_create_student_profile
  after insert on auth.users
  for each row execute function public.create_student_profile();

insert into public.student_profiles (user_id, display_name)
select
  users.id,
  left(coalesce(users.raw_user_meta_data ->> 'full_name', ''), 120)
from auth.users as users
on conflict (user_id) do nothing;

create function public.touch_student_profile_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  new.updated_at := now();
  return new;
end;
$function$;

create trigger student_profiles_updated_at
  before update on public.student_profiles
  for each row execute function public.touch_student_profile_updated_at();

create table public.student_question_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  selected_option smallint check (
    selected_option is null or selected_option between 1 and 5
  ),
  written_response text check (
    written_response is null or length(written_response) <= 10000
  ),
  is_correct boolean,
  completed_at timestamptz not null default now(),
  check (selected_option is null or written_response is null)
);

create index student_question_attempts_user_completed_idx
  on public.student_question_attempts (user_id, completed_at desc);

create index student_question_attempts_question_user_idx
  on public.student_question_attempts (question_id, user_id);

create table public.student_exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  paper_id uuid not null references public.papers(id) on delete restrict,
  locale_code text not null references public.locales(code),
  duration_seconds integer not null check (
    duration_seconds between 300 and 14400
  ),
  started_at timestamptz not null default now(),
  deadline_at timestamptz not null,
  submitted_at timestamptz,
  objective_earned_marks numeric(8, 2),
  objective_available_marks numeric(8, 2),
  manual_question_count integer,
  check (deadline_at > started_at),
  check (
    (submitted_at is null and objective_earned_marks is null
      and objective_available_marks is null and manual_question_count is null)
    or
    (submitted_at is not null and objective_earned_marks is not null
      and objective_available_marks is not null and manual_question_count is not null)
  )
);

create index student_exam_attempts_user_started_idx
  on public.student_exam_attempts (user_id, started_at desc);

create index student_exam_attempts_open_idx
  on public.student_exam_attempts (user_id, deadline_at)
  where submitted_at is null;

create table public.student_exam_answers (
  exam_attempt_id uuid not null
    references public.student_exam_attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  selected_option smallint check (
    selected_option is null or selected_option between 1 and 5
  ),
  written_response text check (
    written_response is null or length(written_response) <= 10000
  ),
  saved_at timestamptz not null default now(),
  primary key (exam_attempt_id, question_id),
  check (selected_option is null or written_response is null)
);

create table public.student_question_bookmarks (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

create index student_question_bookmarks_user_created_idx
  on public.student_question_bookmarks (user_id, created_at desc);

create table public.student_collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create index student_collections_user_created_idx
  on public.student_collections (user_id, created_at);

create trigger student_collections_updated_at
  before update on public.student_collections
  for each row execute function public.touch_student_profile_updated_at();

create table public.student_collection_questions (
  collection_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (collection_id, question_id),
  foreign key (collection_id, user_id)
    references public.student_collections(id, user_id) on delete cascade
);

create index student_collection_questions_user_created_idx
  on public.student_collection_questions (user_id, created_at desc);

alter table public.student_profiles enable row level security;
alter table public.student_question_attempts enable row level security;
alter table public.student_exam_attempts enable row level security;
alter table public.student_exam_answers enable row level security;
alter table public.student_question_bookmarks enable row level security;
alter table public.student_collections enable row level security;
alter table public.student_collection_questions enable row level security;

create policy "Students can read their profile"
  on public.student_profiles for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Students can update their profile"
  on public.student_profiles for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Students can read their question attempts"
  on public.student_question_attempts for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Students can read their exam attempts"
  on public.student_exam_attempts for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Students can read their exam answers"
  on public.student_exam_answers for select to authenticated
  using (
    exists (
      select 1
      from public.student_exam_attempts
      where student_exam_attempts.id = student_exam_answers.exam_attempt_id
        and student_exam_attempts.user_id = (select auth.uid())
    )
  );

create policy "Students can read their bookmarks"
  on public.student_question_bookmarks for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Students can bookmark published questions"
  on public.student_question_bookmarks for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.questions
      join public.papers on papers.id = questions.paper_id
      where questions.id = student_question_bookmarks.question_id
        and questions.is_published
        and papers.is_published
    )
  );

create policy "Students can remove their bookmarks"
  on public.student_question_bookmarks for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "Students can manage their collections"
  on public.student_collections for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Students can manage their collection questions"
  on public.student_collection_questions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.questions
      join public.papers on papers.id = questions.paper_id
      where questions.id = student_collection_questions.question_id
        and questions.is_published
        and papers.is_published
    )
  );

grant select, update on public.student_profiles to authenticated;
grant select on public.student_question_attempts to authenticated;
grant select on public.student_exam_attempts to authenticated;
grant select on public.student_exam_answers to authenticated;
grant select, insert, delete on public.student_question_bookmarks to authenticated;
grant select, insert, update, delete on public.student_collections to authenticated;
grant select, insert, update, delete on public.student_collection_questions to authenticated;

create or replace function public.search_published_questions(
  p_query text default null,
  p_subject_slug text default null,
  p_exam_year smallint default null,
  p_unit_id uuid default null,
  p_kind text default null,
  p_locale text default 'en',
  p_difficulty text default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = pg_catalog, public, extensions, pg_temp
as $function$
declare
  v_query text := nullif(trim(p_query), '');
  v_pattern text;
  v_result jsonb;
begin
  if p_locale is null
    or p_locale not in ('en', 'ta')
    or (p_kind is not null and p_kind not in ('mcq', 'structured', 'essay'))
    or (p_difficulty is not null and p_difficulty not in ('easy', 'medium', 'hard'))
    or (p_exam_year is not null and p_exam_year not between 1900 and 2200)
    or p_limit is null
    or p_limit not between 1 and 50
    or p_offset is null
    or p_offset not between 0 and 5000
    or length(coalesce(v_query, '')) > 120
  then
    raise exception 'Invalid question search filters.' using errcode = '22023';
  end if;

  if v_query is not null then
    v_pattern := '%' ||
      replace(replace(replace(lower(v_query), E'\\', E'\\\\'), '%', E'\\%'), '_', E'\\_')
      || '%';
  end if;

  with filtered as (
    select
      questions.id,
      questions.slug,
      questions.question_number,
      questions.display_order,
      questions.kind,
      questions.marks,
      questions.difficulty,
      translations.short_title,
      translations.content_blocks,
      papers.id as paper_id,
      papers.exam_year,
      papers.paper_number,
      subjects.slug as subject_slug,
      subject_translations.name as subject_name,
      coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'id', syllabus_units.id,
            'slug', syllabus_units.slug,
            'title', unit_translations.title
          )
          order by syllabus_units.sort_order
        )
        from public.question_units
        join public.syllabus_units
          on syllabus_units.id = question_units.unit_id
         and syllabus_units.is_published
        join public.syllabus_versions
          on syllabus_versions.id = syllabus_units.syllabus_version_id
         and syllabus_versions.is_active
        join public.syllabus_unit_translations as unit_translations
          on unit_translations.unit_id = syllabus_units.id
         and unit_translations.locale_code = p_locale
        where question_units.question_id = questions.id
      ), '[]'::jsonb) as units
    from public.questions
    join public.papers on papers.id = questions.paper_id
    join public.subjects on subjects.id = papers.subject_id
    join public.subject_translations
      on subject_translations.subject_id = subjects.id
     and subject_translations.locale_code = p_locale
    join public.question_translations as translations
      on translations.question_id = questions.id
     and translations.locale_code = p_locale
    where questions.is_published
      and papers.is_published
      and subjects.is_active
      and (p_subject_slug is null or subjects.slug = p_subject_slug)
      and (p_exam_year is null or papers.exam_year = p_exam_year)
      and (p_kind is null or questions.kind = p_kind)
      and (p_difficulty is null or questions.difficulty = p_difficulty)
      and (
        p_unit_id is null
        or exists (
          select 1
          from public.question_units
          join public.syllabus_units
            on syllabus_units.id = question_units.unit_id
           and syllabus_units.is_published
          join public.syllabus_versions
            on syllabus_versions.id = syllabus_units.syllabus_version_id
           and syllabus_versions.is_active
          where question_units.question_id = questions.id
            and syllabus_units.id = p_unit_id
        )
      )
      and (
        v_pattern is null
        or lower(coalesce(translations.short_title, '') || ' ' || translations.content_blocks::text)
          like v_pattern escape E'\\'
        or exists (
          select 1
          from public.question_units
          join public.syllabus_units
            on syllabus_units.id = question_units.unit_id
           and syllabus_units.is_published
          join public.syllabus_versions
            on syllabus_versions.id = syllabus_units.syllabus_version_id
           and syllabus_versions.is_active
          join public.syllabus_unit_translations as unit_translations
            on unit_translations.unit_id = syllabus_units.id
           and unit_translations.locale_code = p_locale
          where question_units.question_id = questions.id
            and lower(unit_translations.title) like v_pattern escape E'\\'
        )
      )
  ),
  page as (
    select *
    from filtered
    order by exam_year desc, paper_number, display_order, id
    limit p_limit
    offset p_offset
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'results', coalesce(
      (select jsonb_agg(to_jsonb(page) order by exam_year desc, paper_number, display_order, id)
       from page),
      '[]'::jsonb
    )
  )
  into v_result;

  return v_result;
end;
$function$;

revoke all on function public.search_published_questions(
  text, text, smallint, uuid, text, text, text, integer, integer
) from public;
grant execute on function public.search_published_questions(
  text, text, smallint, uuid, text, text, text, integer, integer
) to anon, authenticated;

create function public.record_student_practice_attempt(
  p_question_id uuid,
  p_locale text,
  p_option_number smallint default null,
  p_written_response text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_user_id uuid := auth.uid();
  v_result jsonb;
  v_attempt_id uuid;
  v_is_correct boolean;
begin
  if v_user_id is null then
    raise exception 'Sign in to save practice progress.' using errcode = '42501';
  end if;
  if p_written_response is not null and length(p_written_response) > 10000 then
    raise exception 'Written response is too long.' using errcode = '22023';
  end if;

  v_result := public.submit_question_answer(
    p_question_id,
    p_locale,
    p_option_number
  );
  if v_result is null then
    return null;
  end if;

  if v_result ->> 'kind' = 'mcq' and p_written_response is not null then
    raise exception 'Written responses are only allowed for structured questions.'
      using errcode = '22023';
  end if;
  if v_result ->> 'kind' <> 'mcq' and p_option_number is not null then
    raise exception 'Options can only be submitted for multiple-choice questions.'
      using errcode = '22023';
  end if;

  v_is_correct := case
    when v_result ->> 'isCorrect' is null then null
    else (v_result ->> 'isCorrect')::boolean
  end;

  insert into public.student_question_attempts (
    user_id,
    question_id,
    selected_option,
    written_response,
    is_correct
  )
  values (
    v_user_id,
    p_question_id,
    p_option_number,
    nullif(trim(p_written_response), ''),
    v_is_correct
  )
  returning id into v_attempt_id;

  return jsonb_build_object(
    'attemptId', v_attempt_id,
    'result', v_result
  );
end;
$function$;

revoke all on function public.record_student_practice_attempt(
  uuid, text, smallint, text
) from public;
grant execute on function public.record_student_practice_attempt(
  uuid, text, smallint, text
) to authenticated;

create function public.finalize_student_exam_attempt(
  p_attempt_id uuid,
  p_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_attempt public.student_exam_attempts%rowtype;
  v_earned numeric(8, 2);
  v_available numeric(8, 2);
  v_manual_count integer;
begin
  if auth.uid() is null or auth.uid() <> p_user_id then
    raise exception 'You cannot submit another student''s examination.'
      using errcode = '42501';
  end if;

  select *
  into v_attempt
  from public.student_exam_attempts
  where id = p_attempt_id
    and user_id = p_user_id
  for update;

  if not found then
    raise exception 'Examination attempt not found.' using errcode = 'P0002';
  end if;

  if v_attempt.submitted_at is null then
    select
      coalesce(sum(
        case
          when questions.kind = 'mcq'
            and student_exam_answers.selected_option = question_answers.correct_option_number
            then coalesce(questions.marks, 1)
          else 0
        end
      ), 0),
      coalesce(sum(
        case when questions.kind = 'mcq' then coalesce(questions.marks, 1) else 0 end
      ), 0),
      count(*) filter (where questions.kind <> 'mcq')::integer
    into v_earned, v_available, v_manual_count
    from public.questions
    join public.question_translations
      on question_translations.question_id = questions.id
     and question_translations.locale_code = v_attempt.locale_code
    left join public.student_exam_answers
      on student_exam_answers.exam_attempt_id = v_attempt.id
     and student_exam_answers.question_id = questions.id
    left join public.question_answers
      on question_answers.question_id = questions.id
    where questions.paper_id = v_attempt.paper_id
      and questions.is_published;

    update public.student_exam_attempts
    set submitted_at = least(clock_timestamp(), deadline_at),
        objective_earned_marks = v_earned,
        objective_available_marks = v_available,
        manual_question_count = v_manual_count
    where id = v_attempt.id
    returning * into v_attempt;
  end if;

  return jsonb_build_object(
    'attemptId', v_attempt.id,
    'submittedAt', v_attempt.submitted_at,
    'objectiveEarnedMarks', v_attempt.objective_earned_marks,
    'objectiveAvailableMarks', v_attempt.objective_available_marks,
    'manualQuestionCount', v_attempt.manual_question_count,
    'manualAssessmentRequired', v_attempt.manual_question_count > 0
  );
end;
$function$;

revoke all on function public.finalize_student_exam_attempt(uuid, uuid)
  from public, anon, authenticated;

create function public.start_student_exam_attempt(
  p_paper_id uuid,
  p_locale text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_user_id uuid := auth.uid();
  v_attempt public.student_exam_attempts%rowtype;
  v_existing public.student_exam_attempts%rowtype;
  v_started_at timestamptz;
  v_duration_seconds constant integer := 10800;
begin
  if v_user_id is null then
    raise exception 'Sign in to start an examination.' using errcode = '42501';
  end if;
  if p_locale is null or p_locale not in ('en', 'ta') then
    raise exception 'Invalid examination settings.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 41));
  if not exists (
    select 1
    from public.papers
    join public.paper_languages
      on paper_languages.paper_id = papers.id
     and paper_languages.locale_code = p_locale
    join public.questions
      on questions.paper_id = papers.id
     and questions.is_published
    join public.question_translations
      on question_translations.question_id = questions.id
     and question_translations.locale_code = p_locale
    where papers.id = p_paper_id
      and papers.is_published
  ) then
    raise exception 'This paper is unavailable in the selected language.'
      using errcode = '55000';
  end if;

  for v_existing in
    select *
    from public.student_exam_attempts
    where user_id = v_user_id
      and submitted_at is null
      and deadline_at <= clock_timestamp()
    for update
  loop
    perform public.finalize_student_exam_attempt(v_existing.id, v_user_id);
  end loop;

  select *
  into v_existing
  from public.student_exam_attempts
  where user_id = v_user_id
    and submitted_at is null
  order by started_at desc
  limit 1
  for update;

  if found then
    if v_existing.paper_id <> p_paper_id then
      raise exception 'Submit or finish your active examination first.'
        using errcode = '55000';
    end if;
    return jsonb_build_object(
      'attemptId', v_existing.id,
      'paperId', v_existing.paper_id,
      'locale', v_existing.locale_code,
      'startedAt', v_existing.started_at,
      'deadlineAt', v_existing.deadline_at,
      'durationSeconds', v_existing.duration_seconds
    );
  end if;

  v_started_at := clock_timestamp();
  insert into public.student_exam_attempts (
    user_id,
    paper_id,
    locale_code,
    duration_seconds,
    started_at,
    deadline_at
  )
  values (
    v_user_id,
    p_paper_id,
    p_locale,
    v_duration_seconds,
    v_started_at,
    v_started_at + make_interval(secs => v_duration_seconds)
  )
  returning * into v_attempt;

  return jsonb_build_object(
    'attemptId', v_attempt.id,
    'paperId', v_attempt.paper_id,
    'locale', v_attempt.locale_code,
    'startedAt', v_attempt.started_at,
    'deadlineAt', v_attempt.deadline_at,
    'durationSeconds', v_attempt.duration_seconds
  );
end;
$function$;

create function public.save_student_exam_answer(
  p_attempt_id uuid,
  p_question_id uuid,
  p_option_number smallint default null,
  p_written_response text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_attempt public.student_exam_attempts%rowtype;
  v_kind text;
  v_option_count integer;
begin
  if auth.uid() is null then
    raise exception 'Sign in to save examination answers.' using errcode = '42501';
  end if;
  if p_written_response is not null and length(p_written_response) > 10000 then
    raise exception 'Written response is too long.' using errcode = '22023';
  end if;

  select *
  into v_attempt
  from public.student_exam_attempts
  where id = p_attempt_id
    and user_id = auth.uid()
  for update;

  if not found then
    raise exception 'Examination attempt not found.' using errcode = 'P0002';
  end if;
  if v_attempt.submitted_at is not null then
    raise exception 'This examination has already been submitted.'
      using errcode = '55000';
  end if;
  if clock_timestamp() >= v_attempt.deadline_at then
    perform public.finalize_student_exam_attempt(v_attempt.id, auth.uid());
    raise exception 'Examination time has expired.' using errcode = '55000';
  end if;

  select questions.kind
  into v_kind
  from public.questions
  join public.question_translations
    on question_translations.question_id = questions.id
   and question_translations.locale_code = v_attempt.locale_code
  where questions.id = p_question_id
    and questions.paper_id = v_attempt.paper_id
    and questions.is_published;

  if not found then
    raise exception 'Question is not part of this examination.'
      using errcode = '22023';
  end if;

  if v_kind = 'mcq' then
    if p_option_number is null or p_option_number not between 1 and 5
      or p_written_response is not null
    then
      raise exception 'Choose one valid multiple-choice option.'
        using errcode = '22023';
    end if;

    select count(*)
    into v_option_count
    from public.question_options
    join public.question_option_translations
      on question_option_translations.question_id = question_options.question_id
     and question_option_translations.option_number = question_options.option_number
     and question_option_translations.locale_code = v_attempt.locale_code
    where question_options.question_id = p_question_id;

    if v_option_count <> 5 then
      raise exception 'This question does not have five translated options.'
        using errcode = '55000';
    end if;
  elsif p_option_number is not null then
    raise exception 'Options can only be submitted for multiple-choice questions.'
      using errcode = '22023';
  end if;

  insert into public.student_exam_answers (
    exam_attempt_id,
    question_id,
    selected_option,
    written_response,
    saved_at
  )
  values (
    v_attempt.id,
    p_question_id,
    p_option_number,
    nullif(trim(p_written_response), ''),
    clock_timestamp()
  )
  on conflict (exam_attempt_id, question_id)
  do update set
    selected_option = excluded.selected_option,
    written_response = excluded.written_response,
    saved_at = excluded.saved_at;

  return jsonb_build_object('savedAt', clock_timestamp());
end;
$function$;

create function public.submit_student_exam_attempt(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
begin
  if auth.uid() is null then
    raise exception 'Sign in to submit an examination.' using errcode = '42501';
  end if;
  return public.finalize_student_exam_attempt(p_attempt_id, auth.uid());
end;
$function$;

create function public.auto_submit_student_exam_attempt(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_deadline timestamptz;
begin
  select deadline_at
  into v_deadline
  from public.student_exam_attempts
  where id = p_attempt_id
    and user_id = auth.uid();
  if not found then
    raise exception 'Examination attempt not found.' using errcode = 'P0002';
  end if;
  if v_deadline > clock_timestamp() then
    raise exception 'Examination time has not expired.' using errcode = '55000';
  end if;
  return public.finalize_student_exam_attempt(p_attempt_id, auth.uid());
end;
$function$;

revoke all on function public.start_student_exam_attempt(uuid, text)
  from public;
revoke all on function public.save_student_exam_answer(uuid, uuid, smallint, text)
  from public;
revoke all on function public.submit_student_exam_attempt(uuid)
  from public;
revoke all on function public.auto_submit_student_exam_attempt(uuid)
  from public;
grant execute on function public.start_student_exam_attempt(uuid, text)
  to authenticated;
grant execute on function public.save_student_exam_answer(uuid, uuid, smallint, text)
  to authenticated;
grant execute on function public.submit_student_exam_attempt(uuid)
  to authenticated;
grant execute on function public.auto_submit_student_exam_attempt(uuid)
  to authenticated;

create or replace function public.submit_question_answer(
  p_question_id uuid,
  p_locale text,
  p_option_number smallint default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_kind text;
  v_correct_option_number smallint;
  v_answer_data jsonb;
  v_solution_blocks jsonb;
  v_marking_scheme_blocks jsonb;
  v_translated_option_count integer;
  v_has_answer boolean;
  v_has_translation boolean;
  v_expired_attempt record;
begin
  if p_locale is null or p_locale not in ('en', 'ta') then
    raise exception 'Unsupported locale.' using errcode = '22023';
  end if;

  if auth.uid() is not null then
    for v_expired_attempt in
      select distinct student_exam_attempts.id
      from public.student_exam_attempts
      join public.questions
        on questions.paper_id = student_exam_attempts.paper_id
       and questions.id = p_question_id
      where student_exam_attempts.user_id = auth.uid()
        and student_exam_attempts.submitted_at is null
        and student_exam_attempts.deadline_at <= clock_timestamp()
    loop
      perform public.finalize_student_exam_attempt(
        v_expired_attempt.id,
        auth.uid()
      );
    end loop;

    if exists (
      select 1
      from public.student_exam_attempts
      join public.questions
        on questions.paper_id = student_exam_attempts.paper_id
       and questions.id = p_question_id
      join public.question_translations
        on question_translations.question_id = questions.id
       and question_translations.locale_code = student_exam_attempts.locale_code
      where student_exam_attempts.user_id = auth.uid()
        and student_exam_attempts.submitted_at is null
    ) then
      raise exception 'Answers are unavailable until the examination is submitted.'
        using errcode = '55000';
    end if;
  end if;

  select
    questions.kind,
    question_answers.correct_option_number,
    question_answers.answer_data,
    question_answer_translations.solution_blocks,
    question_answer_translations.marking_scheme_blocks,
    question_answers.question_id is not null,
    question_answer_translations.question_id is not null
  into
    v_kind,
    v_correct_option_number,
    v_answer_data,
    v_solution_blocks,
    v_marking_scheme_blocks,
    v_has_answer,
    v_has_translation
  from public.questions
  join public.papers on papers.id = questions.paper_id
  join public.question_translations
    on question_translations.question_id = questions.id
   and question_translations.locale_code = p_locale
  left join public.question_answers
    on question_answers.question_id = questions.id
  left join public.question_answer_translations
    on question_answer_translations.question_id = questions.id
   and question_answer_translations.locale_code = p_locale
  where questions.id = p_question_id
    and questions.is_published
    and papers.is_published;

  if not found then
    return null;
  end if;

  if not v_has_answer or not v_has_translation then
    raise exception 'This question does not have a published answer in this language.'
      using errcode = '55000';
  end if;

  if v_kind = 'mcq' then
    if p_option_number is null or p_option_number not between 1 and 5 then
      raise exception 'A valid option is required.' using errcode = '22023';
    end if;
    if v_correct_option_number is null then
      raise exception 'This question does not have a published answer key.'
        using errcode = '55000';
    end if;

    select count(*)
    into v_translated_option_count
    from public.question_options
    join public.question_option_translations
      on question_option_translations.question_id = question_options.question_id
     and question_option_translations.option_number = question_options.option_number
     and question_option_translations.locale_code = p_locale
    where question_options.question_id = p_question_id;

    if v_translated_option_count <> 5 then
      raise exception 'This question does not have five translated options.'
        using errcode = '55000';
    end if;
  elsif p_option_number is not null then
    raise exception 'Options can only be submitted for multiple-choice questions.'
      using errcode = '22023';
  end if;

  return jsonb_build_object(
    'kind', v_kind,
    'isCorrect',
      case
        when v_kind = 'mcq' then p_option_number = v_correct_option_number
        else null
      end,
    'correctOptionNumber', v_correct_option_number,
    'answerData', coalesce(v_answer_data, '[]'::jsonb),
    'solutionBlocks', coalesce(v_solution_blocks, '[]'::jsonb),
    'markingSchemeBlocks', coalesce(v_marking_scheme_blocks, '[]'::jsonb)
  );
end;
$function$;

revoke all on function public.submit_question_answer(uuid, text, smallint)
  from public, anon;
grant execute on function public.submit_question_answer(uuid, text, smallint)
  to authenticated;

create function public.get_student_learning_summary(p_locale text)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_user_id uuid := auth.uid();
  v_summary jsonb;
begin
  if v_user_id is null then
    raise exception 'Sign in to view learning progress.' using errcode = '42501';
  end if;
  if p_locale is null or p_locale not in ('en', 'ta') then
    raise exception 'Unsupported locale.' using errcode = '22023';
  end if;

  with attempts as (
    select
      student_question_attempts.id,
      student_question_attempts.question_id,
      student_question_attempts.is_correct,
      student_question_attempts.completed_at
    from public.student_question_attempts
    where student_question_attempts.user_id = v_user_id
  ),
  recent as (
    select
      attempts.id,
      questions.id as question_id,
      questions.slug,
      questions.question_number,
      questions.kind,
      attempts.is_correct,
      attempts.completed_at,
      papers.exam_year,
      papers.paper_number,
      subjects.slug as subject_slug,
      subject_translations.name as subject_name,
      question_translations.short_title
    from attempts
    join public.questions on questions.id = attempts.question_id
    join public.papers on papers.id = questions.paper_id
    join public.subjects on subjects.id = papers.subject_id
    join public.subject_translations
      on subject_translations.subject_id = subjects.id
     and subject_translations.locale_code = p_locale
    left join public.question_translations
      on question_translations.question_id = questions.id
     and question_translations.locale_code = p_locale
    where questions.is_published
      and papers.is_published
    order by attempts.completed_at desc
    limit 5
  ),
  subject_progress as (
    select
      subjects.slug,
      subject_translations.name,
      count(*)::integer as attempts,
      count(*) filter (where attempts.is_correct)::integer as correct,
      count(*) filter (where attempts.is_correct = false)::integer as incorrect
    from attempts
    join public.questions on questions.id = attempts.question_id
    join public.papers on papers.id = questions.paper_id
    join public.subjects on subjects.id = papers.subject_id
    join public.subject_translations
      on subject_translations.subject_id = subjects.id
     and subject_translations.locale_code = p_locale
    where questions.is_published
      and papers.is_published
    group by subjects.slug, subjects.sort_order, subject_translations.name
  ),
  topic_progress as (
    select
      syllabus_units.id,
      syllabus_units.slug,
      syllabus_unit_translations.title,
      subjects.slug as subject_slug,
      count(distinct attempts.id)::integer as attempts,
      count(distinct attempts.id) filter (where attempts.is_correct)::integer as correct,
      count(distinct attempts.id) filter (where attempts.is_correct = false)::integer as incorrect
    from attempts
    join public.questions on questions.id = attempts.question_id
    join public.papers on papers.id = questions.paper_id
    join public.subjects on subjects.id = papers.subject_id
    join public.question_units on question_units.question_id = questions.id
    join public.syllabus_units
      on syllabus_units.id = question_units.unit_id
     and syllabus_units.is_published
    join public.syllabus_versions
      on syllabus_versions.id = syllabus_units.syllabus_version_id
     and syllabus_versions.is_active
    join public.syllabus_unit_translations
      on syllabus_unit_translations.unit_id = syllabus_units.id
     and syllabus_unit_translations.locale_code = p_locale
    where questions.is_published
      and papers.is_published
    group by
      syllabus_units.id,
      syllabus_units.slug,
      syllabus_units.sort_order,
      subjects.slug,
      syllabus_unit_translations.title
  ),
  recent_exams as (
    select
      student_exam_attempts.id,
      student_exam_attempts.paper_id,
      student_exam_attempts.started_at,
      student_exam_attempts.submitted_at,
      student_exam_attempts.objective_earned_marks,
      student_exam_attempts.objective_available_marks,
      student_exam_attempts.manual_question_count,
      papers.exam_year,
      papers.paper_number,
      subjects.slug as subject_slug,
      subject_translations.name as subject_name
    from public.student_exam_attempts
    join public.papers on papers.id = student_exam_attempts.paper_id
    join public.subjects on subjects.id = papers.subject_id
    join public.subject_translations
      on subject_translations.subject_id = subjects.id
     and subject_translations.locale_code = p_locale
    where student_exam_attempts.user_id = v_user_id
      and student_exam_attempts.submitted_at is not null
      and papers.is_published
    order by student_exam_attempts.submitted_at desc
    limit 5
  ),
  active_exams as (
    select
      student_exam_attempts.id,
      student_exam_attempts.paper_id,
      student_exam_attempts.locale_code,
      student_exam_attempts.started_at,
      student_exam_attempts.deadline_at,
      papers.exam_year,
      papers.paper_number,
      subjects.slug as subject_slug,
      subject_translations.name as subject_name
    from public.student_exam_attempts
    join public.papers on papers.id = student_exam_attempts.paper_id
    join public.subjects on subjects.id = papers.subject_id
    join public.subject_translations
      on subject_translations.subject_id = subjects.id
     and subject_translations.locale_code = p_locale
    where student_exam_attempts.user_id = v_user_id
      and student_exam_attempts.submitted_at is null
      and papers.is_published
    order by student_exam_attempts.started_at desc
    limit 5
  )
  select jsonb_build_object(
    'attempts', (select count(*)::integer from attempts),
    'correct', (select count(*)::integer from attempts where is_correct),
    'incorrect', (select count(*)::integer from attempts where is_correct = false),
    'completedExams', (
      select count(*)::integer
      from public.student_exam_attempts
      where user_id = v_user_id
        and submitted_at is not null
    ),
    'bookmarkCount', (
      select count(*)::integer
      from public.student_question_bookmarks
      where user_id = v_user_id
    ),
    'recent', coalesce((
      select jsonb_agg(to_jsonb(recent) order by completed_at desc)
      from recent
    ), '[]'::jsonb),
    'bySubject', coalesce((
      select jsonb_agg(to_jsonb(subject_progress) order by name)
      from subject_progress
    ), '[]'::jsonb),
    'byTopic', coalesce((
      select jsonb_agg(to_jsonb(topic_progress) order by title)
      from topic_progress
    ), '[]'::jsonb),
    'recentExams', coalesce((
      select jsonb_agg(to_jsonb(recent_exams) order by submitted_at desc)
      from recent_exams
    ), '[]'::jsonb),
    'activeExams', coalesce((
      select jsonb_agg(to_jsonb(active_exams) order by started_at desc)
      from active_exams
    ), '[]'::jsonb)
  )
  into v_summary;

  return v_summary;
end;
$function$;

revoke all on function public.get_student_learning_summary(text)
  from public, anon;
grant execute on function public.get_student_learning_summary(text)
  to authenticated;
