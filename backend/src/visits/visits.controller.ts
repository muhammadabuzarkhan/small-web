import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { VIA } from './visit.schema.js';
import { VisitsService } from './visits.service.js';

const VisitBody = z.object({
  personId: z.string().min(1),
  address: z.string().min(1).max(2048),
  found: z.boolean(),
  rev: z.number().int().positive().nullable().default(null),
  title: z.string().max(300).nullable().default(null),
  via: z.enum(VIA),
});

const HistoryQuery = z.object({
  before: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(40),
});

@Controller()
export class VisitsController {
  constructor(private readonly visits: VisitsService) {}

  @Post('visits')
  record(@Body({ schema: VisitBody }) body: z.infer<typeof VisitBody>) {
    return this.visits.record(body);
  }

  @Get('people/:id/history')
  history(@Param('id') personId: string, @Query({ schema: HistoryQuery }) query: z.infer<typeof HistoryQuery>) {
    return this.visits.history(personId, query.before, query.limit);
  }
}
