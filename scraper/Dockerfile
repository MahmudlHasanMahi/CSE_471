FROM python:3.12-slim

ARG UID=1000
ARG GID=1000

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    SCRAPY_SETTINGS_MODULE=price_scraper.settings \
    SCRAPER_DATA_DIR=/data/jobs

WORKDIR /app

# Dependencies first so code changes don't invalidate this layer.
# The playwright version in requirements.txt decides which Chromium build is installed.
# Playwright's bundled Node driver needs libatomic, which the slim image lacks.
RUN apt-get update \
 && apt-get install -y --no-install-recommends libatomic1 \
 && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install -r requirements.txt \
 && playwright install --with-deps chromium \
 && rm -rf /var/lib/apt/lists/*

RUN groupadd -g ${GID} scraper \
 && useradd -m -u ${UID} -g ${GID} scraper \
 && mkdir -p /data/jobs \
 && chown -R scraper:scraper /data /app

COPY --chown=scraper:scraper . .
USER scraper

EXPOSE 8000
CMD ["uvicorn", "scraper_api.main:app", "--host", "0.0.0.0", "--port", "8000"]
