import { useState } from 'react';
import { Plus, RotateCcw, Trophy } from 'lucide-react';
import type {
  BracketMatchKey,
  BracketSlotId,
  GroupId,
  ManualBracketState,
  PlayerStats,
  WebsiteImageSlot,
} from '../shared/types';
import { PlayerAvatar } from './PlayerAvatar';
import { BracketPlayerPickerModal } from './BracketPlayerPickerModal';
import { BracketMatchModal } from './BracketMatchModal';

interface TournamentBracketProps {
  players: PlayerStats[];
  manualBracket: ManualBracketState;
  siteImages: Record<WebsiteImageSlot, string | null>;
  isAdmin: boolean;
  onSelectPlayer: (playerId: string) => void;
  onAssignSlot: (slotId: BracketSlotId, playerId: string | null) => Promise<void>;
  onSaveMatch: (
    key: BracketMatchKey,
    payload: {
      score1: number | null;
      score2: number | null;
      date: string;
      time: string;
      notes: string;
      winnerId: string | null;
      advanceToSlot: BracketSlotId | null;
    }
  ) => Promise<void>;
  onResetBracket: () => Promise<void>;
}

const CANVAS_W = 1190;
const CANVAS_H = 840;
const NODE_D = 50; // Identical circle diameter across ALL stages (per reference design)

// X coordinates strictly replicating the uploaded red-circle bracket layout:
// 12 Initial (3 groups x 4) -> vertical collector -> 2-split -> 6 Qualified -> 3 Semifinals -> tall collector -> 2 Finalists -> 1 Champion
const X_INIT = 52;
const X_G_BAR = 224;
const X_Q_SPLIT = 256;
const X_QUAL = 304;
const X_SF_JOIN = 472;
const X_SF = 556;
const X_FINAL_BAR = 742;
const X_F_SPLIT = 774;
const X_FINAL = 824;
const X_CHAMP_JOIN = 984;
const X_CHAMP = 1094;

const GROUPS_LAYOUT: Array<{
  id: GroupId;
  labelY: number;
  initYs: [number, number, number, number];
  qYs: [number, number];
  midY: number;
  initSlots: [BracketSlotId, BracketSlotId, BracketSlotId, BracketSlotId];
  qSlots: [BracketSlotId, BracketSlotId];
  sfSlot: BracketSlotId;
  matchKey: BracketMatchKey;
}> = [
  {
    id: 'A',
    labelY: 36,
    initYs: [86, 148, 210, 272],
    qYs: [138, 220],
    midY: 179,
    initSlots: ['g-A-1', 'g-A-2', 'g-A-3', 'g-A-4'],
    qSlots: ['q-A-1', 'q-A-2'],
    sfSlot: 'sf-1',
    matchKey: 'sf-1',
  },
  {
    id: 'B',
    labelY: 298,
    initYs: [348, 410, 472, 534],
    qYs: [400, 482],
    midY: 441,
    initSlots: ['g-B-1', 'g-B-2', 'g-B-3', 'g-B-4'],
    qSlots: ['q-B-1', 'q-B-2'],
    sfSlot: 'sf-2',
    matchKey: 'sf-2',
  },
  {
    id: 'C',
    labelY: 560,
    initYs: [610, 672, 734, 796],
    qYs: [662, 744],
    midY: 703,
    initSlots: ['g-C-1', 'g-C-2', 'g-C-3', 'g-C-4'],
    qSlots: ['q-C-1', 'q-C-2'],
    sfSlot: 'sf-3',
    matchKey: 'sf-3',
  },
];

const Y_F1 = 368;
const Y_F2 = 514;
const Y_CENTER = 441;

export function TournamentBracket({
  players,
  manualBracket,
  isAdmin,
  onSelectPlayer,
  onAssignSlot,
  onSaveMatch,
  onResetBracket,
}: TournamentBracketProps) {
  const [pickerSlot, setPickerSlot] = useState<BracketSlotId | null>(null);
  const [activeMatchKey, setActiveMatchKey] = useState<BracketMatchKey | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  const playerMap = new Map(players.map((p) => [p.id, p]));
  const getPlayer = (slotId: BracketSlotId): PlayerStats | null => {
    const pid = manualBracket.slots[slotId];
    return pid ? playerMap.get(pid) ?? null : null;
  };

  function handleCircleClick(slotId: BracketSlotId) {
    if (isAdmin) {
      setPickerSlot(slotId);
      return;
    }
    const assigned = getPlayer(slotId);
    if (assigned) {
      onSelectPlayer(assigned.id);
    }
  }

  async function handleConfirmReset() {
    setResetBusy(true);
    try {
      await onResetBracket();
      setConfirmReset(false);
    } finally {
      setResetBusy(false);
    }
  }

  const renderCircle = ({
    slotId,
    x,
    y,
    emptyLabel,
    labelMaxW = 128,
    labelBelow = false,
  }: {
    slotId: BracketSlotId;
    x: number;
    y: number;
    emptyLabel: string;
    labelMaxW?: number;
    labelBelow?: boolean;
  }) => {
    const player = getPlayer(slotId);
    const half = NODE_D / 2;
    const isChamp = slotId === 'champ';
    const interactive = isAdmin || Boolean(player);

    return (
      <div
        key={slotId}
        style={{ left: x - half, top: y - half, width: NODE_D, height: NODE_D }}
        className="absolute z-10"
      >
        <button
          type="button"
          onClick={() => handleCircleClick(slotId)}
          disabled={!interactive}
          title={
            isAdmin
              ? player
                ? `Edit ${player.name} (${emptyLabel})`
                : `Assign player to ${emptyLabel}`
              : player
                ? player.name
                : emptyLabel
          }
          className={`group relative w-full h-full rounded-full flex items-center justify-center transition-transform duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#111111]/30 ${
            interactive ? 'cursor-pointer hover:scale-110' : 'cursor-default'
          } ${
            player
              ? isChamp
                ? 'bg-[#E60000] ring-[3px] ring-[#111111] shadow-[0_8px_22px_rgba(230,0,0,0.45)]'
                : 'bg-[#E60000] ring-[2px] ring-[#E60000] shadow-[0_4px_12px_rgba(230,0,0,0.28)]'
              : isAdmin
                ? 'bg-[#E60000] ring-2 ring-dashed ring-white ring-inset shadow-[0_4px_10px_rgba(230,0,0,0.25)] hover:bg-[#C80000]'
                : 'bg-[#E60000] shadow-[0_2px_8px_rgba(230,0,0,0.22)]'
          }`}
        >
          {player ? (
            <PlayerAvatar
              name={player.name}
              photoUrl={player.photoUrl}
              sizeClass="w-[44px] h-[44px]"
              ringClass="ring-2 ring-white"
              textClass="text-sm"
              fallbackBg="bg-[#111111]"
            />
          ) : isAdmin ? (
            <Plus className="w-5 h-5 text-white/95 group-hover:scale-110 transition-transform" />
          ) : isChamp ? (
            <Trophy className="w-5 h-5 text-white/90" />
          ) : null}
        </button>

        {/* Clean non-overlapping Name above line & Player ID below line */}
        {labelBelow ? (
          <div
            className="absolute left-1/2 -translate-x-1/2 top-full mt-2.5 text-center pointer-events-none"
            style={{ width: 148 }}
          >
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#E60000]">
              CSL Champion
            </div>
            <div className="font-display font-extrabold text-lg leading-tight text-[#111111] truncate mt-0.5">
              {player ? player.name : 'Unassigned'}
            </div>
            <div className="text-[11px] font-mono tabular-nums text-neutral-500">
              {player ? player.code : isAdmin ? 'Click circle' : 'TBD'}
            </div>
          </div>
        ) : (
          <div
            className="absolute left-full top-1/2 -translate-y-1/2 ml-2 pointer-events-none"
            style={{ width: labelMaxW }}
          >
            <div className="font-display font-bold text-[14px] leading-none text-[#111111] truncate pb-[5px]">
              {player ? player.name : isAdmin ? 'Select Player' : ''}
            </div>
            <div className="text-[10px] font-mono tabular-nums leading-none text-neutral-500 truncate pt-[5px]">
              {player ? player.code : emptyLabel}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderMatchJunction = (x: number, y: number, key: BracketMatchKey, shortLabel: string) => {
    const rec = manualBracket.matches[key];
    const hasScore = rec.score1 !== null && rec.score2 !== null;
    const text = hasScore ? `${rec.score1}-${rec.score2}` : shortLabel;
    return (
      <button
        key={key}
        type="button"
        onClick={() => setActiveMatchKey(key)}
        style={{ left: x, top: y }}
        className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 px-2 py-0.5 rounded text-[10px] font-mono font-semibold tabular-nums whitespace-nowrap border transition-colors cursor-pointer ${
          hasScore || rec.winnerId
            ? 'bg-[#111111] text-white border-[#111111] hover:bg-[#E60000] hover:border-[#E60000]'
            : 'bg-white text-[#111111] border-[#111111] hover:bg-[#E60000] hover:text-white hover:border-[#E60000]'
        }`}
        title={isAdmin ? `Edit ${rec.label} score & winner` : `View ${rec.label}`}
      >
        {text}
      </button>
    );
  };

  const activeMatchRecord = activeMatchKey ? manualBracket.matches[activeMatchKey] : null;
  const activeMatchPlayers: [PlayerStats | null, PlayerStats | null] =
    activeMatchKey === 'sf-1'
      ? [getPlayer('q-A-1'), getPlayer('q-A-2')]
      : activeMatchKey === 'sf-2'
        ? [getPlayer('q-B-1'), getPlayer('q-B-2')]
        : activeMatchKey === 'sf-3'
          ? [getPlayer('q-C-1'), getPlayer('q-C-2')]
          : activeMatchKey === 'final'
            ? [getPlayer('f-1'), getPlayer('f-2')]
            : [null, null];

  return (
    <div className="space-y-4">
      {/* Admin-only toolbar (hidden completely for public visitors) */}
      {isAdmin ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white border border-black/10 px-4 py-3">
          <p className="text-xs sm:text-sm text-neutral-700">
            <span className="font-semibold text-[#E60000]">Admin Mode:</span> Click any red circle to search and assign any registered player. Click score buttons to record results and advance winners.
          </p>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-black/15 hover:bg-[#F5F5F5] text-xs font-semibold text-[#111111] whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Clear Knockout
            </button>
          ) : (
            <div className="inline-flex items-center gap-2">
              <span className="text-xs font-semibold text-[#E60000]">Clear qualified, SF, Final &amp; Champion?</span>
              <button
                type="button"
                disabled={resetBusy}
                onClick={handleConfirmReset}
                className="px-3 py-1 rounded-lg bg-[#E60000] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {resetBusy ? 'Clearing...' : 'Confirm'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1 rounded-lg bg-[#F5F5F5] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      ) : null}

      {/* Horizontally scrollable exact red-circle orthogonal bracket */}
      <div className="w-full overflow-x-auto bracket-scroll pb-4">
        <div
          className="relative mx-auto bg-white border border-black/10 rounded-2xl"
          style={{ width: CANVAS_W, height: CANVAS_H }}
        >
          {/* Stage column headers */}
          <div className="absolute top-3 text-[11px] font-semibold text-neutral-500 -translate-x-1/2 whitespace-nowrap" style={{ left: X_INIT }}>
            12 Players
          </div>
          <div className="absolute top-3 text-[11px] font-semibold text-neutral-500 -translate-x-1/2 whitespace-nowrap" style={{ left: X_QUAL }}>
            6 Qualified
          </div>
          <div className="absolute top-3 text-[11px] font-semibold text-neutral-500 -translate-x-1/2 whitespace-nowrap" style={{ left: X_SF }}>
            3 Semifinals
          </div>
          <div className="absolute top-3 text-[11px] font-semibold text-neutral-500 -translate-x-1/2 whitespace-nowrap" style={{ left: X_FINAL }}>
            Final
          </div>
          <div className="absolute top-3 text-[11px] font-semibold text-[#E60000] -translate-x-1/2 whitespace-nowrap" style={{ left: X_CHAMP }}>
            Champion
          </div>

          {/* Thin crisp black connecting lines matching uploaded image geometry */}
          <svg
            width={CANVAS_W}
            height={CANVAS_H}
            viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
            className="absolute inset-0 pointer-events-none"
            aria-hidden="true"
          >
            <g stroke="#111111" strokeWidth={1.6} fill="none" strokeLinecap="square">
              {GROUPS_LAYOUT.map((g) => (
                <g key={g.id}>
                  {/* 4 initial circles -> single vertical collector bar */}
                  {g.initYs.map((iy) => (
                    <line key={iy} x1={X_INIT} y1={iy} x2={X_G_BAR} y2={iy} />
                  ))}
                  <line x1={X_G_BAR} y1={g.initYs[0]} x2={X_G_BAR} y2={g.initYs[3]} />

                  {/* Midpoint stem -> 2-split into 2 Qualified circles */}
                  <line x1={X_G_BAR} y1={g.midY} x2={X_Q_SPLIT} y2={g.midY} />
                  <path d={`M ${X_QUAL} ${g.qYs[0]} H ${X_Q_SPLIT} V ${g.qYs[1]} H ${X_QUAL}`} />

                  {/* 2 Qualified circles -> Semifinal position */}
                  <path d={`M ${X_QUAL} ${g.qYs[0]} H ${X_SF_JOIN} V ${g.qYs[1]} H ${X_QUAL}`} />
                  <line x1={X_SF_JOIN} y1={g.midY} x2={X_SF} y2={g.midY} />

                  {/* 3 Semifinal circles -> Tall center collector bar (per reference image) */}
                  <line x1={X_SF} y1={g.midY} x2={X_FINAL_BAR} y2={g.midY} />
                </g>
              ))}

              {/* Tall vertical collector connecting SF1, SF2, SF3 */}
              <line x1={X_FINAL_BAR} y1={GROUPS_LAYOUT[0].midY} x2={X_FINAL_BAR} y2={GROUPS_LAYOUT[2].midY} />

              {/* Center stem -> 2-split into Finalist 1 & Finalist 2 */}
              <line x1={X_FINAL_BAR} y1={Y_CENTER} x2={X_F_SPLIT} y2={Y_CENTER} />
              <path d={`M ${X_FINAL} ${Y_F1} H ${X_F_SPLIT} V ${Y_F2} H ${X_FINAL}`} />

              {/* 2 Finalist circles -> Champion circle */}
              <path d={`M ${X_FINAL} ${Y_F1} H ${X_CHAMP_JOIN} V ${Y_F2} H ${X_FINAL}`} />
              <line x1={X_CHAMP_JOIN} y1={Y_CENTER} x2={X_CHAMP} y2={Y_CENTER} />
            </g>
          </svg>

          {/* Group Labels + Circles + Match Junctions */}
          {GROUPS_LAYOUT.map((g) => (
            <div key={g.id}>
              <div
                style={{ left: 26, top: g.labelY }}
                className="absolute font-display font-extrabold text-[17px] tracking-wide text-[#E60000] select-none"
              >
                GROUP {g.id}
              </div>

              {g.initSlots.map((slotId, idx) =>
                renderCircle({
                  slotId,
                  x: X_INIT,
                  y: g.initYs[idx],
                  emptyLabel: `${g.id}${idx + 1}`,
                  labelMaxW: 132,
                })
              )}

              {g.qSlots.map((slotId, idx) =>
                renderCircle({
                  slotId,
                  x: X_QUAL,
                  y: g.qYs[idx],
                  emptyLabel: `${g.id}-Q${idx + 1}`,
                  labelMaxW: 128,
                })
              )}

              {renderMatchJunction(X_SF_JOIN, g.midY, g.matchKey, `SF ${g.id === 'A' ? 1 : g.id === 'B' ? 2 : 3}`)}

              {renderCircle({
                slotId: g.sfSlot,
                x: X_SF,
                y: g.midY,
                emptyLabel: g.matchKey.toUpperCase(),
                labelMaxW: 148,
              })}
            </div>
          ))}

          {/* Finalist 1 & 2 Circles */}
          {renderCircle({
            slotId: 'f-1',
            x: X_FINAL,
            y: Y_F1,
            emptyLabel: 'Finalist 1',
            labelMaxW: 120,
          })}
          {renderCircle({
            slotId: 'f-2',
            x: X_FINAL,
            y: Y_F2,
            emptyLabel: 'Finalist 2',
            labelMaxW: 120,
          })}

          {renderMatchJunction(X_CHAMP_JOIN, Y_CENTER, 'final', 'FINAL')}

          {/* Champion Circle */}
          {renderCircle({
            slotId: 'champ',
            x: X_CHAMP,
            y: Y_CENTER,
            emptyLabel: 'Champion',
            labelBelow: true,
          })}
        </div>
      </div>

      {/* Admin Searchable Player Selection Modal */}
      {isAdmin && pickerSlot ? (
        <BracketPlayerPickerModal
          slotId={pickerSlot}
          players={players}
          manualBracket={manualBracket}
          onClose={() => setPickerSlot(null)}
          onAssign={onAssignSlot}
        />
      ) : null}

      {/* Semifinal / Final Match Score & Winner Modal */}
      {activeMatchKey && activeMatchRecord ? (
        <BracketMatchModal
          matchKey={activeMatchKey}
          record={activeMatchRecord}
          player1={activeMatchPlayers[0]}
          player2={activeMatchPlayers[1]}
          isAdmin={isAdmin}
          onClose={() => setActiveMatchKey(null)}
          onSelectPlayer={onSelectPlayer}
          onSave={onSaveMatch}
        />
      ) : null}
    </div>
  );
}
