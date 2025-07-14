import { HttpClient } from '@angular/common/http';
import { Component, inject, OnInit } from '@angular/core';
import { MatchData, PlayerStats } from './types';
import moment from 'moment';
import { normalizeMap } from './maps';
import { NgStyle } from '@angular/common';
import { CSRanks } from './ranks';
import { RouterLink } from '@angular/router';
import { AppConfig } from '../../infrastructure/config';
import { User } from '../../infrastructure/user';

@Component({
  imports: [NgStyle, RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent implements OnInit {
  normalizeMap = normalizeMap;
  public CSRank = CSRanks;
  public user = inject(User);

  private http = inject(HttpClient);

  ngOnInit(): void {}

  public getPlayerStats(): PlayerStats | undefined {
    const lastMatch = this.user.getLastMatch();
    if (!lastMatch || !this.user.getUser()) return undefined;
    return lastMatch.players[this.user.getUser()!.id];
  }

  public getMatchState(): 'Victory' | 'Draw' | 'Defeat' | null {
    const lastMatch = this.user.getLastMatch();
    if (!lastMatch) return null;

    if (lastMatch.winner == null) return 'Draw';
    if (this.getPlayerStats()!.team.score > lastMatch.rounds.length / 2) return 'Victory';
    else return 'Defeat';
  }

  public getMatchTime(): string {
    const lastMatch = this.user.getLastMatch();
    if (!lastMatch) return '';

    return moment(lastMatch.date).format('H:mm:ss');
  }
  public getMatchDate(): string {
    const lastMatch = this.user.getLastMatch();
    if (!lastMatch) return '';

    return moment(lastMatch.date).format('D. M. YYYY');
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
