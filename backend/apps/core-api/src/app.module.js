import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ProfilesModule } from './profiles/profiles.module';
import { PostModule } from './post/post.module';
import { ProductModule } from './product/product.module';
import { ComPostModule } from './com_post/com_post.module';
import { ShopModule } from './shop/shop.module';

@Module({
  imports: [
    ProfilesModule,
    PostModule,
    ProductModule,
    ComPostModule,
    ShopModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
