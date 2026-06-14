import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { IconsModule } from '../../infrastructure/icons';
import { User } from '../../infrastructure/user';
import { ActivatedRoute } from '@angular/router';
import { AppConfig } from '../../infrastructure/config';
import { DropdownComponent, DropdownOption } from '../../components/dropdown/dropdown';

import { locale } from '../../infrastructure/i18n';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, IconsModule, FormsModule, DropdownComponent],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.css'
})
export class SettingsComponent implements OnInit {
  public l = inject(locale);
  public user = inject(User);
  private http = inject(HttpClient);
  public activeTab: 'profile' | 'connections' | 'preferences' = 'profile';

  public authCode: string = '';
  public shareCode: string = '';
  public isSaving = false;
  public isSyncing = false;
  public saveMessage = '';
  public streamerMode: boolean = false;
  public selectedLanguage: string = 'English';
  public languageOptions: DropdownOption[] = [];

  constructor(private route: ActivatedRoute) {}

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      if (params['tab'] && ['profile', 'connections', 'preferences'].includes(params['tab'])) {
        this.activeTab = params['tab'] as any;
      }
    });

    const userData = this.user.getUser();
    if (userData) {
      this.authCode = userData.matchHistoryAuthCode || '';
      this.shareCode = userData.lastMatchShareCode || '';
      this.streamerMode = userData.streamerMode || false;
    }

    this.l.getSelectedLanguage().subscribe(lang => {
      if (lang) {
        this.selectedLanguage = lang;
      }
    });

    // Populate language options dynamically
    this.languageOptions = this.l.languages.map(lang => ({
      label: lang.name,
      value: lang.name
    }));
  }

  onLanguageChange(newLang: string) {
    this.selectedLanguage = newLang;
    this.l.setLanguage(newLang);
  }

  setTab(tab: 'profile' | 'connections' | 'preferences') {
    this.activeTab = tab;
  }

  saveTrackingSettings() {
    this.isSaving = true;
    this.saveMessage = '';
    
    this.http.post(`${AppConfig.API_URL}/api/settings/tracking`, {
      authCode: this.authCode,
      shareCode: this.shareCode
    }, { withCredentials: true }).subscribe({
      next: () => {
        this.isSaving = false;
        this.saveMessage = this.l.s('settings.connections.save_success');
        setTimeout(() => this.saveMessage = '', 3000);
      },
      error: (err) => {
        this.isSaving = false;
        this.saveMessage = this.l.s('settings.connections.save_error');
        console.error(err);
      }
    });
  }

  syncMatchesNow() {
    this.isSyncing = true;
    this.saveMessage = '';

    this.http.post(`${AppConfig.API_URL}/api/sync-matches`, {}, { withCredentials: true }).subscribe({
      next: () => {
        this.isSyncing = false;
        this.saveMessage = this.l.s('settings.connections.sync_success');
        setTimeout(() => this.saveMessage = '', 4000);
      },
      error: (err) => {
        this.isSyncing = false;
        this.saveMessage = err.error?.error || this.l.s('settings.connections.sync_error');
        console.error(err);
      }
    });
  }

  toggleStreamerMode() {
    this.streamerMode = !this.streamerMode;
    this.http.post(`${AppConfig.API_URL}/api/settings/streamer-mode`, {
      streamerMode: this.streamerMode
    }, { withCredentials: true }).subscribe({
      next: () => {
        const u = this.user.getUser();
        if (u) {
            u.streamerMode = this.streamerMode;
        }
      },
      error: (err) => {
        this.streamerMode = !this.streamerMode; // revert on failure
        console.error(err);
      }
    });
  }
}
