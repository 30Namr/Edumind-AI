import mongoose, { Document, Schema } from 'mongoose';

export interface IGeneratedContent extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  subject: string;
  topic: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  language: string;
  toolType: string;
  content: string;
  createdAt: Date;
}

const GeneratedContentSchema = new Schema<IGeneratedContent>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true },
    subject: { type: String, required: true },
    topic: { type: String, required: true },
    difficulty: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
      default: 'Intermediate',
    },
    language: { type: String, default: 'English' },
    toolType: { type: String, required: true },
    content: { type: String, required: true },
  },
  { timestamps: true }
);

export const GeneratedContentModel = mongoose.model<IGeneratedContent>(
  'GeneratedContent',
  GeneratedContentSchema
);
