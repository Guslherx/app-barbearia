import { Injectable } from '@angular/core';
import { Geolocation } from '@capacitor/geolocation';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

/** Endereço da barbearia: Rua Luís Seabra Sobrinho, Vila Nova Suíça, Nova Lima - MG (CEP 34002-306). */
export const BARBEARIA = {
  nome: 'Barbearia VIP',
  endereco: 'Rua Luís Seabra Sobrinho, Vila Nova Suíça, Nova Lima - MG',
  lat: -20.01207,
  lng: -43.838143,
};

export interface Posicao {
  lat: number;
  lng: number;
}

/**
 * Recursos nativos do aparelho:
 * - GPS (Capacitor Geolocation): localização do cliente e distância até a barbearia.
 * - Vibração (Capacitor Haptics): resposta tátil ao escolher e confirmar o horário.
 * No navegador os plugins usam as APIs da Web (geolocation / vibrate); no app nativo, as do sistema.
 */
@Injectable({ providedIn: 'root' })
export class LocalizacaoService {
  /** Pede permissão e lê a posição atual pelo GPS. */
  async posicaoAtual(): Promise<Posicao> {
    try {
      const p = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
      return { lat: p.coords.latitude, lng: p.coords.longitude };
    } catch (e) {
      throw new Error(mensagemLocalizacao(e));
    }
  }

  /** Distância em linha reta até a barbearia, em km (fórmula de Haversine). */
  distanciaKm(de: Posicao, ate: Posicao = BARBEARIA): number {
    const R = 6371;
    const rad = (g: number) => (g * Math.PI) / 180;
    const dLat = rad(ate.lat - de.lat);
    const dLng = rad(ate.lng - de.lng);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(de.lat)) * Math.cos(rad(ate.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  /** Link de rota no Google Maps (abre o app de mapas no celular). */
  rotaUrl(origem?: Posicao): string {
    const params = new URLSearchParams({ api: '1', destination: `${BARBEARIA.lat},${BARBEARIA.lng}` });
    if (origem) params.set('origin', `${origem.lat},${origem.lng}`);
    return `https://www.google.com/maps/dir/?${params}`;
  }

  /** Toque leve (ex.: ao escolher um horário). */
  vibrarLeve(): void {
    Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined);
  }

  /** Vibração de sucesso (ex.: agendamento confirmado). */
  vibrarSucesso(): void {
    Haptics.notification({ type: NotificationType.Success }).catch(() => undefined);
  }
}

export function formatarDistancia(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`;
}

function mensagemLocalizacao(e: unknown): string {
  const code = (e as { code?: number | string })?.code;
  const msg = String((e as { message?: string })?.message ?? '').toLowerCase();
  if (code === 1 || msg.includes('denied') || msg.includes('permission')) {
    return 'Permita o acesso à localização nas configurações do navegador para ver a distância.';
  }
  if (code === 3 || msg.includes('timeout')) return 'O GPS demorou para responder. Tente de novo.';
  if (msg.includes('not available') || msg.includes('not supported')) return 'Este aparelho não tem GPS disponível.';
  return 'Não foi possível obter sua localização.';
}
