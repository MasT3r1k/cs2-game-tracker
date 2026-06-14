import {
  Component,
  Input,
  AfterViewInit,
  ViewChild,
  ElementRef,
  OnChanges,
  SimpleChanges,
  inject,
  HostListener
} from '@angular/core';
import { User } from '../../infrastructure/user';
import { KillEvent, MatchData, Round, Teams } from '../../dashboard/home/types';
import { IconsModule } from '../../infrastructure/icons';
import { NgClass, NgStyle } from '@angular/common';
import { locale } from '../../infrastructure/i18n';
import { BehaviorSubject, distinctUntilChanged, Subscription } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { AppConfig } from '../../infrastructure/config';
import { weaponList } from '../../infrastructure/weapons';
import { getSvgSize } from '../../infrastructure/utils/getSvgSize';
import { hexToRgb } from '../../infrastructure/utils/hexToRgb';
import { Modal } from '../../infrastructure/modal';
import { ReplaySettings, ReplaySettingsState } from '../../infrastructure/replay-settings';

export type Map = {
  id: string;
  name: string;
  game: any;
  posX: number;
  posY: number;
  thresholdZ: number;
  scale: number;
  radarSize: number;
  radarFilePath: string | undefined;
  lowerRadarFilePath: string | undefined;
  thumbnailFilePath: string | undefined;
};

const MAP_DATA: Record<string, { scale: number, origin_x: number, origin_y: number }> = {
  de_inferno: { scale: 4.9, origin_x: -2087, origin_y: 3870 },
  de_mirage: { scale: 5.0, origin_x: -3230, origin_y: 1713 },
  de_dust2: { scale: 4.4, origin_x: -2400, origin_y: 3383 },
  de_overpass: { scale: 5.2, origin_x: -4831, origin_y: 1781 },
  de_nuke: { scale: 7.0, origin_x: -3453, origin_y: 2887 },
  de_vertigo: { scale: 4.0, origin_x: -3168, origin_y: 1762 },
  de_ancient: { scale: 5.0, origin_x: -2953, origin_y: 2164 },
  de_anubis: { scale: 5.22, origin_x: -2796, origin_y: 3328 },
};

interface Vector2 {
  x: number;
  y: number;
}

@Component({
  imports: [IconsModule, NgStyle, NgClass],
  selector: 'app-radar-viewer',
  templateUrl: './radar-viewer.component.html',
  styleUrls: ['./radar-viewer.component.css']
})
export class RadarViewerComponent implements AfterViewInit, OnChanges {
  @Input() declare game: MatchData
  @Input() mapScale: number = 1.953125;
  @Input() mapOrigin: Vector2 = { x: 0, y: 0 };
  @Input() isMiniClip: boolean = false;

  @ViewChild('radarCanvas') canvasRef!: ElementRef<HTMLCanvasElement>;
  private ctx!: CanvasRenderingContext2D;
  private radarImage = new Image();
  private radarImageLoaded = false;
  public l = inject(locale);
  public user = inject(User);
  public roundNumber = new BehaviorSubject(1);
  private modal = inject(Modal);
  private http = inject(HttpClient);
  private replaySettings = inject(ReplaySettings);
  private currentSettings!: ReplaySettingsState;

  // --- Nové ---
  public circleKoeficient = 138.23007675795088;
  tick = 0;
  is_playing = false;
  is_playing_cache = false;
  showEquip = false;
  speed = 1;
  mapZoom = 0.9;
  offsetX = 0;
  offsetY = 0;
  private isDragging = false;
  private dragStart = { x: 0, y: 0 };
  private lastOffset = { x: 0, y: 0 };
  public followedPlayerId: string | null = null;
  private roundTime = 90;
  public actions: any[] = [];

  private lastFrameTime = performance.now();
  private tickInterval = -1; // 64 ticků za sekundu
  public weaponIcons = new Map<string, {img: HTMLImageElement, width: number, height: number}>();
  private deathIcon: HTMLImageElement = new Image();
  private chickenIcon: HTMLImageElement = new Image();
  private renderLoop: any;
  private animationFrameId: number = 0;
  private listeners: Subscription[] = [];
  private round_data: any[] = [];
  private roundLoading: number[] = [];

  // --- Loader ---
  public isLoading = true;
  public loadingPhase: 'weapons' | 'round' | 'done' = 'weapons';
  public loadedWeapons = 0;
  public totalWeapons = 0;

  public async preloadWeaponIcons(): Promise<void> {
    if (this.weaponIcons.size > 0) return;
  
    const loadImage = (src: string): Promise<HTMLImageElement> =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.src = src;
        img.onload = () => resolve(img);
        img.onerror = () => { console.error('ERROR LOADING ');reject()};
      });

    const entries = Object.entries(weaponList);
    this.totalWeapons = entries.length;
    this.loadedWeapons = 0;

    const promises: Promise<void>[] = [];

    for (const [name, fileName] of entries) {
      const src = `/assets/weapons/${fileName}-icon.svg`;
      const size = await getSvgSize(src);
      const promise = loadImage(src).then(img => {
        this.weaponIcons.set(name, {img, width: size?.width! / 2, height: size?.height! / 2});
        this.loadedWeapons++;
      });
      promises.push(promise);
    }

    await Promise.all(promises);
  }

  public getPlayerFromSteamIdWithTick(steam_id: string, tick: number): any {
    if (this.game.playerPositions.length == 0) return undefined;
    return this.game.playerPositions.filter((pp) => pp.steamId == steam_id && pp.tick == tick)[0];
  }

  public getRounds(): any[] {
    const rounds = JSON.parse(JSON.stringify(this.game.rounds));
    const half = this.game.maxRounds / 2;
    rounds.splice(half, 0, { ...rounds[half - 1], number: -1 })
    return rounds;
  }

  public getTeamSide(team: string): number {
    const round = this.game.rounds[this.roundNumber.getValue() - 1];
    if (team == "A") return round.teamASide;
    if (team == "B") return round.teamBSide;
    return 0;
  }

  public getTeamScore(team: string): number {
    const round = this.game.rounds[this.roundNumber.getValue() - 1];
    let score = 0;
    if (team == "A") score = round.teamAScore;
    if (team == "B") score = round.teamBScore;
    if (round.winnerSide == round.teamASide && team == "A" || round.winnerSide == round.teamBSide && team == "B") score -= 1;
    return score;
  }

  public getRoundKills(roundNum: number): any[] {
    const steamId = this.user.getUser()?.id;
    if (!steamId) return [];
    return this.game.kills.filter(k => k.roundNumber === roundNum && k.killerSteamId.toString() === steamId.toString());
  }

  public getRoundDeath(roundNum: number): boolean {
    const steamId = this.user.getUser()?.id;
    if (!steamId) return false;
    return this.game.kills.some(k => k.roundNumber === roundNum && k.victimSteamId.toString() === steamId.toString());
  }

  public getPlayerKDA(steamId: string): string {
    let kills = 0;
    let deaths = 0;
    let assists = 0;

    for (const kill of this.game.kills) {
      if (kill.tick > this.tick) continue;
      
      if (kill.killerSteamId.toString() === steamId) kills++;
      if (kill.victimSteamId.toString() === steamId) deaths++;
      if (kill.assisterSteamId.toString() === steamId) assists++;
    }

    return `${kills} / ${deaths} / ${assists}`;
  }

  public getWeaponIcon(weaponName: string): string | null {
    if (!weaponName) return null;
    const mapped = (weaponList as any)[weaponName];
    if (mapped) {
      return `/assets/weapons/${mapped}-icon.svg`;
    }
    return null;
  }

  public getPlayerInventory(player: any): { primary: string | null, secondary: string | null, grenades: string[], equipment: string[] } {
    const inv = { primary: null as string | null, secondary: null as string | null, grenades: [] as string[], equipment: [] as string[] };
    if (!player || !player.inventory) return inv;

    const pistols = ['Glock-18', 'USP-S', 'P2000', 'Dual Berettas', 'P250', 'Tec-9', 'Five-SeveN', 'CZ75 Auto', 'CZ75-Auto', 'Desert Eagle', 'R8 Revolver'];
    const grenades = ['HE Grenade', 'Smoke Grenade', 'Flashbang', 'Incendiary Grenade', 'Molotov', 'Decoy Grenade'];
    const equipment = ['Defuse Kit', 'Kevlar Vest', 'Kevlar Helmet', 'Zeus x27', 'Bomb', 'C4 Explosive'];

    for (const item of player.inventory) {
      if (item === 'Knife') continue;
      
      if (pistols.includes(item)) {
        inv.secondary = item;
      } else if (grenades.includes(item)) {
        inv.grenades.push(item);
      } else if (equipment.includes(item)) {
        inv.equipment.push(item);
      } else {
        // Anything else is considered primary (rifles, smgs, heavy, shotguns)
        // If there's already a primary, it will be overwritten (though usually players only have 1 primary)
        inv.primary = item;
      }
    }
    
    // Sort grenades by type (typical CS order: HE, Flash, Smoke, Molotov, Decoy)
    const grenadeOrder = ['HE Grenade', 'Flashbang', 'Smoke Grenade', 'Incendiary Grenade', 'Molotov', 'Decoy Grenade'];
    inv.grenades.sort((a, b) => grenadeOrder.indexOf(a) - grenadeOrder.indexOf(b));

    return inv;
  }

  public getTeamName(team: string): string {
    return this.l.s('teams.' + this.getTeamSide(team));
  }

  public updateTimeline(event: MouseEvent): void {
    let el = event.target as HTMLElement;
    while (!el.classList.contains('play-timeline')) {
      if (!el.parentElement) return;
      el = el.parentElement;
    }
    const round = this.game.rounds[this.roundNumber.getValue() - 1];
    const rect = el.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const progress = Math.max(0, Math.min(1, clickX / rect.width));
    const endOfficiallyTick = Number(round.endOfficiallyTick);
    const freezeTimeEndTick = Number(round.freezeTimeEndTick);
    this.tick = parseInt((progress * (endOfficiallyTick - freezeTimeEndTick) + freezeTimeEndTick).toFixed(0));
    this.drawRadar();
    this.startRendering();
  }

  public getTeamColorFromSide(side: number): string {
    return side === 2 ? 'rgb(232, 211, 116)' : 'rgb(103, 168, 214)'
  }

  public getMatchKills(): KillEvent[] {
    return this.game.kills.filter((kill) => kill.tick < this.tick && kill.tick + 8 * this.game.tickrate >= this.tick);
  }

  private startRendering() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }

    this.renderLoop = (now: number) => {
      this.tickInterval = 1000 / this.game.tickrate / this.speed;
      if (!this.is_playing || this.tick > this.game.rounds[this.roundNumber.getValue() - 1].endOfficiallyTick) {
        this.lastFrameTime = now;
        this.animationFrameId = requestAnimationFrame(this.renderLoop);
        return;
      }

      let delta = now - this.lastFrameTime;
      if (delta > 200) {
        this.lastFrameTime = now;
        delta = 0;
      }

      if (delta >= this.tickInterval) {
        const ticksToAdvance = Math.floor(delta / this.tickInterval);
        this.lastFrameTime = now - (delta % this.tickInterval);
        
        const currentRound = this.game.rounds[this.roundNumber.getValue() - 1];
        const endOfficiallyTick = Number(currentRound.endOfficiallyTick);
        const endTick = Number(currentRound.endTick);

        if (this.tick < endOfficiallyTick - 1) {
          this.tick += ticksToAdvance;
          if (this.tick > endOfficiallyTick - 1) {
            this.tick = endOfficiallyTick - 1;
          }
        }

        if (this.tick >= endOfficiallyTick - 1) {
          if (this.currentSettings.roundAutoSwitch) {
            this.gotoRound(this.roundNumber.getValue() + 1);
          } else {
            this.is_playing = false;
          }
        }

        if (this.tick >= endTick) { // preload next round
          if (this.roundNumber.getValue() < this.game.rounds.length) {
            this.loadRoundInfo(this.roundNumber.getValue() + 1);
          }
        }

        this.drawRadar();
      }

      this.animationFrameId = requestAnimationFrame(this.renderLoop);
    };

    this.animationFrameId = requestAnimationFrame(this.renderLoop);
  }

  @HostListener('window:keydown.space', ['$event'])
  handleSpacebar(event: KeyboardEvent) {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
      return;
    }
    event.preventDefault();
    this.togglePlayback();
  }

  public togglePlayback(): void {
    this.is_playing = !this.is_playing;
    if (this.is_playing) {
      this.lastFrameTime = performance.now();
      if (!this.animationFrameId) {
        this.animationFrameId = requestAnimationFrame(this.renderLoop);
      }
    }
  }

  public gotoRound(round: number): void {
    if (round < 1 || round > this.game.rounds.length) return;
    this.loadRoundInfo(round, false, () => {
      this.roundNumber.next(round);
      this.tick = Number(this.game.rounds[this.roundNumber.getValue() - 1].freezeTimeEndTick);
      this.registerActions();
    });
  }

  public getPlayProgress(tick: number = this.tick): number {
    const round = this.game.rounds[this.roundNumber.getValue() - 1];

    const current = tick - Number(round.freezeTimeEndTick);
    const total = Number(round.endOfficiallyTick) - Number(round.freezeTimeEndTick);

    const progress = Math.min(Math.max(current / total, 0), 1); // oříznutí na 0–1
    const percent = Math.floor(progress * 100);
    return percent ?? 0;
  }

  public loadRoundInfo(round: number, force: boolean = false, callback: Function = () => {}): void {
    if (this.game.maxRounds < round) return;
    if (this.roundLoading.includes(round)) {return;}
    if (!force) {
      if (this.round_data[round]) {callback(true);return;}
    }
    this.roundLoading.push(round);

    this.http.get(AppConfig.API_URL + `/api/roundData/${this.game.match_id}?round=${round}`)
    .subscribe((roundData: any) => {
      delete this.roundLoading[this.roundLoading.indexOf(round)];
      this.round_data[roundData.round] = roundData;
      callback(true);
    }, (err) => {
      delete this.roundLoading[this.roundLoading.indexOf(round)];
    });
  }

  public changeSpeed(): void {
    switch(this.speed) {
      case 1:
        this.speed = 2;
        break;
      case 2:
        this.speed = 5;
        break;
      case 5:
        this.speed = 0.5;
        break;
      case 0.5:
        this.speed = 1;
        break;
      default: 
        this.speed = 1;
    }
  }

  ngOnInit(): void {
    this.listeners.push(
      this.modal.modal.subscribe((modal) => {
        if (modal != null) {
          this.is_playing_cache = !!this.is_playing;
          this.is_playing = false;
          return;
        }
        this.is_playing = this.is_playing_cache;
      })
    )
    this.listeners.push(
      this.replaySettings.getSettings().subscribe(settings => {
        this.currentSettings = settings;
        if (!this.isLoading && this.ctx) {
          this.drawRadar();
        }
      })
    );
  }

  async ngAfterViewInit(): Promise<void> {
    // Phase 1 – preload weapon icons (non-blocking)
    this.isLoading = true;
    this.loadingPhase = 'weapons';
    this.preloadWeaponIcons();
    this.deathIcon.src = '/assets/death.svg';
    this.chickenIcon.src = '/assets/chicken.png';

    this.ctx = this.canvasRef.nativeElement.getContext('2d', { willReadFrequently: true })!;
    const round = this.game.rounds[this.roundNumber.getValue() - 1];
    this.tick = Number(round.freezeTimeEndTick);
    this.radarImage.src = `/assets/radars/${this.game.mapName}.png`;
    this.radarImage.onload = () => {
      this.radarImageLoaded = true;
      this.drawRadar();
    };

    this.attachEvents(this.canvasRef.nativeElement);

    // Phase 2 – load round 1 data
    this.loadingPhase = 'round';
    this.listeners.push(
      this.roundNumber
      .pipe(distinctUntilChanged())
      .subscribe((round) => {
        this.loadRoundInfo(round, false, () => {
          if (this.isLoading) {
            this.loadingPhase = 'done';
            setTimeout(() => { this.isLoading = false; }, 400);
          }
          this.startRendering();
          this.registerActions();
          this.is_playing = true;
        });
      })
    )
  }

  public getTeamPlayers(team: 'A' | 'B'): any[] {
    if (!this.game?.players) return [];
    return Object.values(this.game.players).filter((p: any) => p.team?.letter === team);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (this.ctx) {
      this.drawRadar();
      return;
    }
    if (this.canvasRef?.nativeElement) {
      this.ngAfterViewInit();
    }
  }

  public registerActions(): void {
    if (!this.round_data[this.roundNumber.getValue()]) return;

    this.actions = [];
    this.actions.push(
      ...this.game.kills.filter((kill) => kill.roundNumber == this.roundNumber.getValue()).map((kill) => ({
        type: 'kill',
        position: this.getPlayProgress(kill.tick),
        teamColor: this.getTeamColorFromSide(kill.killerSide),
        ...kill
        })
      )
    );

    let bombEnd: [string, number] = ['unknown', 100];
    if (this.round_data[this.roundNumber.getValue()].bombsDefused.length) {
      bombEnd[0] = 'defuse';
      bombEnd[1] = this.getPlayProgress(this.round_data[this.roundNumber.getValue()].bombsDefused[0].tick);
    }

    if (this.round_data[this.roundNumber.getValue()].bombsExploded.length) {
      bombEnd[0] = 'explode';
      bombEnd[1] = this.getPlayProgress(this.round_data[this.roundNumber.getValue()].bombsExploded[0].tick);
    }


    this.actions.push(
      ...this.round_data[this.roundNumber.getValue()].bombsPlanted.map((bomb: any) => ({
        type: 'bomb',
        position: this.getPlayProgress(bomb.tick),
        end_type: bombEnd[0],
        end_time: bombEnd[1] - this.getPlayProgress(bomb.tick),
        ...bomb
      }))
    )
  }

  public getTime(tick: number = this.tick): string {
    const round = this.game.rounds[this.roundNumber.getValue() - 1];

    const totalRoundTime = this.roundTime;
    const elapsedSeconds = Math.max(0, tick - Number(round.freezeTimeEndTick)) / this.game.tickrate;
    let remainingSeconds = Math.max(0, totalRoundTime - elapsedSeconds);
    const minutes = Math.floor(remainingSeconds / 60);
    const seconds = Math.floor(remainingSeconds % 60).toString().padStart(2, '0');

    return `${minutes}:${seconds}`;
  }

  ngOnDestroy(): void {
    this.is_playing = false;
    if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
    this.detachEvents(this.canvasRef.nativeElement);
    this.listeners.forEach((listen) => listen.unsubscribe());
  }

  public getPlayersByTick(tick: number, team: string): any[] {
    const teamSide = this.getTeamSide(team);
    const seenSteamIds = new Set<string>();
    const enrichedPlayers: any[] = [];
    const roundInfo = this.round_data[this.roundNumber.getValue()];
    if (!roundInfo) return [];

    const players: any[] = roundInfo.players.filter((p: any) => p.side == teamSide);
    const filtered: any[] = [];

    players.forEach((player) => {
      const roundTickInfo = roundInfo.playerPositions[player.steamId][tick - roundInfo.freezeTimeEndTick];
      const roundLastInfo = roundInfo.playerPositions[player.steamId][roundInfo.playerPositions[player.steamId].length - 1];
      filtered.push({
        steamId: player.steamId,
        isAlive: roundTickInfo ? true : false,
        ...(roundTickInfo ?? roundLastInfo)
      })
    });
    
    for (const player of filtered) {
      if (seenSteamIds.has(player.steamId)) {
        console.warn(`Duplicate steam_id found: ${player.steamId}`);
        continue;
      }

      seenSteamIds.add(player.steamId);

      const userData = this.user.getPlayerBySteamId(player.steamId);

      enrichedPlayers.push({
        ...player,
        ...userData,
      });
    }

    return enrichedPlayers.sort((a, b) => a.name.localeCompare(b.name));
  }

  private declare wheelHandler: (event: WheelEvent) => void;
  private declare mouseDownHandler: (event: MouseEvent) => void;
  private declare mouseMoveHandler: (event: MouseEvent) => void;
  private declare mouseUpHandler: (event: MouseEvent) => void;

  private attachEvents(canvas: HTMLCanvasElement) {
    // Uložíme handlery, abychom je mohli později odstranit
    this.wheelHandler = (event: WheelEvent) => {
      event.preventDefault();
      const zoomAmount = -event.deltaY * 0.001;
      const oldZoom = this.mapZoom;
      this.mapZoom = Math.min(Math.max(this.mapZoom + zoomAmount, 0.5), 5);

      const rect = canvas.getBoundingClientRect();
      const mouseX = event.clientX - rect.left;
      const mouseY = event.clientY - rect.top;

      this.offsetX = mouseX - ((mouseX - this.offsetX) * (this.mapZoom / oldZoom));
      this.offsetY = mouseY - ((mouseY - this.offsetY) * (this.mapZoom / oldZoom));

      this.drawRadar();
    };

    this.mouseDownHandler = (event: MouseEvent) => {
      event.preventDefault();
      this.isDragging = true;
      this.dragStart = { x: event.clientX, y: event.clientY };
      this.lastOffset = { x: this.offsetX, y: this.offsetY };
      // Dragging cancels player follow
      this.followedPlayerId = null;
    };

    this.mouseMoveHandler = (event: MouseEvent) => {
      if (!this.isDragging) return;
      event.preventDefault();
      const dx = event.clientX - this.dragStart.x;
      const dy = event.clientY - this.dragStart.y;
      this.offsetX = this.lastOffset.x + dx;
      this.offsetY = this.lastOffset.y + dy;
      this.drawRadar();
    };

    this.mouseUpHandler = (event: MouseEvent) => {
      if (this.isDragging) {
        event.preventDefault();
        this.isDragging = false;
      }
    };

    canvas.addEventListener('wheel', this.wheelHandler);
    canvas.addEventListener('mousedown', this.mouseDownHandler);
    window.addEventListener('mousemove', this.mouseMoveHandler);
    window.addEventListener('mouseup', this.mouseUpHandler);
  }

  private detachEvents(canvas: HTMLCanvasElement) {
    if (this.wheelHandler) canvas.removeEventListener('wheel', this.wheelHandler);
    if (this.mouseDownHandler) canvas.removeEventListener('mousedown', this.mouseDownHandler);
    if (this.mouseMoveHandler) window.removeEventListener('mousemove', this.mouseMoveHandler);
    if (this.mouseUpHandler) window.removeEventListener('mouseup', this.mouseUpHandler);
  }

  public toggleFollowPlayer(steamId: string): void {
    if (this.followedPlayerId === steamId) {
      this.followedPlayerId = null;
    } else {
      this.followedPlayerId = steamId;
      this.centerOnFollowedPlayer();
    }
  }

  private centerOnFollowedPlayer(): void {
    if (!this.followedPlayerId) return;
    const roundInfo = this.round_data[this.roundNumber.getValue()];
    if (!roundInfo) return;

    const positions = roundInfo.playerPositions[this.followedPlayerId];
    if (!positions) return;

    const pp = positions[this.tick - roundInfo.freezeTimeEndTick]
               ?? positions[positions.length - 1];
    if (!pp) return;

    const radarPos = this.worldToRadar({ x: pp.X, y: pp.Y });
    const canvas = this.canvasRef.nativeElement;
    const rect = canvas.getBoundingClientRect();

    // canvas is 1024×1024 internally but displayed smaller via CSS.
    // Convert visible CSS dimensions → canvas coordinate space.
    const cssToCanvas = canvas.width / rect.width; // canvas pixels per CSS pixel

    // The container clips the canvas height (750px). Use the smaller of the
    // displayed canvas height vs the parent container's visible height.
    const containerHeight = canvas.parentElement?.clientHeight ?? rect.height;
    const visibleCssH = Math.min(rect.height, containerHeight);

    const centerX = (rect.width  / 2) * cssToCanvas;
    const centerY = (visibleCssH / 2) * cssToCanvas;

    this.offsetX = centerX - radarPos.x * this.mapZoom;
    this.offsetY = centerY - radarPos.y * this.mapZoom;
  }

  private drawRadar(): void {
    if (!this.radarImageLoaded) return;

    // Auto-center on followed player before drawing
    if (this.followedPlayerId) {
      this.centerOnFollowedPlayer();
    }

    const ctx = this.ctx;
    const canvas = this.canvasRef.nativeElement;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();

    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.mapZoom, this.mapZoom);

    ctx.drawImage(this.radarImage, 0, 0, canvas.width, canvas.height);
    
    if (this.currentSettings.vfx) {
      this.drawEffects(ctx);
    }
    
    this.drawBomb(ctx);
    this.drawPlayers(ctx);
    this.drawGrenades(ctx);
    
    if (this.currentSettings.chickens) {
      this.drawChickens(ctx);
    }

    ctx.restore();
  }

  private drawPlayers(ctx: CanvasRenderingContext2D): void {
    if (!this.round_data[this.roundNumber.getValue()]) return;

    const players = this.round_data[this.roundNumber.getValue()].players;
    players.forEach((player: any) => {
      const pp = this.round_data[this.roundNumber.getValue()].playerPositions[player.steamId][this.tick - this.round_data[this.roundNumber.getValue()].freezeTimeEndTick];
      const death_pp = this.round_data[this.roundNumber.getValue()].playerPositions[player.steamId][this.round_data[this.roundNumber.getValue()].playerPositions[player.steamId].length - 1];
      const isAlive = pp ? true : false;
      const radarPos = this.worldToRadar({
        x: isAlive ? pp.X : death_pp.X,
        y: isAlive ? pp.Y : death_pp.Y
      });

      let teamColor = this.getTeamColorFromSide(player.side);
      let textColor = teamColor;
      if (player.steamid === this.user.getUser()!.id) {
        teamColor = player.side === 2 ? '#ffb35a' : '#708ef4';
      }
      const playerRadius = 10;


        // Nakreslení šipky u hráče (čtverec)
      if (isAlive) {
        const yawRad = pp.yaw * (Math.PI / 180);
        const squareSize = 10;
        const arrowOffset = playerRadius + squareSize / 2 + 1;

        const squareCenterX = radarPos.x + Math.cos(-yawRad) * arrowOffset;
        const squareCenterY = radarPos.y + Math.sin(-yawRad) * arrowOffset;

        ctx.save();
        ctx.translate(squareCenterX, squareCenterY);
        ctx.rotate(-yawRad + Math.PI / 4);
        ctx.fillStyle = teamColor;
        ctx.fillRect(-squareSize / 2, -squareSize / 2, squareSize, squareSize);
        ctx.restore();

        // Nakreslení průhlednýho kruhu kolem hráče (transparent border)
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(radarPos.x, radarPos.y, playerRadius + 7, 0, 2 * Math.PI);
        ctx.fill();
        ctx.restore();

        // Nakreslení tmavého pozadí kruhu hráče
        ctx.fillStyle = 'rgba(50, 58, 69, 0.9)'; // Barva pozadí pod výsečí HP
        ctx.beginPath();
        ctx.arc(radarPos.x, radarPos.y, playerRadius + 5, 0, 2 * Math.PI);
        ctx.fill();

        // Nakreslení hearing radius (pokud se hráč hýbe rychle/střílí)
        // Jako jednoduchou aproximaci vykreslíme hearing radius pro všechny živé hráče, 
        // když je hearingRadius zapnutý. V reálu by záleželo na pp.isWalking/pp.isShooting
        if (this.currentSettings.hearingRadius) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(radarPos.x, radarPos.y, 100, 0, 2 * Math.PI); // Příklad poloměru zvuku
          ctx.strokeStyle = `rgba(255, 255, 255, 0.15)`;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
        }

        // Nakreslení HP výseče (pie chart)
        const hp = pp.hp || 0;
        if (hp > 0) {
          ctx.fillStyle = teamColor;
          ctx.beginPath();
          ctx.moveTo(radarPos.x, radarPos.y);
          ctx.arc(radarPos.x, radarPos.y, playerRadius + 5, -Math.PI / 2, -Math.PI / 2 + (2 * Math.PI * (hp / 100)));
          ctx.fill();
        }

        if (pp.isBlind) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
          ctx.beginPath();
          ctx.arc(radarPos.x, radarPos.y, playerRadius + 5, 0, 2 * Math.PI);
          ctx.fill();
        }

        // Bomba u hráče – vykreslení ikonky bomby uprostřed kruhu
        if (pp.hasBomb) {
          const bombIcon = this.weaponIcons.get('Bomb');
          if (bombIcon && bombIcon.img && bombIcon.img.complete) {
            const maxSize = (playerRadius + 5) * 1.4;
            const scale = Math.min(maxSize / bombIcon.width, maxSize / bombIcon.height);
            const drawWidth  = Math.round(bombIcon.width  * scale);
            const drawHeight = Math.round(bombIcon.height * scale);

            // Offscreen canvas pro přebarvení na červeno-oranžovou
            const offCanvas = document.createElement('canvas');
            offCanvas.width  = drawWidth;
            offCanvas.height = drawHeight;
            const offCtx = offCanvas.getContext('2d')!;
            offCtx.drawImage(bombIcon.img, 0, 0, drawWidth, drawHeight);

            const imageData = offCtx.getImageData(0, 0, drawWidth, drawHeight);
            const data = imageData.data;
            for (let i = 0; i < data.length; i += 4) {
              if (data[i + 3] > 0) {
                data[i]     = 255; // R
                data[i + 1] = 80;  // G
                data[i + 2] = 20;  // B
              }
            }
            offCtx.putImageData(imageData, 0, 0);

            ctx.drawImage(offCanvas, radarPos.x - drawWidth / 2, radarPos.y - drawHeight / 2);
          }
        }

        // Progress planting / defusing
        if (pp.isPlanting || pp.isDefusing) {
          let startTick = this.tick;
          const playerPosArray = this.round_data[this.roundNumber.getValue()].playerPositions[player.steamId];
          const offset = this.round_data[this.roundNumber.getValue()].freezeTimeEndTick;
          const key = pp.isPlanting ? 'isPlanting' : 'isDefusing';
          
          while (startTick > offset && playerPosArray[startTick - offset] && playerPosArray[startTick - offset][key]) {
            startTick--;
          }
          startTick++; // První tick akce
          
          const timeElapsed = this.tick - startTick;
          const totalTicks = (pp.isPlanting ? 3.125 : (pp.hasDefuseKit ? 5 : 10)) * this.game.tickrate;
          const progress = Math.min(1, timeElapsed / totalTicks);
          const color = pp.isPlanting ? '#ff3232' : '#3282ff'; // Červená pro plant, modrá pro defuse
          
          ctx.save();
          ctx.translate(radarPos.x, radarPos.y);
          ctx.rotate(-Math.PI / 2); // Začátek odshora (12 hodin)
          ctx.lineWidth = 2.5;
          
          // Pozadí kroužku
          ctx.beginPath();
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
          ctx.arc(0, 0, playerRadius + 10, 0, 2 * Math.PI);
          ctx.stroke();

          // Progress
          ctx.beginPath();
          ctx.strokeStyle = color;
          ctx.arc(0, 0, playerRadius + 10, 0, 2 * Math.PI * progress);
          ctx.stroke();
          ctx.restore();
        }

        // Vykreslení střel
        const playerShots = this.game.shots.filter(shot => shot.playerSteamId.toString() === player.steamId && shot.tick == this.tick);
        playerShots.forEach(shot => {
          const startX = radarPos.x;
          const startY = radarPos.y;
          const length = 400;

          const angle = -shot.yaw * (Math.PI / 180);
          const endX = startX + Math.cos(angle) * length;
          const endY = startY + Math.sin(angle) * length;

          ctx.save();
          ctx.strokeStyle = textColor;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.lineTo(endX, endY);
          ctx.stroke();
          ctx.restore();
        });
      } else {
        // const deathImage = this.deathIcon; // přednahraný obrázek lebky (viz níže)
        if (this.deathIcon && this.deathIcon.complete) {
          const size = 20;
          const x = radarPos.x - size / 2;
          const y = radarPos.y - size / 2;
          ctx.drawImage(this.deathIcon, x, y, size, size);
        }
      }

      if (pp) {
        // Vykreslení zbraní
        const weaponName = pp.activeWeaponName; // např. 'AK-47'
        const weaponIcon = this.weaponIcons.get(weaponName);
        if (weaponIcon && weaponIcon.img && weaponIcon.img.complete) {
          const maxSize = 25;

          // Původní velikost
          const originalWidth = weaponIcon.width;
          const originalHeight = weaponIcon.height;

          // Výpočet měřítka
          const scale = Math.min(
            maxSize / originalWidth,
            maxSize / originalHeight
          );

          const drawWidth = Math.round(originalWidth * scale);
          const drawHeight = Math.round(originalHeight * scale);

          const x = radarPos.x + playerRadius + 16;
          const y = radarPos.y - drawHeight / 2;

          // Vytvoř offscreen canvas
          const offCanvas = document.createElement('canvas');
          offCanvas.width = drawWidth;
          offCanvas.height = drawHeight;
          const offCtx = offCanvas.getContext('2d')!;

          // Nakresli černobílou zbraň
          offCtx.drawImage(weaponIcon.img, 0, 0, drawWidth, drawHeight);

          // Změň barvu podle textColor
          const imageData = offCtx.getImageData(0, 0, drawWidth, drawHeight);
          const data = imageData.data;
          const rgb = hexToRgb(textColor);

          for (let i = 0; i < data.length; i += 4) {
            const alpha = data[i + 3];
            if (alpha > 0) {
              data[i] = rgb.r;
              data[i + 1] = rgb.g;
              data[i + 2] = rgb.b;
            }
          }

          offCtx.putImageData(imageData, 0, 0);

          // Nakresli na hlavní radar
          ctx.drawImage(offCanvas, x, y);
        }
      }

      // Jméno hráče
      if (this.currentSettings.playerNickname) {
        ctx.save();
        ctx.font = '12px Manrope';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';

        const text = this.user.getPlayerName(this.user.getPlayerBySteamId(player.steamId));
        const x = radarPos.x;
        const y = radarPos.y - playerRadius - 2;

        const paddingX = 4;
        const paddingY = 2;
        const borderRadius = 2;
        const metrics = ctx.measureText(text);
        const textWidth = metrics.width;
        const textHeight = 12;

        const boxX = x - textWidth / 2 - paddingX;
        const boxY = y - textHeight - paddingY;
        const boxWidth = textWidth + paddingX * 2;
        const boxHeight = textHeight + paddingY * 2;

        ctx.beginPath();
        ctx.moveTo(boxX + borderRadius, boxY);
        ctx.lineTo(boxX + boxWidth - borderRadius, boxY);
        ctx.quadraticCurveTo(boxX + boxWidth, boxY, boxX + boxWidth, boxY + borderRadius);
        ctx.lineTo(boxX + boxWidth, boxY + boxHeight - borderRadius);
        ctx.quadraticCurveTo(boxX + boxWidth, boxY + boxHeight, boxX + boxWidth - borderRadius, boxY + boxHeight);
        ctx.lineTo(boxX + borderRadius, boxY + boxHeight);
        ctx.quadraticCurveTo(boxX, boxY + boxHeight, boxX, boxY + boxHeight - borderRadius);
        ctx.lineTo(boxX, boxY + borderRadius);
        ctx.quadraticCurveTo(boxX, boxY, boxX + borderRadius, boxY);
        ctx.closePath();

        ctx.fillStyle = `rgba(43, 48, 56, ${player.isAlive ? '0.72' : '0.36'})`;
        ctx.fill();

        ctx.fillStyle = textColor;
        ctx.fillText(text, x, y);
        ctx.restore();
      }
    });
  }

  private worldToRadar(pos: Vector2): Vector2 {
    const canvas = this.canvasRef.nativeElement;
    const canvasSize = canvas.width;

    const mapName = this.game.mapName || '';
    const fallbackMap = MAP_DATA[mapName] || { scale: this.mapScale, origin_x: this.mapOrigin.x, origin_y: this.mapOrigin.y };

    const baseRadarSize = this.game.radar_size != null ? Number(this.game.radar_size) : 1024;
    const baseScale = this.game.map_scale != null ? Number(this.game.map_scale) : fallbackMap.scale;

    const adjustedScale = baseScale * (baseRadarSize / canvasSize);

    const originX = this.game.origin_x != null ? Number(this.game.origin_x) : fallbackMap.origin_x;
    const originY = this.game.origin_y != null ? Number(this.game.origin_y) : fallbackMap.origin_y;

    const x = (Number(pos.x) - originX) / adjustedScale;
    const y = (originY - Number(pos.y)) / adjustedScale;

    return { x, y };
  }

  private drawEffects(ctx: CanvasRenderingContext2D): void {
    const currentRoundInfo = this.round_data[this.roundNumber.getValue()];
    if (!currentRoundInfo) return;

    // 1. Smokes (krásný gradient s odpočtem po okraji)
    const smokes = currentRoundInfo.smokesStart || [];
    smokes.forEach((smoke: any) => {
      const startTick = Number(smoke.tick);
      const endTick = startTick + (21.25 * this.game.tickrate); // CS2 smoke trvá 21.25s
      if (this.tick >= startTick && this.tick <= endTick) {
        const pos = this.worldToRadar({ x: smoke.x, y: smoke.y });
        const radius = 45;
        const remainingTicks = endTick - this.tick;
        const totalTicks = endTick - startTick;
        const progress = Math.max(0, Math.min(1, remainingTicks / totalTicks));
        
        ctx.save();
        // Vnitřní mlha smoke granátu
        const gradient = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, radius);
        gradient.addColorStop(0, 'rgba(180, 200, 220, 0.95)');
        gradient.addColorStop(0.7, 'rgba(140, 160, 180, 0.6)');
        gradient.addColorStop(1, 'rgba(100, 120, 140, 0)');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, radius, 0, 2 * Math.PI);
        ctx.fill();

        // Timer ring (kroužek na okraji)
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.lineWidth = 2.5;
        ctx.arc(pos.x, pos.y, radius - 2, -Math.PI / 2, -Math.PI / 2 + (2 * Math.PI * progress));
        ctx.stroke();
        ctx.restore();
      }
    });

    // 2. HE Grenades (krátký výbuch) - Zobrazíme výbuch na cca 0.5s
    const heExplosions = currentRoundInfo.heExplode || [];
    heExplosions.forEach((he: any) => {
      const startTick = Number(he.tick);
      const endTick = startTick + (0.5 * this.game.tickrate);
      if (this.tick >= startTick && this.tick <= endTick) {
        const pos = this.worldToRadar({ x: he.x, y: he.y });
        
        ctx.save();
        const progress = (this.tick - startTick) / (endTick - startTick);
        const radius = 20 + (progress * 30);
        ctx.fillStyle = `rgba(255, 100, 0, ${1 - progress})`; // Oranžový vytrácející se kruh
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, radius, 0, 2 * Math.PI);
        ctx.fill();
        ctx.restore();
      }
    });

    // 3. Flashbangs (krátký záblesk) - Zobrazíme na cca 0.3s
    const flashes = currentRoundInfo.flashExplode || [];
    flashes.forEach((flash: any) => {
      const startTick = Number(flash.tick);
      const endTick = startTick + (0.3 * this.game.tickrate);
      if (this.tick >= startTick && this.tick <= endTick) {
        const pos = this.worldToRadar({ x: flash.x, y: flash.y });
        
        ctx.save();
        const progress = (this.tick - startTick) / (endTick - startTick);
        const radius = 10 + (progress * 60);
        ctx.fillStyle = `rgba(255, 255, 255, ${1 - progress})`;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, radius, 0, 2 * Math.PI);
        ctx.fill();
        ctx.restore();
      }
    });

    // 4. Molotov/Incendiary (Inferno)
    const infernos = currentRoundInfo.infernoPositions || [];
    const currentInfernos = infernos.filter((i: any) => Number(i.tick) === this.tick);
    
    ctx.save();
    // 1. vrstva: Tmavý kouřový okraj (pomáhá definovat přesný tvar)
    ctx.globalCompositeOperation = 'source-over';
    currentInfernos.forEach((inferno: any) => {
      const pos = this.worldToRadar({ x: inferno.x, y: inferno.y });
      const smokeRadius = 18;
      const smokeGradient = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, smokeRadius);
      smokeGradient.addColorStop(0, 'rgba(30, 15, 5, 0.8)');
      smokeGradient.addColorStop(0.6, 'rgba(20, 10, 5, 0.6)');
      smokeGradient.addColorStop(1, 'rgba(10, 5, 0, 0)');
      
      ctx.fillStyle = smokeGradient;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, smokeRadius, 0, 2 * Math.PI);
      ctx.fill();
    });

    // 2. vrstva: Jasné žhavé jádro
    ctx.globalCompositeOperation = 'screen';
    currentInfernos.forEach((inferno: any) => {
      const pos = this.worldToRadar({ x: inferno.x, y: inferno.y });
      const fireRadius = 13;
      const fireGradient = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, fireRadius);
      fireGradient.addColorStop(0, 'rgba(255, 240, 150, 0.95)'); // Velmi jasný střed
      fireGradient.addColorStop(0.5, 'rgba(255, 140, 20, 0.8)'); // Jasná oranžová
      fireGradient.addColorStop(1, 'rgba(255, 40, 0, 0)'); // Konec plamene
      
      ctx.fillStyle = fireGradient;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, fireRadius, 0, 2 * Math.PI);
      ctx.fill();
    });
    ctx.restore();
  }

  private drawGrenades(ctx: CanvasRenderingContext2D): void {
    const currentRoundInfo = this.round_data[this.roundNumber.getValue()];
    if (!currentRoundInfo || !currentRoundInfo.grenadePositions) return;

    const grenades = currentRoundInfo.grenadePositions.filter((g: any) => Number(g.tick) === this.tick);

    // Kreslení trajektorií
    grenades.forEach((ag: any) => {
      // Získáme všechny pozice tohoto granátu do aktuálního ticku
      const history = currentRoundInfo.grenadePositions.filter((g: any) => 
        g.projectileId === ag.projectileId && Number(g.tick) <= this.tick
      );
      
      if (history.length > 1) {
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([4, 4]); // Čárkovaná čára
        
        let iconName = '';
        const nameLowerCase = ag.grenadeName.toLowerCase();
        if (nameLowerCase.includes('smoke')) iconName = 'Smoke Grenade';
        else if (nameLowerCase.includes('flash')) iconName = 'Flashbang';
        else if (nameLowerCase.includes('he') || nameLowerCase.includes('frag')) iconName = 'HE Grenade';
        else if (nameLowerCase.includes('molotov')) iconName = 'Molotov';
        else if (nameLowerCase.includes('inc')) iconName = 'Incendiary Grenade';
        else if (nameLowerCase.includes('decoy')) iconName = 'Decoy Grenade';
        
        // Barva čáry podle typu granátu
        if (iconName === 'Smoke Grenade') ctx.strokeStyle = 'rgba(150, 150, 150, 0.8)';
        else if (iconName === 'Flashbang') ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        else if (iconName === 'HE Grenade') ctx.strokeStyle = 'rgba(255, 100, 100, 0.8)';
        else if (iconName === 'Molotov' || iconName === 'Incendiary Grenade') ctx.strokeStyle = 'rgba(255, 150, 50, 0.8)';
        else ctx.strokeStyle = 'rgba(200, 200, 200, 0.8)';
        
        ctx.lineWidth = 1.5;

        const startPos = this.worldToRadar({ x: history[0].x, y: history[0].y });
        ctx.moveTo(startPos.x, startPos.y);

        for (let i = 1; i < history.length; i++) {
          const p = this.worldToRadar({ x: history[i].x, y: history[i].y });
          ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
        ctx.restore();
      }
    });

    // Kreslení ikon granátů
    grenades.forEach((g: any) => {
      const pos = this.worldToRadar({ x: g.x, y: g.y });
      
      let iconName = '';
      const nameLowerCase = g.grenadeName.toLowerCase();
      if (nameLowerCase.includes('smoke')) iconName = 'Smoke Grenade';
      else if (nameLowerCase.includes('flash')) iconName = 'Flashbang';
      else if (nameLowerCase.includes('he') || nameLowerCase.includes('frag')) iconName = 'HE Grenade';
      else if (nameLowerCase.includes('molotov')) iconName = 'Molotov';
      else if (nameLowerCase.includes('inc')) iconName = 'Incendiary Grenade';
      else if (nameLowerCase.includes('decoy')) iconName = 'Decoy Grenade';

      if (iconName) {
        const weaponIcon = this.weaponIcons.get(iconName);
        if (weaponIcon && weaponIcon.img && weaponIcon.img.complete) {
          const maxSize = 16;
          const scale = Math.min(maxSize / weaponIcon.width, maxSize / weaponIcon.height);
          const drawWidth = Math.round(weaponIcon.width * scale);
          const drawHeight = Math.round(weaponIcon.height * scale);
          
          ctx.drawImage(weaponIcon.img, pos.x - drawWidth / 2, pos.y - drawHeight / 2, drawWidth, drawHeight);
        } else {
          // Fallback pokud není ikona načtena
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 4, 0, 2 * Math.PI);
          ctx.fill();
        }
      } else {
        // Fallback pro neznámý granát
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 4, 0, 2 * Math.PI);
        ctx.fill();
      }
    });
  }

  private drawBomb(ctx: CanvasRenderingContext2D): void {
    const currentRoundInfo = this.round_data[this.roundNumber.getValue()];
    if (!currentRoundInfo || !currentRoundInfo.bombsPlanted || currentRoundInfo.bombsPlanted.length === 0) return;

    const planted = currentRoundInfo.bombsPlanted[0];
    const plantedTick = Number(planted.tick);

    if (this.tick >= plantedTick) {
      let endTick = Number(currentRoundInfo.endOfficiallyTick);
      
      if (currentRoundInfo.bombsDefused && currentRoundInfo.bombsDefused.length > 0) {
        endTick = Number(currentRoundInfo.bombsDefused[0].tick);
      } else if (currentRoundInfo.bombsExploded && currentRoundInfo.bombsExploded.length > 0) {
        endTick = Number(currentRoundInfo.bombsExploded[0].tick);
      }

      if (this.tick <= endTick) {
        const pos = this.worldToRadar({ x: planted.x, y: planted.y });
        
        // Zrychlující se blikání (pípání)
        const timeSincePlant = this.tick - plantedTick;
        // Předpokládáme bomb timer 40 sekund = 40 * tickrate
        const bombTimerTicks = 40 * this.game.tickrate;
        const remainingTicks = Math.max(0, bombTimerTicks - timeSincePlant);
        
        const blinkRate = Math.max(4, (remainingTicks / bombTimerTicks) * 30); 
        
        if (Math.floor(timeSincePlant / blinkRate) % 2 === 0) {
          ctx.fillStyle = 'rgba(255, 50, 50, 0.6)';
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 16, 0, 2 * Math.PI);
          ctx.fill();
        }

        const weaponIcon = this.weaponIcons.get('Bomb');
        if (weaponIcon && weaponIcon.img && weaponIcon.img.complete) {
          const maxSize = 24;
          const scale = Math.min(maxSize / weaponIcon.width, maxSize / weaponIcon.height);
          const drawWidth = Math.round(weaponIcon.width * scale);
          const drawHeight = Math.round(weaponIcon.height * scale);
          
          ctx.drawImage(weaponIcon.img, pos.x - drawWidth / 2, pos.y - drawHeight / 2, drawWidth, drawHeight);
        } else {
          ctx.fillStyle = '#ff0000';
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 8, 0, 2 * Math.PI);
          ctx.fill();
        }

        // Zobrazení odpočtu do výbuchu
        const remainingSeconds = (remainingTicks / this.game.tickrate).toFixed(1);
        ctx.font = 'bold 12px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3;
        ctx.strokeText(`${remainingSeconds}s`, pos.x, pos.y + 24);
        ctx.fillStyle = remainingTicks / this.game.tickrate <= 10 ? '#ff3333' : '#ffffff';
        ctx.fillText(`${remainingSeconds}s`, pos.x, pos.y + 24);
      }
    }
  }

  private drawChickens(ctx: CanvasRenderingContext2D): void {
    const currentRoundInfo = this.round_data[this.roundNumber.getValue()];
    if (!currentRoundInfo || !currentRoundInfo.chickenPositions) return;

    const chickens = currentRoundInfo.chickenPositions.filter((c: any) => Number(c.tick) === this.tick);

    chickens.forEach((c: any) => {
      const pos = this.worldToRadar({ x: c.x, y: c.y });
      
      if (this.chickenIcon && this.chickenIcon.complete && this.chickenIcon.naturalWidth !== 0) {
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(-c.yaw * (Math.PI / 180));
        
        const size = 16;
        ctx.drawImage(this.chickenIcon, -size / 2, -size / 2, size, size);
        
        ctx.restore();
      } else {
        // Fallback
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(-c.yaw * (Math.PI / 180));
        
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, 2 * Math.PI);
        ctx.fill();

        ctx.fillStyle = '#ffcc00';
        ctx.beginPath();
        ctx.moveTo(4, -3);
        ctx.lineTo(8, 0);
        ctx.lineTo(4, 3);
        ctx.fill();
        
        ctx.restore();
      }
    });
  }
}
