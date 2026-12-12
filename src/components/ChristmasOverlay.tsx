import React, { useEffect, useState } from "react";

export function isChristmasSeason(date: Date = new Date()): boolean {
  const month = date.getMonth() + 1; // 1 = يناير ... 12 = ديسمبر
  const day = date.getDate();

  // من 1 ديسمبر حتى 15 يناير من كل سنة
  return month === 12 || (month === 1 && day <= 15);
}

const FLAKES = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: `${(i * 4.2) % 100}%`,
  size: i % 3 === 0 ? 9 : i % 2 === 0 ? 6 : 4,
  duration: `${9 + (i % 6) * 2}s`,
  delay: `${(i % 7) * -1.4}s`,
  opacity: 0.3 + (i % 4) * 0.14,
  isStar: i % 4 === 0,
}));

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

      {/* ثلج ونجوم ميلاد متساقطة في الخلفية */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-20">
        {FLAKES.map((item) =>
          item.isStar ? (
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
          ) : (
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
          )
        )}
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
          <g className="sanad-wave-
