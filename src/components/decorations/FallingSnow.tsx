"use client";

import React, { useEffect, useState } from "react";

interface Flake {
  id: number;
  left: number;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
}

export function FallingSnow() {
  const [flakes, setFlakes] = useState<Flake[]>([]);

  useEffect(() => {
    // Generate exactly 10 subtle particles with deterministic random parameters
    const items: Flake[] = [
      { id: 1, left: 8, size: 3.5, duration: 11, delay: 0, opacity: 0.55 },
      { id: 2, left: 19, size: 2.5, duration: 14, delay: 2.5, opacity: 0.4 },
      { id: 3, left: 32, size: 4, duration: 10, delay: 5, opacity: 0.65 },
      { id: 4, left: 45, size: 2, duration: 16, delay: 1, opacity: 0.45 },
      { id: 5, left: 58, size: 3, duration: 12, delay: 3.5, opacity: 0.5 },
      { id: 6, left: 69, size: 4.5, duration: 9.5, delay: 6, opacity: 0.6 },
      { id: 7, left: 81, size: 2.5, duration: 15, delay: 4, opacity: 0.45 },
      { id: 8, left: 92, size: 3.5, duration: 11.5, delay: 1.5, opacity: 0.55 },
      { id: 9, left: 26, size: 2.2, duration: 13, delay: 7, opacity: 0.35 },
      { id: 10, left: 74, size: 3.2, duration: 12.5, delay: 8.5, opacity: 0.5 },
    ];
    setFlakes(items);
  }, []);

  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden z-20"
      aria-hidden="true"
    >
      {flakes.map((f) => (
        <span
          key={f.id}
          className="absolute rounded-full bg-white filter drop-shadow-[0_1px_2px_rgba(255,255,255,0.4)]"
          style={{
            left: `${f.left}%`,
            top: "-10px",
            width: `${f.size}px`,
            height: `${f.size}px`,
            opacity: f.opacity,
            animation: `snowFall ${f.duration}s linear infinite`,
            animationDelay: `${f.delay}s`,
          }}
        />
      ))}
      <style jsx global>{`
        @keyframes snowFall {
          0% {
            transform: translateY(0) translateX(0);
            opacity: 0;
          }
          10% {
            opacity: 0.65;
          }
          90% {
            opacity: 0.6;
          }
          100% {
            transform: translateY(105vh) translateX(25px);
            opacity: 0;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .fixed span {
            animation: none !important;
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}

