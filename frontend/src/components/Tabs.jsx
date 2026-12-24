import { useRef } from 'react';

/** Accessible tabs: roving tabindex + arrow-key navigation. */
export default function Tabs({ tabs, active, onChange, label }) {
  const refs = useRef([]);
  const idx = tabs.findIndex((t) => t.id === active);
  const move = (d) => {
    const n = (idx + d + tabs.length) % tabs.length;
    onChange(tabs[n].id);
    refs.current[n]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto rounded-2xl border border-navy-600/60 bg-navy-900/80 p-1">
      {tabs.map((t, i) => (
        <button
          key={t.id}
          ref={(el) => { refs.current[i] = el; }}
          role="tab"
          type="button"
          id={`tab-${t.id}`}
          aria-selected={t.id === active}
          aria-controls={`panel-${t.id}`}
          tabIndex={t.id === active ? 0 : -1}
          onClick={() => onChange(t.id)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
            if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
            if (e.key === 'Home') { e.preventDefault(); onChange(tabs[0].id); refs.current[0]?.focus(); }
            if (e.key === 'End') { e.preventDefault(); onChange(tabs[tabs.length - 1].id); refs.current[tabs.length - 1]?.focus(); }
          }}
          className={`flex-1 whitespace-nowrap rounded-xl px-2.5 py-2 text-sm font-semibold sm:px-3 transition ${t.id === active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-navy-700'}`}
        >
          {t.label}
          {t.badge ? <span className="ml-1.5 rounded-full bg-white/20 px-1.5 text-[10px]">{t.badge}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function TabPanel({ id, active, children }) {
  return (
    <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} hidden={id !== active} tabIndex={0} className="focus:outline-none">
      {id === active ? children : null}
    </div>
  );
}
