import { useEffect, useState } from 'react';
import { ArrowRight, Menu, Search, Trophy, X } from 'lucide-react';
import {
  type AuthStatus,
  type GroupId,
  type LeagueState,
  isValidImageUrl,
} from './shared/types';
import {
  fetchAuthStatus,
  fetchLeagueState,
  resetManualBracket,
  updateBracketMatch,
  updateBracketSlot,
} from './lib/api';
import { PlayerCard } from './components/PlayerCard';
import { PlayerDetailView } from './components/PlayerDetailView';
import { GroupSection } from './components/GroupSection';
import { TournamentBracket } from './components/TournamentBracket';
import { AdminDashboard } from './components/AdminDashboard';
import { PlayerAvatar } from './components/PlayerAvatar';

type ActiveView = 'home' | 'players' | 'groups' | 'bracket' | 'player' | 'admin';

export default function App() {
  const [league, setLeague] = useState<LeagueState | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    setupRequired: false,
    envConfigured: false,
    authenticated: false,
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [view, setView] = useState<ActiveView>('home');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [publicSearch, setPublicSearch] = useState('');
  const [publicGroupFilter, setPublicGroupFilter] = useState<'ALL' | GroupId>('ALL');

  async function loadInitial() {
    setLoading(true);
    setLoadError(null);
    try {
      const [stateRes, authRes] = await Promise.all([fetchLeagueState(), fetchAuthStatus()]);
      setLeague(stateRes);
      setAuthStatus(authRes);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load league data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInitial();
  }, []);

  function navigateTo(nextView: ActiveView) {
    setView(nextView);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openPlayer(playerId: string) {
    setSelectedPlayerId(playerId);
    setView('player');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const selectedPlayer =
    league && selectedPlayerId
      ? league.players.find((p) => p.id === selectedPlayerId) ?? null
      : null;

  const champion =
    league && league.summary.championId
      ? league.players.find((p) => p.id === league.summary.championId) ?? null
      : null;

  const logoUrl = league?.siteImages.logo ?? null;
  const bannerUrl = league?.siteImages.banner ?? null;
  const heroBgUrl = league?.siteImages.heroBackground ?? null;
  const trophyUrl = league?.siteImages.trophy ?? null;
  const championImgUrl = league?.siteImages.championImage ?? null;

  const navItems: Array<{ id: ActiveView; label: string }> = [
    { id: 'home', label: 'Home' },
    { id: 'players', label: 'Players' },
    { id: 'groups', label: 'Groups' },
    { id: 'bracket', label: 'Bracket' },
  ];

  const filteredPublicPlayers = league
    ? league.players.filter((p) => {
        if (publicGroupFilter !== 'ALL' && p.groupId !== publicGroupFilter) return false;
        const q = publicSearch.trim().toLowerCase();
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          `group ${p.groupId.toLowerCase()}`.includes(q)
        );
      })
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFB] text-[#111111]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-xl border-b border-black/[0.06]">
        <div className="max-w-[1280px] mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Brand mark */}
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="inline-flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-85"
          >
            {isValidImageUrl(logoUrl) ? (
              <img
                src={logoUrl!}
                alt="CSL Logo"
                referrerPolicy="no-referrer"
                className="h-11 w-auto max-w-[120px] rounded-md object-contain"
              />
            ) : (
              <span className="font-display font-extrabold text-[26px] tracking-tight text-[#E60000] leading-none">
                CSL
              </span>
            )}
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-semibold">
            {navItems.map((item) => {
              const active = view === item.id || (item.id === 'players' && view === 'player');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-[#E60000]' : 'text-[#111111]/80 hover:text-[#111111]'
                  }`}
                >
                  {item.label}
                  <span
                    className={`absolute left-0 right-0 -bottom-[3px] h-[2px] rounded-full bg-[#E60000] transition-opacity duration-150 ${
                      active ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigateTo('admin')}
              className="px-4 py-2 rounded-lg bg-[#E60000] hover:bg-[#B80000] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 shadow-[0_8px_18px_-8px_rgba(230,0,0,0.75)] transition-[background-color,box-shadow] cursor-pointer"
            >
              {authStatus.authenticated ? 'Dashboard' : 'Admin'}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-lg text-[#111111] hover:bg-[#F5F5F5] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen ? (
          <div className="md:hidden border-t border-black/10 bg-white px-4 py-3 flex flex-col gap-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`text-left px-3 py-2.5 rounded-lg text-sm font-semibold cursor-pointer ${
                  view === item.id ? 'bg-[#E60000] text-white' : 'text-[#111111] hover:bg-[#F5F5F5]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : null}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {loading ? (
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-[112px] rounded-2xl bg-[#F5F5F5] animate-pulse" />
              ))}
            </div>
          </div>
        ) : loadError || !league ? (
          <div className="max-w-[540px] mx-auto px-4 py-20 text-center space-y-4">
            <h1 className="font-display font-bold text-3xl text-[#111111]">
              Unable to load league data
            </h1>
            <p className="text-sm text-neutral-600">{loadError}</p>
            <button
              type="button"
              onClick={loadInitial}
              className="px-5 py-2.5 rounded-lg bg-[#E60000] text-white text-sm font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : view === 'admin' ? (
          <AdminDashboard
            state={league}
            authStatus={authStatus}
            onAuthChange={setAuthStatus}
            onStateChange={setLeague}
            onBack={() => navigateTo('home')}
          />
        ) : view === 'player' && selectedPlayer ? (
          <PlayerDetailView
            player={selectedPlayer}
            manualBracket={league.manualBracket}
            onBack={() => navigateTo('players')}
          />
        ) : view === 'players' ? (
          <section className="csl-fade-up max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
              <div>
                <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-[#111111] leading-none">
                  League Players
                </h1>
                <p className="text-sm text-neutral-600 mt-2">
                  Select any contender card to inspect stats, team crest, and bracket positions.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={publicSearch}
                    onChange={(e) => setPublicSearch(e.target.value)}
                    placeholder="Search name or ID..."
                    className="w-full sm:w-56 rounded-xl border border-black/10 bg-white pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E60000]"
                  />
                </div>
                <div className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.05]">
                  {(['ALL', 'A', 'B', 'C'] as const).map((gid) => (
                    <button
                      key={gid}
                      type="button"
                      onClick={() => setPublicGroupFilter(gid)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        publicGroupFilter === gid
                          ? 'bg-[#111111] text-white shadow-sm'
                          : 'text-[#111111]/75 hover:text-[#111111]'
                      }`}
                    >
                      {gid === 'ALL' ? 'All' : `Group ${gid}`}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {filteredPublicPlayers.length === 0 ? (
              <div className="rounded-2xl bg-white border border-black/[0.06] py-16 text-center text-sm text-neutral-500">
                No players match your search.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {filteredPublicPlayers.map((player) => (
                  <PlayerCard key={player.id} player={player} onSelect={openPlayer} />
                ))}
              </div>
            )}
          </section>
        ) : view === 'groups' ? (
          <section className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="mb-8">
              <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-[#111111] leading-none">
                Group Standings
              </h1>
              <p className="text-sm text-neutral-600 mt-2">
                Three groups of four players. Top winners advance directly into the knockout bracket.
              </p>
            </div>
            <GroupSection
              groups={league.groups}
              players={league.players}
              onSelectPlayer={openPlayer}
            />
          </section>
        ) : view === 'bracket' ? (
          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="mb-8">
              <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-[#111111] leading-none">
                Tournament Bracket
              </h1>
              <p className="text-sm text-neutral-600 mt-2">
                {authStatus.authenticated
                  ? 'Admin controls are active. Click any red circle to search and assign any registered player across every stage.'
                  : '12 Players → 6 Qualified → 3 Semifinals → Final → Champion. Scroll horizontally on smaller screens.'}
              </p>
            </div>
            <TournamentBracket
              players={league.players}
              manualBracket={league.manualBracket}
              siteImages={league.siteImages}
              isAdmin={authStatus.authenticated}
              onSelectPlayer={openPlayer}
              onAssignSlot={async (slotId, playerId) => {
                const next = await updateBracketSlot(slotId, playerId);
                setLeague(next);
              }}
              onSaveMatch={async (key, payload) => {
                const next = await updateBracketMatch(key, payload);
                setLeague(next);
              }}
              onResetBracket={async () => {
                const next = await resetManualBracket();
                setLeague(next);
              }}
            />
          </section>
        ) : (
          /* --- HOME VIEW --- */
          <>
            {/* Hero Section */}
            <section className="relative overflow-hidden bg-[#0D0D10] text-white">
              {isValidImageUrl(heroBgUrl) ? (
                <img
                  src={heroBgUrl!}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-30"
                />
              ) : null}
              <div className="absolute inset-0 csl-surface-grid opacity-60" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0D0D10] via-[#0D0D10]/85 to-[#0D0D10]/50" />
              <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#E60000]/20 blur-3xl pointer-events-none" />
              <div className="absolute -bottom-24 right-0 w-96 h-96 rounded-full bg-blue-600/15 blur-3xl pointer-events-none" />

              <div className="relative max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
                <div className="lg:col-span-7 flex flex-col justify-center">
                  <div className="text-xs font-mono text-white/70 tracking-wide">
                    {league.seasonSubtitle}
                  </div>
                  <h1 className="font-display font-extrabold text-[clamp(3rem,5.4vw,4.75rem)] leading-[0.93] tracking-tight mt-3 text-balance">
                    CSL{' '}
                    <span className="bg-gradient-to-r from-white via-white to-[#FF4D4D] bg-clip-text text-transparent">
                      eFootball League
                    </span>
                  </h1>
                  <p className="mt-5 text-base text-white/75 max-w-xl leading-relaxed">
                    Twelve contenders compete across three groups for knockout qualification and the championship trophy. Explore the tournament bracket, track group standings, and crown the champion.
                  </p>
                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigateTo('bracket')}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#E60000] hover:bg-[#C80000] text-white text-sm font-semibold shadow-[0_14px_28px_-12px_rgba(230,0,0,0.8)] transition-[background-color,transform] hover:-translate-y-0.5 cursor-pointer"
                    >
                      View Bracket
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('players')}
                      className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/15 ring-1 ring-inset ring-white/15 text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      Browse Players
                    </button>
                  </div>
                </div>

                {/* Right Media Showcase */}
                <div className="lg:col-span-5 flex items-center">
                  <div className="relative w-full h-72 lg:h-full min-h-[290px] rounded-3xl overflow-hidden ring-1 ring-white/15 bg-black shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)]">
                    {isValidImageUrl(bannerUrl) ? (
                      <img
                        src={bannerUrl!}
                        alt="CSL eFootball Tournament Arena"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                    {isValidImageUrl(logoUrl) ? (
                      <img
                        src={logoUrl!}
                        alt="CSL Championship Sports League"
                        referrerPolicy="no-referrer"
                        className="absolute top-4 left-4 h-14 w-auto rounded-lg object-contain drop-shadow-[0_6px_16px_rgba(0,0,0,0.75)]"
                      />
                    ) : null}
                    <div className="absolute bottom-4 left-4 right-4 rounded-2xl bg-black/55 backdrop-blur-md ring-1 ring-white/15 px-4 py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-[11px] font-mono text-white/70">
                          {champion ? 'Champion Crowned' : 'Tournament Status'}
                        </div>
                        <div className="font-display font-bold text-2xl text-white truncate leading-tight">
                          {champion ? champion.name : `${league.summary.qualifiedPlayers}/6 Qualified`}
                        </div>
                      </div>
                      {isValidImageUrl(trophyUrl) ? (
                        <img
                          src={trophyUrl!}
                          alt="CSL Trophy"
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-xl object-cover ring-2 ring-white/60 shrink-0"
                        />
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Full-width League Summary Strip */}
            <section className="border-b border-black/[0.06] bg-white">
              <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8 md:divide-x divide-black/[0.06]">
                <div>
                  <div className="text-xs font-medium text-neutral-500">Players</div>
                  <div className="font-display font-extrabold text-4xl tabular-nums text-[#111111] mt-0.5">
                    {league.summary.totalPlayers}
                  </div>
                </div>
                <div className="md:pl-8">
                  <div className="text-xs font-medium text-neutral-500">Groups</div>
                  <div className="font-display font-extrabold text-4xl tabular-nums text-[#111111] mt-0.5">
                    {league.summary.totalGroups}
                  </div>
                </div>
                <div className="md:pl-8">
                  <div className="text-xs font-medium text-neutral-500">Qualified</div>
                  <div className="font-display font-extrabold text-4xl tabular-nums text-[#E60000] mt-0.5">
                    {league.summary.qualifiedPlayers}
                    <span className="text-xl text-neutral-400 font-bold"> / 6</span>
                  </div>
                </div>
                <div className="md:pl-8">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-medium text-neutral-500">Progress</span>
                    <span className="font-mono text-xs font-bold tabular-nums text-[#111111]">
                      {league.summary.progressPercent}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-black/[0.06] overflow-hidden mt-3">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#E60000] to-[#FF4D4D] transition-[width] duration-300"
                      style={{ width: `${league.summary.progressPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Section 1: 4x3 Player Profile Cards Grid */}
            <section className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
              <div className="flex items-end justify-between gap-4 mb-8">
                <div>
                  <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-[#111111] leading-none">
                    CSL Players
                  </h2>
                  <p className="text-sm text-neutral-600 mt-1.5">
                    12 league contenders across Groups A, B, and C. Click any card for full details.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('players')}
                  className="inline-flex items-center gap-1 text-sm font-semibold text-[#E60000] hover:gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  View All
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {league.players.map((player) => (
                  <PlayerCard key={player.id} player={player} onSelect={openPlayer} />
                ))}
              </div>
            </section>

            {/* Section 2: Tournament Bracket */}
            <section className="bg-white py-16 border-y border-black/[0.06]">
              <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                  <div>
                    <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-[#111111] leading-none">
                      Tournament Bracket
                    </h2>
                    <p className="text-sm text-neutral-600 mt-1.5">
                      12 Players → 6 Qualified → 3 Semifinals → Final → Champion.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo('bracket')}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-[#E60000] hover:gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open Bracket
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
                <TournamentBracket
                  players={league.players}
                  manualBracket={league.manualBracket}
                  siteImages={league.siteImages}
                  isAdmin={authStatus.authenticated}
                  onSelectPlayer={openPlayer}
                  onAssignSlot={async (slotId, playerId) => {
                    const next = await updateBracketSlot(slotId, playerId);
                    setLeague(next);
                  }}
                  onSaveMatch={async (key, payload) => {
                    const next = await updateBracketMatch(key, payload);
                    setLeague(next);
                  }}
                  onResetBracket={async () => {
                    const next = await resetManualBracket();
                    setLeague(next);
                  }}
                />
              </div>
            </section>

            {/* Section 3: Groups A, B, C */}
            <section className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
              <div className="mb-8">
                <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-[#111111] leading-none">
                  Groups
                </h2>
                <p className="text-sm text-neutral-600 mt-1.5">
                  Standings across Groups A, B, and C. Click any player row for profile details.
                </p>
              </div>
              <GroupSection
                groups={league.groups}
                players={league.players}
                onSelectPlayer={openPlayer}
              />
            </section>

            {/* Champion Showcase (when crowned) */}
            {champion ? (
              <section className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 pb-16">
                <div className="relative rounded-3xl overflow-hidden bg-[#0D0D10] text-white p-8 sm:p-10 shadow-[0_24px_60px_-24px_rgba(17,17,17,0.5)] flex flex-col sm:flex-row items-center justify-between gap-6">
                  {isValidImageUrl(championImgUrl) ? (
                    <img
                      src={championImgUrl!}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover opacity-30"
                    />
                  ) : null}
                  <div className="relative flex items-center gap-5">
                    <PlayerAvatar
                      name={champion.name}
                      photoUrl={champion.photoUrl}
                      sizeClass="w-24 h-24"
                      ringClass="ring-4 ring-[#E60000]"
                      textClass="text-3xl"
                    />
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#E60000] font-semibold">
                        <Trophy className="w-4 h-4" />
                        CSL Champion
                      </div>
                      <h3 className="font-display font-extrabold text-4xl sm:text-5xl leading-none mt-1">
                        {champion.name}
                      </h3>
                      <div className="text-xs font-mono text-white/80 mt-1">
                        {champion.code} · Group {champion.groupId}
                      </div>
                    </div>
                  </div>
                  {isValidImageUrl(trophyUrl) ? (
                    <img
                      src={trophyUrl!}
                      alt="Championship Trophy"
                      referrerPolicy="no-referrer"
                      className="relative w-28 h-28 rounded-2xl object-cover ring-2 ring-white/40"
                    />
                  ) : null}
                </div>
              </section>
            ) : null}
          </>
        )}
      </main>

      {/* Clean Minimal Dark Footer */}
      <footer className="bg-[#0D0D10] text-white/70 border-t border-white/10">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            {isValidImageUrl(logoUrl) ? (
              <img
                src={logoUrl!}
                alt="CSL Logo"
                referrerPolicy="no-referrer"
                className="h-9 w-auto rounded object-contain"
              />
            ) : null}
            <div>
              <div className="font-semibold text-white">CSL eFootball League</div>
              <div className="text-white/50">Official Tournament Portal</div>
            </div>
          </div>
          <div className="flex items-center gap-6 font-medium">
            <button type="button" onClick={() => navigateTo('players')} className="hover:text-white transition-colors cursor-pointer">
              Players
            </button>
            <button type="button" onClick={() => navigateTo('groups')} className="hover:text-white transition-colors cursor-pointer">
              Groups
            </button>
            <button type="button" onClick={() => navigateTo('bracket')} className="hover:text-white transition-colors cursor-pointer">
              Bracket
            </button>
            <button type="button" onClick={() => navigateTo('admin')} className="hover:text-[#FF4D4D] transition-colors cursor-pointer">
              Admin
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
