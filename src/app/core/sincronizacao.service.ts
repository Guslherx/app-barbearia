import { Injectable } from '@angular/core';
import { ToastController } from '@ionic/angular/lazy';
import { AuthService } from './auth.service';
import { AvisosService } from './avisos.service';
import { HorarioIndisponivelError, HorariosService } from './horarios.service';
import { Horario, Servico } from './modelos';

const CHAVE = 'reservas-pendentes';
const TAG_SYNC = 'reservas';

export interface ReservaPendente {
  horarioId: string;
  uid: string;
  data: string;
  inicio: string;
  rotuloDia: string;
  servicos: Servico[];
}

/**
 * Sincronização em segundo plano (Background Sync).
 * Sem internet, o agendamento fica guardado no aparelho e é enviado sozinho quando a conexão volta:
 * - pelo evento "sync" do service worker (Background Sync API: Chrome/Android), ou
 * - pelo evento "online" do navegador e ao abrir o app (demais navegadores, como o Safari).
 * Os gatilhos ficam no AppComponent.
 */
@Injectable({ providedIn: 'root' })
export class SincronizacaoService {
  private enviando = false;

  constructor(
    private auth: AuthService,
    private horarios: HorariosService,
    private avisos: AvisosService,
    private toast: ToastController,
  ) {}

  get pendentes(): ReservaPendente[] {
    try {
      return JSON.parse(localStorage.getItem(CHAVE) ?? '[]');
    } catch {
      return [];
    }
  }

  /** Guarda o agendamento feito sem internet e pede ao navegador para avisar quando a conexão voltar. */
  async guardar(h: Horario, rotuloDia: string, servicos: Servico[]): Promise<void> {
    const uid = this.auth.perfil?.uid;
    if (!uid) return;
    const fila = this.pendentes.filter((r) => r.horarioId !== h.id);
    fila.push({ horarioId: h.id, uid, data: h.data, inicio: h.inicio, rotuloDia, servicos });
    this.salvar(fila);
    try {
      const reg = (await navigator.serviceWorker?.ready) as ServiceWorkerRegistration & {
        sync?: { register: (tag: string) => Promise<void> };
      };
      await reg?.sync?.register(TAG_SYNC);
    } catch {
      /* navegador sem Background Sync: o evento "online" faz o envio */
    }
  }

  /** Remove da fila um agendamento feito offline que ainda não foi enviado. */
  descartar(horarioId: string): void {
    this.salvar(this.pendentes.filter((r) => r.horarioId !== horarioId));
  }

  /** Envia os agendamentos guardados; os que falharem por falta de rede continuam na fila. */
  async enviarPendentes(): Promise<void> {
    if (this.enviando || !navigator.onLine || !this.pendentes.length) return;
    this.enviando = true;
    try {
      const perfil = await this.auth.pronto();
      if (!perfil) return;
      const restantes: ReservaPendente[] = [];
      for (const r of this.pendentes) {
        if (r.uid !== perfil.uid) continue; // de outra conta: descarta
        try {
          await this.horarios.reservar(r.horarioId, perfil, r.servicos);
          await this.informar('Horário marcado com sucesso!', `${r.rotuloDia} às ${r.inicio} (enviado quando a internet voltou)`);
        } catch (e) {
          if (e instanceof HorarioIndisponivelError) {
            await this.informar('Não foi possível agendar', `O horário de ${r.rotuloDia} às ${r.inicio} já foi reservado. Escolha outro.`);
          } else {
            restantes.push(r); // ainda sem conexão: tenta de novo depois
          }
        }
      }
      this.salvar(restantes);
    } finally {
      this.enviando = false;
    }
  }

  private async informar(titulo: string, corpo: string): Promise<void> {
    await this.avisos.notificar(titulo, corpo, '/servicos');
    const t = await this.toast.create({ header: titulo, message: corpo, duration: 5000, position: 'top' });
    await t.present();
  }

  private salvar(fila: ReservaPendente[]): void {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(fila));
    } catch {
      /* ignora */
    }
  }
}
