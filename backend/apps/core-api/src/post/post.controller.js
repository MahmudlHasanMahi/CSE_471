import {
  Controller,
  Dependencies,
  Bind,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { PostService } from './post.service';
import { ReceiptService } from './receipt.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard'; // <- adjust to your path
import { BindRequest } from '../common/bind-request.decorator';

const ALLOWED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];

const receiptUpload = () =>
  FileInterceptor('receipt', {
    limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB, matches the upload card
    fileFilter: (req, file, cb) =>
      ALLOWED_TYPES.includes(file.mimetype)
        ? cb(null, true)
        : cb(
            new BadRequestException(
              'Only JPG, PNG, WEBP or PDF files are allowed',
            ),
            false,
          ),
  });

@Controller('posts')
@Dependencies(PostService, ReceiptService)
export class PostController {
  constructor(postService, receiptService) {
    this.postService = postService;
    this.receiptService = receiptService;
  }

  // POST /posts/scan-receipt   (multipart/form-data, field name: "receipt")
  @Post('scan-receipt')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(receiptUpload())
  @Bind(UploadedFile())
  scanReceipt(file) {
    return this.receiptService.extract(file);
  }

  @Get()
  findAll() {
    return this.postService.findAll();
  }

  // GET /posts/mine?order=asc|desc   (must stay above ':id')
  @Get('mine')
  @UseGuards(JwtAuthGuard)
  @BindRequest()
  findMine(request) {
    return this.postService.findMine(request.user, request.query.order);
  }

  @Get(':id')
  @Bind(Param('id'))
  findOne(id) {
    return this.postService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @BindRequest()
  create(request) {
    return this.postService.create(request.user, request.body);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @Bind(Param('id'), Body())
  update(id, dto) {
    return this.postService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @Bind(Param('id'))
  remove(id) {
    return this.postService.remove(id);
  }
}
