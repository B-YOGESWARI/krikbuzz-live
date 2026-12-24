import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { EmptyState, InlineError } from './States.jsx';
import { timeAgo } from '../utils/cricket.js';

const MAX = 280;

export default function ChatPanel({ matchId, messages }) {
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const listRef = useRef(null);
  const stick = useRef(true);

  useEffect(() => {
    const el = listRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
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
      if (err.status === 429) setError(`Slow down! ${err.message}.`);
      else if (err.status === 422) setError(`Message blocked by moderation${err.details?.reason ? ` (${err.details.reason})` : ''}. Keep it friendly.`);
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card card-pad flex flex-col" aria-labelledby="chat-h">
      <h2 id="chat-h" className="section-title">Fan chat</h2>
      <div
        ref={listRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
        className="mt-3 h-80 space-y-2 overflow-y-auto pr-1"
        role="log"
        aria-live="polite"
        aria-label="Chat messages"
        tabIndex={0}
      >
        {messages.length === 0 && <EmptyState icon="💬" title="Quiet in the stands">Be the first to say something!</EmptyState>}
        {messages.map((m) => (
          <div key={m.id} className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.userId === user?.id ? 'ml-auto bg-blue-600/30' : 'bg-navy-900/70'}`}>
            <p className="text-xs font-semibold text-blue-300">{m.name} <span className="font-normal text-slate-500">· {timeAgo(m.createdAt)}</span></p>
            <p className="break-words text-slate-100">{m.text}</p>
          </div>
        ))}
      </div>
      {user ? (
        <form onSubmit={send} className="mt-3">
          <label htmlFor="chat-input" className="sr-only">Message</label>
          <div className="flex gap-2">
            <input
              id="chat-input"
              className="input"
              value={text}
              maxLength={MAX}
              onChange={(e) => setText(e.target.value)}
              placeholder="Say something to the stands..."
              aria-describedby="chat-help chat-error"
              autoComplete="off"
            />
            <button type="submit" className="btn-primary shrink-0" disabled={busy || !text.trim()}>{busy ? '...' : 'Send'}</button>
          </div>
          <p id="chat-help" className="mt-1 text-right text-[11px] text-slate-500">{text.length}/{MAX} · max 5 messages per 10s</p>
          <InlineError id="chat-error">{error}</InlineError>
        </form>
      ) : (
        <p className="mt-3 text-sm text-slate-300"><Link to="/login" className="font-semibold text-blue-400 underline">Log in</Link> to chat with other fans.</p>
      )}
    </section>
  );
}
