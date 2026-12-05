import { Controller, Get } from '@nestjs/common';
import { HealthResponse } from '@mist-harbor/shared';

@Controller()
export class AppController {
  @Get('health')
  health(): HealthResponse {
    return {
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    };
  }
}
