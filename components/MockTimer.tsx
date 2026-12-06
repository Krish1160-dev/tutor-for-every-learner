"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Live countdown for a timed NEET mini-mock. When it reaches 0:00 it calls
 * `onExpire` exactly once; the page then auto-skips the remaining questions.
 */
export function MockTimer({
  deadline,
  total,
  answered,
  onExpire,
}: {
  deadline: number;
  total: number;
  answered: number;
  onExpire: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const fired = useRef(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (fired.current) return;
    if (deadline - now <= 0) {
      fired.current = true;
      onExpire();
    }
  }, [deadline, now, onExpire]);

  const remaining = Math.max(0, deadline - now);
  const mins = Math.floor(remaining / 60000);
  const secs = Math.floor((remaining % 60000) / 1000);
  const urgent = remaining <= 60000;
  const pct = total > 0 ? Math.round((answered / total) * 100) : 0;

  return (
    <div
      className={`rounded-2xl px-3 py-2 ring-1 ${
        urgent ? "bg-rose-50 ring-rose-200" : "bg-white ring-black/5"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
          ⏱ Timed mini-mock
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-extrabold tabular-nums ${
            urgent ? "bg-rose-600 text-white" : "bg-ink text-white"
          }`}
        >
          {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all ${
            urgent ? "bg-rose-500" : "bg-brand-500"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-1 text-[10px] text-slate-400">
        {answered} of {total} answered · auto-submits at 0:00
      </p>
    </div>
  );
}
