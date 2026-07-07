import { Controller, Get } from '@nestjs/common';
import { apiService } from './app.service';

@Controller()
export class apiController {
  constructor(private readonly service: apiService) {}

  @Get()
  getHello(): string {
    return this.service.getHello();
  }
}