import { Component, inject, OnInit, ViewChild } from '@angular/core';
import { User } from '../../../infrastructure/user';
import { CommonModule } from '@angular/common';
import { RadarViewerComponent } from '../../../components/radar-viewer/radar-viewer.component';
import { MatchData, PlayerStats } from '../../home/types';
import { FormsModule } from '@angular/forms';
import { IconsModule } from '../../../infrastructure/icons';
import { DropdownComponent, DropdownOption } from '../../../components/dropdown/dropdown';
import { locale } from '../../../infrastructure/i18n';

interface PlayerClutchData {
  player: PlayerStats;
  clutches: any[];
}

@Component({
  selector: 'app-clutches',
  standalone: true,
  imports: [CommonModule, RadarViewerComponent, FormsModule, IconsModule, DropdownComponent],
  templateUrl: './clutches.component.html',
  styleUrl: './clutches.component.css'
})
export class ClutchesComponent implements OnInit {
  public user = inject(User);
  public l = inject(locale);
  public matchData?: MatchData;

  @ViewChild('radarViewer') radarViewer!: RadarViewerComponent;

  // Analytics State
  public analyticsSideFilter: 'total' | 't' | 'ct' = 'total';
  public teamAClutches: any[] = [];
  public teamBClutches: any[] = [];
  public teamAPlayers: PlayerClutchData[] = [];
  public teamBPlayers: PlayerClutchData[] = [];

  // Replays State
  public replaysTypeFilter: 'all' | 'won' | 'lost' = 'all';
  public replaysSideFilter: 'total' | 't' | 'ct' = 'total';
  public replaysPlayerFilter: string = 'all';
  public filteredReplayClutches: any[] = [];
  
  public allPlayers: PlayerStats[] = [];

  public activeClutchRound: number | null = null;
  public activeClutch: any = null;
  public showOutro: boolean = false;
  private clipStopInterval: any;

  public clipSettings = {
    preSeconds: 3,
    postSeconds: 2
  };

  ngOnDestroy() {
    if (this.clipStopInterval) clearInterval(this.clipStopInterval);
  }

  get playerOptions(): DropdownOption[] {
    const opts = this.allPlayers.map(p => ({
      label: p.name,
      value: p.steam_id.toString(),
      // could add avatar icon here if player.avatar is available
    }));
    return opts;
  }

  ngOnInit() {
    this.matchData = this.user.getLastMatch() as any;
    if (this.matchData && this.matchData.clutches) {
      this.allPlayers = Object.values(this.matchData.players);
      if (this.allPlayers.length > 0) {
        this.replaysPlayerFilter = this.allPlayers[0].steam_id.toString();
      }
      this.processAnalytics();
      this.filterReplays();
    }
  }

  // --- Analytics Logic ---

  public setAnalyticsSide(side: 'total' | 't' | 'ct') {
    this.analyticsSideFilter = side;
    this.processAnalytics();
  }

  private processAnalytics() {
    if (!this.matchData || !this.matchData.clutches) return;

    let clutches = this.matchData.clutches;
    if (this.analyticsSideFilter === 't') {
      clutches = clutches.filter(c => c.side === 2);
    } else if (this.analyticsSideFilter === 'ct') {
      clutches = clutches.filter(c => c.side === 3);
    }

    this.teamAClutches = [];
    this.teamBClutches = [];
    const teamAMap = new Map<string, any[]>();
    const teamBMap = new Map<string, any[]>();

    for (const clutch of clutches) {
      const p = this.user.getPlayerBySteamId(clutch.clutcherSteamId.toString());
      if (!p) continue;

      if (p.team.letter === this.matchData.teamA.letter) {
        this.teamAClutches.push(clutch);
        if (!teamAMap.has(p.steam_id)) teamAMap.set(p.steam_id, []);
        teamAMap.get(p.steam_id)!.push(clutch);
      } else {
        this.teamBClutches.push(clutch);
        if (!teamBMap.has(p.steam_id)) teamBMap.set(p.steam_id, []);
        teamBMap.get(p.steam_id)!.push(clutch);
      }
    }

    this.teamAPlayers = Array.from(teamAMap.entries()).map(([steamId, cList]) => ({
      player: this.user.getPlayerBySteamId(steamId),
      clutches: cList
    }));
    
    this.teamBPlayers = Array.from(teamBMap.entries()).map(([steamId, cList]) => ({
      player: this.user.getPlayerBySteamId(steamId),
      clutches: cList
    }));
  }

  public getWinPercentage(clutches: any[]): number {
    if (!clutches.length) return 0;
    const won = clutches.filter(c => c.hasWon).length;
    return (won / clutches.length) * 100;
  }

  // --- Replays Logic ---

  public setReplaysType(type: 'all' | 'won' | 'lost') {
    this.replaysTypeFilter = type;
    this.filterReplays();
  }

  public setReplaysSide(side: 'total' | 't' | 'ct') {
    this.replaysSideFilter = side;
    this.filterReplays();
  }

  public onPlayerFilterChange() {
    this.filterReplays();
  }

  private filterReplays() {
    if (!this.matchData || !this.matchData.clutches) return;

    let filtered = this.matchData.clutches;

    if (this.replaysTypeFilter === 'won') filtered = filtered.filter(c => c.hasWon);
    if (this.replaysTypeFilter === 'lost') filtered = filtered.filter(c => !c.hasWon);

    if (this.replaysSideFilter === 't') filtered = filtered.filter(c => c.side === 2);
    if (this.replaysSideFilter === 'ct') filtered = filtered.filter(c => c.side === 3);

    if (this.replaysPlayerFilter) {
      filtered = filtered.filter(c => c.clutcherSteamId.toString() === this.replaysPlayerFilter);
    }

    this.filteredReplayClutches = filtered;
  }

  public playClutch(clutch: any) {
    this.activeClutchRound = clutch.roundNumber;
    this.activeClutch = clutch;
    this.showOutro = false;
    
    if (this.radarViewer) {
      if (this.clipStopInterval) clearInterval(this.clipStopInterval);
      
      this.radarViewer.is_playing = false;
      this.radarViewer.loadRoundInfo(clutch.roundNumber, false, () => {
        this.radarViewer.roundNumber.next(clutch.roundNumber);
        
        const tickrate = this.matchData?.tickrate || 64;
        const preTick = Math.floor(tickrate * this.clipSettings.preSeconds);
        const postTick = Math.floor(tickrate * this.clipSettings.postSeconds);
        
        this.radarViewer.tick = Math.max(0, clutch.tick - preTick);
        
        const round = this.matchData?.rounds.find((r: any) => r.number === clutch.roundNumber);
        const endTick = round ? round.endTick + postTick : clutch.tick + Math.floor(tickrate * 15);
        
        this.radarViewer.registerActions();
        
        this.radarViewer.is_playing = true;
        this.radarViewer.mapZoom = 1.2;
        this.radarViewer.followedPlayerId = clutch.clutcherSteamId.toString();
        
        this.clipStopInterval = setInterval(() => {
          if (this.radarViewer.tick >= endTick && this.radarViewer.is_playing) {
            this.radarViewer.is_playing = false;
            this.showOutro = true;
            clearInterval(this.clipStopInterval);
          }
        }, 100);
      });
    }
  }

  public getSkullsArray(count: number): number[] {
    return Array(count).fill(0);
  }

  public shareClutch() {
    // Basic share functionality stub
    alert('Clutch share link copied! (Stub)');
  }
}
