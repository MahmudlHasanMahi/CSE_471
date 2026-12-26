import { BadRequestException } from '@nestjs/common';

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const MAX_TITLE_LENGTH = 200;
export const MAX_DESCRIPTION_LENGTH = 10000;
export const MAX_CONTENT_LENGTH = 5000;
export const MAX_TAGS = 10;
export const MAX_TAG_LENGTH = 30;
export const MAX_PRODUCTS = 10;
export const MAX_SHOPS = 10;

export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;
export const MAX_SEARCH_LENGTH = 100;
// Prisma's skip is a 32-bit int, so a huge offset would throw a 500.
export const MAX_OFFSET = 1_000_000;
export const TRENDING_WINDOW_DAYS = 7;
export const POST_SORTS = ['recent', 'trending', 'top'];
export const COMMENT_SORTS = ['oldest', 'newest', 'best'];

export function requireUuid(value, field) {
  const id = typeof value === 'string' ? value.trim() : '';
  if (!UUID_RE.test(id)) {
    throw new BadRequestException(`${field} must be a valid id`);
  }
  return id;
}

// Returns a trimmed uuid string, or null when the value was not provided.
export function optionalUuid(value, field) {
  if (value === undefined || value === null) return null;
  const id = typeof value === 'string' ? value.trim() : '';
  if (!id) return null;
  if (!UUID_RE.test(id)) {
    throw new BadRequestException(`${field} must be a valid id`);
  }
  return id;
}

// Validates and dedupes an optional array of uuid strings.
export function normalizeUuidArray(values, field, max) {
  if (values === undefined || values === null) return [];
  if (!Array.isArray(values)) {
    throw new BadRequestException(`${field} must be an array of ids`);
  }

  const seen = new Set();
  const result = [];
  for (const value of values) {
    const id = typeof value === 'string' ? value.trim() : '';
    if (!UUID_RE.test(id)) {
      throw new BadRequestException(`each item in ${field} must be a valid id`);
    }
    const key = id.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(id);
  }

  if (result.length > max) {
    throw new BadRequestException(`at most ${max} ${field} are allowed`);
  }
  return result;
}

// Query-string values arrive as strings, so accept both strings and numbers.
export function parseInteger(value, field, { fallback, min, max }) {
  const raw = typeof value === 'string' ? value.trim() : value;
  if (raw === undefined || raw === null || raw === '') return fallback;

  const n = typeof raw === 'string' ? Number(raw) : raw;
  if (typeof n !== 'number' || !Number.isInteger(n) || n < min || n > max) {
    throw new BadRequestException(
      `${field} must be an integer between ${min} and ${max}`,
    );
  }
  return n;
}

// Tags are user-entered flairs: trim, drop empties, dedupe (case-insensitive).
export function normalizeTags(tags) {
  if (tags === undefined || tags === null) return [];
  if (!Array.isArray(tags)) {
    throw new BadRequestException('tags must be an array of strings');
  }

  const seen = new Set();
  const result = [];
  for (const tag of tags) {
    if (typeof tag !== 'string') {
      throw new BadRequestException('tags must be an array of strings');
    }
    const clean = tag.trim();
    if (!clean) continue;
    if (clean.length > MAX_TAG_LENGTH) {
      throw new BadRequestException(
        `each tag must be at most ${MAX_TAG_LENGTH} characters`,
      );
    }
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }

  if (result.length > MAX_TAGS) {
    throw new BadRequestException(`at most ${MAX_TAGS} tags are allowed`);
  }
  return result;
}

export function normalizeVoteType(value) {
  const normalized =
    typeof value === 'string' ? value.trim().toUpperCase() : '';
  if (normalized !== 'UP' && normalized !== 'DOWN') {
    throw new BadRequestException("type must be 'UP' or 'DOWN'");
  }
  return normalized;
}

// Query-string option with a fixed set of values.
export function parseChoice(value, field, allowed, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  if (!allowed.includes(value)) {
    throw new BadRequestException(
      `${field} must be one of: ${allowed.join(', ')}`,
    );
  }
  return value;
}

export function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}
