import { Injectable } from '@angular/core';
import { Unsubscribe, collection, onSnapshot, query, where } from 'firebase/firestore';
import { AuthService } from './auth.service';
import { dataISO } from './datas';
import { db } from './firestore';
import { Horario } from './modelos';

/**
 * Contador no ícone (Badging API) e notificações.
 * - Barbeiro: o ícone mostra quantos agendamentos futuros existem e ele é avisado de cada novo.
 * - Barbeiro: também é avisado quando um cliente cancela.
 * - Cliente: o ícone mostra quantos agendamentos ele tem e ele é avisado se o barbeiro cancelar.
 */
@Injectable({ providedIn: 'root' })
export class AvisosService {
  private parar?: Unsubscribe;
  private uidAtual?: string;
  private conhecidos = new Map<string, Horario>();
  private primeiraLeitura = true;
  /** Horários cancelados/excluídos neste aparelho: não geram aviso para quem fez a ação. */
  private feitosAqui = new Set<string>();

  constructor(private auth: AuthService) {}

  get suportaNotificacao(): boolean {
    return typeof Notification !== 'undefined';
  }

  get notificacoesAtivas(): boolean {
    return this.suportaNotificacao && Notification.permission === 'granted';
  }

  /** Mostra o botão "Ativar notificações" só enquanto o usuário ainda não respondeu. */
  get podePedirPermissao(): boolean {
    return this.suportaNotificacao && Notification.permission === 'default';
  }

  async pedirPermissao(): Promise<boolean> {
    if (!this.suportaNotificacao) return false;
    const ok = (await Notification.requestPermission()) === 'granted';
    if (ok) await this.notificar('Notificações ativadas 💈', 'Você será avisado sobre seus agendamentos.', '/');
    return ok;
  }

  /** Começa a acompanhar os agendamentos do usuário logado (pode ser chamado várias vezes). */
  iniciar(): void {
    const perfil = this.auth.perfil;
    if (!perfil || perfil.uid === this.uidAtual) return;
    this.encerrar();
    this.uidAtual = perfil.uid;
    this.primeiraLeitura = true;
    this.conhecidos.clear();

    const hoje = dataISO(new Date());
    const consulta = perfil.admin
      ? query(collection(db, 'horarios'), where('data', '>=', hoje))
      : query(collection(db, 'horarios'), where('clienteId', '==', perfil.uid));

    this.parar = onSnapshot(
      consulta,
      (snap) => {
        const agora = new Map<string, Horario>();
        snap.docs.forEach((d) => {
          const h = { id: d.id, ...(d.data() as Omit<Horario, 'id'>) };
          if (h.status === 'agendado' && h.data >= hoje) agora.set(h.id, h);
        });
        if (!this.primeiraLeitura) this.avisarMudancas(agora, perfil.admin);
        this.conhecidos = agora;
        this.primeiraLeitura = false;
        void this.definirContador(agora.size);
      },
      () => {
        /* sem permissão ou offline: o contador só não atualiza */
      },
    );
  }

  /** Marca um cancelamento/exclusão feito por este usuário, para não avisá-lo da própria ação. */
  ignorar(id: string): void {
    this.feitosAqui.add(id);
  }

  /** Para de acompanhar e limpa o contador (ao sair da conta). */
  encerrar(): void {
    this.parar?.();
    this.parar = undefined;
    this.uidAtual = undefined;
    this.conhecidos.clear();
    void this.definirContador(0);
  }

  private avisarMudancas(agora: Map<string, Horario>, admin: boolean): void {
    if (admin) {
      for (const [id, h] of agora) {
        if (!this.conhecidos.has(id)) {
          void this.notificar(
            'Novo agendamento 📅',
            `${h.clienteNome} • ${formatarDia(h.data)} às ${h.inicio} • ${(h.servicos ?? []).join(' + ')}`,
            '/gerenciar-horarios',
          );
        }
      }
      for (const [id, h] of this.conhecidos) {
        if (!agora.has(id) && !this.feitosAqui.delete(id)) {
          void this.notificar(
            'Agendamento cancelado ❌',
            `${h.clienteNome} cancelou o horário de ${formatarDia(h.data)} às ${h.inicio}.`,
            '/gerenciar-horarios',
          );
        }
      }
    } else {
      for (const [id, h] of this.conhecidos) {
        if (!agora.has(id) && !this.feitosAqui.delete(id)) {
          void this.notificar(
            'Agendamento cancelado',
            `Seu horário de ${formatarDia(h.data)} às ${h.inicio} foi cancelado pela barbearia.`,
            '/servicos',
          );
        }
      }
    }
  }

  /** Número no ícone do app instalado (Badging API). */
  private async definirContador(n: number): Promise<void> {
    const nav = navigator as Navigator & {
      setAppBadge?: (n?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    try {
      if (n > 0) await nav.setAppBadge?.(n);
      else await nav.clearAppBadge?.();
    } catch {
      /* navegador sem suporte */
    }
  }

  /** Notificação pelo service worker (obrigatório no Android); sem ele, usa a API simples. */
  async notificar(titulo: string, corpo: string, url: string): Promise<void> {
    if (!this.notificacoesAtivas) return;
    const opcoes: NotificationOptions = {
      body: corpo,
      icon: 'assets/icons/icon-192x192.png',
      badge: 'assets/icons/icon-96x96.png',
      // Ao tocar, o service worker do Angular abre o app nesta tela.
      data: { onActionClick: { default: { operation: 'navigateLastFocusedOrOpen', url } } },
    };
    try {
      const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
      if (reg) await reg.showNotification(titulo, opcoes);
      else new Notification(titulo, opcoes);
    } catch {
      /* ignora */
    }
  }
}

function formatarDia(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}
