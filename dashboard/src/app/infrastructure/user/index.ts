import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { AppConfig } from "../config";
import { UserAPI, MatchesAPI } from "./index.d";
import { BehaviorSubject, Observable } from "rxjs";
import { Router } from "@angular/router";
import { MatchData, PlayerStats } from "../../dashboard/home/types";
export type { UserAPI, MatchesAPI }

@Injectable()
export class User {
    private user: UserAPI | null = null;
    public matches = new BehaviorSubject<string[]>([]);
    public matchData = new BehaviorSubject<Record<string, MatchData>>({});
    public match_id: string | null = null;
    private http = inject(HttpClient);
    private router = inject(Router);
    private authState$ = new BehaviorSubject<boolean | 'offline' | null>(null);

    constructor() {
        this.loadUser();
        this.matches.subscribe((matches) => {
            const _matchData = this.matchData.getValue();
            matches.forEach((match_id) => {
                if (!Object.keys(_matchData).includes(match_id)) {
                    this.loadMatch(match_id);
                }
            })
        });
    }
    
    public addMatches(matches: string[], offset: number): void {
        let match = this.matches.getValue();
        for (let i = 0; i < matches.length; i++) {
            match[offset + i] = matches[i];
        }
        this.matches.next(match);
    }

    public getLastMatch(): MatchData {
        const matches = this.matches.getValue();
        const matchData = this.matchData.getValue();
        return matchData[matches[0]];
    }

    public getPlayerFromMatch(match_id: string, steam_id: string): PlayerStats | undefined {
        const match_data = Object.values(this.matchData.getValue()).filter((match) => match.match_id == match_id);
        if (match_data.length === 0) return undefined;
        return Object.values(match_data[0].players).filter((player) => player.steam_id == steam_id)[0];
    }

    public getPlayersOfMatch(match_id: string, team: string): PlayerStats[] {
        const match_data = Object.values(this.matchData.getValue()).filter((match) => match.match_id == match_id);
        if (!match_data.length) return [];
        return Object.values(match_data[0].players).filter((player) => player.team.letter == team);
    }

    public loadMatch(match_id: string): void {
        this.http.get<MatchData>(`${AppConfig.API_URL}/api/match/${match_id}`, { withCredentials: true })
        .subscribe((data) => {
            const _matchData = this.matchData.getValue();
            _matchData[data.match_id] = data;
            this.matchData.next(_matchData);
        });
    }

    public loadUser() {
        this.http.get<{user: UserAPI}>(AppConfig.API_URL + '/account', { withCredentials: true }).subscribe((data: {user: UserAPI}) => {
            if (data.user == null) {
                this.setAuthState(false);
                return;
            }
            this.user = data.user;
            console.log('Uživatel načten:', this.user);
            this.setAuthState(true);
        }, (err) => {
            console.error('Chyba při načítání uživatele:', err);
            // Můžeš zde ošetřit chybu, např. přesměrovat na login
            if (err.status === 401) {
                this.setAuthState(false);
            }
        });
    }

    public setAuthState(state: typeof this.authState$.value): void {
        this.authState$.next(state);
    }
    
    public getAuthState(): Observable<typeof this.authState$.value> {
        return this.authState$.asObservable();
    }

    public getUser(): typeof this.user {
        return this.user;
    }
    
    public getAvatarUrl(): string {
        if (!this.user) return '';
        // Předpokládáme, že uživatel má avatar URL
        return `https://avatars.steamstatic.com/${this.user?.avatar}.jpg`;
    }

    public isLoggedIn() {
        return !!this.user;
    }

    public logout(): void {
        this.http.get(AppConfig.API_URL + '/logout', { withCredentials: true }).subscribe(() => {
            this.router.navigate(['/']);
            this.user = null;
            this.setAuthState(false);
        }, (err) => {
            console.error('Chyba při odhlašování:', err);
        });
    }
}