import { useState } from 'react';
import { type PlayerStats, isValidImageUrl } from '../shared/types';
import { PlayerAvatar } from './PlayerAvatar';

interface PlayerCardProps {
  player: PlayerStats;
  onSelect: (playerId: string) => void;
}

export function PlayerCard({ player, onSelect }: PlayerCardProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  function handleMouseMove(e: React.MouseEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - y) * 8,
      ry: (x - 0.5) * 8,
    });
  }

  function handleMouseLeave() {
    setTilt({ rx: 0, ry: 0 });
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(player.id)}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
      }}
      className="csl-card-sheen group relative w-full h-[116px] overflow-hidden rounded-2xl bg-gradient-to-br from-[#F20D0D] via-[#E60000] to-[#B00000] hover:from-[#FF1414] hover:to-[#A80000] text-left px-4 py-3 flex items-center gap-3.5 ring-1 ring-inset ring-white/20 shadow-[0_12px_26px_-14px_rgba(230,0,0,0.65)] hover:shadow-[0_20px_34px_-14px_rgba(230,0,0,0.75)] transition-[transform,box-shadow] duration-200 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#111111]/30"
    >
      {/* Left circular player photo */}
      <PlayerAvatar
        name={player.name}
        photoUrl={player.photoUrl}
        sizeClass="w-[70px] h-[70px]"
        ringClass="ring-[3px] ring-white/95 shadow-[0_4px_12px_rgba(0,0,0,0.2)] group-hover:scale-105 transition-transform duration-200"
        textClass="text-2xl"
      />

      {/* Right bold white player identity */}
      <div className="min-w-0 flex-1 flex flex-col justify-center relative z-10">
        <span className="font-display font-bold text-white text-[24px] leading-[1.02] tracking-[0.02em] truncate">
          {player.name}
        </span>
        <span className="mt-1.5 text-[11.5px] font-medium text-white/85 truncate font-mono tabular-nums">
          {player.code} · Grp {player.groupId}
        </span>
        {player.isChampion ? (
          <span className="mt-0.5 text-[11px] font-semibold text-amber-200 tracking-wide">
            Champion
          </span>
        ) : player.qualified ? (
          <span className="mt-0.5 text-[11px] font-semibold text-white tracking-wide">
            Qualified
          </span>
        ) : null}
      </div>

      {/* Optional right-side player team crest */}
      {isValidImageUrl(player.teamImageUrl) ? (
        <div className="relative z-10 w-12 h-12 rounded-xl bg-white p-1.5 ring-1 ring-white/90 shadow-[0_6px_14px_rgba(0,0,0,0.18)] flex items-center justify-center shrink-0 overflow-hidden group-hover:scale-105 transition-transform duration-200">
          <img
            src={player.teamImageUrl!}
            alt={`${player.name} team`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain"
          />
        </div>
      ) : null}
    </button>
  );
}
