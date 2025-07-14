import { TeamSides } from "./match_team";

export interface MatchClutch {
    frame: number;
    tick: number;
    roundNumber: number;
    opponentCount: number;
    side: TeamSides;
    hasWon: boolean;
    clutcherSteamId: number;
    clutcherName: string;
    clutcherSurvived: boolean;
    clutcherKillCount: number;
}