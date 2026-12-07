import {
  Injectable,
  Logger,
  BadRequestException,
  BadGatewayException,
} from '@nestjs/common';
import { GoogleGenAI, Type } from '@google/genai';

const CATEGORIES = [
  'Grocery',
  'Vegetables',
  'Fruits',
  'Meat & Fish',
  'Household',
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
        },
        required: ['name', 'qty', 'price'],
      },
    },
  },
  required: ['items'],
};

@Injectable()
export class ReceiptService {
  logger = new Logger(ReceiptService.name);

  constructor() {
    this.ai = new GoogleGenAI({
      apiKey: (process.env.GEMINI_API_KEY ?? '').trim(),
    });

    this.models = (process.env.GEMINI_MODEL ?? 'gemini-2.5-flash')
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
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
    for (const model of this.models) {
      try {
        return await this.ai.models.generateContent({ model, ...request });
      } catch (err) {
        lastErr = err;
        this.logger.warn(`Model ${model} failed: ${err?.message ?? err}`);
        if (!this.isRetryable(err)) throw err;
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

    return this.normalize(raw);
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
      }));

    const date = /^\d{4}-\d{2}-\d{2}$/.test(raw.date ?? '') ? raw.date : '';

    return {
      shop: String(raw.shop ?? '').trim(),
      location: String(raw.location ?? '').trim(),
      date,
      items,
    };
  }
}
