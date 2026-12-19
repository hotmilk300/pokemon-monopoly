import React, { useEffect, useState } from 'react';
import { CoinIcon } from './GameIcons';

export interface CoinBurstEvent {
  id: number;
  amount: number; // positive = gain, negative = loss
  fromIdx?: number; // 0..3 player card index
  toIdx?: number; // 0..3 player card index
  label?: string;
}

interface FxOverlayProps {
  bursts: CoinBurstEvent[];
  confettiKey: number;
}

// Interactive Bouncing Stat Token with Floating +Δ / -Δ Chip (Money / Energy / Pokémon / Properties)
export const AnimatedStatToken: React.FC<{
  value: number;
  icon: React.ReactNode;
  prefix?: string;
  colorClass?: string;
  className?: string;
}> = ({ value, icon, prefix = '', colorClass = 'text-slate-900', className = '' }) => {
  const [shown, setShown] = useState(value);
  const [pulse, setPulse] = useState<'up' | 'down' | null>(null);
  const [deltaChip, setDeltaChip] = useState<{ id: number; delta: number } | null>(null);
  const prevValRef = React.useRef(value);
  const chipIdRef = React.useRef(1);

  useEffect(() => {
    const prev = prevValRef.current;
    if (prev === value) return;
    const diff = value - prev;
    prevValRef.current = value;
    setPulse(diff > 0 ? 'up' : 'down');
    const cid = chipIdRef.current++;
    setDeltaChip({ id: cid, delta: diff });

    const start = shown;
    const rollDiff = value - start;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / 420);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(start + rollDiff * eased));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);

    const tPulse = window.setTimeout(() => setPulse(null), 560);
    const tChip = window.setTimeout(() => {
      setDeltaChip((cur) => (cur && cur.id === cid ? null : cur));
    }, 1050);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(tPulse);
      window.clearTimeout(tChip);
    };
  }, [value]);

  return (
    <span
      className={`relative inline-flex items-center gap-1.5 rounded-lg px-1.5 py-0.5 transition-all duration-200 whitespace-nowrap ${
        pulse === 'up'
          ? 'scale-115 bg-emerald-200/90 text-emerald-800 ring-2 ring-emerald-500 shadow-sm'
          : pulse === 'down'
            ? 'scale-115 bg-rose-200/90 text-rose-800 ring-2 ring-rose-500 shadow-sm'
            : colorClass
      } ${className}`}
    >
      <span className={`shrink-0 transition-transform duration-200 ${pulse ? 'scale-125 -rotate-6' : ''}`}>
        {icon}
      </span>
      <span className="tabular-nums font-black leading-none">
        {prefix}
        {shown.toLocaleString()}
      </span>
      {deltaChip && (
        <span
          key={deltaChip.id}
          className={`token-pop-chip pointer-events-none absolute -top-5 right-0 z-30 rounded-full border-2 border-slate-950 px-1.5 py-0.2 text-[11px] font-black text-white shadow ${
            deltaChip.delta > 0 ? 'bg-emerald-500' : 'bg-rose-600'
          }`}
        >
          {deltaChip.delta > 0 ? `+${prefix}${deltaChip.delta.toLocaleString()}` : `-${prefix}${Math.abs(deltaChip.delta).toLocaleString()}`}
        </span>
      )}
    </span>
  );
};

// Smooth Cash-Register Rolling Number Component!
export const AnimatedMoney: React.FC<{ value: number; className?: string }> = ({
  value,
  className = '',
}) => {
  const [shown, setShown] = useState(value);
  const [pulse, setPulse] = useState<'up' | 'down' | null>(null);

  useEffect(() => {
    if (shown === value) return;
    setPulse(value > shown ? 'up' : 'down');
    const start = shown;
    const diff = value - start;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / 480);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(start + diff * eased));
      if (p < 1) raf = requestAnimationFrame(step);
      else window.setTimeout(() => setPulse(null), 260);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span
      className={`inline-block transition-transform duration-150 ${
        pulse === 'up'
          ? 'scale-125 text-emerald-600'
          : pulse === 'down'
            ? 'scale-125 text-rose-600'
            : ''
      } ${className}`}
    >
      ₽{shown.toLocaleString()}
    </span>
  );
};

export const FxOverlay: React.FC<FxOverlayProps> = ({ bursts, confettiKey }) => {
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    if (confettiKey <= 0) return;
    setShowConfetti(true);
    const t = window.setTimeout(() => setShowConfetti(false), 1700);
    return () => window.clearTimeout(t);
  }, [confettiKey]);

  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {/* Flying Gold Coin Streams + Floating Money Change Callouts */}
      {bursts.map((b) => {
        const isTransfer = b.fromIdx !== undefined && b.toIdx !== undefined;
        const startX = isTransfer ? 11 + b.fromIdx! * 15 : b.fromIdx !== undefined ? 11 + b.fromIdx * 15 : 50;
        const endX = isTransfer ? 11 + b.toIdx! * 15 : startX;
        const startY = isTransfer ? 86 : b.amount > 0 ? 48 : 86;
        const endY = isTransfer ? 86 : b.amount > 0 ? 86 : 44;

        return (
          <div key={b.id}>
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                className="coin-fly absolute"
                style={
                  {
                    left: `${startX}%`,
                    top: `${startY}%`,
                    '--dx': `${(endX - startX) + (Math.random() - 0.5) * 6}vw`,
                    '--dy': `${(endY - startY) + (Math.random() - 0.5) * 6}vh`,
                    animationDelay: `${i * 55}ms`,
                  } as React.CSSProperties
                }
              >
                <CoinIcon className="w-8 h-8 drop-shadow-lg" />
              </div>
            ))}

            {/* Big Floating +/- Money Pop */}
            <div
              className="animate-pop-banner absolute -translate-x-1/2"
              style={{
                left: `${isTransfer ? (startX + endX) / 2 : startX + 3}%`,
                top: isTransfer ? '68%' : '72%',
              }}
            >
              <div
                className={`n-stroke rounded-full border-4 border-white px-5 py-1.5 text-2xl font-black text-white shadow-2xl ${
                  b.amount >= 0 ? 'bg-emerald-500' : 'bg-rose-600'
                }`}
              >
                {b.label || (b.amount >= 0 ? `+₽${b.amount.toLocaleString()}` : `-₽${Math.abs(b.amount).toLocaleString()}`)}
              </div>
            </div>
          </div>
        );
      })}

      {/* Victory / Build Confetti Shower! */}
      {showConfetti &&
        Array.from({ length: 28 }).map((_, i) => {
          const colors = ['#FACC15', '#EF4444', '#38BDF8', '#4ADE80', '#F472B6', '#A855F7'];
          return (
            <div
              key={`${confettiKey}_${i}`}
              className="confetti-drop absolute top-0 h-4 w-3 rounded-xs"
              style={{
                left: `${4 + (i * 3.4) % 92}%`,
                background: colors[i % colors.length],
                animationDelay: `${(i % 7) * 80}ms`,
              }}
            />
          );
        })}
    </div>
  );
};
