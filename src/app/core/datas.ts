import { Dia } from './modelos';

const pad = (n: number) => String(n).padStart(2, '0');

export function dataISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function horaAtual(): string {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Próximos `qtd` dias a partir de hoje, com rótulos como "Hoje (18/Nov)". */
export function proximosDias(qtd = 7): Dia[] {
  const dias: Dia[] = [];
  const hoje = new Date();
  for (let i = 0; i < qtd; i++) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + i);
    const diaMes = `${pad(d.getDate())}/${capitalizar(d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''))}`;
    const nome =
      i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : capitalizar(d.toLocaleDateString('pt-BR', { weekday: 'long' }).split('-')[0]);
    dias.push({ data: dataISO(d), rotulo: `${nome} (${diaMes})` });
  }
  return dias;
}

function capitalizar(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function formatarPreco(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** "2026-12-05" → "Sábado, 05/12" (ou "Hoje, 05/12" / "Amanhã, 06/12"). */
export function rotuloData(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number);
  const data = new Date(a, m - 1, d);
  const hoje = new Date();
  const diff = Math.round((data.getTime() - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).getTime()) / 86400000);
  const nome =
    diff === 0 ? 'Hoje' : diff === 1 ? 'Amanhã' : capitalizar(data.toLocaleDateString('pt-BR', { weekday: 'long' }).split('-')[0]);
  return `${nome}, ${pad(d)}/${pad(m)}`;
}
