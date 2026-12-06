import mongoose, { Document, Schema } from 'mongoose';

export interface ICourse extends Document {
  subjectId: mongoose.Types.ObjectId;
  title: string;
  description: string;
  order: number;
}

const CourseSchema = new Schema<ICourse>(
  {
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    order: { type: Number, default: 1 },
  },
  { timestamps: true }
);

export const CourseModel = mongoose.model<ICourse>('Course', CourseSchema);
