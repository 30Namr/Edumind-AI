import mongoose, { Document, Schema } from 'mongoose';

export interface IUserTopicMastery extends Document {
  userId: mongoose.Types.ObjectId;
  topicId: mongoose.Types.ObjectId;
  subjectId: mongoose.Types.ObjectId;
  masteryScore: number;
  retentionScore: number;
  lessonsCompletedIds: mongoose.Types.ObjectId[];
  attemptsCount: number;
  revisionCount: number;
  lastStudiedAt?: Date;
  lastRevisedAt?: Date;
  nextRevisionAt?: Date;
  weakConcepts: string[];
}

const UserTopicMasterySchema = new Schema<IUserTopicMastery>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', required: true, index: true },
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
    masteryScore: { type: Number, default: 0, min: 0, max: 100 },
    retentionScore: { type: Number, default: 100, min: 0, max: 100 },
    lessonsCompletedIds: [{ type: Schema.Types.ObjectId, ref: 'Lesson' }],
    attemptsCount: { type: Number, default: 0 },
    revisionCount: { type: Number, default: 0 },
    lastStudiedAt: { type: Date },
    lastRevisedAt: { type: Date },
    nextRevisionAt: { type: Date },
    weakConcepts: { type: [String], default: [] },
  },
  { timestamps: true }
);

UserTopicMasterySchema.index({ userId: 1, topicId: 1 }, { unique: true });

export const UserTopicMasteryModel = mongoose.model<IUserTopicMastery>(
  'UserTopicMastery',
  UserTopicMasterySchema
);
