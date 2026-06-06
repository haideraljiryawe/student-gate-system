# Student Gate System

A web application that digitizes three official American University of Madaba forms — **Add/Drop (ARD 03)**, **Change of Major (ARD 013)**, and **Incomplete Grade Request (ARD 06)** — replacing the paper-based process with an authenticated, role-based digital workflow.

Built as a Software Engineering project. Backend by FastAPI, frontend by React, fully containerized with Docker.

---

## Features

- Five real roles mirroring the university approval hierarchy: Student, Advisor, Instructor, Dean, Registrar.
- All three forms with server-enforced business rules (credit-hour ranges, the three-changes major limit, the incomplete-grade workflow).
- Role-specific, ordered approval routing — including the conditional dean step for Add/Drop and the dual-dean routing for Change of Major.
- Three-actor Incomplete Grade workflow: student submits, instructor enters marks, dean approves and sets the makeup exam date.
- Two-step registrar recording (Entered by, then Confirmed by).
- Searchable course catalog (IT and Engineering faculties) with course-number / title autofill on the forms.
- Official PDF generation matching the paper form layout.
- In-app notifications with unread count.
- Bilingual interface (English / Arabic) with RTL support.
- Complete audit trail of every state change.

---

## Tech stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, react-i18next |
| Backend | FastAPI (Python 3.12), SQLAlchemy 2.x, Alembic |
| Database | PostgreSQL 16 |
| Auth | JWT (python-jose) + bcrypt password hashing |
| Infrastructure | Docker Compose (frontend, backend, db) |

---

## Prerequisites

- Docker Desktop installed and running.
- Ports **5174** (frontend) and **8000** (backend) free on your machine. Port **5433** is used to expose PostgreSQL to the host for tools like pgAdmin.

---

## Quick start

From the project root:

```bash
# 1. Copy the environment template and adjust if needed
cp .env.example .env

# 2. Build and start all three services
docker compose up -d --build

# 3. Apply database migrations
docker compose exec backend python -m alembic upgrade head

# 4. Seed the test accounts and course catalog
docker compose exec backend python -m app.seed
```

Then open:

- Frontend: http://localhost:5174
- Backend API docs (Swagger): http://localhost:8000/docs

To stop the stack: `docker compose down` (add `-v` to also wipe the database volume).

---

## Test accounts

All accounts use the password **`Pass123!`**.

| Role | Email | What they can do |
|------|-------|------------------|
| Student | student@aum.local | Submit and track all three forms, download PDFs |
| Advisor | advisor@aum.local | Approve / reject Add/Drop requests |
| Instructor | instructor@aum.local | Enter marks for Incomplete Grade requests |
| Dean (IT) | ITdean@aum.local | Approve / reject IT-faculty requests; set makeup exam date |
| Dean (Engineering) | ENGdean@aum.local | Approve / reject Engineering-faculty requests |
| Registrar | registrar@aum.local | Record approved requests (enter, then confirm) |

---

## Running the tests

```bash
docker compose run --rm --no-deps backend python -m pytest -q
```

---

## Database access (optional)

To inspect the database with pgAdmin or another client, connect to:

- Host: `localhost`
- Port: `5433`
- Database / user / password: as set in your `.env`

(Inside the Docker network the backend reaches the database as host `db` on port `5432`; the `5433` mapping is only for host tools.)

---

## Project structure

```
.
├── backend/            FastAPI app, models, migrations, tests
│   ├── app/
│   ├── alembic/
│   └── tests/
├── frontend/           React + Vite + Tailwind app
│   └── src/
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## Known limitations / future work

This is a working prototype. The following are deliberate simplifications and the natural next steps toward production:

- Course faculty is inferred from the course-number prefix; real registrar data would make this definitive.
- Course credit hours are placeholders pending the official catalog (forms allow manual entry meanwhile).
- The student's current credit load is entered on the form rather than read from live enrollment.
- Instructors are not yet mapped to specific courses; any instructor can enter marks for a pending request.
- Authentication is self-contained; production would integrate with the university SSO and handle real student data under the appropriate privacy and security obligations.
