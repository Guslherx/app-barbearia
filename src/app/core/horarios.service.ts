import { Injectable } from '@angular/core';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from './firestore';
import { Horario, Perfil, Servico } from './modelos';

const col = () => collection(db, 'horarios');
const ordenar = (lista: Horario[]) => lista.sort((a, b) => a.inicio.localeCompare(b.inicio));

export class HorarioIndisponivelError extends Error {}

@Injectable({ providedIn: 'root' })
export class HorariosService {
  /** Barbeiro: todos os horários do dia, atualizados em tempo real. */
  observarDia(data: string, cb: (h: Horario[]) => void, erro: (e: unknown) => void): Unsubscribe {
    return onSnapshot(
      query(col(), where('data', '==', data)),
      (snap) => cb(ordenar(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Horario, 'id'>) })))),
      erro,
    );
  }

  /** Cliente: só os horários livres do dia, atualizados em tempo real. */
  observarDisponiveis(data: string, cb: (h: Horario[]) => void, erro: (e: unknown) => void): Unsubscribe {
    return onSnapshot(
      query(col(), where('data', '==', data), where('status', '==', 'disponivel')),
      (snap) => cb(ordenar(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Horario, 'id'>) })))),
      erro,
    );
  }

  adicionar(data: string, inicio: string, fim: string): Promise<unknown> {
    return addDoc(col(), { data, inicio, fim, status: 'disponivel' });
  }

  editar(id: string, inicio: string, fim: string): Promise<void> {
    return updateDoc(doc(db, 'horarios', id), { inicio, fim });
  }

  /** Cliente: os próprios agendamentos (próximos e anteriores), atualizados em tempo real. */
  observarDoCliente(uid: string, cb: (h: Horario[]) => void, erro: (e: unknown) => void): Unsubscribe {
    return onSnapshot(
      query(col(), where('clienteId', '==', uid)),
      (snap) =>
        cb(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Horario, 'id'>) }))
            .filter((h) => h.status === 'agendado')
            .sort((a, b) => (a.data + a.inicio).localeCompare(b.data + b.inicio)),
        ),
      erro,
    );
  }

  /** Volta um horário agendado para disponível (cancelamento pelo barbeiro ou pelo próprio cliente). */
  liberar(id: string): Promise<void> {
    return updateDoc(doc(db, 'horarios', id), {
      status: 'disponivel',
      clienteId: null,
      clienteNome: null,
      servicos: null,
      total: null,
      duracao: null,
      agendadoEm: null,
    });
  }

  excluir(id: string): Promise<void> {
    return deleteDoc(doc(db, 'horarios', id));
  }

  /** Reserva o horário numa transação, para dois clientes não marcarem o mesmo horário. */
  async reservar(id: string, cliente: Perfil, servicos: Servico[]): Promise<void> {
    const ref = doc(db, 'horarios', id);
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data()['status'] !== 'disponivel') {
          throw new HorarioIndisponivelError();
        }
        tx.update(ref, {
          status: 'agendado',
          clienteId: cliente.uid,
          clienteNome: cliente.nome,
          servicos: servicos.map((s) => s.nome),
          total: servicos.reduce((t, s) => t + s.preco, 0),
          duracao: servicos.reduce((t, s) => t + s.duracao, 0),
          agendadoEm: serverTimestamp(),
        });
      });
    } catch (e) {
      // Se outro cliente reservou antes, as regras negam a leitura (permission-denied).
      if (e instanceof HorarioIndisponivelError || (e as { code?: string })?.code === 'permission-denied') {
        throw new HorarioIndisponivelError();
      }
      throw e;
    }
  }
}
