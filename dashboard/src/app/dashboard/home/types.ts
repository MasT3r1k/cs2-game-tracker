export interface MatchData {
  checksum: string;
  game: string;
  demoFilePath: string;
  demoFileName: string;
  source: string;
  matchType: 'wingman' | 'premier' | 'competitive';
  mapName: string;
  shareCode: string;
  tickCount: number;
  tickrate: number;
  framerate: number;
  date: string;
  duration: number;
  serverName: string;
  clientName: string;
  networkProtocol: number;
  buildNumber: number;
  gameType: number;
  gameMode: number;
  isRanked: boolean;
  maxRounds: number;
  map_scale: number;
  origin_x: number;
  origin_y: number;
  radar_size: number;
  overtimeCount: number;
  hasVacLiveBan: boolean;
  teamA: TeamInfo;
  teamB: TeamInfo;
  winner: null | string;
  players: Record<string, PlayerStats>;
  kills: KillEvent[];
  shots: ShotEvent[];
  rounds: Round[];
  playerEconomies: PlayerEconomy[];
  playerPositions: any[]; // nebo konkrétní typ pokud budeš chtít
  playersBuy: PlayerBuy[];
  chatMessages: any[];
  gameModeStr: string;
  match_id: string;
  type: 'wingman' | 'premier' | 'competitive';
  damages?: any[];
  flashed?: any[];
  smokes?: any[];
  chickenDeaths?: any[];
  bombsDefused?: any[];
  bombsExploded?: any[];
  bombsPlantStart?: any[];
  bombsDefuseStart?: any[];
  decoysStart?: any[];
  heGrenadesExplode?: any[];
  flashbangsExplode?: any[];
  grenadeBounces?: any[];
  playersEconomies?: PlayerEconomy[];
  hostagePickedUp?: any[];
  hostagePickupStart?: any[];
  hostagePositions?: any[];
  hostageRescued?: any[];
  clutches?: any[];
}

export interface TeamInfo {
  name: string;
  letter: string;
  score: number;
  scoreFirstHalf: number;
  scoreSecondHalf: number;
  currentSide: number;
}

export interface PlayerStats {
  steam_id: string;
  user_id: number;
  name: string;
  score: number;
  team: TeamInfo;
  mvpCount: number;
  rankType: number;
  rank: number;
  oldRank: number;
  winCount: number;
  crosshairShareCode: string;
  color: number;
  inspectWeaponCount: number;
  killCount: number;
  deathCount: number;
  assistCount: number;
  killDeathRatio: number;
  kast: number;
  bombDefusedCount: number;
  bombPlantedCount: number;
  healthDamage: number;
  armorDamage: number;
  utilityDamage: number;
  headshotCount: number;
  headshotPercent: number;
  oneVsOneCount: number;
  oneVsOneWonCount: number;
  oneVsOneLostCount: number;
  oneVsTwoCount: number;
  oneVsTwoWonCount: number;
  oneVsTwoLostCount: number;
  oneVsThreeCount: number;
  oneVsThreeWonCount: number;
  oneVsThreeLostCount: number;
  oneVsFourCount: number;
  oneVsFourWonCount: number;
  oneVsFourLostCount: number;
  oneVsFiveCount: number;
  oneVsFiveWonCount: number;
  oneVsFiveLostCount: number;
  hostageRescuedCount: number;
  averageKillPerRound: number;
  averageDeathPerRound: number;
  averageDamagePerRound: number;
  averageTakenDamagePerRound: number;
  utilityDamagePerRound: number;
  firstKillCount: number;
  firstDeathCount: number;
  firstTradeDeathCount: number;
  tradeDeathCount: number;
  tradeKillCount: number;
  firstTradeKillCount: number;
  oneKillCount: number;
  twoKillCount: number;
  threeKillCount: number;
  fourKillCount: number;
  fiveKillCount: number;
  hltvRating: number;
  hltvRating2: number;
  avatar: string;
}

export interface KillEvent {
  frame: number;
  tick: number;
  roundNumber: number;
  weaponType: string;
  weaponName: string;
  killerName: string;
  killerSteamId: number;
  killerSide: number;
  killerTeamName: string;
  killerX: number;
  killerY: number;
  killerZ: number;
  is_killer_airborne: boolean;
  is_killer_blinded: boolean;
  isKillerControllingBot: boolean;
  victimName: string;
  victimSteamId: number;
  victimSide: number;
  victimTeamName: string;
  victimX: number;
  victimY: number;
  victimZ: number;
  is_victim_airborne: boolean;
  is_victim_blinded: boolean;
  isVictimControllingBot: boolean;
  isVictimInspectingWeapon: boolean;
  assisterName: string;
  assisterSteamId: number;
  assisterSide: number;
  assisterTeamName: string;
  assisterX: number;
  assisterY: number;
  assisterZ: number;
  isAssisterControllingBot: boolean;
  isHeadshot: boolean;
  penetratedObjects: number;
  isAssistedFlash: boolean;
  isThroughSmoke: boolean;
  isNoScope: boolean;
  isTradeKill: boolean;
  isTradeDeath: boolean;
  distance: number;
}

export interface ShotEvent {
  frame: number;
  tick: number;
  roundNumber: number;
  weaponName: string;
  weaponId: string;
  projectileId: number;
  x: number;
  y: number;
  z: number;
  playerName: string;
  playerSteamId: number;
  playerTeamName: string;
  playerSide: number;
  isPlayerControllingBot: boolean;
  playerVelocityX: number;
  playerVelocityY: number;
  playerVelocityZ: number;
  yaw: number;
  pitch: number;
  recoilIndex: number;
  aimPunchAngleX: number;
  aimPunchAngleY: number;
  viewPunchAngleX: number;
  viewPunchAngleY: number;
}

export interface Round {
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
  teamASide: number;
  teamBSide: number;
  teamAEquipmentValue: number;
  teamBEquipmentValue: number;
  teamAMoneySpent: number;
  teamBmoneySpent: number;
  teamAEconomyType: string;
  teamBEconomyType: string;
  duration: number;
  endReason: number;
  winnerName: string;
  winnerSide: number;
  teamAStartMoney: number;
  teamBStartMoney: number;
}

export interface GrenadePosition {
  tick: number;
  grenadeName: string;
  projectileId: number;
  x: number;
  y: number;
  z: number;
}

export interface GrenadeExplosion {
  tick: number;
  projectileId: number;
  x: number;
  y: number;
  z: number;
}

export interface InfernoPosition {
  tick: number;
  uniqueId: number;
  x: number;
  y: number;
  z: number;
}

export interface PlayerEconomy {
  roundNumber: number;
  name: string;
  steamId: number;
  startMoney: number;
  moneySpent: number;
  equipmentValue: number;
  type: string;
  playerSide: number;
}

export interface PlayerBuy {
  frame: number;
  tick: number;
  roundNumber: number;
  playerSteamId: number;
  playerSide: number;
  playerName: string;
  weaponName: string;
  weaponType: string;
  weaponUniqueId: string;
  hasRefunded: boolean;
}

export type MatchPlayersSort = [
  'kills' | 'deaths' | 'assists' | 'headshots' | 'damage' | 'adr' | 'delta' | 'hltv' | 'kast' | 'fkills' | 'fdeaths' | 'tkills' | 'leetify' | 'personal' | 'kd' | 'aimRating' | 'utilityRating' | null,
  'desc' | 'asc'
];

export enum Teams {
  Unassigned,
  Spectators,
  Terrorists,
  CounterTerrorists
}