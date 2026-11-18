import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService, mensagemErro } from '../core/auth.service';
import { AvisosService } from '../core/avisos.service';
import { CarrinhoService } from '../core/carrinho.service';
import { formatarPreco } from '../core/datas';
import { Servico } from '../core/modelos';
import { ServicosService } from '../core/servicos.service';

@Component({
  selector: 'app-servicos',
  templateUrl: './servicos.page.html',
  styleUrls: ['./servicos.page.scss'],
  standalone: false,
})
export class ServicosPage implements OnInit {
  servicos: Servico[] = [];
  carregando = true;
  erro = '';

  constructor(
    private cdr: ChangeDetectorRef,
    private servicosService: ServicosService,
    public carrinho: CarrinhoService,
    private auth: AuthService,
    private router: Router,
    public avisos: AvisosService,
  ) {}

  get admin(): boolean {
    return this.auth.admin;
  }

  get nomeUsuario(): string {
    return (this.auth.perfil?.nome ?? '').split(' ')[0];
  }

  async ngOnInit(): Promise<void> {
    this.avisos.iniciar(); // contador no ícone + notificações
    try {
      this.servicos = await this.servicosService.listar();
    } catch (e) {
      this.erro = mensagemErro(e);
    } finally {
      this.carregando = false;
      this.cdr.markForCheck();
    }
  }

  /** O Ionic reaproveita esta tela ao voltar do agendamento: redesenha com o carrinho atual. */
  ionViewWillEnter(): void {
    this.avisos.iniciar();
    this.cdr.markForCheck();
  }

  preco(v: number): string {
    return formatarPreco(v);
  }

  avancar(): void {
    this.router.navigateByUrl('/agendamento');
  }

  async ativarNotificacoes(): Promise<void> {
    await this.avisos.pedirPermissao();
    this.cdr.markForCheck();
  }

  async sair(): Promise<void> {
    this.carrinho.limpar();
    this.avisos.encerrar();
    await this.auth.sair();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
