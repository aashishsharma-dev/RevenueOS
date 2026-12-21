"""Local teaching app. No external identity or model provider."""
from contextlib import asynccontextmanager
import json
import logging
from pathlib import Path as FilePath
from time import perf_counter
from typing import Annotated

from fastapi import BackgroundTasks, FastAPI, HTTPException, Path, Query, Request, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app import evaluate, pair, readiness, team, workflow
from app.brief import brief
from app.local_model import local_model
from app.overview import account_overview
from app.renewals import renewal_report, visible_accounts


@asynccontextmanager
async def lifespan(app):
    with local_model() as generate:
        app.state.generate = generate
        yield
        app.state.generate = None


app = FastAPI(title="RevenueOS", version="0.8.0", lifespan=lifespan, docs_url=None, redoc_url=None)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"])
assets = FilePath(__file__).parent / "static"
app.mount("/static", StaticFiles(directory=assets), name="static")
DEMO_SELLER = "seller-1"  # Fixed on the server. No login yet.
logger = logging.getLogger("uvicorn.error")


@app.middleware("http")
async def record_request(request: Request, call_next):
    start = perf_counter()
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["Content-Security-Policy"] = "default-src 'self'; frame-ancestors 'none'"
    logger.info(json.dumps({
        "route": getattr(request.scope.get("route"), "path", "other"),
        "status": response.status_code,
        "elapsed_ms": round((perf_counter() - start) * 1000, 2),
    }))
    return response


@app.get("/", include_in_schema=False)
def home():
    return FileResponse(assets / "index.html")


@app.get("/api/accounts")
def accounts():
    return visible_accounts(DEMO_SELLER)


@app.get("/api/accounts/{account_id}/renewals")
def renewals(
    account_id: str = Path(pattern=r"^A-[0-9]{3}$"),
    days: int = Query(default=90, ge=1, le=365),
):
    report = renewal_report(DEMO_SELLER, account_id, days)
    if report is None:
        raise HTTPException(404, "Account unavailable")
    return report


@app.get("/api/accounts/{account_id}/overview")
def overview(account_id: str = Path(pattern=r"^A-[0-9]{3}$")):
    data = account_overview(DEMO_SELLER, account_id)
    if data is None:
        raise HTTPException(404, "Account unavailable")
    return data


class BriefRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=240)]
    days: int = Field(default=90, ge=1, le=365)


@app.post("/api/accounts/{account_id}/brief")
def meeting_brief(request: Request, body: BriefRequest, account_id: str = Path(pattern=r"^A-[0-9]{3}$")):
    account = overview(account_id)  # Same seller check and 404 as the dashboard.
    return brief(DEMO_SELLER, account, body.days, body.question, getattr(app.state, "generate", None))


@app.get("/api/accounts/{account_id}/team")
def account_team(account_id: str = Path(pattern=r"^A-[0-9]{3}$")):
    return team.board(overview(account_id))


def require_local_json(request):
    origin = request.headers.get("origin")
    if origin and origin != str(request.base_url).rstrip("/"):
        raise HTTPException(403, "Use the local dashboard.")
    if request.headers.get("content-type", "").split(";")[0] != "application/json":
        raise HTTPException(415, "Expected JSON")


@app.post("/api/accounts/{account_id}/team")
def approve_team(request: Request, body: team.Approval, account_id: str = Path(pattern=r"^A-[0-9]{3}$")):
    require_local_json(request)
    return team.board(overview(account_id), body)


@app.post("/api/accounts/{account_id}/team/tasks/{task_id}")
def update_team(request: Request, body: team.Update, task_id: int,
                account_id: str = Path(pattern=r"^A-[0-9]{3}$")):
    require_local_json(request)
    return team.board(overview(account_id), body, task_id)


@app.post("/api/accounts/{account_id}/team/draft/{proposal}")
def team_draft(request: Request, proposal: str, account_id: str = Path(pattern=r"^A-[0-9]{3}$")):
    require_local_json(request)
    plan = team.proposal_for(overview(account_id), proposal)
    return team.draft(plan, getattr(app.state, "generate", None))


@app.get("/api/accounts/{account_id}/readiness")
def readiness_report(account_id: str = Path(pattern=r"^A-[0-9]{3}$"),
                     meeting: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")):
    account = overview(account_id)
    return readiness.assessment(account, team.board(account), meeting)


@app.post("/api/accounts/{account_id}/readiness/analyze")
def readiness_analysis(request: Request, body: readiness.Review,
                       account_id: str = Path(pattern=r"^A-[0-9]{3}$")):
    require_local_json(request)
    account = overview(account_id)
    result = readiness.analyze(account, team.board(account), body, getattr(app.state, "generate", None))
    if team.board(account)["version"] != body.version:
        raise HTTPException(409, "Team updates changed during analysis. Refresh readiness.")
    return result


def workflow_actor(request):
    require_local_json(request)
    actor = pair.seller(request.cookies.get(pair.COOKIE))
    if not actor:
        raise HTTPException(403, "Pair this browser with the local seller account first.")
    return actor


@app.post("/api/workflows/pair")
def pair_browser(request: Request, response: Response):
    require_local_json(request)
    token, code = pair.start(request.cookies.get(pair.COOKIE, ""))
    response.set_cookie(pair.COOKIE, token, httponly=True, samesite="strict", path="/api",
                        max_age=pair.SESSION + 300)
    return {"code": code}


@app.post("/api/workflows/lock")
def lock_browser(request: Request, response: Response):
    require_local_json(request)
    pair.end(request.cookies.get(pair.COOKIE, ""))
    response.delete_cookie(pair.COOKIE, path="/api")
    return {"message": "Seller access locked."}


@app.get("/api/accounts/{account_id}/workflows")
def workflows(request: Request, account_id: str = Path(pattern=r"^A-[0-9]{3}$"),
              meeting: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")):
    return dict(workflow.context(overview(account_id), meeting),
                seller=pair.seller(request.cookies.get(pair.COOKIE)),
                ai=bool(getattr(app.state, "generate", None)))


@app.post("/api/accounts/{account_id}/workflows")
def propose_workflow(request: Request, body: workflow.Proposal,
                     account_id: str = Path(pattern=r"^A-[0-9]{3}$")):
    actor = workflow_actor(request)
    return workflow.propose(overview(account_id), body, actor, getattr(app.state, "generate", None))


@app.post("/api/accounts/{account_id}/workflows/{wid}")
def decide_workflow(request: Request, body: workflow.Decision, wid: int = Path(gt=0),
                    account_id: str = Path(pattern=r"^A-[0-9]{3}$")):
    actor = workflow_actor(request)
    return workflow.decide(overview(account_id), wid, body, actor)


evaluation = evaluate.Evaluation()


@app.get("/evaluation", include_in_schema=False)
def evaluation_page():
    return FileResponse(assets / "evaluation.html")


@app.get("/api/evaluation")
def scorecard():
    return dict(reference=evaluate.reference(), ai=bool(getattr(app.state, "generate", None)),
                **evaluation.snapshot())


@app.post("/api/evaluation/run", status_code=202)
def start_evaluation(request: Request, background: BackgroundTasks):
    require_local_json(request)
    evaluation.start(background, getattr(app.state, "generate", None))
    return {"started": True}


@app.post("/api/evaluation/stop")
def stop_evaluation(request: Request):
    require_local_json(request)
    evaluation.stop()
    return {"requested": True}
