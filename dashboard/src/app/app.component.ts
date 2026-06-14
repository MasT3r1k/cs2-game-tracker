import { Component, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { WebsocketService } from './infrastructure/websocket.service';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'app-root',
    imports: [RouterOutlet, CommonModule],
    templateUrl: './app.component.html',
    styleUrl: './app.component.css'
})
export class AppComponent implements OnInit {
  title = 'dashboard';
  toasts: string[] = [];

  constructor(private wsService: WebsocketService) {}

  ngOnInit() {
    this.wsService.on('new_match_imported', (data: any) => {
      this.showToast(`Zápas (${data.type}) zrovna dohrál a je připravený!`);
    });
  }

  showToast(msg: string) {
    this.toasts.push(msg);
    setTimeout(() => {
      this.toasts.shift();
    }, 7000); // 7s zobrazení
  }
}
