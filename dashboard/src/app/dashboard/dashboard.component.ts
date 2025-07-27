import { Component, inject, OnInit } from '@angular/core';
import { User } from '../infrastructure/user';
import { IconsModule } from '../infrastructure/icons';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AppConfig } from '../infrastructure/config';
import { MatchesAPI } from '../infrastructure/user';
import { NgClass, NgOptimizedImage } from '@angular/common';
import { locale } from '../infrastructure/i18n';
import { Modal } from '../infrastructure/modal';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { FormInputComponent } from '../components/form-input/form-input.component';

@Component({
  standalone: true,
  imports: [IconsModule, RouterLink, RouterLinkActive, RouterOutlet, NgClass, FormsModule, ReactiveFormsModule, FormInputComponent, NgOptimizedImage],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {

  private http = inject(HttpClient);
  public modal = inject(Modal);
  public notificationCount = 5;
  public user = inject(User);
  public l = inject(locale);

  public match_token_error = '';
  public auth_code_error = '';

  public match_token_validate(value: string): void {
    if (value == "") {
      this.match_token_error = 'forms.required';
      return;
    }
    const match_token = `${value.slice(0,4)}-${value.slice(4,9)}-${value.slice(9,14)}-${value.slice(14,19)}-${value.slice(19,24)}-${value.slice(24,29)}`
    console.log(match_token);
  }

  public auth_code_validate(value: string): void {
    console.log(value);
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
