import { useId } from "react";
import { Link } from "react-router-dom";

export function Logo() {
  const uid = useId();
  const heartFillId = `${uid}-heart-fill`;
  const heartLightId = `${uid}-heart-light`;
  const heartGlowId = `${uid}-heart-glow`;
  const heartClipId = `${uid}-heart-clip`;

  return (
    <Link to="/" className="logo">
      <span className="logo-mark" aria-hidden="true">
        <svg
          className="logo-svg"
          viewBox="3 4 42 39"
          fill="none"
          shapeRendering="geometricPrecision"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={heartFillId}
              x1="12"
              y1="8"
              x2="36"
              y2="40"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="var(--logo-heart-1)" />
              <stop offset="48%" stopColor="var(--logo-heart-2)" />
              <stop offset="100%" stopColor="var(--logo-heart-3)" />
            </linearGradient>
            <radialGradient id={heartLightId} cx="34%" cy="28%" r="48%">
              <stop offset="0%" stopColor="var(--logo-light)" stopOpacity="0.6" />
              <stop offset="100%" stopColor="var(--logo-light)" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={heartGlowId} cx="50%" cy="54%" r="50%">
              <stop offset="0%" stopColor="var(--logo-glow-1)" stopOpacity="0.45" />
              <stop offset="65%" stopColor="var(--logo-glow-2)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--logo-glow-2)" stopOpacity="0" />
            </radialGradient>
            <clipPath id={heartClipId}>
              <path d="M24 39.2C23.1 38.6 7.5 29.2 7.5 18.2C7.5 12.1 12.2 8 17.3 8C20.6 8 22.9 9.7 24 12.2C25.1 9.7 27.4 8 30.7 8C35.8 8 40.5 12.1 40.5 18.2C40.5 29.2 24.9 38.6 24 39.2Z" />
            </clipPath>
          </defs>

          {/* Мягкое свечение позади сердца */}
          <circle className="logo-glow" cx="24" cy="24" r="20" fill={`url(#${heartGlowId})`} />

          {/* Основное сердце */}
          <g className="logo-heart">
            <path
              d="M24 39.2C23.1 38.6 7.5 29.2 7.5 18.2C7.5 12.1 12.2 8 17.3 8C20.6 8 22.9 9.7 24 12.2C25.1 9.7 27.4 8 30.7 8C35.8 8 40.5 12.1 40.5 18.2C40.5 29.2 24.9 38.6 24 39.2Z"
              fill={`url(#${heartFillId})`}
            />

            {/* Объём внутри сердца */}
            <g clipPath={`url(#${heartClipId})`}>
              <circle cx="16.5" cy="15.5" r="13" fill={`url(#${heartLightId})`} />
              <path
                d="M39.5 15.5C38.8 25.8 26.8 35.8 19.5 39L42 41L43 14.5Z"
                fill="var(--logo-heart-3)"
                opacity="0.24"
              />
            </g>

            {/* Глянцевый блик */}
            <path
              d="M13.3 18.2C13.3 14.7 15.4 12.6 18.3 12.6"
              stroke="var(--logo-shine)"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.82"
            />
            <circle cx="13.8" cy="22.1" r="1.35" fill="var(--logo-shine)" opacity="0.68" />
          </g>

          {/* Золотые искорки */}
          <path
            className="logo-sparkle logo-sparkle-1"
            d="M40.5 5.2L41.5 8.1L44.4 9.1L41.5 10.1L40.5 13L39.5 10.1L36.6 9.1L39.5 8.1L40.5 5.2Z"
            fill="var(--logo-sparkle)"
          />
          <path
            className="logo-sparkle logo-sparkle-2"
            d="M7.5 31L8.2 33.2L10.4 33.9L8.2 34.6L7.5 36.8L6.8 34.6L4.6 33.9L6.8 33.2L7.5 31Z"
            fill="var(--logo-sparkle)"
          />

          {/* Всплывающее маленькое сердечко */}
          <path
            className="logo-mini-heart"
            d="M35.5 21C35.2 20.8 31 18.1 31 15.3C31 13.7 32.2 12.6 33.6 12.6C34.5 12.6 35.1 13.1 35.5 13.8C35.9 13.1 36.5 12.6 37.4 12.6C38.8 12.6 40 13.7 40 15.3C40 18.1 35.8 20.8 35.5 21Z"
            fill="var(--logo-mini)"
          />
        </svg>
      </span>
      <span className="logo-text">
        <span className="logo-initial">Б</span>
        <span className="logo-rest">лизко</span>
      </span>
    </Link>
  );
}
