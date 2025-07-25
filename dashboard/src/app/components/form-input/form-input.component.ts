import { Component, inject, Input, OnInit } from '@angular/core';
import { locale } from '../../infrastructure/i18n';
import { BehaviorSubject } from 'rxjs';
import { NgClass } from '@angular/common';

@Component({
  selector: 'cinput',
  imports: [NgClass],
  templateUrl: './form-input.component.html',
  styleUrl: './form-input.component.css'
})
export class FormInputComponent implements OnInit {
  public l = inject(locale);

  @Input() id = '';
  @Input() label = '';
  @Input() error = '';
  @Input() value = new BehaviorSubject('');
  @Input() options?: { parts: number[], splitter: string };
  @Input() validate: Function = () => {};

  private value_length = 0;

  ngOnInit(): void {
    const parts = this.options?.parts;
    parts?.forEach((part, index) => {
      this.value_length += part;
      if (index < parts.length - 1) { this.value_length++ }
    })
  }

  public checkError(): boolean {
    return this.error !== '';
  }

  public focusInEvent(event: FocusEvent): void {
    if (this.value.getValue() == "") {
      // Formatting match token in input
      const cleanToken = this.value.getValue().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24);
      const paddedToken = cleanToken.padEnd(this.value_length, '_');
      const parts = this.options?.parts;
      let i = 0;
      let formatted = '';
      parts?.forEach((part, index) => {
        formatted += paddedToken.slice(i,i + part);
        i += part;
        if (index < parts.length - 1) { formatted += this.options?.splitter ?? "-" };
      })

      // Zápis do inputu
      const input = event.target as HTMLInputElement;
      input.value = formatted;

      // Výpočet pozice kurzoru
      let nextCursor = this.value.getValue().length;
      i = 0;
      parts?.forEach((part, index) => {
        i += part;
        if (this.value.getValue().length >= i) nextCursor++;
      });

      setTimeout(() => {
        input.setSelectionRange(nextCursor, nextCursor);
      });
    }
  }

  public focusOutEvent(event: FocusEvent): void {
    if (this.value.getValue() == "") {
      // Zápis do inputu
      const input = event.target as HTMLInputElement;
      input.value = "";
    }

    this.validate(this.value.getValue())
  }

  public keydownEvent(event: KeyboardEvent): void {
if (!(event.ctrlKey && event.code == "KeyV")) {
      event.preventDefault();
    }

    // Disabled keys
    const ignoredKeys = ["Alt", "Shift", "Control", "Tab", "Meta", "CapsLock", "Escape"];
    if (ignoredKeys.includes(event.key)) return;

    // If active Control or Meta key ignore them
    if (event.ctrlKey && event.key !== "Backspace" || event.metaKey) return;

    // Add backspace function
    if (event.key === "Backspace") {
      this.value.next(event.ctrlKey ? "" : this.value.getValue().slice(0, -1));
    } else {
      // Only letter A-Z and numbers 0-9
      const key = event.key.toUpperCase();
      if (!/^[A-Z0-9]$/.test(key)) return;
      if (this.value.getValue().length >= 29) return;
      this.value.next(`${this.value.getValue()}${key}`);
    }

    // Formatting match token in input
    const cleanToken = this.value.getValue().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, this.value_length);
    const paddedToken = cleanToken.padEnd(this.value_length, '_');
    const parts = this.options?.parts;
    let i = 0;
    let formatted = '';
    parts?.forEach((part, index) => {
      formatted += paddedToken.slice(i,i + part);
      i += part;
      if (index < parts.length - 1) { formatted += this.options?.splitter ?? "-" };
    })

    // Zápis do inputu
    const input = event.target as HTMLInputElement;
    input.value = formatted;

    // Výpočet pozice kurzoru
    let nextCursor = this.value.getValue().length;
    i = 0;
    parts?.forEach((part, index) => {
      i += part;
      if (this.value.getValue().length >= i) nextCursor++;
    });
    input.setSelectionRange(nextCursor, nextCursor);
    this.validate(this.value.getValue())
  }
  
  public pasteEvent(event: ClipboardEvent): void {
    event.preventDefault();

    const input = event.target as HTMLInputElement;

    // Získání vloženého textu
    const pastedText = event.clipboardData?.getData('text') || '';
    
    // Vyčištění a validace
    const cleanToken = pastedText.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, this.value_length);
    this.value.next(cleanToken);

    // Doplnění podtržítek a formátování
    const paddedToken = cleanToken.padEnd(this.value_length, '_');
    const parts = this.options?.parts;
    let i = 0;
    let formatted = '';
    parts?.forEach((part, index) => {
      formatted += paddedToken.slice(i,i + part);
      i += part;
      if (index < parts.length - 1) { formatted += this.options?.splitter ?? "-" };
    })
    input.value = formatted;

    // Nastavení kurzoru za poslední znak (zohledněno pomlčky)
    let cursorPos = cleanToken.length;
    i = 0;
    parts?.forEach((part, index) => {
      i += part;
      if (this.value.getValue().length >= i) cursorPos++;
    });
    input.setSelectionRange(cursorPos, cursorPos);
    this.validate(this.value.getValue())

  }
}
