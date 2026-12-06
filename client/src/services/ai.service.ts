import type {
  ChatMessageItem,
  DifficultyLevel,
  ExplanationMode,
  GeneratedMaterial,
} from '@/types';
import { apiRequest } from './apiClient';

export const aiService = {
  sendTutorMessage(payload: {
    conversationId?: string;
    message: string;
    context?: {
      subject?: string;
      course?: string;
      topic?: string;
      mode?: 'chat' | 'hint' | 'step_by_step' | 'test_knowledge';
    };
  }) {
    return apiRequest<{
      conversationId: string;
      reply: ChatMessageItem;
      usedFallback: boolean;
    }>('/ai/tutor', {
      method: 'POST',
      body: payload,
    });
  },
  getConversations() {
    return apiRequest<{ id: string; title: string; updatedAt: string; messages: ChatMessageItem[] }[]>(
      '/ai/conversations'
    );
  },
  clearConversation(conversationId: string) {
    return apiRequest<{ cleared: boolean }>(`/ai/conversations/${conversationId}`, {
      method: 'DELETE',
    });
  },
  explainConcept(payload: {
    concept: string;
    topic?: string;
    subject?: string;
    mode: ExplanationMode;
  }) {
    return apiRequest<{ explanation: string; usedFallback: boolean }>('/ai/explain', {
      method: 'POST',
      body: payload,
    });
  },
  generateContent(payload: {
    subject: string;
    topic: string;
    difficulty: DifficultyLevel;
    language: string;
    toolType: GeneratedMaterial['toolType'];
  }) {
    return apiRequest<GeneratedMaterial>('/ai/generate-content', {
      method: 'POST',
      body: payload,
    });
  },
  getSavedContent() {
    return apiRequest<GeneratedMaterial[]>('/ai/library');
  },
  saveEditedContent(materialId: string, content: string, title?: string) {
    return apiRequest<GeneratedMaterial>(`/ai/library/${materialId}`, {
      method: 'PUT',
      body: { content, title },
    });
  },
};
