export interface MatchTeam {
    name: string;
    letter: string;
    score: number;
    scoreFirstHalf: number;
    scoreSecondHalf: number;
    currentSide: TeamSides;
}

export enum TeamSides {
    TeamUnassigned,
    TeamSpectators,
    TeamTerrorists,
    TeamCounterTerrorists
}