export interface Perfil {
  uid: string;
  nome: string;
  telefone: string;
  email: string;
  admin: boolean;
}

export interface Servico {
  id: string;
  nome: string;
  preco: number;
  duracao: number; // minutos
  ordem: number;
}

export type StatusHorario = 'disponivel' | 'agendado';

export interface Horario {
  id: string;
  data: string; // AAAA-MM-DD
  inicio: string; // HH:MM
  fim: string; // HH:MM
  status: StatusHorario;
  clienteId?: string;
  clienteNome?: string;
  servicos?: string[];
  total?: number;
  duracao?: number;
}

export interface Dia {
  data: string; // AAAA-MM-DD
  rotulo: string; // ex.: "Hoje (18/Nov)"
}
