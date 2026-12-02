import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHealth() {
    return { status: 'ok', service: 'subscriptx', timestamp: new Date().toISOString() };
  }
}
