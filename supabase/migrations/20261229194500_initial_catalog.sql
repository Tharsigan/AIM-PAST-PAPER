create table public.locales (
  code text primary key check (code in ('en', 'ta')),
  english_name text not null,
  native_name text not null
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  sort_order integer not null default 0 check (sort_order >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.subject_translations (
  subject_id uuid not null references public.subjects(id) on delete cascade,
  locale_code text not null references public.locales(code),
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  primary key (subject_id, locale_code)
);

alter table public.locales enable row level security;
alter table public.subjects enable row level security;
alter table public.subject_translations enable row level security;

create policy "Public can read supported locales"
  on public.locales
  for select
  to anon, authenticated
  using (true);

create policy "Public can read active subjects"
  on public.subjects
  for select
  to anon, authenticated
  using (is_active);

create policy "Public can read active subject translations"
  on public.subject_translations
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.subjects
      where subjects.id = subject_translations.subject_id
        and subjects.is_active
    )
  );

grant select on public.locales to anon, authenticated;
grant select on public.subjects to anon, authenticated;
grant select on public.subject_translations to anon, authenticated;

insert into public.locales (code, english_name, native_name)
values
  ('en', 'English', 'English'),
  ('ta', 'Tamil', 'தமிழ்');

insert into public.subjects (slug, sort_order)
values
  ('physics', 1),
  ('chemistry', 2);

insert into public.subject_translations (
  subject_id,
  locale_code,
  name,
  description
)
select subjects.id, translations.locale_code, translations.name, translations.description
from (
  values
    ('physics', 'en', 'Physics', 'Explore mechanics, waves, electricity, fields, and modern physics.'),
    ('physics', 'ta', 'பௌதிகவியல்', 'இயக்கவியல், அலைகள், மின்சாரம், புலங்கள் மற்றும் நவீன பௌதிகவியலை ஆராயுங்கள்.'),
    ('chemistry', 'en', 'Chemistry', 'Study chemical principles, reactions, calculations, and materials.'),
    ('chemistry', 'ta', 'இரசாயனவியல்', 'இரசாயனக் கோட்பாடுகள், தாக்கங்கள், கணிப்பீடுகள் மற்றும் பொருட்களைக் கற்கவும்.')
) as translations(subject_slug, locale_code, name, description)
join public.subjects
  on subjects.slug = translations.subject_slug;
