import { useState } from 'react';
import { api } from '../services/api.js';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition.js';
import { InlineError } from './States.jsx';

const SUGGESTIONS = ['Who is the top scorer?', "What's the score?", 'Who has the most wickets?', 'How many sixes so far?', 'What do they need to win?', 'Who is batting?'];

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
      setHistory((h) => [{ q: text, a: r.answer, source: r.source, id: Date.now() }, ...h].slice(0, 10));
      setQuestion('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const voice = useSpeechRecognition({ onResult: (t) => { setQuestion(t); ask(t); } });

  return (
    <section className="card card-pad" aria-labelledby="ask-h">
      <h2 id="ask-h" className="section-title">Ask the match</h2>
      <p className="mt-1 text-xs text-slate-400">Answers come only from this match's live data. If the data can't answer, it says so.</p>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(); }}>
        <label htmlFor="ask-input" className="sr-only">Your question</label>
        <input id="ask-input" className="input" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="e.g. Who is the top scorer?" maxLength={300} autoComplete="off" />
        {voice.supported && (
          <button type="button" className={`btn-ghost shrink-0 ${voice.listening ? 'border-red-500 text-red-300' : ''}`} onClick={voice.listening ? voice.stop : voice.start} aria-pressed={voice.listening} aria-label={voice.listening ? 'Stop listening' : 'Ask by voice'}>
            <span aria-hidden="true">🎤</span>
          </button>
        )}
        <button type="submit" className="btn-primary shrink-0" disabled={busy || question.trim().length < 2}>{busy ? '...' : 'Ask'}</button>
      </form>
      <InlineError>{error || voice.error}</InlineError>
      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button key={s} type="button" className="rounded-full border border-navy-500 px-3 py-1 text-xs text-slate-300 hover:bg-navy-700" onClick={() => ask(s)} disabled={busy}>{s}</button>
        ))}
      </div>
      <ol className="mt-4 space-y-3" aria-live="polite">
        {history.map((h) => (
          <li key={h.id} className="animate-slidein rounded-xl bg-navy-900/70 p-3 text-sm">
            <p className="font-medium text-slate-300">Q: {h.q}</p>
            <p className={`mt-1 ${h.source === 'refusal' ? 'text-amber-200' : 'text-slate-100'}`}>{h.a}</p>
            <p className="mt-1 text-[10px] uppercase tracking-wider text-slate-500">{h.source === 'data' ? 'From match data' : h.source === 'ai' ? 'AI, checked against match data' : "Can't answer from the data"}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
