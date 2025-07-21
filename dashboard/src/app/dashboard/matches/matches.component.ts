import { Component, inject } from '@angular/core';
import { locale } from '../../infrastructure/i18n';

@Component({
  imports: [],
  templateUrl: './matches.component.html',
  styleUrl: './matches.component.css'
})
export class MatchesComponent {
  public l = inject(locale);
}
