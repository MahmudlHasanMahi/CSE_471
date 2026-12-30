import { BadRequestException } from '@nestjs/common';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function catalogId(value, label) {
  if (typeof value !== 'string' || !UUID.test(value)) {
    throw new BadRequestException(`${label} must be a UUID`);
  }
  return value.toLowerCase();
}

function readText(value, label, max, required = false) {
  if (value == null && !required) return null;
  if (typeof value !== 'string' || value.includes('\u0000')) {
    throw new BadRequestException(`${label} must be a valid string`);
  }
  const trimmed = value.trim();
  if (required && !trimmed)
    throw new BadRequestException(`${label} is required`);
  if (trimmed.length > max) {
    throw new BadRequestException(`${label} must be at most ${max} characters`);
  }
  return trimmed || null;
}

const text = (max, required) => (value, label) =>
  readText(value, label, max, required);

function boolean(value, label) {
  if (typeof value !== 'boolean') {
    throw new BadRequestException(`${label} must be a boolean`);
  }
  return value;
}

function choice(choices) {
  return (value, label) => {
    const normalized =
      typeof value === 'string' ? value.trim().toLowerCase() : value;
    if (!choices.includes(normalized)) {
      throw new BadRequestException(
        `${label} must be one of ${choices.join(', ')}`,
      );
    }
    return normalized;
  };
}

function decimal(min, max, precision, nullable = false) {
  const pattern = new RegExp(`^-?\\d+(?:\\.\\d{1,${precision}})?$`);
  return (value, label) => {
    if (value === null && nullable) return null;
    const numeric = typeof value === 'number' ? String(value) : value;
    if (typeof numeric !== 'string' || !pattern.test(numeric.trim())) {
      throw new BadRequestException(
        `${label} must be a number with at most ${precision} decimal places`,
      );
    }
    const number = Number(numeric);
    if (number < min || number > max) {
      throw new BadRequestException(
        `${label} must be between ${min} and ${max}`,
      );
    }
    return number;
  };
}

function contactEmail(value, label) {
  const email = readText(value, label, 254);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new BadRequestException(`${label} must be a valid email address`);
  }
  return email;
}

function contactPhone(value, label) {
  const phone = readText(value, label, 32);
  if (phone) {
    const digits = phone.replace(/\D/g, '');
    if (
      !/^\+?[\d(). -]+$/.test(phone) ||
      digits.length < 7 ||
      digits.length > 15
    ) {
      throw new BadRequestException(`${label} must be a valid phone number`);
    }
  }
  return phone;
}

const shopFields = {
  name: text(120, true),
  location: text(200, true),
  address: text(300, true),
  contactPhone,
  contactEmail,
  shopType: choice(['physical', 'online']),
  status: choice(['active', 'pending', 'closed', 'hidden']),
  latitude: decimal(-90, 90, 6, true),
  longitude: decimal(-180, 180, 6, true),
};

const productFields = {
  name: text(200, true),
  categoryId: catalogId,
  brand: text(120),
  variant: text(120),
  barcode: text(64),
  packageQuantity: decimal(0.001, 9999999.999, 3),
  unit: choice(['g', 'kg', 'ml', 'l', 'pcs']),
  sourcePrice: decimal(0, 99999999.99, 2),
};

function readFields(body, fields, required) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('A JSON object is required');
  }
  for (const label of required) {
    if (!Object.hasOwn(body, label))
      throw new BadRequestException(`${label} is required`);
  }
  const data = {};
  for (const [label, value] of Object.entries(body)) {
    if (!Object.hasOwn(fields, label))
      throw new BadRequestException(`Unknown field ${label}`);
    data[label] = fields[label](value, label);
  }
  return data;
}

export function catalogRecord(body, resource, partial = false) {
  const fields = resource === 'shop' ? shopFields : productFields;
  const required =
    resource === 'shop'
      ? ['name', 'location', 'address']
      : ['name', 'categoryId', 'packageQuantity', 'unit'];
  const { allowDuplicate = false, ...data } = readFields(
    body,
    {
      ...fields,
      ...(partial ? { isActive: boolean } : {}),
      allowDuplicate: boolean,
    },
    partial ? [] : required,
  );
  if (partial && Object.keys(data).length === 0) {
    throw new BadRequestException('At least one field must be updated');
  }
  return { data, allowDuplicate };
}

export function checkCoordinatePair({ latitude, longitude }) {
  if ((latitude == null) !== (longitude == null)) {
    throw new BadRequestException(
      'latitude and longitude must be provided together',
    );
  }
}

export function associationIds(body) {
  return readFields(body, { shopId: catalogId, productId: catalogId }, [
    'shopId',
    'productId',
  ]);
}

export function includeInactive(value) {
  if (value === undefined || value === 'false') return false;
  if (value === 'true') return true;
  throw new BadRequestException('includeInactive must be true or false');
}
