import { Controller, Get } from '@nestjs/common';
import type { DashboardSummary } from '@dafne/contracts';
import { DashboardService } from './dashboard.service.js';

/** The home page's figures, for any signed-in user (the global auth guard checks it). */
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  summary(): Promise<DashboardSummary> {
    return this.dashboardService.summary();
  }
}
