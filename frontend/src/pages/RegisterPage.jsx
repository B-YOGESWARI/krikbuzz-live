import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { InlineError } from '../components/States.jsx';

export default function RegisterPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const pwShort = form.password.length > 0 && form.password.length < 8;

  async function onSubmit(e) {
    e.preventDefault();
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signup(form.name.trim(), form.email.trim(), form.password);
      navigate('/match/demo', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card card-pad">
      <h1 className="text-2xl font-bold">Join the stands</h1>
      <p className="mt-1 text-sm text-slate-400">Create a free fan account.</p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        <div>
          <label htmlFor="name" className="label">Display name</label>
          <input id="name" className="input" autoComplete="nickname" maxLength={50} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" type="email" className="input" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div>
          <label htmlFor="password" className="label">Password</label>
          <input id="password" type="password" className="input" autoComplete="new-password" minLength={8} required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} aria-invalid={pwShort} aria-describedby="pw-help" />
          <p id="pw-help" className={`mt-1 text-xs ${pwShort ? 'text-amber-300' : 'text-slate-500'}`}>At least 8 characters.</p>
        </div>
        <InlineError id="register-error">{error}</InlineError>
        <button type="submit" className="btn-primary w-full" disabled={busy || !form.name || !form.email || !form.password}>{busy ? 'Creating account...' : 'Create account'}</button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-400">Already have an account? <Link to="/login" className="font-semibold text-blue-400 underline">Log in</Link></p>
    </div>
  );
}
