import { ChangeDetectorRef, Component } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController, ToastController } from '@ionic/angular/lazy';
import { AuthService, mensagemErro } from '../core/auth.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: false,
})
export class LoginPage {
  email = '';
  senha = '';
  erro = '';
  carregando = false;

  constructor(
    private cdr: ChangeDetectorRef,
    private auth: AuthService,
    private router: Router,
    private alert: AlertController,
    private toast: ToastController,
  ) {}

  async entrar(): Promise<void> {
    if (!this.email || !this.senha) {
      this.erro = 'Preencha e-mail e senha.';
      return;
    }
    await this.executar(() => this.auth.entrar(this.email, this.senha));
  }

  async google(): Promise<void> {
    await this.executar(() => this.auth.entrarComGoogle());
  }

  async esqueciSenha(): Promise<void> {
    const a = await this.alert.create({
      header: 'Recuperar senha',
      message: 'Enviaremos um link para redefinir sua senha.',
      inputs: [{ name: 'email', type: 'email', placeholder: 'Seu e-mail', value: this.email }],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Enviar',
          handler: (v: { email: string }) => {
            this.auth
              .recuperarSenha(v.email)
              .then(() => this.aviso('Se o e-mail estiver cadastrado, você vai receber o link em instantes.'))
              .catch((e) => this.aviso(mensagemErro(e)));
          },
        },
      ],
    });
    await a.present();
  }

  private async executar(acao: () => Promise<unknown>): Promise<void> {
    this.erro = '';
    this.carregando = true;
    try {
      await acao();
      this.senha = '';
      await this.router.navigateByUrl(this.auth.rotaInicial, { replaceUrl: true });
    } catch (e) {
      this.erro = mensagemErro(e);
    } finally {
      this.carregando = false;
      this.cdr.markForCheck();
    }
  }

  private async aviso(message: string): Promise<void> {
    const t = await this.toast.create({ message, duration: 3500, position: 'bottom' });
    await t.present();
  }
}
