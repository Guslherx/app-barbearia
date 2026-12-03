import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { AlertController, ToastController } from '@ionic/angular/lazy';
import { Unsubscribe } from 'firebase/firestore';
import { AuthService, mensagemErro } from '../core/auth.service';
import { AvisosService } from '../core/avisos.service';
import { dataISO, formatarPreco, horaAtual, rotuloData } from '../core/datas';
import { HorariosService } from '../core/horarios.service';
import { Horario } from '../core/modelos';
import { ReservaPendente, SincronizacaoService } from '../core/sincronizacao.service';

/** Cliente: vê os próprios agendamentos e pode cancelar os que ainda vão acontecer. */
@Component({
  selector: 'app-meus-agendamentos',
  templateUrl: './meus-agendamentos.page.html',
  styleUrls: ['./meus-agendamentos.page.scss'],
  standalone: false,
})
export class MeusAgendamentosPage implements OnInit, OnDestroy {
  proximos: Horario[] = [];
  anteriores: Horario[] = [];
  /** Agendamentos feitos sem internet que ainda não foram enviados. */
  pendentes: ReservaPendente[] = [];
  carregando = true;
  erro = '';
  cancelando = '';

  private parar?: Unsubscribe;

  constructor(
    private cdr: ChangeDetectorRef,
    private auth: AuthService,
    private horarios: HorariosService,
    private avisos: AvisosService,
    private sincronizacao: SincronizacaoService,
    private alert: AlertController,
    private toast: ToastController,
  ) {}

  ngOnInit(): void {
    const uid = this.auth.perfil?.uid;
    if (!uid) return;
    this.parar = this.horarios.observarDoCliente(
      uid,
      (lista) => {
        const agora = dataISO(new Date()) + horaAtual();
        this.proximos = lista.filter((h) => h.data + h.inicio > agora);
        // Anteriores: os mais recentes primeiro.
        this.anteriores = lista.filter((h) => h.data + h.inicio <= agora).reverse();
        this.carregando = false;
        this.cdr.markForCheck();
      },
      (e) => {
        this.erro = mensagemErro(e);
        this.carregando = false;
        this.cdr.markForCheck();
      },
    );
  }

  ionViewWillEnter(): void {
    const uid = this.auth.perfil?.uid;
    this.pendentes = this.sincronizacao.pendentes.filter((r) => r.uid === uid);
    this.cdr.markForCheck();
  }

  ngOnDestroy(): void {
    this.parar?.();
  }

  dia(iso: string): string {
    return rotuloData(iso);
  }

  nomes(r: ReservaPendente): string {
    return r.servicos.map((s) => s.nome).join(' + ');
  }

  preco(v?: number): string {
    return v != null ? formatarPreco(v) : '';
  }

  async cancelar(h: Horario): Promise<void> {
    if (!navigator.onLine) {
      await this.aviso('Você está sem internet. Conecte-se para cancelar o agendamento.');
      return;
    }
    const a = await this.alert.create({
      header: 'Cancelar agendamento',
      message: `Cancelar ${(h.servicos ?? []).join(' + ')} em ${this.dia(h.data)} às ${h.inicio}? O horário volta a ficar livre para outros clientes.`,
      buttons: [
        { text: 'Voltar', role: 'cancel' },
        { text: 'Cancelar agendamento', role: 'destructive', handler: () => void this.confirmarCancelamento(h) },
      ],
    });
    await a.present();
  }

  private async confirmarCancelamento(h: Horario): Promise<void> {
    this.cancelando = h.id;
    this.cdr.markForCheck();
    this.avisos.ignorar(h.id); // não avisar o próprio cliente do cancelamento que ele fez
    try {
      await this.horarios.liberar(h.id);
      await this.aviso('Agendamento cancelado.');
    } catch (e) {
      await this.aviso(mensagemErro(e));
    } finally {
      this.cancelando = '';
      this.cdr.markForCheck();
    }
  }

  async descartarPendente(r: ReservaPendente): Promise<void> {
    this.sincronizacao.descartar(r.horarioId);
    this.pendentes = this.pendentes.filter((p) => p.horarioId !== r.horarioId);
    this.cdr.markForCheck();
    await this.aviso('Agendamento removido.');
  }

  private async aviso(message: string): Promise<void> {
    const t = await this.toast.create({ message, duration: 2500, position: 'bottom' });
    await t.present();
  }
}
