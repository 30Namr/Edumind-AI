import { env } from '../config/env';
import { fallbackEngineService } from './fallbackEngine.service';

// A slow or broken AI provider must never hang a request (serverless functions have a hard time limit).
const AI_TIMEOUT_MS = 20_000;

async function callGemini(prompt: string): Promise<string | null> {
  if (!env.geminiApiKey) return null;
  try {
    // The key travels in a header, not in the URL, so it can't end up in any URL log.
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.geminiApiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    });
    if (!res.ok) {
      console.warn(`[EduMind AI] Gemini returned HTTP ${res.status}; using the built-in tutor.`);
      return null;
    }
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    return data.candidates?.[0]?.content?.parts?.[0]?.text || null;
  } catch (err) {
    console.warn(`[EduMind AI] Gemini request failed (${err instanceof Error ? err.name : 'error'}); using the built-in tutor.`);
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
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    });
    if (!res.ok) {
      console.warn(`[EduMind AI] OpenAI returned HTTP ${res.status}; using the built-in tutor.`);
      return null;
    }
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    return data.choices?.[0]?.message?.content || null;
  } catch (err) {
    console.warn(`[EduMind AI] OpenAI request failed (${err instanceof Error ? err.name : 'error'}); using the built-in tutor.`);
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
