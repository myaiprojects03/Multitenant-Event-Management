"use client";

import { useEffect, useState } from "react";

const INTERVAL_MS = 2600;
const OUT_MS = 280;

/** Cycles through words with a short slide-and-fade; stays on the first word for reduced motion. */
export function RotatingWord({ words, srText }: { words: string[]; srText: string }) {
  const [i, setI] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let swap: ReturnType<typeof setTimeout>;
    const t = setInterval(() => {
      setLeaving(true);
      swap = setTimeout(() => {
        setI((n) => (n + 1) % words.length);
        setLeaving(false);
      }, OUT_MS);
    }, INTERVAL_MS);
    return () => {
      clearInterval(t);
      clearTimeout(swap);
    };
  }, [words.length]);

  return (
    <span className="rotating">
      <span className="sr-only">{srText}</span>
      <span key={i} className={`rotating-word${leaving ? " is-leaving" : ""}`} aria-hidden="true">
        {words[i]}
      </span>
    </span>
  );
}
