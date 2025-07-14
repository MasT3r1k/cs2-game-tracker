import { Component, inject, OnInit } from '@angular/core';
import { IconsModule } from '../../../infrastructure/icons';
import { User } from '../../../infrastructure/user';
import { NgStyle } from '@angular/common';

@Component({
  imports: [IconsModule, NgStyle],
  templateUrl: './scoreboard.component.html',
  styleUrl: './scoreboard.component.css'
})
export class ScoreboardComponent implements OnInit {
  public user = inject(User);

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

  ngOnInit(): void {
  }
}
