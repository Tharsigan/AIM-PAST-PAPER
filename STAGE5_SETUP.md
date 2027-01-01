# Stage 5 Supabase and Browser Setup Checklist

This checklist removes the external blockers identified in
[STAGE5_REPORT.md](./STAGE5_REPORT.md). It does not create a Supabase project
and does not change or deploy application infrastructure.

Use a staging/non-production Supabase project for all live verification.

## Priority 0 — External configuration

### 1. Create or select a staging Supabase project

1. Use an existing staging Supabase project only; do not promote a local setup
   directly to production.
2. Confirm Auth, Database, Storage, and SQL Editor are available.
3. Confirm the project operator can create test users and insert
   `public.admin_memberships`.
4. Use separate test credentials for student and administrator roles.

Expected result:

- The staging project has no production data and no production credentials.
- Every migration can be reset and reapplied if staging is disposable.

### 2. Configure local environment variables

Create `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<staging-publishable-key>
```

Do not use or commit a service-role key. Both variables are required together.
The publishable key is public and is validated as a URL plus publishable key,
not as a privileged credential.

Expected result:

- `npm run dev` starts with authenticated Supabase-backed routes enabled.
- Public routes load from the staging database.
- Protected routes redirect only after Supabase reports no valid session.

### 3. Apply migrations in this exact order

```bash
npx supabase link --project-ref <project-ref>
npx supabase db push
```

The repository migration order is:

1. `20261229194500_initial_catalog.sql`
2. `20261229234200_public_question_bank.sql`
3. `20261230131200_admin_cms.sql`
4. `20270101100000_student_learning.sql`

Do not reorder, edit, or selectively omit these migrations. The public question
bank migration creates `question-media`; the admin migration creates
`question-sources`; the student migration creates student tables and RPCs.

The student migration requires `pg_trgm`. Supabase normally provides the
`extensions` schema and extension installation permission. If migration fails
on `extensions.gin_trgm_ops`, stop and configure the extension at project level
before retrying. Do not disable RLS or remove search indexes as a workaround.

Expected result:

- No migration SQL errors.
- Public tables, student tables, admin tables, functions, triggers, buckets,
  and RLS policies exist.
- `npm run build` and the application remain functional with real staging data.

## Priority 1 — Supabase Auth

### Email/password student authentication

Configure the staging Auth project:

- Enable public student signup if student registration must be testable.
- Keep administrators separate; public signup must not insert
  `admin_memberships`.
- Enable email confirmation for a complete verification test.
- Enable password recovery.
- Configure a long, reasonable password minimum consistent with the application
  UI (`8` characters minimum).
- Set appropriate email rate limits for staging tests.
- Configure SMTP only if testing real email delivery is required.

### Site and redirect URLs

Set the application origin as the Auth Site URL for local or staging testing.
Add each exact callback URL used by this code:

```text
<app-origin>/en/auth/callback
<app-origin>/ta/auth/callback
```

Examples for local development:

```text
http://localhost:3000/en/auth/callback
http://localhost:3000/ta/auth/callback
```

The recovery flow uses the same callback route with `next=/reset-password` and
is then validated against `/en/reset-password` or `/ta/reset-password`.

Do not configure a production domain until a domain is deliberately provisioned.

Expected result:

- Signup either creates a session or sends a verification email.
- Verification redirects to the requested English or Tamil dashboard.
- Password recovery sends an email and the callback opens the matching reset
  page.
- Reset password updates the session and redirects to the dashboard.
- Invalid credentials and invalid callback codes fail safely.

### Google OAuth

Google OAuth is **not currently implemented** in this repository. No Google
provider or Google Cloud OAuth client is required to complete the existing
email/password Stage 5 flow.

If Google login is added later, it will require:

1. A Google Cloud OAuth 2.0 web client.
2. Supabase Google provider configuration with the Google client ID and secret.
3. Supabase callback URI:
   `https://<project-ref>.supabase.co/auth/v1/callback`.
4. Application redirect allowlists for `/en/auth/callback` and
   `/ta/auth/callback`.
5. Code changes to call `supabase.auth.signInWithOAuth({ provider: 'google' })`.
6. Verification that profile creation and admin separation still work.

Do not add Google OAuth now unless the project explicitly requires it.

## Priority 2 — RLS verification matrix

### Public catalog and question content

Verify with an anonymous user:

- Supported locales are readable.
- Active subjects and translations are readable.
- Active syllabus versions and published units/translations are readable.
- Published papers and question content/translations/options are readable.
- Draft, review, and approved questions are not publicly readable.
- Published question-unit links are readable only with published published
  syllabus units.
- `question_answers` and `question_answer_translations` are not anonymously
  readable.

Expected result:

- Public question search returns only published questions.
- Anonymous answer-key and private source access fails.

### Administrator RLS

Create one test user and role row for each of:

```text
admin
editor
reviewer
publisher
```

Verify:

- Ordinary users cannot read or create `admin_memberships`.
- Only admins can read all memberships and audit history.
- Editors/admins can create/update/delete CMS content within migration rules.
- Reviewers/admins can approve and read answer data where permitted.
- Publishers/admins can publish.
- Students cannot call CMS mutation RPCs or modify CMS tables.
- Workflow transition and answer-editing restrictions match
  `src/lib/admin/authorization.ts`.

### Student RLS

Create at least two students in staging.

Verify:

- Student A cannot read or modify Student B's profile.
- Student A cannot read or modify Student B's practice attempts.
- Student A cannot read or modify Student B's exam attempts or answers.
- Student A cannot read or modify Student B's bookmarks or collections.
- Students cannot directly insert/update/delete exam answers; writes must use
  the approved RPCs.
- Bookmarks and collection questions accept only published questions.
- Profile updates are limited to the authenticated user.
- Students cannot change published questions.
- Deleted students cascade-delete owned student data.

Expected result:

- Every cross-user direct read and write attempt is denied.
- Same-user RPC operations succeed.
- Public question access remains separate from answer-key access.

## Priority 3 — Storage configuration

The migrations create two buckets:

| Bucket             | Public |           Limit | MIME              |
| ------------------ | -----: | --------------: | ----------------- |
| `question-media`   |    Yes | None configured | None configured   |
| `question-sources` |     No |          50 MiB | `application/pdf` |

Verify `question-media`:

- Public published diagrams and images load.
- Admin/editor users can upload, update, and delete media.
- Anonymous users cannot alter storage objects.

Verify `question-sources`:

- Direct anonymous download is denied.
- Direct student download is denied.
- Admin/editor users can upload and manage PDFs.
- Reviewer/publisher roles cannot access private source objects unless migration
  policy also grants admin/editor only.
- Server-side download redirect succeeds only for an authorized admin/editor.
- PDF signature and 50 MiB application limits match application validation.

Private source access must remain through the API route and signed/temporary
download mechanism. Never expose service-role or private source URLs.

## Priority 4 — Browser testing requirements

Add or use a browser environment such as Playwright only if it becomes an
official project dependency. The current repository does not include browser
automation dependencies.

Minimum desktop/mobile matrix:

- Desktop: 1440x900 or larger.
- Laptop: 1280x720.
- Tablet: 768x1024.
- Mobile: 390x844 and 360x800.
- English and Tamil locale navigation.

Student browser journeys:

1. Register and verify email.
2. Login and logout.
3. Refresh session and use protected dashboard routes.
4. Recover/reset password.
5. Filter question bank by subject, year, topic, type, language, difficulty,
   and syllabus unit.
6. Open question details and validate KaTeX, images, and mobile overflow.
7. Bookmark/remove bookmarks and create/manage collections.
8. Start practice and submit MCQ/written answers.
9. Start a timed exam, save answers, navigate questions, submit manually, and
   confirm automatic/expired submission behavior.
10. Verify answer-key access is unavailable before submission and available
    only after submission.

Administrator browser journeys:

1. Login with each admin role.
2. Verify direct protected route denial for ordinary students.
3. Create/edit/delete papers and questions.
4. Exercise draft/review/approved/published transitions.
5. Upload and download private PDF sources.
6. Upload public question media.
7. Manage subject, syllabus, audit, and coverage views.
8. Verify role mismatch actions return 403.

Expected evidence:

- HTTP status and redirect traces.
- Database row assertions.
- RLS-denied and RLS-allowed results.
- Exam deadline, score, and answer-key behavior.
- Screenshots for desktop/mobile layouts.
- No fabricated or mock data is used to claim integration success.

## Local tasks — can run now

- `npm run verify:stage5`
- `npm run typecheck`
- `npm run lint`
- `npm run format:check`
- `npm run test:admin`
- `npm run test:student`
- `npm run build`
- `npm audit --omit=dev`
- Route smoke tests for public, login, admin, and protected student redirects.
- Origin guard tests.
- Static SQL and RLS policy inspection.

## External tasks — require credentials or infrastructure

- Supabase project creation or existing staging project access.
- Migration application.
- Supabase Auth email and redirect configuration.
- SMTP/email delivery verification.
- Live student and administrator accounts.
- Live RLS and Storage policy testing.
- Live exam timer and objective score verification.
- Browser automation and authenticated workflow testing.
- Optional Google OAuth configuration.
- Production domain and deployment configuration are intentionally out of scope.

## Completion criteria

Stage 5 can advance only when these results are evidenced:

- Migrations apply successfully to a staging project.
- Auth signup/login/recovery/session flows pass.
- A student cannot access another student or administrator data.
- An ordinary student cannot call CMS APIs or modify CMS records.
- RLS denies all unauthorized direct table/storage operations.
- Exam deadlines and server-side objective scores pass live tests.
- Answer keys remain unavailable during active exams.
- Private PDF access is denied to students and granted only to editor/admin
  roles.
- Desktop/mobile browser flows pass for English and Tamil.
- Final evidence includes real database rows and real authenticated sessions,
  not mocked results.
