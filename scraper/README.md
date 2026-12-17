# How to run Scraper

## Initial Requirements
- Python3.10+

## Enable Python Virtual Environment
```bash
    python3 -m venv .venv
    source .venv/bin/activate        
    pip install -r requirements.txt
    playwright install chromium
```

# Useful Health-check for Container
> **NOTE:** Only for Fish Terminal.
```bash
export SECRET=$(grep ^INTERNAL_SERVICE_SECRET .env | cut -d= -f2)
```
```bash
curl -X POST http://localhost:8000/jobs \
        -H "X-Internal-Secret: $SECRET" \

        -H "Content-Type: application/json" \
        -d '{"source":"shwapno","max_scrolls":1}'
```
Check until it returns "succeeded".
```bash
curl -s -H "X-Internal-Secret: $SECRET" http://localhost:8000/jobs/$JOB
```
Use this to check a limited number of scrapped items.
```bash
curl -s -H "X-Internal-Secret: $SECRET" "http://localhost:8000/jobs/$JOB/items?limit=5"
```
