import { env } from '../config/env';
import { fallbackEngineService } from './fallbackEngine.service';

async function callGemini(prompt: string): Promise<string | null> {
  if (!env.geminiApiKey) return null;
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${env.geminiApiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    return data.candidates?.[0]?.content?.parts?.[0]?.text || null;
  } catch {
    return null;
  }
}

async function callOpenAI(prompt: string): Promise<string | null> {
  if (!env.openaiApiKey) return null;
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content:
              'You are EduMind AI, a supportive adaptive personal tutor. Guide students step by step, give hints before full answers when appropriate, and tailor explanations to their level.',
          },
          { role: 'user', content: prompt },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    return data.choices?.[0]?.message?.content || null;
  } catch {
    return null;
  }
}

export const aiService = {
  async generateTutorReply(params: {
    message: string;
    topic?: string;
    weakTopics?: string[];
    explanationStyle?: string;
  }): Promise<{ text: string; usedFallback: boolean }> {
    const prompt = `Student question: "${params.message}". Current topic: ${
      params.topic || 'General'
    }. Weak areas: ${(params.weakTopics || []).join(', ') || 'None yet'}. Preferred style: ${
      params.explanationStyle || 'simple_english'
    }. Respond as an encouraging personal teacher.`;

    const aiText = (await callGemini(prompt)) || (await callOpenAI(prompt));
    if (aiText) return { text: aiText, usedFallback: false };

    return {
      text: fallbackEngineService.generateTutorReply(params),
      usedFallback: true,
    };
  },

  async explainConcept(params: {
    concept: string;
    mode: string;
    topic?: string;
    subject?: string;
  }): Promise<{ explanation: string; usedFallback: boolean }> {
    const prompt = `Explain the concept "${params.concept}" in subject "${
      params.subject || ''
    }" (topic: "${params.topic || ''}") using mode "${params.mode}". Keep it clear, structured, and educational.`;

    const aiText = (await callGemini(prompt)) || (await callOpenAI(prompt));
    if (aiText) return { explanation: aiText, usedFallback: false };

    return {
      explanation: fallbackEngineService.generateExplanation(params),
      usedFallback: true,
    };
  },

  async generateContent(params: {
    subject: string;
    topic: string;
    difficulty: string;
    language: string;
    toolType: string;
  }): Promise<string> {
    const prompt = `Create "${params.toolType}" for Subject: ${params.subject}, Topic: ${params.topic}, Difficulty: ${params.difficulty}, Language: ${params.language}. Format cleanly in Markdown.`;
    const aiText = (await callGemini(prompt)) || (await callOpenAI(prompt));
    return aiText || fallbackEngineService.generateStudyMaterial(params);
  },
};
