import { useEffect, useRef, useState } from 'react';
import { Check, ImagePlus, Trash2, UploadCloud, X } from 'lucide-react';
import {
  type LeagueState,
  type SiteImageMeta,
  type WebsiteImageSlot,
  isValidImageUrl,
} from '../shared/types';
import {
  deletePlayerImage,
  deletePlayerTeamImage,
  deleteSiteImage,
  optimizeImageFile,
  savePlayerImage,
  savePlayerTeamImage,
  saveSiteImage,
  uploadImageWithProgress,
} from '../lib/api';

interface AdminImageManagerProps {
  state: LeagueState;
  onStateChange: (next: LeagueState) => void;
}

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

interface UploadTileProps {
  title: string;
  subtitle: string;
  currentUrl: string | null;
  aspectClass: string;
  roundPreview?: boolean;
  onCommitUpload: (url: string) => Promise<void>;
  onDelete: () => Promise<void>;
}

function ImageUploadTile({
  title,
  subtitle,
  currentUrl,
  aspectClass,
  roundPreview = false,
  onCommitUpload,
  onDelete,
}: UploadTileProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [currentUrl, previewUrl]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function clearPending() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPendingFile(null);
    setProgress(0);
    if (inputRef.current) inputRef.current.value = '';
  }

  function handleSelectedFile(file: File | null | undefined) {
    if (!file) return;
    setError(null);
    setSuccess(null);
    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      setError('Unsupported format. Upload JPG, JPEG, PNG, or WEBP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image is larger than 5 MB. Please choose a smaller file.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setProgress(0);
  }

  async function handleSave() {
    if (!pendingFile) return;
    setError(null);
    setSuccess(null);
    setBusy(true);
    setProgress(5);
    try {
      const optimized = await optimizeImageFile(pendingFile, roundPreview ? 640 : 1440, 0.86);
      const uploaded = await uploadImageWithProgress(optimized, (pct) => setProgress(pct));
      await onCommitUpload(uploaded.url);
      clearPending();
      setSuccess('Image saved and synced.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove() {
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      await onDelete();
      clearPending();
      setSuccess('Image removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete image.');
    } finally {
      setBusy(false);
    }
  }

  const displayUrl = previewUrl ?? (isValidImageUrl(currentUrl) ? currentUrl : null);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files?.[0];
        handleSelectedFile(file);
      }}
      className={`rounded-2xl border bg-white p-4 flex flex-col gap-3 transition-colors ${
        dragging ? 'border-[#E60000] bg-[#E60000]/5' : 'border-black/10'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold text-sm text-[#111111] truncate">{title}</div>
          <div className="text-xs text-neutral-500 truncate">{subtitle}</div>
        </div>
        {pendingFile ? (
          <span className="text-[11px] font-semibold text-[#E60000] shrink-0">Unsaved</span>
        ) : null}
      </div>

      {/* Visual preview / drop zone */}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className={`relative w-full ${aspectClass} rounded-xl bg-[#F5F5F5] border border-dashed border-black/15 hover:border-[#E60000] flex items-center justify-center overflow-hidden transition-colors cursor-pointer group`}
      >
        {displayUrl && !imgFailed ? (
          roundPreview ? (
            <div className="w-24 h-24 rounded-full overflow-hidden ring-4 ring-white shadow-md">
              <img
                src={displayUrl}
                alt={title}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-top"
              />
            </div>
          ) : (
            <img
              src={displayUrl}
              alt={title}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          )
        ) : (
          <div className="flex flex-col items-center gap-1.5 text-neutral-500 px-3 text-center">
            <UploadCloud className="w-6 h-6 text-[#E60000]" />
            <span className="text-xs font-medium">Drop JPG, PNG, or WEBP here</span>
          </div>
        )}

        <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <span className="text-xs font-semibold text-white inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E60000]">
            <ImagePlus className="w-3.5 h-3.5" />
            {displayUrl ? 'Replace Image' : 'Browse Files'}
          </span>
        </div>
      </button>

      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => handleSelectedFile(e.target.files?.[0])}
      />

      {/* Upload progress */}
      {busy && progress > 0 ? (
        <div className="space-y-1">
          <div className="h-1.5 w-full bg-[#F5F5F5] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#E60000] transition-[width] duration-150"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="text-[11px] font-mono tabular-nums text-neutral-500 text-right">
            {progress}%
          </div>
        </div>
      ) : null}

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {pendingFile ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={handleSave}
              className="flex-1 px-3 py-1.5 rounded-lg bg-[#E60000] hover:bg-[#B80000] text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {busy ? 'Uploading...' : 'Save Changes'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={clearPending}
              className="px-2.5 py-1.5 rounded-lg bg-[#F5F5F5] hover:bg-black/10 text-[#111111] text-xs font-medium cursor-pointer"
              aria-label="Cancel preview"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className="flex-1 px-3 py-1.5 rounded-lg bg-[#111111] hover:bg-[#E60000] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {currentUrl ? 'Replace' : 'Upload'}
            </button>
            {currentUrl ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleRemove}
                className="px-2.5 py-1.5 rounded-lg bg-[#F5F5F5] hover:bg-[#E60000]/10 text-[#E60000] text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1"
                title="Delete image"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </>
        )}
      </div>

      {error ? <p className="text-xs text-[#E60000] font-medium">{error}</p> : null}
      {success ? (
        <p className="text-xs text-[#111111] font-medium inline-flex items-center gap-1">
          <Check className="w-3.5 h-3.5 text-[#E60000]" />
          {success}
        </p>
      ) : null}
    </div>
  );
}

export function AdminImageManager({ state, onStateChange }: AdminImageManagerProps) {
  const [section, setSection] = useState<'players' | 'teams' | 'website'>('players');

  async function handleCommitPlayer(playerId: string, url: string) {
    const next = await savePlayerImage(playerId, url);
    onStateChange(next);
  }

  async function handleDeletePlayer(playerId: string) {
    const next = await deletePlayerImage(playerId);
    onStateChange(next);
  }

  async function handleCommitTeam(playerId: string, url: string) {
    const next = await savePlayerTeamImage(playerId, url);
    onStateChange(next);
  }

  async function handleDeleteTeam(playerId: string) {
    const next = await deletePlayerTeamImage(playerId);
    onStateChange(next);
  }

  async function handleCommitSite(slot: WebsiteImageSlot, url: string) {
    const next = await saveSiteImage(slot, url);
    onStateChange(next);
  }

  async function handleDeleteSite(slot: WebsiteImageSlot) {
    const next = await deleteSiteImage(slot);
    onStateChange(next);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display font-bold text-2xl text-[#111111]">
            Image Management System
          </h3>
          <p className="text-sm text-neutral-600 mt-0.5">
            Upload, replace, or delete player portraits, team logos, and website graphics. Changes sync live across every view.
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F5F5F5] shrink-0">
          <button
            type="button"
            onClick={() => setSection('players')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              section === 'players' ? 'bg-[#E60000] text-white' : 'text-[#111111] hover:bg-black/5'
            }`}
          >
            Player Photos ({state.players.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('teams')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              section === 'teams' ? 'bg-[#E60000] text-white' : 'text-[#111111] hover:bg-black/5'
            }`}
          >
            Team Images ({state.players.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('website')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              section === 'website' ? 'bg-[#E60000] text-white' : 'text-[#111111] hover:bg-black/5'
            }`}
          >
            Website Images ({state.siteImageMeta.length})
          </button>
        </div>
      </div>

      {section === 'players' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {state.players.map((player) => (
            <ImageUploadTile
              key={player.id}
              title={player.name}
              subtitle={`${player.code} · Group ${player.groupId} · Seed #${player.seed}`}
              currentUrl={player.photoUrl}
              aspectClass="h-36"
              roundPreview
              onCommitUpload={(url) => handleCommitPlayer(player.id, url)}
              onDelete={() => handleDeletePlayer(player.id)}
            />
          ))}
        </div>
      ) : section === 'teams' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {state.players.map((player) => (
            <ImageUploadTile
              key={player.id}
              title={`${player.name} — Team`}
              subtitle={`${player.code} · Group ${player.groupId} · Club / Team Logo`}
              currentUrl={player.teamImageUrl ?? null}
              aspectClass="h-36"
              onCommitUpload={(url) => handleCommitTeam(player.id, url)}
              onDelete={() => handleDeleteTeam(player.id)}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {state.siteImageMeta.map((item: SiteImageMeta) => (
            <ImageUploadTile
              key={item.slot}
              title={item.label}
              subtitle={`${item.aspectHint} · ${item.description}`}
              currentUrl={item.url}
              aspectClass="h-40"
              onCommitUpload={(url) => handleCommitSite(item.slot, url)}
              onDelete={() => handleDeleteSite(item.slot)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
