import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ProfilesModule } from './profiles/profiles.module';
import { PostModule } from './post/post.module';
import { ProductModule } from './product/product.module';
import { ShopModule } from './shop/shop.module';

@Module({
  imports: [ProfilesModule, PostModule, ProductModule, ShopModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
