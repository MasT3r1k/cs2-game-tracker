import { Component, inject, OnInit } from '@angular/core';
import { IconsModule } from '../../../infrastructure/icons';
import { User } from '../../../infrastructure/user';
import { NgClass, NgStyle } from '@angular/common';
import { CSRanks } from '../../home/ranks';
import { MatchData, MatchPlayersSort } from '../../home/types';
import { locale } from '../../../infrastructure/i18n';

@Component({
  imports: [IconsModule, NgStyle, NgClass],
  templateUrl: './scoreboard.component.html',
  styleUrl: './scoreboard.component.css'
})
export class ScoreboardComponent implements OnInit {
  public sort: MatchPlayersSort = ['kills', 'desc'];
  public tab: 'main' | 'aim' = 'main';

  public user = inject(User);
  public l = inject(locale);
  public CSRanks = CSRanks;

  public changeSort(sort: MatchPlayersSort[0]): void {
    if (this.sort[0] == sort) {
      this.sort[1] = this.sort[1] == 'asc' ? 'desc' : 'asc';
      return;
    }

    this.sort = [sort, 'desc'];
  }

  public getSort(sort: MatchPlayersSort[0]): string {
    let sorting: MatchPlayersSort[1] = 'desc';
    if (this.sort[0] == sort) sorting = this.sort[1];
    return sorting == 'desc' ? 'caret-down-filled' : 'caret-up-filled';
  }

  public ratingToPercent(rating: number): number {
    // Kvadratická regrese podle dat
    const percent = 21.16 * rating * rating + 26.19 * rating - 6.72;
    return Math.max(0, Math.min(100, percent)); // oříznutí na 0–100 %
  }

  public getMatchType(match: MatchData, team: string = "A"): string {
    const myScore = team === "A" ? match.teamA.score : match.teamB.score;
    const opponentScore = team === "A" ? match.teamB.score : match.teamA.score;

    if (myScore > opponentScore) return "Victory";
    if (myScore < opponentScore) return "Defeat";
    return "Draw";
  }

  public getKASTColor(kast: number): string {
    let color = "rgb(247, 52, 75)";

    if (kast >= 65) { color = "rgb(245, 232, 120)" }
    if (kast >= 75) { color = "rgb(122, 241, 155)" }
    return color;
  }

  public getMatchTypeColor(match: MatchData, team: string = "A"): string {
    const type = this.getMatchType(match, team);
    let color = "rgb(245, 232, 120)";

    switch(type) {
      case "Win":
        color = "rgb(122, 241, 155)";
        break;
      case "Loss":
        color = "rgb(247, 52, 75)";
        break;
    }
    return color;
  }

  public adrdToColor(delta: number): string {
    let color = "rgb(247, 52, 75)";
    if (delta >= -10) color = "rgb(245, 232, 120)";
    if (delta >= 10) color = "rgb(122, 241, 155)";
    return color;
  }

  public parseDelta(number: number): string {
    if (number > 0) { return `+${number.toFixed(0)}` }
    return number.toFixed(0)
  }

  public adrToColor(adr: number): string {
    let color = "rgb(247, 52, 75)";
    if (adr >= 70) color = "rgb(245, 232, 120)";
    if (adr >= 85) color = "rgb(122, 241, 155)";
    if (adr >= 115) color = "rgb(151, 144, 234)";
    return color;
  }

  public ratingToColor(rating: number): string {
    const ratingPercent = this.ratingToPercent(rating);
    let color = "	rgb(247, 52, 75)";
    switch (true) {
      case ratingPercent >= 85:
        color = "rgb(151, 144, 234)";
        break;
      case ratingPercent >= 60:
        color = "rgb(122, 241, 155)";
        break;
      case ratingPercent >= 40:
        color = "rgb(197, 239, 128)";
        break;
      case ratingPercent >= 20:
        color = "rgb(245, 232, 120)";
        break;
    }
    return color;
  }

  ngOnInit(): void {
  }
}
