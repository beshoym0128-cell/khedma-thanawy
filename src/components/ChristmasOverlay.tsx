ChristmasOverlay · TSX
"use client"; // مطلوبة لو المشروع Next.js (App Router). لو Vite/CRA تقدر تشيلها.
 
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
  // سقوط الثلج بـ CSS على الـ GPU بدل تحديث React كل 50ms
  "@keyframes sanadFall { 0% { transform: translate3d(0, -40px, 0) rotate(0deg); } 25% { transform: translate3d(14px, 26vh, 0) rotate(90deg); } 50% { transform: translate3d(0, 52vh, 0) rotate(180deg); } 75% { transform: translate3d(-14px, 78vh, 0) rotate(270deg); } 100% { transform: translate3d(0, 105vh, 0) rotate(360deg); } }",
  ".sanad-flake { position: absolute; top: 0; will-change: transform; animation: sanadFall linear infinite; user-select: none; pointer-events: none; }",
  ".sanad-hero-star { position: fixed; top: 18px; right: 86px; z-index: 9999; pointer-events: none; animation: sanadHeroStarPulse 3.2s ease-in-out infinite; }",
  "@media (min-width: 640px) { .sanad-hero-star { right: 106px; } }",
  ".sanad-snowman-wrap { position: fixed; bottom: 90px; left: 16px; z-index: 9999; pointer-events: none; animation: sanadSnowmanBounce 2.8s ease-in-out infinite; filter: drop-shadow(0 8px 14px rgba(0, 0, 0, 0.35)); }",
  ".sanad-santa-wrap { position: fixed; bottom: 90px; right: 16px; z-index: 9999; pointer-events: none; animation: sanadSantaBob 3.1s ease-in-out infinite; filter: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.42)); user-select: none; }",
  ".sanad-wave-arm { transform-origin: 88px 86px; animation: sanadArmWave 1.6s ease-in-out infinite; }",
  ".sanad-santa-wave-arm { transform-origin: 34px 84px; animation: sanadSantaWave 1.7s ease-in-out infinite; }",
  ".sanad-head-group { transform-origin: 60px 56px; animation: sanadHeadNod 2.8s ease-in-out infinite; }",
  // الموبايل الصغير: نخفي الشخصيات عشان ما تغطيش على زراير التنقل والمسح
  "@media (max-width: 480px) { .sanad-snowman-wrap, .sanad-santa-wrap { display: none; } }",
  // احترام إعداد تقليل الحركة
  "@media (prefers-reduced-motion: reduce) { .sanad-flake, .sanad-snowman-wrap, .sanad-santa-wrap, .sanad-hero-star, .sanad-wave-arm, .sanad-santa-wave-arm, .sanad-head-group { animation: none; } }",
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
  // نبدأ بـ false عشان السيرفر والعميل يطلعوا نفس الـ HTML (تفادي hydration mismatch)
  const [active, setActive] = useState<boolean>(false);
 
  useEffect(() => {
    setActive(isChristmasSeason());
    // تحقق كل ساعة لو الموسم بدأ أو خلص والصفحة مفتوحة
    const seasonTimer = setInterval(() => {
      setActive(isChristmasSeason());
    }, 60 * 60 * 1000);
 
    return () => clearInterval(seasonTimer);
  }, []);
 
  if (!active) return null;
 
  return (
    <>
      <style>{OVERLAY_CSS}</style>
 
      {/* نجمة الميلاد الرئيسية المكبّرة */}
      <div aria-hidden="true" className="sanad-hero-star">
        <BethlehemStarIcon size={56} glowing />
      </div>
 
      {/* ثلج ونجوم ثلج صغيرة متساقطة (حركة CSS بدون re-render) */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          overflow: "hidden",
          pointerEvents: "none",
          zIndex: 990,
        }}
      >
        {FLAKES.map((item) => (
          <span
            key={item.id}
            className="sanad-flake"
            style={{
              left: item.left,
              opacity: item.opacity,
              animationDuration: `${item.duration}s`,
              animationDelay: `-${item.delay}s`,
            }}
          >
            {item.kind === "snowflake" ? (
              <SnowFlakeIcon size={item.size + 4} />
            ) : (
              <span
                style={{
                  display: "block",
                  width: `${item.size}px`,
                  height: `${item.size}px`,
                  borderRadius: "9999px",
                  backgroundColor: "#FFFFFF",
                  boxShadow: "0 0 8px rgba(255, 255, 255, 0.9)",
                }}
              />
            )}
          </span>
        ))}
      </div>
 
      {/* رجل الثلج */}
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
 
          <ellipse cx="60" cy="142" rx="30" ry="5" fill="#0F172A" fillOpacity="0.35" />
          <path d="M32 86 L12 72 M18 76 L14 66" stroke="#78350F" strokeWidth="3.5" strokeLinecap="round" />
 
          <g className="sanad-wave-arm">
            <path d="M88 86 L108 70 M102 74 L107 63" stroke="#78350F" strokeWidth="3.5" strokeLinecap="round" />
          </g>
 
          <circle cx="60" cy="108" r="32" fill="url(#snowBall)" />
          <circle cx="60" cy="96" r="2.8" fill="#1E293B" />
          <circle cx="60" cy="108" r="2.8" fill="#1E293B" />
          <circle cx="60" cy="120" r="2.8" fill="#1E293B" />
 
          <rect x="40" y="73" width="40" height="9" rx="4.5" fill="url(#scarfRed)" />
          <path d="M68 79 L76 102 L66 104 L60 80 Z" fill="url(#scarfRed)" />
 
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
 
      {/* بابا نويل مجسّم بتدرجات وإضاءة ثلاثية الأبعاد */}
      <div aria-hidden="true" className="sanad-santa-wrap">
        <svg width="82" height="98" viewBox="0 0 120 150" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="santaSuit3D" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#F87171" />
              <stop offset="45%" stopColor="#DC2626" />
              <stop offset="100%" stopColor="#7F1D1D" />
            </radialGradient>
            <radialGradient id="santaSkin3D" cx="38%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FEF3C7" />
              <stop offset="55%" stopColor="#FDBA74" />
              <stop offset="100%" stopColor="#EA580C" />
            </radialGradient>
            <radialGradient id="santaFur3D" cx="35%" cy="25%" r="75%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="70%" stopColor="#F1F5F9" />
              <stop offset="100%" stopColor="#CBD5E1" />
            </radialGradient>
            <linearGradient id="goldBuckle3D" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="55%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <linearGradient id="beltDark3D" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
          </defs>
 
          {/* ظل الأرضية المجسّم */}
          <ellipse cx="60" cy="142" rx="34" ry="6" fill="#020617" fillOpacity="0.45" />
 
          {/* ذراع يمين مجسّمة */}
          <path d="M86 84 L105 99" stroke="url(#santaSuit3D)" strokeWidth="12" strokeLinecap="round" />
          <circle cx="107" cy="101" r="6.8" fill="url(#santaFur3D)" />
 
          {/* ذراع يسار تلوّح بتجسيم */}
          <g className="sanad-santa-wave-arm">
            <path d="M34 84 L12 66" stroke="url(#santaSuit3D)" strokeWidth="12" strokeLinecap="round" />
            <circle cx="10" cy="64" r="6.8" fill="url(#santaFur3D)" />
          </g>
 
          {/* الجسم الأحمر المجسّم */}
          <path
            d="M32 78 C32 71, 88 71, 88 78 L94 133 C94 137, 26 137, 26 133 Z"
            fill="url(#santaSuit3D)"
          />
          {/* لمعة جانبية خفيفة على المعطف */}
          <path
            d="M40 82 C38 98, 38 118, 40 130"
            stroke="#FCA5A5"
            strokeOpacity="0.35"
            strokeWidth="4"
            strokeLinecap="round"
          />
 
          {/* الحزام والإبزيم الذهبي المجسّم */}
          <rect x="29" y="105" width="62" height="11" rx="2" fill="url(#beltDark3D)" />
          <rect
            x="51"
            y="102.5"
            width="18"
            height="16"
            rx="3"
            stroke="url(#goldBuckle3D)"
            strokeWidth="3.8"
            fill="#0F172A"
            fillOpacity="0.35"
          />
 
          {/* زراير مجسّمة */}
          <circle cx="60" cy="91" r="3.2" fill="url(#santaFur3D)" />
          <circle cx="60" cy="124" r="3.2" fill="url(#santaFur3D)" />
 
          {/* الرأس واللحية والطاقية المجسّمة */}
          <g className="sanad-head-group">
            <circle cx="60" cy="58" r="20.5" fill="url(#santaSkin3D)" />
 
            {/* اللحية البيضاء المجسّمة */}
            <path
              d="M37 60 C35 84, 85 84, 83 60 C76 67, 44 67, 37 60 Z"
              fill="url(#santaFur3D)"
              stroke="#E2E8F0"
              strokeWidth="1.2"
            />
 
            {/* العيون والأنف والخدود */}
            <circle cx="52" cy="53" r="2.6" fill="#0F172A" />
            <circle cx="68" cy="53" r="2.6" fill="#0F172A" />
            <circle cx="52.9" cy="52.1" r="0.9" fill="#FFFFFF" />
            <circle cx="68.9" cy="52.1" r="0.9" fill="#FFFFFF" />
            <circle cx="60" cy="58" r="4.2" fill="#F87171" />
            <circle cx="58.8" cy="56.8" r="1.3" fill="#FECACA" />
            <ellipse cx="45" cy="59" rx="3.4" ry="1.9" fill="#FB7185" fillOpacity="0.55" />
            <ellipse cx="75" cy="59" rx="3.4" ry="1.9" fill="#FB7185" fillOpacity="0.55" />
 
            {/* الشارب */}
            <path
              d="M48.5 64 Q54 60.5 60 64 Q66 60.5 71.5 64"
              stroke="url(#santaFur3D)"
              strokeWidth="4.4"
              strokeLinecap="round"
              fill="none"
            />
 
            {/* الطاقية الحمراء المجسّمة والفرو */}
            <path
              d="M37 45 C42 18, 77 16, 88 38 L78 45 C72 31, 48 31, 42 45 Z"
              fill="url(#santaSuit3D)"
            />
            <rect x="35" y="40.5" width="50" height="8.5" rx="4.25" fill="url(#santaFur3D)" />
            <circle cx="89" cy="40" r="7" fill="url(#santaFur3D)" />
          </g>
        </svg>
      </div>
    </>
  );
};
 
