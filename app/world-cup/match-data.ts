import { JERSEY_TEAMS } from '@/app/sol-striker-jerseys/data';
import type { Match, MatchTeam } from './match-types';

/** Build a MatchTeam from the canonical 48-nation roster. */
function T(code: string): MatchTeam {
    const t = JERSEY_TEAMS[code];
    if (!t) throw new Error(`Unknown team code: ${code}`);
    return { code: t.code, name: t.name, flagCode: t.flagCode || 'us', oddsApiName: t.oddsApiName };
}

/**
 * Demo schedule — opening matchday for each of the 12 groups.
 * Replace with the real 104-match calendar once finalised.
 *
 * Odds are tuned so EV across all three outcomes ≈ 1 (i.e. fair-ish).
 * Points = round(odds × 100), so a 1.40 home win = 140 pts.
 */
export const MATCHES: Match[] = [
    // Group A — opening match
    {
        id: 'wc26-A1',
        homeTeam: T('MEX'),
        awayTeam: T('KOR'),
        kickoffUtc: '2026-06-11T17:00:00Z',
        groupRound: 'Group A',
        status: 'upcoming',
        odds: { home: 2.10, draw: 3.20, away: 3.80 },
    },
    {
        id: 'wc26-A2',
        homeTeam: T('CZE'),
        awayTeam: T('RSA'),
        kickoffUtc: '2026-06-11T20:00:00Z',
        groupRound: 'Group A',
        status: 'upcoming',
        odds: { home: 1.90, draw: 3.40, away: 4.50 },
    },
    // Group B
    {
        id: 'wc26-B1',
        homeTeam: T('CAN'),
        awayTeam: T('SUI'),
        kickoffUtc: '2026-06-12T17:00:00Z',
        groupRound: 'Group B',
        status: 'upcoming',
        odds: { home: 2.80, draw: 3.10, away: 2.50 },
    },
    {
        id: 'wc26-B2',
        homeTeam: T('BIH'),
        awayTeam: T('QAT'),
        kickoffUtc: '2026-06-12T20:00:00Z',
        groupRound: 'Group B',
        status: 'upcoming',
        odds: { home: 1.85, draw: 3.40, away: 4.20 },
    },
    // Group C — Brazil
    {
        id: 'wc26-C1',
        homeTeam: T('BRA'),
        awayTeam: T('HAI'),
        kickoffUtc: '2026-06-13T17:00:00Z',
        groupRound: 'Group C',
        status: 'upcoming',
        odds: { home: 1.30, draw: 5.00, away: 10.00 },
    },
    {
        id: 'wc26-C2',
        homeTeam: T('MAR'),
        awayTeam: T('SCO'),
        kickoffUtc: '2026-06-13T20:00:00Z',
        groupRound: 'Group C',
        status: 'upcoming',
        odds: { home: 2.10, draw: 3.30, away: 3.50 },
    },
    // Group D — USA
    {
        id: 'wc26-D1',
        homeTeam: T('USA'),
        awayTeam: T('AUS'),
        kickoffUtc: '2026-06-14T17:00:00Z',
        groupRound: 'Group D',
        status: 'upcoming',
        odds: { home: 1.70, draw: 3.80, away: 5.00 },
    },
    {
        id: 'wc26-D2',
        homeTeam: T('PAR'),
        awayTeam: T('TUR'),
        kickoffUtc: '2026-06-14T20:00:00Z',
        groupRound: 'Group D',
        status: 'upcoming',
        odds: { home: 2.80, draw: 3.20, away: 2.50 },
    },
    // Group E — Germany
    {
        id: 'wc26-E1',
        homeTeam: T('GER'),
        awayTeam: T('CUW'),
        kickoffUtc: '2026-06-15T17:00:00Z',
        groupRound: 'Group E',
        status: 'upcoming',
        odds: { home: 1.20, draw: 6.50, away: 14.00 },
    },
    {
        id: 'wc26-E2',
        homeTeam: T('CIV'),
        awayTeam: T('ECU'),
        kickoffUtc: '2026-06-15T20:00:00Z',
        groupRound: 'Group E',
        status: 'upcoming',
        odds: { home: 2.40, draw: 3.20, away: 3.00 },
    },
    // Group F — Japan / Nsolerlands
    {
        id: 'wc26-F1',
        homeTeam: T('JPN'),
        awayTeam: T('TUN'),
        kickoffUtc: '2026-06-16T17:00:00Z',
        groupRound: 'Group F',
        status: 'upcoming',
        odds: { home: 1.60, draw: 3.80, away: 5.50 },
    },
    {
        id: 'wc26-F2',
        homeTeam: T('NED'),
        awayTeam: T('SWE'),
        kickoffUtc: '2026-06-16T20:00:00Z',
        groupRound: 'Group F',
        status: 'upcoming',
        odds: { home: 1.85, draw: 3.40, away: 4.30 },
    },
    // Group G — Belgium
    {
        id: 'wc26-G1',
        homeTeam: T('BEL'),
        awayTeam: T('NZL'),
        kickoffUtc: '2026-06-17T17:00:00Z',
        groupRound: 'Group G',
        status: 'upcoming',
        odds: { home: 1.35, draw: 4.80, away: 8.50 },
    },
    {
        id: 'wc26-G2',
        homeTeam: T('EGY'),
        awayTeam: T('IRN'),
        kickoffUtc: '2026-06-17T20:00:00Z',
        groupRound: 'Group G',
        status: 'upcoming',
        odds: { home: 2.30, draw: 3.10, away: 3.20 },
    },
    // Group H — Spain
    {
        id: 'wc26-H1',
        homeTeam: T('ESP'),
        awayTeam: T('CPV'),
        kickoffUtc: '2026-06-18T17:00:00Z',
        groupRound: 'Group H',
        status: 'upcoming',
        odds: { home: 1.25, draw: 5.50, away: 11.00 },
    },
    {
        id: 'wc26-H2',
        homeTeam: T('KSA'),
        awayTeam: T('URU'),
        kickoffUtc: '2026-06-18T20:00:00Z',
        groupRound: 'Group H',
        status: 'upcoming',
        odds: { home: 4.50, draw: 3.30, away: 1.80 },
    },
    // Group I — France
    {
        id: 'wc26-I1',
        homeTeam: T('FRA'),
        awayTeam: T('IRQ'),
        kickoffUtc: '2026-06-19T17:00:00Z',
        groupRound: 'Group I',
        status: 'upcoming',
        odds: { home: 1.25, draw: 5.50, away: 12.00 },
    },
    {
        id: 'wc26-I2',
        homeTeam: T('NOR'),
        awayTeam: T('SEN'),
        kickoffUtc: '2026-06-19T20:00:00Z',
        groupRound: 'Group I',
        status: 'upcoming',
        odds: { home: 2.20, draw: 3.30, away: 3.20 },
    },
    // Group J — Argentina
    {
        id: 'wc26-J1',
        homeTeam: T('ARG'),
        awayTeam: T('JOR'),
        kickoffUtc: '2026-06-20T17:00:00Z',
        groupRound: 'Group J',
        status: 'upcoming',
        odds: { home: 1.40, draw: 4.50, away: 8.00 },
    },
    {
        id: 'wc26-J2',
        homeTeam: T('ALG'),
        awayTeam: T('AUT'),
        kickoffUtc: '2026-06-20T20:00:00Z',
        groupRound: 'Group J',
        status: 'upcoming',
        odds: { home: 3.10, draw: 3.20, away: 2.30 },
    },
    // Group K — Portugal
    {
        id: 'wc26-K1',
        homeTeam: T('POR'),
        awayTeam: T('UZB'),
        kickoffUtc: '2026-06-21T17:00:00Z',
        groupRound: 'Group K',
        status: 'upcoming',
        odds: { home: 1.60, draw: 3.80, away: 6.00 },
    },
    {
        id: 'wc26-K2',
        homeTeam: T('COL'),
        awayTeam: T('COD'),
        kickoffUtc: '2026-06-21T20:00:00Z',
        groupRound: 'Group K',
        status: 'upcoming',
        odds: { home: 1.80, draw: 3.40, away: 4.50 },
    },
    // Group L — Croatia / England
    {
        id: 'wc26-L1',
        homeTeam: T('CRO'),
        awayTeam: T('GHA'),
        kickoffUtc: '2026-06-22T17:00:00Z',
        groupRound: 'Group L',
        status: 'upcoming',
        odds: { home: 1.80, draw: 3.40, away: 4.50 },
    },
    {
        id: 'wc26-L2',
        homeTeam: T('ENG'),
        awayTeam: T('PAN'),
        kickoffUtc: '2026-06-22T20:00:00Z',
        groupRound: 'Group L',
        status: 'upcoming',
        odds: { home: 1.30, draw: 5.00, away: 10.00 },
    },
];

export function getMatchById(id: string): Match | undefined {
    return MATCHES.find(m => m.id === id);
}
