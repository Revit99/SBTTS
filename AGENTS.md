# SPTTS

Use SPBMS at `C:\Users\Kathe\OneDrive\Desktop\SPBMS\spbms` as the stack and deployment reference. SPTTS uses React, TypeScript, Vite, Chakra UI, Python 3.11, FastAPI, Pydantic, Uvicorn, PostgreSQL, SQLAlchemy, psycopg, Alembic, bcrypt, JWT, pytest, and FastAPI TestClient. Local deployment uses Docker Compose and Caddy. Cloud deployment uses one Render Docker container for React and FastAPI and Neon for PostgreSQL. Use Git and GitHub for source control.

Keep admin and employee permissions enforced in the API. Employees can edit only the actual completion dates of their own tasks. Keep score calculations centralized in `backend/app/metrics.py`.
