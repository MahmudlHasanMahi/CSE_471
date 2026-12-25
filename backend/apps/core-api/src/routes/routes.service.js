import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Dependencies,
  GatewayTimeoutException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { catalogId } from '../catalog/catalog.validation';
import { PrismaService } from '../prisma/prisma.service';
import { activeRegisteredShop } from '../shop/active-registered-shop';

// OSRM travel modes depend on the dataset served by the host.
const defaultOsrmUrls = {
  driving: 'https://routing.openstreetmap.de/routed-car',
  walking: 'https://routing.openstreetmap.de/routed-foot',
  bicycling: 'https://routing.openstreetmap.de/routed-bike',
};
const maxShops = 20;
const osrmTimeoutMs = 10_000;

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isCoordinate(value, max) {
  return Number.isFinite(value) && Math.abs(value) <= max;
}

function readCoordinate(value, max, label) {
  if (!isCoordinate(value, max)) {
    throw new BadRequestException(
      `${label} must be a number between -${max} and ${max}`,
    );
  }
  return Number(value.toFixed(6));
}

function readPlan(body) {
  if (!isObject(body) || !isObject(body.start)) {
    throw new BadRequestException(
      'A start object with latitude and longitude is required',
    );
  }
  if (
    !Array.isArray(body.shopIds) ||
    body.shopIds.length < 1 ||
    body.shopIds.length > maxShops
  ) {
    throw new BadRequestException(
      `shopIds must contain 1 to ${maxShops} shop UUIDs`,
    );
  }
  const shopIds = body.shopIds.map((id, index) =>
    catalogId(id, `shopIds[${index}]`),
  );
  if (new Set(shopIds).size !== shopIds.length) {
    throw new BadRequestException('shopIds must not contain duplicates');
  }

  const { travelMode = 'driving' } = body;
  if (
    typeof travelMode !== 'string' ||
    !Object.hasOwn(defaultOsrmUrls, travelMode)
  ) {
    throw new BadRequestException(
      'travelMode must be driving, walking, or bicycling',
    );
  }
  const { latitude, longitude, address } = body.start;
  if (
    address !== undefined &&
    (typeof address !== 'string' ||
      address.includes('\u0000') ||
      address.trim().length > 300)
  ) {
    throw new BadRequestException(
      'start.address must be a string of at most 300 characters',
    );
  }

  const start = {
    latitude: readCoordinate(latitude, 90, 'start.latitude'),
    longitude: readCoordinate(longitude, 180, 'start.longitude'),
    address: address?.trim() || null,
  };
  return { start, shopIds, travelMode };
}

function validMetrics(value) {
  return (
    Number.isFinite(value?.distance) &&
    value.distance >= 0 &&
    Number.isFinite(value.duration) &&
    value.duration >= 0
  );
}

function validGeometry(geometry) {
  return (
    geometry?.type === 'LineString' &&
    Array.isArray(geometry.coordinates) &&
    geometry.coordinates.length >= 2 &&
    geometry.coordinates.every(
      (point) =>
        Array.isArray(point) &&
        point.length === 2 &&
        isCoordinate(point[0], 180) &&
        isCoordinate(point[1], 90),
    )
  );
}

async function fetchRoute(start, shops, travelMode) {
  const baseUrl =
    process.env[`OSRM_${travelMode.toUpperCase()}_URL`]?.trim() ||
    defaultOsrmUrls[travelMode];
  const points = [start, ...shops].map(
    ({ longitude, latitude }) =>
      `${longitude.toFixed(6)},${latitude.toFixed(6)}`,
  );
  const url = `${baseUrl.replace(/\/+$/, '')}/route/v1/driving/${points.join(';')}?overview=full&geometries=geojson&steps=false&generate_hints=false`;
  const signal = AbortSignal.timeout(osrmTimeoutMs);
  let response;
  let payload;
  try {
    response = await fetch(url, {
      signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'CSE471-ShoppingRoute/1.0',
      },
    });
    if (!response.ok && response.status !== 400) {
      throw new BadGatewayException(
        `The routing service returned HTTP ${response.status}`,
      );
    }
    payload = await response.json();
  } catch (error) {
    if (error instanceof BadGatewayException) throw error;
    if (signal.aborted)
      throw new GatewayTimeoutException('The routing service timed out');
    throw new BadGatewayException(
      'The routing service could not return a route',
    );
  }

  if (payload?.code === 'NoRoute' || payload?.code === 'NoSegment') {
    throw new UnprocessableEntityException(
      'No route connects the start and selected shops for this travel mode',
    );
  }
  const route = payload?.routes?.[0];
  if (
    !response.ok ||
    payload?.code !== 'Ok' ||
    !validMetrics(route) ||
    !validGeometry(route.geometry) ||
    !Array.isArray(route.legs) ||
    route.legs.length !== shops.length ||
    !route.legs.every(validMetrics)
  ) {
    throw new BadGatewayException(
      'The routing service returned an invalid or unsuccessful response',
    );
  }
  return route;
}

@Injectable()
@Dependencies(PrismaService)
export class RoutesService {
  constructor(prisma) {
    this.prisma = prisma;
  }

  async plan(user, body) {
    const userId = catalogId(user?.sub, 'Profile ID');
    const { start, shopIds, travelMode } = readPlan(body);
    const selected = await this.prisma.shop.findMany({
      where: { ...activeRegisteredShop, id: { in: shopIds } },
      select: {
        id: true,
        name: true,
        address: true,
        location: true,
        latitude: true,
        longitude: true,
      },
    });
    const shopsById = new Map(selected.map((shop) => [shop.id, shop]));
    const missing = shopIds.filter((id) => !shopsById.has(id));
    if (missing.length) {
      throw new NotFoundException(
        `Active registered shops not found: ${missing.join(', ')}`,
      );
    }
    const shops = shopIds.map((id) => {
      const shop = shopsById.get(id);
      const latitude = Number(shop.latitude ?? NaN);
      const longitude = Number(shop.longitude ?? NaN);
      if (!isCoordinate(latitude, 90) || !isCoordinate(longitude, 180)) {
        throw new BadRequestException(
          `Shop ${id} does not have valid coordinates`,
        );
      }
      return { ...shop, latitude, longitude };
    });

    const route = await fetchRoute(start, shops, travelMode);
    const stops = shops.map((shop, index) => ({
      shop,
      stopOrder: index + 1,
      distanceFromPrevM: route.legs[index].distance,
      durationFromPrevS: route.legs[index].duration,
    }));
    const { distance: totalDistanceM, duration: totalDurationS } = route;
    const { type, coordinates } = route.geometry;
    const geometry = { type, coordinates };

    let saved;
    try {
      // A nested write commits the route and all of its stops together.
      saved = await this.prisma.shoppingRoute.create({
        data: {
          userId,
          startLatitude: start.latitude,
          startLongitude: start.longitude,
          startAddress: start.address,
          travelMode,
          totalDistanceM,
          totalDurationS,
          geometry,
          stops: {
            create: stops.map(({ shop, ...stop }) => ({
              ...stop,
              shopId: shop.id,
            })),
          },
        },
        select: { id: true },
      });
    } catch (error) {
      if (error?.code === 'P2003') {
        throw new ConflictException(
          'The route could not be saved because the profile or a selected shop no longer exists',
        );
      }
      throw error;
    }

    return {
      id: saved.id,
      start,
      travelMode,
      totalDistanceM,
      totalDurationS,
      geometry,
      stops,
    };
  }
}
