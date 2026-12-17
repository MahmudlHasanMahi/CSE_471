import hmac
import os
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import Depends, FastAPI, Header, HTTPException, Query
from pydantic import BaseModel, Field

from .jobs import JobManager

SECRET = os.environ.get("INTERNAL_SERVICE_SECRET")
if not SECRET:
    # Fail closed: never expose the scraper without service-to-service auth.
    raise RuntimeError("INTERNAL_SERVICE_SECRET is not set")


def require_internal_secret(x_internal_secret: str = Header(default="")) -> None:
    if not hmac.compare_digest(x_internal_secret.encode(), SECRET.encode()):
        raise HTTPException(status_code=401, detail="invalid internal secret")


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.jobs = JobManager()
    yield


app = FastAPI(title="Bazar price scraper", lifespan=lifespan)


class JobRequest(BaseModel):
    source: Literal["shwapno"]
    max_scrolls: int = Field(default=10, ge=1, le=200)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/jobs", status_code=202, dependencies=[Depends(require_internal_secret)])
async def create_job(body: JobRequest):
    jobs: JobManager = app.state.jobs
    active = jobs.running(body.source)
    if active:
        raise HTTPException(
            status_code=409,
            detail={"message": "a job for this source is already running", "job_id": active["id"]},
        )
    return jobs.public(jobs.start(body.source, body.max_scrolls))


@app.get("/jobs/{job_id}", dependencies=[Depends(require_internal_secret)])
def get_job(job_id: str):
    jobs: JobManager = app.state.jobs
    job = jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="job not found")
    return jobs.public(job)


@app.get("/jobs/{job_id}/items", dependencies=[Depends(require_internal_secret)])
def get_job_items(
    job_id: str,
    offset: int = Query(0, ge=0),
    limit: int = Query(500, ge=1, le=2000),
):
    jobs: JobManager = app.state.jobs
    job = jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="job not found")
    if job["status"] != "succeeded":
        raise HTTPException(status_code=409, detail=f"job is {job['status']}, items not available")
    return jobs.items(job, offset, limit)
