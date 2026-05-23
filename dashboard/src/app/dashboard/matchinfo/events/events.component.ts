import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { User } from '../../../infrastructure/user';
import { locale } from '../../../infrastructure/i18n';

@Component({
  selector: 'app-events',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './events.component.html',
  styleUrl: './events.component.css'
})
export class EventsComponent {
  public user = inject(User);
  public l = inject(locale);

  get TimelineEvents() {
    const match: any = this.user.getLastMatch();
    if (!match) return [];

    let events: any[] = [];

    if (match.bombsPlantStart) events.push(...match.bombsPlantStart.map((e: any) => ({ ...e, type: 'Bomb Plant Started', desc: `${e.planterName || e.defuserName || 'Someone'} started planting at ${e.site}` })));
    if (match.bombsPlanted) events.push(...match.bombsPlanted.map((e: any) => ({ ...e, type: 'Bomb Planted', desc: `${e.planterName} planted at ${e.site}` })));
    if (match.bombsDefuseStart) events.push(...match.bombsDefuseStart.map((e: any) => ({ ...e, type: 'Bomb Defuse Started', desc: `${e.defuserName} started defusing at ${e.site}` })));
    if (match.bombsDefused) events.push(...match.bombsDefused.map((e: any) => ({ ...e, type: 'Bomb Defused', desc: `${e.defuserName} defused at ${e.site}` })));
    if (match.bombsExploded) events.push(...match.bombsExploded.map((e: any) => ({ ...e, type: 'Bomb Exploded', desc: `Bomb exploded at ${e.site}` })));
    
    if (match.hostagePickedUp) events.push(...match.hostagePickedUp.map((e: any) => ({ ...e, type: 'Hostage Picked Up', desc: `Player ID ${e.playerSteamId} picked up hostage ${e.hostageEntityId}` })));
    if (match.hostageRescued) events.push(...match.hostageRescued.map((e: any) => ({ ...e, type: 'Hostage Rescued', desc: `Player ID ${e.playerSteamId} rescued hostage ${e.hostageEntityId}` })));

    if (match.chickenDeaths) events.push(...match.chickenDeaths.map((e: any) => ({ ...e, type: 'Chicken Killed', desc: `Player ID ${e.killerSteamId} killed a chicken with ${e.weaponName}` })));

    if (match.decoysStart) events.push(...match.decoysStart.map((e: any) => ({ ...e, type: 'Decoy Started', desc: `Decoy started` })));
    
    return events.sort((a, b) => a.tick - b.tick);
  }
}
