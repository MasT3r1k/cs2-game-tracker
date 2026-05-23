import { Component, inject } from '@angular/core';
import { locale } from '../../infrastructure/i18n';
import { User } from '../../infrastructure/user';
import { MatchData, PlayerStats } from '../../dashboard/home/types';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { normalizeMap } from '../home/maps';
import moment from 'moment';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './matches.component.html',
  styleUrl: './matches.component.css'
})
export class MatchesComponent {
  public l = inject(locale);
  public user = inject(User);

  public normalizeMap = normalizeMap;

  public get loadedMatches(): MatchData[] {
    const matchIds = this.user.matches.getValue();
    const data = this.user.matchData.getValue();
    return matchIds.map(id => data[id]).filter(m => m != null);
  }

  public getPlayerStats(match: MatchData): PlayerStats | undefined {
    const steamId = this.user.getUser()?.id;
    if (!steamId) return undefined;
    return match.players[steamId];
  }

  public getMatchOutcome(match: MatchData): 'Victory' | 'Defeat' | 'Draw' {
    const steamId = this.user.getUser()?.id;
    if (!steamId || match.winner == null) return 'Draw';
    const player = match.players[steamId];
    if (!player) return 'Draw';

    if (player.team.score > match.rounds.length / 2) return 'Victory';
    return 'Defeat';
  }

  public getScoreDisplay(match: MatchData): string {
    const steamId = this.user.getUser()?.id;
    const player = steamId ? match.players[steamId] : null;
    if (!player) return `${match.teamA.score} : ${match.teamB.score}`;
    
    const isTeamA = player.team.name === match.teamA.name;
    const myScore = player.team.score;
    const otherScore = isTeamA ? match.teamB.score : match.teamA.score;
    return `${myScore} : ${otherScore}`;
  }

  public getMatchDate(dateStr: string): string {
    return moment(dateStr).format('D. M. YYYY');
  }

  public getMatchTime(dateStr: string): string {
    return moment(dateStr).format('H:mm:ss');
  }

  public ratingToPercent(rating: number): number {
    const percent = 21.16 * rating * rating + 26.19 * rating - 6.72;
    return Math.max(0, Math.min(100, percent));
  }

  public ratingToColor(rating: number): string {
    const ratingPercent = this.ratingToPercent(rating);
    let color = "rgb(247, 52, 75)";
    if (ratingPercent >= 88) color = "rgb(151, 144, 234)";
    else if (ratingPercent >= 60) color = "rgb(122, 241, 155)";
    else if (ratingPercent >= 40) color = "rgb(197, 239, 128)";
    else if (ratingPercent >= 20) color = "rgb(244, 179, 82)";
    return color;
  }
}
