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
    size: i % 3 === 0 ? 10 : i % 2 === 0 ? 7 : 5,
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
  ".sanad-hero-star { position: fixed; top: 22px; right: 92px; z-index: 999; pointer-events: none; animation: sanadHeroStarPulse 3.2s ease-in-out infinite; }",
  "@media (min-width: 640px) { .sanad-hero-star { right: 110px; } }",
  ".sanad-snowman-wrap { position: fixed; bottom: 24px; left: 16px; z-index: 999; pointer-events: none; animation: sanadSnowmanBounce 2.8s ease-in-out infinite; filter: drop-shadow(0 8px 14px rgba(0, 0, 0, 0.35)); }",
  ".sanad-santa-wrap { position: fixed; bottom: 24px; right: 16px; z-index: 2000; cursor: pointer; pointer-events: auto; animation: sanadSantaBob 3.1s ease-in-out infinite; filter: drop-shadow(0 8px 14px rgba(0, 0, 0, 0.35)); user-select: none; }",
  ".sanad-santa-wrap.is-laughing { animation: sanadSantaLaughJump 0.65s ease-in-out 2; }",
  ".sanad-santa-bubble { position: absolute; top: -34px; right: 0; background: #FFFFFF; color: #B91C1C; font-weight: 800; font-size: 12px;
