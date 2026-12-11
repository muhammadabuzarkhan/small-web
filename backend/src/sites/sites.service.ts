import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { isAddress, normalizeAddress } from '../common/address.js';
import { Person } from '../people/person.schema.js';
import { containHtml } from './containment.js';
import { pageText, pageTitle, snippet } from './page-text.js';
import { Revision } from './revision.schema.js';
import { Site } from './site.schema.js';

export interface PageView {
  address: string;
  rev: number;
  latestRev: number;
  title: string;
  html: string; // already contained, safe to drop into the frame
  author: { id: string; name: string };
  publishedAt: Date;
}

export interface SearchHit {
  address: string;
  title: string;
  snippet: string;
  author: { id: string; name: string };
}

const isDuplicateKey = (e: unknown) =>
  typeof e === 'object' && e !== null && (e as { code?: number }).code === 11000;

@Injectable()
export class SitesService {
  constructor(
    @InjectModel(Site.name) private readonly sites: Model<Site>,
    @InjectModel(Revision.name) private readonly revisions: Model<Revision>,
    @InjectModel(Person.name) private readonly people: Model<Person>,
  ) {}

  async directory() {
    const sites = await this.sites
      .find({}, { address: 1, title: 1, authorId: 1, currentRev: 1, updatedAt: 1 })
      .sort({ address: 1 })
      .lean();
    const names = await this.names(sites.map((s) => s.authorId));
    return sites.map((s) => ({
      address: s.address,
      title: s.title,
      rev: s.currentRev,
      updatedAt: s.updatedAt,
      author: { id: s.authorId, name: names.get(s.authorId) ?? s.authorId },
    }));
  }

  /** The current page at an address, or a specific revision of it. */
  async page(rawAddress: string, rev?: number): Promise<PageView> {
    const address = normalizeAddress(rawAddress);
    const site = isAddress(address) ? await this.sites.findOne({ address }).lean() : null;
    if (!site) throw new NotFoundException({ message: 'Nothing lives at this address', address });

    const wanted = rev ?? site.currentRev;
    const revision = await this.revisions.findOne({ address, rev: wanted }).lean();
    if (!revision) {
      throw new NotFoundException({ message: `No revision ${wanted} at this address`, address });
    }
    const names = await this.names([revision.authorId]);
    return {
      address,
      rev: revision.rev,
      latestRev: site.currentRev,
      title: revision.title,
      html: containHtml(revision.html),
      author: { id: revision.authorId, name: names.get(revision.authorId) ?? revision.authorId },
      publishedAt: revision.publishedAt,
    };
  }

  /**
   * The HTML as the author wrote it, for editing. Never rendered by the
   * browser, only put back into the editor.
   */
  async source(rawAddress: string) {
    const address = normalizeAddress(rawAddress);
    const site = isAddress(address) ? await this.sites.findOne({ address }).lean() : null;
    if (!site) throw new NotFoundException({ message: 'Nothing lives at this address', address });
    const revision = await this.revisions.findOne({ address, rev: site.currentRev }).lean();
    if (!revision) throw new NotFoundException({ message: 'Nothing lives at this address', address });
    return { address, rev: revision.rev, authorId: site.authorId, html: revision.html };
  }

  /** What a page would look like if published, through the same containment. */
  preview(html: string) {
    return { title: pageTitle(html), html: containHtml(html) };
  }

  /**
   * New address -> revision 1. Existing address -> next revision, but only for
   * the person who first published there.
   */
  async publish(input: { address: string; authorId: string; html: string }) {
    const address = normalizeAddress(input.address);
    if (!isAddress(address)) {
      throw new BadRequestException(`"${input.address}" isn't an address. Try something like name.zz`);
    }
    if (!(await this.people.exists({ _id: input.authorId }))) {
      throw new BadRequestException(`Unknown author "${input.authorId}"`);
    }

    const title = pageTitle(input.html) ?? address;
    // index what a reader will see, i.e. after containment
    const text = pageText(containHtml(input.html));

    const existing = await this.sites.findOne({ address }).lean();
    if (existing && existing.authorId !== input.authorId) {
      throw new ConflictException(`${address} already belongs to someone else`);
    }
    const rev = (existing?.currentRev ?? 0) + 1;

    // The revision goes in first. If someone else got revision N in before
    // us, the unique index rejects this one and nothing else has changed.
    try {
      await this.revisions.create({ address, rev, authorId: input.authorId, title, html: input.html });
    } catch (e) {
      if (isDuplicateKey(e)) {
        throw new ConflictException(`${address} was published to a moment ago, try again`);
      }
      throw e;
    }

    if (rev === 1) {
      await this.sites.create({ address, authorId: input.authorId, title, text, currentRev: 1 });
    } else {
      // $lt guards against an older publish landing after a newer one
      await this.sites.updateOne(
        { address, currentRev: { $lt: rev } },
        { $set: { title, text, currentRev: rev } },
      );
    }
    return { address, rev, title };
  }

  async search(q: string, limit = 20): Promise<{ query: string; terms: string[]; hits: SearchHit[] }> {
    const query = q.trim().slice(0, 200);
    const terms = query.match(/[\p{L}\p{N}']+/gu) ?? [];
    if (!terms.length) return { query, terms, hits: [] };

    const found = await this.sites
      .find({ $text: { $search: query } }, { score: { $meta: 'textScore' }, address: 1, title: 1, text: 1, authorId: 1 })
      .sort({ score: { $meta: 'textScore' }, address: 1 })
      .limit(limit)
      .lean();
    const names = await this.names(found.map((s) => s.authorId));
    return {
      query,
      terms,
      hits: found.map((s) => ({
        address: s.address,
        title: s.title,
        snippet: snippet(s.text, terms),
        author: { id: s.authorId, name: names.get(s.authorId) ?? s.authorId },
      })),
    };
  }

  private async names(ids: string[]) {
    const people = await this.people.find({ _id: { $in: [...new Set(ids)] } }).lean();
    return new Map(people.map((p) => [p._id, p.name]));
  }
}
