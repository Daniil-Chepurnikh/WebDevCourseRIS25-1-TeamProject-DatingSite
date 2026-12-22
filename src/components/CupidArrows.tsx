interface CupidArrowsProps {
  remaining: number;
  limit?: number;
}

interface CupidArrowIconProps {
  size?: number;
}

const ARROW_GEOMETRY = (
  <g transform="rotate(45 12 12)">
    <path
      d="M12 2.8C13.6 4.6 15.8 5.8 15.8 7.5C15.8 8.7 14.3 9.4 13.1 8.7C12.6 8.4 12.2 8 12 7.6C11.8 8 11.4 8.4 10.9 8.7C9.7 9.4 8.2 8.7 8.2 7.5C8.2 5.8 10.4 4.6 12 2.8Z"
      fill="currentColor"
    />
    <line
      x1="12"
      y1="7.8"
      x2="12"
      y2="20.4"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M9.3 18.2L12 15.8L14.7 18.2M9.3 20.6L12 18.2L14.7 20.6"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </g>
);

export function CupidArrowIcon({ size = 24 }: CupidArrowIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {ARROW_GEOMETRY}
    </svg>
  );
}

export function CupidArrows({ remaining, limit = 3 }: CupidArrowsProps) {
  const active = Math.max(0, Math.min(limit, remaining));
  const label = `Стрелы купидона: ${active} из ${limit}`;

  return (
    <div className="cupid-arrows" role="img" aria-label={label} title={label}>
      {Array.from({ length: limit }, (_, index) => index + 1).map((slot) => (
        <svg
          key={`arrow-${slot}`}
          className={`cupid-arrow${slot <= active ? " is-active" : ""}`}
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          {ARROW_GEOMETRY}
        </svg>
      ))}
    </div>
  );
}
