import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

// No accounts: a person is just a name you pick from a list. The same list is
// used for "who's browsing" and "who's publishing".
@Schema({ collection: 'people', versionKey: false })
export class Person {
  // short slug like "ada", so URLs and seed data stay readable
  @Prop({ type: String, required: true })
  _id: string;

  @Prop({ type: String, required: true })
  name: string;
}

export type PersonDocument = HydratedDocument<Person>;
export const PersonSchema = SchemaFactory.createForClass(Person);
