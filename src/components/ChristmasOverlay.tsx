import React, { useEffect, useState } from "react";

export function isChristmasSeason(date: Date = new Date()): boolean {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return month === 12 || (month === 1 && day <= 15);
}

const FLAKES = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: `${(i * 4.2) % 100}%`,
  size: i % 3 === 0 ? 9 : i % 2 === 0 ? 6 : 4,
  duration: `${9 + (i % 6) * 2}s`,
  delay: `${(i % 7) * -1.4}s`,
  opacity: 0.25 + (i % 4) * 0.15,
  isStar: i % 5 === 0,
}));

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

        @keyframes sanadSnowmanSway {
          0%, 100% { transform: translateY(0px) rotate(-2deg); }
          50% { transform: translateY(-5px) rotate(2deg); }
        }

        @keyframes sanadStarTwinkle {
          0%, 100% { opacity: 0.3; transform: scale(0.85); }
          50% { opacity: 0.95; transform: scale(1.15); }
        }

        .sanad-flake {
          position: fixed;
          top: -20px;
          pointer-events: none;
          z-index: 20;
          animation: sanadSnowFall linear infinite;
          user-select: none;
        }

        .sanad-star {
          animation: sanadStarTwinkle 2.8s ease-in-out infinite;
          color: #fde68a;
        }

        .sanad-snowman-wrap {
          position: fixed;
          bottom: 14px;
          left: 16px;
          z-index: 25;
          pointer-events: none;
          animation: sanadSnowmanSway 4s ease-in-out infinite;
          filter: drop-shadow(0 6px 12px rgba(0, 0, 0, 0.25));
        }

        @media (prefers-reduced-motion: reduce) {
          .sanad-flake, .sanad-snowman-wrap, .sanad-star { animation: none !important; }
        }
      `}</style>

      {/* ثلج ونجوم ناعمة في الخلفية */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-20">
        {FLAKES.map((item) =>
          item.isStar ? (
            <span
              key={item.id}
              className="sanad-flake sanad-star"
              style={{
                left: item.left,
                fontSize: `${item.size + 5}px`,
                animationDuration: item.duration,
                animationDelay: item.delay,
              }}
            >
              ✦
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

      {/* رجل ثلج لطيف بـ SVG ناعم */}
      <div aria-hidden="true" className="sanad-snowman-wrap">
        <svg width="68" height="84" viewBox="0 0 120 150" fill="none" xmlns="http://www.w3.org/2000/svg">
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
          <ellipse cx="60" cy="142" rx="30" ry="5" fill="#0F172A" fillOpacity="0.3" />

          {/* ذراعان خشب */}
          <path d="M32 86 L12 72 M18 76 L14 66" stroke="#78350F" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M88 86 L108 72 M102 76 L106 66" stroke="#78350F" strokeWidth="3.5" strokeLinecap="round" />

          {/* الكرة السفلية */}
          <circle cx="60" cy="108" r="32" fill="url(#snowBall)" />

          {/* زراير */}
          <circle cx="60" cy="96" r="2.8" fill="#1E293B" />
          <circle cx="60" cy="108" r="2.8" fill="#1E293B" />
          <circle cx="60" cy="120" r="2.8" fill="#1E293B" />

          {/* الرأس */}
          <circle cx="60" cy="56" r="22" fill="url(#snowBall)" />

          {/* الكوفية */}
          <rect x="40" y="73" width="40" height="9" rx="4.5" fill="url(#scarfRed)" />
          <path d="M68 79 L76 102 L66 104 L60 80 Z" fill="url(#scarfRed)" />

          {/* عيون وخدود */}
          <circle cx="52" cy="52" r="2.6" fill="#0F172A" />
          <circle cx="68" cy="52" r="2.6" fill="#0F172A" />
          <circle cx="52.8" cy="51.2" r="0.9" fill="#FFFFFF" />
          <circle cx="68.8" cy="51.2" r="0.9" fill="#FFFFFF" />
          <ellipse cx="46" cy="58" rx="3.5" ry="2" fill="#FDA4AF" fillOpacity="0.6" />
          <ellipse cx="74" cy="58" rx="3.5" ry="2" fill="#FDA4AF" fillOpacity="0.6" />

          {/* أنف جزرة */}
          <polygon points="60,55 75,58 60,61" fill="#F97316" />

          {/* ابتسامة */}
          <path d="M53 64 Q60 69 67 64" stroke="#334155" strokeWidth="2" strokeLinecap="round" />

          {/* طاقية شتوية */}
          <path d="M39 42 C41 22, 79 22, 81 42 Z" fill="url(#scarfRed)" />
          <rect x="36" y="39" width="48" height="7" rx="3.5" fill="#F8FAFC" />
          <circle cx="60" cy="21" r="6" fill="#F8FAFC" />
        </svg>
      </div>
    </>
  );
};
