"use client";

import { useRouter } from "next/navigation";

type Props = {
  /** Internal step change (Proof → Tutor, modal step, …). Wins over routing. */
  onBack?: () => void;
  /** Explicit destination, used when the previous route must keep context. */
  href?: string;
  /** Where to land when the browser has no safe in-app history entry. */
  fallbackHref?: string;
  label?: string;
  className?: string;
};

/**
 * The one back control used on every screen except the root Start hub.
 *
 * Order of preference:
 *  1. an internal step handler (no data is lost),
 *  2. an explicit href (used when the previous route needs the class/subject
 *     context carried in the query string),
 *  3. browser history, but only when the previous entry is same-origin,
 *  4. a safe fallback (the Start hub) so a deep link never dumps the student
 *     onto another website.
 */
export function BackButton({
  onBack,
  href,
  fallbackHref = "/",
  label = "Go to previous page",
  className = "",
}: Props) {
  const router = useRouter();

  const go = () => {
    if (onBack) {
      onBack();
      return;
    }

    if (href) {
      router.push(href);
      return;
    }

    let sameOriginReferrer = false;
    try {
      sameOriginReferrer =
        Boolean(document.referrer) &&
        new URL(document.referrer).origin === window.location.origin;
    } catch {
      sameOriginReferrer = false;
    }

    if (sameOriginReferrer && window.history.length > 1) {
      router.back();
      return;
    }

    router.push(fallbackHref);
  };

  return (
    <button
      type="button"
      onClick={go}
      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[13px] font-semibold text-slate-600 ring-1 ring-black/5 transition hover:bg-slate-50 sm:min-h-0 sm:px-3 sm:py-1.5 sm:text-xs ${className}`}
    >
      <span aria-hidden>←</span>
      {label}
    </button>
  );
}
