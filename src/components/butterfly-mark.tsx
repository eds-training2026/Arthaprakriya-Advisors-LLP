type ButterflyMarkProps = {
  className?: string;
  leftWingClassName?: string;
  rightWingClassName?: string;
};

export function ButterflyMark({
  className,
  leftWingClassName,
  rightWingClassName,
}: ButterflyMarkProps) {
  return (
    <svg className={className} viewBox="0 0 100 100" fill="none" aria-hidden="true">
      <g transform="translate(50 52)">
        <g className={leftWingClassName}>
          <path
            d="M -2 -5 C -6 -26, -28 -38, -38 -28 C -46 -20, -40 0, -21 1 C -11 1.5, -5 0, -2 -2 Z"
            fill="#1d3a2e"
          />
          <path
            d="M -2 1 C -8 2, -26 4, -30 16 C -33 26, -22 32, -12 25 C -6 20, -3 12, -2 5 Z"
            fill="#1d3a2e"
          />
        </g>
        <g className={rightWingClassName}>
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
  );
}
