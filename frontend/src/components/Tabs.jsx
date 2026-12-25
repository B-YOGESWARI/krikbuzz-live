import { useRef } from 'react';

/** Accessible tabs: roving tabindex + arrow-key navigation. */
export default function Tabs({ tabs, active, onChange, label }) {
  const refs = useRef([]);
  const idx = tabs.findIndex((t) => t.id === active);

  const focusTab = (n) => {
    onChange(tabs[n].id);
    refs.current[n]?.focus();
  };
  const move = (d) => focusTab((idx + d + tabs.length) % tabs.length);

  return (
    <div
      role="tablist"
      aria-label={label}
      className="hide-scrollbar flex gap-1 overflow-x-auto rounded-2xl border border-white/10 bg-[#070d19]/90 p-1.5 shadow-lg shadow-black/20 backdrop-blur"
    >
      {tabs.map((t, i) => {
        const selected = t.id === active;
        return (
          <button
            key={t.id}
            ref={(el) => { refs.current[i] = el; }}
            role="tab"
            type="button"
            id={`tab-${t.id}`}
            aria-selected={selected}
            aria-controls={`panel-${t.id}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
              if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
              if (e.key === 'Home') { e.preventDefault(); focusTab(0); }
              if (e.key === 'End') { e.preventDefault(); focusTab(tabs.length - 1); }
            }}
            className={`flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition-all duration-200 ${
              selected
                ? 'bg-gradient-to-br from-emerald-400 to-emerald-500 text-slate-950 shadow-md shadow-emerald-500/25'
                : 'text-slate-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            {t.label}
            {t.badge ? (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                  selected ? 'bg-slate-950/20 text-slate-950' : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {t.badge > 99 ? '99+' : t.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({ id, active, children }) {
  return (
    <div
      role="tabpanel"
      id={`panel-${id}`}
      aria-labelledby={`tab-${id}`}
      hidden={id !== active}
      tabIndex={0}
      className="focus:outline-none"
    >
      {id === active ? <div className="animate-fade-in">{children}</div> : null}
    </div>
  );
}