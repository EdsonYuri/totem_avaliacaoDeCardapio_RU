import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type TurnoSlug = 'desjejum' | 'almoco' | 'jantar';

export interface PratoItem {
  id: number;
  nome: string;
}

export interface CardapioViewItem {
  cardapio_id: number;
  dia_semana: number; // 0 = Domingo ... 6 = Sábado
  turno: TurnoSlug;
  turno_label: string;
  nome_prato: string;
  link_avaliacao: string;
}

export interface VotoItem {
  id: number;
  cardapio_id: number;
  prato_id: number | null;
  tipo: 'positivo' | 'neutro' | 'negativo';
  data_voto: string;
  created_at: string;
}

export const DIAS_SEMANA: { valor: number; nome: string }[] = [
  { valor: 0, nome: 'Domingo' },
  { valor: 1, nome: 'Segunda-feira' },
  { valor: 2, nome: 'Terça-feira' },
  { valor: 3, nome: 'Quarta-feira' },
  { valor: 4, nome: 'Quinta-feira' },
  { valor: 5, nome: 'Sexta-feira' },
  { valor: 6, nome: 'Sábado' },
];

export const TURNOS_CONFIG: { slug: TurnoSlug; label: string }[] = [
  { slug: 'desjejum', label: 'Desjejum' },
  { slug: 'almoco', label: 'Almoço' },
  { slug: 'jantar', label: 'Jantar' },
];