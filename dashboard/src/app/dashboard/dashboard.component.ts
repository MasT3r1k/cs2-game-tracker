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

  public match_token_validate(value: string, setError?: (err: string) => void): void {
    console.log(value);
    if (!value) {
      if (setError) setError('forms.required');
      return;
    }

    if (value == "____-_____-_____-_____-_____-_____") { // Empty
      if (setError) setError('forms.required');
      return;
    }

    if (value.length !== 34
      || !/^[0-9a-zA-Z-]+$/.test(value)
      || value.split('-').length !== 6
      || !value.toLowerCase().startsWith('csgo')) {
      if (setError) setError('forms.invalid_match_token');
      return;
    }

    if (setError) setError('');
  }

  public auth_code_validate(value: string, setError?: (err: string) => void): void {
    console.log(value);
    if (!value) {
      if (setError) setError('forms.required');
      return;
    }

    if (value == "____-_____-____") { // Empty
      if (setError) setError('forms.required');
      return;
    }

    if (value.length !== 15
      || !/^[0-9a-zA-Z-]+$/.test(value)
      || value.split('-').length !== 3) {
      if (setError) setError('forms.invalid_auth_code');
      return;
    }

    if (setError) setError('');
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
