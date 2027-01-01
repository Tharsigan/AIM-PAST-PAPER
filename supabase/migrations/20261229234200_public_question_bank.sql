create table public.syllabus_versions (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  version_label text not null,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  unique (subject_id, version_label)
);

create unique index syllabus_versions_one_active_per_subject
  on public.syllabus_versions (subject_id)
  where is_active;

create table public.syllabus_units (
  id uuid primary key default gen_random_uuid(),
  syllabus_version_id uuid not null references public.syllabus_versions(id) on delete cascade,
  parent_unit_id uuid references public.syllabus_units(id) on delete set null,
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  unit_code text,
  sort_order integer not null default 0 check (sort_order >= 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  unique (syllabus_version_id, slug)
);

create table public.syllabus_unit_translations (
  unit_id uuid not null references public.syllabus_units(id) on delete cascade,
  locale_code text not null references public.locales(code),
  title text not null check (length(trim(title)) > 0),
  description text not null default '',
  primary key (unit_id, locale_code)
);

create table public.papers (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  exam_year smallint not null check (exam_year between 2016 and 2026),
  paper_number smallint not null check (paper_number in (1, 2)),
  paper_format text not null check (paper_format in ('mcq', 'structured', 'mixed')),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  unique (subject_id, exam_year, paper_number)
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  paper_id uuid not null references public.papers(id) on delete cascade,
  parent_question_id uuid references public.questions(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  question_number text not null,
  display_order integer not null check (display_order > 0),
  kind text not null check (kind in ('mcq', 'structured', 'essay')),
  marks smallint check (marks is null or marks >= 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  unique (paper_id, slug),
  unique (paper_id, display_order),
  unique (id, paper_id)
);

create table public.question_translations (
  question_id uuid not null references public.questions(id) on delete cascade,
  locale_code text not null references public.locales(code),
  short_title text,
  content_blocks jsonb not null default '[]'::jsonb
    check (jsonb_typeof(content_blocks) = 'array'),
  primary key (question_id, locale_code)
);

create table public.question_options (
  question_id uuid not null references public.questions(id) on delete cascade,
  option_number smallint not null check (option_number between 1 and 5),
  display_order smallint not null check (display_order between 1 and 5),
  primary key (question_id, option_number),
  unique (question_id, display_order)
);

create table public.question_option_translations (
  question_id uuid not null,
  option_number smallint not null,
  locale_code text not null references public.locales(code),
  content_blocks jsonb not null default '[]'::jsonb
    check (jsonb_typeof(content_blocks) = 'array'),
  primary key (question_id, option_number, locale_code),
  foreign key (question_id, option_number)
    references public.question_options(question_id, option_number)
    on delete cascade
);

create table public.question_answers (
  question_id uuid primary key references public.questions(id) on delete cascade,
  correct_option_number smallint,
  answer_data jsonb not null default '[]'::jsonb
    check (jsonb_typeof(answer_data) = 'array'),
  check (
    correct_option_number is null
    or correct_option_number between 1 and 5
  ),
  foreign key (question_id, correct_option_number)
    references public.question_options(question_id, option_number)
);

create table public.question_answer_translations (
  question_id uuid not null references public.question_answers(question_id) on delete cascade,
  locale_code text not null references public.locales(code),
  solution_blocks jsonb not null default '[]'::jsonb
    check (jsonb_typeof(solution_blocks) = 'array'),
  marking_scheme_blocks jsonb not null default '[]'::jsonb
    check (jsonb_typeof(marking_scheme_blocks) = 'array'),
  primary key (question_id, locale_code)
);

create table public.question_units (
  question_id uuid not null references public.questions(id) on delete cascade,
  unit_id uuid not null references public.syllabus_units(id) on delete cascade,
  is_primary boolean not null default false,
  primary key (question_id, unit_id)
);

create index papers_subject_year_published_idx
  on public.papers (subject_id, exam_year desc, paper_number)
  where is_published;

create index questions_paper_order_published_idx
  on public.questions (paper_id, display_order)
  where is_published;

create index syllabus_units_version_order_published_idx
  on public.syllabus_units (syllabus_version_id, sort_order)
  where is_published;

create index question_units_unit_idx on public.question_units (unit_id);

insert into storage.buckets (id, name, public)
values ('question-media', 'question-media', true)
on conflict (id) do update set public = excluded.public;

alter table public.syllabus_versions enable row level security;
alter table public.syllabus_units enable row level security;
alter table public.syllabus_unit_translations enable row level security;
alter table public.papers enable row level security;
alter table public.questions enable row level security;
alter table public.question_translations enable row level security;
alter table public.question_options enable row level security;
alter table public.question_option_translations enable row level security;
alter table public.question_answers enable row level security;
alter table public.question_answer_translations enable row level security;
alter table public.question_units enable row level security;

create policy "Public can read active syllabus versions"
  on public.syllabus_versions
  for select
  to anon, authenticated
  using (
    is_active
    and exists (
      select 1
      from public.subjects
      where subjects.id = syllabus_versions.subject_id
        and subjects.is_active
    )
  );

create policy "Public can read published syllabus units"
  on public.syllabus_units
  for select
  to anon, authenticated
  using (
    is_published
    and exists (
      select 1
      from public.syllabus_versions
      where syllabus_versions.id = syllabus_units.syllabus_version_id
        and syllabus_versions.is_active
    )
  );

create policy "Public can read published syllabus unit translations"
  on public.syllabus_unit_translations
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.syllabus_units
      join public.syllabus_versions
        on syllabus_versions.id = syllabus_units.syllabus_version_id
      where syllabus_units.id = syllabus_unit_translations.unit_id
        and syllabus_units.is_published
        and syllabus_versions.is_active
    )
  );

create policy "Public can read published papers"
  on public.papers
  for select
  to anon, authenticated
  using (
    is_published
    and exists (
      select 1
      from public.subjects
      where subjects.id = papers.subject_id
        and subjects.is_active
    )
  );

create policy "Public can read published questions"
  on public.questions
  for select
  to anon, authenticated
  using (
    is_published
    and exists (
      select 1
      from public.papers
      where papers.id = questions.paper_id
        and papers.is_published
    )
  );

create policy "Public can read published question translations"
  on public.question_translations
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.questions
      join public.papers on papers.id = questions.paper_id
      where questions.id = question_translations.question_id
        and questions.is_published
        and papers.is_published
    )
  );

create policy "Public can read options of published questions"
  on public.question_options
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.questions
      join public.papers on papers.id = questions.paper_id
      where questions.id = question_options.question_id
        and questions.is_published
        and papers.is_published
    )
  );

create policy "Public can read translated options of published questions"
  on public.question_option_translations
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.questions
      join public.papers on papers.id = questions.paper_id
      where questions.id = question_option_translations.question_id
        and questions.is_published
        and papers.is_published
    )
  );

create policy "Public can read published question-unit links"
  on public.question_units
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.questions
      join public.papers on papers.id = questions.paper_id
      where questions.id = question_units.question_id
        and questions.is_published
        and papers.is_published
    )
    and exists (
      select 1
      from public.syllabus_units
      join public.syllabus_versions
        on syllabus_versions.id = syllabus_units.syllabus_version_id
      where syllabus_units.id = question_units.unit_id
        and syllabus_units.is_published
        and syllabus_versions.is_active
    )
  );

grant select on public.syllabus_versions to anon, authenticated;
grant select on public.syllabus_units to anon, authenticated;
grant select on public.syllabus_unit_translations to anon, authenticated;
grant select on public.papers to anon, authenticated;
grant select on public.questions to anon, authenticated;
grant select on public.question_translations to anon, authenticated;
grant select on public.question_options to anon, authenticated;
grant select on public.question_option_translations to anon, authenticated;
grant select on public.question_units to anon, authenticated;
revoke all on public.question_answers from anon, authenticated;
revoke all on public.question_answer_translations from anon, authenticated;

create or replace function public.submit_question_answer(
  p_question_id uuid,
  p_locale text,
  p_option_number smallint default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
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
begin
  if p_locale is null or p_locale not in ('en', 'ta') then
    raise exception 'Unsupported locale.' using errcode = '22023';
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
  from public;
grant execute on function public.submit_question_answer(uuid, text, smallint)
  to anon, authenticated;
