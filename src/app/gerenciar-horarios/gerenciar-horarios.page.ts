import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ActionSheetController, AlertController, ToastController } from '@ionic/angular/lazy';
import { Unsubscribe } from 'firebase/firestore';
import { AuthService, mensagemErro } from '../core/auth.service';
import { AvisosService } from '../core/avisos.service';
import { formatarPreco, proximosDias } from '../core/datas';
import { HorariosService } from '../core/horarios.service';
import { Dia, Horario } from '../core/modelos';

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

@Component({
  selector: 'app-gerenciar-horarios',
  templateUrl: './gerenciar-horarios.page.html',
  styleUrls: ['./gerenciar-horarios.page.scss'],
  standalone: false,
})
export class GerenciarHorariosPage implements OnInit, OnDestroy {
  dias: Dia[] = proximosDias(14);
  diaSelecionado = this.dias[0].data;
  horarios: Horario[] = [];
  carregando = true;
  erro = '';

  private parar?: Unsubscribe;

  constructor(
    private cdr: ChangeDetectorRef,
    private horariosService: HorariosService,
    private auth: AuthService,
    private router: Router,
    private alert: AlertController,
    private actionSheet: ActionSheetController,
    private toast: ToastController,
    public avisos: AvisosService,
  ) {}

  ngOnInit(): void {
    this.observar();
    this.avisos.iniciar(); // contador no ícone + aviso de novo agendamento
  }

  async ativarNotificacoes(): Promise<void> {
    await this.avisos.pedirPermissao();
    this.cdr.markForCheck();
  }

  ngOnDestroy(): void {
    this.parar?.();
  }

  selecionarDia(data: string): void {
    if (data === this.diaSelecionado) return;
    this.diaSelecionado = data;
    this.observar();
  }

  private observar(): void {
    this.parar?.();
    this.carregando = true;
    this.erro = '';
    this.parar = this.horariosService.observarDia(
      this.diaSelecionado,
      (lista) => {
        this.horarios = lista;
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

  /** Adicionar: o início sugerido é logo depois do último horário do dia. */
  async adicionar(): Promise<void> {
    const ultimo = this.horarios[this.horarios.length - 1];
    const inicio = ultimo?.fim ?? '09:00';
    await this.formulario('Novo horário', inicio, somarHora(inicio, 60), (i, f) =>
      this.horariosService.adicionar(this.diaSelecionado, i, f),
    );
  }

  async editar(h: Horario): Promise<void> {
    await this.formulario('Editar horário', h.inicio, h.fim, (i, f) => this.horariosService.editar(h.id, i, f));
  }

  async excluir(h: Horario): Promise<void> {
    const extra = h.status === 'agendado' ? ` Ele está agendado para ${h.clienteNome}.` : '';
    const a = await this.alert.create({
      header: 'Excluir horário',
      message: `Excluir o horário ${h.inicio} - ${h.fim}?${extra}`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Excluir',
          role: 'destructive',
          handler: () => {
            if (h.status === 'agendado') this.avisos.ignorar(h.id);
            return this.executar(() => this.horariosService.excluir(h.id), 'Horário excluído.');
          },
        },
      ],
    });
    await a.present();
  }

  /** Menu de ações de um horário: editar, liberar (se agendado) e excluir. */
  async opcoes(h: Horario): Promise<void> {
    const detalhe =
      h.status === 'agendado'
        ? `${h.clienteNome}: ${(h.servicos ?? []).join(' + ')}${h.total != null ? ' • ' + formatarPreco(h.total) : ''}`
        : 'Disponível';
    const botoes: { text: string; icon?: string; role?: string; handler?: () => void }[] = [
      { text: 'Editar', icon: 'create-outline', handler: () => void this.editar(h) },
    ];
    if (h.status === 'agendado') {
      botoes.push({
        text: 'Cancelar agendamento',
        icon: 'refresh-outline',
        handler: () => {
          this.avisos.ignorar(h.id);
          void this.executar(() => this.horariosService.liberar(h.id), 'Horário liberado.');
        },
      });
    }
    botoes.push(
      { text: 'Excluir', icon: 'trash-outline', role: 'destructive', handler: () => void this.excluir(h) },
      { text: 'Fechar', role: 'cancel' },
    );
    const s = await this.actionSheet.create({ header: `${h.inicio} - ${h.fim}`, subHeader: detalhe, buttons: botoes });
    await s.present();
  }

  async sair(): Promise<void> {
    this.avisos.encerrar();
    await this.auth.sair();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  private async formulario(
    titulo: string,
    inicio: string,
    fim: string,
    salvar: (inicio: string, fim: string) => Promise<unknown>,
  ): Promise<void> {
    const a = await this.alert.create({
      header: titulo,
      inputs: [
        { name: 'inicio', type: 'time', value: inicio, label: 'Início', attributes: { 'aria-label': 'Início' } },
        { name: 'fim', type: 'time', value: fim, label: 'Fim', attributes: { 'aria-label': 'Fim' } },
      ],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Salvar',
          handler: (v: { inicio: string; fim: string }) => {
            const msg = this.validar(v.inicio, v.fim, titulo === 'Editar horário' ? inicio : null);
            if (msg) {
              a.message = msg;
              return false;
            }
            void this.executar(() => salvar(v.inicio, v.fim), 'Horário salvo.');
            return true;
          },
        },
      ],
    });
    await a.present();
  }

  /** Confere formato, ordem e conflito com outros horários do mesmo dia. */
  private validar(inicio: string, fim: string, inicioOriginal: string | null): string {
    if (!HORA.test(inicio) || !HORA.test(fim)) return 'Informe início e fim no formato HH:MM.';
    if (fim <= inicio) return 'O fim precisa ser depois do início.';
    const conflito = this.horarios.find(
      (h) => h.inicio !== inicioOriginal && inicio < h.fim && fim > h.inicio,
    );
    return conflito ? `Conflita com o horário ${conflito.inicio} - ${conflito.fim}.` : '';
  }

  private async executar(acao: () => Promise<unknown>, sucesso: string): Promise<void> {
    try {
      await acao();
      await this.aviso(sucesso);
    } catch (e) {
      await this.aviso(mensagemErro(e));
    }
  }

  private async aviso(message: string): Promise<void> {
    const t = await this.toast.create({ message, duration: 2500, position: 'bottom' });
    await t.present();
  }
}

function somarHora(hhmm: string, minutos: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  const total = Math.min(h * 60 + m + minutos, 23 * 60 + 59);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
