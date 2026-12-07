# Deployment

## Local Docker Compose

Follow the local setup in [README.md](README.md). PostgreSQL and FastAPI are internal services. Caddy serves the React build and forwards `/api/*` to FastAPI. The default health URL is `http://localhost:8080/api/health`.

## Render and Neon

1. Push this project to a GitHub repository. Keep `.env` out of Git.
2. Create a Neon PostgreSQL database for SPTTS. Copy its direct connection URL and retain its TLS parameters.
3. Create a Render Docker web service from the GitHub repository. Use `./Dockerfile.render` and set the health check path to `/api/health`.
4. Set the environment variables below in Render.
5. Deploy and open the Render URL. Sign in with the appropriate role, email, and password.

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | The direct Neon connection URL |
| `SECRET_KEY` | A unique random secret of at least 32 characters |
| `ADMIN_EMAIL` | Email for the initial admin |
| `ADMIN_PASSWORD` | An initial admin password |
| `ADMIN_NAME` | Optional. Defaults to Administrator. |
| `EMPLOYEE_EMAIL` | Optional. Email for the sample employee, different from the admin email. |
| `EMPLOYEE_PASSWORD` | Required when `EMPLOYEE_EMAIL` is set. Use a separate password. |
| `EMPLOYEE_NAME` | Optional. Defaults to Sample Employee. |

Passwords must have at least eight characters and at most 72 UTF-8 bytes. Set the email and password together for each account you want to create. Use distinct passwords for the hosted demo and keep them in Render.

The Render image serves the React build and FastAPI on a single port. It applies migrations and creates configured accounts before starting Uvicorn. It preserves existing accounts and passwords on redeploy. Once an account exists, its email and password environment variables can be removed together.
