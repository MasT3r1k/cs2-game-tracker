import { Component, inject, OnInit } from '@angular/core';
import { User } from '../../../infrastructure/user';
import { CommonModule } from '@angular/common';
import { weaponList } from '../../../infrastructure/weapons';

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
  imports: [CommonModule],
  templateUrl: './weapons.component.html',
  styleUrl: './weapons.component.css'
})
export class WeaponsComponent implements OnInit {
  public user = inject(User);
  public matchWeapons: MatchWeaponStat[] = [];

  ngOnInit() {
    const match = this.user.getLastMatch() as any;
    if (match && match.kills) {
      const weaponMap = new Map<string, { kills: number, headshots: number }>();
      
      for (const kill of match.kills) {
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
