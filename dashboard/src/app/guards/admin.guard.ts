import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, RouterStateSnapshot, Router, CanActivate } from '@angular/router';
import { filter, map, Observable, take } from 'rxjs';
import { User } from '../infrastructure/user';

@Injectable({ providedIn: 'root' })
export class AdminGuard implements CanActivate {
  constructor(private router: Router, private user: User) {}

  canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): Observable<boolean> {
    return this.user.getAuthState().pipe(
      filter((val): val is boolean => val !== null),
      take(1),
      map((isAuthenticated: boolean) => {
        if (isAuthenticated && this.user.getUser()?.role === 'admin') {
          return true;
        } else {
          this.router.navigate(['/dashboard']);
          return false;
        }
      })
    );
  }
}
