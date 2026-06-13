import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { IconsModule } from '../../infrastructure/icons';
import { User } from '../../infrastructure/user';
import { ActivatedRoute } from '@angular/router';
import { AppConfig } from '../../infrastructure/config';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, IconsModule, FormsModule],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.css'
})
export class SettingsComponent implements OnInit {
  public user = inject(User);
  private http = inject(HttpClient);
  public activeTab: 'profile' | 'connections' | 'preferences' = 'profile';

  public authCode: string = '';
  public shareCode: string = '';
  public isSaving = false;
  public isSyncing = false;
  public saveMessage = '';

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
    }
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
        this.saveMessage = 'Settings saved successfully!';
        setTimeout(() => this.saveMessage = '', 3000);
      },
      error: (err) => {
        this.isSaving = false;
        this.saveMessage = 'Failed to save settings.';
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
        this.saveMessage = 'Sync triggered! Matches will appear soon.';
        setTimeout(() => this.saveMessage = '', 4000);
      },
      error: (err) => {
        this.isSyncing = false;
        this.saveMessage = err.error?.error || 'Failed to trigger sync.';
        console.error(err);
      }
    });
  }
}
