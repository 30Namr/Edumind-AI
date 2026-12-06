import mongoose, { Document, Schema } from 'mongoose';

export interface ILesson extends Document {
  topicId: mongoose.Types.ObjectId;
  title: string;
  durationMinutes: number;
  introduction: string;
  objectives: string[];
  simpleExplanation: string;
  detailedExplanation: string;
  realWorldExample: string;
  codeExample?: {
    language: string;
    code: string;
    caption?: string;
  };
  importantPoints: string[];
  summary: string;
  practiceQuestions: {
    id: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
}

const LessonSchema = new Schema<ILesson>(
  {
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', required: true, index: true },
    title: { type: String, required: true, trim: true },
    durationMinutes: { type: Number, default: 15 },
    introduction: { type: String, required: true },
    objectives: { type: [String], default: [] },
    simpleExplanation: { type: String, required: true },
    detailedExplanation: { type: String, required: true },
    realWorldExample: { type: String, default: '' },
    codeExample: {
      language: { type: String },
      code: { type: String },
      caption: { type: String },
    },
    importantPoints: { type: [String], default: [] },
    summary: { type: String, default: '' },
    practiceQuestions: [
      {
        id: String,
        prompt: String,
        options: [String],
        correctIndex: Number,
        explanation: String,
      },
    ],
  },
  { timestamps: true }
);

export const LessonModel = mongoose.model<ILesson>('Lesson', LessonSchema);
