import re


def normalize_unit(unit):
    """Convert unit strings such as 'Per 1kg' -> '1 kg' and 'Per Piece' -> '1 piece'."""
    if not unit:
        return None

    text = str(unit).strip()
    lower = text.lower()

    if "kg" in lower:
        match = re.search(r"\d+(?:\.\d+)?", text)
        qty = match.group(0) if match else "1"
        return f"{qty} kg"

    if "piece" in lower:
        return "1 piece"

    return text


def normalize_row(row):
    """Keep only name, price, and the normalized unit from a scraped row."""
    name = (row.get("name") or "").strip().lower()
    return {
        "name": name or None,
        "price": row.get("price"),
        "unit": normalize_unit(row.get("unit")),
    }


def normalize_rows(rows):
    """Normalize scraped product dicts, dropping rows that have no name."""
    normalized = (normalize_row(row) for row in rows)
    return [row for row in normalized if row["name"]]
