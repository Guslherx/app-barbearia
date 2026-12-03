import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular/lazy';
import { Unsubscribe } from 'firebase/firestore';
import { AuthService, mensagemErro } from '../core/auth.service';
import { CarrinhoService } from '../core/carrinho.service';
import { formatarPreco, horaAtual, proximosDias } from '../core/datas';
import { HorarioIndisponivelError, HorariosService } from '../core/horarios.service';
import { Dia, Horario } from '../core/modelos';
import { SincronizacaoService } from '../core/sincronizacao.service';
import { BARBEARIA, LocalizacaoService, Posicao, formatarDistancia } from '../core/localizacao.service';

@Component({
  selector: 'app-agendamento',
  templateUrl: './agendamento.page.html',
  styleUrls: ['./agendamento.page.scss'],
  standalone: false,
})
export class AgendamentoPage implements OnInit, OnDestroy {
  dias: Dia[] = proximosDias(7);
  diaSelecionado = this.dias[0].data;
  horarios: Horario[] = [];
  horarioSelecionado: Horario | null = null;
  carregando = true;
  salvando = false;
  erro = '';

  /** GPS: distância do cliente até a barbearia. */
  distancia = '';
  localizando = false;
  private posicao?: Posicao;

  private parar?: Unsubscribe;

  constructor(
    private cdr: ChangeDetectorRef,
    public carrinho: CarrinhoService,
    private horariosService: HorariosService,
    private auth: AuthService,
    private router: Router,
    private alert: AlertController,
    private sincronizacao: SincronizacaoService,
    private local: LocalizacaoService,
  ) {}

  ngOnInit(): void {
    // Sem serviço escolhido não há o que agendar: volta para a lista.
    if (!this.carrinho.itens.length) {
      this.router.navigateByUrl('/servicos', { replaceUrl: true });
      return;
    }
    this.observar();
  }

  ngOnDestroy(): void {
    this.parar?.();
  }

  preco(v: number): string {
    return formatarPreco(v);
  }

  escolherHorario(h: Horario): void {
    this.horarioSelecionado = h;
    this.local.vibrarLeve();
  }

  /** Recurso nativo (GPS): mostra a distância até a barbearia e oferece a rota no mapa. */
  async comoChegar(): Promise<void> {
    if (this.localizando) return;
    this.localizando = true;
    this.cdr.markForCheck();
    try {
      this.posicao = await this.local.posicaoAtual();
      const km = this.local.distanciaKm(this.posicao);
      this.distancia = formatarDistancia(km);
      const minutos = Math.max(1, Math.round((km / 30) * 60)); // ~30 km/h na cidade
      const a = await this.alert.create({
        header: 'Como chegar 📍',
        message: `${BARBEARIA.endereco}. Você está a ${this.distancia} da ${BARBEARIA.nome} (cerca de ${minutos} min de carro).`,
        buttons: [
          { text: 'Fechar', role: 'cancel' },
          { text: 'Abrir no mapa', handler: () => void window.open(this.local.rotaUrl(this.posicao), '_blank', 'noopener') },
        ],
      });
      await a.present();
    } catch (e) {
      const a = await this.alert.create({
        header: 'Localização indisponível',
        message: (e as Error).message,
        buttons: [
          { text: 'Fechar', role: 'cancel' },
          { text: 'Abrir no mapa', handler: () => void window.open(this.local.rotaUrl(), '_blank', 'noopener') },
        ],
      });
      await a.present();
    } finally {
      this.localizando = false;
      this.cdr.markForCheck();
    }
  }

  selecionarDia(data: string): void {
    if (data === this.diaSelecionado) return;
    this.diaSelecionado = data;
    this.horarioSelecionado = null;
    this.observar();
  }

  private observar(): void {
    this.parar?.();
    this.carregando = true;
    this.erro = '';
    this.parar = this.horariosService.observarDisponiveis(
      this.diaSelecionado,
      (lista) => {
        // Hoje: esconde os horários que já passaram.
        const agora = horaAtual();
        this.horarios = this.diaSelecionado === this.dias[0].data ? lista.filter((h) => h.inicio > agora) : lista;
        // Se o horário escolhido foi reservado por outra pessoa, desmarca.
        if (this.horarioSelecionado && !this.horarios.some((h) => h.id === this.horarioSelecionado!.id)) {
          this.horarioSelecionado = null;
        }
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

  async confirmar(): Promise<void> {
    const perfil = this.auth.perfil;
    const h = this.horarioSelecionado;
    if (!perfil || !h) return;

    const dia = this.dias.find((d) => d.data === this.diaSelecionado)?.rotulo ?? '';

    // Sem internet: guarda o pedido e envia sozinho quando a conexão voltar (sincronização em segundo plano).
    if (!navigator.onLine) {
      await this.sincronizacao.guardar(h, dia, this.carrinho.itens);
      const a = await this.alert.create({
        header: 'Sem internet 📶',
        message: `Seu agendamento de ${dia} às ${h.inicio} foi guardado e será enviado automaticamente quando a conexão voltar.`,
        buttons: ['OK'],
        backdropDismiss: false,
      });
      await a.present();
      await a.onDidDismiss();
      this.carrinho.limpar();
      await this.router.navigateByUrl('/servicos', { replaceUrl: true });
      return;
    }

    this.salvando = true;
    try {
      await this.horariosService.reservar(h.id, perfil, this.carrinho.itens);
      this.local.vibrarSucesso();
      const a = await this.alert.create({
        header: 'Horário marcado com sucesso!',
        message: `${dia} às ${h.inicio} • ${this.carrinho.resumo}`,
        buttons: ['OK'],
        backdropDismiss: false,
      });
      await a.present();
      await a.onDidDismiss();
      this.carrinho.limpar();
      await this.router.navigateByUrl('/servicos', { replaceUrl: true });
    } catch (e) {
      const msg =
        e instanceof HorarioIndisponivelError
          ? 'Esse horário acabou de ser reservado por outra pessoa. Escolha outro.'
          : mensagemErro(e);
      const a = await this.alert.create({ header: 'Não foi possível agendar', message: msg, buttons: ['OK'] });
      await a.present();
    } finally {
      this.salvando = false;
      this.cdr.markForCheck();
    }
  }
}
