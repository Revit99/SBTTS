from fastapi import FastAPI

from .routers import auth, reports, tasks

app = FastAPI(title="SPTTS Task Tracking")


@app.get("/api/health")
def health():
    return {"status": "ok"}


for router in (auth.router, tasks.router, reports.router):
    app.include_router(router, prefix="/api")
