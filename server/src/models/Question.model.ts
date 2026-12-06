import mongoose, { Document, Schema } from 'mongoose';

export interface IQuestion extends Document {
  subjectId: mongoose.Types.ObjectId;
  topicId: mongoose.Types.ObjectId;
  type: 'mcq' | 'true_false' | 'fill_blank' | 'scenario' | 'conceptual';
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  skillTested: string;
  mistakeCategoryOnWrong:
    | 'Conceptual misunderstanding'
    | 'Calculation error'
    | 'Memory failure'
    | 'Misreading the question'
    | 'Logical reasoning error'
    | 'Careless mistake';
}

const QuestionSchema = new Schema<IQuestion>(
  {
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', required: true, index: true },
    type: {
      type: String,
      enum: ['mcq', 'true_false', 'fill_blank', 'scenario', 'conceptual'],
      default: 'mcq',
    },
    prompt: { type: String, required: true },
    options: { type: [String], default: [] },
    correctAnswer: { type: String, required: true },
    explanation: { type: String, required: true },
    difficulty: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
      default: 'Beginner',
    },
    skillTested: { type: String, default: 'Core Concept' },
    mistakeCategoryOnWrong: {
      type: String,
      enum: [
        'Conceptual misunderstanding',
        'Calculation error',
        'Memory failure',
        'Misreading the question',
        'Logical reasoning error',
        'Careless mistake',
      ],
      default: 'Conceptual misunderstanding',
    },
  },
  { timestamps: true }
);

export const QuestionModel = mongoose.model<IQuestion>('Question', QuestionSchema);
