import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ProfilesModule } from './profiles/profiles.module';
import { PostModule } from './post/post.module';
import { ProductModule } from './product/product.module';
import { ComPostModule } from './com_post/com_post.module';
import { ShopModule } from './shop/shop.module';
import { CatalogModule } from './catalog/catalog.module';
import { AvailabilityModule } from './availability/availability.module';
import { UnitPricesModule } from './unit-prices/unit-prices.module';
import { RoutesModule } from './routes/routes.module';
import { CartModule } from './cart/cart.module';
import { WatchModule } from './watch/watch.module';

@Module({
  imports: [
    ProfilesModule,
    PostModule,
    ProductModule,
    ComPostModule,
    ShopModule,
    CatalogModule,
    AvailabilityModule,
    UnitPricesModule,
    RoutesModule,
    CartModule,
    WatchModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
