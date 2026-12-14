import React, { useEffect, useState } from "react";

export function isChristmasSeason(date: Date = new Date()): boolean {
  const month = date.getMonth() + 1; // 1 = يناير ... 12 = ديسمبر
  const day = date.getDate();

  // من 1 ديسمبر حتى 15 يناير من كل سنة
  return month === 12 || (month === 1 && day <= 15);
}

type FlakeKind = "snowflake" | "snow";

const FLAKES: Array<{
  id: number;
  left: string;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
  kind: FlakeKind;
}> = Array.from({ length: 30 }, (_, i) => {
  const kind: FlakeKind = i % 2 === 0 ? "snowflake" : "snow";
  return {
    id: i,
    left: `${(((i * 3.1) % 94) + 3).toFixed(1)}%`,
    size: i % 3 === 0 ? 9 : i % 2 === 0 ? 6 : 4,
    duration: 8 + (i % 6) * 2,
    delay: (i % 7) * 1.3,
    opacity: 0.65 + (i % 4) * 0.08,
    kind,
  };
});

const OVERLAY_CSS = [
  "@keyframes sanadSnowmanBounce { 0%, 100% { transform: translateY(0px) rotate(-2deg); } 50% { transform: translateY(-10px) rotate(2.5deg); } }",
  "@keyframes sanadSantaBob { 0%, 100% { transform: translateY(0px) rotate(1.5deg); } 50% { transform: translateY(-8px) rotate(-1.5deg); } }",
  "@keyframes sanadArmWave { 0%, 100% { transform: rotate(0deg); } 35% { transform: rotate(-24deg); } 70% { transform: rotate(12deg); } }",
  "@keyframes sanadSantaWave { 0%, 100% { transform: rotate(0deg); } 35% { transform: rotate(22deg); } 70% { transform: rotate(-10deg); } }",
  "@keyframes sanadHeadNod { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(-4deg); } }",
  "@keyframes sanadHeroStarPulse { 0%, 100% { transform: scale(1) rotate(0deg); opacity: 0.95; } 50% { transform: scale(1.1) rotate(5deg); opacity: 1; } }",
  ".sanad-hero-star { position: fixed; top: 18px; right: 132px; z-index: 9999; pointer-events: none; animation: sanadHeroStarPulse 3.2s ease-in-out infinite; }",
  "@media (min-width: 640px) { .sanad-hero-star { right: 164px; } }",
  ".sanad-snowman-wrap { position: fixed; bottom: 90px; left: 16px; z-index: 9999; pointer-events: none; animation: sanadSnowmanBounce 2.8s ease-in-out infinite; filter: drop-shadow(0 8px 14px rgba(0, 0, 0, 0.35)); }",
  ".sanad-santa-wrap { position: fixed; bottom: 90px; right: 16px; z-index: 9999; pointer-events: none; animation: sanadSantaBob 3.1s ease-in-out infinite; filter: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.42)); user-select: none; }",
  ".sanad-wave-arm { transform-origin: 88px 86px; animation: sanadArmWave 1.6s ease-in-out infinite; }",
  ".sanad-santa-wave-arm { transform-origin: 34px 84px; animation: sanadSantaWave 1.7s ease-in-out infinite; }",
  ".sanad-head-group { transform-origin: 60px 56px; animation: sanadHeadNod 2.8s ease-in-out infinite; }",
].join("\n");

function BethlehemStarIcon({ size, glowing = true }: { size: number; glowing?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{
        display: "block",
        width: `${size}px`,
        height: `${size}px`,
        filter: glowing
          ? "drop-shadow(0 0 12px rgba(253, 224, 71, 0.95)) drop-shadow(0 0 24px rgba(251, 191, 36, 0.7))"
          : "drop-shadow(0 0 5px rgba(253, 224, 71, 0.8))",
      }}
    >
      <polygon points="32,1 37,27 63,32 37,37 32,63 27,37 1,32 27,27" fill="#FEF08A" />
      <polygon points="10,10 30,29 54,10 35,30 54,54 34,35 10,54 29,34" fill="#FBBF24" />
      <circle cx="32" cy="32" r="6" fill="#FFFFFF" />
    </svg>
  );
}

function SnowFlakeIcon({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{
        display: "block",
        filter: "drop-shadow(0 0 3px rgba(56, 189, 248, 0.85))",
      }}
    >
      <g stroke="#FFFFFF" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
        <line x1="32" y1="4" x2="32" y2="60" />
        <line x1="7.7" y1="18" x2="56.3" y2="46" />
        <line x1="56.3" y1="18" x2="7.7" y2="46" />
        <path d="M24 12 L32 20 L40 12" />
        <path d="M24 52 L32 44 L40 52" />
        <path d="M50 13 L46.5 23.5 L55.5 27" />
        <path d="M14 51 L17.5 40.5 L8.5 37" />
        <path d="M8.5 27 L17.5 23.5 L14 13" />
        <path d="M55.5 37 L46.5 40.5 L50 51" />
      </g>
      <circle cx="32" cy="32" r="4.5" fill="#FFFFFF" />
    </svg>
  );
}

export const ChristmasOverlay: React.FC = () => {
  const [active, setActive] = useState<boolean>(() => isChristmasSeason());
  const [tick, setTick] = useState<number>(0);

  useEffect(() => {
    setActive(isChristmasSeason());
    const seasonTimer = setInterval(() => {
      setActive(isChristmasSeason());
    }, 60 * 60 * 1000);

    const frameTimer = setInterval(() => {
      setTick((t) => (t + 1) % 100000);
    },
