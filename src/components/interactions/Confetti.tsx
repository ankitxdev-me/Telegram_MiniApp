"use client";

import React, { useEffect, useState } from "react";

interface Particle {
  id: number;
  x: number;
  y: number;
  destX: number;
  destY: number;
  rotation: number;
  color: string;
  duration: number;
}

interface ConfettiProps {
  active: boolean;
  onDone?: () => void;
  x?: number;
  y?: number;
}

const CFC = ["#19e68c", "#f6c744", "#0fcf78", "#ffffff"];

export function Confetti({ active, onDone, x, y }: ConfettiProps) {
  const [particles, setParticles] = useState<Particle[]>([]);

  useEffect(() => {
    if (!active) {
      setParticles([]);
      return;
    }

    const startX = x ?? (typeof window !== "undefined" ? window.innerWidth / 2 : 200);
    const startY = y ?? (typeof window !== "undefined" ? window.innerHeight / 3 : 300);

    const newParticles: Particle[] = [];
    const count = 22;

    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI - Math.PI;
      const d = 90 + Math.random() * 170;
      const destX = Math.round(Math.cos(a) * d);
      const destY = Math.round(Math.sin(a) * d * 0.6 + 230);
      const rotation = 360 + Math.random() * 540;
      const duration = 0.9 + Math.random() * 0.6;
      const color = CFC[i % CFC.length];

      newParticles.push({
        id: i,
        x: startX,
        y: startY,
        destX,
        destY,
        rotation,
        color,
        duration,
      });
    }

    setParticles(newParticles);

    const timer = setTimeout(() => {
      setParticles([]);
      onDone?.();
    }, 1600);

    return () => clearTimeout(timer);
  }, [active, onDone, x, y]);

  if (!particles.length) return null;

  return (
    <div className="confetti-container">
      {particles.map((p) => (
        <i
          key={p.id}
          className="confetti-particle"
          style={
            {
              left: `${p.x}px`,
              top: `${p.y}px`,
              backgroundColor: p.color,
              "--x": `${p.destX}px`,
              "--y": `${p.destY}px`,
              "--r": `${p.rotation}deg`,
              "--d": `${p.duration}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

