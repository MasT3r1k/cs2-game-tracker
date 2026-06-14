import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { User } from '../../infrastructure/user';
import { locale } from '../../infrastructure/i18n';
import { HttpClient } from '@angular/common/http';
import { AppConfig } from '../../infrastructure/config';
import { weaponList } from '../../infrastructure/weapons';
import { DecimalPipe, NgClass, NgStyle } from '@angular/common';
import { Subscription } from 'rxjs';

interface WeaponStat {
  weaponName: string;
  kills: number;
  headshots: number;
  hsPercent: number;
  iconPath: string | null;
}

@Component({
  selector: 'app-aim',
  standalone: true,
  imports: [DecimalPipe, NgClass, NgStyle],
  templateUrl: './aim.component.html',
  styleUrl: './aim.component.css'
})
export class AimComponent implements OnInit, OnDestroy {
  public user = inject(User);
  public l = inject(locale);
  private http = inject(HttpClient);
  private sub?: Subscription;

  public isLoading = true;
  
  public overallKills = 0;
  public overallHs = 0;
  public overallAdr = 0;

  public hitHeadPercent = 0;
  public hitBodyPercent = 0;
  public hitLegsPercent = 0;

  public topWeapons: WeaponStat[] = [];

  ngOnInit() {
    this.sub = this.user.getAuthState().subscribe(() => {
      this.fetchAimData();
    });
    this.fetchAimData();
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  private fetchAimData() {
    const userId = this.user.getUser()?.id;
    if (!userId) return;

    this.isLoading = true;
    this.http.get<any>(`${AppConfig.API_URL}/api/aim/${userId}`, { withCredentials: true }).subscribe({
      next: (data) => {
        this.isLoading = false;
        
        this.overallKills = data.overall.sumKills || 0;
        this.overallHs = data.overall.avgHs || 0;
        this.overallAdr = data.overall.avgAdr || 0;

        let headHits = 0;
        let bodyHits = 0;
        let legHits = 0;
        let totalHits = 0;

        for (const h of data.hitgroups) {
          const hg = h.hitgroup;
          const count = Number(h.count);
          if (hg === 1) headHits += count;
          else if (hg >= 2 && hg <= 5) bodyHits += count; // Chest, stomach, arms
          else if (hg === 6 || hg === 7) legHits += count;
          totalHits += count;
        }

        if (totalHits > 0) {
          this.hitHeadPercent = (headHits / totalHits) * 100;
          this.hitBodyPercent = (bodyHits / totalHits) * 100;
          this.hitLegsPercent = (legHits / totalHits) * 100;
        }

        this.topWeapons = data.weapons.map((w: any) => {
          const kills = Number(w.kills);
          const hs = Number(w.headshots);
          return {
            weaponName: w.weaponName,
            kills,
            headshots: hs,
            hsPercent: kills > 0 ? (hs / kills) * 100 : 0,
            iconPath: this.getWeaponIcon(w.weaponName)
          };
        });
      },
      error: (err) => {
        this.isLoading = false;
        console.error('Failed to load aim stats from API:', err);
      }
    });
  }

  public getWeaponIcon(weaponName: string): string | null {
    if (!weaponName) return null;
    const mapped = (weaponList as any)[weaponName];
    if (mapped) {
      return `/assets/weapons/${mapped}-icon.svg`;
    }
    return null;
  }
}
