import { Injectable } from "@angular/core";
import { BehaviorSubject } from "rxjs";

@Injectable()
export class Modal {
    public modal = new BehaviorSubject<string | null>(null);

    public getModal(): string | null {
        return this.modal.getValue();
    }

    public openModal(modal: string | null): void {
        document.body.style.overflow = modal ? "hidden" : "unset";
        this.modal.next(modal);
    }
}