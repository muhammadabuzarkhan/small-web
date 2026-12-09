import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

// Publishing never overwrites a page, it adds a revision. That is what lets
// "back" show the page you actually left, even if the author has edited it
// since: the history entry remembers the revision number.
@Schema({ collection: 'revisions', versionKey: false })
export class Revision {
  @Prop({ type: String, required: true })
  address: string;

  @Prop({ type: Number, required: true })
  rev: number;

  @Prop({ type: String, required: true })
  authorId: string;

  @Prop({ type: String, required: true })
  title: string;

  // exactly what the author sent, sanitized only when it's served
  @Prop({ type: String, required: true })
  html: string;

  @Prop({ type: Date, required: true, default: () => new Date() })
  publishedAt: Date;
}

export type RevisionDocument = HydratedDocument<Revision>;
export const RevisionSchema = SchemaFactory.createForClass(Revision);

// Also how concurrent publishes to the same address are settled: two writers
// can't both create revision N.
RevisionSchema.index({ address: 1, rev: 1 }, { unique: true });
