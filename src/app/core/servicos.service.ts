import { Injectable } from '@angular/core';
import { QuerySnapshot, collection, doc, getDocs, getDocsFromCache, orderBy, query, writeBatch } from 'firebase/firestore';
import { AuthService } from './auth.service';
import { db } from './firestore';
import { Servico } from './modelos';

/** Serviços iniciais, gravados no Firestore na primeira vez que o barbeiro abre o app. */
const PADRAO: Omit<Servico, 'id'>[] = [
  { nome: 'Luzes', preco: 30, duracao: 45, ordem: 1 },
  { nome: 'Barba', preco: 20, duracao: 15, ordem: 2 },
  { nome: 'Corte/Barba', preco: 60, duracao: 45, ordem: 3 },
  { nome: 'Corte Degradê / Fade', preco: 45, duracao: 45, ordem: 4 },
];

@Injectable({ providedIn: 'root' })
export class ServicosService {
  constructor(private auth: AuthService) {}

  async listar(): Promise<Servico[]> {
    const q = query(collection(db, 'servicos'), orderBy('ordem'));
    let snap: QuerySnapshot | null = null;
    try {
      // Sem internet (modo avião): usa a cópia salva no aparelho.
      snap = navigator.onLine ? await getDocs(q) : await getDocsFromCache(q);
    } catch {
      snap = null;
    }
    if (snap && !snap.empty) {
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Servico, 'id'>) }));
    }
    // Coleção vazia: o barbeiro cria os serviços padrão; o cliente vê a lista padrão.
    const lista = PADRAO.map((s, i) => ({ id: `servico-${i + 1}`, ...s }));
    if (this.auth.admin && snap && navigator.onLine) {
      const lote = writeBatch(db);
      lista.forEach(({ id, ...dados }) => lote.set(doc(db, 'servicos', id), dados));
      await lote.commit();
    }
    return lista;
  }
}
