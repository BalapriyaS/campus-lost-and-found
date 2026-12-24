import { getDb, mutateDb, newId, type ItemRecord, type NotificationRecord } from './store.ts';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'near', 'from', 'that', 'this', 'have', 'was', 'were',
  'are', 'been', 'into', 'left', 'found', 'lost', 'item', 'campus', 'please', 'reach',
  'out', 'after', 'before', 'inside', 'outside', 'around', 'side', 'very', 'some',
  'your', 'mine', 'they', 'them', 'just', 'there', 'here', 'about', 'desk', 'room',
  'hall', 'block', 'floor', 'spotting', 'spotted', 'misplaced', 'dropped', 'someone',
  'anyone', 'has', 'had', 'its', 'our', 'his', 'her', 'their', 'not', 'but', 'all',
]);

export function extractKeywords(...parts: string[]): string[] {
  const tokens = new Set<string>();
  for (const part of parts) {
    const cleaned = part
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/);
    for (const word of cleaned) {
      if (word.length >= 3 && !STOP_WORDS.has(word)) {
        tokens.add(word);
      }
    }
  }
  return Array.from(tokens).slice(0, 40);
}

export interface MatchCandidateInput {
  _id: string;
  type: 'lost' | 'found';
  title: string;
  category: string;
  description: string;
  location: string;
  date: string;
  status: string;
  keywords?: string[];
}

export interface MatchResult {
  item: MatchCandidateInput;
  score: number;
  reasons: string[];
}

function dayDiff(dateA: string, dateB: string): number {
  const a = new Date(`${dateA}T00:00:00Z`).getTime();
  const b = new Date(`${dateB}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 999;
  return Math.round(Math.abs(a - b) / (1000 * 60 * 60 * 24));
}

export function scoreItemPair(
  source: MatchCandidateInput,
  candidate: MatchCandidateInput
): MatchResult {
  if (source._id === candidate._id || source.type === candidate.type) {
    return { item: candidate, score: 0, reasons: [] };
  }

  let score = 0;
  const reasons: string[] = [];

  if (source.category === candidate.category) {
    score += 35;
    reasons.push('Same category');
  }

  const locA = source.location.trim().toLowerCase();
  const locB = candidate.location.trim().toLowerCase();
  if (locA && locB) {
    if (locA === locB) {
      score += 25;
      reasons.push(`Same location (${candidate.location})`);
    } else if (locA.includes(locB) || locB.includes(locA)) {
      score += 15;
      reasons.push(`Nearby location (${candidate.location})`);
    }
  }

  const diff = dayDiff(source.date, candidate.date);
  if (diff <= 2) {
    score += 20;
    reasons.push(diff === 0 ? 'Same day' : `${diff} ${diff === 1 ? 'day' : 'days'} apart`);
  } else if (diff <= 7) {
    score += 12;
    reasons.push(`${diff} days apart`);
  } else if (diff <= 14) {
    score += 5;
    reasons.push(`${diff} days apart`);
  }

  const kwA = new Set(
    source.keywords?.length ? source.keywords : extractKeywords(source.title, source.description)
  );
  const kwB = new Set(
    candidate.keywords?.length
      ? candidate.keywords
      : extractKeywords(candidate.title, candidate.description)
  );
  const overlap: string[] = [];
  for (const w of kwA) {
    if (kwB.has(w)) overlap.push(w);
  }
  if (overlap.length > 0) {
    const unionSize = new Set([...kwA, ...kwB]).size || 1;
    const kwScore = Math.min(
      20,
      Math.round(
        (overlap.length / Math.min(kwA.size || 1, 5)) * 16 +
          (overlap.length / unionSize) * 10
      )
    );
    score += kwScore;
    reasons.push(`Shared keywords: ${overlap.slice(0, 3).join(', ')}`);
  }

  return { item: candidate, score: Math.min(100, score), reasons };
}

export function findMatchesInStore(
  sourceItem: ItemRecord,
  limit = 5
): Array<{ item: ItemRecord; score: number; reasons: string[] }> {
  const db = getDb();
  const oppositeType = sourceItem.type === 'lost' ? 'found' : 'lost';
  const candidates = db.items
    .filter(
      (i) =>
        i.type === oppositeType &&
        (i.status === 'Open' || i.status === 'Claim Pending') &&
        i._id !== sourceItem._id
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 120);

  const scored: Array<{ item: ItemRecord; score: number; reasons: string[] }> = [];
  for (const cand of candidates) {
    const result = scoreItemPair(sourceItem, cand);
    if (result.score >= 30) {
      scored.push({ item: cand, score: result.score, reasons: result.reasons });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

export async function notifyPotentialMatches(sourceItem: ItemRecord): Promise<number> {
  const matches = findMatchesInStore(sourceItem, 3);
  const strongMatches = matches.filter((m) => m.score >= 45);
  if (strongMatches.length === 0) return 0;

  return mutateDb((db) => {
    const now = new Date().toISOString();
    let created = 0;

    for (const match of strongMatches) {
      if (match.item.ownerId === sourceItem.ownerId) continue;
      const forSource: NotificationRecord = {
        _id: newId(),
        userId: sourceItem.ownerId,
        type: 'match',
        title: `Possible match for "${sourceItem.title}"`,
        message: `A ${match.item.type} post titled "${match.item.title}" may be related to your report.`,
        itemId: match.item._id,
        claimId: null,
        read: false,
        createdAt: now,
      };

      const forMatch: NotificationRecord = {
        _id: newId(),
        userId: match.item.ownerId,
        type: 'match',
        title: `Possible match for "${match.item.title}"`,
        message: `A new ${sourceItem.type} post titled "${sourceItem.title}" may be related to your report.`,
        itemId: sourceItem._id,
        claimId: null,
        read: false,
        createdAt: now,
      };

      db.notifications.push(forSource, forMatch);
      created += 2;
    }

    return created;
  });
}
