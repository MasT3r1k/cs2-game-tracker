import { Component } from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import { AppConfig } from '../../infrastructure/config';

@Component({
  imports: [ReactiveFormsModule],
  templateUrl: './manual.component.html',
  styleUrl: './manual.component.css'
})
export class ManualComponent {
  public sharecode = new FormControl<string>('');

  public summary(): void {
    const sharecode = this.sharecode.value;
    if (!sharecode) return;

    const url = `${AppConfig.API_URL}/api/sharecode/${sharecode}`
  }
}
