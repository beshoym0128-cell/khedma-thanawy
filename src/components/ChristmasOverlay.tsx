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
  "@keyframes sanadHeroStarPulse { 0%, 10
