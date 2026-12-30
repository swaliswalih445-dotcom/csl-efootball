import { useMemo, useState } from 'react';
import { Check, Search, Trash2, X } from 'lucide-react';
import {
  BRACKET_SLOT_META,
  type BracketSlotId,
  type GroupId,
  type ManualBracketState,
  type PlayerStats,
} from '../shared/types';
import { PlayerAvatar } from './PlayerAvatar';

interface BracketPlayerPickerModalProps {
  slotId: BracketSlotId;
  players: PlayerStats[];
  manualBracket: ManualBracketState;
  onClose: () => void;
  onAssign: (slotId: BracketSlotId, playerId: string | null) => Promise<void>;
}

export function BracketPlayerPickerModal({
  slotId,
  players,
  manualBracket,
  onClose,
  onAssign,
}: BracketPlayerPickerModalProps) {
  const meta = BRACKET_SLOT_META[slotId];
  const currentPlayerId = manualBracket.slots[slotId];
  const currentPlayer = currentPlayerId ? players.find((p) => p.id === currentPlayerId) ?? null : null;

  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | GroupId>('all');
  const [selectedId, setSelectedId] = useState<string | null>(currentPlayerId);
  const [confirmingReplace, setConfirmingReplace] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Map players already occupying another slot in the same stage (to prevent duplicate entries).
  const takenInStage = useMemo(() => {
    const map = new Map<string, string>();
    if (meta.stage === 'champion') return map;
    (Object.keys(manualBracket.slots) as BracketSlotId[]).forEach((otherId) => {
      if (otherId === slotId) return;
      if (BRACKET_SLOT_META[otherId].stage !== meta.stage) return;
      const pid = manualBracket.slots[otherId];
      if (pid) {
        map.set(pid, BRACKET_SLOT_META[otherId].label);
      }
    });
    return map;
  }, [manualBracket.slots, meta.stage, slotId]);

  const filteredPlayers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return players.filter((p) => {
      if (groupFilter !== 'all' && p.groupId !== groupFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        `group ${p.groupId}`.toLowerCase().includes(q)
      );
    });
  }, [players, query, groupFilter]);

  const selectedPlayer = selectedId ? players.find((p) => p.id === selectedId) ?? null : null;
  const isChangingExisting = Boolean(currentPlayerId && selectedId && currentPlayerId !== selectedId);

  async function commitSelection() {
    if (!selectedId) return;
    if (isChangingExisting && !confirmingReplace) {
      setConfirmingReplace(true);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await onAssign(slotId, selectedId);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save player selection.');
      setConfirmingReplace(false);
    } finally {
      setBusy(false);
    }
  }

  async function commitRemove() {
    if (!confirmingRemove) {
      setConfirmingRemove(true);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await onAssign(slotId, null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to clear bracket position.');
      setConfirmingRemove(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="picker-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[540px] rounded-2xl bg-white shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#E60000] text-white px-6 py-4 flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-white/85">Admin Bracket Control</div>
            <h2 id="picker-modal-title" className="font-display font-extrabold text-3xl leading-tight">
              {meta.label}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close player picker"
            className="p-2 rounded-lg text-white/85 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Group Filter */}
        <div className="p-5 pb-3 space-y-3 border-b border-black/10">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search player name or ID (e.g. CSL-01)..."
              className="w-full rounded-xl border border-black/15 pl-10 pr-4 py-2.5 text-sm text-[#111111] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#E60000]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F5F5F5]">
            {(['all', 'A', 'B', 'C'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroupFilter(g)}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  groupFilter === g ? 'bg-[#111111] text-white' : 'text-[#111111] hover:bg-black/5'
                }`}
              >
                {g === 'all' ? 'All Groups' : `Group ${g}`}
              </button>
            ))}
          </div>
        </div>

        {/* Matching Registered Players */}
        <div className="overflow-y-auto flex-1 px-5 py-3 space-y-1.5 min-h-[220px] max-h-[340px]">
          {filteredPlayers.length === 0 ? (
            <div className="py-10 text-center text-sm text-neutral-500">
              No registered player matches &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filteredPlayers.map((player) => {
              const takenLabel = takenInStage.get(player.id);
              const isSelected = selectedId === player.id;
              const disabled = Boolean(takenLabel);

              return (
                <button
                  key={player.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setSelectedId(player.id);
                    setConfirmingReplace(false);
                    setConfirmingRemove(false);
                    setError(null);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors border ${
                    isSelected
                      ? 'bg-[#E60000]/10 border-[#E60000] cursor-pointer'
                      : disabled
                        ? 'bg-[#F5F5F5] border-transparent opacity-55 cursor-not-allowed'
                        : 'bg-white border-black/5 hover:bg-[#F5F5F5] cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar
                      name={player.name}
                      photoUrl={player.photoUrl}
                      sizeClass="w-11 h-11"
                      ringClass={isSelected ? 'ring-2 ring-[#E60000]' : 'ring-2 ring-black/10'}
                      textClass="text-sm"
                    />
                    <div className="min-w-0">
                      <div className="font-display font-bold text-lg leading-tight text-[#111111] truncate">
                        {player.name}
                      </div>
                      <div className="text-xs font-mono tabular-nums text-neutral-500">
                        {player.code} · Group {player.groupId}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {isSelected ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E60000]">
                        <Check className="w-4 h-4" />
                        Selected
                      </span>
                    ) : takenLabel ? (
                      <span className="text-[11px] text-neutral-500 font-medium">
                        In {takenLabel.replace(' · ', ' ')}
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Preview & Confirm */}
        <div className="p-5 pt-4 border-t border-black/10 bg-[#F5F5F5] space-y-3">
          {selectedPlayer ? (
            <div className="flex items-center gap-3 bg-white rounded-xl p-3 border border-black/10">
              <PlayerAvatar
                name={selectedPlayer.name}
                photoUrl={selectedPlayer.photoUrl}
                sizeClass="w-11 h-11"
                ringClass="ring-2 ring-[#E60000]"
                textClass="text-sm"
              />
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-neutral-500">Preview in {meta.label}</div>
                <div className="font-display font-bold text-lg text-[#111111] truncate">
                  {selectedPlayer.name}{' '}
                  <span className="font-mono text-xs font-normal text-neutral-500">
                    {selectedPlayer.code}
                  </span>
                </div>
              </div>
            </div>
          ) : null}

          {confirmingReplace && currentPlayer && selectedPlayer ? (
            <p className="text-xs font-semibold text-[#E60000]">
              Replace {currentPlayer.name} with {selectedPlayer.name}? Click Confirm again to save.
            </p>
          ) : null}

          {confirmingRemove && currentPlayer ? (
            <p className="text-xs font-semibold text-[#E60000]">
              Remove {currentPlayer.name} from {meta.label}? Click Remove again to confirm.
            </p>
          ) : null}

          {error ? <p className="text-xs font-semibold text-[#E60000]">{error}</p> : null}

          <div className="flex items-center justify-between gap-3">
            {currentPlayer ? (
              <button
                type="button"
                disabled={busy}
                onClick={commitRemove}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#E60000]/30 hover:bg-[#E60000]/10 text-[#E60000] text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {confirmingRemove ? 'Confirm Remove' : 'Remove'}
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-neutral-700 hover:text-[#111111] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedId || busy || (selectedId === currentPlayerId && !confirmingRemove)}
                onClick={commitSelection}
                className="px-5 py-2 rounded-lg bg-[#E60000] hover:bg-[#B80000] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {busy
                  ? 'Saving...'
                  : confirmingReplace
                    ? 'Confirm Replacement'
                    : 'Confirm Selection'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
