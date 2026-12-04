"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Link from "next/link";
import Button from "@/components/ui/Button";
import SectionHeading from "@/components/ui/SectionHeading";
import { useMotionDisabled } from "@/components/AccessibilityPanel/AccessibilityContext";
import type { PublicFeedbackItem } from "@/lib/publicFeedback";

export type { PublicFeedbackItem };

const PREVIEW_LENGTH = 150;
const AUTO_SCROLL_PX_PER_FRAME = 0.35;
const RESUME_DELAY_MS = 4200;

function previewText(message: string): string {
  const normalized = message.replace(/\s+/g, " ").trim();
  if (normalized.length <= PREVIEW_LENGTH) return normalized;
  const clipped = normalized.slice(0, PREVIEW_LENGTH);
  const lastSpace = clipped.lastIndexOf(" ");
  return `${(lastSpace > 80 ? clipped.slice(0, lastSpace) : clipped).trim()}…`;
}

function StarDisplay({ rating }: { rating: number }) {
  return (
    <div
      className="flex items-center gap-0.5 text-peach"
      aria-label={`${rating} out of 5 stars`}
    >
      {Array.from({ length: 5 }, (_, index) => {
        const filled = index < rating;
        return (
          <svg
            key={index}
            viewBox="0 0 24 24"
            className="h-3.5 w-3.5"
            aria-hidden="true"
            fill={filled ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <path d="m12 3 2.7 5.6 6.2.8-4.5 4.3 1.2 6.1L12 17.8 6.4 19.8l1.2-6.1L3.1 9.4l6.2-.8L12 3z" />
          </svg>
        );
      })}
    </div>
  );
}

function QuoteMark({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 28"
      className={`h-7 w-8 text-teal/35 ${className}`}
      aria-hidden="true"
      fill="currentColor"
    >
      <path d="M0 28V16.4C0 8.2 4.3 2.6 12.9 0l1.6 3.1C9.4 5.1 6.8 8.4 6.5 14H13v14H0Zm18 0V16.4C18 8.2 22.3 2.6 30.9 0L32.5 3.1C27.4 5.1 24.8 8.4 24.5 14H31v14H18Z" />
    </svg>
  );
}

function FeedbackCard({
  item,
  onOpen,
  tabIndex,
}: {
  item: PublicFeedbackItem;
  onOpen: (item: PublicFeedbackItem) => void;
  tabIndex?: number;
}) {
  const preview = previewText(item.message);
  const isTruncated = preview !== item.message.trim().replace(/\s+/g, " ");

  return (
    <article
      role="button"
      tabIndex={tabIndex ?? 0}
      aria-label={`Read full feedback from ${item.author}`}
      onClick={() => onOpen(item)}
      onKeyDown={(event: ReactKeyboardEvent<HTMLElement>) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen(item);
        }
      }}
      className="feedback-showcase-card glow-card group flex h-full min-h-[18.75rem] cursor-pointer flex-col rounded-soft border border-teal/20 bg-frost/70 p-5 shadow-soft backdrop-blur-xl outline-none transition duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal sm:min-h-[19.5rem] sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <QuoteMark />
        {item.rating != null && <StarDisplay rating={item.rating} />}
      </div>

      <blockquote className="mt-4 flex-1">
        <p className="line-clamp-5 text-sm leading-relaxed text-ink-soft sm:text-[0.95rem]">
          “{preview}”
        </p>
      </blockquote>

      <div className="mt-5 flex items-center gap-3 border-t border-teal/10 pt-4">
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-teal/20 bg-sage/70 font-heading text-xs font-semibold tracking-wide text-teal-dark"
          aria-hidden="true"
        >
          {item.initials}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink" title={item.author}>
            {item.author}
          </p>
          <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-teal-dark transition group-hover:gap-1.5">
            {isTruncated ? "Read full feedback" : "View feedback"}
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M3 8h10M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </div>
      </div>
    </article>
  );
}

function FeedbackDetail({
  item,
  onClose,
  titleId,
}: {
  item: PublicFeedbackItem;
  onClose: () => void;
  titleId: string;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6" role="presentation">
      <button
        type="button"
        className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
        aria-label="Close feedback details"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="feedback-detail-sheet relative z-10 flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-t-[1.75rem] border border-teal/20 bg-frost shadow-lift sm:max-h-[82vh] sm:rounded-soft"
      >
        <div className="flex items-start justify-between gap-4 border-b border-teal/10 px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-teal/20 bg-sage/80 font-heading text-xs font-semibold tracking-wide text-teal-dark"
              aria-hidden="true"
            >
              {item.initials}
            </span>
            <div className="min-w-0">
              <h3 id={titleId} className="break-words font-heading text-xl font-semibold text-ink">
                {item.author}
              </h3>
              {item.rating != null && (
                <div className="mt-1">
                  <StarDisplay rating={item.rating} />
                </div>
              )}
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="glow-interactive grid h-11 w-11 shrink-0 place-items-center rounded-full border border-ink/10 bg-sage/50 text-ink"
            aria-label="Close"
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 5l10 10M15 5 5 15" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-5 sm:px-6 sm:py-6">
          <QuoteMark className="mb-3" />
          <p className="whitespace-pre-wrap text-[0.95rem] leading-relaxed text-ink-soft">
            {item.message}
          </p>
        </div>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="feedback-showcase-slide shrink-0">
      <div className="flex min-h-[17.5rem] flex-col rounded-soft border border-teal/10 bg-frost/50 p-5 shadow-soft">
        <div className="h-7 w-8 animate-pulse rounded bg-sage/80" />
        <div className="mt-5 space-y-2">
          <div className="h-3 w-full animate-pulse rounded bg-sage/70" />
          <div className="h-3 w-[92%] animate-pulse rounded bg-sage/70" />
          <div className="h-3 w-[78%] animate-pulse rounded bg-sage/70" />
        </div>
        <div className="mt-auto flex items-center gap-3 border-t border-teal/10 pt-4">
          <div className="h-10 w-10 animate-pulse rounded-full bg-sage/80" />
          <div className="h-3 w-24 animate-pulse rounded bg-sage/70" />
        </div>
      </div>
    </div>
  );
}

interface FeedbackShowcaseProps {
  /** Server-fetched items so the section works on direct visits and refresh. */
  initialItems?: PublicFeedbackItem[];
  /** When false, hides the Share Your Experience CTA (use on /feedback). */
  showShareCta?: boolean;
  /** Extra classes for the outer section. */
  className?: string;
  /** Heading element id for accessibility. */
  headingId?: string;
}

export default function FeedbackShowcase({
  initialItems,
  showShareCta = true,
  className = "",
  headingId = "shared-experiences-heading",
}: FeedbackShowcaseProps) {
  const motionOff = useMotionDisabled();
  const titleId = useId();
  const trackRef = useRef<HTMLDivElement>(null);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);
  const scrollDirectionRef = useRef<1 | -1>(1);
  const hasServerItems = Array.isArray(initialItems);
  const [items, setItems] = useState<PublicFeedbackItem[] | null>(
    hasServerItems ? initialItems : null
  );
  const [selected, setSelected] = useState<PublicFeedbackItem | null>(null);
  const [autoPlay, setAutoPlay] = useState(true);
  const [paused, setPaused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (hasServerItems) {
      setItems(initialItems ?? []);
      return;
    }

    let alive = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    fetch("/api/testimonials", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return { items: [] as PublicFeedbackItem[] };
        const contentType = response.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) {
          return { items: [] as PublicFeedbackItem[] };
        }
        return (await response.json()) as { items?: PublicFeedbackItem[] };
      })
      .then((payload) => {
        if (!alive) return;
        setItems(payload.items ?? []);
      })
      .catch(() => {
        if (!alive) return;
        setItems([]);
      })
      .finally(() => clearTimeout(timeout));

    return () => {
      alive = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [hasServerItems, initialItems]);

  const clearResumeTimer = () => {
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
  };

  const pauseTemporarily = useCallback(() => {
    setPaused(true);
    clearResumeTimer();
    resumeTimerRef.current = setTimeout(() => {
      setPaused(false);
    }, RESUME_DELAY_MS);
  }, []);

  const scrollByCard = useCallback(
    (direction: 1 | -1) => {
      const track = trackRef.current;
      if (!track) return;
      const card = track.querySelector<HTMLElement>(".feedback-showcase-slide");
      const amount = card ? card.offsetWidth + 16 : track.clientWidth * 0.85;
      track.scrollBy({ left: amount * direction, behavior: motionOff ? "auto" : "smooth" });
      pauseTemporarily();
    },
    [motionOff, pauseTemporarily]
  );

  const updateActiveIndex = useCallback(() => {
    const track = trackRef.current;
    if (!track || !items?.length) return;
    const card = track.querySelector<HTMLElement>(".feedback-showcase-slide");
    if (!card) return;
    const stride = card.offsetWidth + 16;
    const index = Math.round(track.scrollLeft / stride);
    setActiveIndex(Math.max(0, Math.min(items.length - 1, index)));
  }, [items]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const onScroll = () => updateActiveIndex();
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => track.removeEventListener("scroll", onScroll);
  }, [updateActiveIndex, items]);

  useEffect(() => {
    const shouldAnimate =
      autoPlay &&
      !paused &&
      !selected &&
      !motionOff &&
      (items?.length ?? 0) >= 3;

    if (!shouldAnimate) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      return;
    }

    const step = () => {
      const track = trackRef.current;
      if (!track) return;
      const maxScroll = track.scrollWidth - track.clientWidth;
      if (maxScroll <= 4) return;

      const next = track.scrollLeft + AUTO_SCROLL_PX_PER_FRAME * scrollDirectionRef.current;
      if (next >= maxScroll - 0.5) {
        scrollDirectionRef.current = -1;
        track.scrollLeft = maxScroll;
      } else if (next <= 0.5) {
        scrollDirectionRef.current = 1;
        track.scrollLeft = 0;
      } else {
        track.scrollLeft = next;
      }
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [autoPlay, paused, selected, motionOff, items]);

  useEffect(() => () => clearResumeTimer(), []);

  const onPointerDown = (_event: ReactPointerEvent) => {
    pauseTemporarily();
  };

  if (items === null) {
    return (
      <section
        className={`relative overflow-hidden py-16 sm:py-20 ${className}`}
        aria-labelledby={headingId}
        aria-busy="true"
      >
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-sage/35 via-ivory to-sky/40" aria-hidden="true" />
        <div className="relative mx-auto w-[min(1120px,calc(100%-2rem))]">
          <SectionHeading
            eyebrow="Shared Experiences"
            heading="Words of Trust & Appreciation"
            description="Perspectives shared by those who have been part of my professional journey."
            id={headingId}
          />
          <div className="feedback-showcase-track mt-10 flex gap-4 overflow-hidden">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return null;
  }

  const enableCarousel = items.length >= 2;
  const single = items.length === 1;

  return (
    <section
      className={`relative overflow-hidden py-16 sm:py-20 ${className}`}
      aria-labelledby={headingId}
    >
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-sage/40 via-ivory to-sky/35"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -left-24 top-10 h-64 w-64 rounded-full bg-teal/10 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-16 bottom-0 h-56 w-56 rounded-full bg-peach/20 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative mx-auto w-[min(1120px,calc(100%-2rem))]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            eyebrow="Shared Experiences"
            heading="Words of Trust & Appreciation"
            description="Perspectives shared by those who have been part of my professional journey."
            id={headingId}
          />

          {enableCarousel && (
            <div className="flex items-center gap-2 self-start lg:self-auto">
              <button
                type="button"
                className="glow-interactive grid h-11 w-11 place-items-center rounded-full border border-teal/20 bg-frost/80 text-teal-dark shadow-soft"
                aria-label="Previous feedback"
                onClick={() => scrollByCard(-1)}
              >
                <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M10 3 5 8l5 5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <button
                type="button"
                className="glow-interactive grid h-11 w-11 place-items-center rounded-full border border-teal/20 bg-frost/80 text-teal-dark shadow-soft"
                aria-label="Next feedback"
                onClick={() => scrollByCard(1)}
              >
                <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="m6 3 5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              {!motionOff && items.length >= 3 && (
                <button
                  type="button"
                  className="glow-interactive inline-flex h-11 items-center gap-2 rounded-full border border-teal/20 bg-frost/80 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-teal-dark shadow-soft"
                  aria-pressed={autoPlay && !paused}
                  aria-label={autoPlay ? "Pause automatic scrolling" : "Play automatic scrolling"}
                  onClick={() => {
                    setAutoPlay((value) => !value);
                    setPaused(false);
                  }}
                >
                  {autoPlay ? "Pause" : "Play"}
                </button>
              )}
            </div>
          )}
        </div>

        <div
          className={`mt-10 ${single ? "mx-auto max-w-xl" : ""}`}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => {
            if (!selected) setPaused(false);
          }}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node)) {
              if (!selected) setPaused(false);
            }
          }}
        >
          <div
            ref={trackRef}
            className={`feedback-showcase-track flex gap-4 ${
              single
                ? "feedback-showcase-track--single justify-center overflow-visible"
                : "overflow-x-auto overscroll-x-contain pb-2"
            }`}
            onPointerDown={onPointerDown}
            onTouchStart={pauseTemporarily}
            tabIndex={enableCarousel ? 0 : undefined}
            role={enableCarousel ? "region" : undefined}
            aria-roledescription={enableCarousel ? "carousel" : undefined}
            aria-label={enableCarousel ? "Shared feedback" : undefined}
          >
            {items.map((item) => (
              <div
                key={item.id}
                className={`feedback-showcase-slide ${single ? "feedback-showcase-slide--single shrink-0" : "shrink-0"}`}
              >
                <FeedbackCard item={item} onOpen={setSelected} />
              </div>
            ))}
          </div>

          {enableCarousel && items.length > 1 && (
            <div className="mt-5 flex justify-center gap-2 sm:hidden" aria-label="Feedback pages">
              {items.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Go to feedback ${index + 1}`}
                  aria-current={index === activeIndex ? "true" : undefined}
                  className={`h-2.5 rounded-full transition ${
                    index === activeIndex ? "w-6 bg-teal" : "w-2.5 bg-teal/25"
                  }`}
                  onClick={() => {
                    const track = trackRef.current;
                    const card = track?.querySelectorAll<HTMLElement>(".feedback-showcase-slide")[index];
                    card?.scrollIntoView({ inline: "start", block: "nearest", behavior: motionOff ? "auto" : "smooth" });
                    pauseTemporarily();
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {showShareCta && (
          <div className="mt-10 text-center">
            <p className="text-sm text-ink-muted">
              Your perspective helps this practice continue with care and clarity.
            </p>
            <Button href="/feedback" variant="secondary" className="mt-4">
              Share Your Experience
            </Button>
            <p className="mt-3 text-xs text-ink-muted">
              Or{" "}
              <Link href="/contact" className="font-semibold text-teal-dark underline-offset-2 hover:underline">
                send an enquiry
              </Link>
              .
            </p>
          </div>
        )}
      </div>

      {selected && (
        <FeedbackDetail
          item={selected}
          titleId={titleId}
          onClose={() => {
            setSelected(null);
            setPaused(false);
          }}
        />
      )}
    </section>
  );
}
