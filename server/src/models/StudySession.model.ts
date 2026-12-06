import mongoose, { Document, Schema } from 'mongoose';

export interface IStudySession extends Document {
  userId: mongoose.Types.ObjectId;
  topicId?: mongoose.Types.ObjectId;
  activityType: 'lesson' | 'quiz' | 'revision' | 'tutor';
  durationMinutes: number;
  dateKey: string;
  createdAt: Date;
}

const StudySessionSchema = new Schema<IStudySession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic' },
    activityType: {
      type: String,
      enum: ['lesson', 'quiz', 'revision', 'tutor'],
      default: 'lesson',
    },
    durationMinutes: { type: Number, required: true, min: 1 },
    dateKey: { type: String, required: true, index: true },
  },
  { timestamps: true }
);

export const StudySessionModel = mongoose.model<IStudySession>('StudySession', StudySessionSchema);
