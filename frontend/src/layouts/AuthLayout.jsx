import { Link, Outlet } from 'react-router-dom';

export default function AuthLayout() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <Link to="/" className="mb-6 flex items-center gap-2" aria-label="Krikbuzz Live home">
        <img src="/icon.svg" alt="" className="h-10 w-10" />
        <span className="font-display text-2xl font-extrabold">Krikbuzz <span className="text-pitch-400">Live</span></span>
      </Link>
      <main id="main" className="w-full max-w-md">
        <Outlet />
      </main>
    </div>
  );
}
