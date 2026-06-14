import { Component, inject, OnInit } from '@angular/core';
import { User } from '../../../infrastructure/user';
import { CommonModule } from '@angular/common';
import { Round } from '../../home/types';

@Component({
  selector: 'app-rounds',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './rounds.component.html',
  styleUrl: './rounds.component.css'
})
export class RoundsComponent implements OnInit {
  public user = inject(User);
  public rounds: Round[] = [];

  ngOnInit() {
    const match = this.user.getLastMatch() as any;
    if (match && match.rounds) {
      this.rounds = match.rounds;
    }
  }

  getReasonText(reason: number): string {
    switch(reason) {
      case 1: return 'Target Saved (Time)';
      case 7: return 'Bomb Defused';
      case 8: return 'Terrorists Eliminated';
      case 9: return 'CTs Eliminated';
      case 12: return 'Bomb Exploded';
      default: return `Reason #${reason}`;
    }
  }
}
