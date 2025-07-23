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

@Component({
    imports: [IconsModule, RouterLink, RouterLinkActive, RouterOutlet, NgClass],
    templateUrl: './dashboard.component.html',
    styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {

  private http = inject(HttpClient);
  public modal = inject(Modal);
  public notificationCount = 5;
  public user = inject(User);
  public l = inject(locale);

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
