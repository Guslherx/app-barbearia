import { Injectable } from '@angular/core';

export type Tema = 'light' | 'dark';

const CHAVE = 'tema-barbearia';
const COR_BARRA: Record<Tema, string> = { light: '#faf8f3', dark: '#1a1a1d' };

@Injectable({ providedIn: 'root' })
export class ThemeService {
  tema: Tema = 'dark';

  /** Lê a preferência salva; sem ela, segue o tema do sistema. */
  init(): void {
    let salvo: string | null = null;
    try {
      salvo = localStorage.getItem(CHAVE);
    } catch {
      /* armazenamento indisponível */
    }
    const sistemaEscuro = window.matchMedia('(prefers-color-scheme: dark)').matches;
    this.aplicar(salvo === 'light' || salvo === 'dark' ? salvo : sistemaEscuro ? 'dark' : 'light');
  }

  alternar(): void {
    const novo: Tema = this.tema === 'dark' ? 'light' : 'dark';
    this.aplicar(novo);
    try {
      localStorage.setItem(CHAVE, novo);
    } catch {
      /* ignora */
    }
  }

  private aplicar(tema: Tema): void {
    this.tema = tema;
    document.documentElement.classList.toggle('ion-palette-dark', tema === 'dark');
    document.documentElement.style.colorScheme = tema;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COR_BARRA[tema]);
  }
}
