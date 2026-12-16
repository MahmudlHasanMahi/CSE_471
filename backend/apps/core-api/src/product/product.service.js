import { BadRequestException, Dependencies, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

const DEFAULT_THRESHOLD = 0.3;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const USER_PRODUCT_SOURCE = 'customer';

@Injectable()
@Dependencies(PrismaService)
export class ProductService {
  constructor(prisma) {
    this.prisma = prisma;
  }

  async resolveForPostItem(item = {}) {
    const productId =
      typeof item.productId === 'string' ? item.productId.trim() : '';

    if (productId) {
      if (!UUID_PATTERN.test(productId)) {
        throw new BadRequestException('A valid productId is required');
      }

      const existing = await this.prisma.product.findUnique({
        where: { id: productId },
      });
      if (existing) return existing;
    }

    const existingUserProduct = await this.prisma.product.findFirst({
      where: {
        name: { equals: String(item.name ?? '').trim(), mode: 'insensitive' },
        source: USER_PRODUCT_SOURCE,
      },
      orderBy: { createdAt: 'asc' },
    });
    if (existingUserProduct) return existingUserProduct;

    const categoryId = await this.resolveCategoryId(item.category);

    return this.prisma.product.create({
      data: {
        categoryId,
        name: String(item.name ?? '').trim(),
        brand: null,
        description: null,
        imageUrl: null,
        quantity: item.sizeValue ?? 0,
        unit: item.sizeUnit || 'pcs',
        tags: [],
        source: USER_PRODUCT_SOURCE,
      },
    });
  }

  async resolveCategoryId(name) {
    const categoryName = String(name ?? '').trim();
    const existing = await this.prisma.category.findFirst({
      where: { name: { equals: categoryName, mode: 'insensitive' } },
    });
    if (existing) return existing.id;

    const baseSlug =
      categoryName
        .toLowerCase()
        .replace(/&/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'category';

    let slug = baseSlug;
    let suffix = 2;
    while (await this.prisma.category.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    const created = await this.prisma.category.create({
      data: {
        name: categoryName,
        slug,
        createdByAi: false,
      },
    });
    return created.id;
  }

  async searchByTag(query, { limit = 10, threshold = DEFAULT_THRESHOLD } = {}) {
    const rows = await this.prisma.$queryRaw`
    SELECT
      p.id,
      concat_ws(' - ', p.brand, p.name) AS label,
      MAX(similarity(t.tag, ${query}))::float8 AS score
    FROM products p
    CROSS JOIN LATERAL unnest(p.tags) AS t(tag)
    WHERE similarity(t.tag, ${query}) >= ${threshold}
    GROUP BY p.id
    ORDER BY score DESC
    LIMIT ${limit}
  `;
    return rows;
  }

  async searchBestMatch(terms, { minAvg } = {}) {
    const rows = await this.prisma.$queryRaw`
    WITH terms AS (
      SELECT unnest(${terms}::text[]) AS term
    ),
    term_scores AS (
      SELECT DISTINCT ON (p.id, terms.term)
        p.id,
        terms.term,
        t.tag,
        word_similarity(terms.term, lower(t.tag))::float8 AS sim
      FROM products p
      CROSS JOIN terms
      CROSS JOIN LATERAL unnest(p.tags) AS t(tag)
      ORDER BY p.id, terms.term, sim DESC
    )
    SELECT
      p.id,
      concat_ws(' - ', p.brand, p.name) AS label,
      AVG(ts.sim)::float8 AS avg_similarity,
      json_agg(
        json_build_object(
          'term', ts.term,
          'tag', ts.tag,
          'similarity', ts.sim
        )
        ORDER BY ts.sim DESC
      ) AS matches
    FROM products p
    JOIN term_scores ts ON ts.id = p.id
    GROUP BY p.id
    HAVING AVG(ts.sim) >= ${minAvg}
    ORDER BY avg_similarity DESC
    LIMIT ${3}
  `;

    // console.log('========================================');
    // console.log('input tags:', cleaned);
    // console.log(`products with avg >= ${minAvg}: ${rows.length}`);

    // rows.forEach((r, i) => {
    //   console.log(
    //     `\n#${i + 1} ${r.label} (id=${r.id}) avg=${Number(r.avg_similarity).toFixed(3)}`,
    //   );
    //   console.table(
    //     r.matches.map((m) => ({
    //       'input tag': m.term,
    //       'product tag': m.tag,
    //       similarity: Number(m.similarity).toFixed(3),
    //     })),
    //   );
    // });
    // console.log('========================================');

    return rows[0] ?? null;
  }
}
