import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';

/*
  Post shape (matches what the React form sends):
  {
    date: '2026-11-18',
    notes: 'None',
    shop: 'Karim General Store',
    location: 'Mirpur 10, Dhaka',
    items: [
      { name, category, sizeValue, sizeUnit, qty, price }
    ]
  }
*/

@Injectable()
export class PostService {
  // Temporary in-memory store. Replace with a repository / ORM (Mongoose, Prisma, TypeORM...).
  posts = [];

  findAll() {
    return this.posts;
  }

  findOne(id) {
    const post = this.posts.find((p) => p.id === id);
    if (!post) throw new NotFoundException(`Post ${id} not found`);
    return post;
  }

  create(dto) {
    const now = new Date();
    const items = this.withItemTotals(dto.items);
    const post = {
      ...dto,
      id: randomUUID(),
      items,
      total: this.sumItems(items),
      createdAt: now,
      updatedAt: now,
    };
    this.posts.push(post);
    return post;
  }

  update(id, dto) {
    const existing = this.findOne(id);
    const items = dto.items ? this.withItemTotals(dto.items) : existing.items;
    const updated = {
      ...existing,
      ...dto,
      id, // never let the body change the id
      items,
      total: this.sumItems(items),
      updatedAt: new Date(),
    };
    this.posts = this.posts.map((p) => (p.id === id ? updated : p));
    return updated;
  }

  remove(id) {
    this.findOne(id); // throws 404 if missing
    this.posts = this.posts.filter((p) => p.id !== id);
    return { deleted: true };
  }

  // Never trust totals sent by the client: recompute them on the server
  withItemTotals(items = []) {
    return items.map((item) => ({
      ...item,
      qty: Number(item.qty),
      price: Number(item.price),
      total: Number(item.qty) * Number(item.price),
    }));
  }

  sumItems(items) {
    return items.reduce((sum, item) => sum + item.total, 0);
  }
}
