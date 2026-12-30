import {
  Injectable,
  Logger,
  BadRequestException,
  BadGatewayException,
  Dependencies,
} from '@nestjs/common';
import { GoogleGenAI, Type } from '@google/genai';
import { ProductService } from '../product/product.service.js';

const CATEGORIES = [
  'Grocery',
  'Vegetables',
  'Fruits',
  'Meat & Fish',
  'Household',
  // 'Others',
];
const UNITS = ['kg', 'g', 'L', 'ml', 'pcs', 'dozen', 'pack'];

const PROMPT = `You are reading a shop receipt from Bangladesh (it may be in English, Bangla, or both).
Extract the purchase details and return them as JSON that matches the schema.

Rules:
- "price" is the UNIT price in Taka (৳). If the receipt only shows a line total, compute unit price = line total / quantity.
- "qty" is the number of units bought (a whole number, minimum 1).
- "sizeValue" and "sizeUnit" describe the package size (e.g. 500 g, 1 L). Leave sizeValue empty if not shown.
- "category" must be exactly one of: ${CATEGORIES.join(', ')}.
- "sizeUnit" must be exactly one of: ${UNITS.join(', ')}.
- "tags" must contain 2-6 relevant keywords or short phrases describing the product.
- Tags may include:
  1. Brand name (e.g. "pran", "aci", "fresh")
  2. Product type or name (e.g. "miniket rice", "soybean oil", "toothpaste")
  3. Product variety or subtype (e.g. "basmati", "red lentils", "full cream milk")
  4. If a product name is unfamiliar, ambiguous, or difficult to identify, search the web to research the product and determine its correct product type, variety, brand, and relevant identifying attributes. Use the information found to generate accurate tags, including common English and Bangla product names where applicable. Only use information that can be verified from reliable sources. Do not guess or include unverified attributes. If the product still cannot be identified confidently, use only the information visible on the receipt.
- Tags can be single words or multiple words. Use lowercase for all tags.
- Include the brand name when visible on the receipt.
- Include common English and Bangla product names when identifiable.
- Avoid duplicate or overly similar tags.
- Do not include quantities, prices, shop names, or generic irrelevant words.
- Do not invent brands or product attributes.
- "date" must be YYYY-MM-DD. Leave it empty if you cannot read it.
- Do not invent values. If a field is unreadable, leave it empty.
- Ignore totals, VAT, discounts and payment lines. Only list purchased products.`;

const SCHEMA = {
  type: Type.OBJECT,
  properties: {
    shop: { type: Type.STRING, description: 'Shop name' },
    location: { type: Type.STRING, description: 'Shop address or area' },
    date: { type: Type.STRING, description: 'Purchase date as YYYY-MM-DD' },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          category: { type: Type.STRING, enum: CATEGORIES },
          sizeValue: { type: Type.STRING },
          sizeUnit: { type: Type.STRING, enum: UNITS },
          qty: { type: Type.NUMBER },
          price: { type: Type.NUMBER },
          tags: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description:
              'Short search keywords: brand, product and local names',
          },
        },
        required: ['name', 'qty', 'price'],
      },
    },
  },
  required: ['items'],
};

const BD_TZ = 'Asia/Dhaka';
const MAX_GENERATE_ATTEMPTS = 4;
const RETRY_DELAYS_MS = [1000, 2000, 4000];

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const todayInBD = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: BD_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

@Injectable()
@Dependencies(ProductService)
export class ReceiptService {
  logger = new Logger(ReceiptService.name);

  constructor(productService) {
    this.productService = productService;
    this.ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY.trim(),
    });

    const configuredModels = (process.env.GEMINI_MODEL ?? '')
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
    this.models = configuredModels.length
      ? configuredModels
      : ['gemini-3.5-flash-lite'];
  }

  isRetryable(err) {
    const code = Number(err?.status ?? err?.code);
    const text = String(err?.message ?? '');
    return (
      [429, 500, 503, 504].includes(code) ||
      /UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded/i.test(text)
    );
  }

  async generate(request) {
    let lastErr;
    for (let attempt = 1; attempt <= MAX_GENERATE_ATTEMPTS; attempt += 1) {
      // Rotate through configured models on each attempt.
      const model = this.models[(attempt - 1) % this.models.length];
      try {
        return await this.ai.models.generateContent({ model, ...request });
      } catch (err) {
        lastErr = err;
        this.logger.warn(
          `Model ${model} attempt ${attempt}/${MAX_GENERATE_ATTEMPTS} failed: ${err?.message ?? err}`,
        );
        if (!this.isRetryable(err)) throw err;
        if (attempt < MAX_GENERATE_ATTEMPTS) {
          await delay(RETRY_DELAYS_MS[attempt - 1] ?? 0);
        }
      }
    }
    throw lastErr;
  }

  async extract(file) {
    if (!file) throw new BadRequestException('Receipt file is required');

    let response;
    try {
      response = await this.generate({
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType: file.mimetype,
                  data: file.buffer.toString('base64'),
                },
              },
              { text: PROMPT },
            ],
          },
        ],
        config: {
          responseMimeType: 'application/json',
          responseSchema: SCHEMA,
          temperature: 0,
        },
      });
      this.logger.log(response);
    } catch (err) {
      throw new BadGatewayException(
        this.isRetryable(err)
          ? 'The receipt reader is busy right now. Please try again in a minute.'
          : 'Could not read the receipt. Please try again.',
      );
    }

    let raw;
    try {
      raw = JSON.parse(response.text);
    } catch {
      throw new BadGatewayException(
        'Could not understand the receipt. Please enter the details manually.',
      );
    }
    const normalized_data = this.normalize(raw);
    return this.attachProducts(normalized_data);
  }

  async attachProducts(result) {
    const items = await Promise.all(
      result.items.map(async (item) => {
        let product = null;
        try {
          const match = await this.productService.searchBestMatch(
            [item.name, ...item.tags],
            { minAvg: 0.7 },
          );
          if (match) product = { id: match.id, label: match.label };
        } catch (err) {
          this.logger.warn(`Product match failed: ${err?.message ?? err}`);
        }
        return { ...item, product };
      }),
    );

    return { ...result, items };
  }

  normalize(raw = {}) {
    const items = (Array.isArray(raw.items) ? raw.items : [])
      .filter((i) => i && String(i.name ?? '').trim())
      .map((i) => ({
        name: String(i.name).trim(),
        category: CATEGORIES.includes(i.category) ? i.category : '',
        sizeValue: i.sizeValue
          ? String(i.sizeValue).replace(/[^\d.]/g, '')
          : '',
        sizeUnit: UNITS.includes(i.sizeUnit) ? i.sizeUnit : 'pcs',
        qty: String(Math.max(1, Math.round(Number(i.qty) || 1))),
        price:
          Number.isFinite(Number(i.price)) && Number(i.price) >= 0
            ? String(Number(i.price))
            : '',
        tags: (Array.isArray(i.tags) ? i.tags : [])
          .map((tag) => String(tag).trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 8),
      }));

    const date = /^\d{4}-\d{2}-\d{2}$/.test(raw.date ?? '')
      ? raw.date
      : todayInBD();

    return {
      shop: String(raw.shop ?? '').trim(),
      location: String(raw.location ?? '').trim(),
      date,
      items,
    };
  }
}
