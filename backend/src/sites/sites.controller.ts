import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { SitesService } from './sites.service.js';

const PublishBody = z.object({
  address: z.string().min(1).max(253),
  authorId: z.string().min(1),
  // a generous single page, not a place to park files
  html: z.string().min(1).max(200_000),
});

const PreviewBody = z.object({
  html: z.string().max(200_000),
});

const RevQuery = z.object({
  rev: z.coerce.number().int().positive().optional(),
});

const SearchQuery = z.object({
  q: z.string().default(''),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

@Controller()
export class SitesController {
  constructor(private readonly sites: SitesService) {}

  @Get('sites')
  directory() {
    return this.sites.directory();
  }

  @Get('sites/:address')
  page(@Param('address') address: string, @Query({ schema: RevQuery }) query: z.infer<typeof RevQuery>) {
    return this.sites.page(address, query.rev);
  }

  @Get('sites/:address/source')
  source(@Param('address') address: string) {
    return this.sites.source(address);
  }

  // POST but nothing is stored; 200 rather than Nest's default 201
  @Post('preview')
  @HttpCode(200)
  preview(@Body({ schema: PreviewBody }) body: z.infer<typeof PreviewBody>) {
    return this.sites.preview(body.html);
  }

  @Post('sites')
  publish(@Body({ schema: PublishBody }) body: z.infer<typeof PublishBody>) {
    return this.sites.publish(body);
  }

  @Get('search')
  search(@Query({ schema: SearchQuery }) query: z.infer<typeof SearchQuery>) {
    return this.sites.search(query.q, query.limit);
  }
}
