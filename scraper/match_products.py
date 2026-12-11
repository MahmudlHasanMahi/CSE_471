import os
import re
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

import psycopg
from dotenv import load_dotenv
from psycopg.rows import dict_row

# Optional: prevent generic unit words from inflating tag match counts
STOP_TOKENS = {"kg", "gm", "g", "ml", "l", "ltr", "pcs", "piece", "per"}

MATCH_SQL = """
SELECT
    p.id::text AS id,
    p.name,
    p.brand,
    p.quantity::float AS quantity,
    p.unit,
    p.tags,
    (
        SELECT COUNT(DISTINCT t)
        FROM unnest(p.tags) AS t
        WHERE t = ANY(%(tokens)s::text[])
    ) AS match_count
FROM products p
WHERE p.tags && %(tokens)s::text[]
ORDER BY match_count DESC, cardinality(p.tags) ASC
LIMIT 10;
"""


def tokenize(name: str) -> list[str]:
    """Extract unique lowercase alphanumeric tokens from a product name."""
    tokens = re.findall(r"[a-z0-9]+", (name or "").lower())
    return list(dict.fromkeys(t for t in tokens if t not in STOP_TOKENS))


def get_postgres_url() -> str:
    """Read DATABASE_URL and strip Prisma-specific ?schema=... parameter."""
    load_dotenv()
    raw_url = os.environ["DATABASE_URL"]
    parsed = urlparse(raw_url)
    clean_query = [(k, v) for k, v in parse_qsl(parsed.query) if k != "schema"]
    return urlunparse(parsed._replace(query=urlencode(clean_query)))


def find_top_matches(scraped_rows: list[dict], db_url: str | None = None) -> list[dict]:
    """Attach top 10 tag-matched DB products to each normalized scraped row."""
    conn_str = db_url or get_postgres_url()
    results = []

    with psycopg.connect(conn_str, row_factory=dict_row) as conn:
        with conn.cursor() as cur:
            for item in scraped_rows:
                tokens = tokenize(item.get("name", ""))
                if not tokens:
                    matches = []
                else:
                    cur.execute(MATCH_SQL, {"tokens": tokens}, prepare=True)
                    matches = cur.fetchall()

                results.append({
                    **item,
                    "tokens": tokens,
                    "matches": matches,
                })

    return results
