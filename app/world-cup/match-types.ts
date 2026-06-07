export type MatchStatus = 'upcoming' | 'live' | 'completed';
export type PredictionOutcome = 'home' | 'draw' | 'away';
export type LeaderboardScope = 'tournament' | 'weekly' | 'matchday';

export interface MatchTeam {
    code: string;        // e.g. "MEX"
    name: string;
    flagCode: string;    // ISO 3166-1 alpha-2 (or e.g. gb-eng) for flagcdn.com
    oddsApiName: string; // name used by the-odds-api.com
    jerseyUrl?: string;  // custom jersey URL (overrides /jerseys/<code>.webp)
}

export interface MatchOdds {
    home: number;
    draw: number;
    away: number;
}

export interface MatchTotals {
    line: number;   // goal line, e.g. 2.5
    over: number;   // decimal odds for Over <line>
    under: number;  // decimal odds for Under <line>
}

export interface MatchBtts {
    yes: number;
    no: number;
}

export interface MatchDoubleChance {
    homeDraw: number;  // 1X
    homeAway: number;  // 12
    drawAway: number;  // X2
}

export interface Match {
    id: string;
    homeTeam: MatchTeam;
    awayTeam: MatchTeam;
    kickoffUtc: string;   // ISO 8601
    groupRound: string;
    status: MatchStatus;
    homeGoals?: number;
    awayGoals?: number;
    odds?: MatchOdds;
    totals?: MatchTotals;            // Over/Under goals market
    btts?: MatchBtts;                // Both Teams To Score
    doubleChance?: MatchDoubleChance; // 1X / 12 / X2
    isCustom?: boolean;   // true for admin-created matches stored in WorldCupCustomMatch
}

export interface MatchLeaderRow {
    rank: number;
    walletAddress: string;
    username: string;
    correctPredictions: number;
    totalPredictions: number;
    totalPoints: number;
    isCurrentUser?: boolean;
}
