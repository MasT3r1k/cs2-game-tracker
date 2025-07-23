import { Component, inject, OnInit } from '@angular/core';
import { IconsModule } from '../../infrastructure/icons';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { User } from '../../infrastructure/user';
import { locale } from '../../infrastructure/i18n';
import { Modal } from '../../infrastructure/modal';

@Component({
  imports: [IconsModule, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './matchinfo.component.html',
  styleUrl: './matchinfo.component.css'
})
export class MatchinfoComponent implements OnInit {

  public user = inject(User);
  public l = inject(locale);
  public modal = inject(Modal);
  private activatedRoute = inject(ActivatedRoute);

  ngOnInit(): void {
    this.user.match_id = this.activatedRoute.snapshot.paramMap.get('id');

  }

  public shareMatch(): void {
    let link_arr = window.location.href.split('/');
    link_arr.pop();
    const link = link_arr.join('/') + '?scode=' + this.user.getLastMatch()?.shareCode;
    console.log(link);
    // navigator.clipboard.writeText(link).then(() => {
    //   console.log('Link copied to clipboard!');
    // }).catch(err => {
    //   console.error('Failed to copy: ', err);
    // });
  }
}
