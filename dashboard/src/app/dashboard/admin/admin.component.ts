import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { AppConfig } from '../../infrastructure/config';
import { User } from '../../infrastructure/user';
import { IconsModule } from '../../infrastructure/icons';

interface AdminUser {
  steam_id: string;
  username: string;
  state: number;
  match_history_auth_code: string | null;
  last_match_sharecode: string | null;
  role: string;
  premium_type: string | null;
}

interface QueuedMatch {
  matchId: string;
  shareCode: string;
  type: string;
  date: string;
  url?: string;
}

import { locale } from '../../infrastructure/i18n';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, IconsModule],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.css'
})
export class AdminComponent implements OnInit {
  public l = inject(locale);
  private http = inject(HttpClient);
  public activeTab: 'users' | 'queue' = 'users';

  public users: AdminUser[] = [];
  public queue: QueuedMatch[] = [];
  public isLoading = true;
  public error = '';

  ngOnInit() {
    this.loadUsers();
  }

  setTab(tab: 'users' | 'queue') {
    this.activeTab = tab;
    if (tab === 'users') {
      this.loadUsers();
    } else {
      this.loadQueue();
    }
  }

  loadUsers() {
    this.isLoading = true;
    this.error = '';
    this.http.get<{users: AdminUser[]}>(`${AppConfig.API_URL}/api/admin/users`, { withCredentials: true }).subscribe({
      next: (res) => {
        this.users = res.users;
        this.isLoading = false;
      },
      error: (err) => {
        console.error(err);
        this.error = 'Failed to load users';
        this.isLoading = false;
      }
    });
  }

  loadQueue() {
    this.isLoading = true;
    this.error = '';
    this.http.get<{queue: QueuedMatch[]}>(`${AppConfig.API_URL}/api/admin/queue`, { withCredentials: true }).subscribe({
      next: (res) => {
        this.queue = res.queue;
        this.isLoading = false;
      },
      error: (err) => {
        console.error(err);
        this.error = 'Failed to load queue';
        this.isLoading = false;
      }
    });
  }
}
