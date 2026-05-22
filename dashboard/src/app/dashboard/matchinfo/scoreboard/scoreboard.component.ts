import { Component, inject, OnInit } from '@angular/core';
import { IconsModule } from '../../../infrastructure/icons';
import { User } from '../../../infrastructure/user';
import { NgClass, NgStyle } from '@angular/common';
import { CSRanks } from '../../home/ranks';
import { MatchData, MatchPlayersSort, PlayerStats } from '../../home/types';
import { locale } from '../../../infrastructure/i18n';

@Component({
  imports: [IconsModule, NgStyle, NgClass],
  templateUrl: './scoreboard.component.html',
  styleUrl: './scoreboard.component.css'
})
export class ScoreboardComponent implements OnInit {
  public sort: MatchPlayersSort = ['kills', 'desc'];
  public tab: 'main' | 'aim' | 'grenades' | 'fun' = 'main';

  public user = inject(User);
  public l = inject(locale);
  public CSRanks = CSRanks;

  public getKnifeKills(player: PlayerStats): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match) return "0";
    const kills = match.kills?.filter((k: any) => Number(k.killerSteamId) === Number(player.steam_id) && k.weaponName?.toLowerCase() === 'knife') || [];
    return kills.length.toString();
  }

  public getTaserKills(player: PlayerStats): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match) return "0";
    const kills = match.kills?.filter((k: any) => Number(k.killerSteamId) === Number(player.steam_id) && k.weaponName?.toLowerCase() === 'taser') || [];
    return kills.length.toString();
  }

  public changeSort(sort: MatchPlayersSort[0]): void {
    if (this.sort[0] == sort) {
      this.sort[1] = this.sort[1] == 'asc' ? 'desc' : 'asc';
      return;
    }

    this.sort = [sort, 'desc'];
  }

  public getSort(sort: MatchPlayersSort[0]): string {
    let sorting: MatchPlayersSort[1] = 'desc';
    if (this.sort[0] == sort) sorting = this.sort[1];
    return sorting == 'desc' ? 'caret-down-filled' : 'caret-up-filled';
  }

  public ratingToPercent(rating: number): number {
    // Kvadratická regrese podle dat
    const percent = 21.16 * rating * rating + 26.19 * rating - 6.72;
    return Math.max(0, Math.min(100, percent)); // oříznutí na 0–100 %
  }

  public getMatchType(match: MatchData, team: string = "A"): string {
    const myScore = team === "A" ? match.teamA.score : match.teamB.score;
    const opponentScore = team === "A" ? match.teamB.score : match.teamA.score;

    if (myScore > opponentScore) return "Victory";
    if (myScore < opponentScore) return "Defeat";
    return "Draw";
  }

  public getKASTColor(kast: number): string {
    let color = "rgb(247, 52, 75)";

    if (kast >= 65) { color = "rgb(245, 232, 120)" }
    if (kast >= 75) { color = "rgb(122, 241, 155)" }
    return color;
  }

  public getMatchTypeColor(match: MatchData, team: string = "A"): string {
    const type = this.getMatchType(match, team);
    let color = "rgb(245, 232, 120)";

    switch(type) {
      case "Win":
        color = "rgb(122, 241, 155)";
        break;
      case "Loss":
        color = "rgb(247, 52, 75)";
        break;
    }
    return color;
  }

  public adrdToColor(delta: number): string {
    let color = "rgb(247, 52, 75)";
    if (delta >= -10) color = "rgb(245, 232, 120)";
    if (delta >= 10) color = "rgb(122, 241, 155)";
    return color;
  }

  public parseDelta(number: number): string {
    if (number > 0) { return `+${number.toFixed(0)}` }
    return number.toFixed(0)
  }

  public adrToColor(adr: number): string {
    let color = "rgb(247, 52, 75)";
    if (adr >= 70) color = "rgb(245, 232, 120)";
    if (adr >= 85) color = "rgb(122, 241, 155)";
    if (adr >= 115) color = "rgb(151, 144, 234)";
    return color;
  }

  public ratingToColor(rating: number): string {
    const ratingPercent = this.ratingToPercent(rating);
    let color = "	rgb(247, 52, 75)";
    switch (true) {
      case ratingPercent >= 85:
        color = "rgb(151, 144, 234)";
        break;
      case ratingPercent >= 60:
        color = "rgb(122, 241, 155)";
        break;
      case ratingPercent >= 40:
        color = "rgb(197, 239, 128)";
        break;
      case ratingPercent >= 20:
        color = "rgb(245, 232, 120)";
        break;
    }
    return color;
  }

  public getAimTime(player: PlayerStats): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match) return "N/A";

    const tickrate = match.tickrate || 64;
    const playerShots = match.shots?.filter((s: any) => Number(s.playerSteamId) === Number(player.steam_id)) || [];
    const playerKills = match.kills?.filter((k: any) => Number(k.killerSteamId) === Number(player.steam_id)) || [];

    if (playerKills.length === 0) return "N/A";

    let totalTTK = 0;
    let validKills = 0;

    for (const kill of playerKills) {
      const threshold = 3 * tickrate;
      const relevantShots = playerShots.filter((s: any) => 
        s.roundNumber === kill.roundNumber &&
        s.tick <= kill.tick &&
        (kill.tick - s.tick) <= threshold
      );

      if (relevantShots.length > 0) {
        const firstShot = relevantShots.reduce((min: any, s: any) => s.tick < min.tick ? s : min, relevantShots[0]);
        const ttkTicks = kill.tick - firstShot.tick;
        const ttkSeconds = ttkTicks / tickrate;
        totalTTK += ttkSeconds;
        validKills++;
      }
    }

    if (validKills === 0) return "N/A";
    const avgTTK = totalTTK / validKills;
    return avgTTK.toFixed(2);
  }

  public getAimColor(timeStr: string): string {
    if (timeStr === "N/A") return "gray";
    const time = parseFloat(timeStr);
    if (time < 0.4) return "rgb(151, 144, 234)";
    if (time < 0.6) return "rgb(122, 241, 155)";
    if (time < 0.8) return "rgb(245, 232, 120)";
    return "rgb(247, 52, 75)";
  }

  public getRifleHs(player: PlayerStats): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match) return "N/A";

    const playerRifleKills = match.kills?.filter((k: any) => Number(k.killerSteamId) === Number(player.steam_id) && ['ak47', 'm4a1', 'm4a1_silencer', 'aug', 'sg556', 'famas', 'galilar'].includes(k.weaponName?.toLowerCase())) || [];
    if (playerRifleKills.length === 0) return "0";

    const hsKills = playerRifleKills.filter((k: any) => k.isHeadshot).length;
    return Math.round((hsKills / playerRifleKills.length) * 100).toString();
  }

  public getPistolHs(player: PlayerStats): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match) return "N/A";

    const playerPistolKills = match.kills?.filter((k: any) => Number(k.killerSteamId) === Number(player.steam_id) && ['glock', 'hkp2000', 'usp_silencer', 'p250', 'tec9', 'fiveseven', 'cz75a', 'deagle', 'revolver'].includes(k.weaponName?.toLowerCase())) || [];
    if (playerPistolKills.length === 0) return "0";

    const hsKills = playerPistolKills.filter((k: any) => k.isHeadshot).length;
    return Math.round((hsKills / playerPistolKills.length) * 100).toString();
  }

  public getAccuracy(player: PlayerStats): string {
    // If we have damage events later we can calculate real accuracy. For now return N/A
    return "N/A";
  }

  ngOnInit(): void {
  }
}
