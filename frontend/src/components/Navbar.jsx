import { useState, useEffect } from 'react';
import {
  Link,
  NavLink,
  useNavigate,
  useLocation,
} from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/* ==========================================================
   KRIKBUZZ LIVE
   Premium Responsive Navigation
   ========================================================== */

function Icon({ name, className = 'h-5 w-5' }) {
  const icons = {
    home: (
      <>
        <path d="m3 10 9-7 9 7" />
        <path d="M5 9v12h14V9" />
        <path d="M9 21v-8h6v8" />
      </>
    ),

    live: (
      <>
        <circle cx="12" cy="12" r="2" />
        <path d="M16 8a6 6 0 0 1 0 8" />
        <path d="M8 8a6 6 0 0 0 0 8" />
        <path d="M19 5a10 10 0 0 1 0 14" />
        <path d="M5 5a10 10 0 0 0 0 14" />
      </>
    ),

    admin: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),

    menu: (
      <>
        <path d="M4 6h16" />
        <path d="M4 12h16" />
        <path d="M4 18h16" />
      </>
    ),

    close: (
      <>
        <path d="m6 6 12 12" />
        <path d="M18 6 6 18" />
      </>
    ),

    logout: (
      <>
        <path d="M10 17l5-5-5-5" />
        <path d="M15 12H3" />
        <path d="M14 3h7v18h-7" />
      </>
    ),

    arrow: (
      <>
        <path d="M5 12h14" />
        <path d="m12 5 7 7-7 7" />
      </>
    ),
  };

  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  );
}

/* Navigation links */

const navLinkClass = ({ isActive }) =>
  [
    'relative inline-flex items-center gap-2',
    'rounded-xl px-4 py-2.5',
    'text-sm font-semibold',
    'transition-all duration-200',
    isActive
      ? 'bg-emerald-500/10 text-emerald-400'
      : 'text-slate-400 hover:bg-white/5 hover:text-white',
  ].join(' ');

/* Profile initials */

function getInitials(name = '') {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word.charAt(0))
      .join('')
      .toUpperCase() || 'F'
  );
}

export default function Navbar() {
  const { user, isAdmin, logout } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  const [menuOpen, setMenuOpen] = useState(false);

  /* Close mobile menu when the route changes */

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  /* Keyboard accessibility */

  useEffect(() => {
    if (!menuOpen) return;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        document.getElementById('mobile-menu-toggle')?.focus();
      }
    }

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  function handleLogout() {
    setMenuOpen(false);
    logout();
    navigate('/');
  }

  return (
    <header
      className="
        sticky top-0 z-30
        border-b border-white/10
        bg-[#070d19]/95
        shadow-lg shadow-black/20
        backdrop-blur-xl
      "
    >
      {/* Accessibility skip link */}

      <a
        href="#main"
        className="
          sr-only
          focus:not-sr-only
          focus:absolute
          focus:left-3 focus:top-3
          focus:z-50
          focus:rounded-lg
          focus:bg-emerald-500
          focus:px-4 focus:py-2
          focus:text-slate-950
        "
      >
        Skip to content
      </a>

      {/* Main navigation */}

      <nav
        aria-label="Main navigation"
        className="
          mx-auto flex h-[76px]
          max-w-7xl items-center
          gap-4 px-4 sm:px-6
        "
      >
        {/* Brand logo */}

        <Link
          to="/"
          aria-label="Krikbuzz Live home"
          className="group flex shrink-0 items-center gap-3"
        >
          <div
            className="
              relative flex h-10 w-10
              shrink-0 items-center justify-center
              rounded-xl
              border border-emerald-500/20
              bg-emerald-500/10
              transition-transform duration-200
              group-hover:scale-105
            "
          >
            <img
              src="/icon.svg"
              alt=""
              className="h-8 w-8"
            />
          </div>

          <div>
            <div
              className="
                whitespace-nowrap
                text-lg font-extrabold
                leading-tight tracking-tight
                text-white sm:text-xl
              "
            >
              Krikbuzz{' '}
              <span className="text-emerald-400">
                Live
              </span>
            </div>

            <span
              className="
                hidden text-[9px]
                font-semibold uppercase
                tracking-[0.15em]
                text-slate-500 sm:block
              "
            >
              The ultimate cricket experience
            </span>
          </div>
        </Link>

        {/* Desktop navigation */}

        <div
          className="
            ml-6 hidden items-center gap-1
            lg:flex
          "
        >
          <NavLink
            to="/"
            end
            className={navLinkClass}
          >
            <Icon name="home" />
            Matches
          </NavLink>

          <NavLink
            to="/match/demo"
            className={navLinkClass}
          >
            <Icon
              name="live"
              className="h-5 w-5 text-emerald-400"
            />

            Live scores

            <span
              className="live-dot"
              aria-hidden="true"
            />
          </NavLink>

          {isAdmin && (
            <NavLink
              to="/admin"
              className={navLinkClass}
            >
              <Icon name="admin" />
              Admin
            </NavLink>
          )}
        </div>

        {/* Right section */}

        <div className="ml-auto flex items-center gap-3">

          {/* Live match shortcut */}

          <Link
            to="/match/demo"
            className="
              hidden items-center gap-2
              rounded-full
              border border-red-500/20
              bg-red-500/10
              px-3 py-1.5
              text-xs font-bold
              text-red-400
              hover:bg-red-500/20
              xl:inline-flex
            "
          >
            <span
              className="relative flex h-2 w-2"
              aria-hidden="true"
            >
              <span
                className="
                  absolute inline-flex
                  h-full w-full
                  animate-ping rounded-full
                  bg-red-400 opacity-75
                "
              />

              <span
                className="
                  relative inline-flex
                  h-2 w-2 rounded-full
                  bg-red-500
                "
              />
            </span>

            LIVE MATCH
          </Link>

          {/* Profile / Authentication */}

          {user ? (
            <div className="hidden items-center gap-3 lg:flex">
              <div
                className="
                  flex items-center gap-3
                  border-l border-white/10
                  pl-4
                "
              >
                {/* Avatar */}

                <div
                  className="
                    flex h-10 w-10
                    shrink-0 items-center
                    justify-center rounded-full
                    border border-emerald-500/30
                    bg-gradient-to-br
                    from-emerald-500/20
                    to-blue-500/20
                    text-sm font-bold
                    text-emerald-300
                  "
                  aria-hidden="true"
                >
                  {getInitials(user.name)}
                </div>

                {/* Profile name */}

                <div className="max-w-[120px]">
                  <p className="truncate text-sm font-semibold text-white">
                    {user.name}
                  </p>

                  <p className="text-[11px] text-slate-400">
                    {isAdmin ? (
                      <span className="font-semibold text-amber-400">
                        Administrator
                      </span>
                    ) : (
                      'Cricket fan'
                    )}
                  </p>
                </div>
              </div>

              {/* Logout */}

              <button
                type="button"
                onClick={handleLogout}
                className="btn-ghost"
                aria-label="Log out"
              >
                <Icon name="logout" />
                <span className="hidden xl:inline">
                  Logout
                </span>
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 lg:flex">
              <Link
                to="/login"
                className="btn-ghost"
              >
                Sign in
              </Link>

              <Link
                to="/register"
                className="btn-primary"
              >
                Join now
                <Icon name="arrow" className="h-4 w-4" />
              </Link>
            </div>
          )}

          {/* Mobile menu toggle */}

          <button
            id="mobile-menu-toggle"
            type="button"
            className="btn-icon lg:hidden"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={
              menuOpen
                ? 'Close navigation menu'
                : 'Open navigation menu'
            }
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
          >
            <Icon
              name={menuOpen ? 'close' : 'menu'}
            />
          </button>
        </div>
      </nav>

      {/* Mobile navigation */}

      <div
        id="mobile-navigation"
        hidden={!menuOpen}
        className="
          border-t border-white/10
          bg-[#0b1220]
          px-4 py-4
          lg:hidden
        "
      >
        <div className="animate-fade-in">

          {/* Mobile profile */}

          {user && (
            <div
              className="
                mb-4 flex items-center gap-3
                rounded-xl
                border border-white/10
                bg-white/5 p-3
              "
            >
              <div
                className="
                  flex h-11 w-11
                  shrink-0 items-center
                  justify-center rounded-full
                  bg-emerald-500/15
                  font-bold text-emerald-400
                "
                aria-hidden="true"
              >
                {getInitials(user.name)}
              </div>

              <div className="min-w-0">
                <p className="truncate font-semibold text-white">
                  {user.name}
                </p>

                <p
                  className={`text-xs ${
                    isAdmin
                      ? 'text-amber-400'
                      : 'text-slate-400'
                  }`}
                >
                  {isAdmin
                    ? 'Administrator'
                    : 'Cricket fan'}
                </p>
              </div>
            </div>
          )}

          {/* Mobile navigation links */}

          <nav
            aria-label="Mobile navigation"
            className="flex flex-col gap-2"
          >
            <NavLink
              to="/"
              end
              className={navLinkClass}
              onClick={() => setMenuOpen(false)}
            >
              <Icon name="home" />
              Matches
            </NavLink>

            <NavLink
              to="/match/demo"
              className={navLinkClass}
              onClick={() => setMenuOpen(false)}
            >
              <Icon name="live" />
              Live scores

              <span
                className="ml-auto live-dot"
                aria-hidden="true"
              />
            </NavLink>

            {isAdmin && (
              <NavLink
                to="/admin"
                className={navLinkClass}
                onClick={() => setMenuOpen(false)}
              >
                <Icon name="admin" />
                Admin dashboard
              </NavLink>
            )}
          </nav>

          {/* Mobile authentication actions */}

          <div className="mt-4 border-t border-white/10 pt-4">
            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="btn-ghost w-full"
              >
                <Icon name="logout" />
                Log out
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="btn-ghost"
                >
                  Sign in
                </Link>

                <Link
                  to="/register"
                  onClick={() => setMenuOpen(false)}
                  className="btn-primary"
                >
                  Join now
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}