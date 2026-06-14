import { Routes } from '@angular/router';
import { HomeComponent as MainHome } from './main/home/home.component';
import { MainComponent } from './main/main.component';
import { DashboardComponent } from './dashboard/dashboard.component';
import { UserGuard } from './guards/auth.guard';
import { ManualComponent } from './dashboard/manual/manual.component';
import { StatsComponent } from './dashboard/stats/stats.component';
import { AimComponent } from './dashboard/aim/aim.component';
import { MatchesComponent } from './dashboard/matches/matches.component';
import { HomeComponent } from './dashboard/home/home.component';
import { SessionsComponent } from './dashboard/sessions/sessions.component';
import { MatchinfoComponent } from './dashboard/matchinfo/matchinfo.component';
import { ScoreboardComponent } from './dashboard/matchinfo/scoreboard/scoreboard.component';
import { ReplayComponent } from './dashboard/matchinfo/replay/replay.component';
import { EconomyComponent } from './dashboard/matchinfo/economy/economy.component';
import { PerformanceComponent } from './dashboard/matchinfo/performance/performance.component';
import { AimComponent as MatchAimComponent } from './dashboard/matchinfo/aim/aim.component';
import { ChatComponent } from './dashboard/matchinfo/chat/chat.component';
import { PurchasesComponent } from './dashboard/matchinfo/purchases/purchases.component';
import { EventsComponent } from './dashboard/matchinfo/events/events.component';
import { SettingsComponent } from './dashboard/settings/settings.component';
import { AdminComponent } from './dashboard/admin/admin.component';
import { AdminGuard } from './guards/admin.guard';
import { RoundsComponent } from './dashboard/matchinfo/rounds/rounds.component';
import { ClutchesComponent } from './dashboard/matchinfo/clutches/clutches.component';
import { WeaponsComponent } from './dashboard/matchinfo/weapons/weapons.component';
import { DuelsComponent } from './dashboard/matchinfo/duels/duels.component';

export const routes: Routes = [
    {
        path: '',
        component: MainComponent,
        children: [
            {
                path: '',
                component: MainHome
            }
        ]
    },
    {
        path: '',
        canActivate: [UserGuard],
        component: DashboardComponent,
        children: [
            {
                path: 'dashboard',
                component: HomeComponent
            },
            {
                path: 'stats',
                component: StatsComponent
            },
            {
                path: 'matches/:id',
                component: MatchinfoComponent,
                children: [
                    {
                        path: '',
                        pathMatch: 'full',
                        redirectTo: 'scoreboard',
                    },
                    {
                        path: 'scoreboard',
                        component: ScoreboardComponent
                    },
                    {
                        path: 'replay',
                        component: ReplayComponent
                    },
                    {
                        path: 'economy',
                        component: EconomyComponent
                    },
                    {
                        path: 'performance',
                        component: PerformanceComponent
                    },
                    {
                        path: 'aim',
                        component: MatchAimComponent
                    },
                    {
                        path: 'chat',
                        component: ChatComponent
                    },
                    {
                        path: 'purchases',
                        component: PurchasesComponent
                    },
                    {
                        path: 'events',
                        component: EventsComponent
                    },
                    {
                        path: 'rounds',
                        component: RoundsComponent
                    },
                    {
                        path: 'clutches',
                        component: ClutchesComponent
                    },
                    {
                        path: 'weapons',
                        component: WeaponsComponent
                    },
                    {
                        path: 'duels',
                        component: DuelsComponent
                    },
                    {
                        path: '**',
                        redirectTo: 'matches/:id/scoreboard'
                    }
                ]
            },
            {
                path: 'matches',
                component: MatchesComponent
            },
            {
                path: 'map-stats',
                loadComponent: () => import('./dashboard/map-stats/map-stats.component').then(m => m.MapStatsComponent)
            },
            {
                path: 'sessions',
                component: SessionsComponent
            },
            {
                path: 'aim',
                component: AimComponent
            },
            {
                path: 'settings',
                component: SettingsComponent
            },
            {
                path: 'admin',
                canActivate: [AdminGuard],
                component: AdminComponent
            },
            {
                path: '**',
                redirectTo: 'dashboard'
            }
        ],
    }, 
    {
        path: '**',
        redirectTo: ''
    }
];


