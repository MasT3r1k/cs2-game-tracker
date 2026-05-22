import { Injectable } from "@angular/core";
import { BehaviorSubject } from "rxjs";

@Injectable()
export class Modal {
    public modal = new BehaviorSubject<string[]>([]);

    public getModals(): string[] {
        return this.modal.getValue();
    }

    public openModal(modal: string | null): void {
        document.body.style.overflow = modal ? "hidden" : "unset";
        if (modal == null) {
            this.modal.next([]);
            return;
        }
        this.modal.next(this.modal.getValue().concat([modal]));
    }

    public closeModal(modal: string): void {
        const currentModals = this.modal.getValue();
        const index = currentModals.indexOf(modal);
        if (index > -1) {
            currentModals.splice(index, 1);
            this.modal.next(currentModals);
        }
        if (currentModals.length == 0) {
            document.body.style.overflow = "unset";
        }
    }
}