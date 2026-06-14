import { Injectable } from '@angular/core';
import { io, Socket } from 'socket.io-client';

@Injectable({
  providedIn: 'root'
})
export class WebsocketService {
  private socket: Socket;

  constructor() {
    const isProd = window.location.hostname !== 'localhost';
    const url = isProd ? 'https://flex.scipak.eu' : 'http://localhost:3000';
    this.socket = io(url);
  }

  on(eventName: string, callback: (data: any) => void) {
    this.socket.on(eventName, callback);
  }
}
