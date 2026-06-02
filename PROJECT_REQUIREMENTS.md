Build a full-stack election tallying application for a Member of Parliament race.

Technology:
- Next.js 15
- TypeScript
- PostgreSQL
- Prisma ORM
- TailwindCSS

Business Requirements:

The constituency has 57 polling centers.

Users:

1. Polling Center Agents
2. Constituency Admins
3. Public Viewers

Agent Features:

- Login using phone number and password.
- Select assigned polling center.
- Enter vote totals for each MP candidate.
- Upload a scanned Form 35A (PDF/JPG/PNG).
- Submit results.

Validation:

- One submission per polling center.
- Votes must be positive integers.
- Uploaded document required.
- Maximum upload size 10MB.

Admin Features:

- View all submitted results.
- View uploaded Form 35A.
- Approve or reject submission.
- Edit incorrect entries.
- Audit log for every change.

Public Dashboard:

- Total votes per candidate.
- Percentage of polling centers reporting.
- Number of centers reported.
- Number of centers pending.
- Live updates every 30 seconds.
- Results grouped by ward.
- Candidate leaderboard.

Database Tables:

- polling_centers
- candidates
- agents
- results
- uploaded_forms
- audit_logs

Security:

- JWT authentication.
- Role-based access.
- Record submitter IP.
- Record timestamps.
- Prevent duplicate submissions.

Generate:
- Prisma schema
- PostgreSQL schema
- API routes
- React pages
- Dashboard pages
- File upload implementation
- Authentication implementation
- Complete project structure

Implement OCR extraction for uploaded Form 35A.

When a form is uploaded:

1. Read candidate names and votes from the form.
2. Compare OCR values with entered values.
3. Highlight mismatches.
4. Flag suspicious submissions.
5. Show confidence percentage.
