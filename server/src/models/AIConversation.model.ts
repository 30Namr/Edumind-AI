import mongoose, { Document, Schema } from 'mongoose';

export interface IAIConversation extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  messages: {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
  }[];
  updatedAt: Date;
}

const AIConversationSchema = new Schema<IAIConversation>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, default: 'Tutor Session' },
    messages: [
      {
        id: String,
        role: { type: String, enum: ['user', 'assistant'] },
        content: String,
        timestamp: String,
      },
    ],
  },
  { timestamps: true }
);

export const AIConversationModel = mongoose.model<IAIConversation>(
  'AIConversation',
  AIConversationSchema
);
