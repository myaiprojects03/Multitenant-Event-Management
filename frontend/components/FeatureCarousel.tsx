"use client";

import { Check, ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

export interface FeatureSlide {
  icon: LucideIcon;
  title: string;
  body: string;
  points: string[];
}

const AUTOPLAY_MS = 3000;

/** One feature per slide; arrows, dots, keyboard and a gentle autoplay that pauses on hover or focus. */
export function FeatureCarousel({ slides }: { slides: FeatureSlide[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const n = slides.length;

  const go = useCallback((i: number) => setIndex(((i % n) + n) % n), [n]);
  const prev = useCallback(() => setIndex((i) => (i - 1 + n) % n), [n]);
  const next = useCallback(() => setIndex((i) => (i + 1) % n), [n]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  // restarts on every slide change, so a manual click gets a full interval before the next move
  useEffect(() => {
    if (paused || reduced) return;
    const t = setTimeout(next, AUTOPLAY_MS);
    return () => clearTimeout(t);
  }, [index, paused, reduced, next]);

  return (
    <div
      ref={root}
      className="carousel"
      data-playing={!paused && !reduced}
      style={{ ["--autoplay" as string]: `${AUTOPLAY_MS}ms` }}
      role="region"
      aria-roledescription="carousel"
      aria-label="Platform features"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!root.current?.contains(e.relatedTarget as Node)) setPaused(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") prev();
        if (e.key === "ArrowRight") next();
      }}
    >
      <div className="carousel-viewport">
        <div className="carousel-track" style={{ transform: `translateX(-${index * 100}%)` }}>
          {slides.map((s, i) => {
            const Icon = s.icon;
            return (
              <div
                key={s.title}
                className="carousel-slide"
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${n}: ${s.title}`}
                aria-hidden={i !== index}
              >
                <div className="slide-main">
                  <div className="slide-top">
                    <span className="slide-icon">
                      <Icon size={21} strokeWidth={1.9} />
                    </span>
                    <span className="slide-count">
                      {String(i + 1).padStart(2, "0")} <span>/ {String(n).padStart(2, "0")}</span>
                    </span>
                  </div>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </div>
                <ul className="slide-points">
                  {s.points.map((pt) => (
                    <li key={pt}>
                      <span className="slide-check">
                        <Check size={14} strokeWidth={2.5} />
                      </span>
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      <div className="carousel-controls">
        <div className="carousel-dots" role="tablist" aria-label="Choose a feature">
          {slides.map((s, i) => (
            <button
              key={s.title}
              role="tab"
              aria-selected={i === index}
              aria-label={s.title}
              className="carousel-dot"
              onClick={() => go(i)}
              tabIndex={i === index ? 0 : -1}
            >
              <span className="carousel-bar">
                <span className="carousel-fill" />
              </span>
              <span className="carousel-dot-label">{s.title}</span>
            </button>
          ))}
        </div>
        <div className="carousel-arrows">
          <button className="carousel-arrow" onClick={prev} aria-label="Previous feature">
            <ChevronLeft size={18} />
          </button>
          <button className="carousel-arrow" onClick={next} aria-label="Next feature">
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
