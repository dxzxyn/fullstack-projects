import { Module } from '@nestjs/common';
import { apiController } from './app.controller';
import { apiService } from './app.service';

@Module({
  imports: [],
  controllers: [apiController],
  providers: [apiService],
})
export class apiModule {}