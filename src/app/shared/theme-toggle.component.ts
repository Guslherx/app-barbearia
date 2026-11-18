import { Component } from '@angular/core';
import { ThemeService } from '../theme.service';

@Component({
  selector: 'app-theme-toggle',
  standalone: false,
  template: `
    <ion-button
      class="theme-toggle-btn"
      fill="clear"
      (click)="theme.alternar()"
      [attr.aria-label]="theme.tema === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'"
    >
      <ion-icon slot="icon-only" [name]="theme.tema === 'dark' ? 'sunny' : 'moon'"></ion-icon>
    </ion-button>
  `,
})
export class ThemeToggleComponent {
  constructor(public theme: ThemeService) {}
}
