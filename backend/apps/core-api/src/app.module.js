import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ProfilesModule } from './profiles/profiles.module';
import { PostModule } from './post/post.module';

@Module({
  imports: [ProfilesModule, PostModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
