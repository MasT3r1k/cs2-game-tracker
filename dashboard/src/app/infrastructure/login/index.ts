import { Injectable } from "@angular/core";
import { AppConfig } from "../config";

@Injectable()
export class Login {
    private readonly LOGIN_URL = AppConfig.API_URL + AppConfig.LOGIN_URL;

    public openLogin(): void {
        const width = 500;
        const height = 600;
        const left = (window.innerWidth - width) / 2;
        const top = (window.innerHeight - height) / 2;

        const loginUrl = new URL(this.LOGIN_URL, window.location.origin).toString();

        const loginWindow = window.open(
            loginUrl,
            'Steam Login',
            `width=${width},height=${height},top=${top},left=${left}`
        );

        const receiveMessage = (event: MessageEvent) => {
            if (event.origin !== window.location.origin) return;
            if (event.data?.type === 'LOGIN_SUCCESS') {
                console.log('Token:', event.data.token);

                // Tady můžeš token uložit a přesměrovat
                localStorage.setItem('token', event.data.token);
                window.location.href = '/dashboard';

                window.removeEventListener('message', receiveMessage);
            }
        };

        const popupCheck = setInterval(() => {
            if (loginWindow?.closed) {
                clearInterval(popupCheck);
                console.log('Uživatel zavřel login okno.');
                // Můžeš zobrazit hlášku o zrušeném přihlášení
            }
        }, 500);

        window.addEventListener('message', receiveMessage);
    }
}