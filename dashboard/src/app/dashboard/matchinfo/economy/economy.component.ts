import { Component, inject, OnInit } from '@angular/core';
import { NgClass, NgStyle } from '@angular/common';
import { IconsModule } from '../../../infrastructure/icons';
import { User } from '../../../infrastructure/user';
import { locale } from '../../../infrastructure/i18n';
import { MatchData, Round } from '../../home/types';

@Component({
  selector: 'app-economy',
  imports: [NgStyle, NgClass, IconsModule],
  templateUrl: './economy.component.html',
  styleUrl: './economy.component.css'
})
export class EconomyComponent implements OnInit {
  public user = inject(User);
  public l = inject(locale);

  public teamAStats = { pistol: 0, force: 0, full: 0, mixed: 0 };
  public teamBStats = { pistol: 0, force: 0, full: 0, mixed: 0 };
  
  public maxEquipmentValue = 0;

  ngOnInit(): void {
    const matchId = this.user.match_id;
    if (!matchId) return;
    const matchData = this.user.matchData.getValue()[matchId];
    if (!matchData) return;

    this.calculateStats(matchData);
  }

  private calculateStats(matchData: MatchData) {
    let maxEq = 0;
    
    let aPistol = 0, aForce = 0, aFull = 0, aMixed = 0;
    let bPistol = 0, bForce = 0, bFull = 0, bMixed = 0;
    let totalRounds = matchData.rounds.length;

    for (const round of matchData.rounds) {
      const aEq = Number(round.teamAEquipmentValue) || 0;
      const bEq = Number(round.teamBEquipmentValue) || 0;
      if (aEq > maxEq) maxEq = aEq;
      if (bEq > maxEq) maxEq = bEq;

      const aType = round.teamAEconomyType.toLowerCase();
      if (aType === 'pistol' || aType === 'eco') aPistol++;
      else if (aType === 'force-buy' || aType === 'semi' || aType === 'semi-buy') aForce++;
      else if (aType === 'full' || aType === 'full-buy') aFull++;
      else aMixed++;

      // Classify Team B
      const bType = round.teamBEconomyType.toLowerCase();
      if (bType === 'pistol' || bType === 'eco') bPistol++;
      else if (bType === 'force-buy' || bType === 'semi' || bType === 'semi-buy') bForce++;
      else if (bType === 'full' || bType === 'full-buy') bFull++;
      else bMixed++;
    }

    this.maxEquipmentValue = maxEq > 0 ? maxEq : 10000;

    if (totalRounds > 0) {
      this.teamAStats = {
        pistol: Math.round((aPistol / totalRounds) * 100),
        force: Math.round((aForce / totalRounds) * 100),
        full: Math.round((aFull / totalRounds) * 100),
        mixed: Math.round((aMixed / totalRounds) * 100),
      };
      
      this.teamBStats = {
        pistol: Math.round((bPistol / totalRounds) * 100),
        force: Math.round((bForce / totalRounds) * 100),
        full: Math.round((bFull / totalRounds) * 100),
        mixed: Math.round((bMixed / totalRounds) * 100),
      };
    }
  }

  public getBarWidth(value: number | string): number {
    const percentage = (Number(value) / 12000) * 100;
    return percentage > 100 ? 100 : percentage;
  }

  public getEconomyClass(type: string): string {
    const t = type.toLowerCase();
    if (t === 'pistol' || t === 'eco') return 'pistol';
    if (t === 'force-buy' || t === 'semi' || t === 'semi-buy') return 'force';
    if (t === 'full' || t === 'full-buy') return 'full';
    return 'mixed';
  }
}
