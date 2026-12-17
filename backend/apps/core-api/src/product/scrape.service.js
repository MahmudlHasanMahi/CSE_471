import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Dependencies,
  Injectable,
  Logger,
} from '@nestjs/common';
import { CreateService } from './create.service.js';

// Must match the sources the scraper service accepts.
const SOURCES = ['shwapno'];

const DEFAULT_MAX_SCROLLS = 10;
const POLL_INTERVAL_MS = 5000;
const MAX_POLL_ERRORS = 3; // consecutive failed status checks before giving up
const REQUEST_TIMEOUT_MS = 30000; // per HTTP request to the scraper
const PAGE_SIZE = 500; // the scraper allows up to 2000 per page
const MAX_CONSECUTIVE_FAILURES = 5; // stop the import if this many items in a row fail for non-item reasons
const MAX_REPORTED_FAILURES = 50;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

@Injectable()
@Dependencies(CreateService)
export class ScrapeService {
  logger = new Logger(ScrapeService.name);
  running = false;

  constructor(createService) {
    this.createService = createService;

    this.baseUrl = (
      process.env.SCRAPER_SERVICE_URL ?? 'http://scraper:8000'
    ).replace(/\/+$/, '');
    this.secret = process.env.INTERNAL_SERVICE_SECRET ?? '';
    // The scraper kills a job after SCRAPE_TIMEOUT_SECONDS (default 1800), so wait a bit longer.
    this.maxWaitMs =
      Number(process.env.SCRAPE_MAX_WAIT_SECONDS ?? 1860) * 1000;
  }

  /**
   * Scrape a source, then feed the scraped items one by one to createProduct().
   * @param limit   only process the first N scraped items (null = all of them)
   * @param maxScrolls how far the scraper scrolls the page
   * @param delayMs pause between items, useful against API rate limits
   */
  async scrape({
    source = 'shwapno',
    limit = null,
    maxScrolls = DEFAULT_MAX_SCROLLS,
    delayMs = 0,
  } = {}) {
    // ---- Validate input ----
    if (!SOURCES.includes(source)) {
      throw new BadRequestException(
        `source must be one of: ${SOURCES.join(', ')}`,
      );
    }
    const wanted = limit ?? null;
    if (wanted !== null && (!Number.isInteger(wanted) || wanted < 1)) {
      throw new BadRequestException('limit must be a positive integer');
    }
    const scrolls = maxScrolls ?? DEFAULT_MAX_SCROLLS;
    if (!Number.isInteger(scrolls) || scrolls < 1 || scrolls > 200) {
      throw new BadRequestException('maxScrolls must be an integer from 1 to 200');
    }
    const delay = delayMs ?? 0;
    if (!Number.isInteger(delay) || delay < 0 || delay > 60000) {
      throw new BadRequestException('delayMs must be an integer from 0 to 60000');
    }

    // Each item costs AI calls, so never run two imports at once.
    if (this.running) {
      throw new ConflictException('A scrape import is already running');
    }
    this.running = true;

    try {
      // ---- 1. Scrape ----
      const jobId = await this.startJob(source, scrolls);
      this.logger.log(`Waiting for scrape job ${jobId} (${source})`);
      const job = await this.waitForJob(jobId);
      this.logger.log(`Scrape job ${jobId} finished with ${job.item_count} items`);

      // ---- 2. Fetch the items we need ----
      const items = await this.fetchItems(jobId, wanted);

      // ---- 3. Feed them to createProduct, one at a time ----
      return await this.importItems({
        jobId,
        source,
        scraped: job.item_count,
        items,
        delay,
      });
    } finally {
      this.running = false;
    }
  }

  async importItems({ jobId, source, scraped, items, delay }) {
    const summary = {
      jobId,
      source,
      scraped,
      processed: 0,
      created: 0,
      duplicates: 0,
      failed: 0,
      stoppedEarly: false,
      failures: [],
    };

    let consecutiveFailures = 0;

    for (const [i, item] of items.entries()) {
      summary.processed++;
      try {
        const result = await this.createService.createProduct({
          name: item?.name,
          price: item?.price,
          unit: item?.unit,
          source,
          checked: false,
        });
        consecutiveFailures = 0;

        if (result.created) summary.created++;
        else summary.duplicates++;

        this.logger.log(
          `[${i + 1}/${items.length}] ${result.created ? 'created' : 'duplicate'}: ${item?.name}`,
        );
      } catch (err) {
        summary.failed++;
        const message = err?.message ?? String(err);
        if (summary.failures.length < MAX_REPORTED_FAILURES) {
          summary.failures.push({ name: item?.name ?? null, error: message });
        }
        this.logger.warn(
          `[${i + 1}/${items.length}] failed: ${item?.name} (${message})`,
        );

        // A 4xx means this item was bad (e.g. invalid price). Anything else (Gemini down,
        // database down) will probably fail for every item, so stop instead of burning quota.
        const status = err?.getStatus?.();
        const itemProblem = status >= 400 && status < 500;
        consecutiveFailures = itemProblem ? 0 : consecutiveFailures + 1;
        if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
          summary.stoppedEarly = true;
          this.logger.error(
            `Stopping import after ${MAX_CONSECUTIVE_FAILURES} failures in a row`,
          );
          break;
        }
      }

      if (delay > 0 && i < items.length - 1) await sleep(delay);
    }

    this.logger.log(
      `Import done: ${summary.created} created, ${summary.duplicates} duplicates, ${summary.failed} failed (of ${summary.processed} processed)`,
    );
    return summary;
  }

  // ---- Scraper service calls -------------------------------------------

  async startJob(source, maxScrolls) {
    const res = await this.scraperRequest('/jobs', {
      method: 'POST',
      body: { source, max_scrolls: maxScrolls },
    });
    if (res.ok) return res.data.id;

    // The scraper only allows one running job per source, so attach to that one.
    const runningId = res.data?.detail?.job_id;
    if (res.status === 409 && runningId) {
      this.logger.warn(
        `A ${source} scrape is already running, waiting for job ${runningId}`,
      );
      return runningId;
    }
    throw this.scraperError('start the scrape job', res);
  }

  async waitForJob(jobId) {
    const deadline = Date.now() + this.maxWaitMs;
    let pollErrors = 0;

    while (Date.now() < deadline) {
      let job;
      try {
        const res = await this.scraperRequest(`/jobs/${jobId}`);
        if (!res.ok) throw this.scraperError('check the scrape job', res);
        job = res.data;
        pollErrors = 0;
      } catch (err) {
        // One failed status check shouldn't abort a long scrape.
        pollErrors++;
        if (pollErrors >= MAX_POLL_ERRORS) throw err;
        this.logger.warn(`Status check failed (${pollErrors}): ${err?.message}`);
        await sleep(POLL_INTERVAL_MS);
        continue;
      }

      if (job.status === 'succeeded') return job;

      if (job.status === 'failed') {
        if (job.log_tail) this.logger.error(`Scraper log tail:\n${job.log_tail}`);
        throw new BadGatewayException(
          `Scrape job failed: ${job.error ?? 'unknown error'}`,
        );
      }

      await sleep(POLL_INTERVAL_MS);
    }

    throw new BadGatewayException(
      `Scrape job ${jobId} did not finish in time`,
    );
  }

  async fetchItems(jobId, wanted) {
    const items = [];
    let offset = 0;

    while (wanted === null || items.length < wanted) {
      const pageSize =
        wanted === null ? PAGE_SIZE : Math.min(PAGE_SIZE, wanted - items.length);

      const res = await this.scraperRequest(
        `/jobs/${jobId}/items?offset=${offset}&limit=${pageSize}`,
      );
      if (!res.ok) throw this.scraperError('fetch the scraped items', res);

      const page = res.data?.items ?? [];
      items.push(...page);
      offset += page.length;

      if (page.length === 0 || offset >= (res.data?.total ?? 0)) break;
    }

    return items;
  }

  async scraperRequest(path, { method = 'GET', body } = {}) {
    let res;
    try {
      res = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: {
          'x-internal-secret': this.secret,
          ...(body && { 'Content-Type': 'application/json' }),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new BadGatewayException(
        `Could not reach the scraper service: ${err?.message ?? err}`,
      );
    }

    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  }

  scraperError(action, res) {
    const detail = JSON.stringify(res.data?.detail ?? res.data ?? null);
    return new BadGatewayException(
      `Could not ${action} (scraper returned ${res.status}): ${detail.slice(0, 300)}`,
    );
  }
}
