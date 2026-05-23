import { Component, inject } from '@angular/core';
import { locale } from '../../infrastructure/i18n';
import { User } from '../../infrastructure/user';
import { MatchData, PlayerStats } from '../../dashboard/home/types';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './matches.component.html',
  styleUrl: './matches.component.css'
})
export class MatchesComponent {
  public l = inject(locale);
  public user = inject(User);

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

  public getMatchOutcome(match: MatchData): 'Win' | 'Loss' | 'Tie' {
    const steamId = this.user.getUser()?.id;
    if (!steamId) return 'Tie';
    const player = match.players[steamId];
    if (!player) return 'Tie';

    const myTeamScore = player.team.score;
    const isTeamA = player.team.name === match.teamA.name;
    const otherTeamScore = isTeamA ? match.teamB.score : match.teamA.score;

    if (myTeamScore > otherTeamScore) return 'Win';
    if (myTeamScore < otherTeamScore) return 'Loss';
    return 'Tie';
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

  public getFormattedDate(dateStr: string): string {
    return new Date(dateStr).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}
