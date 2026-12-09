import { Controller, Get } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { Site } from '../sites/site.schema.js';
import { Person } from './person.schema.js';

@Controller('people')
export class PeopleController {
  constructor(
    @InjectModel(Person.name) private readonly people: Model<Person>,
    @InjectModel(Site.name) private readonly sites: Model<Site>,
  ) {}

  // Everyone, plus how many sites each has published (the picker shows it).
  @Get()
  async list() {
    const [people, counts] = await Promise.all([
      this.people.find().sort({ name: 1 }).lean(),
      this.sites.aggregate<{ _id: string; n: number }>([{ $group: { _id: '$authorId', n: { $sum: 1 } } }]),
    ]);
    const byAuthor = new Map(counts.map((c) => [c._id, c.n]));
    return people.map((p) => ({ id: p._id, name: p.name, sites: byAuthor.get(p._id) ?? 0 }));
  }
}
