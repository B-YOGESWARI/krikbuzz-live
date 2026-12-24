import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { InlineError } from '../components/States.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(form.email.trim(), form.password);
      navigate(location.state?.from || '/match/demo', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card card-pad">
      <h1 className="text-2xl font-bold">Welcome back</h1>
      <p className="mt-1 text-sm text-slate-400">Log in to predict overs, chat and climb the leaderboard.</p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" type="email" className="input" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} aria-invalid={Boolean(error)} aria-describedby={error ? 'login-error' : undefined} />
        </div>
        <div>
          <label htmlFor="password" className="label">Password</label>
          <input id="password" type="password" className="input" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} aria-invalid={Boolean(error)} aria-describedby={error ? 'login-error' : undefined} />
        </div>
        <InlineError id="login-error">{error}</InlineError>
        <button type="submit" className="btn-primary w-full" disabled={busy || !form.email || !form.password}>{busy ? 'Logging in...' : 'Log in'}</button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-400">New here? <Link to="/register" className="font-semibold text-blue-400 underline">Create an account</Link></p>
      <p className="mt-2 text-center text-sm"><Link to="/match/demo" className="text-slate-400 underline">Just watch the live match</Link></p>
    </div>
  );
}
