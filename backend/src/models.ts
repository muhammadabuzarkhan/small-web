import { MongooseModule } from '@nestjs/mongoose';
import { Person, PersonSchema } from './people/person.schema.js';
import { Revision, RevisionSchema } from './sites/revision.schema.js';
import { Site, SiteSchema } from './sites/site.schema.js';
import { Visit, VisitSchema } from './visits/visit.schema.js';

// Every model, registered once. The app is small enough that splitting this
// per feature module would only add ceremony.
export const MODEL_DEFINITIONS = [
  { name: Person.name, schema: PersonSchema },
  { name: Site.name, schema: SiteSchema },
  { name: Revision.name, schema: RevisionSchema },
  { name: Visit.name, schema: VisitSchema },
];

export const ModelsModule = MongooseModule.forFeature(MODEL_DEFINITIONS);
