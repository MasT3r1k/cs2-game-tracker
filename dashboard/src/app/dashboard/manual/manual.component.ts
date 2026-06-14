import { Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AppConfig } from '../../infrastructure/config';
import { locale } from '../../infrastructure/i18n';
import { NgClass, NgIf } from '@angular/common';
import { FormInputComponent } from '../../components/form-input/form-input.component';
import { IconsModule } from '../../infrastructure/icons';

@Component({
  selector: 'app-manual',
  imports: [ReactiveFormsModule, NgClass, NgIf, FormInputComponent, IconsModule],
  templateUrl: './manual.component.html',
  styleUrls: ['./manual.component.css', '../dashboard.component.css']
})
export class ManualComponent {
  public l = inject(locale);
  private http = inject(HttpClient);

  public sharecode = new FormControl<string>('');
  public selectedFile: File | null = null;
  public uploadProgress: number = 0;
  
  public isImportingSharecode = false;
  public isUploadingFile = false;
  
  public sharecodeMessage: { type: 'success' | 'error', text: string } | null = null;
  public fileMessage: { type: 'success' | 'error', text: string } | null = null;

  public onFileSelected(event: any): void {
    const file: File = event.target.files[0];
    if (file && file.name.endsWith('.dem')) {
      this.selectedFile = file;
      this.fileMessage = null;
    } else if (file) {
      this.fileMessage = { type: 'error', text: 'Invalid file format. Only .dem files are supported.' };
      this.selectedFile = null;
    }
  }

  public importSharecode(): void {
    const code = this.sharecode.value;
    if (!code) return;

    this.isImportingSharecode = true;
    this.sharecodeMessage = null;

    this.http.get<any>(`${AppConfig.API_URL}/api/import/${code}`).subscribe({
      next: (res) => {
        this.isImportingSharecode = false;
        this.sharecodeMessage = { type: 'success', text: 'Match successfully imported!' };
        this.sharecode.setValue('');
      },
      error: (err) => {
        this.isImportingSharecode = false;
        this.sharecodeMessage = { type: 'error', text: err.error?.error || 'Failed to import match' };
      }
    });
  }

  public uploadFile(): void {
    if (!this.selectedFile) return;

    this.isUploadingFile = true;
    this.fileMessage = null;

    const formData = new FormData();
    formData.append('demo', this.selectedFile);

    this.http.post<any>(`${AppConfig.API_URL}/api/import/file`, formData).subscribe({
      next: (res) => {
        this.isUploadingFile = false;
        this.fileMessage = { type: 'success', text: 'Match successfully uploaded!' };
        this.selectedFile = null;
      },
      error: (err) => {
        this.isUploadingFile = false;
        this.fileMessage = { type: 'error', text: err.error?.error || 'Failed to upload match' };
      }
    });
  }
}
