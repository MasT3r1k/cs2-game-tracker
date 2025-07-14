import { Component, inject, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Login } from '../infrastructure/login';

@Component({
    selector: 'app-main',
    imports: [RouterOutlet],
    templateUrl: './main.component.html',
    styleUrl: './main.component.css'
})
export class MainComponent implements OnInit {
  loginManager = inject(Login);

  ngOnInit(): void {


  }
}
