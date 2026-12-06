import mongoose, { Document, Schema } from 'mongoose';

export interface IRevisionSchedule extends Document {
  userId: mongoose.Types.ObjectId;
  topicId: mongoose.Types.ObjectId;
  subjectId: mongoose.Types.ObjectId;
  scheduledFor: Date;
  completed: boolean;
  completedAt?: Date;
  intervalLabel: string;
}

const RevisionScheduleSchema = new Schema<IRevisionSchedule>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
    scheduledFor: { type: Date, required: true },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date },
    intervalLabel: { type: String, default: '1-day interval' },
  },
  { timestamps: true }
);

export const RevisionScheduleModel = mongoose.model<IRevisionSchedule>(
  'RevisionSchedule',
  RevisionScheduleSchema
);
