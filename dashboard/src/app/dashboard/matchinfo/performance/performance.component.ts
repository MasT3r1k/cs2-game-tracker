import { Component, inject, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { User } from '../../../infrastructure/user';
import { RadarViewerComponent } from '../../../components/radar-viewer/radar-viewer.component';
import { FormsModule } from '@angular/forms';
import { IconsModule } from '../../../infrastructure/icons';
import { DropdownComponent, DropdownOption } from '../../../components/dropdown/dropdown';
import { MatchData } from '../../home/types';
import { locale } from '../../../infrastructure/i18n';

interface MetricEvent {
  round: number;
  startTick: number;
  stopTick: number;
  focusPlayerId?: string;
}

interface Metric {
  id: string;
  label: string;
  icon: string;
  count: number;
  events: MetricEvent[];
  description?: string;
  improveText?: string;
}

@Component({
  selector: 'app-performance',
  standalone: true,
  imports: [CommonModule, RadarViewerComponent, IconsModule, FormsModule, DropdownComponent],
  templateUrl: './performance.component.html',
  styleUrl: './performance.component.css'
})
export class PerformanceComponent implements OnInit {
  public user = inject(User);
  public l = inject(locale);
  @ViewChild('radarViewer') radarViewer!: RadarViewerComponent;

  public activeTab: 'highlights' | 'mistakes' = 'highlights';
  
  public highlights: Metric[] = [];
  public mistakes: Metric[] = [];
  
  public highlightsCount: number = 0;
  public mistakesCount: number = 0;
  
  public activeHighlightId: string = '';
  public activeMistakeId: string = '';

  public clipSettings = {
    highlights: { preSeconds: 3, postSeconds: 2 },
    mistakes: { preSeconds: 3, postSeconds: 1 }
  };

  public playerFilter: string = '';
  public playerOptions: DropdownOption[] = [];

  ngOnInit(): void {
    const steamId = this.user.getUser()?.id?.toString() || '';
    this.playerFilter = steamId;
    this.initPlayerOptions();
    this.calculateMetrics();
  }

  private initPlayerOptions() {
    this.playerOptions = [];
    const match = this.matchData;
    if (match && match.players) {
      Object.keys(match.players).forEach(id => {
        this.playerOptions.push({
          label: match.players[id].name,
          value: id
        });
      });
    }
  }

  public onPlayerFilterChange() {
    this.activeEvent = null;
    this.calculateMetrics();
  }

  autoPlayFirstEvent() {
    const metric = this.activeMetric;
    if (metric && metric.events.length > 0) {
      this.playEvent(metric.events[0]);
    } else {
      this.activeEvent = null;
    }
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
    this.autoPlayFirstEvent();
  }

  setMetric(id: string) {
    if (this.activeTab === 'highlights') {
      this.activeHighlightId = id;
    } else {
      this.activeMistakeId = id;
    }
    this.autoPlayFirstEvent();
  }

  public activeEvent: MetricEvent | null = null;
  public showOutro: boolean = false;
  private clipStopInterval: any;

  ngOnDestroy() {
    if (this.clipStopInterval) {
      clearInterval(this.clipStopInterval);
    }
  }

  playEvent(event: MetricEvent) {
    this.activeEvent = event;
    this.showOutro = false;
    if (this.radarViewer) {
      if (this.clipStopInterval) clearInterval(this.clipStopInterval);
      
      this.radarViewer.is_playing = false;
      this.radarViewer.loadRoundInfo(event.round, false, () => {
        this.radarViewer.roundNumber.next(event.round);
        
        // Start precisely at the event tick
        this.radarViewer.tick = event.startTick;

        this.radarViewer.registerActions();
        
        // Auto play on select
        this.radarViewer.is_playing = true;
        this.radarViewer.mapZoom = 1.2;
        if (event.focusPlayerId) {
          this.radarViewer.followedPlayerId = event.focusPlayerId;
        } else {
          this.radarViewer.followedPlayerId = this.user.getUser()?.id?.toString() || null;
        }
        
        this.clipStopInterval = setInterval(() => {
          if (this.radarViewer.tick >= event.stopTick && this.radarViewer.is_playing) {
            this.radarViewer.is_playing = false;
            this.showOutro = true;
            clearInterval(this.clipStopInterval);
          }
        }, 100);
      });
    }
  }

  private calculateMetrics() {
    const match = this.matchData;
    if (!match) return;

    const steamId = this.playerFilter;
    if (!steamId) return;

    // Highlights arrays
    let killsThroughSmokeEvents: MetricEvent[] = [];
    let openKillsEvents: MetricEvent[] = [];
    let tripleKillsEvents: MetricEvent[] = [];
    let quadroKillsEvents: MetricEvent[] = [];
    let acesEvents: MetricEvent[] = [];
    let enemiesFullFlashedEvents: MetricEvent[] = [];
    let flashAssistsEvents: MetricEvent[] = [];
    let impactfulFlashAssistsEvents: MetricEvent[] = [];
    let flashedForOpenEvents: MetricEvent[] = [];
    let tradeKillsEvents: MetricEvent[] = [];
    let wallbangKillsEvents: MetricEvent[] = [];
    let highDamageHEEvents: MetricEvent[] = [];

    // Mistakes arrays
    let diedWithNoImpactEvents: MetricEvent[] = [];
    let teamFlashAssistsEvents: MetricEvent[] = [];
    let teammatesFullFlashedEvents: MetricEvent[] = [];
    let teamKillsEvents: MetricEvent[] = [];
    let fireLandedInSmokeEvents: MetricEvent[] = [];
    let diedWithGrenadeInHandEvents: MetricEvent[] = [];
    let diedFromSelfFlashEvents: MetricEvent[] = [];
    let fireExplodedInAirEvents: MetricEvent[] = [];
    let selfFullFlashEvents: MetricEvent[] = [];
    let couldDefuseIfHadKitEvents: MetricEvent[] = [];
    let diedWhileUnnecessaryReloadingEvents: MetricEvent[] = [];
    let diedFromFallDamageEvents: MetricEvent[] = [];

    const tickrate = match.tickrate || 64;
    const hlPreTick = Math.floor(tickrate * this.clipSettings.highlights.preSeconds);
    const hlPostTick = Math.floor(tickrate * this.clipSettings.highlights.postSeconds);
    const msPreTick = Math.floor(tickrate * this.clipSettings.mistakes.preSeconds);
    const msPostTick = Math.floor(tickrate * this.clipSettings.mistakes.postSeconds);

    for (const round of match.rounds) {
      const rNum = round.number;
      const roundKills = match.kills.filter(k => k.roundNumber === rNum);
      const playerKills = roundKills.filter(k => k.killerSteamId.toString() === steamId);
      const playerDeaths = roundKills.filter(k => k.victimSteamId.toString() === steamId);
      const playerAssists = roundKills.filter(k => k.assisterSteamId.toString() === steamId);

      // Kills through smoke & Wallbangs & Trade kills
      for (const k of playerKills) {
        const ev = { round: rNum, startTick: Math.max(0, k.tick - hlPreTick), stopTick: k.tick + hlPostTick, focusPlayerId: steamId };
        if (k.isThroughSmoke) killsThroughSmokeEvents.push(ev);
        if (k.penetratedObjects > 0) wallbangKillsEvents.push(ev);
        if (k.isTradeKill) tradeKillsEvents.push(ev);
      }

      // Open kills
      if (roundKills.length > 0 && roundKills[0].killerSteamId.toString() === steamId) {
        openKillsEvents.push({ round: rNum, startTick: Math.max(0, roundKills[0].tick - hlPreTick), stopTick: roundKills[0].tick + hlPostTick, focusPlayerId: steamId });
        // Check if flashed for open
        if (roundKills[0].isAssistedFlash && roundKills[0].assisterSteamId.toString() === steamId) {
          flashedForOpenEvents.push({ round: rNum, startTick: Math.max(0, roundKills[0].tick - hlPreTick), stopTick: roundKills[0].tick + hlPostTick, focusPlayerId: steamId });
        }
      }

      // Multi-kills
      if (playerKills.length >= 3) {
        const ev = { round: rNum, startTick: Math.max(0, playerKills[0].tick - hlPreTick), stopTick: playerKills[playerKills.length - 1].tick + hlPostTick, focusPlayerId: steamId };
        if (playerKills.length === 3) tripleKillsEvents.push(ev);
        if (playerKills.length === 4) quadroKillsEvents.push(ev);
        if (playerKills.length >= 5) acesEvents.push(ev);
      }

      // Assists
      for (const a of playerAssists) {
        if (a.isAssistedFlash) {
          if (a.victimSide === a.assisterSide) {
            teamFlashAssistsEvents.push({ round: rNum, startTick: Math.max(0, a.tick - msPreTick), stopTick: a.tick + msPostTick, focusPlayerId: steamId });
          } else {
            flashAssistsEvents.push({ round: rNum, startTick: Math.max(0, a.tick - hlPreTick), stopTick: a.tick + hlPostTick, focusPlayerId: steamId });
          }
        }
      }

      // Died with no impact
      if (playerDeaths.length > 0 && playerKills.length === 0 && playerAssists.length === 0) {
        diedWithNoImpactEvents.push({ round: rNum, startTick: Math.max(0, playerDeaths[0].tick - msPreTick), stopTick: playerDeaths[0].tick + msPostTick, focusPlayerId: steamId });
      }

      // Team kills
      for (const k of playerKills) {
        if (k.killerSide === k.victimSide && k.killerSteamId !== k.victimSteamId) {
          teamKillsEvents.push({ round: rNum, startTick: Math.max(0, k.tick - msPreTick), stopTick: k.tick + msPostTick, focusPlayerId: steamId });
        }
      }

      // Died with grenade
      for (const d of playerDeaths) {
        if (d.weaponName?.includes('grenade') || d.weaponName?.includes('flashbang') || d.weaponName?.includes('smokegrenade') || d.weaponName?.includes('molotov') || d.weaponName?.includes('incgrenade')) {
          diedWithGrenadeInHandEvents.push({ round: rNum, startTick: Math.max(0, d.tick - msPreTick), stopTick: d.tick + msPostTick, focusPlayerId: steamId });
        }
      }
    }

    // High damage HE (approximation from damages if exists)
    if (match.damages) {
      const heDamages = match.damages.filter(d => d.attackerSteamId?.toString() === steamId && d.weapon === 'hegrenade' && d.healthDamage >= 50);
      heDamages.forEach(d => {
        highDamageHEEvents.push({ round: d.roundNumber, startTick: Math.max(0, d.tick - hlPreTick), stopTick: d.tick + hlPostTick, focusPlayerId: steamId });
      });
    }

    // Flashed
    if (match.flashed) {
      for (const f of match.flashed) {
        if (f.attackerSteamId?.toString() === steamId) {
          if (f.flashDuration >= 2.5) {
            if (f.attackerSteamId === f.victimSteamId) {
              selfFullFlashEvents.push({ round: f.roundNumber, startTick: Math.max(0, f.tick - msPreTick), stopTick: f.tick + msPostTick, focusPlayerId: steamId });
            } else if (f.attackerSide === f.victimSide) {
              teammatesFullFlashedEvents.push({ round: f.roundNumber, startTick: Math.max(0, f.tick - msPreTick), stopTick: f.tick + msPostTick, focusPlayerId: steamId });
            } else {
              enemiesFullFlashedEvents.push({ round: f.roundNumber, startTick: Math.max(0, f.tick - hlPreTick), stopTick: f.tick + hlPostTick, focusPlayerId: steamId });
            }
          }
        }
        
        // Died from self flash
        if (f.victimSteamId?.toString() === steamId && f.attackerSteamId?.toString() === steamId && f.flashDuration > 1) {
            const death = match.kills.find(k => k.victimSteamId.toString() === steamId && k.roundNumber === f.roundNumber && k.tick >= f.tick && k.tick <= f.tick + 200);
            if (death) diedFromSelfFlashEvents.push({ round: f.roundNumber, startTick: Math.max(0, f.tick - msPreTick), stopTick: death.tick + msPostTick, focusPlayerId: steamId });
        }
      }
    }
    
    // Deduplicate to match previous behavior where only rounds were stored without duplicates
    const dedup = (arr: MetricEvent[]) => {
      const map = new Map<number, MetricEvent>();
      arr.forEach(a => map.set(a.round, a));
      return Array.from(map.values());
    }

    enemiesFullFlashedEvents = dedup(enemiesFullFlashedEvents);
    teammatesFullFlashedEvents = dedup(teammatesFullFlashedEvents);
    selfFullFlashEvents = dedup(selfFullFlashEvents);
    diedFromSelfFlashEvents = dedup(diedFromSelfFlashEvents);
    highDamageHEEvents = dedup(highDamageHEEvents);

    this.highlights = [
      { id: 'kills_through_smoke', label: 'Kills through smoke', icon: 'ghost', count: killsThroughSmokeEvents.length, events: killsThroughSmokeEvents },
      { id: 'open_kills', label: 'Open Kills', icon: 'skull', count: openKillsEvents.length, events: openKillsEvents, description: 'All instances of you doing the first kill in the round.', improveText: 'Entry fragger is an important and difficult role to play. Use different timings to try to find the open kill.' },
      { id: 'triple_kills', label: 'Triple Kills', icon: 'skull', count: tripleKillsEvents.length, events: tripleKillsEvents },
      { id: 'quadro_kills', label: 'Quadro Kills', icon: 'skull', count: quadroKillsEvents.length, events: quadroKillsEvents },
      { id: 'aces', label: 'Aces', icon: 'star', count: acesEvents.length, events: acesEvents },
      { id: 'enemies_flashed', label: 'Enemies full flashed', icon: 'eye-off', count: enemiesFullFlashedEvents.length, events: enemiesFullFlashedEvents, description: 'Flash grenades that full-blinded your opponents.', improveText: 'Take just 10 minutes to practice your flashes and you\'ll see the results.' },
      { id: 'flash_assists', label: 'Flash assists', icon: 'bulb', count: flashAssistsEvents.length, events: flashAssistsEvents, description: 'Flash assists are probably the most important action for a support player.', improveText: 'Take just 10 minutes to practice your flashes and you\'ll see the results.' },
      { id: 'impactful_flash_assists', label: 'Impactful flash assists', icon: 'bulb', count: impactfulFlashAssistsEvents.length, events: impactfulFlashAssistsEvents },
      { id: 'flashed_for_open', label: 'Flashed for open', icon: 'bolt', count: flashedForOpenEvents.length, events: flashedForOpenEvents, description: 'Flashbangs that assisted the first kill in a round for your team.', improveText: 'Take just 10 minutes to practice your flashes and you\'ll see the results.' },
      { id: 'trade_kills', label: 'Trade Kills', icon: 'arrows-exchange', count: tradeKillsEvents.length, events: tradeKillsEvents },
      { id: 'wallbang_kills', label: 'Wallbang kills', icon: 'door', count: wallbangKillsEvents.length, events: wallbangKillsEvents },
      { id: 'high_damage_he', label: 'High damage HE', icon: 'bomb', count: highDamageHEEvents.length, events: highDamageHEEvents }
    ];

    if (this.highlights.length > 0) this.activeHighlightId = this.highlights[1].id; // Default to Open Kills

    this.mistakes = [
      { id: 'no_impact', label: 'Died with no impact', icon: 'ghost', count: diedWithNoImpactEvents.length, events: diedWithNoImpactEvents, description: 'Rounds without any significant impact for your team, with you dying without any kills or assists and without being traded.', improveText: 'Play safer early in the round and wait for teammates.' },
      { id: 'team_flash_assists', label: 'Team Flash Assists', icon: 'bulb', count: teamFlashAssistsEvents.length, events: teamFlashAssistsEvents },
      { id: 'teammates_full_flashed', label: 'Teammates Full Flashed', icon: 'eye-off', count: teammatesFullFlashedEvents.length, events: teammatesFullFlashedEvents },
      { id: 'team_kills', label: 'Team Kills', icon: 'skull', count: teamKillsEvents.length, events: teamKillsEvents },
      { id: 'fire_smoke', label: 'Fire Landed In Smoke', icon: 'flame', count: fireLandedInSmokeEvents.length, events: fireLandedInSmokeEvents },
      { id: 'died_grenade', label: 'Died With Grenade In Hand', icon: 'bomb', count: diedWithGrenadeInHandEvents.length, events: diedWithGrenadeInHandEvents },
      { id: 'died_self_flash', label: 'Died From Self Flash', icon: 'eye-off', count: diedFromSelfFlashEvents.length, events: diedFromSelfFlashEvents },
      { id: 'fire_air', label: 'Fire Exploded In Air', icon: 'flame', count: fireExplodedInAirEvents.length, events: fireExplodedInAirEvents },
      { id: 'self_full_flash', label: 'Self full flash', icon: 'eye-off', count: selfFullFlashEvents.length, events: selfFullFlashEvents },
      { id: 'could_defuse', label: 'Could defuse the bomb if had kit', icon: 'tool', count: couldDefuseIfHadKitEvents.length, events: couldDefuseIfHadKitEvents },
      { id: 'died_reloading', label: 'Died while unnecessary reloading', icon: 'reload', count: diedWhileUnnecessaryReloadingEvents.length, events: diedWhileUnnecessaryReloadingEvents },
      { id: 'fall_damage', label: 'Died from fall damage', icon: 'arrow-down', count: diedFromFallDamageEvents.length, events: diedFromFallDamageEvents }
    ];

    if (this.mistakes.length > 0) this.activeMistakeId = this.mistakes[0].id;
    
    this.highlightsCount = this.highlights.reduce((sum, item) => sum + item.count, 0);
    this.mistakesCount = this.mistakes.reduce((sum, item) => sum + item.count, 0);

    this.autoPlayFirstEvent();
  }
}
