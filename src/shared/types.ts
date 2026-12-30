export type GroupId = 'A' | 'B' | 'C';

export type MatchStage = 'group_bracket' | 'group_league' | 'play_in' | 'semifinal' | 'final';

export type MatchStatus = 'upcoming' | 'ongoing' | 'completed';

export type WebsiteImageSlot =
  | 'logo'
  | 'banner'
  | 'heroBackground'
  | 'groupA'
  | 'groupB'
  | 'groupC'
  | 'promo'
  | 'matchBanner'
  | 'winnerImage'
  | 'championImage'
  | 'trophy';

export interface Player {
  id: string;
  code: string;
  name: string;
  groupId: GroupId;
  seed: number;
  photoUrl: string | null;
  teamImageUrl?: string | null;
  tagline?: string;
}

export interface PlayerStats extends Player {
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  qualified: boolean;
  isChampion: boolean;
}

export interface GroupInfo {
  id: GroupId;
  name: string;
  subtitle: string;
  imageUrl: string | null;
}

export interface Match {
  id: string;
  label: string;
  stage: MatchStage;
  groupId: GroupId | null;
  bracketSlot: string | null;
  player1Id: string | null;
  player2Id: string | null;
  player1Source?: string;
  player2Source?: string;
  score1: number | null;
  score2: number | null;
  penalty1: number | null;
  penalty2: number | null;
  winnerId: string | null;
  date: string;
  time: string;
  status: MatchStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SiteImageMeta {
  slot: WebsiteImageSlot;
  label: string;
  description: string;
  aspectHint: string;
  url: string | null;
  updatedAt: string | null;
}

export interface TournamentSummary {
  totalPlayers: number;
  totalGroups: number;
  totalMatches: number;
  completedMatches: number;
  ongoingMatches: number;
  upcomingMatches: number;
  qualifiedPlayers: number;
  progressPercent: number;
  championId: string | null;
}

export type BracketStage = 'initial' | 'qualified' | 'semifinal' | 'final' | 'champion';

export type BracketSlotId =
  | 'g-A-1' | 'g-A-2' | 'g-A-3' | 'g-A-4'
  | 'g-B-1' | 'g-B-2' | 'g-B-3' | 'g-B-4'
  | 'g-C-1' | 'g-C-2' | 'g-C-3' | 'g-C-4'
  | 'q-A-1' | 'q-A-2'
  | 'q-B-1' | 'q-B-2'
  | 'q-C-1' | 'q-C-2'
  | 'sf-1' | 'sf-2' | 'sf-3'
  | 'f-1' | 'f-2'
  | 'champ';

export type BracketMatchKey = 'sf-1' | 'sf-2' | 'sf-3' | 'final';

export interface BracketMatchRecord {
  key: BracketMatchKey;
  label: string;
  score1: number | null;
  score2: number | null;
  date: string;
  time: string;
  winnerId: string | null;
  notes: string;
  updatedAt: string | null;
}

export interface ManualBracketState {
  slots: Record<BracketSlotId, string | null>;
  matches: Record<BracketMatchKey, BracketMatchRecord>;
  updatedAt: string | null;
}

export const BRACKET_SLOT_META: Record<
  BracketSlotId,
  { label: string; stage: BracketStage; groupId?: GroupId }
> = {
  'g-A-1': { label: 'Group A · Position 1', stage: 'initial', groupId: 'A' },
  'g-A-2': { label: 'Group A · Position 2', stage: 'initial', groupId: 'A' },
  'g-A-3': { label: 'Group A · Position 3', stage: 'initial', groupId: 'A' },
  'g-A-4': { label: 'Group A · Position 4', stage: 'initial', groupId: 'A' },
  'g-B-1': { label: 'Group B · Position 1', stage: 'initial', groupId: 'B' },
  'g-B-2': { label: 'Group B · Position 2', stage: 'initial', groupId: 'B' },
  'g-B-3': { label: 'Group B · Position 3', stage: 'initial', groupId: 'B' },
  'g-B-4': { label: 'Group B · Position 4', stage: 'initial', groupId: 'B' },
  'g-C-1': { label: 'Group C · Position 1', stage: 'initial', groupId: 'C' },
  'g-C-2': { label: 'Group C · Position 2', stage: 'initial', groupId: 'C' },
  'g-C-3': { label: 'Group C · Position 3', stage: 'initial', groupId: 'C' },
  'g-C-4': { label: 'Group C · Position 4', stage: 'initial', groupId: 'C' },
  'q-A-1': { label: 'Group A · Qualified 1', stage: 'qualified', groupId: 'A' },
  'q-A-2': { label: 'Group A · Qualified 2', stage: 'qualified', groupId: 'A' },
  'q-B-1': { label: 'Group B · Qualified 1', stage: 'qualified', groupId: 'B' },
  'q-B-2': { label: 'Group B · Qualified 2', stage: 'qualified', groupId: 'B' },
  'q-C-1': { label: 'Group C · Qualified 1', stage: 'qualified', groupId: 'C' },
  'q-C-2': { label: 'Group C · Qualified 2', stage: 'qualified', groupId: 'C' },
  'sf-1': { label: 'Semifinal 1 Winner', stage: 'semifinal' },
  'sf-2': { label: 'Semifinal 2 Winner', stage: 'semifinal' },
  'sf-3': { label: 'Semifinal 3 Winner', stage: 'semifinal' },
  'f-1': { label: 'Finalist 1', stage: 'final' },
  'f-2': { label: 'Finalist 2', stage: 'final' },
  champ: { label: 'CSL Champion', stage: 'champion' },
};

export interface LeagueState {
  seasonTitle: string;
  seasonSubtitle: string;
  players: PlayerStats[];
  groups: GroupInfo[];
  matches: Match[];
  siteImages: Record<WebsiteImageSlot, string | null>;
  siteImageMeta: SiteImageMeta[];
  summary: TournamentSummary;
  bracket: {
    groupQualifiers: Record<GroupId, { q1: string | null; q2: string | null }>;
    playIn1Winner: string | null;
    playIn2Winner: string | null;
    semi1Winner: string | null;
    semi2Winner: string | null;
    championId: string | null;
  };
  manualBracket: ManualBracketState;
  updatedAt: string;
}

export interface AuthStatus {
  setupRequired: boolean;
  envConfigured: boolean;
  authenticated: boolean;
}

export const WEBSITE_IMAGE_SLOTS: Array<{
  slot: WebsiteImageSlot;
  label: string;
  description: string;
  aspectHint: string;
}> = [
  {
    slot: 'logo',
    label: 'CSL Logo',
    description: 'Header and footer brand mark shown across the entire website.',
    aspectHint: '1:1 square',
  },
  {
    slot: 'banner',
    label: 'Tournament Banner',
    description: 'Main widescreen banner showcased in the hero section.',
    aspectHint: '16:9 widescreen',
  },
  {
    slot: 'heroBackground',
    label: 'Homepage Background',
    description: 'Subtle ambient backdrop behind the homepage hero showcase.',
    aspectHint: '16:9 widescreen',
  },
  {
    slot: 'trophy',
    label: 'Trophy Image',
    description: 'Official CSL championship cup shown in the Grand Final bracket and showcase.',
    aspectHint: '1:1 square',
  },
  {
    slot: 'groupA',
    label: 'Group A Image',
    description: 'Visual header artwork for the Group A card and bracket label.',
    aspectHint: '16:9 landscape',
  },
  {
    slot: 'groupB',
    label: 'Group B Image',
    description: 'Visual header artwork for the Group B card and bracket label.',
    aspectHint: '16:9 landscape',
  },
  {
    slot: 'groupC',
    label: 'Group C Image',
    description: 'Visual header artwork for the Group C card and bracket label.',
    aspectHint: '16:9 landscape',
  },
  {
    slot: 'promo',
    label: 'Tournament Promo Image',
    description: 'Promotional graphic featured on the league overview band.',
    aspectHint: '16:9 landscape',
  },
  {
    slot: 'matchBanner',
    label: 'Match Section Image',
    description: 'Backdrop accent displayed in match details and match center header.',
    aspectHint: '16:9 landscape',
  },
  {
    slot: 'winnerImage',
    label: 'Winner Spotlight Image',
    description: 'Featured artwork celebrating match winners.',
    aspectHint: '4:3 landscape',
  },
  {
    slot: 'championImage',
    label: 'Champion Banner Image',
    description: 'Celebratory banner shown when the CSL Champion is crowned.',
    aspectHint: '16:9 widescreen',
  },
];

export const STAGE_LABELS: Record<MatchStage, string> = {
  group_bracket: 'Group Bracket',
  group_league: 'Group Fixture',
  play_in: 'Knockout Play-In',
  semifinal: 'Semifinal',
  final: 'Grand Final',
};

export const STATUS_LABELS: Record<MatchStatus, string> = {
  upcoming: 'Upcoming',
  ongoing: 'Ongoing',
  completed: 'Completed',
};

export function isValidImageUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (
    url.startsWith('/api/uploads/') ||
    url.startsWith('/src/assets/') ||
    url.startsWith('/assets/aistudio/')
  ) {
    return !url.includes('..');
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getPlayerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
