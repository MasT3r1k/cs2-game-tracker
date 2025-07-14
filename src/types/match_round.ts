import { TeamSides } from "./match_team";

export interface MatchRound {
    number: number;
    startTick: number;
    startFrame: number;
    freezeTimeEndTick: number;
    freezeTimeEndFrame: number;
    endTick: number;
    endFrame: number;
    endOfficiallyTick: number;
    endOfficiallyFrame: number;
    overtimeNumber: number;
    teamAName: string;
    teamBName: string;
    teamAScore: number;
    teamBScore: number;
    teamASide: TeamSides;
    teamBSide: TeamSides;
    teamAEquipmentValue: number;
    teamBEquipmentValue: number;
    teamAMoneySpent: number;
    teamBMoneySpent: number;
    teamAEconomyType: EconomyType;
    teamBEconomyType: EconomyType;
    duration: number;
    endReason: RoundEndReason;
    winnerName: string;
    winnerSide: TeamSides;
    teamAStartMoney: number;
    teamBStartMoney: number;
}

export enum RoundEndReason {
    RoundEndReasonStillInProgress,
	RoundEndReasonTargetBombed,
	RoundEndReasonVIPEscaped,
	RoundEndReasonVIPKilled,
	RoundEndReasonTerroristsEscaped,
	RoundEndReasonCTStoppedEscape,
	RoundEndReasonTerroristsStopped,
	RoundEndReasonBombDefused,
	RoundEndReasonCTWin,
	RoundEndReasonTerroristsWin,
	RoundEndReasonDraw,
	RoundEndReasonHostagesRescued,
	RoundEndReasonTargetSaved,
	RoundEndReasonHostagesNotRescued,
	RoundEndReasonTerroristsNotEscaped,
	RoundEndReasonVIPNotEscaped,
	RoundEndReasonGameStart,
	RoundEndReasonTerroristsSurrender,
	RoundEndReasonCTSurrender,
	RoundEndReasonTerroristsPlanted,
	RoundEndReasonCTsReachedHostage    
}

export enum EconomyType {
    EconomyTypePistol   = "pistol",
	EconomyTypeEco      = "eco",
	EconomyTypeSemi     = "semi",
	EconomyTypeForceBuy = "force-buy",
	EconomyTypeFull     = "full"
}