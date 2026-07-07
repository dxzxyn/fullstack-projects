import { Injectable } from '@nestjs/common';

@Injectable()
export class apiService {
  getHello(): string {
    return 'Hello World!';
  }
}