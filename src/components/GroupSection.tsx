import {
  type GroupInfo,
  type PlayerStats,
  isValidImageUrl,
} from '../shared/types';
import { PlayerAvatar } from './PlayerAvatar';

interface GroupSectionProps {
  groups: GroupInfo[];
  players: PlayerStats[];
  onSelectPlayer: (playerId: string) => void;
}

export function GroupSection({ groups, players, onSelectPlayer }: GroupSectionProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
      {groups.map((group) => {
        const members = players
          .filter((p) => p.groupId === group.id)
          .sort((a, b) => {
            if (b.points !== a.points) return b.points - a.points;
            if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
            if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
            return a.seed - b.seed;
          });

        return (
          <div
            key={group.id}
            className="rounded-2xl bg-white shadow-[0_14px_38px_-20px_rgba(17,17,17,0.2)] border border-black/[0.06] overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
          >
            {/* Red Header Band with optional Admin-uploaded group image */}
            <div className="relative bg-gradient-to-r from-[#E60000] via-[#D80000] to-[#A80000] text-white px-5 py-5 overflow-hidden">
              {isValidImageUrl(group.imageUrl) ? (
                <img
                  src={group.imageUrl!}
                  alt={`${group.name} banner`}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-25"
                />
              ) : null}
              <div className="relative flex items-end justify-between gap-3">
                <div>
                  <h3 className="font-display font-extrabold text-3xl leading-none tracking-wide">
                    {group.name}
                  </h3>
                  <p className="text-xs text-white/85 mt-1.5">{group.subtitle}</p>
                </div>
                <span className="font-mono text-xs font-semibold tabular-nums text-white/80 shrink-0">
                  {members.length} players
                </span>
              </div>
            </div>

            {/* Standings Table */}
            <div className="p-4 flex-1">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[11px] font-semibold text-neutral-500 border-b border-black/[0.07]">
                    <th className="py-2 pr-2 font-medium w-6">#</th>
                    <th className="py-2 pr-2 font-medium">Player</th>
                    <th className="py-2 px-1.5 text-right font-medium tabular-nums">P</th>
                    <th className="py-2 px-1.5 text-right font-medium tabular-nums">W</th>
                    <th className="py-2 px-1.5 text-right font-medium tabular-nums">GD</th>
                    <th className="py-2 pl-2 text-right font-medium tabular-nums">Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  {members.map((player, idx) => (
                    <tr
                      key={player.id}
                      onClick={() => onSelectPlayer(player.id)}
                      className="hover:bg-[#FAFAFB] transition-colors cursor-pointer group"
                    >
                      <td className="py-3 pr-2 text-xs font-mono font-semibold tabular-nums text-neutral-400">
                        {idx + 1}
                      </td>
                      <td className="py-3 pr-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PlayerAvatar
                            name={player.name}
                            photoUrl={player.photoUrl}
                            sizeClass="w-9 h-9"
                            ringClass="ring-2 ring-[#E60000]/20 group-hover:ring-[#E60000]/50 transition-shadow"
                            textClass="text-xs"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-semibold text-sm text-[#111111] truncate group-hover:text-[#E60000] transition-colors">
                                {player.name}
                              </span>
                              {isValidImageUrl(player.teamImageUrl) ? (
                                <img
                                  src={player.teamImageUrl!}
                                  alt={`${player.name} team`}
                                  referrerPolicy="no-referrer"
                                  className="w-5 h-5 rounded object-contain bg-white ring-1 ring-black/10 p-0.5 shrink-0"
                                />
                              ) : null}
                            </div>
                            <div className="text-[11px] text-neutral-500 font-mono tabular-nums">
                              {player.code}
                              {player.qualified ? ' · Qualified' : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-1.5 text-right text-sm font-mono tabular-nums text-neutral-700">
                        {player.played}
                      </td>
                      <td className="py-3 px-1.5 text-right text-sm font-mono tabular-nums text-neutral-700">
                        {player.wins}
                      </td>
                      <td className="py-3 px-1.5 text-right text-sm font-mono tabular-nums text-neutral-700">
                        {player.goalDiff >= 0 ? `+${player.goalDiff}` : player.goalDiff}
                      </td>
                      <td className="py-3 pl-2 text-right text-sm font-mono font-bold tabular-nums text-[#E60000]">
                        {player.points}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}
