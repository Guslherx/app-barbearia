import { Injectable } from '@angular/core';
import { Servico } from './modelos';

const CHAVE = 'carrinho-barbearia';

/** Serviços escolhidos pelo cliente, compartilhados entre Serviços e Agendamento. */
@Injectable({ providedIn: 'root' })
export class CarrinhoService {
  itens: Servico[] = [];

  constructor() {
    try {
      this.itens = JSON.parse(sessionStorage.getItem(CHAVE) ?? '[]');
    } catch {
      this.itens = [];
    }
  }

  selecionado(s: Servico): boolean {
    return this.itens.some((i) => i.id === s.id);
  }

  alternar(s: Servico): void {
    this.itens = this.selecionado(s) ? this.itens.filter((i) => i.id !== s.id) : [...this.itens, s];
    this.salvar();
  }

  limpar(): void {
    this.itens = [];
    this.salvar();
  }

  get total(): number {
    return this.itens.reduce((t, s) => t + s.preco, 0);
  }

  get duracao(): number {
    return this.itens.reduce((t, s) => t + s.duracao, 0);
  }

  get resumo(): string {
    return this.itens.map((s) => s.nome).join(' + ');
  }

  private salvar(): void {
    try {
      sessionStorage.setItem(CHAVE, JSON.stringify(this.itens));
    } catch {
      /* ignora */
    }
  }
}
