import { Component, inject, OnInit } from '@angular/core';
import { User } from '../infrastructure/user';
import { IconsModule } from '../infrastructure/icons';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AppConfig } from '../infrastructure/config';
import { MatchesAPI } from '../infrastructure/user';
import { NgClass } from '@angular/common';
import { locale } from '../infrastructure/i18n';
import { Modal } from '../infrastructure/modal';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';

@Component({
  standalone: true,
  imports: [IconsModule, RouterLink, RouterLinkActive, RouterOutlet, NgClass, FormsModule, ReactiveFormsModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {

  private http = inject(HttpClient);
  public modal = inject(Modal);
  public notificationCount = 5;
  public user = inject(User);
  public l = inject(locale);

  public match_token = '';
  private match_token_length = 29;

  public focusInMatchToken(event: FocusEvent): void {
    if (this.match_token == "") {
      // Formatting match token in input
      const cleanToken = this.match_token.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24);
      const paddedToken = cleanToken.padEnd(this.match_token_length, '_');
      const formatted = `${paddedToken.slice(0,4)}-${paddedToken.slice(4,9)}-${paddedToken.slice(9,14)}-${paddedToken.slice(14,19)}-${paddedToken.slice(19,24)}-${paddedToken.slice(24,29)}`;

      // Zápis do inputu
      const input = event.target as HTMLInputElement;
      input.value = formatted;

      // Výpočet pozice kurzoru
      let nextCursor = this.match_token.length;
      if (this.match_token.length >= 4) nextCursor++;
      if (this.match_token.length >= 9) nextCursor++;
      if (this.match_token.length >= 14) nextCursor++;
      if (this.match_token.length >= 19) nextCursor++;
      if (this.match_token.length >= 24) nextCursor++;

      setTimeout(() => {
        input.setSelectionRange(nextCursor, nextCursor);
      });
    }
  }

  public focusOutMatchToken(event: FocusEvent): void {
    if (this.match_token == "") {
      // Zápis do inputu
      const input = event.target as HTMLInputElement;
      input.value = "";
    }
  }

  public eventPasteMatchToken(event: ClipboardEvent): void {
    console.log(event);

    event.preventDefault();

    const input = event.target as HTMLInputElement;

    // Získání vloženého textu
    const pastedText = event.clipboardData?.getData('text') || '';
    
    // Vyčištění a validace
    const cleanToken = pastedText.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, this.match_token_length);
    this.match_token = cleanToken;

    // Doplnění podtržítek a formátování
    const paddedToken = cleanToken.padEnd(this.match_token_length, '_');
    const formatted = `${paddedToken.slice(0,4)}-${paddedToken.slice(4,9)}-${paddedToken.slice(9,14)}-${paddedToken.slice(14,19)}-${paddedToken.slice(19,24)}-${paddedToken.slice(24,29)}`;
    input.value = formatted;

    // Nastavení kurzoru za poslední znak (zohledněno pomlčky)
    let cursorPos = cleanToken.length;
    if (cursorPos >= 4) cursorPos++;
    if (cursorPos >= 9) cursorPos++;
    if (cursorPos >= 14) cursorPos++;
    if (cursorPos >= 19) cursorPos++;
    if (cursorPos >= 24) cursorPos++;
    input.setSelectionRange(cursorPos, cursorPos);
  }

  public eventMatchToken(event: KeyboardEvent): void {
    if (!(event.ctrlKey && event.code == "KeyV")) {
      event.preventDefault();
    }

    // Disabled keys
    const ignoredKeys = ["Alt", "Shift", "Control", "Tab", "Meta", "CapsLock", "Escape"];
    if (ignoredKeys.includes(event.key)) return;

    // If active Control or Meta key ignore them
    if (event.ctrlKey && event.key !== "Backspace" || event.metaKey) return;

    // Add backspace function
    if (event.key === "Backspace") {
      this.match_token = event.ctrlKey ? "" : this.match_token.slice(0, -1);
    } else {
      // Only letter A-Z and numbers 0-9
      const key = event.key.toUpperCase();
      if (!/^[A-Z0-9]$/.test(key)) return;
      if (this.match_token.length >= 29) return;
      this.match_token += key;
    }

    // Formatting match token in input
    const cleanToken = this.match_token.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, this.match_token_length);
    const paddedToken = cleanToken.padEnd(this.match_token_length, '_');
    const formatted = `${paddedToken.slice(0,4)}-${paddedToken.slice(4,9)}-${paddedToken.slice(9,14)}-${paddedToken.slice(14,19)}-${paddedToken.slice(19,24)}-${paddedToken.slice(24,29)}`;

    // Zápis do inputu
    const input = event.target as HTMLInputElement;
    input.value = formatted;

    // Výpočet pozice kurzoru
    let nextCursor = this.match_token.length;
    if (this.match_token.length >= 4) nextCursor++;
    if (this.match_token.length >= 9) nextCursor++;
    if (this.match_token.length >= 14) nextCursor++;
    if (this.match_token.length >= 19) nextCursor++;
    if (this.match_token.length >= 24) nextCursor++;
    input.setSelectionRange(nextCursor, nextCursor);
  }

  ngOnInit(): void {
    this.http.get<MatchesAPI>(AppConfig.API_URL + '/api/matches/', { withCredentials: true })
    .subscribe((data: MatchesAPI) => {
      this.user.addMatches(data.matchIds, data.offset);
    });

    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');

    // Pošli token zpět hlavní stránce
    if (window.opener) {
      window.opener.postMessage({ type: 'LOGIN_SUCCESS', token }, window.origin);
      window.close(); // Zavře popup
    }
  }

}
