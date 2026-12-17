import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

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
                <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
                  <g transform="translate(50 52)">
                    <g className="bf-wing-left">
                      <path
                        d="M -2 -5 C -6 -26, -28 -38, -38 -28 C -46 -20, -40 0, -21 1 C -11 1.5, -5 0, -2 -2 Z"
                        fill="#1d3a2e"
                      />
                      <path
                        d="M -2 1 C -8 2, -26 4, -30 16 C -33 26, -22 32, -12 25 C -6 20, -3 12, -2 5 Z"
                        fill="#1d3a2e"
                      />
                    </g>
                    <g className="bf-wing-right">
                      <path
                        d="M 2 -5 C 6 -26, 28 -38, 38 -28 C 46 -20, 40 0, 21 1 C 11 1.5, 5 0, 2 -2 Z"
                        fill="#b08d45"
                      />
                      <path
                        d="M 2 1 C 8 2, 26 4, 30 16 C 33 26, 22 32, 12 25 C 6 20, 3 12, 2 5 Z"
                        fill="#b08d45"
                      />
                    </g>
                  </g>

                  <path
                    d="M50 38 C51.8 38 52.2 43 51.9 50 C51.6 59 50.8 68 50 69 C49.2 68 48.4 59 48.1 50 C47.8 43 48.2 38 50 38 Z"
                    fill="#1d3a2e"
                  />
                  <circle cx="50" cy="36.5" r="2.2" fill="#1d3a2e" />
                  <path
                    d="M49 35.5 C46.5 29.5, 42.5 25.5, 38.5 23.5"
                    stroke="#1d3a2e"
                    strokeWidth="1.35"
                    strokeLinecap="round"
                  />
                  <path
                    d="M51 35.5 C53.5 29.5, 57.5 25.5, 61.5 23.5"
                    stroke="#1d3a2e"
                    strokeWidth="1.35"
                    strokeLinecap="round"
                  />
                  <circle cx="38.5" cy="23.5" r="1.2" fill="#1d3a2e" />
                  <circle cx="61.5" cy="23.5" r="1.2" fill="#1d3a2e" />
                </svg>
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
