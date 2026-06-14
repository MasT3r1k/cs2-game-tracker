import { Component, OnInit, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AppConfig } from '../../infrastructure/config';
import { IconsModule } from '../../infrastructure/icons';
import { DropdownComponent, DropdownOption } from '../../components/dropdown/dropdown';

import { locale } from '../../infrastructure/i18n';
import { inject } from '@angular/core';

@Component({
  selector: 'app-map-stats',
  standalone: true,
  imports: [CommonModule, FormsModule, IconsModule, DropdownComponent],
  templateUrl: './map-stats.component.html',
  styleUrls: ['./map-stats.component.css']
})
export class MapStatsComponent implements OnInit {
  public l = inject(locale);
  @ViewChild('mapCanvas') mapCanvas!: ElementRef<HTMLCanvasElement>;

  maps: string[] = [];
  sources = [
    { id: 'matchmaking', label: 'Match Making', icon: '/assets/logos/steam_64.webp' },
    { id: 'faceit', label: 'Faceit', icon: '/assets/logos/faceit.svg' }
  ];
  periods = [15, 30, 45, 60];
  sides = ['T', 'CT'];
  parameters = ['K/D', 'Damage Difference', 'Time spent', 'Grenades'];
  roundPeriods = ['pre-plant', 'post-plant'];
  economies = ['All', 'Eco', 'Pistol', 'Full Buy'];

  selectedMap = '';
  selectedSource = 'matchmaking';
  selectedPeriod = 60;
  selectedSide = 'T';
  selectedParameter = 'K/D';
  selectedRoundPeriod = 'pre-plant';
  selectedEconomy = 'All';

  get mapOptions(): DropdownOption[] {
    return this.maps.map(m => ({
      label: m.replace('de_', '').charAt(0).toUpperCase() + m.replace('de_', '').slice(1),
      value: m,
      icon: `/assets/map_icons/${m}.png`
    }));
  }

  get sourceOptions(): DropdownOption[] {
    return this.sources.map(s => ({ label: s.label, value: s.id, icon: s.icon }));
  }

  get periodOptions(): DropdownOption[] {
    return this.periods.map(p => ({ label: `${p} matches`, value: p }));
  }

  get sideOptions(): DropdownOption[] {
    return this.sides.map(s => ({ label: s, value: s }));
  }

  get parameterOptions(): DropdownOption[] {
    return this.parameters.map(p => ({ label: p, value: p }));
  }

  get roundPeriodOptions(): DropdownOption[] {
    return this.roundPeriods.map(p => ({ label: p, value: p }));
  }

  get economyOptions(): DropdownOption[] {
    return this.economies.map(e => ({ label: e, value: e }));
  }

  stats: any = {};
  points: any[] = [];
  isLoading = true;
  isLoadingMaps = true;
  hasError = false;
  errorMessage = '';

  hoveredStats: { kdRatio: string, presence: string, x: number, y: number } | null = null;
  hoverRadius = 40; // Internal canvas pixels

  clusters: any[] = [];
  clusterRadius = 30; // Radius to connect points into the same chunk

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.fetchAvailableMaps();
  }

  processClusters(): void {
    if (!this.stats.mapMeta || this.points.length === 0) return;

    const originX = this.stats.mapMeta.origin_x;
    const originY = this.stats.mapMeta.origin_y;
    const scale = this.stats.mapMeta.map_scale;
    // We assume base map image size 1024x1024. mapCanvas width is 800.
    const canvasScale = 800 / 1024;

    // Precalculate pixel coordinates
    this.points.forEach(p => {
      p.px = (p.x - originX) / scale * canvasScale;
      p.py = (originY - p.y) / scale * canvasScale;
      p.clusterId = -1;
      p.isHovered = false;
    });

    this.clusters = [];
    let visited = new Set<number>();

    for (let i = 0; i < this.points.length; i++) {
      if (visited.has(i)) continue;

      let clusterId = this.clusters.length;
      let clusterPoints = [];
      let queue = [i];
      visited.add(i);

      let kills = 0;
      let deaths = 0;

      while (queue.length > 0) {
        let currIdx = queue.shift()!;
        let p = this.points[currIdx];
        
        p.clusterId = clusterId;
        clusterPoints.push(p);

        if (p.type === 'kill') kills++;
        if (p.type === 'death') deaths++;

        for (let j = 0; j < this.points.length; j++) {
          if (!visited.has(j)) {
            let other = this.points[j];
            let dist = Math.sqrt(Math.pow(p.px - other.px, 2) + Math.pow(p.py - other.py, 2));
            if (dist <= this.clusterRadius) {
              visited.add(j);
              queue.push(j);
            }
          }
        }
      }

      const kd = deaths > 0 ? (kills / deaths).toFixed(2) : kills.toFixed(2);
      const presence = ((clusterPoints.length / this.points.length) * 100).toFixed(1);

      this.clusters.push({
        id: clusterId,
        kdRatio: kd,
        presence: presence,
        kills: kills,
        deaths: deaths
      });
    }

    // Rank positions
    const significantClusters = this.clusters.filter(c => (c.kills + c.deaths) >= 3);
    const sortedByPresence = [...this.clusters].sort((a, b) => parseFloat(b.presence) - parseFloat(a.presence));
    this.favoritePosition = sortedByPresence.length > 0 ? sortedByPresence[0] : null;

    let assignedIds = new Set<number>();
    if (this.favoritePosition) assignedIds.add(this.favoritePosition.id);

    const sortedByKd = [...significantClusters]
      .filter(c => !assignedIds.has(c.id))
      .sort((a, b) => parseFloat(b.kdRatio) - parseFloat(a.kdRatio));
      
    this.strongPositions = sortedByKd.slice(0, 2);
    this.strongPositions.forEach(p => assignedIds.add(p.id));
    
    const reversedByKd = [...significantClusters]
      .filter(c => !assignedIds.has(c.id))
      .sort((a, b) => parseFloat(a.kdRatio) - parseFloat(b.kdRatio)) // Ascending order
      .filter(c => parseFloat(c.kdRatio) < 1.0);
      
    this.weakPositions = reversedByKd.slice(0, 2);
  }

  favoritePosition: any = null;
  strongPositions: any[] = [];
  weakPositions: any[] = [];

  highlightCluster(clusterId: number): void {
    if (!this.mapCanvas || this.points.length === 0 || clusterId === -1) return;
    
    const cluster = this.clusters[clusterId];
    if (!cluster) return;

    this.points.forEach(p => p.isHovered = (p.clusterId === clusterId));
    this.drawMap(true);
  }

  clearHighlight(): void {
    if (this.hoveredStats === null) {
      this.points.forEach(p => p.isHovered = false);
      this.drawMap(false);
    }
  }

  onMouseMove(event: MouseEvent): void {
    if (!this.mapCanvas || this.points.length === 0) return;
    
    const canvas = this.mapCanvas.nativeElement;
    const rect = canvas.getBoundingClientRect();
    
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    const mouseX = (event.clientX - rect.left) * scaleX;
    const mouseY = (event.clientY - rect.top) * scaleY;

    let hoveredClusterId = -1;

    // Find if we are near any point (hover hit radius 15px)
    for (let p of this.points) {
      const dist = Math.sqrt(Math.pow(p.px - mouseX, 2) + Math.pow(p.py - mouseY, 2));
      if (dist <= 15) {
        hoveredClusterId = p.clusterId;
        break;
      }
    }

    if (hoveredClusterId !== -1) {
      const cluster = this.clusters[hoveredClusterId];
      this.hoveredStats = {
        kdRatio: cluster.kdRatio,
        presence: cluster.presence,
        x: event.clientX,
        y: event.clientY
      };
      
      this.points.forEach(p => p.isHovered = (p.clusterId === hoveredClusterId));
      this.drawMap(true);
    } else {
      this.onMouseLeave();
    }
  }

  onMouseLeave(): void {
    if (this.hoveredStats !== null) {
      this.hoveredStats = null;
      this.points.forEach(p => p.isHovered = false);
      this.drawMap();
    }
  }

  fetchAvailableMaps(): void {
    this.isLoadingMaps = true;
    this.hasError = false;
    this.http.get<any>(`${AppConfig.API_URL}/api/map-stats/available-maps`, { withCredentials: true }).subscribe({
      next: (res) => {
        this.maps = res.maps || [];
        this.isLoadingMaps = false;
        
        if (this.maps.length > 0) {
          if (!this.selectedMap || !this.maps.includes(this.selectedMap)) {
            this.selectedMap = this.maps[0];
          }
          this.fetchData();
        } else {
          this.hasError = true;
          this.errorMessage = 'No maps found. Play some matches first!';
          this.isLoading = false;
        }
      },
      error: (err) => {
        console.error('Error fetching available maps', err);
        this.isLoadingMaps = false;
        this.hasError = true;
        this.errorMessage = 'Failed to load available maps.';
        this.isLoading = false;
      }
    });
  }

  onFilterChange(): void {
    this.fetchData();
  }

  fetchData(): void {
    if (!this.selectedMap) return;
    this.isLoading = true;
    this.hasError = false;
    const url = `${AppConfig.API_URL}/api/map-stats`;
    const params = {
      map: this.selectedMap,
      source: this.selectedSource,
      limit: this.selectedPeriod.toString(),
      side: this.selectedSide,
      parameter: this.selectedParameter,
      roundPeriod: this.selectedRoundPeriod,
      economy: this.selectedEconomy
    };

    this.http.get<any>(url, { params, withCredentials: true }).subscribe({
      next: (res) => {
        if (!res.stats || !res.points || res.points.length === 0) {
          this.stats = {};
          this.points = [];
        } else {
          this.stats = res.stats;
          this.points = res.points;
          this.processClusters();
        }
        this.isLoading = false;
        setTimeout(() => this.drawMap(), 100);
      },
      error: (err) => {
        console.error('Error fetching map stats', err);
        this.isLoading = false;
        this.hasError = true;
        this.errorMessage = 'Failed to load map statistics.';
      }
    });
  }

  drawMap(isHoverActive: boolean = false): void {
    if (!this.mapCanvas || !this.stats.mapMeta) return;

    const canvas = this.mapCanvas.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const mapMeta = this.stats.mapMeta;
    // Map dimensions usually match radar image (e.g., 1024x1024)
    // We scale points relative to canvas width/height
    const canvasScale = canvas.width / 1024; // Assuming 1024 base

    // Map origin in game coordinates
    const originX = mapMeta.origin_x;
    const originY = mapMeta.origin_y;
    const scale = mapMeta.map_scale;

    this.points.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.px, p.py, 4, 0, 2 * Math.PI, false);

      let alpha = 0.8;
      if (isHoverActive && !p.isHovered) {
        alpha = 0.15; // Dimmed out
      }

      if (isHoverActive && !p.isHovered) {
        ctx.fillStyle = `rgba(200, 200, 200, ${alpha})`; // Grayed out
      } else if (this.selectedParameter === 'K/D') {
        if (p.type === 'kill') {
          ctx.fillStyle = `rgba(76, 175, 80, ${alpha})`; // Green for kills
        } else {
          ctx.fillStyle = `rgba(244, 67, 54, ${alpha})`; // Red for deaths
        }
      } else if (this.selectedParameter === 'Grenades') {
        ctx.fillStyle = `rgba(255, 193, 7, ${alpha})`; // Yellow for grenades
      } else {
        // According to user screenshot, points are yellow
        ctx.fillStyle = `rgba(232, 195, 83, ${alpha})`; // Yellow fallback
      }
      
      ctx.fill();
    });
  }

  get mapImageUrl(): string {
    return `/assets/radars/${this.selectedMap}.png`;
  }
}
