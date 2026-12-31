from pathlib import Path

from fastapi.staticfiles import StaticFiles

from .main import app

class WebFiles(StaticFiles):
    async def get_response(self, path, scope):
        response = await super().get_response(path, scope)
        if response.headers.get("content-type", "").startswith("text/html") or response.status_code == 304:
            response.headers["Cache-Control"] = "no-cache"
        return response


app.mount("/", WebFiles(directory=Path(__file__).resolve().parents[1] / "web", html=True), name="web")
