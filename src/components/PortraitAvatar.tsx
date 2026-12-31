import { useState } from 'react';
import { FIGHTER_PROFILES, FighterId } from '../game/types';

interface PortraitAvatarProps {
  fighterId: FighterId;
  className?: string;
  objectFitClass?: string;
}

export function PortraitAvatar({ fighterId, className = '', objectFitClass }: PortraitAvatarProps) {
  const [failed, setFailed] = useState(false);
  const profile = FIGHTER_PROFILES[fighterId];

  if (failed) {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden ${
          fighterId === 'nightfall'
            ? 'bg-gradient-to-br from-[#2b0912] via-[#130b14] to-[#09090f]'
            : 'bg-gradient-to-br from-[#4b3818] via-[#1e293b] to-[#0f172a]'
        } ${className}`}
      >
        <svg viewBox="0 0 64 64" className="h-2/3 w-2/3 opacity-90" aria-hidden="true">
          {fighterId === 'nightfall' ? (
            <>
              <circle cx="32" cy="24" r="11" fill="#09090d" stroke="#ef4444" strokeWidth="2.2" />
              <path d="M16 54c2-11 8-17 16-17s14 6 16 17" fill="#18181f" stroke="#ef4444" strokeWidth="2.2" />
              <ellipse cx="28" cy="23" rx="2.4" ry="1.4" fill="#ff2e4c" />
              <ellipse cx="36" cy="23" rx="2.4" ry="1.4" fill="#ff2e4c" />
            </>
          ) : (
            <>
              <circle cx="32" cy="24" r="11" fill="#f1f5f9" stroke="#fbbf24" strokeWidth="2.2" />
              <path d="M16 54c2-11 8-17 16-17s14 6 16 17" fill="#e2e8f0" stroke="#fbbf24" strokeWidth="2.2" />
              <path d="M32 38l4 5-4 5-4-5z" fill="#38bdf8" />
            </>
          )}
        </svg>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#0b0b12] ${className}`}>
      <img
        src={profile.portraitUrl}
        alt={profile.name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`h-full w-full ${objectFitClass ?? profile.portraitCropClass}`}
        draggable={false}
      />
    </div>
  );
}
