import { TeamSides } from "./match_team";

export interface MatchShot {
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
    playerSide: TeamSides;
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