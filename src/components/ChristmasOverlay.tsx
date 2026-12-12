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
  size: i % 3 === 0 ? 10 : i % 2 === 0 ? 7 : 5,
  duration: `${8 + (i % 6) * 2}s`,
  delay: `${(i % 7) * -1.4}s`,
  opacity: 0.28 + (i % 4) * 0.14,
  isStar: i % 5 === 0,
}));

function BethlehemStarIcon({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ filter: "drop-shadow(0 0 6px rgba(253, 224, 71, 0.85))" }}
    >
      {/* الأشعة الطولية والعرضية لنجمة الميلاد */}
      <polygon points="32,2 36,27 62,32 36,37 32,62 28,37 2,32 28,27" fill="#FDE047" />
      {/* الأشعة القطرية */}
      <polygon points="12,12 30,29 52,12 35,30 52,52 34,35 12,52 29,34" fill="#FBBF24" fillOpacity="0.85" />
      {/* قلب مضيء */}
      <circle cx="32" cy="32" r="5" fill="#FEF9C3" />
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
          0% {
            transform: translate3d(0, -10vh, 0) rotate(0deg);
          }
          50% {
            transform: translate3d(14px, 50vh, 0) rotate(180deg);
          }
          100% {
            transform: translate3d(-10px, 108vh, 0) rotate(360deg);
          }
        }

        @keyframes sanadIcemanFloat {
          0%, 100% {
            transform: translateY(0px) rotate(-1.5deg);
          }
          50% {
            transform: translateY(-8px) rotate(1.5deg);
          }
        }

        @keyframes sanadStarTwinkle {
          0%, 100% {
            opacity: 0.55;
            transform: scale(0.9);
          }
          50% {
            opacity: 1;
            transform: scale(1.15);
          }
        }

        .sanad-flake {
          position: fixed;
          top: -24px;
          pointer-events: none;
          z-index: 20;
          animation: sanadSnowFall linear infinite;
          user-select: none;
        }

        .sanad-star-wrap {
          animation: sanadStarTwinkle 2.6s ease-in-out infinite;
        }

        .sanad-iceman-wrap {
          position: fixed;
          bottom: 72px;
          left: 16px;
          z-index: 25;
          pointer-events: none;
          animation: sanadIcemanFloat 3.6s ease-in-out infinite;
          opacity: 0.92;
        }

        @media (prefers-reduced-motion: reduce) {
          .sanad-flake,
          .sanad-iceman-wrap,
          .sanad-star-wrap {
            animation: none !important;
          }
        }
      `}</style>

      {/* ثلج ونجمة الميلاد في الخلفية بدون إعاقة الضغط */}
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
              <BethlehemStarIcon size={item.size + 12} />
            </span>
          ) : (
            <span
              key={item.id}
              className="sanad-flake rounded-full bg-sky-100"
              style={{
                left: item.left,
                width: `${item.size}px`,
                height: `${item.size}px`,
                opacity: item.opacity,
                animationDuration: item.duration,
                animationDelay: item.delay,
                boxShadow: "0 0 8px rgba(186, 230, 253, 0.7)",
              }}
            />
          )
        )}
      </div>

      {/* شخصية آيس مان (Iceman) مرفوعة لفوق شوية في الزاوية */}
      <div aria-hidden="true" className="sanad-iceman-wrap">
        <svg
          width="74"
          height="92"
          viewBox="0 0 120 150"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="iceBody" x1="20" y1="15" x2="100" y2="140" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E0F7FF" />
              <stop offset="50%" stopColor="#7DD3FC" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
            <linearGradient id="iceSpike" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>
          </defs>

          {/* ظل خفيف تحت القدمين */}
          <ellipse cx="60" cy="142" rx="28" ry="5" fill="#0F172A" fillOpacity="0.35" />

          {/* أشواك جليدية حول الرأس والكتفين */}
          <polygon points="34,34 20,14 44,24" fill="url(#iceSpike)" />
          <polygon points="60,24 60,4 70,24" fill="url(#iceSpike)" />
          <polygon points="86,34 100,14 76,24" fill="url(#iceSpike)" />
          <polygon points="24,62 8,54 28,50" fill="url(#iceSpike)" />
          <polygon points="96,62 112,54 92,50" fill="url(#iceSpike)" />

          {/* الرأس */}
          <circle cx="60" cy="46" r="21" fill="url(#iceBody)" stroke="#BAE6FD" strokeWidth="2" />

          {/* عيون جليدية مضيئة */}
          <ellipse cx="52" cy="45" rx="4" ry="2.5" fill="#0369A1" />
          <ellipse cx="68" cy="45" rx="4" ry="2.5" fill="#0369A1" />
          <circle cx="52" cy="45" r="1.4" fill="#FFFFFF" />
          <circle cx="68" cy="45" r="1.4" fill="#FFFFFF" />

          {/* ابتسامة خفيفة */}
          <path d="M53 54 Q60 59 67 54" stroke="#0C4A6E" strokeWidth="2.2" strokeLinecap="round" />

          {/* الجسم والأكتاف */}
          <path
            d="M32 74 C36 66, 84 66, 88 74 L94 114 L74 114 L70 94 L50 94 L46 114 L26 114 Z"
            fill="url(#iceBody)"
            stroke="#BAE6FD"
            strokeWidth="2"
          />

          {/* ذراعان مع لمسة جليد */}
          <path d="M32 76 L14 96 L22 103 L36 88" fill="url(#iceBody)" stroke="#E0F2FE" strokeWidth="1.5" />
          <path d="M88 76 L106 96 L98 103 L84 88" fill="url(#iceBody)" stroke="#E0F2FE" strokeWidth="1.5" />

          {/* الأرجل */}
          <rect x="42" y="112" width="13" height="26" rx="5" fill="url(#iceBody)" />
          <rect x="65" y="112" width="13" height="26" rx="5" fill="url(#iceBody)" />
        </svg>
      </div>
    </>
  );
};
