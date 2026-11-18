import { Injectable } from '@angular/core';
import {
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth } from './firebase';
import { Perfil } from './modelos';

@Injectable({ providedIn: 'root' })
export class AuthService {
  usuario: User | null = null;
  perfil: Perfil | null = null;

  private iniciado: Promise<void>;

  constructor() {
    this.iniciado = new Promise((resolve) => {
      onAuthStateChanged(auth, async (u) => {
        this.usuario = u;
        this.perfil = u ? await this.carregarPerfil(u) : null;
        resolve();
      });
    });
  }

  /** Espera o Firebase restaurar a sessão salva. */
  async pronto(): Promise<Perfil | null> {
    await this.iniciado;
    if (auth.currentUser && (!this.perfil || this.perfil.uid !== auth.currentUser.uid)) {
      this.usuario = auth.currentUser;
      this.perfil = await this.carregarPerfil(auth.currentUser);
    }
    return this.perfil;
  }

  get admin(): boolean {
    return !!this.perfil?.admin;
  }

  /** Rota inicial depois do login: barbeiro (admin) vai para os horários, cliente para os serviços. */
  get rotaInicial(): string {
    return this.admin ? '/gerenciar-horarios' : '/servicos';
  }

  async entrar(email: string, senha: string): Promise<Perfil> {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), senha);
    return this.definirUsuario(cred.user);
  }

  async cadastrar(nome: string, telefone: string, email: string, senha: string): Promise<Perfil> {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), senha);
    await updateProfile(cred.user, { displayName: nome.trim() });
    return this.definirUsuario(cred.user, { nome: nome.trim(), telefone: telefone.trim() });
  }

  async entrarComGoogle(): Promise<Perfil> {
    const cred = await signInWithPopup(auth, new GoogleAuthProvider());
    return this.definirUsuario(cred.user);
  }

  recuperarSenha(email: string): Promise<void> {
    return sendPasswordResetEmail(auth, email.trim());
  }

  async sair(): Promise<void> {
    await signOut(auth);
    this.usuario = null;
    this.perfil = null;
  }

  private async definirUsuario(u: User, extra?: { nome: string; telefone: string }): Promise<Perfil> {
    this.usuario = u;
    this.perfil = await this.carregarPerfil(u, extra);
    return this.perfil;
  }

  /** Lê usuarios/{uid}; se não existir (primeiro acesso), cria como cliente. */
  private async carregarPerfil(u: User, extra?: { nome: string; telefone: string }): Promise<Perfil> {
    const [{ doc, getDoc, setDoc }, { db }] = await Promise.all([import('firebase/firestore'), import('./firestore')]);
    const ref = doc(db, 'usuarios', u.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { uid: u.uid, ...(snap.data() as Omit<Perfil, 'uid'>) };
    }
    const novo: Omit<Perfil, 'uid'> = {
      nome: extra?.nome || u.displayName || (u.email ?? '').split('@')[0],
      telefone: extra?.telefone || u.phoneNumber || '',
      email: u.email ?? '',
      admin: false,
    };
    await setDoc(ref, novo);
    return { uid: u.uid, ...novo };
  }
}

/** Mensagens em português para os erros mais comuns do Firebase Auth. */
export function mensagemErro(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  const msgs: Record<string, string> = {
    'auth/invalid-email': 'E-mail inválido.',
    'auth/missing-email': 'Informe o e-mail.',
    'auth/missing-password': 'Informe a senha.',
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/wrong-password': 'E-mail ou senha incorretos.',
    'auth/user-not-found': 'Não existe conta com este e-mail.',
    'auth/email-already-in-use': 'Já existe uma conta com este e-mail.',
    'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.',
    'auth/too-many-requests': 'Muitas tentativas. Aguarde um pouco e tente de novo.',
    'auth/network-request-failed': 'Sem conexão com a internet.',
    'auth/popup-closed-by-user': 'Login com Google cancelado.',
    'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Permita pop-ups e tente de novo.',
    'auth/operation-not-allowed': 'Este método de login não está ativado no Firebase.',
    'permission-denied': 'Sem permissão para esta ação.',
    unavailable: 'Sem conexão com o servidor. Tente de novo.',
  };
  return msgs[code] ?? 'Algo deu errado. Tente novamente.';
}
