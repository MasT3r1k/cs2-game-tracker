import { Component, inject, OnInit } from '@angular/core';
import { PlayerStats } from './types';
import moment from 'moment';
import { normalizeMap } from './maps';
import { LowerCasePipe, NgClass, NgStyle, UpperCasePipe } from '@angular/common';
import { CSRanks } from './ranks';
import { RouterLink } from '@angular/router';
import { User } from '../../infrastructure/user';
import { locale } from '../../infrastructure/i18n';

@Component({
  imports: [NgStyle, RouterLink, NgClass, LowerCasePipe, UpperCasePipe],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent implements OnInit {
  normalizeMap = normalizeMap;
  public CSRank = CSRanks;
  public user = inject(User);

  public l = inject(locale);

  ngOnInit(): void {}

  public getRecentMatches(count: number = 3) {
    const matches = this.user.matches.getValue().slice(0, count);
    const matchData = this.user.matchData.getValue();
    return matches.map(id => matchData[id]).filter(m => m !== undefined);
  }

  public getPlayerStats(match: any): PlayerStats | undefined {
    if (!match || !this.user.getUser()) return undefined;
    return match.players[this.user.getUser()!.id];
  }

  public getMatchState(match: any): 'Victory' | 'Draw' | 'Defeat' | null {
    if (!match) return null;

    if (match.winner == null) return 'Draw';
    if (this.getPlayerStats(match)!.team.score > match.rounds.length / 2) return 'Victory';
    else return 'Defeat';
  }

  public getMatchTime(match: any): string {
    if (!match) return '';

    return moment(match.date).format('HH:mm');
  }
  public getMatchDate(match: any): string {
    if (!match) return '';

    return moment(match.date).format('YYYY-MM-DD');
  }

  public ratingToPercent(rating: number): number {
    // Kvadratická regrese podle dat
    const percent = 21.16 * rating * rating + 26.19 * rating - 6.72;
    return Math.max(0, Math.min(100, percent)); // oříznutí na 0–100 %
  }

  public ratingToColor(rating: number): string {
    const ratingPercent = this.ratingToPercent(rating);
    let color = "	rgb(247, 52, 75)";
    switch (true) {
      case ratingPercent >= 88: // 87 má prý great, 89 už je excellent
        color = "rgb(151, 144, 234)";
        break;
      case ratingPercent >= 60:
        color = "rgb(122, 241, 155)";
        break;
      case ratingPercent >= 40:
        color = "rgb(197, 239, 128)";
        break;
      case ratingPercent >= 20:
        color = "rgb(244, 179, 82)";
        break;
    }
    return color;
  }
}
