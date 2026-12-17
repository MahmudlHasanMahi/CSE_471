"""Entry point for one scrape job. Runs in its own process.

Scrapy's Twisted reactor cannot be restarted inside a process, so the API
launches this module as a subprocess for every job instead of calling
scrape_shwapno() in-process.
"""
import argparse
import sys

from price_scraper.spiders import run_shwapno

RUNNERS = {
    "shwapno": run_shwapno,
}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("source", choices=sorted(RUNNERS))
    parser.add_argument("output_file")
    parser.add_argument("--max-scrolls", type=int, default=10)
    args = parser.parse_args()

    rows = RUNNERS[args.source](max_scrolls=args.max_scrolls, output_file=args.output_file)
    print(f"done: {len(rows)} rows")

    # Zero rows almost always means the site layout changed or we were blocked.
    # Fail the job so core-api never ingests an empty price list.
    return 0 if rows else 2


if __name__ == "__main__":
    sys.exit(main())
