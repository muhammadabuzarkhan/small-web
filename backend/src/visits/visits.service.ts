import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { Person } from '../people/person.schema.js';
import { Visit, type Via } from './visit.schema.js';

export interface VisitInput {
  personId: string;
  address: string;
  found: boolean;
  rev: number | null;
  title: string | null;
  via: Via;
}

// Cursor is "<ISO time>_<id>" of the last item on the previous page. Paging by
// (at, _id) instead of skip/offset means new visits arriving while someone
// scrolls don't shift the list under them.
function encodeCursor(at: Date, id: Types.ObjectId) {
  return `${at.toISOString()}_${id.toHexString()}`;
}

function decodeCursor(cursor: string) {
  const [iso, id] = cursor.split('_');
  const at = new Date(iso);
  if (Number.isNaN(at.getTime()) || !id || !Types.ObjectId.isValid(id)) {
    throw new BadRequestException('Bad cursor');
  }
  return { at, id: new Types.ObjectId(id) };
}

@Injectable()
export class VisitsService {
  constructor(
    @InjectModel(Visit.name) private readonly visits: Model<Visit>,
    @InjectModel(Person.name) private readonly people: Model<Person>,
  ) {}

  async record(input: VisitInput) {
    if (!(await this.people.exists({ _id: input.personId }))) {
      throw new BadRequestException(`Unknown person "${input.personId}"`);
    }
    // the server's clock decides when it happened, not the client's
    const visit = await this.visits.create({ ...input, at: new Date() });
    return { id: visit._id.toHexString(), at: visit.at };
  }

  async history(personId: string, before: string | undefined, limit: number) {
    const filter: Record<string, unknown> = { personId };
    if (before) {
      const c = decodeCursor(before);
      filter.$or = [{ at: { $lt: c.at } }, { at: c.at, _id: { $lt: c.id } }];
    }
    // one extra tells us whether there's another page without a count query
    const rows = await this.visits
      .find(filter, { personId: 0, seeded: 0 })
      .sort({ at: -1, _id: -1 })
      .limit(limit + 1)
      .lean();
    const page = rows.slice(0, limit);
    const last = page.at(-1);
    return {
      items: page.map((v) => ({
        id: v._id.toHexString(),
        address: v.address,
        title: v.title,
        found: v.found,
        rev: v.rev,
        via: v.via,
        at: v.at,
      })),
      next: rows.length > limit && last ? encodeCursor(last.at, last._id) : null,
    };
  }
}
