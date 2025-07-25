import {
  Component,
  inject,
  Input,
  OnInit,
  OnChanges,
  SimpleChanges,
  signal
} from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { NgClass } from '@angular/common';
import { locale } from '../../infrastructure/i18n';

@Component({
  selector: 'cinput',
  standalone: true,
  imports: [NgClass],
  templateUrl: './form-input.component.html',
  styleUrl: './form-input.component.css'
})
export class FormInputComponent implements OnInit, OnChanges {
  public l = inject(locale);

  @Input() id = '';
  @Input() label = '';
  @Input() value = new BehaviorSubject('');
  @Input() options?: { parts: number[], splitter: string };
  @Input() validate: (val: string) => void = () => {};
  
  private _error = signal('');
  @Input() set error(val: string) {
    this._error.set(val);
  }
  get error(): string {
    return this._error();
  }

  private valueLength = 0;

  ngOnInit(): void {
    this.calculateValueLength();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['options']) {
      this.calculateValueLength();
    }
  }

  private calculateValueLength(): void {
    const parts = this.options?.parts ?? [];
    this.valueLength = parts.reduce((sum, part) => sum + part, 0) + Math.max(0, parts.length - 1);
  }

  private get maxRawLength(): number {
    return (this.options?.parts ?? []).reduce((sum, p) => sum + p, 0);
  }

  public checkError(): boolean {
    return this._error() !== '';
  }

  public focusInEvent(event: FocusEvent): void {
    if (this.value.getValue() === '') {
      const formatted = this.formatToken('', true);
      this.writeToInput(event, formatted);
      this.setCursorPosition(event, this.value.getValue().length);
    }
  }

  public focusOutEvent(event: FocusEvent): void {
    if (this.value.getValue() === '') {
      this.writeToInput(event, '');
    }
    this.validate(this.value.getValue());
  }

  public keydownEvent(event: KeyboardEvent): void {
    const key = event.key.toUpperCase();

    if (!(event.ctrlKey && event.code === 'KeyV')) {
      event.preventDefault();
    }

    const ignoredKeys = ['Alt', 'Shift', 'Control', 'Tab', 'Meta', 'CapsLock', 'Escape'];
    if (ignoredKeys.includes(event.key) || (event.ctrlKey && key !== 'BACKSPACE') || event.metaKey) {
      return;
    }

    if (key === 'BACKSPACE') {
      this.value.next(event.ctrlKey ? '' : this.value.getValue().slice(0, -1));
    } else if (/^[A-Z0-9]$/.test(key)) {
      const current = this.value.getValue().replace(/[^A-Z0-9]/g, '');
      if (current.length < this.maxRawLength) {
        this.value.next(current + key);
      }
    }

    const formatted = this.formatToken(this.value.getValue());
    this.writeToInput(event, formatted);
    this.setCursorPosition(event, this.value.getValue().length);
    this.validate(this.value.getValue());
  }

  public pasteEvent(event: ClipboardEvent): void {
    event.preventDefault();

    const pasted = event.clipboardData?.getData('text') ?? '';
    const clean = pasted.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, this.valueLength);
    this.value.next(clean);

    const formatted = this.formatToken(clean);
    this.writeToInput(event, formatted);
    this.setCursorPosition(event, clean.length);
    this.validate(this.value.getValue());
  }

  // === Helpers ===

  private formatToken(rawValue: string, pad = true): string {
    const clean = rawValue.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, this.valueLength);
    const padded = pad ? clean.padEnd(this.valueLength, '_') : clean;
    const parts = this.options?.parts ?? [];
    const splitter = this.options?.splitter ?? '-';

    let i = 0;
    return parts
      .map((len) => {
        const segment = padded.slice(i, i + len);
        i += len;
        return segment;
      })
      .join(splitter);
  }

  private writeToInput(event: Event | FocusEvent | ClipboardEvent, value: string): void {
    const input = event.target as HTMLInputElement;
    input.value = value;
  }

  private setCursorPosition(event: Event, logicalIndex: number): void {
    const input = event.target as HTMLInputElement;
    const parts = this.options?.parts ?? [];
    const splitter = this.options?.splitter ?? '-';

    let cursor = logicalIndex;
    let i = 0;
    parts.forEach((part, index) => {
      i += part;
      if (logicalIndex >= i && index < parts.length - 1) cursor += splitter.length;
    });

    input.setSelectionRange(cursor, cursor);
  }
}
