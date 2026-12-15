import {
  Injectable,
  Logger,
  BadRequestException,
  BadGatewayException,
} from '@nestjs/common';
import { GoogleGenAI, Type } from '@google/genai';

const MAX_TAGS = 20;
const MAX_TAG_LENGTH = 60;
const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 2000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const PROMPT = `You are given a product name from a shop in Bangladesh (it may be in English, Bangla, or both). Return the details needed to add it to a product catalog.

Rules:
- "name" is the product name customers will see. Fix casing, spelling and stray punctuation so it reads naturally, and remove noise such as codes or packaging remarks in brackets. Always keep the brand, the product type and the size or quantity exactly as given (for example "5ltr" or "500g"), because the size is what tells different versions of a product apart. Never invent or change a size.
- "brand" is the brand name taken from the product name. If the product name has no brand, return null. Never guess a brand that isn't in the name.
- "tags" are search terms customers might type when looking for this product. Include the product type, the brand (if any), and common alternative names or spellings. Generate as many tags as this specific product needs, no more and no less. Do not pad the list or repeat the same term. Use lowercase.
`;

const SCHEMA = {
  type: Type.OBJECT,
  properties: {
    name: {
      type: Type.STRING,
      description:
        'Clean product name customers will see, keeping brand, type and size',
    },
    brand: {
      type: Type.STRING,
      nullable: true,
      description: 'Brand name taken from the product name, or null if none',
    },
    tags: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Lowercase search terms for the product, without sizes',
    },
  },
  required: ['name', 'brand', 'tags'],
};

@Injectable()
export class EnrichService {
  logger = new Logger(EnrichService.name);

  constructor() {
    this.ai = new GoogleGenAI({
      apiKey: (process.env.GEMINI_API_KEY ?? '').trim(),
    });

    this.models = (
      process.env.GEMINI_ENRICH_MODEL ??
      process.env.GEMINI_MODEL ??
      'gemini-3.5-flash-lite'
    )
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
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

  async enrich(name) {
    const productName = String(name ?? '').trim();
    if (!productName) throw new BadRequestException('Product name is required');

    let response;
    try {
      response = await this.generate({
        contents: [
          {
            role: 'user',
            parts: [{ text: `Product name: ${productName}` }],
          },
        ],
        config: {
          systemInstruction: PROMPT,
          responseMimeType: 'application/json',
          responseSchema: SCHEMA,
          temperature: 0,
        },
      });
    } catch (err) {
      throw new BadGatewayException(
        this.isRetryable(err)
          ? 'The product reader is busy right now. Please try again in a minute.'
          : 'Could not prepare the product details. Please try again.',
      );
    }

    let raw;
    try {
      raw = JSON.parse(response.text);
    } catch {
      this.logger.error(`Unparseable Gemini response: ${response?.text}`);
      throw new BadGatewayException(
        'Could not understand the product details. Please try again.',
      );
    }

    return this.normalize(raw, productName);
  }

  normalize(raw, productName) {
    const name = String(raw?.name ?? '').trim();
    if (!name) {
      this.logger.warn(
        `Gemini returned no name, using input. Raw: ${JSON.stringify(raw)}`,
      );
    }

    const brandText = String(raw?.brand ?? '').trim();
    const brand = /^(null|none|n\/a)?$/i.test(brandText) ? null : brandText;

    const seen = new Set();
    const tags = [];
    for (const tag of Array.isArray(raw?.tags) ? raw.tags : []) {
      const clean = String(tag ?? '').trim().toLowerCase();
      if (!clean || clean.length > MAX_TAG_LENGTH || seen.has(clean)) continue;
      seen.add(clean);
      tags.push(clean);
      if (tags.length === MAX_TAGS) break;
    }

    return { name: name || productName, brand, tags };
  }
}
