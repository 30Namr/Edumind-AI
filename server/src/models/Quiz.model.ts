import mongoose, { Document, Schema } from 'mongoose';

export interface IQuiz extends Document {
  userId: mongoose.Types.ObjectId;
  subjectId?: mongoose.Types.ObjectId;
  topicId?: mongoose.Types.ObjectId;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  questionIds: mongoose.Types.ObjectId[];
  isMockExam: boolean;
  timeLimitSeconds?: number;
}

const QuizSchema = new Schema<IQuiz>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject' },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic' },
    difficulty: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
      default: 'Intermediate',
    },
    questionIds: [{ type: Schema.Types.ObjectId, ref: 'Question' }],
    isMockExam: { type: Boolean, default: false },
    timeLimitSeconds: { type: Number },
  },
  { timestamps: true }
);

export const QuizModel = mongoose.model<IQuiz>('Quiz', QuizSchema);
