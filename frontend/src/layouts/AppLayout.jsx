import { Outlet } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';

export default function AppLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar />
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 sm:px-4 sm:py-6">
        <Outlet />
      </main>
      <footer className="border-t border-navy-800 py-4 text-center text-xs text-slate-500">
        Krikbuzz Live · simulated match data with fictional players · AI answers are grounded in stored match data
      </footer>
    </div>
  );
}
