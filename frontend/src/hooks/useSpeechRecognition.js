import { useCallback, useEffect, useRef, useState } from 'react';

/** Voice input for "Ask the match" via the Web Speech API (bonus). */
export function useSpeechRecognition({ onResult, lang = 'en-IN' }) {
  const Rec = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
  const [listening, setListening] = useState(false);
  const [error, setError] = useState(null);
  const recRef = useRef(null);
  const cb = useRef(onResult);
  cb.current = onResult;

  useEffect(() => () => recRef.current?.abort(), []);

  const start = useCallback(() => {
    if (!Rec) return;
    setError(null);
    const rec = new Rec();
    rec.lang = lang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => cb.current?.(e.results[0][0].transcript);
    rec.onerror = (e) => setError(e.error === 'not-allowed' ? 'Microphone permission denied' : 'Could not hear that, try again');
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }, [Rec, lang]);

  const stop = useCallback(() => recRef.current?.stop(), []);
  return { supported: Boolean(Rec), listening, error, start, stop };
}
