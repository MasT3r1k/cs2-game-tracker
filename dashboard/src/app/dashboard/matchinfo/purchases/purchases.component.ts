import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { User } from '../../../infrastructure/user';
import { locale } from '../../../infrastructure/i18n';

@Component({
  selector: 'app-purchases',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './purchases.component.html',
  styleUrl: './purchases.component.css'
})
export class PurchasesComponent {
  public user = inject(User);
  public l = inject(locale);

  get PurchasesByRound() {
    const match: any = this.user.getLastMatch();
    if (!match || !match.playersBuy) return [];

    const grouped: { [round: number]: any[] } = {};
    
    match.playersBuy.forEach((buy: any) => {
      if (!grouped[buy.roundNumber]) {
        grouped[buy.roundNumber] = [];
      }
      grouped[buy.roundNumber].push(buy);
    });

    return Object.keys(grouped).map(round => ({
      round: parseInt(round),
      buys: grouped[parseInt(round)]
    })).sort((a, b) => a.round - b.round);
  }
}
