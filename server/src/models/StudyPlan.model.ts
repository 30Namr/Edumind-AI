import mongoose, { Document, Schema } from 'mongoose';

export interface IStudyPlan extends Document {
  userId: mongoose.Types.ObjectId;
  goal: string;
  examDate: string;
  dailyStudyDurationMinutes: number;
  subjects: string[];
  adaptationNote: string;
  sessions: {
    _id?: mongoose.Types.ObjectId;
    day: string;
    date: string;
    subjectTitle: string;
    topicTitle: string;
    durationMinutes: number;
    activityType: 'Lesson' | 'Practice Quiz' | 'Revision' | 'Mock Test';
    completed: boolean;
  }[];
}

const StudyPlanSchema = new Schema<IStudyPlan>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    goal: { type: String, required: true },
    examDate: { type: String, required: true },
    dailyStudyDurationMinutes: { type: Number, default: 45 },
    subjects: { type: [String], default: [] },
    adaptationNote: { type: String, default: '' },
    sessions: [
      {
        day: String,
        date: String,
        subjectTitle: String,
        topicTitle: String,
        durationMinutes: Number,
        activityType: {
          type: String,
          enum: ['Lesson', 'Practice Quiz', 'Revision', 'Mock Test'],
          default: 'Lesson',
        },
        completed: { type: Boolean, default: false },
      },
    ],
  },
  { timestamps: true }
);

export const StudyPlanModel = mongoose.model<IStudyPlan>('StudyPlan', StudyPlanSchema);
