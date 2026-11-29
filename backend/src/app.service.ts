import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';

const DB_PING_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 horas

@Injectable()
export class AppService {
  private readonly logger = new Logger(AppService.name);
  private lastDbPingAt = 0;

  constructor(private readonly dataSource: DataSource) {}

  getHello(): string {
    return 'Hello World!';
  }

  async checkHealth(): Promise<{
    status: string;
    db: 'ok' | 'cached' | 'error';
    lastDbPing: string | null;
  }> {
    const now = Date.now();
    if (now - this.lastDbPingAt < DB_PING_INTERVAL_MS) {
      return {
        status: 'ok',
        db: 'cached',
        lastDbPing: new Date(this.lastDbPingAt).toISOString(),
      };
    }

    try {
      await this.dataSource.query('SELECT 1');
      this.lastDbPingAt = now;
      return {
        status: 'ok',
        db: 'ok',
        lastDbPing: new Date(this.lastDbPingAt).toISOString(),
      };
    } catch (error) {
      this.logger.error('Error al hacer ping a Supabase', error);
      return {
        status: 'ok',
        db: 'error',
        lastDbPing: this.lastDbPingAt
          ? new Date(this.lastDbPingAt).toISOString()
          : null,
      };
    }
  }
}
