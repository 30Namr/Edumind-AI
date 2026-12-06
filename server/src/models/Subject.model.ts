import mongoose, { Document, Schema } from 'mongoose';

export interface ISubject extends Document {
  title: string;
  slug: string;
  description: string;
  icon: string;
}

const SubjectSchema = new Schema<ISubject>(
  {
    title: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String, default: '' },
    icon: { type: String, default: 'BookOpen' },
  },
  { timestamps: true }
);

export const SubjectModel = mongoose.model<ISubject>('Subject', SubjectSchema);
