import { Component, inject, OnInit, ViewChild } from '@angular/core';
import { User } from '../../../infrastructure/user';
import { CommonModule, DecimalPipe } from '@angular/common';
import { weaponList } from '../../../infrastructure/weapons';
import { RadarViewerComponent } from '../../../components/radar-viewer/radar-viewer.component';
import { FormsModule } from '@angular/forms';
import { IconsModule } from '../../../infrastructure/icons';
import { DropdownComponent, DropdownOption } from '../../../components/dropdown/dropdown';
import { KillEvent, MatchData, PlayerStats } from '../../home/types';
import { locale } from '../../../infrastructure/i18n';

interface MatchWeaponStat {
  weaponName: string;
  kills: number;
  headshots: number;
  hsPercent: number;
  iconPath: string | null;
}

@Component({
  selector: 'app-weapons',
  standalone: true,
  imports: [CommonModule, RadarViewerComponent, FormsModule, IconsModule, DropdownComponent, DecimalPipe],
  templateUrl: './weapons.component.html',
  styleUrl: './weapons.component.css'
})
export class WeaponsComponent implements OnInit {
  public user = inject(User);
  public l = inject(locale);
  public matchWeapons: MatchWeaponStat[] = [];
  public matchData?: MatchData;

  @ViewChild('radarViewer') radarViewer!: RadarViewerComponent;

  public selectedWeapon: MatchWeaponStat | null = null;
  public playerFilter: string = 'all';
  public playerOptions: DropdownOption[] = [];

  public filteredKills: KillEvent[] = [];
  public hitsData = { head: 0, chest: 0, stomach: 0, arms: 0, legs: 0 };
  public activeKillRound: number | null = null;
  public activeKillTick: number | null = null;

  ngOnInit() {
    this.matchData = this.user.getLastMatch() as MatchData;
    if (this.matchData && this.matchData.kills) {
      this.initWeaponsList();
      this.initPlayerOptions();
      
      if (this.matchWeapons.length > 0) {
        this.selectWeapon(this.matchWeapons[0]);
      }
    }
  }

  private initWeaponsList() {
    const weaponMap = new Map<string, { kills: number, headshots: number }>();
    
    for (const kill of this.matchData!.kills) {
      if (!kill.weaponName) continue;
      
      if (!weaponMap.has(kill.weaponName)) {
        weaponMap.set(kill.weaponName, { kills: 0, headshots: 0 });
      }
      
      const w = weaponMap.get(kill.weaponName)!;
      w.kills++;
      if (kill.isHeadshot) {
        w.headshots++;
      }
    }

    this.matchWeapons = Array.from(weaponMap.entries()).map(([name, data]) => {
      return {
        weaponName: name,
        kills: data.kills,
        headshots: data.headshots,
        hsPercent: data.kills > 0 ? (data.headshots / data.kills) * 100 : 0,
        iconPath: this.getWeaponIcon(name)
      };
    }).sort((a, b) => b.kills - a.kills);
  }

  private initPlayerOptions() {
    this.playerOptions = [
      { label: 'All players', value: 'all' },
      ...Object.values(this.matchData!.players).map(p => ({
        label: p.name,
        value: p.steam_id.toString()
      }))
    ];
  }

  public selectWeapon(weapon: MatchWeaponStat) {
    this.selectedWeapon = weapon;
    this.playerFilter = 'all';
    this.activeKillRound = null;
    this.activeKillTick = null;
    this.updateWeaponDetails();
  }

  public onPlayerFilterChange() {
    this.activeKillRound = null;
    this.activeKillTick = null;
    this.updateWeaponDetails();
  }

  private clipStopInterval: any;

  ngOnDestroy() {
    if (this.clipStopInterval) {
      clearInterval(this.clipStopInterval);
    }
  }

  private normalizeWeaponName(name: string): string {
    if (!name) return '';
    return name.toLowerCase().replace(/-/g, '').replace(/_/g, '');
  }

  private updateWeaponDetails() {
    if (!this.selectedWeapon || !this.matchData) return;

    const selWepNorm = this.normalizeWeaponName(this.selectedWeapon.weaponName);

    // Filter Kills
    this.filteredKills = this.matchData.kills.filter(k => 
      this.normalizeWeaponName(k.weaponName) === selWepNorm &&
      (this.playerFilter === 'all' || k.killerSteamId.toString() === this.playerFilter)
    );

    // Update hits data
    if (this.matchData.damages) {
      const hits = this.matchData.damages.filter((d: any) => 
        this.normalizeWeaponName(d.weaponName) === selWepNorm &&
        d.attackerSide !== d.victimSide && 
        d.hitgroup !== 0 &&
        (this.playerFilter === 'all' || d.attackerSteamId.toString() === this.playerFilter)
      );

      this.hitsData = {
        head: hits.filter((d: any) => d.hitgroup === 1).length,
        chest: hits.filter((d: any) => d.hitgroup === 2).length,
        stomach: hits.filter((d: any) => d.hitgroup === 3).length,
        arms: hits.filter((d: any) => d.hitgroup === 4 || d.hitgroup === 5).length,
        legs: hits.filter((d: any) => d.hitgroup === 6 || d.hitgroup === 7).length,
      };
    } else {
      this.hitsData = { head: 0, chest: 0, stomach: 0, arms: 0, legs: 0 };
    }
  }

  public getWeaponIcon(weaponName: string): string | null {
    if (!weaponName) return null;
    const mapped = (weaponList as any)[weaponName];
    if (mapped) {
      return `/assets/weapons/${mapped}-icon.svg`;
    }
    return null;
  }

  public activeKill: KillEvent | null = null;
  public showOutro: boolean = false;

  public playKillClip(kill: KillEvent) {
    this.activeKill = kill;
    this.showOutro = false;
    this.activeKillRound = kill.roundNumber;
    this.activeKillTick = kill.tick;
    
    if (this.radarViewer) {
      if (this.clipStopInterval) clearInterval(this.clipStopInterval);
      
      this.radarViewer.is_playing = false;
      this.radarViewer.loadRoundInfo(kill.roundNumber, false, () => {
        this.radarViewer.roundNumber.next(kill.roundNumber);
        
        // Start 3 seconds before the kill
        const tickrate = this.matchData?.tickrate || 64;
        this.radarViewer.tick = Math.max(0, kill.tick - Math.floor(tickrate * 3));
        
        const stopTick = kill.tick + Math.floor(tickrate * 2);
        
        this.radarViewer.registerActions();
        
        // Automatically start playing when loaded
        this.radarViewer.is_playing = true;
        this.radarViewer.mapZoom = 1.2;
        this.radarViewer.followedPlayerId = kill.killerSteamId.toString();
        
        this.clipStopInterval = setInterval(() => {
          if (this.radarViewer.tick >= stopTick && this.radarViewer.is_playing) {
            this.radarViewer.is_playing = false;
            this.showOutro = true;
            clearInterval(this.clipStopInterval);
          }
        }, 100);
      });
    }
  }

  public getHitOpacity(hitCount: number): number {
    if (hitCount === 0) return 0.05;
    const maxHits = Math.max(1, this.hitsData.head, this.hitsData.chest, this.hitsData.stomach, this.hitsData.arms, this.hitsData.legs);
    return 0.3 + (hitCount / maxHits) * 0.7;
  }

  public getPlayerBySteamId(steamId: number | string): PlayerStats | undefined {
    return this.matchData?.players[steamId.toString()];
  }
}
