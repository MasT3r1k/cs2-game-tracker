import { Component, inject, OnInit } from '@angular/core';
import { User } from '../infrastructure/user';
import { IconsModule } from '../infrastructure/icons';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AppConfig } from '../infrastructure/config';
import { MatchesAPI } from '../infrastructure/user';
import { NgClass, NgOptimizedImage, NgIf } from '@angular/common';
import { locale } from '../infrastructure/i18n';
import { Modal } from '../infrastructure/modal';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { FormInputComponent } from '../components/form-input/form-input.component';
import { BehaviorSubject, Subscription } from 'rxjs';
import { formatNumber } from '../infrastructure/utils/format_number';
import { matchTokenCheck } from '../infrastructure/utils/check_match_token';
import { authCodeCheck } from '../infrastructure/utils/check_auth_code';
import { ManualComponent } from './manual/manual.component';
import { ReplaySettings, ReplaySettingsState } from '../infrastructure/replay-settings';

@Component({
  standalone: true,
  imports: [IconsModule, RouterLink, RouterLinkActive, RouterOutlet, NgClass, NgIf, FormsModule, ReactiveFormsModule, FormInputComponent, NgOptimizedImage, ManualComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {
  private http = inject(HttpClient);
  public modal = inject(Modal);
  public notificationCount = 5;
  public user = inject(User);
  public l = inject(locale);
  public replaySettingsService = inject(ReplaySettings);

  public match_token = '';
  public auth_code = '';

  public isNotificationDropdownOpen = false;
  public isUserDropdownOpen = false;
  public upgradeBilling: 'monthly' | 'yearly' = 'monthly';
  private listeners: Subscription[] = [];
  
  public tempReplaySettings: ReplaySettingsState = {
    vfx: true,
    playerNickname: true,
    roundAutoSwitch: true,
    hearingRadius: false,
    chickens: false
  };

  public toggleNotificationDropdown(event: Event) {
    event.stopPropagation();
    this.isNotificationDropdownOpen = !this.isNotificationDropdownOpen;
    this.isUserDropdownOpen = false;
  }

  public toggleUserDropdown(event: Event) {
    event.stopPropagation();
    this.isUserDropdownOpen = !this.isUserDropdownOpen;
    this.isNotificationDropdownOpen = false;
  }

  public closeDropdowns() {
    this.isNotificationDropdownOpen = false;
    this.isUserDropdownOpen = false;
  }

  public match_token_validate(value: string, setError?: (err: string) => void): void {
    // Check if the value is empty
    if (!value || value == "____-_____-_____-_____-_____-_____") {
      if (setError) setError('forms.required');
      return;
    }

    if (matchTokenCheck(value) == false) {
      if (setError) setError('forms.invalid_match_token');
      return;
    }

    if (setError) setError('');
  }

  public auth_code_validate(value: string, setError?: (err: string) => void): void {
    // Check if the value is empty
    if (!value || value == "____-_____-____") {
      if (setError) setError('forms.required');
      return;
    }

    if (authCodeCheck(value) == false) {
      if (setError) setError('forms.invalid_auth_code');
      return;
    }

    if (setError) setError('');
  }

  public getMatchmakingFormValues(): { auth_code: string, match_token: string } {
    const auth_code_element = document.querySelector("input#auth_code") as HTMLInputElement;
    const match_token_element = document.querySelector("input#match_token") as HTMLInputElement
    if (!auth_code_element || !match_token_element) {
      console.error('Form elements not found');
      return { auth_code: '', match_token: '' };
    }
    const auth_code = auth_code_element.value.trim();
    const match_token = match_token_element.value.trim();
    return { auth_code, match_token };
  }

  public validateMatchmakingForm(): boolean {
    const {auth_code, match_token} = this.getMatchmakingFormValues();

    if (!auth_code || !match_token) {
      return false
    }

    let isValid = true;

    if (!authCodeCheck(auth_code))     { isValid = false }
    if (!matchTokenCheck(match_token)) { isValid = false }

    return isValid;
  }
  ngOnInit(): void {
    this.listeners.push(
      this.modal.modal.subscribe(m => {
        if (m.includes('match_settings')) {
          this.tempReplaySettings = { ...this.replaySettingsService.getSettingsValue() };
        }
      })
    );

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

  public getLimit(type: string): string {
    const limits = this.user.getUser()?.rank.limits;
    if (!limits || !limits[type]) {
      return this.l.s('autoupload.limits.not_available');
    }

    if (limits[type].limit_count === -1) {
      return this.l.s('autoupload.limits.infinite');
    }

    return this.l.s('autoupload.limits.limit')
      .replaceAll('%limit%', formatNumber(limits[type].limit_count))
      .replaceAll('%limit_time%', limits[type].limit_period_time.toString())
      .replaceAll('%limit_type%', this.l.s('autoupload.limits.types.' + limits[type].limit_period_type));
  }

  public getLocalizedFeatures(plan: string): string[] {
    const raw = this.l.s(`modals.account_upgrade.plans.${plan}.features`);
    if (Array.isArray(raw)) return raw as unknown as string[];
    // i18n returns the raw array-node; walk it manually if s() doesn't handle arrays
    const locale = (this.l as any).locale?.getValue?.() ?? {};
    try {
      const features = locale?.modals?.account_upgrade?.plans?.[plan]?.features;
      if (Array.isArray(features)) return features;
    } catch { /* empty */ }
    return [];
  }

  public activateMatchmakingAnalyze(): void {
    const {auth_code, match_token} = this.getMatchmakingFormValues();

    this.http.post(
      AppConfig.API_URL + '/api/activate_analyze/matchmaking',
      {
        matchToken: match_token,
        authCode: auth_code
      }, {
        withCredentials: true
      })

    console.log('Activating Matchmaking Analyze with:', { auth_code, match_token, is_valid: this.validateMatchmakingForm() });
  }

  public openSettingsModal(): void {
    this.tempReplaySettings = { ...this.replaySettingsService.getSettingsValue() };
    this.modal.openModal('match_settings');
  }

  public saveSettingsModal(): void {
    this.replaySettingsService.updateSettings(this.tempReplaySettings);
    this.modal.closeModal('match_settings');
  }

  ngOnDestroy(): void {
    this.listeners.forEach(l => l.unsubscribe());
  }
}
