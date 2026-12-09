import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export const VIA = ['typed', 'link', 'back', 'forward', 'history', 'search'] as const;
export type Via = (typeof VIA)[number];

// A visit is a fact: this person arrived at this address at this time, this
// way. History is just these, newest first. Nothing is ever updated.
@Schema({ collection: 'visits', versionKey: false })
export class Visit {
  @Prop({ required: true })
  personId: string;

  @Prop({ required: true })
  address: string;

  // false = "nowhere": no site lives at that address (or it isn't one)
  @Prop({ required: true })
  found: boolean;

  // which revision they saw, and its title at the time
  @Prop({ type: Number, default: null })
  rev: number | null;

  @Prop({ type: String, default: null })
  title: string | null;

  @Prop({ required: true, enum: VIA })
  via: Via;

  @Prop({ required: true })
  at: Date;

  // seed data is tagged so re-seeding can replace it without touching visits
  // people made by hand
  @Prop({ default: false })
  seeded: boolean;
}

export type VisitDocument = HydratedDocument<Visit>;
export const VisitSchema = SchemaFactory.createForClass(Visit);

VisitSchema.index({ personId: 1, at: -1, _id: -1 });
