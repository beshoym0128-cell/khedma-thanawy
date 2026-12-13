import React, { useEffect, useRef, useState } from "react";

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
  duration: number;
  delay: number;
  opacity: number;
  kind: FlakeKind;
}> = Array.from({ length: 30 }, (_, i) => {
  const kind: FlakeKind =
    i % 5 === 0 ? "star" : i % 2 === 0 ? "snowflake" : "snow";
  return {
    id: i,
    left: `${((i * 3.1) % 94 + 3).toFixed(1)}%`,
    size: i % 3 === 0 ? 9 : i % 2 === 0 ? 6 : 4,
    duration: 8 + (i % 6) * 2,
    delay: (i % 7) * 1.3,
    opacity: 0.6 + (i % 4) * 0.1,
    kind,
  };
});

const OVERLAY_CSS = [
  "@keyframes sanadSnowmanBounce { 0%, 100% { transform: translateY(0px) rotate(-2deg); } 50% { transform: translateY(-10px) rotate(2.5deg); } }",
  "@keyframes sanadSantaBob { 0%, 100% { transform: translateY(0px) rotate(2deg); } 50% { transform: translateY(-8px) rotate(-2deg); } }",
  "@keyframes sanadSantaLaughJump { 0%, 100% { transform: translateY(0px) scale(1) rotate(0deg); } 20% { transform: translateY(-14px) scale(1.07) rotate(-5deg); } 45% { transform: translateY(2px) scale(0.97) rotate(5deg); } 70% { transform: translateY(-12px) scale(1.06) rotate(-4deg); } }",
  "@keyframes sanadArmWave { 0%, 100% { transform: rotate(0deg); } 35% { transform: rotate(-24deg); } 70% { transform: rotate(12deg); } }",
  "@keyframes sanadSantaWave { 0%, 100% { transform: rotate(0deg); } 35% { transform: rotate(22deg); } 70% { transform: rotate(-10deg); } }",
  "@keyframes sanadHeadNod { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(-5deg); } }",
  "@keyframes sanadHeroStarPulse { 0%, 100% { transform: scale(1) rotate(0deg); opacity: 0.9; } 50% { transform: scale(1.1) rotate(6deg); opacity: 1; } }",
  ".sanad-hero-star { position: fixed; top: 18px; right: 88px; width: 20px; height: 20px; z-index: 9999; pointer-events: none; animation: sanadHeroStarPulse 3.2s ease-in-out infinite; }",
  "@media (min-width: 640px) { .sanad-hero-star { right: 108px; } }",
  ".sanad-snowman-wrap { position: fixed; bottom: 90px; left: 16px; z-index: 9999; pointer-events: none; animation: sanadSnowmanBounce 2.8s ease-in-out infinite; filter: drop-shadow(0 8px 14px rgba(0, 0, 0, 0.35)); }",
  ".sanad-santa-wrap { position: fixed; bottom: 90px; right: 16px; z-index: 9999; cursor: pointer; pointer-events: auto; animation: sanadSantaBob 3.1s ease-in-out infinite; filter: drop-shadow(0 8px 14px rgba(0, 0, 0, 0.35)); user-select: none; }",
  ".sanad-santa-wrap.is-laughing { animation: sanadSantaLaughJump 0.65s ease-in-out 2; }",
  ".sanad-santa-bubble { position: absolute; top: -34px; right: 0; background: #FFFFFF; color: #B91C1C; font-weight: 800; font-size: 12px; padding: 4px 10px; border-radius: 9999px; white-space: nowrap; box-shadow: 0 6px 16px rgba(0, 0, 0, 0.25); border: 1.5px solid #EF4444; }",
  ".sanad-wave-arm { transform-origin: 88px 86px; animation: sanadArmWave 1.6s ease-in-out infinite; }",
  ".sanad-santa-wave-arm { transform-origin: 32px 84px; animation: sanadSantaWave 1.7s ease-in-out infinite; }",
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
          ? "drop-shadow(0 0 5px rgba(253, 224, 71, 0.85))"
          : "drop-shadow(0 0 3px rgba(253, 224, 71, 0.7))",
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
        filter: "drop-shadow(0 0 5px rgba(56, 189, 248, 0.9)) drop-shadow(0 2px 4px rgba(15, 23, 42, 0.45))",
      }}
    >
      <g stroke="#FFFFFF" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round">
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
      <circle cx="32" cy="32" r="4.2" fill="#FFFFFF" />
    </svg>
  );
}

function playHoHoHoSound() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        ctx.resume();
      }

      const notes = [
        { start: 0.0, duration: 0.16, freqStart: 155, freqEnd: 120 },
        { start: 0.24, duration: 0.16, freqStart: 165, freqEnd: 125 },
        { start: 0.48, duration: 0.24, freqStart: 185, freqEnd: 115 },
      ];

      notes.forEach(({ start, duration, freqStart, freqEnd }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        osc.type = "triangle";
        osc.frequency.setValueAtTime(freqStart, ctx.currentTime + start);
        osc.frequency.exponentialRampToValueAtTime(freqEnd, ctx.currentTime + start + duration);

        filter.type = "lowpass";
        filter.frequency.setValueAtTime(520, ctx.currentTime + start);

        gain.gain.setValueAtTime(0.001, ctx.currentTime + start);
        gain.gain.linearRampToValueAtTime(0.28, ctx.currentTime + start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start(ctx.currentTime + start);
        osc.stop(ctx.currentTime + start + duration + 0.02);
      });

      window.setTimeout(() => {
        ctx.close().catch(() => {});
      }, 1200);
    }
  } catch {
    // تجاهل أي خطأ في Web Audio
  }

  try {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance("Ho Ho Ho!");
      utterance.lang = "en-US";
      utterance.pitch = 0.7;
      utterance.rate = 1.05;
      utterance.volume = 1;
      window.speechSynthesis.speak(utterance);
    }
  } catch {
    // تجاهل أي خطأ في speechSynthesis
  }
}

export const ChristmasOverlay: React.FC = () => {
  const [active, setActive] = useState<boolean>(() => isChristmasSeason());
  const [tick, setTick] = useState<number>(0);
  const [laughing, setLaughing] = useState<boolean>(false);
  const laughTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    setActive(isChristmasSeason());
    const seasonTimer = setInterval(() => {
      setActive(isChristmasSeason());
    }, 60 * 60 * 1000);

    const frameTimer = setInterval(() => {
      setTick((t) => (t + 1) % 100000);
    }, 50);

    return () => {
      clearInterval(seasonTimer);
      clearInterval(frameTimer);
      if (laughTimeoutRef.current) {
        window.clearTimeout(laughTimeoutRef.current);
      }
    };
  }, []);

  const triggerSantaLaugh = () => {
    setLaughing(true);
    if (laughTimeoutRef.current) {
      window.clearTimeout(laughTimeoutRef.current);
    }
    laughTimeoutRef.current = window.setTimeout(() => {
      setLaughing(false);
    }, 1500);

    playHoHoHoSound();
  };

  if (!active) return null;

  const elapsedSec = tick * 0.05;

  return (
    <>
      <style>{OVERLAY_CSS}</style>

      {/* نجمة الميلاد الرئيسية المصغرة */}
      <div aria-hidden="true" className="sanad-hero-star">
        <BethlehemStarIcon size={20} glowing />
      </div>

      {/* ثلج ونجوم ثلج وميلاد متساقطة */}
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
        {FLAKES.map((item) => {
          const progress = ((elapsedSec + item.delay) % item.duration) / item.duration;
          const topPx = -40 + progress * 1150;
          const swayPx = Math.sin(progress * Math.PI * 2) * 14;
          const rotateDeg = progress * 360;

          const baseStyle: React.CSSProperties = {
            position: "fixed",
            left: item.left,
            top: `${topPx}px`,
            transform: `translateX(${swayPx}px) rotate(${rotateDeg}deg)`,
            pointerEvents: "none",
            userSelect: "none",
          };

          if (item.kind === "star") {
            return (
              <span key={item.id} style={baseStyle}>
                <BethlehemStarIcon size={item.size + 5} glowing={false} />
              </span>
            );
          }

          if (item.kind === "snowflake") {
            return (
              <span key={item.id} style={{ ...baseStyle, opacity: item.opacity }}>
                <SnowFlakeIcon size={item.size + 14} />
              </span>
            );
          }

          return (
            <span
              key={item.id}
              style={{
                ...baseStyle,
                width: `${item.size}px`,
                height: `${item.size}px`,
                borderRadius: "9999px",
                backgroundColor: "#FFFFFF",
                opacity: item.opacity,
                boxShadow: "0 0 8px rgba(255, 255, 255, 0.9)",
              }}
            />
          );
        })}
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

      {/* بابا نويل - اضغط عليه ليضحك */}
      <div
        role="button"
        tabIndex={0}
        aria-label="اضغط على بابا نويل ليضحك"
        onClick={triggerSantaLaugh}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            triggerSantaLaugh();
          }
        }}
        className={`sanad-santa-wrap ${laughing ? "is-laughing" : ""}`}
      >
        {laughing && <div className="sanad-santa-bubble">Ho! Ho! Ho!</div>}

        <svg width="76" height="92" viewBox="0 0 120 150" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="santaSuit" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#B91C1C" />
            </linearGradient>
            <radialGradient id="santaSkin" cx="45%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="100%" stopColor="#FDBA74" />
            </radialGradient>
          </defs>

          <ellipse cx="60" cy="142" rx="30" ry="5" fill="#0F172A" fillOpacity="0.35" />
          <path d="M86 84 L104 98" stroke="url(#santaSuit)" strokeWidth="11" strokeLinecap="round" />
          <circle cx="106" cy="100" r="6" fill="#FFFFFF" />

          <g className="sanad-santa-wave-arm">
            <path d="M34 84 L13 67" stroke="url(#santaSuit)" strokeWidth="11" strokeLinecap="round" />
            <circle cx="11" cy="65" r="6" fill="#FFFFFF" />
          </g>

          <path d="M34 78 C34 72, 86 72, 86 78 L92 132 C92 136, 28 136, 28 132 Z" fill="url(#santaSuit)" />
          <rect x="30" y="106" width="60" height="10" fill="#1E293B" />
          <rect x="52" y="104" width="16" height="14" rx="2.5" stroke="#FBBF24" strokeWidth="3.5" fill="none" />
          <circle cx="60" cy="92" r="2.8" fill="#FFFFFF" />
          <circle cx="60" cy="124" r="2.8" fill="#FFFFFF" />

          <g className="sanad-head-group">
            <circle cx="60" cy="58" r="20" fill="url(#santaSkin)" />
            <path
              d="M38 60 C37 82, 83 82, 82 60 C76 66, 44 66, 38 60 Z"
              fill="#FFFFFF"
              stroke="#E2E8F0"
              strokeWidth="1.5"
            />
            <circle cx="52" cy="53" r="2.5" fill="#0F172A" />
            <circle cx="68" cy="53" r="2.5" fill="#0F172A" />
            <circle cx="52.8" cy="52.2" r="0.8" fill="#FFFFFF" />
            <circle cx="68.8" cy="52.2" r="0.8" fill="#FFFFFF" />
            <circle cx="60" cy="58" r="4" fill="#F87171" />
            <ellipse cx="45" cy="59" rx="3.2" ry="1.8" fill="#FDA4AF" fillOpacity="0.65" />
            <ellipse cx="75" cy="59" rx="3.2" ry="1.8" fill="#FDA4AF" fillOpacity="0.65" />
            <path d="M49 64 Q54 61 60 64 Q66 61 71 64" stroke="#F8FAFC" strokeWidth="4" strokeLinecap="round" fill="none" />
            <path d="M38 45 C42 20, 76 18, 86 38 L78 45 C72 32, 48 32, 42 45 Z" fill="url(#santaSuit)" />
            <rect x="36" y="41" width="48" height="8" rx="4" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
            <circle cx="88" cy="40" r="6.5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
          </g>
        </svg>
      </div>
    </>
  );
};
