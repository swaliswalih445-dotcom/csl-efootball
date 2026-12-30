import { useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  GitBranch,
  Image as ImageIcon,
  Layers,
  Lock,
  LogOut,
  Plus,
  RotateCcw,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  type AuthStatus,
  type GroupId,
  type LeagueState,
  type PlayerStats,
  isValidImageUrl,
} from '../shared/types';
import {
  createPlayer,
  deletePlayer,
  deletePlayerImage,
  deletePlayerTeamImage,
  loginAdmin,
  logoutAdmin,
  optimizeImageFile,
  resetManualBracket,
  resetTournament,
  savePlayerImage,
  savePlayerTeamImage,
  setupAdminPassword,
  updateBracketMatch,
  updateBracketSlot,
  updateGroup,
  updatePlayer,
  uploadImageWithProgress,
} from '../lib/api';
import { AdminImageManager } from './AdminImageManager';
import { PlayerAvatar } from './PlayerAvatar';
import { TournamentBracket } from './TournamentBracket';

interface AdminDashboardProps {
  state: LeagueState;
  authStatus: AuthStatus;
  onAuthChange: (next: AuthStatus) => void;
  onStateChange: (next: LeagueState) => void;
  onBack: () => void;
}

type AdminTab = 'overview' | 'bracket' | 'players' | 'groups' | 'images' | 'settings';

export function AdminDashboard({
  state,
  authStatus,
  onAuthChange,
  onStateChange,
  onBack,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Feedback banner
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Player form state
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [pCode, setPCode] = useState('');
  const [pName, setPName] = useState('');
  const [pGroup, setPGroup] = useState<GroupId>('A');
  const [pSeed, setPSeed] = useState(1);
  const [pTagline, setPTagline] = useState('');
  const [pPhotoUrl, setPPhotoUrl] = useState<string | null>(null);
  const [pTeamImageUrl, setPTeamImageUrl] = useState<string | null>(null);
  const [pSwapTargetId, setPSwapTargetId] = useState('');
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoProgress, setPhotoProgress] = useState(0);
  const [teamUploading, setTeamUploading] = useState(false);
  const [teamProgress, setTeamProgress] = useState(0);
  const [playerSearch, setPlayerSearch] = useState('');
  const [playerGroupFilter, setPlayerGroupFilter] = useState<'ALL' | GroupId>('ALL');
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const teamInputRef = useRef<HTMLInputElement | null>(null);
  const playerFormRef = useRef<HTMLFormElement | null>(null);

  // Reset confirmation
  const [confirmReset, setConfirmReset] = useState(false);

  function showNotice(type: 'ok' | 'err', text: string) {
    setNotice({ type, text });
  }

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    if (authStatus.setupRequired && password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      if (authStatus.setupRequired) {
        await setupAdminPassword(password);
        onAuthChange({ setupRequired: false, envConfigured: false, authenticated: true });
      } else {
        await loginAdmin(password);
        onAuthChange({ ...authStatus, authenticated: true });
      }
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    await logoutAdmin();
    onAuthChange({ ...authStatus, authenticated: false });
  }

  function startEditPlayer(player: PlayerStats) {
    setEditingPlayerId(player.id);
    setPCode(player.code);
    setPName(player.name);
    setPGroup(player.groupId);
    setPSeed(player.seed);
    setPTagline(player.tagline ?? '');
    setPPhotoUrl(player.photoUrl ?? null);
    setPTeamImageUrl(player.teamImageUrl ?? null);
    setPSwapTargetId('');
    setNotice(null);
    playerFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function resetPlayerForm() {
    setEditingPlayerId(null);
    setPCode('');
    setPName('');
    setPGroup('A');
    setPSeed(1);
    setPTagline('');
    setPPhotoUrl(null);
    setPTeamImageUrl(null);
    setPSwapTargetId('');
    setPhotoProgress(0);
    setTeamProgress(0);
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
    }
    if (teamInputRef.current) {
      teamInputRef.current.value = '';
    }
  }

  async function handlePlayerPhotoChange(file: File | null) {
    if (!file) return;
    setNotice(null);
    setPhotoUploading(true);
    setPhotoProgress(5);
    try {
      const optimized = await optimizeImageFile(file);
      const uploaded = await uploadImageWithProgress(optimized, setPhotoProgress);
      setPPhotoUrl(uploaded.url);
      if (editingPlayerId) {
        const next = await savePlayerImage(editingPlayerId, uploaded.url);
        onStateChange(next);
        showNotice('ok', 'Profile photo updated.');
      } else {
        showNotice('ok', 'Profile photo ready. Click Add Player to save.');
      }
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Could not upload profile photo.');
    } finally {
      setPhotoUploading(false);
      setPhotoProgress(0);
      if (photoInputRef.current) {
        photoInputRef.current.value = '';
      }
    }
  }

  async function handleRemovePlayerPhoto() {
    setNotice(null);
    try {
      if (editingPlayerId) {
        const next = await deletePlayerImage(editingPlayerId);
        onStateChange(next);
        showNotice('ok', 'Profile photo removed.');
      }
      setPPhotoUrl(null);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Could not remove profile photo.');
    }
  }

  async function handlePlayerTeamImageChange(file: File | null) {
    if (!file) return;
    setNotice(null);
    setTeamUploading(true);
    setTeamProgress(5);
    try {
      const optimized = await optimizeImageFile(file, 640, 0.88);
      const uploaded = await uploadImageWithProgress(optimized, setTeamProgress);
      setPTeamImageUrl(uploaded.url);
      if (editingPlayerId) {
        const next = await savePlayerTeamImage(editingPlayerId, uploaded.url);
        onStateChange(next);
        showNotice('ok', 'Team image updated.');
      } else {
        showNotice('ok', 'Team image ready. Click Add Player to save.');
      }
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Could not upload team image.');
    } finally {
      setTeamUploading(false);
      setTeamProgress(0);
      if (teamInputRef.current) {
        teamInputRef.current.value = '';
      }
    }
  }

  async function handleRemovePlayerTeamImage() {
    setNotice(null);
    try {
      if (editingPlayerId) {
        const next = await deletePlayerTeamImage(editingPlayerId);
        onStateChange(next);
        showNotice('ok', 'Team image removed.');
      }
      setPTeamImageUrl(null);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Could not remove team image.');
    }
  }

  async function handlePlayerSubmit(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    try {
      const next = editingPlayerId
        ? await updatePlayer(editingPlayerId, {
            code: pCode,
            name: pName,
            groupId: pGroup,
            seed: Number(pSeed),
            tagline: pTagline,
            photoUrl: pPhotoUrl,
            teamImageUrl: pTeamImageUrl,
            ...(pSwapTargetId ? { swapWithPlayerId: pSwapTargetId } : {}),
          })
        : await createPlayer({
            code: pCode,
            name: pName,
            groupId: pGroup,
            seed: Number(pSeed),
            tagline: pTagline,
            photoUrl: pPhotoUrl,
            teamImageUrl: pTeamImageUrl,
          });
      onStateChange(next);
      showNotice(
        'ok',
        editingPlayerId
          ? pSwapTargetId
            ? 'Player updated and groups swapped.'
            : 'Player profile updated.'
          : 'Player added to roster.'
      );
      resetPlayerForm();
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Could not save player.');
    }
  }

  async function handleRemovePlayer(playerId: string, name: string) {
    setNotice(null);
    try {
      const next = await deletePlayer(playerId);
      onStateChange(next);
      if (editingPlayerId === playerId) {
        resetPlayerForm();
      }
      showNotice('ok', `Removed ${name} from the roster.`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Could not remove player.');
    }
  }

  async function handleGroupSave(groupId: GroupId, name: string, subtitle: string) {
    setNotice(null);
    try {
      const next = await updateGroup(groupId, { name, subtitle });
      onStateChange(next);
      showNotice('ok', `${name} details updated.`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Failed to update group.');
    }
  }

  async function handleResetTournament() {
    setNotice(null);
    try {
      const next = await resetTournament();
      onStateChange(next);
      setConfirmReset(false);
      showNotice('ok', 'Tournament results reset to fresh fixtures.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Failed to reset tournament.');
    }
  }

  // --- Auth Gate (Only Admin can edit data or upload images) ---
  if (!authStatus.authenticated) {
    return (
      <section className="max-w-[460px] mx-auto px-4 py-16">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#111111] hover:text-[#E60000] mb-8 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to League
        </button>

        <div className="rounded-2xl border border-black/10 bg-white p-8 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-[#E60000] text-white flex items-center justify-center mb-5">
            {authStatus.setupRequired ? <ShieldCheck className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
          </div>
          <h1 className="font-display font-extrabold text-3xl text-[#111111]">
            {authStatus.setupRequired ? 'Set Up Admin Access' : 'Admin Sign In'}
          </h1>
          <p className="text-sm text-neutral-600 mt-1.5">
            {authStatus.setupRequired
              ? 'Create the CSL Admin password to unlock player editing, match scoring, and image management. Once saved, this setup locks permanently.'
              : 'Enter the Admin password to manage players, groups, match results, bracket progression, and website images.'}
          </p>

          <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
            <label className="block">
              <span className="text-xs font-semibold text-neutral-700 block mb-1.5">
                {authStatus.setupRequired ? 'New Admin Password' : 'Admin Password'}
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={authStatus.setupRequired ? 6 : 1}
                placeholder={authStatus.setupRequired ? 'Minimum 6 characters' : 'Enter password'}
                className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E60000]"
              />
            </label>

            {authStatus.setupRequired ? (
              <label className="block">
                <span className="text-xs font-semibold text-neutral-700 block mb-1.5">
                  Confirm Password
                </span>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                  placeholder="Re-enter password"
                  className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E60000]"
                />
              </label>
            ) : null}

            {authError ? <p className="text-sm text-[#E60000] font-medium">{authError}</p> : null}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-2.5 rounded-lg bg-[#E60000] hover:bg-[#B80000] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {authBusy
                ? 'Verifying...'
                : authStatus.setupRequired
                  ? 'Create Admin Password'
                  : 'Sign In to Dashboard'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  const { summary, manualBracket } = state;
  const sfFilled = ['sf-1', 'sf-2', 'sf-3'].filter((k) => manualBracket.slots[k as 'sf-1' | 'sf-2' | 'sf-3']).length;
  const finalistsFilled = ['f-1', 'f-2'].filter((k) => manualBracket.slots[k as 'f-1' | 'f-2']).length;
  const bracketFilledCount = summary.qualifiedPlayers + sfFilled + finalistsFilled + (manualBracket.slots.champ ? 1 : 0);
  const bracketProgressPercent = Math.round((bracketFilledCount / 12) * 100);

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-black/10">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-[#E60000] mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Public League
          </button>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#111111] leading-none">
            Admin Dashboard
          </h1>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-black/15 hover:bg-[#F5F5F5] text-sm font-medium text-[#111111] transition-colors self-start sm:self-auto cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F5F5F5] overflow-x-auto mt-6 mb-8">
        {(
          [
            { id: 'overview', label: 'Overview', icon: Trophy },
            { id: 'bracket', label: 'Bracket', icon: GitBranch },
            { id: 'players', label: 'Players', icon: Users },
            { id: 'groups', label: 'Groups', icon: Layers },
            { id: 'images', label: 'Images', icon: ImageIcon },
            { id: 'settings', label: 'Reset', icon: RotateCcw },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setNotice(null);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active ? 'bg-[#E60000] text-white' : 'text-[#111111] hover:bg-black/5'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          );
        })}
      </div>

      {notice ? (
        <div
          className={`mb-6 rounded-xl px-4 py-3 text-sm font-medium flex items-center justify-between ${
            notice.type === 'ok'
              ? 'bg-[#F5F5F5] text-[#111111] border border-black/10'
              : 'bg-[#E60000]/10 text-[#E60000] border border-[#E60000]/25'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs underline ml-4 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* --- OVERVIEW --- */}
      {tab === 'overview' ? (
        <div className="space-y-8">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { label: 'Total Players', value: summary.totalPlayers },
              { label: 'Total Groups', value: summary.totalGroups },
              { label: 'Qualified', value: `${summary.qualifiedPlayers}/6` },
              { label: 'Semifinals', value: `${sfFilled}/3` },
              { label: 'Finalists', value: `${finalistsFilled}/2` },
              { label: 'Champion', value: manualBracket.slots.champ ? '1/1' : '0/1' },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-2xl border border-black/10 bg-white p-5"
              >
                <div className="text-xs font-medium text-neutral-500">{kpi.label}</div>
                <div className="font-display font-extrabold text-4xl tabular-nums text-[#111111] mt-1">
                  {kpi.value}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-black/10 bg-white p-6">
            <div className="flex items-center justify-between mb-3">
              <div className="font-display font-bold text-2xl text-[#111111]">
                Tournament Progress
              </div>
              <div className="font-mono font-bold text-lg tabular-nums text-[#E60000]">
                {bracketProgressPercent}%
              </div>
            </div>
            <div className="h-3 w-full rounded-full bg-[#F5F5F5] overflow-hidden">
              <div
                className="h-full bg-[#E60000] transition-[width] duration-300"
                style={{ width: `${bracketProgressPercent}%` }}
              />
            </div>
            <p className="text-xs text-neutral-500 mt-3">
              {bracketFilledCount} of 12 knockout bracket positions assigned by Admin.
            </p>
          </div>
        </div>
      ) : null}

      {/* --- BRACKET --- */}
      {tab === 'bracket' ? (
        <TournamentBracket
          players={state.players}
          manualBracket={state.manualBracket}
          siteImages={state.siteImages}
          isAdmin
          onSelectPlayer={() => {}}
          onAssignSlot={async (slotId, playerId) => {
            const next = await updateBracketSlot(slotId, playerId);
            onStateChange(next);
            showNotice('ok', 'Bracket position updated and saved.');
          }}
          onSaveMatch={async (key, payload) => {
            const next = await updateBracketMatch(key, payload);
            onStateChange(next);
            showNotice('ok', 'Bracket match result saved.');
          }}
          onResetBracket={async () => {
            const next = await resetManualBracket();
            onStateChange(next);
            showNotice('ok', 'Knockout positions cleared.');
          }}
        />
      ) : null}

      {/* --- PLAYERS --- */}
      {tab === 'players' ? (() => {
        const editingPlayer = editingPlayerId
          ? state.players.find((p) => p.id === editingPlayerId) ?? null
          : null;
        const targetGroupMembers = state.players.filter(
          (p) => p.groupId === pGroup && p.id !== editingPlayerId
        );
        const movingToDifferentGroup = Boolean(editingPlayer && editingPlayer.groupId !== pGroup);
        const q = playerSearch.trim().toLowerCase();
        const filteredPlayers = state.players.filter((p) => {
          if (playerGroupFilter !== 'ALL' && p.groupId !== playerGroupFilter) return false;
          if (!q) return true;
          return (
            p.name.toLowerCase().includes(q) ||
            p.code.toLowerCase().includes(q) ||
            `group ${p.groupId.toLowerCase()}`.includes(q)
          );
        });

        return (
          <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-8 items-start">
            <form
              ref={playerFormRef}
              onSubmit={handlePlayerSubmit}
              className="rounded-2xl border border-black/10 bg-[#F5F5F5] p-5 space-y-4 lg:sticky lg:top-20"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-2xl text-[#111111]">
                  {editingPlayer ? 'Edit Player' : 'Add Player'}
                </h2>
                {editingPlayer ? (
                  <button
                    type="button"
                    onClick={resetPlayerForm}
                    aria-label="Cancel editing"
                    className="p-1.5 rounded-lg hover:bg-black/10 text-neutral-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                ) : null}
              </div>

              {/* Profile Photo Upload / Replace / Remove */}
              <div className="rounded-xl border border-black/10 bg-white p-3.5 space-y-3">
                <div className="flex items-center gap-3.5">
                  <PlayerAvatar
                    name={pName || editingPlayer?.name || 'Player'}
                    photoUrl={pPhotoUrl}
                    sizeClass="w-16 h-16"
                    ringClass="ring-2 ring-[#E60000]/30"
                    textClass="text-lg"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="text-xs font-semibold text-[#111111]">
                      Profile Photo
                    </div>
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => handlePlayerPhotoChange(e.target.files?.[0] ?? null)}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={photoUploading}
                        onClick={() => photoInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] hover:bg-[#E60000] text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        {photoUploading
                          ? `Uploading ${photoProgress}%`
                          : pPhotoUrl
                            ? 'Change Photo'
                            : 'Upload Photo'}
                      </button>
                      {pPhotoUrl ? (
                        <button
                          type="button"
                          disabled={photoUploading}
                          onClick={handleRemovePlayerPhoto}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E60000]/30 text-[#E60000] hover:bg-[#E60000]/10 text-xs font-semibold cursor-pointer disabled:opacity-60"
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
                {photoUploading ? (
                  <div className="h-1.5 w-full rounded-full bg-[#F5F5F5] overflow-hidden">
                    <div
                      className="h-full bg-[#E60000] transition-[width] duration-150"
                      style={{ width: `${photoProgress}%` }}
                    />
                  </div>
                ) : null}
              </div>

              {/* Team Image / Club Crest Upload / Replace / Remove */}
              <div className="rounded-xl border border-black/10 bg-white p-3.5 space-y-3">
                <div className="flex items-center gap-3.5">
                  <div className="w-16 h-16 rounded-xl bg-[#F5F5F5] border border-black/10 flex items-center justify-center overflow-hidden p-1.5 shrink-0">
                    {isValidImageUrl(pTeamImageUrl) ? (
                      <img
                        src={pTeamImageUrl!}
                        alt="Team crest preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Shield className="w-6 h-6 text-neutral-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="text-xs font-semibold text-[#111111]">
                      Team Image / Logo
                    </div>
                    <input
                      ref={teamInputRef}
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => handlePlayerTeamImageChange(e.target.files?.[0] ?? null)}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={teamUploading}
                        onClick={() => teamInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] hover:bg-[#E60000] text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        {teamUploading
                          ? `Uploading ${teamProgress}%`
                          : pTeamImageUrl
                            ? 'Change Team'
                            : 'Add Team Image'}
                      </button>
                      {pTeamImageUrl ? (
                        <button
                          type="button"
                          disabled={teamUploading}
                          onClick={handleRemovePlayerTeamImage}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E60000]/30 text-[#E60000] hover:bg-[#E60000]/10 text-xs font-semibold cursor-pointer disabled:opacity-60"
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
                {teamUploading ? (
                  <div className="h-1.5 w-full rounded-full bg-[#F5F5F5] overflow-hidden">
                    <div
                      className="h-full bg-[#E60000] transition-[width] duration-150"
                      style={{ width: `${teamProgress}%` }}
                    />
                  </div>
                ) : null}
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-neutral-700 block mb-1">Player Name</span>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="Full gamer name"
                  className="w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E60000]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-neutral-700 block mb-1">Player ID</span>
                <input
                  type="text"
                  required
                  value={pCode}
                  onChange={(e) => setPCode(e.target.value)}
                  placeholder="CSL-13"
                  className="w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#E60000]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-semibold text-neutral-700 block mb-1">Group</span>
                  <select
                    value={pGroup}
                    onChange={(e) => {
                      setPGroup(e.target.value as GroupId);
                      setPSwapTargetId('');
                    }}
                    className="w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E60000]"
                  >
                    {(['A', 'B', 'C'] as GroupId[]).map((gid) => {
                      const count = state.players.filter((p) => p.groupId === gid).length;
                      return (
                        <option key={gid} value={gid}>
                          Group {gid} ({count})
                        </option>
                      );
                    })}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-neutral-700 block mb-1">Seed</span>
                  <select
                    value={pSeed}
                    onChange={(e) => setPSeed(Number(e.target.value))}
                    className="w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#E60000]"
                  >
                    {[1, 2, 3, 4].map((s) => (
                      <option key={s} value={s}>
                        #{s}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {movingToDifferentGroup && targetGroupMembers.length > 0 ? (
                <label className="block rounded-xl border border-black/10 bg-white p-3 space-y-1.5">
                  <span className="text-xs font-semibold text-[#111111] block">
                    Swap with Group {pGroup} player (optional)
                  </span>
                  <select
                    value={pSwapTargetId}
                    onChange={(e) => setPSwapTargetId(e.target.value)}
                    className="w-full rounded-lg border border-black/15 bg-white px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E60000]"
                  >
                    <option value="">Move directly (keep others in Group {pGroup})</option>
                    {targetGroupMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        Swap with {m.name} ({m.code} · #{m.seed})
                      </option>
                    ))}
                  </select>
                  <span className="block text-[11px] text-neutral-500">
                    Choose a player to trade groups evenly (4 per group), or move directly.
                  </span>
                </label>
              ) : null}

              <label className="block">
                <span className="text-xs font-semibold text-neutral-700 block mb-1">Profile Bio / Note</span>
                <input
                  type="text"
                  value={pTagline}
                  onChange={(e) => setPTagline(e.target.value)}
                  placeholder="Optional short playstyle note"
                  className="w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E60000]"
                />
              </label>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={photoUploading}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#E60000] hover:bg-[#B80000] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  {editingPlayer ? 'Save Changes' : 'Add Player'}
                </button>
                {editingPlayer ? (
                  <button
                    type="button"
                    onClick={resetPlayerForm}
                    className="px-3 py-2.5 rounded-lg bg-white border border-black/15 text-sm font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                ) : null}
              </div>
            </form>

            <div className="space-y-4">
              {/* Search & Group Filter */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={playerSearch}
                    onChange={(e) => setPlayerSearch(e.target.value)}
                    placeholder="Search player name or ID..."
                    className="w-full rounded-xl border border-black/15 bg-white pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E60000]"
                  />
                </div>
                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F5F5F5] shrink-0">
                  {(['ALL', 'A', 'B', 'C'] as const).map((gid) => (
                    <button
                      key={gid}
                      type="button"
                      onClick={() => setPlayerGroupFilter(gid)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        playerGroupFilter === gid
                          ? 'bg-[#111111] text-white'
                          : 'text-[#111111] hover:bg-black/5'
                      }`}
                    >
                      {gid === 'ALL' ? 'All' : `Grp ${gid}`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-black/10 border-y border-black/10">
                {filteredPlayers.length === 0 ? (
                  <div className="py-10 text-center text-sm text-neutral-500">
                    No players match your filter.
                  </div>
                ) : (
                  filteredPlayers.map((p) => {
                    const isEditing = editingPlayerId === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`py-3.5 px-3 flex items-center justify-between gap-4 transition-colors ${
                          isEditing ? 'bg-[#E60000]/5' : 'hover:bg-[#F5F5F5]/60'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <PlayerAvatar
                            name={p.name}
                            photoUrl={p.photoUrl}
                            sizeClass="w-12 h-12"
                            ringClass={isEditing ? 'ring-2 ring-[#E60000]' : 'ring-2 ring-[#E60000]/25'}
                            textClass="text-sm"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-semibold text-sm text-[#111111] truncate">{p.name}</span>
                              {isValidImageUrl(p.teamImageUrl) ? (
                                <img
                                  src={p.teamImageUrl!}
                                  alt={`${p.name} team`}
                                  referrerPolicy="no-referrer"
                                  className="w-5 h-5 rounded object-contain bg-white ring-1 ring-black/10 p-0.5 shrink-0"
                                />
                              ) : null}
                            </div>
                            <div className="text-xs text-neutral-500 font-mono tabular-nums">
                              {p.code} · Group {p.groupId} · Seed #{p.seed}
                            </div>
                            {p.tagline ? (
                              <div className="text-xs text-neutral-500 truncate mt-0.5">{p.tagline}</div>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditPlayer(p)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                              isEditing
                                ? 'bg-[#E60000] text-white'
                                : 'bg-[#F5F5F5] hover:bg-black/10 text-[#111111]'
                            }`}
                          >
                            {isEditing ? 'Editing' : 'Edit'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemovePlayer(p.id, p.name)}
                            className="p-1.5 rounded-lg hover:bg-[#E60000]/10 text-[#E60000] cursor-pointer"
                            aria-label={`Delete ${p.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        );
      })() : null}

      {/* --- GROUPS --- */}
      {tab === 'groups' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {state.groups.map((grp) => {
            const members = state.players.filter((p) => p.groupId === grp.id);
            return (
              <form
                key={grp.id}
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  handleGroupSave(
                    grp.id,
                    String(fd.get('name') ?? grp.name),
                    String(fd.get('subtitle') ?? grp.subtitle)
                  );
                }}
                className="rounded-2xl border border-black/10 bg-white p-5 space-y-4"
              >
                <div className="font-display font-bold text-2xl text-[#E60000]">
                  Group {grp.id} ({members.length}/4)
                </div>
                <label className="block">
                  <span className="text-xs font-semibold text-neutral-600 block mb-1">Title</span>
                  <input
                    name="name"
                    defaultValue={grp.name}
                    className="w-full rounded-lg border border-black/15 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E60000]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-neutral-600 block mb-1">Subtitle</span>
                  <input
                    name="subtitle"
                    defaultValue={grp.subtitle}
                    className="w-full rounded-lg border border-black/15 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E60000]"
                  />
                </label>
                <div className="text-xs text-neutral-600 space-y-1.5">
                  {members.map((m) => (
                    <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg bg-[#F5F5F5] px-2.5 py-1.5">
                      <span className="font-mono tabular-nums truncate">
                        #{m.seed} {m.name} ({m.code})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setTab('players');
                          startEditPlayer(m);
                        }}
                        className="text-[11px] font-semibold text-[#E60000] hover:underline shrink-0 cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between gap-2 pt-2">
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#E60000] hover:bg-[#B80000] text-white text-xs font-semibold cursor-pointer"
                  >
                    Save Group
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('images')}
                    className="text-xs font-semibold text-[#111111] hover:text-[#E60000] cursor-pointer"
                  >
                    Change Image
                  </button>
                </div>
              </form>
            );
          })}
        </div>
      ) : null}

      {/* --- IMAGES --- */}
      {tab === 'images' ? (
        <AdminImageManager state={state} onStateChange={onStateChange} />
      ) : null}

      {/* --- RESET / SETTINGS --- */}
      {tab === 'settings' ? (
        <div className="max-w-[560px] rounded-2xl border border-black/10 bg-white p-6 space-y-4">
          <h2 className="font-display font-bold text-2xl text-[#111111]">
            Reset Tournament Results
          </h2>
          <p className="text-sm text-neutral-600">
            This clears all match scores, knockout winners, and custom fixtures while preserving your 12 players, group setup, and uploaded images.
          </p>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E60000] hover:bg-[#B80000] text-white text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reset Tournament Results
            </button>
          ) : (
            <div className="rounded-xl bg-[#E60000]/5 border border-[#E60000]/25 p-4 space-y-3">
              <p className="text-sm font-semibold text-[#E60000]">
                Confirm permanent reset of all match results and bracket progression?
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleResetTournament}
                  className="px-4 py-2 rounded-lg bg-[#E60000] hover:bg-[#B80000] text-white text-sm font-semibold cursor-pointer"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-4 py-2 rounded-lg bg-white border border-black/15 text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
