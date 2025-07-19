import { Component, inject } from '@angular/core';
import { User } from '../../../infrastructure/user';
import { RadarViewerComponent } from '../../../components/radar-viewer/radar-viewer.component';

@Component({
  imports: [RadarViewerComponent],
  templateUrl: './replay.component.html',
  styleUrl: './replay.component.css'
})
export class ReplayComponent {
  public user = inject(User);

  ngOnInit(): void {
  }
}
