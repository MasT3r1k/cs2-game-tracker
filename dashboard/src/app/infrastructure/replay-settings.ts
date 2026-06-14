import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface ReplaySettingsState {
  vfx: boolean;
  playerNickname: boolean;
  roundAutoSwitch: boolean;
  hearingRadius: boolean;
  chickens: boolean;
}

const DEFAULT_SETTINGS: ReplaySettingsState = {
  vfx: true,
  playerNickname: true,
  roundAutoSwitch: true,
  hearingRadius: false,
  chickens: false
};

@Injectable({
  providedIn: 'root'
})
export class ReplaySettings {
  private state = new BehaviorSubject<ReplaySettingsState>(DEFAULT_SETTINGS);

  constructor() {
    this.load();
  }

  public getSettings() {
    return this.state.asObservable();
  }

  public getSettingsValue() {
    return this.state.getValue();
  }

  public updateSettings(newSettings: Partial<ReplaySettingsState>) {
    const current = this.state.getValue();
    const updated = { ...current, ...newSettings };
    this.state.next(updated);
    this.save(updated);
  }

  private save(settings: ReplaySettingsState) {
    try {
      localStorage.setItem('replay_settings', JSON.stringify(settings));
    } catch (e) {
      console.error('Failed to save replay settings', e);
    }
  }

  private load() {
    try {
      const stored = localStorage.getItem('replay_settings');
      if (stored) {
        const parsed = JSON.parse(stored);
        this.state.next({ ...DEFAULT_SETTINGS, ...parsed });
      }
    } catch (e) {
      console.error('Failed to load replay settings', e);
    }
  }
}
