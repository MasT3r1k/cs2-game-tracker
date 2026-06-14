import { Component, inject, OnInit } from '@angular/core';
import { IconsModule } from '../../../infrastructure/icons';
import { User } from '../../../infrastructure/user';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatchData, PlayerStats, TeamInfo } from '../../home/types';
import { locale } from '../../../infrastructure/i18n';
import { DropdownComponent, DropdownOption } from '../../../components/dropdown/dropdown';

@Component({
  imports: [IconsModule, FormsModule, DecimalPipe, DropdownComponent],
  templateUrl: './aim.component.html',
  styleUrl: './aim.component.css'
})
export class AimComponent implements OnInit {
  public user = inject(User);
  public l = inject(locale);

  // Filters
  public weaponFilter: 'all' | 'pistol' | 'heavy' | 'smg' | 'rifle' | 'sniper' | 'lmg' = 'all';
  public tabFilter: 'kills' | 'hits' | 'weapon' = 'kills';
  public teamFilter: 'all' | 't' | 'ct' = 'all';

  // Hits tab specific
  public selectedPlayerTeamA: string | null = null;
  public selectedPlayerTeamB: string | null = null;
  public hitsData = { head: 0, chest: 0, stomach: 0, arms: 0, legs: 0 };

  // Weapon tab specific
  public selectedWeapon: string | null = null;

  private RIFLES = ['ak47', 'm4a1', 'm4a1_silencer', 'aug', 'sg556', 'famas', 'galilar'];
  private SNIPERS = ['awp', 'ssg08', 'g3sg1', 'scar20'];
  private PISTOLS = ['glock', 'hkp2000', 'usp_silencer', 'p250', 'tec9', 'fiveseven', 'cz75a', 'deagle', 'revolver'];
  private SMGS = ['mac10', 'mp9', 'mp7', 'mp5sd', 'ump45', 'p90', 'bizon'];
  private HEAVY = ['nova', 'xm1014', 'sawedoff', 'mag7'];
  private LMGS = ['m249', 'negev'];

  get match(): MatchData | undefined {
    return this.user.matchData.getValue()[this.user.match_id || ''];
  }

  ngOnInit(): void {
    if (this.match) {
      // Set default selected players for Hits tab
      const teamAPlayers = this.getTeamPlayers(this.match.teamA.name);
      const teamBPlayers = this.getTeamPlayers(this.match.teamB.name);
      if (teamAPlayers.length > 0) this.selectedPlayerTeamA = teamAPlayers[0].steam_id;
      if (teamBPlayers.length > 0) this.selectedPlayerTeamB = teamBPlayers[0].steam_id;
    }
  }

  public setWeaponFilter(filter: 'all' | 'pistol' | 'heavy' | 'smg' | 'rifle' | 'sniper' | 'lmg'): void {
    this.weaponFilter = filter;
    this.updateHitsData();
  }

  public setTabFilter(filter: 'kills' | 'hits' | 'weapon'): void {
    this.tabFilter = filter;
  }

  public setTeamFilter(filter: 'all' | 't' | 'ct'): void {
    this.teamFilter = filter;
  }

  public selectPlayer(steamId: string, team: 'A' | 'B'): void {
    if (team === 'A') {
      this.selectedPlayerTeamA = steamId;
      this.selectedPlayerTeamB = null;
    } else {
      this.selectedPlayerTeamB = steamId;
      this.selectedPlayerTeamA = null;
    }
    this.updateHitsData();
  }

  private isWeaponClass(weaponName: string, wClass: string): boolean {
    if (!weaponName) return false;
    const w = weaponName.toLowerCase().replace('-', '').replace('_', '');
    if (wClass === 'all') return true;
    if (wClass === 'rifle') return this.RIFLES.some(r => w.includes(r.replace('_','')));
    if (wClass === 'sniper') return this.SNIPERS.some(s => w.includes(s));
    if (wClass === 'pistol') return this.PISTOLS.some(p => w.includes(p.replace('_','')));
    if (wClass === 'smg') return this.SMGS.some(s => w.includes(s));
    if (wClass === 'heavy') return this.HEAVY.some(h => w.includes(h));
    if (wClass === 'lmg') return this.LMGS.some(l => w.includes(l));
    return true;
  }

  public getTeamPlayers(teamName: string): PlayerStats[] {
    if (!this.match) return [];
    return Object.values(this.match.players).filter(p => p.team.name === teamName);
  }

  // --- KILLS TAB LOGIC ---
  public getTeamWeaponKills(teamName: string, wClass: string): number {
    if (!this.match || !this.match.kills) return 0;
    return this.match.kills.filter(k => k.killerTeamName === teamName && this.isWeaponClass(k.weaponName, wClass)).length;
  }

  public getTeamTotalWeaponKills(teamName: string): number {
    if (!this.match || !this.match.kills) return 0;
    return this.match.kills.filter(k => k.killerTeamName === teamName && this.isWeaponClass(k.weaponName, 'all')).length;
  }

  public getTeamWeaponKillsPercent(teamName: string, wClass: string): number {
    const total = this.getTeamTotalWeaponKills(teamName);
    if (total === 0) return 0;
    return Math.round((this.getTeamWeaponKills(teamName, wClass) / total) * 100);
  }

  public getBarWidth(teamName: string, wClass: string): string {
    return this.getTeamWeaponKillsPercent(teamName, wClass) + '%';
  }

  // --- HITS TAB LOGIC ---
  private updateHitsData(): void {
    if (!this.match || !this.match.damages) return;
    const steamId = this.selectedPlayerTeamA || this.selectedPlayerTeamB;
    if (!steamId) return;

    const hits = this.match.damages.filter(d => 
      Number(d.attackerSteamId) === Number(steamId) && 
      d.attackerSide !== d.victimSide && 
      this.isWeaponClass(d.weaponName, this.weaponFilter)
    );

    this.hitsData = {
      head: hits.filter(d => d.hitgroup === 1).length,
      chest: hits.filter(d => d.hitgroup === 2).length,
      stomach: hits.filter(d => d.hitgroup === 3).length,
      arms: hits.filter(d => d.hitgroup === 4 || d.hitgroup === 5).length,
      legs: hits.filter(d => d.hitgroup === 6 || d.hitgroup === 7).length,
    };
    
    this.updateWeaponStats();
  }

  // --- WEAPON TAB LOGIC ---
  public getUniqueWeaponsForPlayer(): string[] {
    if (!this.match || !this.match.kills || !this.match.shots) return [];
    const steamId = this.selectedPlayerTeamA || this.selectedPlayerTeamB;
    if (!steamId) return [];

    const weapons = new Set<string>();
    this.match.kills.forEach(k => {
      if (Number(k.killerSteamId) === Number(steamId) && k.weaponName) {
        weapons.add(k.weaponName);
      }
    });
    this.match.shots.forEach(s => {
      if (Number(s.playerSteamId) === Number(steamId) && s.weaponName) {
        weapons.add(s.weaponName);
      }
    });

    const arr = Array.from(weapons).sort();
    if (arr.length > 0 && !this.selectedWeapon) {
      this.selectedWeapon = arr[0];
      this.updateWeaponStats();
    }
    return arr;
  }

  get weaponOptions(): DropdownOption[] {
    return this.getUniqueWeaponsForPlayer().map(w => ({
      label: w,
      value: w,
      icon: `/assets/weapons/${w}.svg` // Assuming there's a weapon icon. If not, it falls back to unknown
    }));
  }

  public weaponStats = {
    kd: 0,
    kills: 0,
    kpr: 0,
    accuracy: 0,
    firstBulletAcc: 0,
    hsPercent: 0,
    roundsWithWeapon: 0
  };

  public selectWeapon(weapon: string): void {
    this.selectedWeapon = weapon;
    this.updateWeaponStats();
  }

  public updateWeaponStats(): void {
    if (!this.match || !this.selectedWeapon) return;
    const steamId = this.selectedPlayerTeamA || this.selectedPlayerTeamB;
    if (!steamId) return;

    const kills = this.match.kills?.filter(k => Number(k.killerSteamId) === Number(steamId) && k.weaponName === this.selectedWeapon) || [];
    const deaths = this.match.kills?.filter(k => Number(k.victimSteamId) === Number(steamId) && k.weaponName === this.selectedWeapon) || []; // This is tricky, a player dies WHILE holding a weapon? The parser doesn't tell us what weapon the victim held in `kills`. We might just assume total deaths or we can't easily calculate K/D for a specific weapon unless we check player loadout. We'll approximate K/D just as Kills for now or Kills / Deaths while having weapon. Actually, let's just use Kills / Total Deaths for now, or just Kills if Deaths=0. Let's just do Kills / (Total Deaths or 1) as a placeholder, or maybe the screenshot means Kills/Deaths in general? No, it's specific weapon.
    
    // Better approximation for K/D: Just use kills and deaths in rounds where player bought or fired the weapon.
    const roundsFired = new Set<number>();
    this.match.shots?.filter(s => Number(s.playerSteamId) === Number(steamId) && s.weaponName === this.selectedWeapon).forEach(s => roundsFired.add(s.roundNumber));
    kills.forEach(k => roundsFired.add(k.roundNumber));
    
    const roundsWithWeaponCount = roundsFired.size;

    let deathsWithWeapon = 0;
    this.match.kills?.forEach(k => {
      if (Number(k.victimSteamId) === Number(steamId) && roundsFired.has(k.roundNumber)) {
        deathsWithWeapon++;
      }
    });

    const kd = deathsWithWeapon > 0 ? (kills.length / deathsWithWeapon) : kills.length;

    const shots = this.match.shots?.filter(s => Number(s.playerSteamId) === Number(steamId) && s.weaponName === this.selectedWeapon) || [];
    const hits = this.match.damages?.filter(d => Number(d.attackerSteamId) === Number(steamId) && d.attackerSide !== d.victimSide && d.hitgroup !== 0 && d.weaponName === this.selectedWeapon) || [];
    const uniqueHitTicks = new Set(hits.map(d => d.tick));
    const accuracy = shots.length > 0 ? (uniqueHitTicks.size / shots.length) * 100 : 0;

    const hsHits = hits.filter(d => d.hitgroup === 1);
    const hsPercent = hits.length > 0 ? (hsHits.length / hits.length) * 100 : 0;

    // First bullet accuracy
    let firstBullets = 0;
    let firstBulletHits = 0;
    let prevShotTick = -10000;
    let prevShotRound = -1;
    const tickrate = this.match.tickrate || 64;
    const recoilResetTicks = Math.floor(0.5 * tickrate);

    shots.sort((a, b) => a.tick - b.tick).forEach(shot => {
      if (shot.roundNumber !== prevShotRound || (shot.tick - prevShotTick) >= recoilResetTicks) {
        firstBullets++;
        const hit = hits.find(d => d.roundNumber === shot.roundNumber && d.tick >= shot.tick && d.tick <= shot.tick + 3);
        if (hit) firstBulletHits++;
      }
      prevShotTick = shot.tick;
      prevShotRound = shot.roundNumber;
    });

    const firstBulletAcc = firstBullets > 0 ? (firstBulletHits / firstBullets) * 100 : 0;

    this.weaponStats = {
      kd: kd,
      kills: kills.length,
      kpr: roundsWithWeaponCount > 0 ? kills.length / roundsWithWeaponCount : 0,
      accuracy: Math.min(100, Math.round(accuracy)),
      firstBulletAcc: Math.min(100, Math.round(firstBulletAcc)),
      hsPercent: Math.min(100, Math.round(hsPercent)),
      roundsWithWeapon: roundsWithWeaponCount
    };
  }
}
