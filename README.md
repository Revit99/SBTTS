# SPTTS Task Tracking

Admins create employee accounts, assign and edit tasks, and view summaries for all employees or the task breakdown for one person. Employees see their own assignments and can record or correct the actual completion date. A task records the project, discipline, sub-discipline, level, description, planned start and end dates, and one assigned employee. Each employee can have multiple tasks.

## Run locally

1. Copy `.env.example` to `.env`.
2. Set an alphanumeric `POSTGRES_PASSWORD`, a random `SECRET_KEY` of at least 32 characters, and initial admin credentials. Use a unique admin password of at least eight characters and at most 72 UTF-8 bytes.
3. Start Docker Desktop and run `docker compose up --build -d`.
4. Open `http://localhost:8080`, choose Admin on the sign-in form, and sign in. Add an employee, create assignments, and use a separate browser session to sign in as that employee.

The API applies Alembic migrations and creates the initial admin during startup. Restarting does not reset an existing admin password.

## Efficiency and rating

The POC uses a provisional date-based rule. A task completed on or before its planned end date earns 100%. Subtract four percentage points per calendar day late, to a minimum of 0%. The overall efficiency is the arithmetic mean of completed tasks. Divide it by 20 for the rating out of five. Pending tasks count in the totals and carry no score. With no completed tasks, both metrics display a dash.

For example, an employee with one on-time task, one task one day late, and one pending task has 98% efficiency and a 4.90 out of 5 rating.

## Checks

With Python 3.11 and the backend development requirements installed, run `python -m pytest` in `backend`. The workflow test uses FastAPI TestClient with a temporary in-memory database. Run `npm ci` and `npm run build` in `frontend` to check types and build the UI.

See [DEPLOYMENT.md](DEPLOYMENT.md) for Render and Neon configuration.
