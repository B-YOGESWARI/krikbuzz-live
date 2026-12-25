
import { useState } from 'react';
import { api } from '../services/api.js';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition.js';
import { InlineError } from './States.jsx';

const SUGGESTIONS = [
  'Who is the top scorer?',
  "What's the score?",
  'Who has the most wickets?',
  'How many sixes so far?',
  'What do they need to win?',
  'Who is batting?',
];

export default function AskPanel({ matchId }) {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function ask(q) {
    const text = (q ?? question).trim();

    if (text.length < 2 || busy) return;

    setBusy(true);
    setError(null);

    try {
      const r = await api.ask(matchId, text);

      setHistory((h) => [
        {
          q: text,
          a: r.answer,
          source: r.source,
          id: Date.now(),
        },
        ...h,
      ].slice(0, 10));

      setQuestion('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const voice = useSpeechRecognition({
    onResult: (t) => {
      setQuestion(t);
      ask(t);
    },
  });

  return (
    <section className="card card-pad" aria-labelledby="ask-h">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">
            AI-powered match intelligence
          </p>

          <h2 id="ask-h" className="mt-1 text-lg font-bold text-white">
            Ask the Match
          </h2>

          <p className="mt-1 text-xs text-slate-400">
            Your personal AI cricket assistant
          </p>
        </div>

        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-xl">
          🤖
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-emerald-500/15 bg-emerald-500/5 p-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span className="text-xs font-bold text-emerald-400">
            Match-grounded AI
          </span>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          Ask questions about the current match. Answers are based on stored
          match data. If the available data cannot answer, the assistant will
          tell you.
        </p>
      </div>

      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          ask();
        }}
      >
        <label
          htmlFor="ask-input"
          className="mb-2 block text-xs font-semibold text-slate-300"
        >
          What would you like to know?
        </label>

        <div className="flex gap-2 rounded-xl border border-white/10 bg-navy-900/70 p-1.5 focus-within:border-emerald-500/50">
          <input
            id="ask-input"
            className="min-w-0 flex-1 border-0 bg-transparent px-2 py-2 text-sm text-white outline-none placeholder:text-slate-500 focus:ring-0"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. Who is the top scorer?"
            maxLength={300}
            autoComplete="off"
          />

          {voice.supported && (
            <button
              type="button"
              className={`btn-ghost shrink-0 ${
                voice.listening
                  ? 'border-red-500 text-red-300'
                  : ''
              }`}
              onClick={voice.listening ? voice.stop : voice.start}
              aria-pressed={voice.listening}
              aria-label={
                voice.listening ? 'Stop listening' : 'Ask by voice'
              }
              title={voice.listening ? 'Stop listening' : 'Ask by voice'}
            >
              {voice.listening ? '⏹' : '🎙️'}
            </button>
          )}

          <button
            type="submit"
            className="btn-primary shrink-0"
            disabled={busy || question.trim().length < 2}
          >
            {busy ? 'Thinking...' : 'Ask AI'}
          </button>
        </div>

        {voice.listening && (
          <p className="mt-2 text-xs text-red-300" role="status">
            Listening... Speak your cricket question.
          </p>
        )}
      </form>

      <InlineError>{error || voice.error}</InlineError>

      <div className="mt-4">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Try asking
        </p>

        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              className="rounded-full border border-white/10 bg-navy-900/60 px-3 py-2 text-[11px] text-slate-300 transition hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-300 disabled:opacity-50"
              onClick={() => ask(s)}
              disabled={busy}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {busy && (
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-white/5 bg-navy-900/60 p-3">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-400/30 border-t-emerald-400" />
          <p className="text-xs text-slate-400">
            Analyzing the match data...
          </p>
        </div>
      )}

      <div className="mt-5 border-t border-white/5 pt-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">
            Conversation History
          </h3>

          <span className="text-[10px] text-slate-500">
            {history.length}/10 questions
          </span>
        </div>

        {history.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-navy-900/30 p-5 text-center">
            <span className="text-2xl">💡</span>
            <p className="mt-2 text-sm font-semibold text-slate-300">
              Ask your first question
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Your AI match insights will appear here.
            </p>
          </div>
        ) : (
          <ol className="space-y-3" aria-live="polite">
            {history.map((h) => (
              <li
                key={h.id}
                className="animate-slidein overflow-hidden rounded-xl border border-white/5 bg-navy-900/60"
              >
                <div className="border-b border-white/5 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
                    Your question
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-200">
                    {h.q}
                  </p>
                </div>

                <div className="p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                      AI match answer
                    </span>

                    <span
                      className={`rounded-full px-2 py-1 text-[9px] font-bold ${
                        h.source === 'data'
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : h.source === 'ai'
                            ? 'bg-blue-500/10 text-blue-300'
                            : 'bg-amber-500/10 text-amber-300'
                      }`}
                    >
                      {h.source === 'data'
                        ? 'From match data'
                        : h.source === 'ai'
                          ? 'AI · Match verified'
                          : 'Insufficient match data'}
                    </span>
                  </div>

                  <p
                    className={`text-sm leading-relaxed ${
                      h.source === 'refusal'
                        ? 'text-amber-200'
                        : 'text-slate-100'
                    }`}
                  >
                    {h.a}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}