# Student Gate System — Demo Script

A step-by-step walkthrough for presenting the system. Total time: ~8–10 minutes. All accounts use password **`Pass123!`**.

Before you start: run `docker compose up -d`, confirm http://localhost:5174 loads the login screen, and have these tabs ready. Create fresh requests during the demo rather than relying on old test data.

---

## Part 1 — The problem (30 seconds)

Show the three paper forms. Explain: every Add/Drop, Change of Major, and Incomplete Grade is currently filled by hand, walked between an advisor, deans, instructors, and the registration office for signatures. It's slow, easy to lose, and hard to track. The Student Gate System digitizes this end to end.

---

## Part 2 — Student submits (2 minutes)

1. Log in as **student@aum.local**.
2. Open **New Request → Add/Drop**.
3. Point out the student information is auto-filled and read-only.
4. In a course row, start typing a course number (e.g. `401`) — show the **autofill dropdown** from the catalog; select a course and watch the title fill in.
5. Add two courses, set the current credits, and show the **live total credits** updating.
6. (Optional) Briefly set a total below 12 to show the **warning banner** about dean approval, then fix it.
7. Sign and **Submit**. Show it appears in **My Requests** as `submitted`.

---

## Part 3 — The three-actor Incomplete Grade flow (the highlight, 3 minutes)

This is the most impressive part — three different roles touch one request.

1. Still as the student, submit an **Incomplete Grade** request: pick a course, write a reason, attach a document, sign. Note there are **no marks fields** — the student doesn't enter them.
2. Log out, log in as **instructor@aum.local**. Open **Mark Entry**, find the request, enter Midterm / Participation / Project marks, submit.
3. Log out, log in as the relevant **dean** (ITdean or ENGdean depending on the course faculty). Open **Dean Approvals**. Show that the request now has marks. Approve it and **set the Makeup Exam date** — point out only the dean can do this.
4. Log out, log in as **registrar@aum.local**. Open **Records Queue**, do the **Enter** step, then the **Confirm** step. Status becomes `recorded`.

---

## Part 4 — Notifications and the PDF (1.5 minutes)

1. Log back in as the **student**.
2. Show the **notification bell** with an unread badge — open it to show the history (submitted → marks → approved → recorded).
3. Click the "complete / PDF ready" notification — it jumps to the request detail.
4. Show the **approval timeline** on the detail page (every actor, decision, signature).
5. Click **Download PDF** — open the generated PDF and show it mirrors the original paper form.

---

## Part 5 — Behind the scenes (1 minute, optional)

For a technical audience:

1. Open http://localhost:8000/docs to show the REST API and role-protected endpoints.
2. In pgAdmin, show the `audit_log` table — every state change is recorded with actor and timestamp (demonstrates the audit requirement).
3. Mention the test suite: `docker compose run --rm --no-deps backend python -m pytest -q` — all workflows and rules are covered by automated tests.

---

## Closing (30 seconds)

Recap: five real roles, three forms, enforced rules, full approval chains, audit trail, official PDFs, notifications — all running reproducibly in Docker. Then mention the roadmap: integration with the university's real student records and single sign-on to take it from prototype to production.

---

## Quick-reference accounts

| Role | Email |
|------|-------|
| Student | student@aum.local |
| Advisor | advisor@aum.local |
| Instructor | instructor@aum.local |
| Dean (IT) | ITdean@aum.local |
| Dean (Engineering) | ENGdean@aum.local |
| Registrar | registrar@aum.local |

Password for all: `Pass123!`
