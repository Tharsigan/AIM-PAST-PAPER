-- Bilingual (EN/TA) PDF ingestion pipeline tables,
-- exam review flagging, simulations, and official NIE syllabus structure.

-- 1. Allow historical examination years (1980-2030) on papers
alter table public.papers drop constraint if exists papers_exam_year_check;
alter table public.papers add constraint papers_exam_year_check check (exam_year between 1980 and 2030);

-- 3. Add flagged_for_review to student_exam_answers
alter table public.student_exam_answers
  add column if not exists flagged_for_review boolean not null default false;

-- 4. PDF Ingestion & Question Candidate Staging Tables (Admin/Editor/Reviewer/Publisher only)
create table if not exists public.paper_import_jobs (
  id uuid primary key default gen_random_uuid(),
  paper_id uuid references public.papers(id) on delete set null,
  source_id uuid references public.paper_sources(id) on delete set null,
  locale_code text not null references public.locales(code),
  subject_slug text not null,
  exam_year integer not null check (exam_year between 1980 and 2030),
  paper_number integer not null check (paper_number between 1 and 3),
  extraction_method text not null default 'pdf_text' check (extraction_method in ('pdf_text', 'ocr', 'hybrid')),
  status text not null default 'queued' check (status in ('queued', 'extracted', 'in_review', 'completed', 'failed')),
  source_filename text not null,
  source_reference text not null,
  raw_text text,
  extracted_count integer not null default 0,
  verified_count integer not null default 0,
  error_message text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.imported_question_candidates (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.paper_import_jobs(id) on delete cascade,
  question_number text not null,
  display_order integer not null,
  kind text not null check (kind in ('mcq', 'structured', 'essay')),
  marks integer,
  topic_hint text,
  stem_text text not null,
  options_json jsonb not null default '[]'::jsonb,
  math_expressions jsonb not null default '[]'::jsonb,
  has_diagram_hint boolean not null default false,
  has_table_hint boolean not null default false,
  correct_option_number integer check (correct_option_number between 1 and 5),
  explanation_text text,
  confidence_score numeric(4, 3) not null default 0.500,
  review_status text not null default 'imported' check (review_status in ('imported', 'pending_review', 'approved', 'rejected', 'published')),
  published_question_id uuid references public.questions(id) on delete set null,
  reviewer_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_import_jobs_created_at on public.paper_import_jobs (created_at desc);
create index if not exists idx_import_candidates_job_order on public.imported_question_candidates (job_id, display_order);

alter table public.paper_import_jobs enable row level security;
alter table public.imported_question_candidates enable row level security;

create policy "Admins and editors can read import jobs"
  on public.paper_import_jobs for select
  using (public.has_admin_role(array['admin', 'editor', 'reviewer', 'publisher']));

create policy "Admins and editors can insert import jobs"
  on public.paper_import_jobs for insert
  with check (public.has_admin_role(array['admin', 'editor']));

create policy "Admins and editors can update import jobs"
  on public.paper_import_jobs for update
  using (public.has_admin_role(array['admin', 'editor', 'reviewer', 'publisher']));

create policy "Admins and editors can read import candidates"
  on public.imported_question_candidates for select
  using (public.has_admin_role(array['admin', 'editor', 'reviewer', 'publisher']));

create policy "Admins and editors can insert import candidates"
  on public.imported_question_candidates for insert
  with check (public.has_admin_role(array['admin', 'editor']));

create policy "Admins and reviewers can update import candidates"
  on public.imported_question_candidates for update
  using (public.has_admin_role(array['admin', 'editor', 'reviewer', 'publisher']));

-- 5. Interactive Simulations Catalog & Question Links
create table if not exists public.simulations (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  subject_slug text not null,
  unit_slug text,
  title_en text not null,
  title_ta text not null,
  description_en text not null,
  description_ta text not null,
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.question_simulations (
  question_id uuid not null references public.questions(id) on delete cascade,
  simulation_id uuid not null references public.simulations(id) on delete cascade,
  primary key (question_id, simulation_id)
);

alter table public.simulations enable row level security;
alter table public.question_simulations enable row level security;

create policy "Public can read published simulations"
  on public.simulations for select
  using (is_published = true or public.has_admin_role(array['admin', 'editor', 'reviewer', 'publisher']));

create policy "Admins can manage simulations"
  on public.simulations for all
  using (public.has_admin_role(array['admin', 'editor']));

create policy "Public can read question simulation links"
  on public.question_simulations for select
  using (true);

create policy "Admins can manage question simulation links"
  on public.question_simulations for all
  using (public.has_admin_role(array['admin', 'editor']));

-- 6. Seed official NIE GCE A/L Syllabus Versions & Units (English & Tamil; no fabricated questions)
insert into public.syllabus_versions (subject_id, version_label, is_active)
select s.id, 'NIE GCE A/L Syllabus (2017–Present)', true
from public.subjects s
where s.slug in ('physics', 'chemistry', 'combined-mathematics')
  and not exists (
    select 1 from public.syllabus_versions sv where sv.subject_id = s.id and sv.is_active = true
  );

-- Seed Physics 11 official NIE units
with phys_sv as (
  select sv.id as sv_id
  from public.syllabus_versions sv
  join public.subjects s on s.id = sv.subject_id
  where s.slug = 'physics' and sv.is_active = true
  limit 1
),
units_data(slug, code, sort_order, en_title, ta_title) as (
  values
    ('measurement', 'Unit 01', 1, 'Measurement', 'அளவீடு'),
    ('mechanics', 'Unit 02', 2, 'Mechanics', 'இயக்கவியல்'),
    ('oscillations-and-waves', 'Unit 03', 3, 'Oscillations and Waves', 'அலைவுகளும் அலைகளும்'),
    ('thermal-physics', 'Unit 04', 4, 'Thermal Physics', 'வெப்பப் பௌதிகவியல்'),
    ('gravitational-field', 'Unit 05', 5, 'Gravitational Field', 'ஈர்ப்புப் புலம்'),
    ('electrostatic-field', 'Unit 06', 6, 'Electrostatic Field', 'நிலைமின் புலம்'),
    ('magnetic-field', 'Unit 07', 7, 'Magnetic Field', 'காந்தப் புலம்'),
    ('current-electricity', 'Unit 08', 8, 'Current Electricity', 'ஓட்ட மின்சாரம்'),
    ('electronics', 'Unit 09', 9, 'Electronics', 'இலத்திரனியல்'),
    ('mechanical-properties-of-matter', 'Unit 10', 10, 'Mechanical Properties of Matter', 'சடப்பொருளின் பொறிமுறை இயல்புகள்'),
    ('matter-and-radiation', 'Unit 11', 11, 'Matter and Radiation', 'சடப்பொருளும் கதிர்ப்பும்')
),
inserted as (
  insert into public.syllabus_units (syllabus_version_id, slug, code, sort_order, is_published)
  select phys_sv.sv_id, u.slug, u.code, u.sort_order, true
  from phys_sv, units_data u
  on conflict (syllabus_version_id, slug) do nothing
  returning id, slug
)
insert into public.syllabus_unit_translations (unit_id, locale_code, title, description)
select su.id, l.loc,
  case l.loc when 'en' then u.en_title else u.ta_title end,
  u.en_title
from public.syllabus_units su
join phys_sv on su.syllabus_version_id = phys_sv.sv_id
join units_data u on u.slug = su.slug
cross join (values ('en'), ('ta')) as l(loc)
on conflict (unit_id, locale_code) do nothing;

-- Seed Chemistry 14 official NIE units
with chem_sv as (
  select sv.id as sv_id
  from public.syllabus_versions sv
  join public.subjects s on s.id = sv.subject_id
  where s.slug = 'chemistry' and sv.is_active = true
  limit 1
),
units_data(slug, code, sort_order, en_title, ta_title) as (
  values
    ('atomic-structure', 'Unit 01', 1, 'Atomic Structure', 'அணுக் கட்டமைப்பு'),
    ('structure-and-bonding', 'Unit 02', 2, 'Structure and Bonding', 'கட்டமைப்பும் பிணைப்பும்'),
    ('chemical-calculations', 'Unit 03', 3, 'Chemical Calculations', 'இரசாயனக் கணிப்பீடுகள்'),
    ('gaseous-state', 'Unit 04', 4, 'Gaseous State of Matter', 'சடப்பொருளின் வாயு நிலை'),
    ('energetics', 'Unit 05', 5, 'Energetics', 'சக்தியியல்'),
    ('s-p-d-block-elements', 'Unit 06', 6, 'Chemistry of s, p and d Block Elements', 's, p, d தொகுதி மூலகங்களின் இரசாயனம்'),
    ('basic-organic-chemistry', 'Unit 07', 7, 'Basic Concepts of Organic Chemistry', 'சேதன இரசாயனத்தின் அடிப்படைக் கோட்பாடுகள்'),
    ('hydrocarbons', 'Unit 08', 8, 'Hydrocarbons and Halohydrocarbons', 'ஐதரோகாபன்களும் ஹலோஐதரோகாபன்களும்'),
    ('oxygen-containing-organics', 'Unit 09', 9, 'Oxygen Containing Organic Compounds', 'ஒட்சிசன் கொண்ட சேதனச் சேர்வைகள்'),
    ('nitrogen-containing-organics', 'Unit 10', 10, 'Nitrogen Containing Organic Compounds', 'நைதரசன் கொண்ட சேதனச் சேர்வைகள்'),
    ('chemical-kinetics', 'Unit 11', 11, 'Chemical Kinetics', 'இரசாயன இயக்கவியல்'),
    ('equilibrium', 'Unit 12', 12, 'Equilibrium', 'சமநிலை'),
    ('electrochemistry', 'Unit 13', 13, 'Electrochemistry', 'மின் இரசாயனம்'),
    ('industrial-and-environmental-chemistry', 'Unit 14', 14, 'Industrial Chemistry and Environmental Pollution', 'கைத்தொழில் இரசாயனமும் சூழல் மாசடைதலும்')
),
inserted as (
  insert into public.syllabus_units (syllabus_version_id, slug, code, sort_order, is_published)
  select chem_sv.sv_id, u.slug, u.code, u.sort_order, true
  from chem_sv, units_data u
  on conflict (syllabus_version_id, slug) do nothing
  returning id, slug
)
insert into public.syllabus_unit_translations (unit_id, locale_code, title, description)
select su.id, l.loc,
  case l.loc when 'en' then u.en_title else u.ta_title end,
  u.en_title
from public.syllabus_units su
join chem_sv on su.syllabus_version_id = chem_sv.sv_id
join units_data u on u.slug = su.slug
cross join (values ('en'), ('ta')) as l(loc)
on conflict (unit_id, locale_code) do nothing;

-- Seed Combined Mathematics official NIE units (Pure + Applied)
with maths_sv as (
  select sv.id as sv_id
  from public.syllabus_versions sv
  join public.subjects s on s.id = sv.subject_id
  where s.slug = 'combined-mathematics' and sv.is_active = true
  limit 1
),
units_data(slug, code, sort_order, en_title, ta_title) as (
  values
    ('real-numbers-and-algebra', 'Pure 01', 1, 'Real Numbers, Polynomials & Algebra', 'மெய்யெண்கள், பல்லுறுப்பிகள் மற்றும் அட்சரகணிதம்'),
    ('functions-and-limits', 'Pure 02', 2, 'Functions, Limits & Continuity', 'சார்புகள், எல்லைகள் மற்றும் தொடர்ச்சி'),
    ('differentiation', 'Pure 03', 3, 'Differentiation & Applications', 'வகையிடலும் அதன் பிரயோகங்களும்'),
    ('integration', 'Pure 04', 4, 'Integration & Differential Equations', 'தொகையிடலும் வகைக்கெழுச் சமன்பாடுகளும்'),
    ('trigonometry', 'Pure 05', 5, 'Trigonometry', 'திரிகோணகணிதம்'),
    ('coordinate-geometry', 'Pure 06', 6, 'Straight Line & Circle (Coordinate Geometry)', 'நேர்கோடும் வட்டமும் (ஆள்கூற்று கேத்திரகணிதம்)'),
    ('vectors-and-kinematics', 'Applied 01', 7, 'Vectors & Rectilinear Kinematics', 'காவி மற்றும் நேர்கோட்டு இயக்கவியல்'),
    ('projectile-and-newton-laws', 'Applied 02', 8, 'Projectile Motion & Newton’s Laws', 'எறிய இயக்கம் மற்றும் நியூட்டனின் விதிகள்'),
    ('statics-and-equilibrium', 'Applied 03', 9, 'Coplanar Forces, Equilibrium & Frameworks', 'ஒருதள விசைகள், சமநிலை மற்றும் சட்டகங்கள்'),
    ('work-energy-impulse', 'Applied 04', 10, 'Work, Power, Energy & Impulse', 'வேலை, வலு, சக்தி மற்றும் கணத்தாக்கு'),
    ('probability-and-statistics', 'Applied 05', 11, 'Probability & Statistics', 'நிகழ்தகவும் புள்ளிவிபரவியலும்')
),
inserted as (
  insert into public.syllabus_units (syllabus_version_id, slug, code, sort_order, is_published)
  select maths_sv.sv_id, u.slug, u.code, u.sort_order, true
  from maths_sv, units_data u
  on conflict (syllabus_version_id, slug) do nothing
  returning id, slug
)
insert into public.syllabus_unit_translations (unit_id, locale_code, title, description)
select su.id, l.loc,
  case l.loc when 'en' then u.en_title else u.ta_title end,
  u.en_title
from public.syllabus_units su
join maths_sv on su.syllabus_version_id = maths_sv.sv_id
join units_data u on u.slug = su.slug
cross join (values ('en'), ('ta')) as l(loc)
on conflict (unit_id, locale_code) do nothing;
