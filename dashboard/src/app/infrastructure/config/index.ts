import { isDevMode } from '@angular/core';

export namespace AppConfig {
    export const API_URL = isDevMode() ? 'http://localhost:3000' : 'https://flex.scipak.eu';
    export const LOCALE_URL = '/assets/locales/';
    export const LOGIN_URL = '/auth/steam';
    export const LOGIN_CALLBACK_URL = '/callback';
}