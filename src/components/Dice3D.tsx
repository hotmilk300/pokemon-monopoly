import React, { useEffect, useState } from 'react';
import { DiceKind } from '../types/game';

interface Dice3DProps {
  value: number;
  kind: DiceKind;
  rolling: boolean;
  onComplete?: () => void;
}

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const FACE_ROTATIONS: Record<number, string> = {
  1: 'rotateX(0deg) rotateY(0deg)',
  2: 'rotateX(-90deg) rotateY(0deg)',
  3: 'rotateX(0deg) rotateY(-90deg)',
  4: 'rotateX(0deg) rotateY(90deg)',
  5: 'rotateX(90deg) rotateY(0deg)',
  6: 'rotateX(0deg) rotateY(180deg)',
};

const FACE_TRANSFORMS: Record<number, string> = {
  1: 'translateZ(48px)',
  2: 'rotateX(90deg) translateZ(48px)',
  3: 'rotateY(90deg) translateZ(48px)',
  4: 'rotateY(-90deg) translateZ(48px)',
  5: 'rotateX(-90deg) translateZ(48px)',
  6: 'rotateY(180deg) translateZ(48px)',
};

export const Dice3D: React.FC<Dice3DProps> = ({ value, kind, rolling, onComplete }) => {
  const [transform, setTransform] = useState('rotateX(360deg) rotateY(360deg)');
  const [landed, setLanded] = useState(false);

  const shownFace = ((value - 1) % 6) + 1;

  useEffect(() => {
    if (!rolling) return;
    setLanded(false);
    setTransform('rotateX(540deg) rotateY(720deg) rotateZ(180deg)');
    const t1 = window.setTimeout(() => {
      const base = FACE_ROTATIONS[shownFace];
      setTransform(`rotateX(720deg) rotateY(720deg) ${base}`);
    }, 40);
    const t2 = window.setTimeout(() => setLanded(true), 730);
    const t3 = window.setTimeout(() => onComplete?.(), 1120);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [rolling, value, shownFace, onComplete]);

  if (!rolling) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center">
      <div className="relative flex flex-col items-center animate-dice-throw">
        {landed && (
          <div className="animate-impact-ring absolute top-14 h-28 w-28 rounded-full border-8 border-amber-300/95" />
        )}
        <div
          className="absolute -bottom-5 h-7 w-28 rounded-full bg-black/30 blur-sm transition-all duration-500"
          style={{ transform: landed ? 'scale(1)' : 'scale(0.6)' }}
        />

        <div className="dice-scene">
          <div className="dice-cube" style={{ transform }}>
            {[1, 2, 3, 4, 5, 6].map((faceNum) => (
              <div
                key={faceNum}
                className={`dice-face ${kind}`}
                style={{ transform: FACE_TRANSFORMS[faceNum] }}
              >
                {Array.from({ length: 9 }).map((_, idx) => {
                  const hasPip = PIP_LAYOUTS[faceNum].includes(idx);
                  return (
                    <div key={idx} className="flex items-center justify-center">
                      {hasPip && <div className={`dice-pip ${faceNum === 1 ? 'red' : ''}`} />}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {landed && (
          <div className="animate-pop-banner mt-7 rounded-full border-4 border-white bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-1.5 shadow-2xl">
            <span className="n-stroke text-3xl font-black text-white">+{value}</span>
          </div>
        )}
      </div>
    </div>
  );
};
