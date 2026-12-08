"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const HERO_IMAGES = [
  "/hero/hero1.jpg",
  "/hero/hero2.jpg",
  "/hero/hero3.jpg",
] as const;

const INTERVAL_MS = 5000;
const FADE_MS = 800;

export function HeroCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_IMAGES.length);
    }, INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="relative h-[180px] w-full overflow-hidden rounded-2xl bg-neutral-950 sm:h-[240px] md:h-[300px]">
      {/* 이미지 중첩 — opacity 전환으로 페이드 */}
      {HERO_IMAGES.map((src, i) => (
        <Image
          key={src}
          src={src}
          alt=""
          fill
          priority={i === 0}
          sizes="100vw"
          className="object-cover transition-opacity ease-in-out"
          style={{
            opacity: i === activeIndex ? 1 : 0,
            transitionDuration: `${FADE_MS}ms`,
          }}
        />
      ))}

      {/* 하단 그라디언트 오버레이 (텍스트 가독성용) */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(to bottom, transparent 55%, rgba(10,10,10,0.55) 100%)",
        }}
      />

      {/* 중앙 브랜드 라인 */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-0.5 text-center">
        <span className="font-serif text-xl tracking-wide text-neutral-100 drop-shadow-lg sm:text-2xl md:text-3xl">
          whiskey blind
        </span>
        <span className="font-serif text-base text-neutral-300 drop-shadow-lg sm:text-lg">
          ×
        </span>
        <span className="font-serif text-xl tracking-wide text-neutral-100 drop-shadow-lg sm:text-2xl md:text-3xl">
          ds.whiskey
        </span>
      </div>

      {/* 하단 dots */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
        {HERO_IMAGES.map((_, i) => (
          <span
            key={i}
            className="h-1 rounded-full transition-all duration-500"
            style={{
              width: i === activeIndex ? 16 : 5,
              backgroundColor:
                i === activeIndex ? "rgba(250,250,250,0.9)" : "rgba(250,250,250,0.35)",
            }}
          />
        ))}
      </div>
    </div>
  );
}
