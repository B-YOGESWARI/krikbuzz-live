import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const linkCls = ({ isActive }) => `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-navy-700 text-white' : 'text-slate-300 hover:text-white'}`;

export default function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-30 border-b border-navy-700/80 bg-navy-950/85 backdrop-blur">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:rounded focus:bg-blue-600 focus:px-3 focus:py-1">Skip to content</a>
      <nav className="mx-auto flex max-w-7xl items-center gap-1 px-3 py-3 sm:gap-2 sm:px-4" aria-label="Main">
        <Link to="/" className="mr-2 flex items-center gap-2" aria-label="Krikbuzz Live home">
          <img src="/icon.svg" alt="" className="h-8 w-8" />
          <span className="whitespace-nowrap font-display text-lg font-extrabold tracking-tight sm:text-xl">Krikbuzz <span className="text-pitch-400">Live</span></span>
        </Link>
        <NavLink to="/" end className={(a) => `hidden sm:inline-flex ${linkCls(a)}`}>Matches</NavLink>
        <NavLink to="/match/demo" className={linkCls}>Live</NavLink>
        {isAdmin && <NavLink to="/admin" className={linkCls}>Admin</NavLink>}
        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <>
              <span className="hidden text-sm text-slate-300 sm:inline">Hi, <strong>{user.name}</strong>{isAdmin && <span className="ml-1 rounded bg-amber-500/20 px-1.5 text-[10px] font-bold uppercase text-amber-300">admin</span>}</span>
              <button type="button" className="btn-ghost whitespace-nowrap px-3 py-1.5" onClick={() => { logout(); navigate('/'); }}>Log out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-ghost whitespace-nowrap px-3 py-1.5">Log in</Link>
              <Link to="/register" className="btn-primary hidden px-3 py-1.5 sm:inline-flex">Sign up</Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
