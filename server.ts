import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import {
  type BracketMatchKey,
  type BracketMatchRecord,
  type BracketSlotId,
  type GroupId,
  type GroupInfo,
  type LeagueState,
  type ManualBracketState,
  type Match,
  type MatchStage,
  type MatchStatus,
  type Player,
  type PlayerStats,
  type WebsiteImageSlot,
  BRACKET_SLOT_META,
  WEBSITE_IMAGE_SLOTS,
} from './src/shared/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.resolve(DATA_DIR, 'zsl-db.json');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Signing secret kept in env or ephemeral in-memory bytes (never written to disk/env example).
const TOKEN_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

interface StoredAdminCredential {
  salt: string;
  hash: string;
  createdAt: string;
}

interface StoredSiteImage {
  url: string | null;
  updatedAt: string | null;
}

interface DatabaseSchema {
  seasonTitle: string;
  seasonSubtitle: string;
  players: Player[];
  groups: GroupInfo[];
  matches: Match[];
  manualBracket: ManualBracketState;
  siteImages: Record<WebsiteImageSlot, StoredSiteImage>;
  adminCredential: StoredAdminCredential | null;
  updatedAt: string;
}

const BRACKET_SLOT_IDS = Object.keys(BRACKET_SLOT_META) as BracketSlotId[];
const BRACKET_SLOT_ID_SET = new Set<string>(BRACKET_SLOT_IDS);
const BRACKET_MATCH_KEYS: BracketMatchKey[] = ['sf-1', 'sf-2', 'sf-3', 'final'];

const VALID_IMAGE_SLOTS = new Set<string>(WEBSITE_IMAGE_SLOTS.map((s) => s.slot));
const SAFE_UPLOAD_FILENAME = /^[a-f0-9-]{36}\.(jpg|jpeg|png|webp)$/;

// Default generated asset paths (relative URL strings only — never import .jpg in server.ts).
const DEFAULT_LOGO = '/assets/aistudio/ef87d87c-b0d0-42e5-8cb0-05188a135c1b_37024534.png';
const DEFAULT_HERO_BANNER = '/src/assets/images/zsl_hero_banner_1798630388000.jpg';
const DEFAULT_TROPHY = '/src/assets/images/zsl_trophy_showcase_1798630388439.jpg';
const DEFAULT_AVATARS = [
  '/src/assets/images/player_avatar_one_1798630388667.jpg',
  '/src/assets/images/player_avatar_two_1798630389076.jpg',
  '/src/assets/images/player_avatar_three_1798630389271.jpg',
  '/src/assets/images/player_avatar_four_1798630388280.jpg',
];

function nowIso(): string {
  return new Date().toISOString();
}

function createDefaultSiteImages(): Record<WebsiteImageSlot, StoredSiteImage> {
  const ts = nowIso();
  return {
    logo: { url: DEFAULT_LOGO, updatedAt: ts },
    banner: { url: DEFAULT_HERO_BANNER, updatedAt: ts },
    heroBackground: { url: DEFAULT_HERO_BANNER, updatedAt: ts },
    groupA: { url: null, updatedAt: null },
    groupB: { url: null, updatedAt: null },
    groupC: { url: null, updatedAt: null },
    promo: { url: DEFAULT_HERO_BANNER, updatedAt: ts },
    matchBanner: { url: DEFAULT_HERO_BANNER, updatedAt: ts },
    winnerImage: { url: null, updatedAt: null },
    championImage: { url: DEFAULT_HERO_BANNER, updatedAt: ts },
    trophy: { url: DEFAULT_TROPHY, updatedAt: ts },
  };
}

function createDefaultPlayers(): Player[] {
  return [
    { id: 'p-01', code: 'CSL-01', name: 'Riyan Vance', groupId: 'A', seed: 1, photoUrl: DEFAULT_AVATARS[0], tagline: 'High-press possession tactician' },
    { id: 'p-02', code: 'CSL-02', name: 'Tariq Malik', groupId: 'A', seed: 2, photoUrl: DEFAULT_AVATARS[1], tagline: 'Clinical counter-attack specialist' },
    { id: 'p-03', code: 'CSL-03', name: 'Arjun Nair', groupId: 'A', seed: 3, photoUrl: DEFAULT_AVATARS[2], tagline: 'Dead-ball & crossing specialist' },
    { id: 'p-04', code: 'CSL-04', name: 'Zaid Al-Fayed', groupId: 'A', seed: 4, photoUrl: DEFAULT_AVATARS[3], tagline: 'Quick-passing midfield engine' },
    { id: 'p-05', code: 'CSL-05', name: 'Nabil Haddad', groupId: 'B', seed: 1, photoUrl: null, tagline: 'Wing play & cut-back finisher' },
    { id: 'p-06', code: 'CSL-06', name: 'Devon Brooks', groupId: 'B', seed: 2, photoUrl: null, tagline: 'Solid low-block defender' },
    { id: 'p-07', code: 'CSL-07', name: 'Kiran Menon', groupId: 'B', seed: 3, photoUrl: null, tagline: 'Long-ball transition threat' },
    { id: 'p-08', code: 'CSL-08', name: 'Faris Rahman', groupId: 'B', seed: 4, photoUrl: null, tagline: 'Sharp one-touch striker' },
    { id: 'p-09', code: 'CSL-09', name: 'Mateo Silva', groupId: 'C', seed: 1, photoUrl: null, tagline: 'Dribbling & skill-move maestro' },
    { id: 'p-10', code: 'CSL-10', name: 'Imran Qureshi', groupId: 'C', seed: 2, photoUrl: null, tagline: 'Balanced box-to-box control' },
    { id: 'p-11', code: 'CSL-11', name: 'Rohan Desai', groupId: 'C', seed: 3, photoUrl: null, tagline: 'Relentless front-line presser' },
    { id: 'p-12', code: 'CSL-12', name: 'Sami Kareem', groupId: 'C', seed: 4, photoUrl: null, tagline: 'Clutch knockout specialist' },
  ];
}

function createDefaultGroups(): GroupInfo[] {
  return [
    { id: 'A', name: 'Group A', subtitle: '4 contenders · 2 qualify for knockout stage', imageUrl: null },
    { id: 'B', name: 'Group B', subtitle: '4 contenders · 2 qualify for knockout stage', imageUrl: null },
    { id: 'C', name: 'Group C', subtitle: '4 contenders · 2 qualify for knockout stage', imageUrl: null },
  ];
}

function createDefaultMatches(players: Player[]): Match[] {
  const ts = nowIso();
  const findByGroupSeed = (groupId: GroupId, seed: number): string | null => {
    return players.find((p) => p.groupId === groupId && p.seed === seed)?.id ?? null;
  };

  return [
    {
      id: 'm-a1',
      label: 'Group A · Match 1',
      stage: 'group_bracket',
      groupId: 'A',
      bracketSlot: 'A-M1',
      player1Id: findByGroupSeed('A', 1),
      player2Id: findByGroupSeed('A', 2),
      score1: null,
      score2: null,
      penalty1: null,
      penalty2: null,
      winnerId: null,
      date: '2026-01-10',
      time: '19:00',
      status: 'upcoming',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'm-a2',
      label: 'Group A · Match 2',
      stage: 'group_bracket',
      groupId: 'A',
      bracketSlot: 'A-M2',
      player1Id: findByGroupSeed('A', 3),
      player2Id: findByGroupSeed('A', 4),
      score1: null,
      score2: null,
      penalty1: null,
      penalty2: null,
      winnerId: null,
      date: '2026-01-10',
      time: '19:45',
      status: 'upcoming',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'm-b1',
      label: 'Group B · Match 1',
      stage: 'group_bracket',
      groupId: 'B',
      bracketSlot: 'B-M1',
      player1Id: findByGroupSeed('B', 1),
      player2Id: findByGroupSeed('B', 2),
      score1: null,
      score2: null,
      penalty1: null,
      penalty2: null,
      winnerId: null,
      date: '2026-01-10',
      time: '20:30',
      status: 'upcoming',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'm-b2',
      label: 'Group B · Match 2',
      stage: 'group_bracket',
      groupId: 'B',
      bracketSlot: 'B-M2',
      player1Id: findByGroupSeed('B', 3),
      player2Id: findByGroupSeed('B', 4),
      score1: null,
      score2: null,
      penalty1: null,
      penalty2: null,
      winnerId: null,
      date: '2026-01-10',
      time: '21:15',
      status: 'upcoming',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'm-c1',
      label: 'Group C · Match 1',
      stage: 'group_bracket',
      groupId: 'C',
      bracketSlot: 'C-M1',
      player1Id: findByGroupSeed('C', 1),
      player2Id: findByGroupSeed('C', 2),
      score1: null,
      score2: null,
      penalty1: null,
      penalty2: null,
      winnerId: null,
      date: '2026-01-11',
      time: '19:00',
      status: 'upcoming',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'm-c2',
      label: 'Group C · Match 2',
      stage: 'group_bracket',
      groupId: 'C',
      bracketSlot: 'C-M2',
      player1Id: findByGroupSeed('C', 3),
      player2Id: findByGroupSeed('C', 4),
      score1: null,
      score2: null,
      penalty1: null,
      penalty2: null,
      winnerId: null,
      date: '2026-01-11',
      time: '19:45',
      status: 'upcoming',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'm-pi1',
      label: 'Knockout Play-In 1',
      stage: 'play_in',
      groupId: null,
      bracketSlot: 'PI-1',
      player1Id: null,
      player2Id: null,
      player1Source: 'A-M2',
      player2Source: 'B-M1',
      score1: null,
      score2: null,
      penalty1: null,
      penalty2: null,
      winnerId: null,
      date: '2026-01-12',
      time: '19:00',
      status: 'upcoming',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'm-pi2',
      label: 'Knockout Play-In 2',
      stage: 'play_in',
      groupId: null,
      bracketSlot: 'PI-2',
      player1Id: null,
      player2Id: null,
      player1Source: 'B-M2',
      player2Source: 'C-M1',
      score1: null,
      score2: null,
      penalty1: null,
      penalty2: null,
      winnerId: null,
      date: '2026-01-12',
      time: '19:45',
      status: 'upcoming',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'm-sf1',
      label: 'Semifinal 1',
      stage: 'semifinal',
      groupId: null,
      bracketSlot: 'SF-1',
      player1Id: null,
      player2Id: null,
      player1Source: 'A-M1',
      player2Source: 'PI-1',
      score1: null,
      score2: null,
      penalty1: null,
      penalty2: null,
      winnerId: null,
      date: '2026-01-13',
      time: '20:00',
      status: 'upcoming',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'm-sf2',
      label: 'Semifinal 2',
      stage: 'semifinal',
      groupId: null,
      bracketSlot: 'SF-2',
      player1Id: null,
      player2Id: null,
      player1Source: 'PI-2',
      player2Source: 'C-M2',
      score1: null,
      score2: null,
      penalty1: null,
      penalty2: null,
      winnerId: null,
      date: '2026-01-13',
      time: '20:45',
      status: 'upcoming',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'm-final',
      label: 'Grand Final',
      stage: 'final',
      groupId: null,
      bracketSlot: 'FINAL',
      player1Id: null,
      player2Id: null,
      player1Source: 'SF-1',
      player2Source: 'SF-2',
      score1: null,
      score2: null,
      penalty1: null,
      penalty2: null,
      winnerId: null,
      date: '2026-01-14',
      time: '21:00',
      status: 'upcoming',
      createdAt: ts,
      updatedAt: ts,
    },
  ];
}

function createDefaultManualBracket(players: Player[]): ManualBracketState {
  const findByGroupSeed = (groupId: GroupId, seed: number): string | null => {
    return players.find((p) => p.groupId === groupId && p.seed === seed)?.id ?? null;
  };
  return {
    slots: {
      'g-A-1': findByGroupSeed('A', 1),
      'g-A-2': findByGroupSeed('A', 2),
      'g-A-3': findByGroupSeed('A', 3),
      'g-A-4': findByGroupSeed('A', 4),
      'g-B-1': findByGroupSeed('B', 1),
      'g-B-2': findByGroupSeed('B', 2),
      'g-B-3': findByGroupSeed('B', 3),
      'g-B-4': findByGroupSeed('B', 4),
      'g-C-1': findByGroupSeed('C', 1),
      'g-C-2': findByGroupSeed('C', 2),
      'g-C-3': findByGroupSeed('C', 3),
      'g-C-4': findByGroupSeed('C', 4),
      // All qualification, semifinal, final, and champion positions start empty for manual Admin selection.
      'q-A-1': null,
      'q-A-2': null,
      'q-B-1': null,
      'q-B-2': null,
      'q-C-1': null,
      'q-C-2': null,
      'sf-1': null,
      'sf-2': null,
      'sf-3': null,
      'f-1': null,
      'f-2': null,
      champ: null,
    },
    matches: {
      'sf-1': { key: 'sf-1', label: 'Semifinal 1', score1: null, score2: null, date: '2026-01-12', time: '19:00', winnerId: null, notes: '', updatedAt: null },
      'sf-2': { key: 'sf-2', label: 'Semifinal 2', score1: null, score2: null, date: '2026-01-12', time: '19:45', winnerId: null, notes: '', updatedAt: null },
      'sf-3': { key: 'sf-3', label: 'Semifinal 3', score1: null, score2: null, date: '2026-01-12', time: '20:30', winnerId: null, notes: '', updatedAt: null },
      final: { key: 'final', label: 'Grand Final', score1: null, score2: null, date: '2026-01-14', time: '21:00', winnerId: null, notes: '', updatedAt: null },
    },
    updatedAt: null,
  };
}

function normalizeManualBracket(
  incoming: Partial<ManualBracketState> | undefined,
  players: Player[]
): ManualBracketState {
  const defaults = createDefaultManualBracket(players);
  if (!incoming) return defaults;
  const playerIds = new Set(players.map((p) => p.id));
  const nextSlots = { ...defaults.slots };
  if (incoming.slots && typeof incoming.slots === 'object') {
    for (const slotId of BRACKET_SLOT_IDS) {
      if (slotId in incoming.slots) {
        const val = incoming.slots[slotId];
        nextSlots[slotId] = typeof val === 'string' && playerIds.has(val) ? val : null;
      }
    }
  }
  const nextMatches = { ...defaults.matches };
  if (incoming.matches && typeof incoming.matches === 'object') {
    for (const key of BRACKET_MATCH_KEYS) {
      const m = incoming.matches[key];
      if (m && typeof m === 'object') {
        nextMatches[key] = {
          key,
          label: typeof m.label === 'string' ? m.label : defaults.matches[key].label,
          score1: typeof m.score1 === 'number' ? m.score1 : null,
          score2: typeof m.score2 === 'number' ? m.score2 : null,
          date: typeof m.date === 'string' ? m.date : defaults.matches[key].date,
          time: typeof m.time === 'string' ? m.time : defaults.matches[key].time,
          winnerId: typeof m.winnerId === 'string' && playerIds.has(m.winnerId) ? m.winnerId : null,
          notes: typeof m.notes === 'string' ? m.notes : '',
          updatedAt: typeof m.updatedAt === 'string' ? m.updatedAt : null,
        };
      }
    }
  }
  return {
    slots: nextSlots,
    matches: nextMatches,
    updatedAt: typeof incoming.updatedAt === 'string' ? incoming.updatedAt : null,
  };
}

function createInitialDb(): DatabaseSchema {
  const players = createDefaultPlayers();
  return {
    seasonTitle: 'CSL eFootball League',
    seasonSubtitle: 'Season 01 · 12 Contenders · 3 Groups · One Champion',
    players,
    groups: createDefaultGroups(),
    matches: createDefaultMatches(players),
    manualBracket: createDefaultManualBracket(players),
    siteImages: createDefaultSiteImages(),
    adminCredential: null,
    updatedAt: nowIso(),
  };
}

function loadDb(): DatabaseSchema {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const fresh = createInitialDb();
      saveDb(fresh);
      return fresh;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const defaults = createInitialDb();
    const players = Array.isArray(parsed.players) ? parsed.players : defaults.players;
    return {
      seasonTitle: typeof parsed.seasonTitle === 'string' ? parsed.seasonTitle : defaults.seasonTitle,
      seasonSubtitle: typeof parsed.seasonSubtitle === 'string' ? parsed.seasonSubtitle : defaults.seasonSubtitle,
      players,
      groups: Array.isArray(parsed.groups) ? parsed.groups : defaults.groups,
      matches: Array.isArray(parsed.matches) ? parsed.matches : defaults.matches,
      manualBracket: normalizeManualBracket(parsed.manualBracket, players),
      siteImages: { ...defaults.siteImages, ...(parsed.siteImages ?? {}) },
      adminCredential: parsed.adminCredential ?? null,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : defaults.updatedAt,
    };
  } catch {
    const fresh = createInitialDb();
    saveDb(fresh);
    return fresh;
  }
}

function saveDb(next: DatabaseSchema): void {
  next.updatedAt = nowIso();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(next, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

let db: DatabaseSchema = loadDb();

function determineWinner(match: Match): string | null {
  if (match.status !== 'completed') return null;
  if (!match.player1Id || !match.player2Id) return null;
  if (match.score1 === null || match.score2 === null) return null;
  if (match.score1 > match.score2) return match.player1Id;
  if (match.score2 > match.score1) return match.player2Id;
  if (match.penalty1 !== null && match.penalty2 !== null) {
    if (match.penalty1 > match.penalty2) return match.player1Id;
    if (match.penalty2 > match.penalty1) return match.player2Id;
  }
  return null;
}

function recalculateBracket(target: DatabaseSchema): void {
  const bySlot = new Map<string, Match>();
  const playerIds = new Set(target.players.map((p) => p.id));

  for (const m of target.matches) {
    if (m.player1Id && !playerIds.has(m.player1Id)) m.player1Id = null;
    if (m.player2Id && !playerIds.has(m.player2Id)) m.player2Id = null;
    if (m.bracketSlot) {
      bySlot.set(m.bracketSlot, m);
    }
  }

  // Topological order from group bracket matches → play-ins → semifinals → final.
  const order = ['A-M1', 'A-M2', 'B-M1', 'B-M2', 'C-M1', 'C-M2', 'PI-1', 'PI-2', 'SF-1', 'SF-2', 'FINAL'];
  const slotWinner = new Map<string, string | null>();

  for (const slot of order) {
    const match = bySlot.get(slot);
    if (!match) continue;

    if (match.player1Source) {
      const nextP1 = slotWinner.get(match.player1Source) ?? null;
      if (match.player1Id !== nextP1) {
        match.player1Id = nextP1;
        // Clear stale result if advancing player changed.
        if (match.status === 'completed' || match.score1 !== null || match.score2 !== null) {
          match.score1 = null;
          match.score2 = null;
          match.penalty1 = null;
          match.penalty2 = null;
          match.winnerId = null;
          match.status = 'upcoming';
        }
      }
    }
    if (match.player2Source) {
      const nextP2 = slotWinner.get(match.player2Source) ?? null;
      if (match.player2Id !== nextP2) {
        match.player2Id = nextP2;
        if (match.status === 'completed' || match.score1 !== null || match.score2 !== null) {
          match.score1 = null;
          match.score2 = null;
          match.penalty1 = null;
          match.penalty2 = null;
          match.winnerId = null;
          match.status = 'upcoming';
        }
      }
    }

    match.winnerId = determineWinner(match);
    slotWinner.set(slot, match.winnerId);
  }

  // Compute winners for any custom non-bracket matches as well.
  for (const m of target.matches) {
    if (!m.bracketSlot) {
      m.winnerId = determineWinner(m);
    }
  }
}

function buildPublicState(source: DatabaseSchema): LeagueState {
  recalculateBracket(source);

  const bySlot = new Map<string, Match>();
  for (const m of source.matches) {
    if (m.bracketSlot) bySlot.set(m.bracketSlot, m);
  }

  // Clean any deleted player references from manualBracket without altering Admin selections.
  source.manualBracket = normalizeManualBracket(source.manualBracket, source.players);
  const mb = source.manualBracket;

  const groupQualifiers: Record<GroupId, { q1: string | null; q2: string | null }> = {
    A: { q1: mb.slots['q-A-1'], q2: mb.slots['q-A-2'] },
    B: { q1: mb.slots['q-B-1'], q2: mb.slots['q-B-2'] },
    C: { q1: mb.slots['q-C-1'], q2: mb.slots['q-C-2'] },
  };

  const qualifiedSet = new Set<string>();
  (['A', 'B', 'C'] as GroupId[]).forEach((g) => {
    if (groupQualifiers[g].q1) qualifiedSet.add(groupQualifiers[g].q1!);
    if (groupQualifiers[g].q2) qualifiedSet.add(groupQualifiers[g].q2!);
  });

  const championId = mb.slots.champ ?? null;

  const statsMap = new Map<string, PlayerStats>();
  for (const p of source.players) {
    statsMap.set(p.id, {
      ...p,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDiff: 0,
      points: 0,
      qualified: qualifiedSet.has(p.id),
      isChampion: championId === p.id,
    });
  }

  for (const m of source.matches) {
    if (m.status !== 'completed' || !m.player1Id || !m.player2Id) continue;
    if (m.score1 === null || m.score2 === null) continue;
    const s1 = statsMap.get(m.player1Id);
    const s2 = statsMap.get(m.player2Id);
    if (!s1 || !s2) continue;

    s1.played += 1;
    s2.played += 1;
    s1.goalsFor += m.score1;
    s1.goalsAgainst += m.score2;
    s2.goalsFor += m.score2;
    s2.goalsAgainst += m.score1;

    if (m.winnerId === m.player1Id) {
      s1.wins += 1;
      s1.points += 3;
      s2.losses += 1;
    } else if (m.winnerId === m.player2Id) {
      s2.wins += 1;
      s2.points += 3;
      s1.losses += 1;
    } else {
      s1.draws += 1;
      s2.draws += 1;
      s1.points += 1;
      s2.points += 1;
    }
  }

  for (const s of statsMap.values()) {
    s.goalDiff = s.goalsFor - s.goalsAgainst;
  }

  const players = Array.from(statsMap.values()).sort((a, b) => {
    if (a.groupId !== b.groupId) return a.groupId.localeCompare(b.groupId);
    return a.seed - b.seed;
  });

  const siteImages = {} as Record<WebsiteImageSlot, string | null>;
  const siteImageMeta = WEBSITE_IMAGE_SLOTS.map((def) => {
    const entry = source.siteImages[def.slot] ?? { url: null, updatedAt: null };
    siteImages[def.slot] = entry.url;
    return {
      ...def,
      url: entry.url,
      updatedAt: entry.updatedAt,
    };
  });

  // Sync group card image fallback from siteImages.groupA/B/C
  const groups = source.groups.map((g) => {
    const slotKey = (`group${g.id}`) as WebsiteImageSlot;
    return {
      ...g,
      imageUrl: source.siteImages[slotKey]?.url ?? g.imageUrl ?? null,
    };
  });

  const totalMatches = source.matches.length;
  const completedMatches = source.matches.filter((m) => m.status === 'completed').length;
  const ongoingMatches = source.matches.filter((m) => m.status === 'ongoing').length;
  const upcomingMatches = source.matches.filter((m) => m.status === 'upcoming').length;
  const progressPercent = totalMatches > 0 ? Math.round((completedMatches / totalMatches) * 100) : 0;

  return {
    seasonTitle: source.seasonTitle,
    seasonSubtitle: source.seasonSubtitle,
    players,
    groups,
    matches: source.matches,
    siteImages,
    siteImageMeta,
    summary: {
      totalPlayers: players.length,
      totalGroups: groups.length,
      totalMatches,
      completedMatches,
      ongoingMatches,
      upcomingMatches,
      qualifiedPlayers: qualifiedSet.size,
      progressPercent,
      championId,
    },
    bracket: {
      groupQualifiers,
      playIn1Winner: mb.slots['sf-1'],
      playIn2Winner: mb.slots['sf-2'],
      semi1Winner: mb.slots['f-1'],
      semi2Winner: mb.slots['f-2'],
      championId,
    },
    manualBracket: mb,
    updatedAt: source.updatedAt,
  };
}

// --- Password Hashing & HMAC Session Token Helpers ---

function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPassword(password: string, stored: StoredAdminCredential): boolean {
  const derived = crypto.scryptSync(password, stored.salt, 64);
  const storedBuf = Buffer.from(stored.hash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function safeCompareStrings(a: string, b: string): boolean {
  const bufA = crypto.createHash('sha256').update(a).digest();
  const bufB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

function signAdminToken(): string {
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', exp: Date.now() + TOKEN_TTL_MS }),
    'utf-8'
  ).toString('base64url');
  const signature = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function verifyAdminToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, signature] = parts;
  if (!payload || !signature) return false;
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  if (!safeCompareStrings(signature, expected)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function extractBearerToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return undefined;
  return authHeader.slice(7).trim();
}

function isEnvAdminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

// --- Safe Upload Verification & Cleanup ---

function detectImageType(buffer: Buffer): { ext: 'jpg' | 'png' | 'webp'; mime: string } | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function extractLocalUploadFilename(url: string | null | undefined): string | null {
  if (!url || !url.startsWith('/api/uploads/')) return null;
  const filename = url.slice('/api/uploads/'.length);
  return SAFE_UPLOAD_FILENAME.test(filename) ? filename : null;
}

function isUrlReferenced(url: string): boolean {
  if (db.players.some((p) => p.photoUrl === url || p.teamImageUrl === url)) return true;
  if (db.groups.some((g) => g.imageUrl === url)) return true;
  return Object.values(db.siteImages).some((entry) => entry.url === url);
}

function deleteUploadIfUnused(url: string | null | undefined): void {
  const filename = extractLocalUploadFilename(url);
  if (!filename) return;
  if (isUrlReferenced(url!)) return;
  const target = path.resolve(UPLOADS_DIR, filename);
  if (!target.startsWith(UPLOADS_DIR + path.sep)) return;
  try {
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
  } catch {
    // Ignore cleanup errors for missing files.
  }
}

function validateSafeUrlOrNull(url: string | null | undefined): boolean {
  if (url === null || url === undefined) return true;
  if (url.startsWith('/api/uploads/')) {
    const filename = url.slice('/api/uploads/'.length);
    return SAFE_UPLOAD_FILENAME.test(filename);
  }
  if (url.startsWith('/src/assets/') || url.startsWith('/assets/aistudio/')) {
    return !url.includes('..');
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
    if (!allowedMimes.has(file.mimetype.toLowerCase())) {
      cb(new Error('Only JPG, JPEG, PNG, and WEBP images are allowed.'));
      return;
    }
    cb(null, true);
  },
});

// --- Zod Schemas ---

const groupIdSchema = z.enum(['A', 'B', 'C']);
const matchStageSchema = z.enum(['group_bracket', 'group_league', 'play_in', 'semifinal', 'final']);
const matchStatusSchema = z.enum(['upcoming', 'ongoing', 'completed']);

const playerCreateSchema = z.object({
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(60),
  groupId: groupIdSchema,
  seed: z.number().int().min(1).max(4),
  tagline: z.string().trim().max(80).optional(),
  photoUrl: z.string().trim().max(400).nullable().optional(),
  teamImageUrl: z.string().trim().max(400).nullable().optional(),
});

const playerUpdateSchema = z.object({
  code: z.string().trim().min(2).max(20).optional(),
  name: z.string().trim().min(2).max(60).optional(),
  groupId: groupIdSchema.optional(),
  seed: z.number().int().min(1).max(12).optional(),
  tagline: z.string().trim().max(80).optional(),
  photoUrl: z.string().trim().max(400).nullable().optional(),
  teamImageUrl: z.string().trim().max(400).nullable().optional(),
  swapWithPlayerId: z.string().trim().min(1).max(40).optional(),
});

const groupUpdateSchema = z.object({
  name: z.string().trim().min(2).max(40).optional(),
  subtitle: z.string().trim().max(120).optional(),
  imageUrl: z.string().trim().max(400).nullable().optional(),
});

const matchCreateSchema = z.object({
  label: z.string().trim().min(2).max(80),
  stage: matchStageSchema,
  groupId: groupIdSchema.nullable().optional(),
  player1Id: z.string().trim().min(1).max(40),
  player2Id: z.string().trim().min(1).max(40),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  notes: z.string().trim().max(200).optional(),
});

const matchUpdateSchema = z.object({
  label: z.string().trim().min(2).max(80).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  player1Id: z.string().trim().min(1).max(40).nullable().optional(),
  player2Id: z.string().trim().min(1).max(40).nullable().optional(),
  status: matchStatusSchema.optional(),
  notes: z.string().trim().max(200).optional(),
});

const matchResultSchema = z.object({
  score1: z.number().int().min(0).max(99).nullable(),
  score2: z.number().int().min(0).max(99).nullable(),
  penalty1: z.number().int().min(0).max(99).nullable().optional(),
  penalty2: z.number().int().min(0).max(99).nullable().optional(),
  status: matchStatusSchema,
});

const authPasswordSchema = z.object({
  password: z.string().min(6).max(128),
});

// --- Express App ---

const app = express();
app.use(express.json({ limit: '1mb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Serve uploaded images safely
app.get('/api/uploads/:filename', (req, res) => {
  const filename = req.params.filename;
  if (!SAFE_UPLOAD_FILENAME.test(filename)) {
    res.status(400).json({ error: 'Invalid filename.' });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Image not found.' });
    return;
  }
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(resolved);
});

// Public League State
app.get('/api/state', (_req, res) => {
  res.json(buildPublicState(db));
});

// Auth Status
app.get('/api/auth/status', (req, res) => {
  const envConfigured = isEnvAdminConfigured();
  const setupRequired = !envConfigured && !db.adminCredential;
  const authenticated = verifyAdminToken(extractBearerToken(req));
  res.json({ setupRequired, envConfigured, authenticated });
});

// One-time Admin Setup (only when ADMIN_PASSCODE is unset and not yet claimed)
app.post('/api/auth/setup', (req, res) => {
  if (isEnvAdminConfigured()) {
    res.status(409).json({ error: 'Admin passcode is managed via server environment.' });
    return;
  }
  if (db.adminCredential) {
    res.status(409).json({ error: 'Admin account has already been configured.' });
    return;
  }
  const parsed = authPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
    return;
  }
  const { salt, hash } = hashPassword(parsed.data.password);
  db.adminCredential = { salt, hash, createdAt: nowIso() };
  saveDb(db);
  const token = signAdminToken();
  res.json({ token, authenticated: true });
});

// Admin Login
app.post('/api/auth/login', (req, res) => {
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!password) {
    res.status(400).json({ error: 'Password is required.' });
    return;
  }
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode && envPasscode.length > 0) {
    if (!safeCompareStrings(password, envPasscode)) {
      res.status(401).json({ error: 'Invalid admin password.' });
      return;
    }
    res.json({ token: signAdminToken(), authenticated: true });
    return;
  }
  if (!db.adminCredential) {
    res.status(400).json({ error: 'Admin setup is required before signing in.' });
    return;
  }
  if (!verifyPassword(password, db.adminCredential)) {
    res.status(401).json({ error: 'Invalid admin password.' });
    return;
  }
  res.json({ token: signAdminToken(), authenticated: true });
});

app.post('/api/auth/logout', (_req, res) => {
  res.json({ ok: true });
});

// --- Protected Image Upload Endpoint ---

app.post('/api/upload', requireAdmin, (req, res) => {
  upload.single('image')(req, res, (err: unknown) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'Image must be 5 MB or smaller.' });
        return;
      }
      const message = err instanceof Error ? err.message : 'Upload failed.';
      res.status(400).json({ error: message });
      return;
    }
    const file = req.file;
    if (!file || !file.buffer) {
      res.status(400).json({ error: 'No image file received.' });
      return;
    }
    const detected = detectImageType(file.buffer);
    if (!detected) {
      res.status(400).json({ error: 'Unsupported or corrupted image file. Use JPG, PNG, or WEBP.' });
      return;
    }
    const filename = `${crypto.randomUUID()}.${detected.ext}`;
    const destination = path.resolve(UPLOADS_DIR, filename);
    if (!destination.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(destination, file.buffer);
    res.json({
      url: `/api/uploads/${filename}`,
      filename,
      size: file.size,
      mime: detected.mime,
    });
  });
});

app.delete('/api/upload', requireAdmin, (req, res) => {
  const url = typeof req.body?.url === 'string' ? req.body.url : '';
  const filename = extractLocalUploadFilename(url);
  if (!filename) {
    res.status(400).json({ error: 'Invalid upload URL.' });
    return;
  }
  const target = path.resolve(UPLOADS_DIR, filename);
  if (!target.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid path.' });
    return;
  }
  if (fs.existsSync(target) && !isUrlReferenced(url)) {
    fs.unlinkSync(target);
  }
  res.json({ ok: true });
});

// --- Protected Player Endpoints ---

app.post('/api/players', requireAdmin, (req, res) => {
  const parsed = playerCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please check player fields and try again.' });
    return;
  }
  if (!validateSafeUrlOrNull(parsed.data.photoUrl) || !validateSafeUrlOrNull(parsed.data.teamImageUrl)) {
    res.status(400).json({ error: 'Invalid image URL.' });
    return;
  }
  const groupCount = db.players.filter((p) => p.groupId === parsed.data.groupId).length;
  if (groupCount >= 4) {
    res.status(409).json({ error: `Group ${parsed.data.groupId} already has 4 players.` });
    return;
  }
  if (db.players.some((p) => p.code.toLowerCase() === parsed.data.code.toLowerCase())) {
    res.status(409).json({ error: 'Player ID already exists.' });
    return;
  }
  const id = `p-${crypto.randomBytes(4).toString('hex')}`;
  const player: Player = {
    id,
    code: parsed.data.code,
    name: parsed.data.name,
    groupId: parsed.data.groupId,
    seed: parsed.data.seed,
    tagline: parsed.data.tagline || '',
    photoUrl: parsed.data.photoUrl ?? null,
    teamImageUrl: parsed.data.teamImageUrl ?? null,
  };
  db.players.push(player);
  recalculateBracket(db);
  saveDb(db);
  res.status(201).json(buildPublicState(db));
});

app.put('/api/players/:id', requireAdmin, (req, res) => {
  const player = db.players.find((p) => p.id === req.params.id);
  if (!player) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }
  const parsed = playerUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid player update fields.' });
    return;
  }
  if (
    (parsed.data.photoUrl !== undefined && !validateSafeUrlOrNull(parsed.data.photoUrl)) ||
    (parsed.data.teamImageUrl !== undefined && !validateSafeUrlOrNull(parsed.data.teamImageUrl))
  ) {
    res.status(400).json({ error: 'Invalid image URL.' });
    return;
  }
  if (
    parsed.data.code &&
    db.players.some((p) => p.id !== player.id && p.code.toLowerCase() === parsed.data.code!.toLowerCase())
  ) {
    res.status(409).json({ error: 'Another player already uses that Player ID.' });
    return;
  }
  if (parsed.data.groupId && parsed.data.groupId !== player.groupId) {
    const targetGroup = parsed.data.groupId;
    const swapTarget = parsed.data.swapWithPlayerId
      ? db.players.find((p) => p.id === parsed.data.swapWithPlayerId && p.id !== player.id)
      : undefined;
    if (swapTarget && swapTarget.groupId === targetGroup) {
      const oldGroup = player.groupId;
      const oldSeed = player.seed;
      const targetSeed = swapTarget.seed;
      player.groupId = targetGroup;
      player.seed = targetSeed;
      swapTarget.groupId = oldGroup;
      swapTarget.seed = oldSeed;
    } else {
      player.groupId = targetGroup;
      if (parsed.data.seed !== undefined) player.seed = parsed.data.seed;
    }
  } else if (parsed.data.seed !== undefined) {
    player.seed = parsed.data.seed;
  }
  if (parsed.data.code !== undefined) player.code = parsed.data.code;
  if (parsed.data.name !== undefined) player.name = parsed.data.name;
  if (parsed.data.tagline !== undefined) player.tagline = parsed.data.tagline;
  if (parsed.data.photoUrl !== undefined) {
    const previousUrl = player.photoUrl;
    player.photoUrl = parsed.data.photoUrl;
    if (previousUrl && previousUrl !== player.photoUrl) {
      deleteUploadIfUnused(previousUrl);
    }
  }
  if (parsed.data.teamImageUrl !== undefined) {
    const previousTeamUrl = player.teamImageUrl;
    player.teamImageUrl = parsed.data.teamImageUrl;
    if (previousTeamUrl && previousTeamUrl !== player.teamImageUrl) {
      deleteUploadIfUnused(previousTeamUrl);
    }
  }
  recalculateBracket(db);
  saveDb(db);
  res.json(buildPublicState(db));
});

app.put('/api/players/:id/image', requireAdmin, (req, res) => {
  const player = db.players.find((p) => p.id === req.params.id);
  if (!player) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }
  const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
  if (!url || !validateSafeUrlOrNull(url)) {
    res.status(400).json({ error: 'Valid image URL required.' });
    return;
  }
  const previousUrl = player.photoUrl;
  player.photoUrl = url;
  if (previousUrl && previousUrl !== url) {
    deleteUploadIfUnused(previousUrl);
  }
  saveDb(db);
  res.json(buildPublicState(db));
});

app.delete('/api/players/:id/image', requireAdmin, (req, res) => {
  const player = db.players.find((p) => p.id === req.params.id);
  if (!player) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }
  const previousUrl = player.photoUrl;
  player.photoUrl = null;
  if (previousUrl) {
    deleteUploadIfUnused(previousUrl);
  }
  saveDb(db);
  res.json(buildPublicState(db));
});

app.put('/api/players/:id/team-image', requireAdmin, (req, res) => {
  const player = db.players.find((p) => p.id === req.params.id);
  if (!player) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }
  const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
  if (!url || !validateSafeUrlOrNull(url)) {
    res.status(400).json({ error: 'Valid image URL required.' });
    return;
  }
  const previousUrl = player.teamImageUrl;
  player.teamImageUrl = url;
  if (previousUrl && previousUrl !== url) {
    deleteUploadIfUnused(previousUrl);
  }
  saveDb(db);
  res.json(buildPublicState(db));
});

app.delete('/api/players/:id/team-image', requireAdmin, (req, res) => {
  const player = db.players.find((p) => p.id === req.params.id);
  if (!player) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }
  const previousUrl = player.teamImageUrl;
  player.teamImageUrl = null;
  if (previousUrl) {
    deleteUploadIfUnused(previousUrl);
  }
  saveDb(db);
  res.json(buildPublicState(db));
});

app.delete('/api/players/:id', requireAdmin, (req, res) => {
  const idx = db.players.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }
  const [removed] = db.players.splice(idx, 1);
  if (removed?.photoUrl) {
    deleteUploadIfUnused(removed.photoUrl);
  }
  if (removed?.teamImageUrl) {
    deleteUploadIfUnused(removed.teamImageUrl);
  }
  recalculateBracket(db);
  saveDb(db);
  res.json(buildPublicState(db));
});

// --- Protected Group Endpoint ---

app.put('/api/groups/:id', requireAdmin, (req, res) => {
  const groupId = req.params.id as GroupId;
  const group = db.groups.find((g) => g.id === groupId);
  if (!group) {
    res.status(404).json({ error: 'Group not found.' });
    return;
  }
  const parsed = groupUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid group update fields.' });
    return;
  }
  if (parsed.data.imageUrl !== undefined && !validateSafeUrlOrNull(parsed.data.imageUrl)) {
    res.status(400).json({ error: 'Invalid image URL.' });
    return;
  }
  if (parsed.data.name !== undefined) group.name = parsed.data.name;
  if (parsed.data.subtitle !== undefined) group.subtitle = parsed.data.subtitle;
  if (parsed.data.imageUrl !== undefined) {
    const slotKey = (`group${group.id}`) as WebsiteImageSlot;
    const prev = db.siteImages[slotKey]?.url ?? group.imageUrl;
    group.imageUrl = parsed.data.imageUrl;
    db.siteImages[slotKey] = {
      url: parsed.data.imageUrl,
      updatedAt: parsed.data.imageUrl ? nowIso() : null,
    };
    if (prev && prev !== parsed.data.imageUrl) {
      deleteUploadIfUnused(prev);
    }
  }
  saveDb(db);
  res.json(buildPublicState(db));
});

// --- Protected Match Endpoints ---

app.post('/api/matches', requireAdmin, (req, res) => {
  const parsed = matchCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all required match details.' });
    return;
  }
  const { player1Id, player2Id, stage, label, date, time, notes, groupId } = parsed.data;
  if (player1Id === player2Id) {
    res.status(400).json({ error: 'A player cannot be matched against themselves.' });
    return;
  }
  if (!db.players.some((p) => p.id === player1Id) || !db.players.some((p) => p.id === player2Id)) {
    res.status(400).json({ error: 'Both selected players must exist in the roster.' });
    return;
  }
  // Prevent duplicate active matchup in the same stage & date.
  const duplicate = db.matches.some(
    (m) =>
      m.stage === stage &&
      ((m.player1Id === player1Id && m.player2Id === player2Id) ||
        (m.player1Id === player2Id && m.player2Id === player1Id))
  );
  if (duplicate) {
    res.status(409).json({ error: 'A match between these two players already exists in this stage.' });
    return;
  }

  const ts = nowIso();
  const newMatch: Match = {
    id: `m-${crypto.randomBytes(4).toString('hex')}`,
    label,
    stage: stage as MatchStage,
    groupId: groupId ?? null,
    bracketSlot: null,
    player1Id,
    player2Id,
    score1: null,
    score2: null,
    penalty1: null,
    penalty2: null,
    winnerId: null,
    date,
    time,
    status: 'upcoming',
    notes,
    createdAt: ts,
    updatedAt: ts,
  };
  db.matches.push(newMatch);
  recalculateBracket(db);
  saveDb(db);
  res.status(201).json(buildPublicState(db));
});

app.put('/api/matches/:id', requireAdmin, (req, res) => {
  const match = db.matches.find((m) => m.id === req.params.id);
  if (!match) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }
  const parsed = matchUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid match details.' });
    return;
  }
  const nextP1 = parsed.data.player1Id !== undefined ? parsed.data.player1Id : match.player1Id;
  const nextP2 = parsed.data.player2Id !== undefined ? parsed.data.player2Id : match.player2Id;
  if (nextP1 && nextP2 && nextP1 === nextP2) {
    res.status(400).json({ error: 'Select two different players for this match.' });
    return;
  }
  if (!match.player1Source && parsed.data.player1Id !== undefined) match.player1Id = parsed.data.player1Id;
  if (!match.player2Source && parsed.data.player2Id !== undefined) match.player2Id = parsed.data.player2Id;
  if (parsed.data.label !== undefined) match.label = parsed.data.label;
  if (parsed.data.date !== undefined) match.date = parsed.data.date;
  if (parsed.data.time !== undefined) match.time = parsed.data.time;
  if (parsed.data.status !== undefined) match.status = parsed.data.status as MatchStatus;
  if (parsed.data.notes !== undefined) match.notes = parsed.data.notes;
  match.updatedAt = nowIso();
  recalculateBracket(db);
  saveDb(db);
  res.json(buildPublicState(db));
});

app.put('/api/matches/:id/result', requireAdmin, (req, res) => {
  const match = db.matches.find((m) => m.id === req.params.id);
  if (!match) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }
  const parsed = matchResultSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Scores must be whole numbers between 0 and 99.' });
    return;
  }
  const { score1, score2, penalty1 = null, penalty2 = null, status } = parsed.data;
  if (status === 'completed') {
    if (!match.player1Id || !match.player2Id) {
      res.status(400).json({ error: 'Both player slots must be filled before completing this match.' });
      return;
    }
    if (score1 === null || score2 === null) {
      res.status(400).json({ error: 'Enter scores for both players to complete the match.' });
      return;
    }
    if (match.bracketSlot && score1 === score2) {
      if (penalty1 === null || penalty2 === null || penalty1 === penalty2) {
        res.status(400).json({
          error: 'Bracket matches cannot end in a tie. Enter decisive penalty shootout scores.',
        });
        return;
      }
    }
  }
  match.score1 = score1;
  match.score2 = score2;
  match.penalty1 = penalty1;
  match.penalty2 = penalty2;
  match.status = status;
  match.updatedAt = nowIso();
  recalculateBracket(db);
  saveDb(db);
  res.json(buildPublicState(db));
});

app.delete('/api/matches/:id', requireAdmin, (req, res) => {
  const idx = db.matches.findIndex((m) => m.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }
  if (db.matches[idx].bracketSlot) {
    res.status(400).json({ error: 'Core tournament bracket matches cannot be deleted. Reset results instead.' });
    return;
  }
  db.matches.splice(idx, 1);
  recalculateBracket(db);
  saveDb(db);
  res.json(buildPublicState(db));
});

// --- Protected Website Image Endpoints ---

app.put('/api/site-images/:slot', requireAdmin, (req, res) => {
  const slot = req.params.slot as WebsiteImageSlot;
  if (!VALID_IMAGE_SLOTS.has(slot)) {
    res.status(400).json({ error: 'Unknown website image slot.' });
    return;
  }
  const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
  if (!url || !validateSafeUrlOrNull(url)) {
    res.status(400).json({ error: 'Valid image URL required.' });
    return;
  }
  const prevUrl = db.siteImages[slot]?.url ?? null;
  db.siteImages[slot] = { url, updatedAt: nowIso() };
  if (slot === 'groupA' || slot === 'groupB' || slot === 'groupC') {
    const gid = slot.replace('group', '') as GroupId;
    const grp = db.groups.find((g) => g.id === gid);
    if (grp) grp.imageUrl = url;
  }
  if (prevUrl && prevUrl !== url) {
    deleteUploadIfUnused(prevUrl);
  }
  saveDb(db);
  res.json(buildPublicState(db));
});

app.delete('/api/site-images/:slot', requireAdmin, (req, res) => {
  const slot = req.params.slot as WebsiteImageSlot;
  if (!VALID_IMAGE_SLOTS.has(slot)) {
    res.status(400).json({ error: 'Unknown website image slot.' });
    return;
  }
  const prevUrl = db.siteImages[slot]?.url ?? null;
  db.siteImages[slot] = { url: null, updatedAt: null };
  if (slot === 'groupA' || slot === 'groupB' || slot === 'groupC') {
    const gid = slot.replace('group', '') as GroupId;
    const grp = db.groups.find((g) => g.id === gid);
    if (grp) grp.imageUrl = null;
  }
  if (prevUrl) {
    deleteUploadIfUnused(prevUrl);
  }
  saveDb(db);
  res.json(buildPublicState(db));
});

// --- Protected Manual Bracket Endpoints ---

const bracketSlotUpdateSchema = z.object({
  slotId: z.string().trim().min(1).max(20),
  playerId: z.string().trim().min(1).max(40).nullable(),
});

const bracketMatchUpdateSchema = z.object({
  score1: z.number().int().min(0).max(99).nullable(),
  score2: z.number().int().min(0).max(99).nullable(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  notes: z.string().trim().max(240).optional(),
  winnerId: z.string().trim().min(1).max(40).nullable().optional(),
  advanceToSlot: z.string().trim().min(1).max(20).nullable().optional(),
});

app.put('/api/bracket/slot', requireAdmin, (req, res) => {
  const parsed = bracketSlotUpdateSchema.safeParse(req.body);
  if (!parsed.success || !BRACKET_SLOT_ID_SET.has(parsed.data.slotId)) {
    res.status(400).json({ error: 'Invalid bracket position.' });
    return;
  }
  const slotId = parsed.data.slotId as BracketSlotId;
  const playerId = parsed.data.playerId;
  if (playerId !== null) {
    if (!db.players.some((p) => p.id === playerId)) {
      res.status(404).json({ error: 'Selected player does not exist.' });
      return;
    }
    const targetStage = BRACKET_SLOT_META[slotId].stage;
    if (targetStage !== 'champion') {
      const duplicateEntry = BRACKET_SLOT_IDS.find(
        (id) =>
          id !== slotId &&
          BRACKET_SLOT_META[id].stage === targetStage &&
          db.manualBracket.slots[id] === playerId
      );
      if (duplicateEntry) {
        const label = BRACKET_SLOT_META[duplicateEntry].label;
        res.status(409).json({
          error: `This player is already placed in ${label}. Remove them there first to avoid duplicate entries.`,
        });
        return;
      }
    }
  }
  db.manualBracket.slots[slotId] = playerId;
  db.manualBracket.updatedAt = nowIso();
  saveDb(db);
  res.json(buildPublicState(db));
});

app.put('/api/bracket/match/:key', requireAdmin, (req, res) => {
  const key = req.params.key as BracketMatchKey;
  if (!BRACKET_MATCH_KEYS.includes(key)) {
    res.status(400).json({ error: 'Invalid bracket match.' });
    return;
  }
  const parsed = bracketMatchUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please check match scores, date, and time.' });
    return;
  }
  const { score1, score2, date, time, notes = '', winnerId = null, advanceToSlot = null } = parsed.data;
  if (winnerId !== null && !db.players.some((p) => p.id === winnerId)) {
    res.status(400).json({ error: 'Selected winner does not exist.' });
    return;
  }
  const record = db.manualBracket.matches[key];
  record.score1 = score1;
  record.score2 = score2;
  record.date = date;
  record.time = time;
  record.notes = notes;
  record.winnerId = winnerId;
  record.updatedAt = nowIso();

  if (advanceToSlot && BRACKET_SLOT_ID_SET.has(advanceToSlot) && winnerId) {
    const slotId = advanceToSlot as BracketSlotId;
    const targetStage = BRACKET_SLOT_META[slotId].stage;
    if (targetStage !== 'champion') {
      const dup = BRACKET_SLOT_IDS.find(
        (id) =>
          id !== slotId &&
          BRACKET_SLOT_META[id].stage === targetStage &&
          db.manualBracket.slots[id] === winnerId
      );
      if (dup) {
        res.status(409).json({
          error: `Selected winner is already placed in ${BRACKET_SLOT_META[dup].label}.`,
        });
        return;
      }
    }
    db.manualBracket.slots[slotId] = winnerId;
  }

  db.manualBracket.updatedAt = nowIso();
  saveDb(db);
  res.json(buildPublicState(db));
});

app.post('/api/bracket/reset', requireAdmin, (_req, res) => {
  const existingInitial = { ...db.manualBracket.slots };
  const fresh = createDefaultManualBracket(db.players);
  // Preserve Admin's initial 12 player placements; clear qualification, semifinals, final & champion.
  for (const id of BRACKET_SLOT_IDS) {
    if (BRACKET_SLOT_META[id].stage === 'initial') {
      fresh.slots[id] = existingInitial[id] ?? fresh.slots[id];
    }
  }
  fresh.updatedAt = nowIso();
  db.manualBracket = fresh;
  saveDb(db);
  res.json(buildPublicState(db));
});

// --- Protected Reset Tournament Endpoint ---

app.post('/api/tournament/reset', requireAdmin, (_req, res) => {
  db.matches = createDefaultMatches(db.players);
  db.manualBracket = createDefaultManualBracket(db.players);
  recalculateBracket(db);
  saveDb(db);
  res.json(buildPublicState(db));
});

// Error boundary for API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// --- Vite Dev / Static Production Setup ---

async function startServer(): Promise<void> {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CSL eFootball League server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CSL server:', err);
  process.exit(1);
});
