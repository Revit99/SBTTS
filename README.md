# SPTTS Task Tracking

Admins create employee accounts, assign and edit tasks, and view summaries for all employees or the task breakdown for one person. Employees can record the actual completion date and session once. An admin can correct them afterward. Tasks can include a building, start and end sessions, a task type, and a sheet count for sheet work. The description is optional.

## Run locally

1. Copy `.env.example` to `.env`.
2. Set an alphanumeric `POSTGRES_PASSWORD`, a random `SECRET_KEY` of at least 32 characters, and initial admin credentials. Use a unique admin password of at least eight characters and at most 72 UTF-8 bytes.
3. Start Docker Desktop and run `docker compose up --build -d`.
4. Open `http://localhost:8080`, choose Admin on the sign-in form, and sign in. Add an employee, create assignments, and use a separate browser session to sign in as that employee.

The API applies Alembic migrations and creates the initial admin during startup. Restarting does not reset an existing admin password.

## Efficiency and rating

On-time and early tasks score 100%. For an unclassified delay or a delay marked Less productivity by the resource, divide planned calendar days by actual calendar days and multiply by 100. Both durations include the start date. Planned and actual sessions are recorded alongside the dates. Efficiency uses calendar days.

An admin can record the delay reason and private remarks. Completed tasks with another recorded delay reason count as late, score 100%, and contribute to the efficiency average. Pending tasks carry no score. The overall efficiency averages the scored tasks, and the star rating divides that percentage by 20. For example, three planned days over four actual days gives 75% for a productivity delay. Averaging that score with a 100% task gives 87.50%, or 4.38 out of 5.

Use the inclusive From date and To date filters in Employee summaries to report by planned end date. Apply a sort order and export the filtered employee summary as an Excel workbook.

## Checks

With Python 3.11 and the backend development requirements installed, run `python -m pytest` in `backend`. The workflow test uses FastAPI TestClient with a temporary in-memory database. Run `npm ci` and `npm run build` in `frontend` to check types and build the UI.

See [DEPLOYMENT.md](DEPLOYMENT.md) for Render and Neon configuration.
