import { useState } from 'react';
import { Calendar, Clock, Trophy, X } from 'lucide-react';
import type {
  BracketMatchKey,
  BracketMatchRecord,
  BracketSlotId,
  PlayerStats,
} from '../shared/types';
import { PlayerAvatar } from './PlayerAvatar';

interface BracketMatchModalProps {
  matchKey: BracketMatchKey;
  record: BracketMatchRecord;
  player1: PlayerStats | null;
  player2: PlayerStats | null;
  isAdmin: boolean;
  onClose: () => void;
  onSelectPlayer: (playerId: string) => void;
  onSave: (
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
}

const DEFAULT_ADVANCE_MAP: Record<BracketMatchKey, BracketSlotId | null> = {
  'sf-1': 'sf-1',
  'sf-2': 'sf-2',
  'sf-3': 'sf-3',
  final: 'champ',
};

export function BracketMatchModal({
  matchKey,
  record,
  player1,
  player2,
  isAdmin,
  onClose,
  onSelectPlayer,
  onSave,
}: BracketMatchModalProps) {
  const [score1, setScore1] = useState(record.score1 !== null ? String(record.score1) : '');
  const [score2, setScore2] = useState(record.score2 !== null ? String(record.score2) : '');
  const [date, setDate] = useState(record.date);
  const [time, setTime] = useState(record.time);
  const [notes, setNotes] = useState(record.notes);
  const [winnerId, setWinnerId] = useState<string>(record.winnerId ?? '');
  const [advanceToSlot, setAdvanceToSlot] = useState<string>(
    DEFAULT_ADVANCE_MAP[matchKey] ?? ''
  );
  const [confirmingChange, setConfirmingChange] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasExistingResult =
    record.score1 !== null || record.score2 !== null || record.winnerId !== null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (hasExistingResult && !confirmingChange) {
      setConfirmingChange(true);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await onSave(matchKey, {
        score1: score1 === '' ? null : Number(score1),
        score2: score2 === '' ? null : Number(score2),
        date,
        time,
        notes,
        winnerId: winnerId === '' ? null : winnerId,
        advanceToSlot:
          winnerId !== '' && advanceToSlot !== '' ? (advanceToSlot as BracketSlotId) : null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save match result.');
      setConfirmingChange(false);
    } finally {
      setBusy(false);
    }
  }

  const currentWinner =
    record.winnerId && player1?.id === record.winnerId
      ? player1
      : record.winnerId && player2?.id === record.winnerId
        ? player2
        : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bmatch-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[560px] rounded-2xl bg-white shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#111111] text-white px-6 py-4 flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-white/75 flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                {record.date}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {record.time}
              </span>
            </div>
            <h2 id="bmatch-modal-title" className="font-display font-extrabold text-3xl mt-0.5">
              {record.label}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close match details"
            className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
            <button
              type="button"
              disabled={!player1}
              onClick={() => {
                if (player1) {
                  onClose();
                  onSelectPlayer(player1.id);
                }
              }}
              className="flex flex-col items-center text-center group cursor-pointer disabled:cursor-default"
            >
              <PlayerAvatar
                name={player1?.name ?? 'TBD'}
                photoUrl={player1?.photoUrl ?? null}
                sizeClass="w-20 h-20"
                ringClass={
                  currentWinner && player1 && currentWinner.id === player1.id
                    ? 'ring-4 ring-[#E60000]'
                    : 'ring-4 ring-[#F5F5F5]'
                }
                textClass="text-2xl"
              />
              <div className="font-display font-bold text-xl text-[#111111] group-hover:text-[#E60000] mt-2 leading-tight">
                {player1 ? player1.name : 'Unassigned'}
              </div>
              <div className="text-xs font-mono text-neutral-500">
                {player1 ? player1.code : 'Select in bracket'}
              </div>
            </button>

            <div className="font-display font-extrabold text-4xl tabular-nums text-[#111111] px-2">
              {record.score1 !== null && record.score2 !== null
                ? `${record.score1} – ${record.score2}`
                : 'VS'}
            </div>

            <button
              type="button"
              disabled={!player2}
              onClick={() => {
                if (player2) {
                  onClose();
                  onSelectPlayer(player2.id);
                }
              }}
              className="flex flex-col items-center text-center group cursor-pointer disabled:cursor-default"
            >
              <PlayerAvatar
                name={player2?.name ?? 'TBD'}
                photoUrl={player2?.photoUrl ?? null}
                sizeClass="w-20 h-20"
                ringClass={
                  currentWinner && player2 && currentWinner.id === player2.id
                    ? 'ring-4 ring-[#E60000]'
                    : 'ring-4 ring-[#F5F5F5]'
                }
                textClass="text-2xl"
              />
              <div className="font-display font-bold text-xl text-[#111111] group-hover:text-[#E60000] mt-2 leading-tight">
                {player2 ? player2.name : 'Unassigned'}
              </div>
              <div className="text-xs font-mono text-neutral-500">
                {player2 ? player2.code : 'Select in bracket'}
              </div>
            </button>
          </div>

          {currentWinner ? (
            <div className="mt-5 rounded-xl bg-[#F5F5F5] px-4 py-3 flex items-center justify-center gap-2 text-sm font-semibold text-[#111111]">
              <Trophy className="w-4 h-4 text-[#E60000]" />
              <span>Confirmed Winner: {currentWinner.name}</span>
            </div>
          ) : null}

          {!isAdmin && record.notes ? (
            <p className="mt-4 text-sm text-neutral-600 text-center">{record.notes}</p>
          ) : null}

          {isAdmin ? (
            <form onSubmit={handleSubmit} className="mt-6 pt-6 border-t border-black/10 space-y-4">
              <div className="font-display font-bold text-xl text-[#111111]">
                Admin Match Control
              </div>

              <div className="grid grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-semibold text-neutral-600 block mb-1">
                    {player1 ? player1.name : 'Player 1'} Score
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={score1}
                    onChange={(e) => {
                      setScore1(e.target.value);
                      setConfirmingChange(false);
                    }}
                    className="w-full rounded-lg border border-black/15 px-3 py-2 font-mono text-base tabular-nums focus:outline-none focus:ring-2 focus:ring-[#E60000]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-neutral-600 block mb-1">
                    {player2 ? player2.name : 'Player 2'} Score
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={score2}
                    onChange={(e) => {
                      setScore2(e.target.value);
                      setConfirmingChange(false);
                    }}
                    className="w-full rounded-lg border border-black/15 px-3 py-2 font-mono text-base tabular-nums focus:outline-none focus:ring-2 focus:ring-[#E60000]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-semibold text-neutral-600 block mb-1">Date</span>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-lg border border-black/15 px-3 py-2 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#E60000]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-neutral-600 block mb-1">Time</span>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full rounded-lg border border-black/15 px-3 py-2 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#E60000]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-semibold text-neutral-600 block mb-1">
                    Select Match Winner
                  </span>
                  <select
                    value={winnerId}
                    onChange={(e) => {
                      setWinnerId(e.target.value);
                      setConfirmingChange(false);
                    }}
                    className="w-full rounded-lg border border-black/15 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E60000]"
                  >
                    <option value="">Not decided</option>
                    {player1 ? <option value={player1.id}>{player1.name}</option> : null}
                    {player2 ? <option value={player2.id}>{player2.name}</option> : null}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-neutral-600 block mb-1">
                    Advance Winner To
                  </span>
                  <select
                    value={advanceToSlot}
                    onChange={(e) => setAdvanceToSlot(e.target.value)}
                    className="w-full rounded-lg border border-black/15 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#E60000]"
                  >
                    <option value="">Do not advance</option>
                    {matchKey === 'final' ? (
                      <option value="champ">CSL Champion Circle</option>
                    ) : (
                      <>
                        <option value="sf-1">Semifinal 1 Circle</option>
                        <option value="sf-2">Semifinal 2 Circle</option>
                        <option value="sf-3">Semifinal 3 Circle</option>
                        <option value="f-1">Finalist 1 Circle</option>
                        <option value="f-2">Finalist 2 Circle</option>
                      </>
                    )}
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-neutral-600 block mb-1">
                  Match Note (optional)
                </span>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Extra time, penalties, venue note..."
                  className="w-full rounded-lg border border-black/15 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E60000]"
                />
              </label>

              {confirmingChange ? (
                <p className="text-xs font-semibold text-[#E60000]">
                  Confirm updating the saved result for {record.label}?
                </p>
              ) : null}

              {error ? <p className="text-xs font-semibold text-[#E60000]">{error}</p> : null}

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-neutral-700 hover:text-[#111111] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 rounded-lg bg-[#E60000] hover:bg-[#B80000] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {busy
                    ? 'Saving...'
                    : confirmingChange
                      ? 'Confirm & Update'
                      : 'Save Match Result'}
                </button>
              </div>
            </form>
          ) : null}
        </div>
      </div>
    </div>
  );
}
