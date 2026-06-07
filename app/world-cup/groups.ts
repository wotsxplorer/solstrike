export type Team = { code: string; name: string; flagCode: string };
export type Group = { id: string; teams: Team[] };

export const GROUPS_A_F: Group[] = [
    { id: "A", teams: [{ code: "MEX", name: "Mexico", flagCode: "mx" }, { code: "KOR", name: "South Korea", flagCode: "kr" }, { code: "CZE", name: "Czech Republic", flagCode: "cz" }, { code: "RSA", name: "South Africa", flagCode: "za" }] },
    { id: "B", teams: [{ code: "ARG", name: "Argentina", flagCode: "ar" }, { code: "DEN", name: "Denmark", flagCode: "dk" }, { code: "UZB", name: "Uzbekistan", flagCode: "uz" }, { code: "NGA", name: "Nigeria", flagCode: "ng" }] },
    { id: "C", teams: [{ code: "FRA", name: "France", flagCode: "fr" }, { code: "COL", name: "Colombia", flagCode: "co" }, { code: "SRB", name: "Serbia", flagCode: "rs" }, { code: "NZL", name: "New Zealand", flagCode: "nz" }] },
    { id: "D", teams: [{ code: "BRA", name: "Brazil", flagCode: "br" }, { code: "ITA", name: "Italy", flagCode: "it" }, { code: "ECU", name: "Ecuador", flagCode: "ec" }, { code: "GHA", name: "Ghana", flagCode: "gh" }] },
    { id: "E", teams: [{ code: "ENG", name: "England", flagCode: "gb-eng" }, { code: "JPN", name: "Japan", flagCode: "jp" }, { code: "TUR", name: "Turkey", flagCode: "tr" }, { code: "CRC", name: "Costa Rica", flagCode: "cr" }] },
    { id: "F", teams: [{ code: "GER", name: "Germany", flagCode: "de" }, { code: "URU", name: "Uruguay", flagCode: "uy" }, { code: "USA", name: "United States", flagCode: "us" }, { code: "WAL", name: "Wales", flagCode: "gb-wls" }] },
];

export const GROUPS_G_L: Group[] = [
    { id: "G", teams: [{ code: "ESP", name: "Spain", flagCode: "es" }, { code: "MAR", name: "Morocco", flagCode: "ma" }, { code: "CIV", name: "Ivory Coast", flagCode: "ci" }, { code: "AUS", name: "Australia", flagCode: "au" }] },
    { id: "H", teams: [{ code: "POR", name: "Portugal", flagCode: "pt" }, { code: "SEN", name: "Senegal", flagCode: "sn" }, { code: "POL", name: "Poland", flagCode: "pl" }, { code: "IRN", name: "Iran", flagCode: "ir" }] },
    { id: "I", teams: [{ code: "NED", name: "Nsolerlands", flagCode: "nl" }, { code: "EGY", name: "Egypt", flagCode: "eg" }, { code: "CHI", name: "Chile", flagCode: "cl" }, { code: "SVN", name: "Slovenia", flagCode: "si" }] },
    { id: "J", teams: [{ code: "BEL", name: "Belgium", flagCode: "be" }, { code: "CMR", name: "Cameroon", flagCode: "cm" }, { code: "UKR", name: "Ukraine", flagCode: "ua" }, { code: "PAR", name: "Paraguay", flagCode: "py" }] },
    { id: "K", teams: [{ code: "CRO", name: "Croatia", flagCode: "hr" }, { code: "ALG", name: "Algeria", flagCode: "dz" }, { code: "VEN", name: "Venezuela", flagCode: "ve" }, { code: "GRE", name: "Greece", flagCode: "gr" }] },
    { id: "L", teams: [{ code: "SUI", name: "Switzerland", flagCode: "ch" }, { code: "KSA", name: "Saudi Arabia", flagCode: "sa" }, { code: "PER", name: "Peru", flagCode: "pe" }, { code: "IRQ", name: "Iraq", flagCode: "iq" }] },
];

export const ALL_GROUPS: Group[] = [...GROUPS_A_F, ...GROUPS_G_L];
export const STAKE_PER_GROUP = 100;
export const KICKOFF_DATE = new Date("2026-06-11T17:00:00Z");

export function groupById(id: string): Group | undefined {
    return ALL_GROUPS.find(g => g.id === id);
}
