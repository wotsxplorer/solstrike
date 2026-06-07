export interface Team {
  code: string;        // e.g. "MEX"
  name: string;
  flagCode: string;    // ISO 3166-1 alpha-2 lowercase for flagcdn.com
  jerseyUrl?: string;  // optional custom jersey URL (overrides /jerseys/<code>.webp)
}

export type MatchStatus = 'upcoming' | 'live' | 'completed';
export type PredictionOutcome = 'home' | 'draw' | 'away';
export type LeaderboardScope = 'tournament' | 'weekly' | 'matchday';

export interface MatchOdds {
  home: number;
  draw: number;
  away: number;
}

export interface Match {
  id: string;
  homeTeam: Team;
  awayTeam: Team;
  kickoffUtc: string;   // ISO 8601
  groupRound: string;   // e.g. "Group A", "Round of 32"
  status: MatchStatus;
  homeGoals?: number;
  awayGoals?: number;
  odds?: MatchOdds;
  oddsSnapshotAt?: string;
  isCustom?: boolean;   // true for admin-created matches stored in WorldCupCustomMatch
}

export interface Prediction {
  id: string;
  userId: string;
  matchId: string;
  prediction: PredictionOutcome;
  lockedAt?: string;
  pointsAwarded?: number;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatar?: string;
  correctPredictions: number;
  totalPredictions: number;
  totalPoints: number;
  isCurrentUser?: boolean;
}

export interface PrizeCard {
  place: string;
  numeral: string;
  prize: string;
}
