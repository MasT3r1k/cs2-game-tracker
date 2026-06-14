import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { AppConfig } from "../config";
import { UserAPI, MatchesAPI } from "./index.d";
import { BehaviorSubject, Observable } from "rxjs";
import { Router } from "@angular/router";
import { MatchData, PlayerStats, MatchPlayersSort } from "../../dashboard/home/types";
import { Title } from '@angular/platform-browser';
export type { UserAPI, MatchesAPI }

export enum playerColors {
    "Grey",
    "Yellow",
    "Purple",
    "Green",
    "Blue",
    "Orange"
}

@Injectable()
export class User {
    private user: UserAPI | null = null;
    public matches = new BehaviorSubject<string[]>([]);
    public matchData = new BehaviorSubject<Record<string, MatchData>>({});
    public match_id: string | null = null;
    public appName: string = 'TRACKER.NAPICU.EU';
    private http = inject(HttpClient);
    private router = inject(Router);
    private titleService = inject(Title);
    private authState$ = new BehaviorSubject<boolean | 'offline' | null>(null);

    constructor() {

        if (this.user == null) this.loadUser();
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

    public getPlayerBySteamId(steamId: string, matchId: string = this.match_id!): PlayerStats {
        return this.matchData.getValue()[matchId].players[steamId];
    }

    public getPlayerFromMatch(match_id: string, steam_id: string): PlayerStats | undefined {
        const match_data = Object.values(this.matchData.getValue()).filter((match) => match.match_id == match_id);
        if (match_data.length === 0) return undefined;
        return Object.values(match_data[0].players).filter((player) => player.steam_id == steam_id)[0];
    }

    public getPlayersOfMatch(
        match_id: string,
        team: string,
        sort: MatchPlayersSort = [null, 'desc']
    ): PlayerStats[] {
        const match_data = Object.values(this.matchData.getValue()).find(match => match.match_id === match_id);
        if (!match_data) return [];

        let players = Object.values(match_data.players).filter(player => player.team.letter === team);

        const [sortBy, direction] = sort;

        if (sortBy != null) {
            const multiplier = direction === 'asc' ? 1 : -1;

            players.sort((a, b) => {
                switch (sortBy) {
                    case 'kills':
                        return (a.killCount - b.killCount) * multiplier;
                    case 'deaths':
                        return (a.deathCount - b.deathCount) * multiplier;
                    case 'assists':
                        return (a.assistCount - b.assistCount) * multiplier;
                    case 'headshots':
                        return (a.headshotCount - b.headshotCount) * multiplier;
                    case 'damage':
                        return (a.healthDamage - b.healthDamage) * multiplier;
                    case 'adr':
                        return (a.averageDamagePerRound - b.averageDamagePerRound) * multiplier;
                    case 'delta':
                        return ((a.averageDamagePerRound - a.averageTakenDamagePerRound) - (b.averageDamagePerRound - b.averageTakenDamagePerRound)) * multiplier;
                    case 'hltv':
                        return (a.hltvRating2 - b.hltvRating2) * multiplier;
                    case 'kast':
                        return (a.kast - b.kast) * multiplier;
                    case 'fkills':
                        return (a.firstKillCount - b.firstKillCount) * multiplier;
                    case 'fdeaths':
                        return (a.firstDeathCount - b.firstDeathCount) * multiplier;
                    case 'tkills':
                        return (a.tradeKillCount - b.tradeKillCount) * multiplier;
                    case 'leetify':
                        return (((a.hltvRating2 - 1.0) * 20) - ((b.hltvRating2 - 1.0) * 20)) * multiplier;
                    case 'personal':
                        return (((a.hltvRating - 1.0) * 20) - ((b.hltvRating - 1.0) * 20)) * multiplier;
                    case 'kd':
                        const aKD = a.killCount / Math.max(1, a.deathCount);
                        const bKD = b.killCount / Math.max(1, b.deathCount);
                        return (aKD - bKD) * multiplier;
                    case 'aimRating':
                        return (Math.round(a.headshotPercent * 100) - Math.round(b.headshotPercent * 100)) * multiplier;
                    case 'utilityRating':
                        return (Math.min(100, Math.round(a.utilityDamagePerRound * 10)) - Math.min(100, Math.round(b.utilityDamagePerRound * 10))) * multiplier;

                    default:
                        return 0;
                }
            });
        }

        return players;
    }

    public loadMatch(match_id: string): void {
        this.http.get<MatchData>(`${AppConfig.API_URL}/api/match/${match_id}`, { withCredentials: true })
        .subscribe((data) => {
            const _matchData = this.matchData.getValue();
            console.log(data)
            _matchData[data.match_id] = data;
            this.matchData.next(_matchData);
        });
    }

    public loadUser() {
        this.http.get<{user: UserAPI, app: { name: string }}>(AppConfig.API_URL + '/api/account', { withCredentials: true }).subscribe((data) => {
            if (data.app) {
                this.appName = data.app.name;
                this.titleService.setTitle(this.appName);
            }
            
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
    
    public getAvatarUrl(avatar: string | null = null): string {
        if (!this.user) return '';
        if (!avatar) avatar = this.user.avatar;
        if (this.user.streamerMode && this.user.avatar != avatar) {
            return '/assets/zO6mLhFn98YOV8y7TXzFl06C.jpg';
        }
        // Předpokládáme, že uživatel má avatar URL
        return `https://avatars.steamstatic.com/${avatar}.jpg`;
    }

    public getPlayerName(player: PlayerStats): string {
        if (this.getUser()?.id == player.steam_id) return this.getUser()?.displayName ?? player.name;
        if (!this.getUser()?.streamerMode && player.name) return player.name;
        return playerColors[player.color]; 
    }

    public isLoggedIn() {
        return !!this.user;
    }

    public logout(): void {
        this.http.get(AppConfig.API_URL + '/api/logout', { withCredentials: true }).subscribe(() => {
            this.router.navigate(['/']);
            this.user = null;
            this.setAuthState(false);
        }, (err) => {
            console.error('Chyba při odhlašování:', err);
        });
    }
}