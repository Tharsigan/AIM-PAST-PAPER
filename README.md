# AIM – Achievers in Mathematics

A Sri Lankan G.C.E. Advanced Level learning and question-bank platform for
Mathematics and Physics, with English and Tamil interfaces. Published questions
and syllabus information are managed through the protected Admin CMS; this
repository does not seed or fabricate examination content.

## Requirements

- Node.js 20.9 or newer
- npm
- A Supabase project for authentication and database-backed learning data

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

Without Supabase environment variables, the landing and subject pages use the
small built-in Physics/Chemistry catalog so the interface can be previewed.
Published papers, questions, and syllabus units only appear when they exist in
Supabase; the project does not seed or fabricate examination content. If either
Supabase variable is set, both are required and the app reads the catalog from
Supabase; database errors are surfaced in the page error state.

## Supabase

Set `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. Apply the migration
with the [Supabase CLI](https://supabase.com/docs/guides/cli):

```bash
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

The migrations create the supported locale and subject catalog, published
question and syllabus tables, and the student learning schema. The Stage 4
migration adds student profiles, private practice/exam attempts, bookmarks,
collections, bounded question search, and database functions for exam timing,
answer saving, submission, and score calculation. Only approved/published
questions are returned by public question search. Correct answers and solutions
are withheld from direct table reads and are returned by a restricted database
function to signed-in students. No exam papers, questions, or syllabus units
are seeded. No service-role key is used by the application.

### Student accounts and learning

Student routes are available at `/en/register`, `/ta/register`, `/en/login`, and
`/ta/login`, with localized password recovery and reset routes. Configure
Supabase Auth email confirmation and password recovery email templates to
redirect to the matching application origin and `/en/auth/callback` or
`/ta/auth/callback`. Add local and production origins to Supabase Auth's
allowed redirect URLs. Student registration creates a student profile only;
it does not create an `admin_memberships` row or grant CMS access.

Students can use the question bank at `/en/questions` and `/ta/questions`, view
their dashboard and progress, manage bookmarks and collections, and start
timed exams from published papers. Written responses are retained for student
review and are not automatically graded. Objective exam marks are calculated
in the database at submission; structured and essay questions are identified
as requiring manual assessment. Answer keys are not available during an active
exam. Apply all migrations before enabling registration. Review the policies
and run integration checks in a non-production Supabase project before
deployment.

### Administrator CMS

The admin interface is available at `/admin/login` after applying all
migrations. Administrator accounts must be created or invited separately, and
their UUIDs and assigned roles must be inserted into
`public.admin_memberships` using a trusted SQL editor or another private
operator process. Public student registration does not grant admin access.
Roles are `admin`, `editor`, `reviewer`, and `publisher`. There is no
service-role key in the application.

Admin routes and mutation APIs verify the Supabase user and membership on the
server. Database RLS remains the authorization boundary for direct table and
storage access. Question creation and edits use transactional database
functions; questions must pass `draft → review → approved → published`, and
only reviewer/admin roles can approve while publisher/admin roles can publish.
Reviewing and editing answer keys is restricted to admins, editors, and
reviewers. The audit log contains row-level snapshots and is readable by
admins only.

Authorised PDFs are stored in the private `question-sources` bucket with a
50 MB limit. Source records require a provenance/authorization note and
uploads are checked server-side for a PDF signature and size. The check reads
only the first 1 KiB of the file; this is basic type validation, not malware
scanning. Downloads use attachment-only, short-lived signed URLs. Restrictive
storage policies block anonymous access and limit authenticated access to
admins and editors, even if broader storage policies already exist. Public
diagrams remain in the separate `question-media` bucket. Do not upload exam
papers or diagrams without appropriate authorization; a provenance note is an
administrative record, not a legal verification.

Reviewers can return a question from review to draft, which records the
transition in the audit log. Only editors and admins can return approved or
published questions to draft.

The admin question editor stores structured content blocks as JSON, including
paragraphs, KaTeX math, image references, lists, and tables. Paper II questions
can have parent/subquestion relationships, marks, structured answer data,
worked solutions, and marking schemes. Syllabus units are entered manually
from verified sources; no official unit list is fabricated or preloaded.

Focused admin and student validation tests can be run with:

```bash
npm run test:admin
npm run test:student
```

## Public routes

- `/en` and `/ta`: homepage with published paper and unit highlights
- `/en/register`, `/ta/register`, `/en/login`, `/ta/login`: student authentication
- `/en/dashboard` and `/ta/dashboard`: student learning dashboard
- `/en/questions` and `/ta/questions`: searchable, filtered question bank
- `/en/exam/{attempt-id}` and `/ta/exam/{attempt-id}`: timed examination workspace
- `/en/{subject}` and `/ta/{subject}`: subject pages, including Physics,
  Combined Mathematics, Pure Mathematics, Applied Mathematics, and the existing
  Chemistry catalog entry
- `/{locale}/{subject}/{year}/paper-{number}`: published paper and question list
- `/{locale}/{subject}/{year}/paper-{number}/{question-slug}`: question practice
- `/{locale}/{subject}/units/{unit-slug}`: published syllabus-unit questions

Question bank, dashboard, and exam content are driven by published database
rows and the signed-in student's own records. Exam deadlines and objective
scores are enforced/calculated by database functions; the client countdown is
only a display. Timed attempts are finalized when the student next interacts
with the expired attempt; no background scheduler is configured. Written
responses are not automatically graded. Mathematics is rendered with KaTeX,
and diagrams use the public question-media bucket.

## Quality checks

```bash
npm run typecheck
npm run lint
npm run format:check
npm run build
npm run test:admin
npm run test:student
```

For the complete Stage 5 external setup and verification checklist, see
[STAGE5_SETUP.md](./STAGE5_SETUP.md).

## Project structure

- `src/app/[locale]`: localized App Router pages and route states
- `src/components`: shared layout, theme provider, and UI components
- `src/lib/i18n`: supported locales and UI messages
- `src/lib/catalog`: subject catalog loading and local preview data
- `src/lib/question-bank`: public content types, validation, and Supabase queries
- `src/lib/supabase`: typed database model and server/browser clients
- `src/lib/admin`: admin roles, validation, authenticated data access, and workflow logic
- `src/app/admin`: protected admin dashboard, content management, review, coverage, and audit
- `src/app/api/admin`: server-authorized content mutation and private source-document endpoints
- `supabase/migrations`: versioned SQL schema changes
