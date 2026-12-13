import React, { useEffect, useState } from "react";

export function isChristmasSeason(date: Date = new Date()): boolean {
  const month = date.getMonth() + 1; // 1 = يناير ... 12 = ديسمبر
  const day = date.getDate();

  // من 1 ديسمبر حتى 15 يناير من كل سنة
  return month === 12 || (month === 1 && day <= 15);
}

type FlakeKind = "star" | "snowflake" | "snow";

const FLAKES: Array<{
  id: number;
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
  kind: FlakeKind;
}> = Array.from({ length: 28 }, (_, i) => {
  const kind: FlakeKind = i % 4 === 0 ? "star" : i % 3 === 0 ? "snowflake" : "snow";
  return {
    id: i,
    left: `${((i * 3.7) % 100).toFixed(1)}%`,
    size: i % 3 === 0 ? 10 : i % 2 === 0 ? 7 : 5,
    duration: `${9 + (i % 6) * 2}s`,
    delay: `${(i % 7) * -1.4}s`,
    opacity: 0.35 + (i % 4) * 0.14,
    kind,
  };
});

function BethlehemStarIcon({ size, glowing = true }: { size: number; glowing?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{
        filter: glowing
          ? "drop-shadow(0 0 12px rgba(253, 224, 71, 0.95)) drop-shadow(0 0 24px rgba(251, 191, 36, 0.65))"
          : "drop-shadow(0 0 6px rgba(253, 224, 71, 0.85))",
      }}
    >
      {/* الأشعة الطولية والعرضية لنجمة الميلاد */}
      <polygon points="32,1 37,27 63,32 37,37 32,63 27,37 1,32 27,27" fill="#FEF08A" />
      {/* الأشعة القطرية */}
      <polygon points="10,10 30,29 54,10 35,30 54,54 34,35 10,54 29,34" fill="#FBBF24" />
      {/* قلب مضيء */}
      <circle cx="32" cy="32" r="6" fill="#FFFFFF" />
    </svg>
  );
}

function SnowFlakeIcon({ size, opacity = 0.85 }: { size: number; opacity?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{
        opacity,
        filter: "drop-shadow(0 0 6px rgba(224, 242, 254, 0.85))",
      }}
    >
      <g stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
        {/* المحاور الرئيسية الثلاثة */}
        <line x1="32" y1="5" x2="32" y2="59" />
        <line x1="8.6" y1="18.5" x2="55.4" y2="45.5" />
        <line x1="55.4" y1="18.5" x2="8.6" y2="45.5" />

        {/* تفرعات الذراع العلوي والسفلي */}
        <path d="M25 12 L32 19 L39 12" />
        <path d="M25 52 L32 45 L39 52" />

        {/* تفرعات الذراع العلوي الأيمن والسفلي الأيسر */}
        <path d="M49 14 L46 23 L54 26" />
        <path d="M15 50 L18 41 L10 38" />

        {/* تفرعات الذراع العلوي الأيسر والسفلي الأيمن */}
        <path d="M10 26 L18 23 L15 14" />
        <path d="M54 38 L46 41 L49 50" />
      </g>
      <circle cx="32" cy="32" r="3.5" fill="#E0F2FE" />
    </svg>
  );
}

export const ChristmasOverlay: React.FC = () => {
  const [active, setActive] = useState<boolean>(() => isChristmasSeason());

  useEffect(() => {
    setActive(isChristmasSeason());
    const timer = setInterval(() => {
      setActive(isChristmasSeason());
    }, 60 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  if (!active) return null;

  return (
    <>
      <style>{`
        @keyframes sanadSnowFall {
          0% { transform: translate3d(0, -10vh, 0) rotate(0deg); }
          50% { transform: translate3d(14px, 50vh, 0) rotate(180deg); }
          100% { transform: translate3d(-10px, 108vh, 0) rotate(360deg); }
        }

        @keyframes sanadSnowmanBounce {
          0%, 100% { transform: translateY(0px) rotate(-2deg); }
          50% { transform: translateY(-10px) rotate(2.5deg); }
        }

        @keyframes sanadArmWave {
          0%, 100% { transform: rotate(0deg); }
          35% { transform: rotate(-24deg); }
          70% { transform: rotate(12deg); }
        }

        @keyframes sanadHeadNod {
          0%, 100% { transform: rotate(0deg); }
          50% { transform: rotate(-5deg); }
        }

        @keyframes sanadStarTwinkle {
          0%, 100% { opacity: 0.7; transform: scale(0.95); }
          50% { opacity: 1; transform: scale(1.2); }
        }

        @keyframes sanadHeroStarPulse {
          0%, 100% { transform: scale(1) rotate(0deg); opacity: 0.9; }
          50% { transform: scale(1.12) rotate(6deg); opacity: 1; }
        }

        .sanad-flake {
          position: fixed;
          top: -28px;
          pointer-events: none;
          z-index: 20;
          animation: sanadSnowFall linear infinite;
          user-select: none;
        }

        .sanad-star-wrap {
          animation: sanadStarTwinkle 2.4s ease-in-out infinite;
        }

        .sanad-hero-star {
          position: fixed;
          top: 22px;
          right: 92px;
          z-index: 22;
          pointer-events: none;
          animation: sanadHeroStarPulse 3.2s ease-in-out infinite;
        }

        @media (min-width: 640px) {
          .sanad-hero-star {
            right: 110px;
          }
        }

        .sanad-snowman-wrap {
          position: fixed;
          bottom: 130px;
          left: 16px;
          z-index: 25;
          pointer-events: none;
          animation: sanadSnowmanBounce 2.8s ease-in-out infinite;
          filter: drop-shadow(0 8px 14px rgba(0, 0, 0, 0.35));
        }

        .sanad-wave-arm {
          transform-origin: 88px 86px;
          animation: sanadArmWave 1.6s ease-in-out infinite;
        }

        .sanad-head-group {
          transform-origin: 60px 56px;
          animation: sanadHeadNod 2.8s ease-in-out infinite;
        }

        @media (prefers-reduced-motion: reduce) {
          .sanad-flake,
          .sanad-snowman-wrap,
          .sanad-star-wrap,
          .sanad-hero-star,
          .sanad-wave-arm,
          .sanad-head-group {
            animation: none !important;
          }
        }
      `}</style>

      {/* نجمة الميلاد الرئيسية */}
      <div aria-hidden="true" className="sanad-hero-star">
        <BethlehemStarIcon size={54} glowing />
      </div>

      {/* ثلج ونجوم ثلج وميلاد متساقطة في الخلفية */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-20">
        {FLAKES.map((item) => {
          if (item.kind === "star") {
            return (
              <span
                key={item.id}
                className="sanad-flake sanad-star-wrap"
                style={{
                  left: item.left,
                  animationDuration: item.duration,
                  animationDelay: item.delay,
                }}
              >
                <BethlehemStarIcon size={item.size + 18} glowing={false} />
              </span>
            );
          }

          if (item.kind === "snowflake") {
            return (
              <span
                key={item.id}
                className="sanad-flake"
                style={{
                  left: item.left,
                  animationDuration: item.duration,
                  animationDelay: item.delay,
                }}
              >
                <SnowFlakeIcon size={item.size + 14} opacity={Math.min(1, item.opacity + 0.25)} />
              </span>
            );
          }

          return (
            <span
              key={item.id}
              className="sanad-flake rounded-full bg-white"
              style={{
                left: item.left,
                width: `${item.size}px`,
                height: `${item.size}px`,
                opacity: item.opacity,
                animationDuration: item.duration,
                animationDelay: item.delay,
                boxShadow: "0 0 8px rgba(255, 255, 255, 0.8)",
              }}
            />
          );
        })}
      </div>

      {/* رجل الثلج بحركة ترحيب واهتزاز لطيف */}
      <div aria-hidden="true" className="sanad-snowman-wrap">
        <svg width="72" height="88" viewBox="0 0 120 150" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="snowBall" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="75%" stopColor="#F1F5F9" />
              <stop offset="100%" stopColor="#CBD5E1" />
            </radialGradient>
            <linearGradient id="scarfRed" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#B91C1C" />
            </linearGradient>
          </defs>

          {/* ظل الأرضية */}
          <ellipse cx="60" cy="142" rx="30" ry="5" fill="#0F172A" fillOpacity="0.35" />

          {/* ذراع يسار ثابتة */}
          <path d="M32 86 L12 72 M18 76 L14 66" stroke="#78350F" strokeWidth="3.5" strokeLinecap="round" />

          {/* ذراع يمين بتلوّح */}
          <g className="sanad-wave-arm">
            <path d="M88 86 L108 70 M102 74 L107 63" stroke="#78350F" strokeWidth="3.5" strokeLinecap="round" />
          </g>

          {/* الكرة السفلية */}
          <circle cx="60" cy="108" r="32" fill="url(#snowBall)" />

          {/* زراير */}
          <circle cx="60" cy="96" r="2.8" fill="#1E293B" />
          <circle cx="60" cy="108" r="2.8" fill="#1E293B" />
          <circle cx="60" cy="120" r="2.8" fill="#1E293B" />

          {/* الكوفية */}
          <rect x="40" y="73" width="40" height="9" rx="4.5" fill="url(#scarfRed)" />
          <path d="M68 79 L76 102 L66 104 L60 80 Z" fill="url(#scarfRed)" />

          {/* الرأس والطاقية بحركة خفيفة */}
          <g className="sanad-head-group">
            <circle cx="60" cy="56" r="22" fill="url(#snowBall)" />
            <circle cx="52" cy="52" r="2.6" fill="#0F172A" />
            <circle cx="68" cy="52" r="2.6" fill="#0F172A" />
            <circle cx="52.8" cy="51.2" r="0.9" fill="#FFFFFF" />
            <circle cx="68.8" cy="51.2" r="0.9" fill="#FFFFFF" />
            <ellipse cx="46" cy="58" rx="3.5" ry="2" fill="#FDA4AF" fillOpacity="0.6" />
            <ellipse cx="74" cy="58" rx="3.5" ry="2" fill="#FDA4AF" fillOpacity="0.6" />
            <polygon points="60,55 75,58 60,61" fill="#F97316" />
            <path d="M53 64 Q60 69 67 64" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
            <path d="M39 42 C41 22, 79 22, 81 42 Z" fill="url(#scarfRed)" />
            <rect x="36" y="39" width="48" height="7" rx="3.5" fill="#F8FAFC" />
            <circle cx="60" cy="21" r="6" fill="#F8FAFC" />
          </g>
        </svg>
      </div>
    </>
  );
};
