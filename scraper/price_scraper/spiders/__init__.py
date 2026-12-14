import json

try:
    from .normalize import normalize_row, normalize_rows, normalize_unit
    from .shwapno import FoodPricesSpider, scrape_shwapno
except ImportError:
    from normalize import normalize_row, normalize_rows, normalize_unit
    from shwapno import FoodPricesSpider, scrape_shwapno


def run_shwapno(max_scrolls=2, output_file=None):
    """Scrape Shwapno products and return normalized rows."""
    raw_rows = scrape_shwapno(max_scrolls=max_scrolls)
    rows = normalize_rows(raw_rows)

    if output_file:
        with open(output_file, "w", encoding="utf-8") as f:
            json.dump(rows, f, ensure_ascii=False, indent=2)

    return rows # contains {name, price, unit}


__all__ = [
    "FoodPricesSpider",
    "scrape_shwapno",
    "normalize_unit",
    "normalize_row",
    "normalize_rows",
    "run_shwapno",
]


if __name__ == "__main__":
    products = run_shwapno(max_scrolls=2, output_file="food_prices_normalized.json")
    print(f"Normalized {len(products)} products.")
    # Further processing starts here
