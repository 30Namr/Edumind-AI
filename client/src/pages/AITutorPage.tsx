import { useEffect, useState } from 'react';
import { Plus, Send, Trash2 } from 'lucide-react';
import type { ChatMessageItem } from '@/types';
import { aiService } from '@/services/ai.service';
import { PageHeader } from '@/components/common/PageHeader';

const SUGGESTED_PROMPTS = [
  'Explain this topic simply',
  'Give me a real-world example',
  'Test my knowledge',
  'Give me a hint',
  'Summarize this lesson',
  'Teach me step-by-step',
];

export function AITutorPage() {
  const [conversations, setConversations] = useState<
    { id: string; title: string; messages: ChatMessageItem[] }[]
  >([]);
  const [activeConvId, setActiveConvId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState('');
  const [topicContext, setTopicContext] = useState('');
  const [typing, setTyping] = useState(false);

  const loadConversations = async () => {
    try {
      const list = await aiService.getConversations();
      setConversations(list);
      if (list.length > 0 && !activeConvId) {
        setActiveConvId(list[0].id);
        setMessages(list[0].messages);
      }
    } catch {
      // Initial empty history is valid
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  const handleNewChat = () => {
    setActiveConvId(undefined);
    setMessages([]);
  };

  const handleClearChat = async () => {
    if (activeConvId) {
      await aiService.clearConversation(activeConvId).catch(() => {});
    }
    setMessages([]);
    setActiveConvId(undefined);
    loadConversations();
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || typing) return;

    const userMsg: ChatMessageItem = {
      id: `local-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setTyping(true);

    try {
      const res = await aiService.sendTutorMessage({
        conversationId: activeConvId,
        message: trimmed,
        context: { topic: topicContext || undefined },
      });
      setActiveConvId(res.conversationId);
      setMessages((prev) => [...prev, res.reply]);
      loadConversations();
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content:
            err instanceof Error
              ? err.message
              : 'Unable to reach AI Tutor service right now.',
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setTyping(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="AI Personal Tutor"
        subtitle="Context-aware guidance that gives hints first, explains mistakes, and adapts to your mastery."
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Chat</span>
            </button>
            <button
              type="button"
              onClick={handleClearChat}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <aside className="lg:col-span-3 saas-card p-3 space-y-1.5 h-fit">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-2 mb-2">
            Chat History
          </p>
          {conversations.length === 0 ? (
            <p className="text-xs text-slate-400 px-2 py-4">No past conversations yet.</p>
          ) : (
            conversations.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setActiveConvId(c.id);
                  setMessages(c.messages);
                }}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs truncate ${
                  activeConvId === c.id
                    ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200 font-semibold'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {c.title || 'Learning Session'}
              </button>
            ))
          )}
        </aside>

        <div className="lg:col-span-9 saas-card flex flex-col min-h-[520px]">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <input
              type="text"
              value={topicContext}
              onChange={(e) => setTopicContext(e.target.value)}
              placeholder="Optional focus topic (e.g., JavaScript Closures, SQL Joins)..."
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs flex-1"
            />
          </div>

          <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[420px]">
            {messages.length === 0 && (
              <div className="text-center py-8 text-sm text-slate-500">
                Ask a question or pick one of the guided prompts below to start learning.
              </div>
            )}
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {typing && (
              <div className="text-xs text-teal-600 font-medium animate-pulse px-2">
                AI Tutor is thinking...
              </div>
            )}
          </div>

          <div className="px-4 py-2 flex flex-wrap gap-1.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
            {SUGGESTED_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => sendMessage(p)}
                className="px-2.5 py-1 rounded-full text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-teal-400 text-slate-700 dark:text-slate-200"
              >
                {p}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask for a concept explanation, hint, example, or step-by-step walkthrough..."
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <button
              type="submit"
              disabled={typing}
              className="p-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
