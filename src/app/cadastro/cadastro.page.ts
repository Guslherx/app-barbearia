import { ChangeDetectorRef, Component } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService, mensagemErro } from '../core/auth.service';

@Component({
  selector: 'app-cadastro',
  templateUrl: './cadastro.page.html',
  styleUrls: ['./cadastro.page.scss'],
  standalone: false,
})
export class CadastroPage {
  nome = '';
  telefone = '';
  email = '';
  senha = '';
  erro = '';
  carregando = false;

  constructor(
    private cdr: ChangeDetectorRef,
    private auth: AuthService,
    private router: Router,
  ) {}

  async cadastrar(): Promise<void> {
    if (!this.nome.trim() || !this.telefone.trim() || !this.email.trim() || !this.senha) {
      this.erro = 'Preencha todos os campos.';
      return;
    }
    await this.executar(() => this.auth.cadastrar(this.nome, this.telefone, this.email, this.senha));
  }

  async google(): Promise<void> {
    await this.executar(() => this.auth.entrarComGoogle());
  }

  private async executar(acao: () => Promise<unknown>): Promise<void> {
    this.erro = '';
    this.carregando = true;
    try {
      await acao();
      await this.router.navigateByUrl(this.auth.rotaInicial, { replaceUrl: true });
    } catch (e) {
      this.erro = mensagemErro(e);
    } finally {
      this.carregando = false;
      this.cdr.markForCheck();
    }
  }
}
