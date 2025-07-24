import { APP_INITIALIZER, ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { Login } from './infrastructure/login';
import { User } from './infrastructure/user';
import { provideHttpClient } from '@angular/common/http';
import { locale } from './infrastructure/i18n';
import { Modal } from './infrastructure/modal';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

export function initAuth(user: User): () => void {
  return () => user.loadUser(); // např. HTTP požadavek + setAuthState()
}

export const appConfig: ApplicationConfig = {
  providers: [
    {
      provide: APP_INITIALIZER,
      useFactory: initAuth,
      deps: [User],
      multi: true
    },
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideHttpClient(),
    Modal,
    Login,
    User,
    locale,
    FormsModule,
    ReactiveFormsModule
  ]  
};
