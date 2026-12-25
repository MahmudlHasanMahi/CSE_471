import {
  Dependencies,
  Injectable,
  Logger,
  BadRequestException,
  BadGatewayException,
  InternalServerErrorException,
} from '@nestjs/common';
import { GoogleGenAI, Type } from '@google/genai';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProductService } from './product.service.js';

const CANDIDATE_LIMIT = 10;
const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 2000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const PROMPT = `You are given an input product name, a list of up to 10 products (id, name, unit) from the database that best match the input product name, and a list of Categories (slug and name).

You are to determine if the input product is the same as any of the listed database products.

Rules:
- "unique" will be true if the product is not the same as any of the listed database products, otherwise it will be false.
- "category" will be null if "unique" is false, otherwise choose the category that best fits the input product from the list of Categories. Return the category's slug exactly as given. The value of "category" will never be anything other than the ones in the list, don't give any new categories.
- "product" will be null if "unique" is true, otherwise it will be the id of the database product that's the same as the input product. Return the id exactly as given for that specific product.
- Treat products as the same only if they are the same item (same brand, type, and size where relevant). Similar names for different brands or sizes are NOT the same product.
`;

const buildSchema = (categorySlugs, candidateIds) => ({
  type: Type.OBJECT,
  properties: {
    unique: {
    type: Type.BOOLEAN,
    description:
      'true if the product is not the same as any listed database product, otherwise false',
    },
    category: {
      type: Type.STRING,
      nullable: true,
      enum: categorySlugs,
      description:
        'Best-fitting category slug from the given list if unique is true, otherwise null',
    },
    product: {
      type: Type.STRING,
      nullable: true,
      // only restrict to product enum values when we find matching product
      ...(candidateIds.length > 0 && { enum: candidateIds }),
      description:
        'The exact id of the matching database product if unique is false, otherwise null',
    },
  },
  required: ['unique', 'category', 'product'],
});

@Injectable()
@Dependencies(PrismaService, ProductService)
export class CheckService {
  logger = new Logger(CheckService.name);

  constructor(prisma, productService) {
    this.prisma = prisma;
    this.productService = productService;

    this.ai = new GoogleGenAI({
      apiKey: (process.env.GEMINI_API_KEY ?? '').trim(),
    });

    this.models = (process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite')
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
  }

  getCategories() {
    return this.prisma.category.findMany({
      select: { id: true, name: true, slug: true },
      orderBy: { name: 'asc' },
    });
  }

  async getCandidates(name) {
    const hits = await this.productService.searchByTag(name, {
      limit: CANDIDATE_LIMIT,
    });
    if (hits.length === 0) return [];

    const rows = await this.prisma.product.findMany({
      where: { id: { in: hits.map((h) => h.id) }, isActive: true },
      select: { id: true, name: true, unit: true },
    });

    // findMany doesn't keep the `in` order, so re-sort by similarity (hits is score DESC).
    const byId = new Map(rows.map((p) => [p.id, p]));
    return hits.map((h) => byId.get(h.id)).filter(Boolean);
  }

  isRetryable(err) {
    const code = Number(err?.status ?? err?.code);
    if (Number.isFinite(code)) return [429, 500, 503, 504].includes(code);
    return /UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded/i.test(
      String(err?.message ?? ''),
    );
  }

  async generate(request) {
    let lastErr;
    for (const model of this.models) {
      for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        try {
          return await this.ai.models.generateContent({ model, ...request });
        } catch (err) {
          lastErr = err;
          this.logger.warn(
            `Model ${model} failed (attempt ${attempt + 1}/${MAX_RETRIES + 1}): ${err?.message ?? err}`,
          );
          if (!this.isRetryable(err)) throw err;
          if (attempt < MAX_RETRIES) await sleep(RETRY_DELAY_MS);
        }
      }
    }
    throw lastErr;
  }

  async check(name) {
    const productName = String(name ?? '').trim();
    if (!productName) throw new BadRequestException('Product name is required');

    const categories = await this.getCategories();
    if (categories.length === 0) {
      throw new InternalServerErrorException('No categories are configured');
    }

    const candidates = await this.getCandidates(productName);

    const idBySlug = new Map(categories.map((c) => [c.slug, c.id]));
    const candidateIds = candidates.map((c) => c.id);
    const schema = buildSchema([...idBySlug.keys()], candidateIds);

    const text = [
      `Input product: ${productName}`,
      '',
      'Categories (slug (name)):',
      categories.map((c) => `${c.slug} (${c.name})`).join(', '),
      '',
      'Database products (JSON):',
      JSON.stringify(candidates),
    ].join('\n');

    let response;
    try {
      response = await this.generate({
        contents: [{ role: 'user', parts: [{ text }] }],
        config: {
          systemInstruction: PROMPT,
          responseMimeType: 'application/json',
          responseSchema: schema,
          temperature: 0,
        },
      });
    } catch (err) {
      throw new BadGatewayException(
        this.isRetryable(err)
          ? 'The product checker is busy right now. Please try again in a minute.'
          : 'Could not check the product. Please try again.',
      );
    }

    let raw;
    try {
      raw = JSON.parse(response.text);
    } catch {
      throw new BadGatewayException('Could not understand the check result.');
    }

    return this.normalize(raw, idBySlug, candidateIds);
  }

  normalize(raw, idBySlug, candidateIds) {
    const invalid = () =>
      new BadGatewayException('Could not check the product. Please try again.');

    if (raw?.unique === false) {
      if (!candidateIds.includes(raw.product)) throw invalid();
      return { unique: false, categoryId: null, productId: raw.product };
    }

    if (raw?.unique === true) {
      const categoryId = idBySlug.get(raw.category);
      if (!categoryId) throw invalid();
      return { unique: true, categoryId, productId: null };
    }

    throw invalid();
  }
}
