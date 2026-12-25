
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { EmptyState, InlineError } from './States.jsx';
import { timeAgo } from '../utils/cricket.js';

const MAX = 280;

export default function ChatPanel({ matchId, messages = [] }) {
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const listRef = useRef(null);
  const stick = useRef(true);

  useEffect(() => {
    const el = listRef.current;
    if (el && stick.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  async function send(e) {
    e.preventDefault();

    const t = text.trim();
    if (!t) return;

    setBusy(true);
    setError(null);

    try {
      await api.postChat(matchId, t);
      setText('');
      stick.current = true;
    } catch (err) {
      if (err.status === 429) {
        setError(`Slow down! ${err.message}.`);
      } else if (err.status === 422) {
        setError(
          `Message blocked by moderation${err.details?.reason ? ` (${err.details.reason})` : ''}. Keep it friendly.`
        );
      } else {
        setError(err.message);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="card card-pad flex flex-col"
      aria-labelledby="chat-h"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">
            Cricket community
          </p>
          <h2 id="chat-h" className="mt-1 text-lg font-bold text-white">
            Fan Chat
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Share your thoughts with fellow fans
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1.5 text-[10px] font-bold text-emerald-400">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          LIVE
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between border-y border-white/5 py-3">
        <span className="text-xs text-slate-400">
          Match conversation
        </span>
        <span className="text-xs tabular-nums text-slate-500">
          {messages.length} messages
        </span>
      </div>

      <div
        ref={listRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
        className="mt-3 h-80 space-y-3 overflow-y-auto pr-1"
        role="log"
        aria-live="polite"
        aria-label="Chat messages"
        tabIndex={0}
      >
        {messages.length === 0 && (
          <EmptyState
            icon="💬"
            title="The stands are quiet!"
          >
            Be the first fan to start the conversation.
          </EmptyState>
        )}

        {messages.map((m) => {
          const own = m.userId === user?.id;

          return (
            <div
              key={m.id}
              className={`flex ${own ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl border px-3 py-2.5 ${
                  own
                    ? 'border-blue-400/20 bg-blue-500/15'
                    : 'border-white/5 bg-navy-900/70'
                }`}
              >
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span
                    className={`text-xs font-bold ${
                      own ? 'text-blue-300' : 'text-emerald-400'
                    }`}
                  >
                    {own ? 'You' : m.name}
                  </span>

                  <span className="text-[10px] text-slate-500">
                    {timeAgo(m.createdAt)}
                  </span>
                </div>

                <p className="break-words text-sm leading-relaxed text-slate-200">
                  {m.text}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {user ? (
        <form onSubmit={send} className="mt-4 border-t border-white/5 pt-4">
          <label
            htmlFor="chat-input"
            className="mb-2 block text-xs font-semibold text-slate-300"
          >
            Send a message
          </label>

          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-navy-900/70 p-1.5 focus-within:border-emerald-500/50">
            <input
              id="chat-input"
              className="min-w-0 flex-1 border-0 bg-transparent px-2 py-2 text-sm text-white outline-none placeholder:text-slate-500 focus:ring-0"
              value={text}
              maxLength={MAX}
              onChange={(e) => setText(e.target.value)}
              placeholder="Say something to the stands..."
              aria-describedby="chat-help chat-error"
              autoComplete="off"
            />

            <button
              type="submit"
              className="btn-primary shrink-0"
              disabled={busy || !text.trim()}
            >
              {busy ? 'Sending...' : 'Send'}
            </button>
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            <p id="chat-help" className="text-[10px] text-slate-500">
              Maximum 5 messages per 10 seconds
            </p>
            <span className="text-[10px] tabular-nums text-slate-500">
              {text.length}/{MAX}
            </span>
          </div>

          <InlineError id="chat-error">{error}</InlineError>
        </form>
      ) : (
        <div className="mt-4 rounded-xl border border-white/5 bg-navy-900/60 p-3">
          <p className="text-sm text-slate-300">
            Want to join the conversation?
          </p>
          <Link
            to="/login"
            className="mt-2 inline-block text-sm font-bold text-emerald-400 underline"
          >
            Log in to chat
          </Link>
        </div>
      )}
    </section>
  );
}