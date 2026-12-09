import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

// One row per address: who owns it, which revision is current, and the text
// of that revision for search. The HTML itself lives in `revisions`.
@Schema({ collection: 'sites', versionKey: false, timestamps: true })
export class Site {
  @Prop({ type: String, required: true, unique: true })
  address: string;

  @Prop({ type: String, required: true })
  authorId: string;

  @Prop({ type: String, required: true })
  title: string;

  // plain text of the current revision, only here to be searched
  @Prop({ type: String, required: true })
  text: string;

  @Prop({ type: Number, required: true })
  currentRev: number;

  createdAt: Date;
  updatedAt: Date;
}

export type SiteDocument = HydratedDocument<Site>;
export const SiteSchema = SchemaFactory.createForClass(Site);

// Title matches count for more than body matches.
SiteSchema.index(
  { title: 'text', text: 'text' },
  { name: 'site_text', weights: { title: 5, text: 1 }, default_language: 'english' },
);
