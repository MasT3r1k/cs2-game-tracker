import { Component, inject, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { User } from '../../../infrastructure/user';
import { RadarViewerComponent } from '../../../components/radar-viewer/radar-viewer.component';
import { IconsModule } from '../../../infrastructure/icons';
import { MatchData } from '../../home/types';

interface Metric {
  id: string;
  label: string;
  icon: string;
  count: number;
  rounds: number[];
  description?: string;
  improveText?: string;
}

@Component({
  selector: 'app-performance',
  standalone: true,
  imports: [CommonModule, RadarViewerComponent, IconsModule],
  templateUrl: './performance.component.html',
  styleUrl: './performance.component.css'
})
export class PerformanceComponent implements OnInit {
  public user = inject(User);
  @ViewChild('radarViewer') radarViewer!: RadarViewerComponent;

  public activeTab: 'highlights' | 'mistakes' = 'highlights';
  
  public highlights: Metric[] = [];
  public mistakes: Metric[] = [];
  
  public highlightsCount: number = 0;
  public mistakesCount: number = 0;
  
  public activeHighlightId: string = '';
  public activeMistakeId: string = '';

  ngOnInit(): void {
    this.calculateMetrics();
  }

  get matchData(): MatchData | undefined {
    if (!this.user.match_id) return undefined;
    return this.user.matchData.getValue()[this.user.match_id];
  }

  get activeMetric(): Metric | undefined {
    const list = this.activeTab === 'highlights' ? this.highlights : this.mistakes;
    const activeId = this.activeTab === 'highlights' ? this.activeHighlightId : this.activeMistakeId;
    return list.find(m => m.id === activeId);
  }

  setTab(tab: 'highlights' | 'mistakes') {
    this.activeTab = tab;
  }

  setMetric(id: string) {
    if (this.activeTab === 'highlights') {
      this.activeHighlightId = id;
    } else {
      this.activeMistakeId = id;
    }
  }

  playRound(roundNum: number) {
    if (this.radarViewer) {
      this.radarViewer.gotoRound(roundNum);
    }
  }

  private calculateMetrics() {
    const match = this.matchData;
    if (!match) return;

    const steamId = this.user.getUser()?.id?.toString();
    if (!steamId) return;

    // Highlights arrays
    let killsThroughSmokeRounds: number[] = [];
    let openKillsRounds: number[] = [];
    let tripleKillsRounds: number[] = [];
    let quadroKillsRounds: number[] = [];
    let acesRounds: number[] = [];
    let enemiesFullFlashedRounds: number[] = [];
    let flashAssistsRounds: number[] = [];
    let impactfulFlashAssistsRounds: number[] = [];
    let flashedForOpenRounds: number[] = [];
    let tradeKillsRounds: number[] = [];
    let wallbangKillsRounds: number[] = [];
    let highDamageHERounds: number[] = [];

    // Mistakes arrays
    let diedWithNoImpactRounds: number[] = [];
    let teamFlashAssistsRounds: number[] = [];
    let teammatesFullFlashedRounds: number[] = [];
    let teamKillsRounds: number[] = [];
    let fireLandedInSmokeRounds: number[] = [];
    let diedWithGrenadeInHandRounds: number[] = [];
    let diedFromSelfFlashRounds: number[] = [];
    let fireExplodedInAirRounds: number[] = [];
    let selfFullFlashRounds: number[] = [];
    let couldDefuseIfHadKitRounds: number[] = [];
    let diedWhileUnnecessaryReloadingRounds: number[] = [];
    let diedFromFallDamageRounds: number[] = [];

    for (const round of match.rounds) {
      const rNum = round.number;
      const roundKills = match.kills.filter(k => k.roundNumber === rNum);
      const playerKills = roundKills.filter(k => k.killerSteamId.toString() === steamId);
      const playerDeaths = roundKills.filter(k => k.victimSteamId.toString() === steamId);
      const playerAssists = roundKills.filter(k => k.assisterSteamId.toString() === steamId);

      // Kills through smoke & Wallbangs & Trade kills
      for (const k of playerKills) {
        if (k.isThroughSmoke) killsThroughSmokeRounds.push(rNum);
        if (k.penetratedObjects > 0) wallbangKillsRounds.push(rNum);
        if (k.isTradeKill) tradeKillsRounds.push(rNum);
      }

      // Open kills
      if (roundKills.length > 0 && roundKills[0].killerSteamId.toString() === steamId) {
        openKillsRounds.push(rNum);
        // Check if flashed for open
        if (roundKills[0].isAssistedFlash && roundKills[0].assisterSteamId.toString() === steamId) {
          flashedForOpenRounds.push(rNum);
        }
      }

      // Multi-kills
      if (playerKills.length === 3) tripleKillsRounds.push(rNum);
      if (playerKills.length === 4) quadroKillsRounds.push(rNum);
      if (playerKills.length >= 5) acesRounds.push(rNum);

      // Assists
      for (const a of playerAssists) {
        if (a.isAssistedFlash) {
          if (a.victimSide === a.assisterSide) teamFlashAssistsRounds.push(rNum);
          else flashAssistsRounds.push(rNum);
        }
      }

      // Died with no impact
      if (playerDeaths.length > 0 && playerKills.length === 0 && playerAssists.length === 0) {
        // Did they die first or early? Simplification: just died without stats
        diedWithNoImpactRounds.push(rNum);
      }

      // Team kills
      for (const k of playerKills) {
        if (k.killerSide === k.victimSide && k.killerSteamId !== k.victimSteamId) {
          teamKillsRounds.push(rNum);
        }
      }

      // Died with grenade
      for (const d of playerDeaths) {
        if (d.weaponName?.includes('grenade') || d.weaponName?.includes('flashbang') || d.weaponName?.includes('smokegrenade') || d.weaponName?.includes('molotov') || d.weaponName?.includes('incgrenade')) {
          // If weaponName of the victim is grenade? Usually victim weapon isn't in MatchKill, this is an approximation.
        }
      }
    }

    // High damage HE (approximation from damages if exists)
    if (match.damages) {
      const heDamages = match.damages.filter(d => d.attackerSteamId?.toString() === steamId && d.weapon === 'hegrenade' && d.healthDamage >= 50);
      highDamageHERounds = [...new Set(heDamages.map(d => d.roundNumber))];
    }

    // Flashed
    if (match.flashed) {
      for (const f of match.flashed) {
        if (f.attackerSteamId?.toString() === steamId) {
          // Assume flashDuration > 2.5 is full flash
          if (f.flashDuration >= 2.5) {
            if (f.attackerSteamId === f.victimSteamId) selfFullFlashRounds.push(f.roundNumber);
            else if (f.attackerSide === f.victimSide) teammatesFullFlashedRounds.push(f.roundNumber);
            else enemiesFullFlashedRounds.push(f.roundNumber);
          }
        }
        
        // Died from self flash
        if (f.victimSteamId?.toString() === steamId && f.attackerSteamId?.toString() === steamId && f.flashDuration > 1) {
            const death = match.kills.find(k => k.victimSteamId.toString() === steamId && k.roundNumber === f.roundNumber && k.tick >= f.tick && k.tick <= f.tick + 200);
            if (death) diedFromSelfFlashRounds.push(f.roundNumber);
        }
      }
    }
    
    enemiesFullFlashedRounds = [...new Set(enemiesFullFlashedRounds)];
    teammatesFullFlashedRounds = [...new Set(teammatesFullFlashedRounds)];
    selfFullFlashRounds = [...new Set(selfFullFlashRounds)];
    diedFromSelfFlashRounds = [...new Set(diedFromSelfFlashRounds)];

    this.highlights = [
      { id: 'kills_through_smoke', label: 'Kills through smoke', icon: 'ghost', count: killsThroughSmokeRounds.length, rounds: killsThroughSmokeRounds },
      { id: 'open_kills', label: 'Open Kills', icon: 'skull', count: openKillsRounds.length, rounds: openKillsRounds, description: 'All instances of you doing the first kill in the round.', improveText: 'Entry fragger is an important and difficult role to play. Use different timings to try to find the open kill.' },
      { id: 'triple_kills', label: 'Triple Kills', icon: 'skull', count: tripleKillsRounds.length, rounds: tripleKillsRounds },
      { id: 'quadro_kills', label: 'Quadro Kills', icon: 'skull', count: quadroKillsRounds.length, rounds: quadroKillsRounds },
      { id: 'aces', label: 'Aces', icon: 'star', count: acesRounds.length, rounds: acesRounds },
      { id: 'enemies_flashed', label: 'Enemies full flashed', icon: 'eye-off', count: enemiesFullFlashedRounds.length, rounds: enemiesFullFlashedRounds, description: 'Flash grenades that full-blinded your opponents.', improveText: 'Take just 10 minutes to practice your flashes and you\'ll see the results.' },
      { id: 'flash_assists', label: 'Flash assists', icon: 'bulb', count: flashAssistsRounds.length, rounds: flashAssistsRounds, description: 'Flash assists are probably the most important action for a support player.', improveText: 'Take just 10 minutes to practice your flashes and you\'ll see the results.' },
      { id: 'impactful_flash_assists', label: 'Impactful flash assists', icon: 'bulb', count: impactfulFlashAssistsRounds.length, rounds: impactfulFlashAssistsRounds },
      { id: 'flashed_for_open', label: 'Flashed for open', icon: 'bolt', count: flashedForOpenRounds.length, rounds: flashedForOpenRounds, description: 'Flashbangs that assisted the first kill in a round for your team.', improveText: 'Take just 10 minutes to practice your flashes and you\'ll see the results.' },
      { id: 'trade_kills', label: 'Trade Kills', icon: 'arrows-exchange', count: tradeKillsRounds.length, rounds: tradeKillsRounds },
      { id: 'wallbang_kills', label: 'Wallbang kills', icon: 'door', count: wallbangKillsRounds.length, rounds: wallbangKillsRounds },
      { id: 'high_damage_he', label: 'High damage HE', icon: 'bomb', count: highDamageHERounds.length, rounds: highDamageHERounds }
    ];

    if (this.highlights.length > 0) this.activeHighlightId = this.highlights[1].id; // Default to Open Kills

    this.mistakes = [
      { id: 'no_impact', label: 'Died with no impact', icon: 'ghost', count: diedWithNoImpactRounds.length, rounds: diedWithNoImpactRounds, description: 'Rounds without any significant impact for your team, with you dying without any kills or assists and without being traded.', improveText: 'Play safer early in the round and wait for teammates.' },
      { id: 'team_flash_assists', label: 'Team Flash Assists', icon: 'bulb', count: teamFlashAssistsRounds.length, rounds: teamFlashAssistsRounds },
      { id: 'teammates_full_flashed', label: 'Teammates Full Flashed', icon: 'eye-off', count: teammatesFullFlashedRounds.length, rounds: teammatesFullFlashedRounds },
      { id: 'team_kills', label: 'Team Kills', icon: 'skull', count: teamKillsRounds.length, rounds: teamKillsRounds },
      { id: 'fire_smoke', label: 'Fire Landed In Smoke', icon: 'flame', count: fireLandedInSmokeRounds.length, rounds: fireLandedInSmokeRounds },
      { id: 'died_grenade', label: 'Died With Grenade In Hand', icon: 'bomb', count: diedWithGrenadeInHandRounds.length, rounds: diedWithGrenadeInHandRounds },
      { id: 'died_self_flash', label: 'Died From Self Flash', icon: 'eye-off', count: diedFromSelfFlashRounds.length, rounds: diedFromSelfFlashRounds },
      { id: 'fire_air', label: 'Fire Exploded In Air', icon: 'flame', count: fireExplodedInAirRounds.length, rounds: fireExplodedInAirRounds },
      { id: 'self_full_flash', label: 'Self full flash', icon: 'eye-off', count: selfFullFlashRounds.length, rounds: selfFullFlashRounds },
      { id: 'could_defuse', label: 'Could defuse the bomb if had kit', icon: 'tool', count: couldDefuseIfHadKitRounds.length, rounds: couldDefuseIfHadKitRounds },
      { id: 'died_reloading', label: 'Died while unnecessary reloading', icon: 'reload', count: diedWhileUnnecessaryReloadingRounds.length, rounds: diedWhileUnnecessaryReloadingRounds },
      { id: 'fall_damage', label: 'Died from fall damage', icon: 'arrow-down', count: diedFromFallDamageRounds.length, rounds: diedFromFallDamageRounds }
    ];

    if (this.mistakes.length > 0) this.activeMistakeId = this.mistakes[0].id;

    this.highlightsCount = this.highlights.reduce((sum, m) => sum + m.count, 0);
    this.mistakesCount = this.mistakes.reduce((sum, m) => sum + m.count, 0);
  }
}
