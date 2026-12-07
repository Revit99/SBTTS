# Deployment

## Local Docker Compose

Follow the local setup in [README.md](README.md). PostgreSQL and FastAPI are internal services. Caddy serves the React build and forwards `/api/*` to FastAPI. The default health URL is `http://localhost:8080/api/health`.

## Render and Neon

1. Push this project to a GitHub repository. Keep `.env` out of Git.
2. Create a Neon PostgreSQL database for SPTTS. Copy its direct connection URL and retain its TLS parameters.
3. Create a Render Docker web service from the GitHub repository. Use `./Dockerfile.render` and set the health check path to `/api/health`.
4. Set `DATABASE_URL` to the Neon connection URL. Set a unique `SECRET_KEY` and add `ADMIN_EMAIL` and `ADMIN_PASSWORD` for initial bootstrap. `ADMIN_NAME` defaults to Administrator.
5. Deploy. Open the Render URL and sign in as Admin. Once the account has been created, both bootstrap credential variables can be removed together.

The Render image serves the React build and FastAPI on a single port. It applies migrations before starting Uvicorn.
