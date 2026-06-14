import { Component, inject, OnInit, ViewChild, ElementRef, AfterViewInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { User } from '../../../infrastructure/user';
import { KillEvent, MatchData, PlayerStats } from '../../home/types';
import { AppConfig } from '../../../infrastructure/config';
import { IconsModule } from '../../../infrastructure/icons';
import { weaponList } from '../../../infrastructure/weapons';
import { locale } from '../../../infrastructure/i18n';

interface OpenKillEvent extends KillEvent {
  roundWinnerSide?: number;
  time?: string;
}

@Component({
  selector: 'app-duels',
  standalone: true,
  imports: [CommonModule, FormsModule, IconsModule],
  templateUrl: './duels.component.html',
  styleUrl: './duels.component.css'
})
export class DuelsComponent implements OnInit, AfterViewInit {
  @ViewChild('mapCanvas') mapCanvas!: ElementRef<HTMLCanvasElement>;

  public user = inject(User);
  public l = inject(locale);
  public matchData: MatchData | null = null;

  public teamA: PlayerStats[] = [];
  public teamB: PlayerStats[] = [];

  // Matrix: matrix[playerB.steam_id][playerA.steam_id] = { bKills, aKills }
  public duelsMatrix: Record<string, Record<string, { bKills: number, aKills: number }>> = {};

  public openKills: OpenKillEvent[] = [];
  
  // Filters for Open Kills Bar Charts
  public barFilterOutcome: 'Both' | 'Won' | 'Lost' = 'Both';
  public barFilterSide: 'Both' | 'T' | 'CT' = 'Both';

  // Filters for Map
  public mapFilterOutcome: 'Both' | 'Won' | 'Lost' = 'Both';
  public mapFilterSide: 'Both' | 'T' | 'CT' = 'Both';
  
  // Map Selection
  public selectedTeamMap: 'A' | 'B' | null = 'B';
  public selectedPlayerMap: string | null = null;
  public highlightedEvent: OpenKillEvent | null = null;

  ngOnInit() {
    this.user.matchData.subscribe((data) => {
      const matchId = this.user.match_id || this.user.matches.getValue()[0];
      if (matchId && data[matchId]) {
        this.matchData = data[matchId];
        this.teamA = [];
        this.teamB = [];
        this.duelsMatrix = {};
        this.openKills = [];
        this.processPlayers();
        this.processDuels();
        this.processOpenKills();
        setTimeout(() => this.drawMap(), 100);
      }
    });
  }

  ngAfterViewInit() {
    // Timeout to ensure canvas is ready and image is potentially loaded if we add it
    setTimeout(() => this.drawMap(), 100);
  }

  get mapImageUrl(): string {
    return this.matchData ? `/assets/radars/${this.matchData.mapName}.png` : '';
  }

  processPlayers() {
    if (!this.matchData) return;
    const allPlayers = Object.values(this.matchData.players);
    // Usually local user is placed on Team A or Team B based on some logic.
    // Let's rely on team letters.
    // Sort players by kills to keep order consistent
    const sorted = allPlayers.sort((a, b) => b.killCount - a.killCount);
    
    // We try to figure out which team the user is on to make them Team B (as per screenshot MasTeRiK is Team B)
    const localUserId = this.user.getUser()?.id;
    let localPlayer = sorted.find(p => p.steam_id === localUserId);
    
    let teamBLetter = localPlayer ? localPlayer.team.letter : sorted[0]?.team?.letter;
    let teamALetter = sorted.find(p => p.team.letter !== teamBLetter)?.team?.letter;

    this.teamB = sorted.filter(p => p.team.letter === teamBLetter);
    this.teamA = sorted.filter(p => p.team.letter === teamALetter);
  }

  public getWeaponIcon(weaponName: string): string | null {
    if (!weaponName) return null;
    const mapped = (weaponList as any)[weaponName];
    if (mapped) {
      return `/assets/weapons/${mapped}-icon.svg`;
    }
    return null;
  }

  processDuels() {
    if (!this.matchData || !this.matchData.kills) return;

    // Initialize matrix
    for (const b of this.teamB) {
      this.duelsMatrix[b.steam_id] = {};
      for (const a of this.teamA) {
        this.duelsMatrix[b.steam_id][a.steam_id] = { bKills: 0, aKills: 0 };
      }
    }

    for (const kill of this.matchData.kills) {
      const bIsKiller = this.teamB.some(p => p.steam_id === kill.killerSteamId.toString());
      const bIsVictim = this.teamB.some(p => p.steam_id === kill.victimSteamId.toString());
      const aIsKiller = this.teamA.some(p => p.steam_id === kill.killerSteamId.toString());
      const aIsVictim = this.teamA.some(p => p.steam_id === kill.victimSteamId.toString());

      if (bIsKiller && aIsVictim) {
        this.duelsMatrix[kill.killerSteamId.toString()][kill.victimSteamId.toString()].bKills++;
      } else if (aIsKiller && bIsVictim) {
        this.duelsMatrix[kill.victimSteamId.toString()][kill.killerSteamId.toString()].aKills++;
      }
    }
  }

  processOpenKills() {
    if (!this.matchData || !this.matchData.kills) return;

    // Group kills by round
    const killsByRound = new Map<number, KillEvent[]>();
    for (const kill of this.matchData.kills) {
      if (!killsByRound.has(kill.roundNumber)) {
        killsByRound.set(kill.roundNumber, []);
      }
      killsByRound.get(kill.roundNumber)!.push(kill);
    }

    // Find the first kill (minimum tick) for each round
    for (const [roundNum, kills] of killsByRound.entries()) {
      if (kills.length === 0) continue;
      // Filter out teamkills if any
      const validKills = kills.filter(k => k.killerSide !== k.victimSide && k.killerName !== k.victimName);
      if (validKills.length === 0) continue;

      validKills.sort((a, b) => a.tick - b.tick);
      const firstKill = validKills[0] as OpenKillEvent;
      
      // Calculate time (dummy or from match rounds if available)
      const round = this.matchData.rounds?.find(r => r.number === roundNum);
      if (round) {
        firstKill.roundWinnerSide = round.winnerSide;
        // Approximation of time based on ticks if we don't have exact time
        const ticksPassed = firstKill.tick - round.freezeTimeEndTick;
        const secondsPassed = Math.max(0, Math.floor(ticksPassed / (this.matchData.tickrate || 64)));
        const m = Math.floor(secondsPassed / 60);
        const s = secondsPassed % 60;
        firstKill.time = `${m}:${s.toString().padStart(2, '0')}`;
      } else {
        firstKill.time = '0:00';
      }

      this.openKills.push(firstKill);
    }
  }

  getPlayerAvatar(steamId: string): string {
    const p = this.matchData?.players[steamId];
    if (p) return this.user.getAvatarUrl(p.avatar);
    return '';
  }

  getPlayerName(steamId: string): string {
    const p = this.matchData?.players[steamId];
    if (p) return this.user.getPlayerName(p);
    return '';
  }

  getOpenKillsForPlayer(steamId: string, filterOutcome: 'Both'|'Won'|'Lost', filterSide: 'Both'|'T'|'CT'): { won: number, lost: number, total: number } {
    let won = 0;
    let lost = 0;

    for (const ok of this.openKills) {
      const isKiller = ok.killerSteamId.toString() === steamId;
      const isVictim = ok.victimSteamId.toString() === steamId;
      
      if (!isKiller && !isVictim) continue;

      const playerSide = isKiller ? ok.killerSide : ok.victimSide;
      const isT = playerSide === 2; // T
      const isCT = playerSide === 3; // CT

      if (filterSide === 'T' && !isT) continue;
      if (filterSide === 'CT' && !isCT) continue;

      if (isKiller) won++;
      if (isVictim) lost++;
    }

    if (filterOutcome === 'Won') lost = 0;
    if (filterOutcome === 'Lost') won = 0;

    return { won, lost, total: won + lost };
  }

  getBarHeight(value: number, max: number): number {
    if (max === 0) return 0;
    return (value / max) * 100;
  }

  getMaxOpenKills(team: PlayerStats[]): number {
    let max = 0;
    for (const p of team) {
      const stats = this.getOpenKillsForPlayer(p.steam_id, 'Both', this.barFilterSide);
      if (stats.total > max) max = stats.total;
    }
    return max;
  }

  // --- Map Logic ---

  setMapFilterOutcome(outcome: 'Both' | 'Won' | 'Lost') {
    this.mapFilterOutcome = outcome;
    this.drawMap();
  }

  setMapFilterSide(side: 'Both' | 'T' | 'CT') {
    this.mapFilterSide = side;
    this.drawMap();
  }

  selectTeamMap(team: 'A' | 'B') {
    this.selectedTeamMap = team;
    this.selectedPlayerMap = null;
    this.drawMap();
  }

  selectPlayerMap(steamId: string) {
    this.selectedPlayerMap = steamId;
    this.selectedTeamMap = null;
    this.drawMap();
  }

  getFilteredMapEvents(): { event: OpenKillEvent, type: 'won' | 'lost', x: number, y: number }[] {
    const points: { event: OpenKillEvent, type: 'won' | 'lost', x: number, y: number }[] = [];
    
    // Determine which players we are looking at
    let targetPlayers: string[] = [];
    if (this.selectedPlayerMap) {
      targetPlayers = [this.selectedPlayerMap];
    } else if (this.selectedTeamMap === 'A') {
      targetPlayers = this.teamA.map(p => p.steam_id);
    } else if (this.selectedTeamMap === 'B') {
      targetPlayers = this.teamB.map(p => p.steam_id);
    }

    for (const ok of this.openKills) {
      for (const steamId of targetPlayers) {
        const isKiller = ok.killerSteamId.toString() === steamId;
        const isVictim = ok.victimSteamId.toString() === steamId;
        
        if (!isKiller && !isVictim) continue;

        const playerSide = isKiller ? ok.killerSide : ok.victimSide;
        const isT = playerSide === 2;
        const isCT = playerSide === 3;

        if (this.mapFilterSide === 'T' && !isT) continue;
        if (this.mapFilterSide === 'CT' && !isCT) continue;

        if (isKiller && this.mapFilterOutcome !== 'Lost') {
          // Player won the duel, draw at their position
          points.push({ event: ok, type: 'won', x: ok.killerX, y: ok.killerY });
        }
        if (isVictim && this.mapFilterOutcome !== 'Won') {
          // Player lost the duel, draw at their position
          points.push({ event: ok, type: 'lost', x: ok.victimX, y: ok.victimY });
        }
      }
    }

    return points;
  }

  drawMap() {
    if (!this.mapCanvas || !this.matchData) return;

    const canvas = this.mapCanvas.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Match parent container size dynamically if needed, or use fixed
    const rect = canvas.parentElement?.getBoundingClientRect();
    if (rect) {
      canvas.width = rect.width;
      canvas.height = rect.height;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const originX = this.matchData.origin_x;
    const originY = this.matchData.origin_y;
    const scale = this.matchData.map_scale;
    const canvasScale = canvas.width / 1024; // Assuming map images are 1024x1024 base

    if (scale == null || originX == null || originY == null) return;

    const points = this.getFilteredMapEvents();

    for (const pt of points) {
      const px = (pt.x - originX) / scale * canvasScale;
      const py = (originY - pt.y) / scale * canvasScale;

      ctx.beginPath();
      // "Duel won" (white outline/dot), "Duel lost" (red outline/dot)
      // Actually screenshot has circles with transparent centers and thick borders.
      ctx.arc(px, py, 6, 0, 2 * Math.PI, false);
      
      ctx.lineWidth = 2;
      if (pt.type === 'won') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      } else {
        ctx.strokeStyle = 'rgba(244, 67, 54, 0.9)';
        ctx.fillStyle = 'rgba(244, 67, 54, 0.2)';
      }
      
      ctx.fill();
      ctx.stroke();

      // Check if it's the highlighted event
      if (this.highlightedEvent === pt.event) {
        ctx.beginPath();
        ctx.arc(px, py, 10, 0, 2 * Math.PI, false);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  @HostListener('window:resize')
  onResize() {
    this.drawMap();
  }

  onMapClick(event: MouseEvent) {
    if (!this.mapCanvas || !this.matchData) return;
    
    const canvas = this.mapCanvas.nativeElement;
    const rect = canvas.getBoundingClientRect();
    const mouseX = event.clientX - rect.left;
    const mouseY = event.clientY - rect.top;

    const originX = this.matchData.origin_x;
    const originY = this.matchData.origin_y;
    const scale = this.matchData.map_scale;
    const canvasScale = canvas.width / 1024;

    const points = this.getFilteredMapEvents();
    
    let closestEvent: OpenKillEvent | null = null;
    let minDistance = 15; // Click radius

    for (const pt of points) {
      const px = (pt.x - originX) / scale * canvasScale;
      const py = (originY - pt.y) / scale * canvasScale;
      
      const dist = Math.sqrt(Math.pow(px - mouseX, 2) + Math.pow(py - mouseY, 2));
      if (dist < minDistance) {
        minDistance = dist;
        closestEvent = pt.event;
      }
    }

    if (closestEvent) {
      this.highlightedEvent = closestEvent;
      this.drawMap();
    }
  }
}
