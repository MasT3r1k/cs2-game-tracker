import {
  Component,
  Input,
  AfterViewInit,
  ViewChild,
  ElementRef,
  OnChanges,
  SimpleChanges,
  inject
} from '@angular/core';
import { User } from '../../infrastructure/user';
import { KillEvent, MatchData, Round, Teams } from '../../dashboard/home/types';
import { IconsModule } from '../../infrastructure/icons';
import { NgClass, NgStyle } from '@angular/common';
import { locale } from '../../infrastructure/i18n';
import { BehaviorSubject, distinctUntilChanged, Subscription } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { AppConfig } from '../../infrastructure/config';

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

interface Vector2 {
  x: number;
  y: number;
}

export function degreesToRadians(degrees: number) {
  return degrees * (Math.PI / 180);
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : { r: 255, g: 255, b: 255 };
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

  @ViewChild('radarCanvas') canvasRef!: ElementRef<HTMLCanvasElement>;
  private ctx!: CanvasRenderingContext2D;
  private radarImage = new Image();
  private radarImageLoaded = false;
  public l = inject(locale);
  public user = inject(User);
  public roundNumber = new BehaviorSubject(1);
  private http = inject(HttpClient);

  // --- Nové ---
  public circleKoeficient = 138.23007675795088;
  tick = 0;
  is_playing = false;
  speed = 1;
  mapZoom = 0.9;
  offsetX = 0;
  offsetY = 0;
  private isDragging = false;
  private dragStart = { x: 0, y: 0 };
  private lastOffset = { x: 0, y: 0 };
  private roundTime = 90;
  public actions: any[] = [];

  private lastFrameTime = performance.now();
  private tickInterval = -1; // 64 ticků za sekundu
  public weaponIcons = new Map<string, {img: HTMLImageElement, width: number, height: number}>();
  private deathIcon: HTMLImageElement = new Image();
  private renderLoop: any;
  private listeners: Subscription[] = [];
  private round_data: any[] = [];
  private roundLoading: number[] = [];

  public async preloadWeaponIcons(): Promise<void> {
    if (this.weaponIcons.size > 0) return;
    const weaponList = {
      'AK-47': 'ak47',
      'Glock-18': 'glock',
      'USP-S': 'usps',
      'AWP': 'awp',
      'Desert Eagle': 'deagle',
      'P250': 'p250',
      'Decoy Grenade': 'decoy',
      'Knife': 'knife',
      'HE Grenade': 'he-grenade',
    };

    const loadImage = (src: string): Promise<HTMLImageElement> =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.src = src;
        img.onload = () => resolve(img);
        img.onerror = () => { console.error('ERROR LOADING ');reject()};
      });

    const promises: Promise<void>[] = [];

    for (const [name, fileName] of Object.entries(weaponList)) {
      const src = `/assets/weapons/${fileName}-icon.svg`;
      const size = await this.getSvgSize(src);
      const promise = loadImage(src).then(img => {
        this.weaponIcons.set(name, {img, width: size?.width! / 2, height: size?.height! / 2});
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

  public getTeamName(team: string): string {
    return this.l.s('teams.' + this.getTeamSide(team));
  }

  async getSvgSize(url: string): Promise<{ width: number, height: number } | null> {
    const response = await fetch(url);
    const text = await response.text();
    const parser = new DOMParser();
    const svgDoc = parser.parseFromString(text, "image/svg+xml");
    const svg = svgDoc.querySelector("svg");

    if (svg) {
      const viewBox = svg.getAttribute("viewBox");
      if (viewBox) {
        const [, , width, height] = viewBox.split(" ").map(Number);
        return { width, height };
      } else {
        const width = parseFloat(svg.getAttribute("width") || "0");
        const height = parseFloat(svg.getAttribute("height") || "0");
        return { width, height };
      }
    }

    return null;
  }

  public updateTimeline(event: any): void {
    let el = event.target;
    while (!el.classList.contains('play-timeline')) {
      el = el.parentElement;
    }
    const round = this.game.rounds[this.roundNumber.getValue() - 1];
    this.tick = parseInt((event.layerX / el.clientWidth * (round.endOfficiallyTick - round.freezeTimeEndTick) + round.freezeTimeEndTick).toFixed(0));
    this.drawRadar();
    this.startRendering();
  }

  public getTeamColorFromSide(side: number): string {
    return side === 2 ? '#ebd995' : '#8aacdf'
  }

  public getMatchKills(): KillEvent[] {
    return this.game.kills.filter((kill) => kill.tick < this.tick && kill.tick + 8 * this.game.tickrate >= this.tick);
  }

  private startRendering() {
    this.renderLoop = (now: number) => {
      this.tickInterval = 1000 / this.game.tickrate / this.speed;
      if (!this.is_playing || this.tick > this.game.rounds[this.roundNumber.getValue() - 1].endOfficiallyTick) {
        requestAnimationFrame(this.renderLoop);
        return;
      }

      const delta = now - this.lastFrameTime;

      if (delta >= this.tickInterval) {
        this.lastFrameTime = now;
        if (this.tick < this.game.rounds[this.roundNumber.getValue() -1].endOfficiallyTick - 1) {
          this.tick += 1;
        }

        if (this.tick >= this.game.rounds[this.roundNumber.getValue() -1].endOfficiallyTick - 1) {
          this.roundNumber.next(this.roundNumber.getValue() + 1);
          this.tick = this.round_data[this.roundNumber.getValue()].FreezetimeEndTick;
        }

        if (this.tick >= this.game.rounds[this.roundNumber.getValue() -1].endTick) { // Start loading new round
          this.loadRoundInfo(this.roundNumber.getValue() + 1);
        }

        this.drawRadar();
      }

      requestAnimationFrame(this.renderLoop);
    };

    requestAnimationFrame(this.renderLoop);
  }

  public getPlayProgress(tick: number = this.tick): number {
    const round = this.game.rounds[this.roundNumber.getValue() - 1];

    const current = tick - round.freezeTimeEndTick;
    const total = round.endOfficiallyTick - round.freezeTimeEndTick;

    const progress = Math.min(Math.max(current / total, 0), 1); // oříznutí na 0–1
    const percent = Math.floor(progress * 100);
    return percent ?? 0;
  }

  public loadRoundInfo(round: number, force: boolean = false): void {
    if (this.game.maxRounds < round) return;
    if (this.roundLoading.includes(round)) return;
    if (!force) {
      if (this.round_data[round]) return;
    }
    this.roundLoading.push(round);

    this.http.get(AppConfig.API_URL + `/api/roundData/${this.game.match_id}?round=${round}`)
    .subscribe((roundData: any) => {
      delete this.roundLoading[this.roundLoading.indexOf(round)];
      this.round_data[roundData.round] = roundData;
    }, (err) => {
      delete this.roundLoading[this.roundLoading.indexOf(round)];
    });
  }

  async ngAfterViewInit(): Promise<void> {
    // Preload assets
    await this.preloadWeaponIcons();
    this.deathIcon.src = '/assets/death.svg';

    this.ctx = this.canvasRef.nativeElement.getContext('2d', { willReadFrequently: true })!;
    const round = this.game.rounds[this.roundNumber.getValue() - 1];
    this.tick = round.freezeTimeEndTick;
    this.radarImage.src = `/assets/radars/${this.game.mapName}.png`;
    this.radarImage.onload = () => {
      this.radarImageLoaded = true;
      this.drawRadar();
      // this.startRendering();
    };
    this.actions = this.game.kills.filter((kill) => kill.roundNumber == this.roundNumber.getValue()).map((kill) => ({
      position: this.getPlayProgress(kill.tick),
      teamColor: this.getTeamColorFromSide(kill.killerSide),
      ...kill
    }))
    this.attachEvents(this.canvasRef.nativeElement);
    this.listeners.push(
      this.roundNumber
      .pipe(distinctUntilChanged())
      .subscribe((round) => {
        this.loadRoundInfo(round);
        this.startRendering();
        this.is_playing = true;
      })
    )
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (this.ctx) {
      this.drawRadar();
      return;
    }
    this.ngAfterViewInit();
  }

  public getTime(tick: number = this.tick): string {
    const round = this.game.rounds[this.roundNumber.getValue() - 1];

    const totalRoundTime = this.roundTime;
    const elapsedSeconds = Math.max(0, tick - round.freezeTimeEndTick) / this.game.tickrate;
    let remainingSeconds = Math.max(0, totalRoundTime - elapsedSeconds);
    const minutes = Math.floor(remainingSeconds / 60);
    const seconds = Math.floor(remainingSeconds % 60).toString().padStart(2, '0');

    return `${minutes}:${seconds}`;
  }

  ngOnDestroy(): void {
    this.is_playing = false;
    cancelAnimationFrame(this.renderLoop)
    this.detachEvents(this.canvasRef.nativeElement);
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
      const roundTickInfo = roundInfo.playerPositions[player.steamId][tick - roundInfo.FreezetimeEndTick];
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

  private drawRadar(): void {
    if (!this.radarImageLoaded) return;

    const ctx = this.ctx;
    const canvas = this.canvasRef.nativeElement;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();

    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.mapZoom, this.mapZoom);

    ctx.drawImage(this.radarImage, 0, 0, canvas.width, canvas.height);
    this.drawPlayers(ctx);

    ctx.restore();
  }

  private drawPlayers(ctx: CanvasRenderingContext2D): void {
    if (!this.round_data[this.roundNumber.getValue()]) return;

    const players = this.round_data[this.roundNumber.getValue()].players;
    // const pp: any = Object.entries(this.round_data[this.roundNumber.getValue()].playerPositions
    // const playersThisFrame = pp.filter(
    //   (player: any) => player[1][this.round_data[this.roundNumber.getValue()].FreezetimeEndTick - this.tick]
    // )
    // .sort((a: any, b: any) => parseInt(a[0]) - parseInt(a[0]))
    // .sort((a: any, b: any) => a[1][this.round_data[this.roundNumber.getValue()].FreezetimeEndTick - this.tick] ? 1 : 0 - b[1][this.round_data[this.roundNumber.getValue()].FreezetimeEndTick - this.tick] ? 1 : 0);

    players.forEach((player: any) => {
      const pp = this.round_data[this.roundNumber.getValue()].playerPositions[player.steamId][this.tick - this.round_data[this.roundNumber.getValue()].FreezetimeEndTick];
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

        // Nakreslení průhlednýho kruhu kolem hráče
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(radarPos.x, radarPos.y, playerRadius + 7, 0, 2 * Math.PI);
        ctx.fill();
        ctx.restore();

        // Nakreslení kruhu hráče
        ctx.fillStyle = teamColor;
        ctx.beginPath();
        ctx.arc(radarPos.x, radarPos.y, playerRadius + 5, 0, 2 * Math.PI);
        ctx.fill();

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
    });
  }

  private worldToRadar(pos: Vector2): Vector2 {
    const canvas = this.canvasRef.nativeElement;
    const canvasSize = canvas.width;

    const baseRadarSize = 1024;
    const baseScale = 4.9;

    const adjustedScale = baseScale * (baseRadarSize / canvasSize);

    const originX = -2087;
    const originY = 3870;

    const x = (pos.x - originX) / adjustedScale;
    const y = (originY - pos.y) / adjustedScale;

    return { x, y };
  }
}
