import { ButterflyMark } from "@/components/butterfly-mark";

type BrandLockupProps = {
  compact?: boolean;
  onClick?: () => void;
};

export function BrandLockup({ compact = false, onClick }: BrandLockupProps) {
  return (
    <button
      type="button"
      className={`brand ${compact ? "compact" : ""}`}
      onClick={onClick}
      aria-label="Arthaprakriya Advisors LLP — Return to home"
    >
      <span className="brand-mark" aria-hidden="true">
        <ButterflyMark />
      </span>
      <span className="brand-text">
        <strong>Arthaprakriya</strong>
        <small>Advisors LLP</small>
      </span>
    </button>
  );
}
