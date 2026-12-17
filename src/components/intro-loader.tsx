import { useEffect, useState } from "react";

type Phase = "showing" | "leaving" | "gone";

// Full-screen opening screen inspired by the Arthaprakriya brand artwork.
// Plays on every page load/refresh and slides smoothly upward to reveal the site.
export function IntroLoader() {
  const [phase, setPhase] = useState<Phase>("showing");

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const holdDuration = prefersReducedMotion ? 450 : 1450;
    const unmountDuration = prefersReducedMotion ? 650 : 2300;

    const leaveTimer = window.setTimeout(() => setPhase("leaving"), holdDuration);
    const removeTimer = window.setTimeout(() => setPhase("gone"), unmountDuration);

    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(removeTimer);
    };
  }, []);

  if (phase === "gone") return null;

  return (
    <div
      className={`intro-loader ${phase === "leaving" ? "leaving" : ""}`}
      role="status"
      aria-live="polite"
      aria-label="Arthaprakriya Advisors LLP"
    >
      <div className="intro-backdrop" aria-hidden="true" />

      {/* Top-left sweeping navy & gold corner ribbons */}
      <svg
        className="intro-ribbon intro-ribbon-tl"
        viewBox="0 0 600 360"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="intro-navy-tl" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#04193d" />
            <stop offset="100%" stopColor="#0e3875" />
          </linearGradient>
          <linearGradient id="intro-gold-tl" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#d7a240" />
            <stop offset="55%" stopColor="#f2d282" />
            <stop offset="100%" stopColor="#d7a240" />
          </linearGradient>
        </defs>
        <path d="M0,0 L540,0 C390,115 245,215 0,295 Z" fill="#dce7f5" opacity="0.65" />
        <path d="M0,0 L355,0 C245,88 155,148 0,188 Z" fill="url(#intro-gold-tl)" />
        <path d="M0,0 L338,0 C235,82 145,140 0,176 Z" fill="url(#intro-navy-tl)" />
        <path d="M0,0 L230,0 C150,62 90,104 0,132 Z" fill="#07224f" opacity="0.72" />
      </svg>

      {/* Bottom-right sweeping navy & gold corner ribbons */}
      <svg
        className="intro-ribbon intro-ribbon-br"
        viewBox="0 0 600 360"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="intro-navy-br" x1="100%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#04193d" />
            <stop offset="100%" stopColor="#0e3875" />
          </linearGradient>
          <linearGradient id="intro-gold-br" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#d7a240" />
            <stop offset="55%" stopColor="#f2d282" />
            <stop offset="100%" stopColor="#d7a240" />
          </linearGradient>
        </defs>
        <path d="M600,360 L70,360 C235,245 380,150 600,82 Z" fill="#dce7f5" opacity="0.6" />
        <path d="M600,360 L195,360 C320,255 440,172 600,114 Z" fill="url(#intro-gold-br)" />
        <path d="M600,360 L218,360 C340,262 455,184 600,132 Z" fill="url(#intro-navy-br)" />
      </svg>

      <div className="intro-center">
        {/* Brand emblem: orbital gold ring, star, graduation cap, and open book */}
        <div className="intro-emblem" aria-hidden="true">
          <svg viewBox="0 0 180 150" fill="none">
            <defs>
              <linearGradient id="emblem-gold" x1="15%" y1="0%" x2="85%" y2="100%">
                <stop offset="0%" stopColor="#ecc972" />
                <stop offset="50%" stopColor="#d49e3a" />
                <stop offset="100%" stopColor="#f0cf7b" />
              </linearGradient>
              <linearGradient id="emblem-navy" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0d3572" />
                <stop offset="100%" stopColor="#061d46" />
              </linearGradient>
            </defs>

            {/* Circular gold arc */}
            <path
              d="M42 126 A 64 64 0 1 1 138 126"
              stroke="url(#emblem-gold)"
              strokeWidth="3.5"
              strokeLinecap="round"
              opacity="0.88"
            />
            {/* Top 4-point star */}
            <path
              d="M90 8 L93.5 19.5 L105 23 L93.5 26.5 L90 38 L86.5 26.5 L75 23 L86.5 19.5 Z"
              fill="url(#emblem-gold)"
            />

            {/* Graduation cap */}
            <path d="M90 48 L128 65 L90 82 L52 65 Z" fill="url(#emblem-navy)" />
            <path
              d="M67 74 V89 C67 96 77 101 90 101 C103 101 113 96 113 89 V74 L90 84 Z"
              fill="url(#emblem-navy)"
            />
            <path d="M90 65 L64 76 V91" stroke="#e6bc63" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="90" cy="65" r="2.6" fill="#f0cf7b" />
            <path d="M64 90 L60.5 101 H67.5 Z" fill="#e0b052" />

            {/* Open book pages */}
            <path
              d="M87 124 C74 109 53 102 31 102 L26 108 C47 109 69 116 87 129 Z"
              fill="url(#emblem-navy)"
            />
            <path
              d="M93 124 C106 109 127 102 149 102 L154 108 C133 109 111 116 93 129 Z"
              fill="url(#emblem-navy)"
            />
            <path
              d="M87 122 C75 104 56 95 36 93 L32 99 C51 101 70 109 87 124 Z"
              fill="url(#emblem-gold)"
            />
            <path
              d="M93 122 C105 104 124 95 144 93 L148 99 C129 101 110 109 93 124 Z"
              fill="url(#emblem-gold)"
            />
          </svg>
        </div>

        <h1 className="intro-wordmark">Arthaprakriya</h1>

        <div className="intro-subtitle-row">
          <span className="intro-rule" aria-hidden="true" />
          <span className="intro-entity">Advisors LLP</span>
          <span className="intro-rule" aria-hidden="true" />
        </div>

        <p className="intro-tagline">
          Your Trusted <strong>Education Partner</strong>
        </p>

        <p className="intro-pillars">
          <span>Expert Guidance</span>
          <span className="intro-dot" aria-hidden="true" />
          <span>Better Choices</span>
          <span className="intro-dot" aria-hidden="true" />
          <span>Brighter Future</span>
        </p>
      </div>
    </div>
  );
}
