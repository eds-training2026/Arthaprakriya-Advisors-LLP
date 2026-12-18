import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { ButterflyMark } from "@/components/butterfly-mark";

type Phase = "showing" | "leaving" | "gone";

const BRAND_LETTERS = "Arthaprakriya".split("");

// Full-screen opening screen for Arthaprakriya Advisors LLP.
// Plays on every page load/refresh and slides smoothly upward to reveal the main site.
export function IntroLoader() {
  const [phase, setPhase] = useState<Phase>("showing");
  const [playCount, setPlayCount] = useState(0);
  const [hasPointer, setHasPointer] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const holdDuration = prefersReducedMotion ? 900 : 6200;
    const unmountDuration = prefersReducedMotion ? 1100 : 7050;

    const leaveTimer = window.setTimeout(() => setPhase("leaving"), holdDuration);
    const removeTimer = window.setTimeout(() => setPhase("gone"), unmountDuration);

    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(removeTimer);
    };
  }, [playCount]);

  if (phase === "gone") return null;

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const root = containerRef.current;
    if (!root) return;
    const rect = root.getBoundingClientRect();
    root.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    root.style.setProperty("--my", `${event.clientY - rect.top}px`);
    if (!hasPointer) setHasPointer(true);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tilt = tiltRef.current;
    const trigger = triggerRef.current;
    if (!tilt || !trigger) return;
    const bfRect = trigger.getBoundingClientRect();
    const cx = bfRect.left + bfRect.width / 2;
    const cy = bfRect.top + bfRect.height / 2;
    const dx = Math.max(
      -1,
      Math.min(1, (event.clientX - cx) / Math.max(window.innerWidth * 0.45, 1)),
    );
    const dy = Math.max(
      -1,
      Math.min(1, (event.clientY - cy) / Math.max(window.innerHeight * 0.45, 1)),
    );
    tilt.style.transform = `translate3d(${(dx * 5).toFixed(2)}px, ${(dy * 4).toFixed(2)}px, 0) rotate(${(dx * 11).toFixed(2)}deg)`;
  };

  const handlePointerLeave = () => {
    setHasPointer(false);
    if (tiltRef.current) tiltRef.current.style.transform = "";
  };

  const replayAnimation = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setPhase("showing");
    setPlayCount((count) => count + 1);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      replayAnimation();
    }
  };

  return (
    <div
      ref={containerRef}
      className={`intro-loader ${hasPointer ? "has-pointer" : ""} ${phase === "leaving" ? "leaving" : ""}`}
      role="status"
      aria-live="polite"
      aria-label="Arthaprakriya Advisors LLP"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className="intro-dot-field" aria-hidden="true" />

      <div className="intro-center" key={playCount}>
        <div className="bf-slot">
          <div className="bf-flight">
            <div className="bf-tilt" ref={tiltRef}>
              <button
                ref={triggerRef}
                type="button"
                className="bf-trigger"
                aria-label="Replay intro animation"
                onClick={replayAnimation}
                onKeyDown={handleKeyDown}
              >
                <ButterflyMark
                  leftWingClassName="bf-wing-left"
                  rightWingClassName="bf-wing-right"
                />
              </button>
            </div>
          </div>
        </div>

        <div className="intro-wordmark-mask">
          <h1 className="intro-wordmark" aria-label="Arthaprakriya">
            {BRAND_LETTERS.map((char, index) => (
              <span key={`${char}-${index}`} className="intro-letter" aria-hidden="true">
                {char}
              </span>
            ))}
          </h1>
        </div>

        <div className="intro-divider" aria-hidden="true" />

        <div className="intro-copy">
          <p className="intro-entity">Advisors LLP</p>
          <p className="intro-tagline">Clear guidance for choosing the right college and course.</p>
        </div>
      </div>
    </div>
  );
}
