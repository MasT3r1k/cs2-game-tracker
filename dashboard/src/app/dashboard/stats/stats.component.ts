import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { User } from '../../infrastructure/user';
import { locale } from '../../infrastructure/i18n';
import { Subscription } from 'rxjs';
import { NgStyle, NgClass, DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { AppConfig } from '../../infrastructure/config';

@Component({
  selector: 'app-stats',
  standalone: true,
  imports: [NgStyle, NgClass, DecimalPipe],
  templateUrl: './stats.component.html',
  styleUrl: './stats.component.css'
})
export class StatsComponent implements OnInit, OnDestroy {
  public user = inject(User);
  public l = inject(locale);
  private http = inject(HttpClient);
  private sub?: Subscription;

  // Aggregated Stats
  public totalMatches = 0;
  public totalWins = 0;
  public totalKills = 0;
  public totalDeaths = 0;
  public totalAssists = 0;
  public averageHltv = 0;
  public averageADR = 0;
  public averageHS = 0;
  
  // Skill axes (0 to 100)
  public skillAim = 0;
  public skillUtility = 0;
  public skillImpact = 0;
  public skillSurvivability = 0;
  public skillRating = 0;

  // Radar chart config
  public radarSize = 300;
  public radarCenter = this.radarSize / 2;
  public radarRadius = 100;
  
  ngOnInit() {
    this.fetchAggregates();
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  private fetchAggregates() {
    const userId = this.user.getUser()?.id;
    if (!userId) return;

    this.http.get<any>(`${AppConfig.API_URL}/api/skills/${userId}`, { withCredentials: true }).subscribe({
      next: (data) => {
        this.totalMatches = data.matchesCount;
        this.totalWins = data.winsCount;
        
        if (this.totalMatches > 0) {
          this.totalKills = data.sumKills;
          this.totalDeaths = data.sumDeaths;
          this.totalAssists = data.sumAssists;
          
          this.averageHltv = data.avgHltv;
          this.averageADR = data.avgAdr;
          this.averageHS = data.avgHs;
          
          const avgUtilityDmg = data.avgUtilityDmg;
          const avgKast = data.avgKast;
          const avgFirstKills = data.avgFirstKills;

          // Calculate 0-100 skill axes
          this.skillAim = Math.min(100, Math.round((this.averageHS * 100 * 0.6) + (this.averageADR * 0.4)));
          this.skillUtility = Math.min(100, Math.round((avgUtilityDmg / 30) * 100));
          this.skillImpact = Math.min(100, Math.round((avgFirstKills * 10) + (this.averageADR * 0.5)));
          this.skillSurvivability = Math.min(100, Math.round(avgKast));
          this.skillRating = Math.min(100, Math.round((this.averageHltv / 1.3) * 100));
        }
      },
      error: (err) => {
        console.error('Failed to load skills from API:', err);
      }
    });
  }

  get radarPolygonPoints(): string {
    const values = [
      this.skillAim,
      this.skillUtility,
      this.skillImpact,
      this.skillSurvivability,
      this.skillRating
    ];
    
    return values.map((val, i) => {
      const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2; // -90 deg to start at top
      const radius = (val / 100) * this.radarRadius;
      const x = this.radarCenter + Math.cos(angle) * radius;
      const y = this.radarCenter + Math.sin(angle) * radius;
      return `${x},${y}`;
    }).join(' ');
  }

  get radarAxisLines(): {x2: number, y2: number}[] {
    return Array.from({length: 5}).map((_, i) => {
      const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
      return {
        x2: this.radarCenter + Math.cos(angle) * this.radarRadius,
        y2: this.radarCenter + Math.sin(angle) * this.radarRadius
      };
    });
  }

  get radarLabels(): {x: number, y: number, label: string, align: string}[] {
    const labels = ['Aim', 'Utility', 'Impact', 'Survival', 'Rating'];
    return labels.map((label, i) => {
      const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
      const offsetRadius = this.radarRadius + 25;
      return {
        x: this.radarCenter + Math.cos(angle) * offsetRadius,
        y: this.radarCenter + Math.sin(angle) * offsetRadius,
        label,
        align: Math.cos(angle) > 0.1 ? 'start' : Math.cos(angle) < -0.1 ? 'end' : 'middle'
      };
    });
  }

  public getWinRate(): number {
    if (this.totalMatches === 0) return 0;
    return (this.totalWins / this.totalMatches) * 100;
  }
}
