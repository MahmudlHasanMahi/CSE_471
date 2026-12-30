import {
  Bind,
  Body,
  Controller,
  Delete,
  Dependencies,
  Get,
  Param,
  Patch,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { WatchService } from './watch.service.js';

// All routes sit under /watches and require a valid JWT token
// @Dependencies tells NestJS what to inject since plain JS lacks TypeScript types
@Controller('watches')
@UseGuards(JwtAuthGuard)
@Dependencies(WatchService)
export class WatchController {
  constructor(watchService) {
    this.watchService = watchService;
  }

  // GET /watches — list every watch belonging to the logged-in user
  @Get()
  @Bind(Req())
  list(req) {
    // req.user.sub comes from the JWT set by JwtAuthGuard, never from the client body
    return this.watchService.listWatches({ userId: req.user.sub });
  }

  // GET /watches/:productId — check one watch (returns null if not watching)
  @Get(':productId')
  @Bind(Req(), Param('productId'))
  getOne(req, productId) {
    return this.watchService.getWatch({
      userId: req.user.sub,
      productId,
    });
  }

  // PUT /watches/:productId — create or replace the watch for this product
  // PUT matches upsert() because sending the same request twice leaves the same state (idempotent)
  @Put(':productId')
  @Bind(Req(), Param('productId'), Body())
  save(req, productId, body) {
    // Optional chaining (?.) avoids a TypeError if a request arrives with no body,
    // letting WatchService return a clean 400 Bad Request instead
    return this.watchService.addWatch({
      userId: req.user.sub,
      productId,
      price: body?.price,
      latitude: body?.latitude,
      longitude: body?.longitude,
      distanceKm: body?.distanceKm,
    });
  }

  // PATCH /watches/:productId — partially update an existing watch (e.g. only price)
  @Patch(':productId')
  @Bind(Req(), Param('productId'), Body())
  update(req, productId, body) {
    return this.watchService.updateWatch({
      userId: req.user.sub,
      productId,
      price: body?.price,
      latitude: body?.latitude,
      longitude: body?.longitude,
      distanceKm: body?.distanceKm,
    });
  }

  // DELETE /watches/:productId — remove the watch for this product
  @Delete(':productId')
  @Bind(Req(), Param('productId'))
  remove(req, productId) {
    return this.watchService.removeWatch({
      userId: req.user.sub,
      productId,
    });
  }
}
