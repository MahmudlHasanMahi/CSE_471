import asyncio
import json
import os
import shutil
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

DATA_DIR = Path(os.environ.get("SCRAPER_DATA_DIR", "/data/jobs"))
JOB_TIMEOUT_SECONDS = int(os.environ.get("SCRAPE_TIMEOUT_SECONDS", "1800"))
KEEP_FINISHED_JOBS = 10

# What core-api needs to map a source to a shops row (shop_type=online, origin=scraper).
SOURCES = {
    "shwapno": {"shop_name": "Shwapno", "base_url": "https://www.shwapno.com"},
}

PUBLIC_FIELDS = (
    "id", "source", "shop", "status", "max_scrolls",
    "item_count", "error", "created_at", "finished_at",
)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


class JobManager:
    def __init__(self) -> None:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        self.jobs: dict[str, dict] = {}
        self._tasks: set[asyncio.Task] = set()
        self._load()

    # ---- persistence -------------------------------------------------
    def _save(self, job: dict) -> None:
        (DATA_DIR / job["id"] / "meta.json").write_text(json.dumps(job), encoding="utf-8")

    def _load(self) -> None:
        for meta in DATA_DIR.glob("*/meta.json"):
            try:
                job = json.loads(meta.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                continue
            if job.get("status") == "running":  # service died mid-crawl
                job.update(status="failed", error="interrupted by service restart", finished_at=_now())
                self._save(job)
            self.jobs[job["id"]] = job

    def _prune(self) -> None:
        finished = sorted(
            (j for j in self.jobs.values() if j["status"] != "running"),
            key=lambda j: j["created_at"],
            reverse=True,
        )
        for old in finished[KEEP_FINISHED_JOBS:]:
            shutil.rmtree(DATA_DIR / old["id"], ignore_errors=True)
            self.jobs.pop(old["id"], None)

    # ---- queries -----------------------------------------------------
    def get(self, job_id: str) -> dict | None:
        return self.jobs.get(job_id)

    def running(self, source: str) -> dict | None:
        return next(
            (j for j in self.jobs.values() if j["source"] == source and j["status"] == "running"),
            None,
        )

    def public(self, job: dict) -> dict:
        view = {k: job.get(k) for k in PUBLIC_FIELDS}
        if job["status"] == "failed":
            view["log_tail"] = self._log_tail(job["id"])
        return view

    def _log_tail(self, job_id: str, max_bytes: int = 2000) -> str:
        try:
            data = (DATA_DIR / job_id / "log.txt").read_bytes()
        except OSError:
            return ""
        return data[-max_bytes:].decode("utf-8", errors="replace")

    def items(self, job: dict, offset: int, limit: int) -> dict:
        data = json.loads((DATA_DIR / job["id"] / "items.json").read_text(encoding="utf-8"))
        return {
            "job_id": job["id"],
            "total": len(data),
            "offset": offset,
            "limit": limit,
            "items": data[offset : offset + limit],
        }

    # ---- running -----------------------------------------------------
    def command(self, job: dict, output_file: Path) -> list[str]:
        return [
            sys.executable, "-m", "scraper_api.run_job",
            job["source"], str(output_file),
            "--max-scrolls", str(job["max_scrolls"]),
        ]

    def start(self, source: str, max_scrolls: int) -> dict:
        """Create a job and start crawling. Call only after checking running(source)."""
        job = {
            "id": uuid.uuid4().hex,
            "source": source,
            "shop": SOURCES[source],
            "status": "running",
            "max_scrolls": max_scrolls,
            "item_count": None,
            "error": None,
            "created_at": _now(),
            "finished_at": None,
        }
        (DATA_DIR / job["id"]).mkdir(parents=True)
        self.jobs[job["id"]] = job
        self._save(job)

        task = asyncio.create_task(self._run(job))
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)
        self._prune()
        return job

    async def _run(self, job: dict) -> None:
        job_dir = DATA_DIR / job["id"]
        output_file = job_dir / "items.json"
        try:
            with open(job_dir / "log.txt", "wb") as log:
                proc = await asyncio.create_subprocess_exec(
                    *self.command(job, output_file),
                    stdout=log,
                    stderr=asyncio.subprocess.STDOUT,
                )
                try:
                    code = await asyncio.wait_for(proc.wait(), JOB_TIMEOUT_SECONDS)
                except asyncio.TimeoutError:
                    proc.kill()
                    await proc.wait()
                    raise RuntimeError(f"timed out after {JOB_TIMEOUT_SECONDS}s")

            if code != 0:
                raise RuntimeError(f"scraper exited with code {code}")

            items = json.loads(output_file.read_text(encoding="utf-8"))
            job.update(status="succeeded", item_count=len(items))
        except Exception as exc:  # noqa: BLE001 - any failure is recorded on the job
            job.update(status="failed", error=str(exc))
        finally:
            job["finished_at"] = _now()
            self._save(job)
