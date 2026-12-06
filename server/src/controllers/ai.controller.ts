import crypto from 'crypto';
import type { Response } from 'express';
import { isUuid, query } from '../db';
import type { AuthenticatedRequest } from '../middleware/auth.middleware';
import { userModel } from '../models/user.model';
import { adaptationEngineService } from '../services/adaptationEngine.service';
import { aiService } from '../services/ai.service';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'];

// ---- AI study assistant (chat) ------------------------------------------------------------------

export const tutorChat = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId;
  const { conversationId, message, context } = req.body ?? {};
  if (typeof message !== 'string' || !message.trim()) throw new ApiError(400, 'Message is required.');
  if (message.length > 2000) throw new ApiError(400, 'Please keep your question under 2000 characters.');

  const [account, nodes] = await Promise.all([userModel.findAccount(userId), adaptationEngineService.buildKnowledgeMap(userId)]);
  const weakTopics = nodes.filter((n) => n.masteryScore > 0 && n.masteryScore < 65).map((n) => n.title);

  // Never throws on an AI outage: aiService falls back to the built-in tutor engine.
  const ai = await aiService.generateTutorReply({
    message: message.trim(),
    topic: typeof context?.topic === 'string' ? context.topic : undefined,
    weakTopics,
    explanationStyle: account?.explanationStyle,
  });

  // Continue an existing chat only if it really is this learner's; otherwise start a new one.
  let conversation: string = crypto.randomUUID();
  if (isUuid(conversationId)) {
    const owned = await query('select 1 from ai_study_history where conversation_id = $1 and user_id = $2 limit 1', [conversationId, userId]);
    if (owned.rowCount > 0) conversation = conversationId;
  }

  const saved = await query<{ id: string; createdAt: Date }>(
    `insert into ai_study_history (user_id, question, answer, conversation_id, used_fallback)
     values ($1, $2, $3, $4, $5) returning id, created_at`,
    [userId, message.trim(), ai.text, conversation, ai.usedFallback]
  );

  res.json({
    success: true,
    data: {
      conversationId: conversation,
      reply: { id: `a-${saved.rows[0].id}`, role: 'assistant', content: ai.text, timestamp: saved.rows[0].createdAt.toISOString() },
      usedFallback: ai.usedFallback,
    },
  });
});

interface HistoryRow {
  id: string;
  conversationId: string;
  question: string;
  answer: string;
  createdAt: Date;
}

/** Past chats (newest first), each with all its messages. Only this learner's own history. */
export const getConversations = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId;
  const recent = await query<{ conversationId: string }>(
    `select conversation_id from ai_study_history where user_id = $1
      group by conversation_id order by max(created_at) desc limit 15`,
    [userId]
  );
  if (recent.rows.length === 0) return void res.json({ success: true, data: [] });

  const rows = (
    await query<HistoryRow>(
      `select id, conversation_id, question, answer, created_at from ai_study_history
        where user_id = $1 and conversation_id = any($2::uuid[]) order by created_at, id`,
      [userId, recent.rows.map((r) => r.conversationId)]
    )
  ).rows;

  res.json({
    success: true,
    data: recent.rows.map(({ conversationId }) => {
      const turns = rows.filter((r) => r.conversationId === conversationId);
      return {
        id: conversationId,
        title: turns[0].question.slice(0, 42),
        updatedAt: turns[turns.length - 1].createdAt.toISOString(),
        messages: turns.flatMap((t) => [
          { id: `u-${t.id}`, role: 'user', content: t.question, timestamp: t.createdAt.toISOString() },
          { id: `a-${t.id}`, role: 'assistant', content: t.answer, timestamp: t.createdAt.toISOString() },
        ]),
      };
    }),
  });
});

/** Flat question/answer list (the "Learning history" view). */
export const getStudyHistory = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const limit = Math.min(100, Math.max(1, Math.round(Number(req.query.limit) || 50)));
  const { rows } = await query<HistoryRow & { usedFallback: boolean }>(
    'select id, conversation_id, question, answer, used_fallback, created_at from ai_study_history where user_id = $1 order by created_at desc limit $2',
    [req.user!.userId, limit]
  );
  res.json({ success: true, data: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })) });
});

export const clearConversation = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (isUuid(req.params.id)) {
    await query('delete from ai_study_history where conversation_id = $1 and user_id = $2', [req.params.id, req.user!.userId]);
  }
  res.json({ success: true, data: { cleared: true } });
});

export const explainConcept = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { concept, topic, subject, mode = 'simple_english' } = req.body ?? {};
  if (typeof concept !== 'string' || !concept.trim()) throw new ApiError(400, 'Concept is required.');
  const result = await aiService.explainConcept({ concept: concept.slice(0, 500), topic, subject, mode });
  res.json({ success: true, data: result });
});

// ---- Content studio (generated study material) -------------------------------------------------

interface ContentRow {
  id: string;
  title: string;
  subject: string;
  topic: string;
  difficulty: string;
  language: string;
  toolType: string;
  content: string;
  createdAt: Date;
}

const formatContent = (d: ContentRow) => ({
  id: d.id,
  title: d.title,
  subject: d.subject,
  topic: d.topic,
  difficulty: d.difficulty,
  language: d.language,
  toolType: d.toolType,
  content: d.content,
  savedAt: d.createdAt.toISOString(),
});

const CONTENT_COLUMNS = 'id, title, subject, topic, difficulty, language, tool_type, content, created_at';

export const generateStudioContent = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { subject, topic, difficulty = 'Intermediate', language = 'English', toolType } = req.body ?? {};
  for (const [name, value] of Object.entries({ subject, topic, toolType })) {
    if (typeof value !== 'string' || !value.trim()) throw new ApiError(400, `${name} is required.`);
  }
  if (!DIFFICULTIES.includes(difficulty)) throw new ApiError(400, 'Difficulty must be Beginner, Intermediate or Advanced.');

  const content = await aiService.generateContent({ subject, topic, difficulty, language, toolType });
  const saved = await query<ContentRow>(
    `insert into generated_content (user_id, title, subject, topic, difficulty, language, tool_type, content)
     values ($1, $2, $3, $4, $5, $6, $7, $8) returning ${CONTENT_COLUMNS}`,
    [req.user!.userId, `${toolType}: ${topic}`.slice(0, 200), subject.slice(0, 120), topic.slice(0, 200), difficulty, String(language).slice(0, 40), toolType.slice(0, 60), content]
  );
  res.status(201).json({ success: true, data: formatContent(saved.rows[0]) });
});

export const getSavedContent = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { rows } = await query<ContentRow>(`select ${CONTENT_COLUMNS} from generated_content where user_id = $1 order by created_at desc`, [req.user!.userId]);
  res.json({ success: true, data: rows.map(formatContent) });
});

export const updateSavedContent = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { content, title } = req.body ?? {};
  if (typeof content !== 'string') throw new ApiError(400, 'Content is required.');
  const updated = isUuid(req.params.id)
    ? await query<ContentRow>(
        `update generated_content set content = $3, title = coalesce($4, title) where id = $1 and user_id = $2 returning ${CONTENT_COLUMNS}`,
        [req.params.id, req.user!.userId, content, typeof title === 'string' && title.trim() ? title.trim().slice(0, 200) : null]
      )
    : { rows: [] as ContentRow[] };
  if (!updated.rows[0]) throw new ApiError(404, 'Saved document not found.');
  res.json({ success: true, data: formatContent(updated.rows[0]) });
});
