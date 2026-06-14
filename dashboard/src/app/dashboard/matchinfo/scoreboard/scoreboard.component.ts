import { Component, inject, OnInit } from '@angular/core';
import { IconsModule } from '../../../infrastructure/icons';
import { User } from '../../../infrastructure/user';
import { NgClass, NgStyle, NgIf } from '@angular/common';
import { CSRanks } from '../../home/ranks';
import { MatchData, MatchPlayersSort, PlayerStats, TeamInfo } from '../../home/types';
import { locale } from '../../../infrastructure/i18n';
import { HttpClient } from '@angular/common/http';
import { AppConfig } from '../../../infrastructure/config';

@Component({
  imports: [IconsModule, NgStyle, NgIf],
  templateUrl: './scoreboard.component.html',
  styleUrl: './scoreboard.component.css'
})
export class ScoreboardComponent implements OnInit {
  public Math = Math;
  public sort: MatchPlayersSort = ['kills', 'desc'];
  public tab: 'main' | 'aim' | 'grenades' | 'fun' = 'main';

  public user = inject(User);
  public l = inject(locale);
  private http = inject(HttpClient);
  public CSRanks = CSRanks;

  public disableStreamerMode() {
    this.http.post(`${AppConfig.API_URL}/api/settings/streamer-mode`, {
      streamerMode: false
    }, { withCredentials: true }).subscribe({
      next: () => {
        const u = this.user.getUser();
        if (u) {
          u.streamerMode = false;
        }
      },
      error: (err) => {
        console.error('Failed to disable streamer mode', err);
      }
    });
  }


  public changeSort(sort: MatchPlayersSort[0]): void {
    if (this.sort[0] == sort) {
      this.sort[1] = this.sort[1] == 'asc' ? 'desc' : 'asc';
      return;
    }

    this.sort = [sort, 'desc'];
  }

  get match(): MatchData | undefined {
    return this.user.matchData.getValue()[this.user.match_id || ''];
  }

  get formattedMapName(): string {
    const map = this.match?.mapName || 'unknown';
    const clean = map.replace(/^(de_|cs_)/, '');
    return clean.charAt(0).toUpperCase() + clean.slice(1);
  }

  get myPlayer(): PlayerStats | undefined {
    if (!this.match) return undefined;
    const userId = this.user.getUser()?.id;
    if (!userId) return undefined;
    return this.match.players[userId];
  }

  get myTeam(): TeamInfo | undefined {
    return this.myPlayer?.team;
  }

  get enemyTeam(): TeamInfo | undefined {
    const match = this.match;
    const myTeam = this.myTeam;
    if (!match || !myTeam) return undefined;
    return match.teamA.letter === myTeam.letter ? match.teamB : match.teamA;
  }

  formatDuration(seconds: number): string {
    if (!seconds) return '0:00:00';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return `${date.getDate()}.${date.getMonth() + 1}.${date.getFullYear()}`;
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
    let color = "rgb(247, 52, 75)";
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

  // --- NEW RATING FUNCTIONS ---
  public getLeetifyRating(player: PlayerStats): number {
    return Number(((player.hltvRating2 - 1.0) * 20).toFixed(2));
  }

  public getPersonalPerformance(player: PlayerStats): number {
    return Number(((player.hltvRating - 1.0) * 20).toFixed(2));
  }

  public getKD(player: PlayerStats): number {
    const deaths = Math.max(1, player.deathCount);
    return Number((player.killCount / deaths).toFixed(2));
  }

  public getAimRating(player: PlayerStats): number {
    return Math.round(player.headshotPercent * 100);
  }

  public getUtilityRating(player: PlayerStats): number {
    return Math.min(100, Math.round(player.utilityDamagePerRound * 10)); // approximate mapping
  }

  public getMaxValue(stat: string): number {
    const match = this.match;
    if (!match) return 1;
    let max = 0;
    const allPlayers = Object.values(match.players) as PlayerStats[];
    for (const p of allPlayers) {
      let val = 0;
      switch (stat) {
        case 'hltv': val = p.hltvRating2; break;
        case 'kd': val = this.getKD(p); break;
        case 'adr': val = p.averageDamagePerRound; break;
        case 'aim': val = this.getAimRating(p); break;
        case 'utility': val = this.getUtilityRating(p); break;
      }
      if (val > max) max = val;
    }
    return max > 0 ? max : 1;
  }

  public getColorForValue(value: number, thresholdPositive: number = 0): string {
    if (value > thresholdPositive) return "rgb(122, 241, 155)"; // Green
    if (value < thresholdPositive) return "rgb(247, 52, 75)"; // Red
    return "gray";
  }

  private RIFLES = ['ak47', 'm4a1', 'm4a1_silencer', 'aug', 'sg556', 'famas', 'galilar'];
  private SNIPERS = ['awp', 'ssg08', 'g3sg1', 'scar20'];
  private PISTOLS = ['glock', 'hkp2000', 'usp_silencer', 'p250', 'tec9', 'fiveseven', 'cz75a', 'deagle', 'revolver'];

  private isWeaponClass(weaponName: string, wClass: string): boolean {
    if (!weaponName) return false;
    const w = weaponName.toLowerCase();
    if (wClass === 'rifle') return this.RIFLES.includes(w);
    if (wClass === 'sniper') return this.SNIPERS.includes(w);
    if (wClass === 'pistol') return this.PISTOLS.includes(w);
    return true;
  }

  public getAimTime(player: PlayerStats, wClass: string = 'all'): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match || !match.kills || !match.shots) return "N/A";

    const tickrate = match.tickrate || 64;
    const playerKills = match.kills.filter((k: any) => Number(k.killerSteamId) === Number(player.steam_id) && this.isWeaponClass(k.weaponName, wClass));
    const playerShots = match.shots.filter((s: any) => Number(s.playerSteamId) === Number(player.steam_id) && this.isWeaponClass(s.weaponName, wClass))
                                   .sort((a: any, b: any) => a.tick - b.tick);

    if (playerKills.length === 0 || playerShots.length === 0) return "N/A";

    let totalTTK = 0;
    let validKills = 0;
    const maxGapTicks = 1.5 * tickrate; // 1.5 seconds max gap between shots to be considered the same engagement

    for (const kill of playerKills) {
      // Find all shots before the kill in the same round
      const earlierShots = playerShots.filter((s: any) => s.roundNumber === kill.roundNumber && s.tick <= kill.tick);
      if (earlierShots.length === 0) continue;

      let engagementStartShot = earlierShots[earlierShots.length - 1];
      
      // Work backwards to find the start of the engagement cluster
      for (let i = earlierShots.length - 1; i > 0; i--) {
        const curr = earlierShots[i];
        const prev = earlierShots[i - 1];
        if ((curr.tick - prev.tick) <= maxGapTicks) {
          engagementStartShot = prev;
        } else {
          break; // The gap is too large, engagement started at curr
        }
      }

      const ttkTicks = kill.tick - engagementStartShot.tick;
      const ttkSeconds = ttkTicks / tickrate;
      totalTTK += ttkSeconds;
      validKills++;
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
    if (!match || !match.shots || !match.damages) return "0";

    const playerShots = match.shots.filter((s: any) => Number(s.playerSteamId) === Number(player.steam_id) && this.isWeaponClass(s.weaponName, 'rifle'));
    if (playerShots.length === 0) return "0";

    const playerHsHits = match.damages.filter((d: any) => Number(d.attackerSteamId) === Number(player.steam_id) && d.hitgroup === 1 && d.attackerSide !== d.victimSide && this.isWeaponClass(d.weaponName, 'rifle'));
    
    // Calculate HS hits per total shots
    const percent = (playerHsHits.length / playerShots.length) * 100;
    return Math.min(100, Math.round(percent)).toString();
  }

  public getPistolHs(player: PlayerStats): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match || !match.shots || !match.damages) return "0";

    const playerShots = match.shots.filter((s: any) => Number(s.playerSteamId) === Number(player.steam_id) && this.isWeaponClass(s.weaponName, 'pistol'));
    if (playerShots.length === 0) return "0";

    const playerHsHits = match.damages.filter((d: any) => Number(d.attackerSteamId) === Number(player.steam_id) && d.hitgroup === 1 && d.attackerSide !== d.victimSide && this.isWeaponClass(d.weaponName, 'pistol'));
    
    const percent = (playerHsHits.length / playerShots.length) * 100;
    return Math.min(100, Math.round(percent)).toString();
  }

  public getAccuracy(player: PlayerStats, wClass: string = 'all'): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match || !match.damages || !match.shots) return "0";
    const playerShots = match.shots.filter((s: any) => Number(s.playerSteamId) === Number(player.steam_id) && this.isWeaponClass(s.weaponName, wClass));
    if (playerShots.length === 0) return "0";
    
    // Only count unique damage ticks so that 1 shot penetrating multiple hitboxes doesn't count as multiple hits for accuracy
    const playerHits = match.damages.filter((d: any) => Number(d.attackerSteamId) === Number(player.steam_id) && d.hitgroup !== 0 && d.attackerSide !== d.victimSide && this.isWeaponClass(d.weaponName, wClass));
    const uniqueHitTicks = new Set(playerHits.map((d: any) => d.tick));
    
    const percent = (uniqueHitTicks.size / playerShots.length) * 100;
    return Math.min(100, Math.round(percent)).toString();
  }

  public getFirstBulletAccuracy(player: PlayerStats, wClass: string = 'rifle'): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match || !match.damages || !match.shots) return "0";
    
    const tickrate = match.tickrate || 64;
    const recoilResetTicks = Math.floor(0.5 * tickrate);

    const playerShots = match.shots
        .filter((s: any) => Number(s.playerSteamId) === Number(player.steam_id) && this.isWeaponClass(s.weaponName, wClass))
        .sort((a: any, b: any) => a.tick - b.tick);
    
    const playerHits = match.damages
        .filter((d: any) => Number(d.attackerSteamId) === Number(player.steam_id) && d.hitgroup !== 0 && d.attackerSide !== d.victimSide && this.isWeaponClass(d.weaponName, wClass));

    if (playerShots.length === 0) return "0";

    let firstBullets = 0;
    let firstBulletHits = 0;
    let prevShotTick = -10000;
    let prevShotRound = -1;

    for (const shot of playerShots) {
      if (shot.roundNumber !== prevShotRound || (shot.tick - prevShotTick) >= recoilResetTicks) {
        firstBullets++;
        // Allow a small window for the hit to register due to potential tick differences
        const hit = playerHits.find((d: any) => d.roundNumber === shot.roundNumber && d.tick >= shot.tick && d.tick <= shot.tick + 3);
        if (hit) {
          firstBulletHits++;
        }
      }
      prevShotTick = shot.tick;
      prevShotRound = shot.roundNumber;
    }

    if (firstBullets === 0) return "0";
    return Math.min(100, Math.round((firstBulletHits / firstBullets) * 100)).toString();
  }

  public getDamageTime(player: PlayerStats, wClass: string = 'all'): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match || !match.damages || !match.shots) return "0";
    const tickrate = match.tickrate || 64;
    const playerShots = match.shots.filter((s: any) => Number(s.playerSteamId) === Number(player.steam_id) && this.isWeaponClass(s.weaponName, wClass))
                                   .sort((a: any, b: any) => a.tick - b.tick);
    const playerHits = match.damages.filter((d: any) => Number(d.attackerSteamId) === Number(player.steam_id) && d.hitgroup !== 0 && d.attackerSide !== d.victimSide && this.isWeaponClass(d.weaponName, wClass));
    if (playerHits.length === 0 || playerShots.length === 0) return "0";
    let totalDT = 0;
    let validHits = 0;
    const maxGapTicks = 1.5 * tickrate;

    for (const hit of playerHits) {
      const earlierShots = playerShots.filter((s: any) => s.roundNumber === hit.roundNumber && s.tick <= hit.tick);
      if (earlierShots.length === 0) continue;

      let engagementStartShot = earlierShots[earlierShots.length - 1];
      
      for (let i = earlierShots.length - 1; i > 0; i--) {
        const curr = earlierShots[i];
        const prev = earlierShots[i - 1];
        if ((curr.tick - prev.tick) <= maxGapTicks) {
          engagementStartShot = prev;
        } else {
          break;
        }
      }

      const dtTicks = hit.tick - engagementStartShot.tick;
      totalDT += dtTicks / tickrate;
      validHits++;
    }
    if (validHits === 0) return "0";
    return (totalDT / validHits).toFixed(2);
  }

  public getFlashAssists(player: PlayerStats): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match) return "0";
    const kills = match.kills?.filter((k: any) => Number(k.assisterSteamId) === Number(player.steam_id) && k.isAssistedFlash) || [];
    return kills.length.toString();
  }

  public getEnemiesFlashed(player: PlayerStats): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match || !match.flashed) return "0";
    const flashed = match.flashed.filter((f: any) => Number(f.flasherSteamId) === Number(player.steam_id) && f.flasherSide !== f.flashedSide);
    return flashed.length.toString();
  }

  public getTotalFlashDuration(player: PlayerStats): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match || !match.flashed) return "0";
    const flashed = match.flashed.filter((f: any) => Number(f.flasherSteamId) === Number(player.steam_id) && f.flasherSide !== f.flashedSide);
    const duration = flashed.reduce((sum: number, f: any) => sum + f.duration, 0);
    return duration.toFixed(2);
  }

  public getSmokesUsed(player: PlayerStats): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match || !match.smokes) return "0";
    const smokes = match.smokes.filter((s: any) => Number(s.throwerSteamId) === Number(player.steam_id));
    return smokes.length.toString();
  }

  public getEnemiesDamagedWithFire(player: PlayerStats): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match || !match.damages) return "0";
    const damages = match.damages.filter((d: any) => Number(d.attackerSteamId) === Number(player.steam_id) && ['Molotov', 'Incendiary Grenade'].includes(d.weaponName) && d.attackerSide !== d.victimSide);
    const uniqueEnemies = new Set(damages.map((d: any) => d.victimSteamId));
    return uniqueEnemies.size.toString();
  }

  public getEnemiesDamagedWithHE(player: PlayerStats): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match || !match.damages) return "0";
    const damages = match.damages.filter((d: any) => Number(d.attackerSteamId) === Number(player.steam_id) && d.weaponName === 'HE Grenade' && d.attackerSide !== d.victimSide);
    const uniqueEnemies = new Set(damages.map((d: any) => d.victimSteamId));
    return uniqueEnemies.size.toString();
  }

  public getChickenKills(player: PlayerStats): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match || !match.chickenDeaths) return "0";
    const kills = match.chickenDeaths.filter((c: any) => Number(c.killerSteamId) === Number(player.steam_id));
    return kills.length.toString();
  }

  public getKnifeKills(player: PlayerStats): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match || !match.kills) return "0";
    const kills = match.kills.filter((k: any) => Number(k.killerSteamId) === Number(player.steam_id) && k.weaponName?.toLowerCase().includes('knife'));
    return kills.length.toString();
  }

  public getTaserKills(player: PlayerStats): string {
    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match || !match.kills) return "0";
    const kills = match.kills.filter((k: any) => Number(k.killerSteamId) === Number(player.steam_id) && k.weaponName?.toLowerCase() === 'taser');
    return kills.length.toString();
  }

  private bestValues = new Map<string, Map<string, number>>();

  public isBest(value: string | number, type: string, lowerIsBetter: boolean = false): boolean {
    const numValue = Number(value);
    if (isNaN(numValue) || numValue <= 0) return false;

    const match = this.user.matchData.getValue()[this.user.match_id!];
    if (!match) return false;

    if (!this.bestValues.has(match.match_id!)) {
        this.bestValues.set(match.match_id!, new Map());
    }
    const matchBest = this.bestValues.get(match.match_id!)!;

    if (!matchBest.has(type)) {
        let best = lowerIsBetter ? Infinity : 0;
        const allPlayers = Object.values(match.players) as PlayerStats[];
        for (const p of allPlayers) {
            let pVal = 0;
            switch(type) {
                case 'kills': pVal = p.killCount; break;
                case 'deaths': pVal = p.deathCount; break;
                case 'assists': pVal = p.assistCount; break;
                case 'headshots': pVal = p.headshotCount; break;
                case 'damage': pVal = p.healthDamage; break;
                case 'adr': pVal = p.averageDamagePerRound; break;
                case 'adrDiff': pVal = p.averageDamagePerRound - p.averageTakenDamagePerRound; break;
                case 'kast': pVal = p.kast; break;
                case 'fkills': pVal = p.firstKillCount; break;
                case 'fdeaths': pVal = p.firstDeathCount; break;
                case 'tkills': pVal = p.tradeKillCount; break;
                case 'leetify': pVal = this.getLeetifyRating(p); break;
                case 'personal': pVal = this.getPersonalPerformance(p); break;
                case 'hltv': pVal = p.hltvRating2; break;
                case 'kd': pVal = this.getKD(p); break;
                case 'aimRating': pVal = this.getAimRating(p); break;
                case 'utilityRating': pVal = this.getUtilityRating(p); break;
                case 'aimTime': pVal = Number(this.getAimTime(p, 'rifle')); break;
                case 'damageTimeSniper': pVal = Number(this.getDamageTime(p, 'sniper')); break;
                case 'accuracy': pVal = Number(this.getAccuracy(p, 'rifle')); break;
                case 'firstBulletAcc': pVal = Number(this.getFirstBulletAccuracy(p, 'rifle')); break;
                case 'rifleHs': pVal = Number(this.getRifleHs(p)); break;
                case 'pistolHs': pVal = Number(this.getPistolHs(p)); break;
                case 'flashAssists': pVal = Number(this.getFlashAssists(p)); break;
                case 'enemiesFlashed': pVal = Number(this.getEnemiesFlashed(p)); break;
                case 'flashDuration': pVal = Number(this.getTotalFlashDuration(p)); break;
                case 'utilityDamage': pVal = p.utilityDamage; break;
                case 'smokesUsed': pVal = Number(this.getSmokesUsed(p)); break;
                case 'fireDamage': pVal = Number(this.getEnemiesDamagedWithFire(p)); break;
                case 'heDamage': pVal = Number(this.getEnemiesDamagedWithHE(p)); break;
                case 'chickenKills': pVal = Number(this.getChickenKills(p)); break;
                case 'knifeKills': pVal = Number(this.getKnifeKills(p)); break;
                case 'taserKills': pVal = Number(this.getTaserKills(p)); break;
                case 'inspectWeaponCount': pVal = p.inspectWeaponCount; break;
            }
            // For leetify rating, it can be less than 0, but we still want the highest value
            // We need to bypass the `pVal > 0` check for ratings that can be negative.
            const allowNegative = ['leetify', 'personal', 'adrDiff'].includes(type);
            if (pVal > 0 || allowNegative) {
                if (lowerIsBetter && pVal < best) best = pVal;
                if (!lowerIsBetter && pVal > best) best = pVal;
            }
        }
        if (best === Infinity) best = 0;
        matchBest.set(type, best);
    }

    const bestVal = matchBest.get(type);
    return bestVal !== undefined && bestVal > 0 && numValue === bestVal;
  }

  ngOnInit(): void {
  }
}
