import { Component, Injector } from '@angular/core';
import { ThemeService } from './theme.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent {
  constructor(
    public theme: ThemeService,
    private injector: Injector,
  ) {
    this.theme.init();
    this.ligarSincronizacao();
  }

  /**
   * Sincronização em segundo plano: envia os agendamentos feitos sem internet
   * quando a conexão volta (evento "sync" do service worker ou "online" do navegador).
   * O código do Firebase só é carregado se houver algo pendente, para não pesar a abertura.
   */
  private ligarSincronizacao(): void {
    const enviar = () => {
      let pendente = false;
      try {
        pendente = (localStorage.getItem('reservas-pendentes') ?? '[]') !== '[]';
      } catch {
        /* ignora */
      }
      if (!pendente || !navigator.onLine) return;
      void import('./core/sincronizacao.service').then((m) =>
        this.injector.get(m.SincronizacaoService).enviarPendentes(),
      );
    };
    window.addEventListener('online', enviar);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', (e: MessageEvent) => {
        if (e.data?.tipo === 'sync-reservas') enviar();
      });
      navigator.serviceWorker.startMessages();
    }
    enviar();
  }
}
