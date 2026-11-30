import { Public } from '../auth/decorators/public.decorator';
import { Controller, Get } from '@nestjs/common';

@Controller()
export class HomeController {
  @Public() @Get()
  getHello(): string {
    return 'Hello World!';
  }
}
