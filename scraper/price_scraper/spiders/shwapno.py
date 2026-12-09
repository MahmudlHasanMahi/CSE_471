"""
Scrape name / price / unit / minimum quantity for every product on
https://www.shwapno.com/food  (the page lists all Food products via infinite scroll).

Setup (once):
    pip install scrapy-playwright
    playwright install chromium

Run:
    scrapy runspider food_prices.py -O food_prices.json      # or .csv

How it works:
    Scrapy loads the page in a real (headless) Chromium via scrapy-playwright,
    scrolls until no new product cards appear, then parses the final HTML with
    normal Scrapy selectors.
"""
import re
from datetime import datetime, timezone

import scrapy
from playwright.async_api import TimeoutError as PlaywrightTimeout
from scrapy import Selector

START_URL = "https://www.shwapno.com/food"

# A real product card has a price; loading placeholders (shimmer) don't.
READY_CARD_CSS = "div.product-box:has(.active-price)"

# --- tuning knobs for the scroll loop ---
SCROLL_WAIT_MS = 8000   # how long to wait for new cards after each scroll
PATIENCE = 3            # consecutive scrolls with no new cards before we stop
MAX_SCROLLS = 2000      # hard safety cap


def _should_abort(request):
    """Skip images/fonts/media: we only need the text, and it makes scrolling much faster."""
    return request.resource_type in {"image", "media", "font"}


def parse_price(text):
    """'৳1,250.50' -> 1250.5 ; returns None if no number is found."""
    m = re.search(r"\d[\d,]*(?:\.\d+)?", text or "")
    return float(m.group(0).replace(",", "")) if m else None


def parse_card(card, base_url):
    """Turn one .product-box selector into an item dict."""
    price_text = (card.css(".product-price .active-price::text").get() or "").strip()

    # The other spans in .product-price: unit ("Per Piece") and min qty ("❨Min. 12 ❩")
    extras = [
        " ".join(t.split())  # also collapses &nbsp;
        for t in card.xpath(
            "(.//*[contains(@class,'product-price')])[1]"
            "//span[not(contains(@class,'active-price'))]//text()"
        ).getall()
        if t.strip()
    ]
    unit, min_qty, min_qty_unit = None, None, None
    for e in extras:
        m = re.search(r"Min\.?\s*(\d+(?:\.\d+)?)\s*([A-Za-z]*)", e, re.I)
        if m:
            min_qty = float(m.group(1)) if "." in m.group(1) else int(m.group(1))
            min_qty_unit = m.group(2) or None  # None means plain pieces
        elif unit is None:
            unit = e

    href = card.css(".product-box-title a::attr(href)").get()
    return {
        "name": " ".join(card.css(".product-box-title a ::text").getall()).strip() or None,
        "url": base_url.rstrip("/") + href if href and href.startswith("/") else href,
        "price": parse_price(price_text),
        "price_text": price_text,
        "unit": unit,              # e.g. "Per Piece"
        "min_qty": min_qty,        # e.g. 12, or 1
        "min_qty_unit": min_qty_unit,  # e.g. "kg" for "Min. 1kg"; None = pieces
        "price_block_raw": extras, # everything else shown next to the price, in case we need it
        "scraped_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }


class FoodPricesSpider(scrapy.Spider):
    name = "food_prices"

    custom_settings = {
        "DOWNLOAD_HANDLERS": {
            "http": "scrapy_playwright.handler.ScrapyPlaywrightDownloadHandler",
            "https": "scrapy_playwright.handler.ScrapyPlaywrightDownloadHandler",
        },
        "TWISTED_REACTOR": "twisted.internet.asyncioreactor.AsyncioSelectorReactor",
        "PLAYWRIGHT_BROWSER_TYPE": "chromium",
        "PLAYWRIGHT_LAUNCH_OPTIONS": {"headless": True},
        "PLAYWRIGHT_DEFAULT_NAVIGATION_TIMEOUT": 60_000,
        "PLAYWRIGHT_ABORT_REQUEST": _should_abort,
        "ROBOTSTXT_OBEY": True,
        "USER_AGENT": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
        ),
        "LOG_LEVEL": "INFO",
    }

    async def start(self):
        yield scrapy.Request(
            START_URL,
            meta={
                "playwright": True,
                "playwright_include_page": True,
                "playwright_page_goto_kwargs": {"wait_until": "domcontentloaded"},
            },
            callback=self.parse,
            errback=self.errback,
        )

    async def parse(self, response):
        page = response.meta["playwright_page"]
        try:
            await page.wait_for_selector(READY_CARD_CSS, timeout=30_000)
            await self.scroll_to_end(page)
            html = await page.content()
        finally:
            await page.close()

        seen = set()
        for card in Selector(text=html).css("div.product-box"):
            item = parse_card(card, "https://www.shwapno.com")
            if item["price"] is None:  # placeholder / non-product card
                continue
            key = item["url"] or item["name"]
            if key in seen:
                continue
            seen.add(key)
            yield item
        self.logger.info("Extracted %d unique products", len(seen))

    async def scroll_to_end(self, page):
        """Scroll until the number of loaded product cards stops growing."""
        count_js = f"() => document.querySelectorAll('{READY_CARD_CSS}').length"
        last = await page.evaluate(count_js)
        max_seen, stale = last, 0

        for i in range(MAX_SCROLLS):
            # bring the last card into view, then nudge further down so the
            # "load more" trigger (usually just below the list) is visible
            await page.locator(READY_CARD_CSS).last.scroll_into_view_if_needed()
            await page.evaluate("window.scrollBy(0, window.innerHeight)")
            try:
                await page.wait_for_function(
                    f"(n) => document.querySelectorAll('{READY_CARD_CSS}').length > n",
                    arg=last,
                    timeout=SCROLL_WAIT_MS,
                )
                stale = 0
            except PlaywrightTimeout:
                stale += 1
                if stale >= PATIENCE:
                    break
            last = await page.evaluate(count_js)
            max_seen = max(max_seen, last)
            if i % 10 == 0:
                self.logger.info("scroll %d: %d products loaded", i, last)

        self.logger.info("Scrolling done: %d products in DOM", last)
        if last < max_seen:
            self.logger.warning(
                "Card count dropped from %d to %d: the list looks virtualized, "
                "so reading the final HTML would miss items.", max_seen, last
            )

    async def errback(self, failure):
        page = failure.request.meta.get("playwright_page")
        if page:
            await page.close()
        self.logger.error("Request failed: %r", failure)
