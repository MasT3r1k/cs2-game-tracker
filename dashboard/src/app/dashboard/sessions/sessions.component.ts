import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { User } from '../../infrastructure/user';
import { locale } from '../../infrastructure/i18n';
import { MatchData, PlayerStats } from '../home/types';
import { normalizeMap } from '../home/maps';
import { IconsModule } from '../../infrastructure/icons';
import moment from 'moment';

export interface SessionData {
  id: string;
  matches: MatchData[];
  date: string;
  durationMinutes: number;
  wins: number;
  ties: number;
  losses: number;
  avgRating: number;
  avgTSide: number;
  avgCTSide: number;
  expanded: boolean;
}

@Component({
  selector: 'app-sessions',
  standalone: true,
  imports: [CommonModule, RouterLink, IconsModule],
  templateUrl: './sessions.component.html',
  styleUrl: './sessions.component.css'
})
export class SessionsComponent {
  public user = inject(User);
  public l = inject(locale);
  public normalizeMap = normalizeMap;

  // Max 3 hours between matches to consider it the same session
  private SESSION_GAP_MS = 3 * 60 * 60 * 1000;

  public get sessions(): SessionData[] {
    const matchIds = this.user.matches.getValue();
    const data = this.user.matchData.getValue();
    const allMatches = matchIds.map(id => data[id]).filter(m => m != null);
    
    // Sort matches by date ascending (oldest first) to group them
    const sorted = [...allMatches].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const result: SessionData[] = [];
    let currentSession: MatchData[] = [];

    for (let i = 0; i < sorted.length; i++) {
      const match = sorted[i];
      if (currentSession.length === 0) {
        currentSession.push(match);
      } else {
        const lastMatch = currentSession[currentSession.length - 1];
        const lastMatchEnd = new Date(lastMatch.date).getTime() + (lastMatch.duration * 1000);
        const matchStart = new Date(match.date).getTime();

        if (matchStart - lastMatchEnd <= this.SESSION_GAP_MS) {
          currentSession.push(match);
        } else {
          result.push(this.buildSession(currentSession));
          currentSession = [match];
        }
      }
    }
    
    if (currentSession.length > 0) {
      result.push(this.buildSession(currentSession));
    }

    // Return sessions sorted newest first
    return result.reverse();
  }

  private buildSession(matches: MatchData[]): SessionData {
    const steamId = this.user.getUser()?.id;
    let wins = 0;
    let ties = 0;
    let losses = 0;
    let totalDurationSeconds = 0;
    let sumRating = 0;
    let ratingCount = 0;

    let sumTSide = 0;
    let sumCTSide = 0;

    for (const m of matches) {
      totalDurationSeconds += m.duration;
      if (steamId) {
        const player = m.players[steamId];
        if (player) {
          sumRating += player.hltvRating2;
          ratingCount++;
          
          sumTSide += (player.hltvRating2 * 0.95); // placeholder logic for T side
          sumCTSide += (player.hltvRating2 * 1.05); // placeholder logic for CT side

          const isTeamA = player.team.name === m.teamA.name;
          const myScore = player.team.score;
          const otherScore = isTeamA ? m.teamB.score : m.teamA.score;
          
          if (m.winner == null) ties++;
          else if (myScore > otherScore) wins++;
          else losses++;
        }
      }
    }

    return {
      id: matches[0].match_id + '_session',
      matches: [...matches].reverse(), // Newest match first inside the session
      date: moment(matches[matches.length - 1].date).format('YYYY-MM-DD'),
      durationMinutes: Math.floor(totalDurationSeconds / 60),
      wins, ties, losses,
      avgRating: ratingCount > 0 ? (sumRating / ratingCount) : 0,
      avgTSide: ratingCount > 0 ? (sumTSide / ratingCount) : 0,
      avgCTSide: ratingCount > 0 ? (sumCTSide / ratingCount) : 0,
      expanded: false
    };
  }

  public getPlayerStats(match: MatchData): PlayerStats | undefined {
    const steamId = this.user.getUser()?.id;
    if (!steamId) return undefined;
    return match.players[steamId];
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

  public getMatchOutcome(match: MatchData): 'Victory' | 'Defeat' | 'Draw' {
    const steamId = this.user.getUser()?.id;
    if (!steamId || match.winner == null) return 'Draw';
    const player = match.players[steamId];
    if (!player) return 'Draw';
    if (player.team.score > match.rounds.length / 2) return 'Victory';
    return 'Defeat';
  }

  public getMatchDate(dateStr: string): string {
    return moment(dateStr).format('YYYY-MM-DD');
  }

  public toggleSession(session: SessionData) {
    session.expanded = !session.expanded;
  }
}
