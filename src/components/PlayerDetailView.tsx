import { ArrowLeft, Trophy } from 'lucide-react';
import {
  BRACKET_SLOT_META,
  type BracketSlotId,
  type ManualBracketState,
  type PlayerStats,
  isValidImageUrl,
} from '../shared/types';
import { PlayerAvatar } from './PlayerAvatar';

interface PlayerDetailViewProps {
  player: PlayerStats;
  manualBracket: ManualBracketState;
  onBack: () => void;
}

export function PlayerDetailView({
  player,
  manualBracket,
  onBack,
}: PlayerDetailViewProps) {
  const assignedSlots = (Object.keys(manualBracket.slots) as BracketSlotId[]).filter(
    (slotId) => manualBracket.slots[slotId] === player.id
  );

  const statusLabel = player.isChampion
    ? 'CSL Champion'
    : player.qualified
      ? 'Qualified for Knockout'
      : 'Group Stage Contender';

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#111111] hover:text-[#E60000] transition-colors mb-8 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Players
      </button>

      {/* Hero Profile Banner */}
      <div className="csl-fade-up relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#F20D0D] via-[#E60000] to-[#9E0000] text-white p-6 sm:p-10 shadow-[0_22px_50px_-24px_rgba(230,0,0,0.65)] flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 min-w-0 relative z-10">
          <PlayerAvatar
            name={player.name}
            photoUrl={player.photoUrl}
            sizeClass="w-28 h-28 sm:w-32 sm:h-32"
            ringClass="ring-4 ring-white shadow-lg"
            textClass="text-4xl"
          />
          <div className="min-w-0">
            <div className="text-sm font-mono tabular-nums text-white/85">
              {player.code} · Group {player.groupId} · Seed #{player.seed}
            </div>
            <h1 className="font-display font-extrabold text-4xl sm:text-5xl leading-none tracking-wide mt-1">
              {player.name}
            </h1>
            {player.tagline ? (
              <p className="mt-2 text-sm text-white/90 max-w-md">{player.tagline}</p>
            ) : null}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                {player.isChampion ? <Trophy className="w-4 h-4 text-amber-200" /> : null}
                <span>{statusLabel}</span>
              </div>
              {isValidImageUrl(player.teamImageUrl) ? (
                <div className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] shadow-md">
                  <img
                    src={player.teamImageUrl!}
                    alt={`${player.name} team crest`}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 object-contain"
                  />
                  <span>Team Crest</span>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-x-8 gap-y-4 w-full md:w-auto border-t md:border-t-0 md:border-l border-white/25 pt-6 md:pt-0 md:pl-8 shrink-0">
          <div>
            <div className="text-xs text-white/75">Played</div>
            <div className="font-display font-bold text-3xl tabular-nums mt-0.5">{player.played}</div>
          </div>
          <div>
            <div className="text-xs text-white/75">Wins / Losses</div>
            <div className="font-display font-bold text-3xl tabular-nums mt-0.5">
              {player.wins}-{player.losses}
            </div>
          </div>
          <div>
            <div className="text-xs text-white/75">Goal Diff</div>
            <div className="font-display font-bold text-3xl tabular-nums mt-0.5">
              {player.goalDiff >= 0 ? `+${player.goalDiff}` : player.goalDiff}
            </div>
          </div>
          <div>
            <div className="text-xs text-white/75">Points</div>
            <div className="font-display font-bold text-3xl tabular-nums mt-0.5">{player.points}</div>
          </div>
        </div>
      </div>

      {/* Bracket Stage Progression */}
      <div className="mt-12">
        <div className="flex items-baseline justify-between border-b border-black/10 pb-3 mb-6">
          <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#111111]">
            Tournament Bracket Positions
          </h2>
          <span className="text-sm text-neutral-500 font-mono tabular-nums">
            {assignedSlots.length} assigned
          </span>
        </div>

        {assignedSlots.length === 0 ? (
          <div className="rounded-2xl bg-white border border-black/[0.06] shadow-sm p-10 text-center text-sm text-neutral-600">
            {player.name} is not currently placed in any bracket circle.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {assignedSlots.map((slotId) => (
              <div
                key={slotId}
                className="rounded-2xl border border-black/[0.07] bg-white shadow-[0_10px_28px_-18px_rgba(17,17,17,0.18)] px-5 py-4 flex items-center gap-3.5 transition-transform duration-150 hover:-translate-y-0.5"
              >
                <div className="w-3 h-3 rounded-full bg-[#E60000] shrink-0" />
                <div>
                  <div className="font-display font-bold text-lg text-[#111111]">
                    {BRACKET_SLOT_META[slotId].label}
                  </div>
                  <div className="text-xs text-neutral-500 capitalize">
                    {BRACKET_SLOT_META[slotId].stage} stage
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
