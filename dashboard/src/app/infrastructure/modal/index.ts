import { Injectable } from "@angular/core";
import { BehaviorSubject } from "rxjs";

@Injectable()
export class Modal {
    public modal = new BehaviorSubject<string | null>(null);

    public getModal(): string | null {
        return this.modal.getValue();
    }

    public openModal(modal: string | null): void {
        if (modal == null) {
            document.body.style.overflow = "unset";
        } else {
            document.body.style.overflow = "hidden";
        }
        this.modal.next(modal);
    }
}