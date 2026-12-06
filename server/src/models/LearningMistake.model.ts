import mongoose, { Document, Schema } from 'mongoose';

export interface ILearningMistake extends Document {
  userId: mongoose.Types.ObjectId;
  topicId: mongoose.Types.ObjectId;
  questionId: mongoose.Types.ObjectId;
  concept: string;
  category:
    | 'Conceptual misunderstanding'
    | 'Calculation error'
    | 'Memory failure'
    | 'Misreading the question'
    | 'Logical reasoning error'
    | 'Careless mistake';
  userAnswer: string;
  correctAnswer: string;
  createdAt: Date;
}

const LearningMistakeSchema = new Schema<ILearningMistake>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', required: true },
    questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
    concept: { type: String, required: true },
    category: {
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
    userAnswer: { type: String, default: '' },
    correctAnswer: { type: String, required: true },
  },
  { timestamps: true }
);

export const LearningMistakeModel = mongoose.model<ILearningMistake>(
  'LearningMistake',
  LearningMistakeSchema
);
