import { Dependencies, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

const DEFAULT_THRESHOLD = 0.3;

@Injectable()
@Dependencies(PrismaService)
export class ProductService {
  constructor(prisma) {
    this.prisma = prisma;
  }

  async searchByTag(query, { limit = 10, threshold = DEFAULT_THRESHOLD } = {}) {
    const rows = await this.prisma.$queryRaw`
      SELECT p.id, MAX(similarity(t.tag, ${query}))::float8 AS score
      FROM products p
      CROSS JOIN LATERAL unnest(p.tags) AS t(tag)
      WHERE similarity(t.tag, ${query}) >= ${threshold}
      GROUP BY p.id
      ORDER BY score DESC
      LIMIT ${limit}
    `;
    return rows; // [{ id, score }, ...]
  }
}
