import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { User } from '../../../infrastructure/user';
import { locale } from '../../../infrastructure/i18n';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './chat.component.html',
  styleUrl: './chat.component.css'
})
export class ChatComponent {
  public user = inject(User);
  public l = inject(locale);

  getChatMessages() {
    const match: any = this.user.getLastMatch();
    if (!match || !match.chatMessages) return [];
    
    // Sort by tick
    return [...match.chatMessages].sort((a, b) => a.tick - b.tick);
  }
}
