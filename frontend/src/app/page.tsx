'use client';

import { useEffect, useMemo, useState } from 'react';
import { IoBarChart } from 'react-icons/io5';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';

import Menu from '@/components/menu/menu';
import ActionButton from '@/components/buttons/actionButton';
import FilterMetrics from '@/components/forms/filterMetrics';
import MetricsTable from '@/components/tables/metricsTable';
import {
  supabase,
  CardapioViewItem,
  VotoItem,
  DIAS_SEMANA,
  TURNOS_CONFIG,
} from '@/lib/supabase';

function TooltipRefeicao({ active, payload, label }: any) {
  if (!active || !payload || payload.length === 0) return null;

  const prato = payload[0]?.payload?.prato;

  return (
    <div className="bg-zinc-800 text-zinc-100 p-3 rounded-lg shadow-xl border border-zinc-600 text-xs space-y-1.5">
      <p className="font-bold text-sm text-white">{label}</p>
      {prato && (
        <p className="text-zinc-300 border-b border-zinc-600 pb-1.5">
          Prato: <span className="font-semibold text-white">{prato}</span>
        </p>
      )}
      <div className="space-y-0.5 pt-0.5">
        {payload.map((entry: any) => (
          <p key={entry.name} className="flex justify-between gap-4">
            <span style={{ color: entry.color }} className="font-semibold">
              {entry.name}:
            </span>
            <span className="font-bold">{entry.value}</span>
          </p>
        ))}
      </div>
    </div>
  );
}

export default function MetricasPage() {
  const [cardapios, setCardapios] = useState<CardapioViewItem[]>([]);
  const [votos, setVotos] = useState<VotoItem[]>([]);
  const [pratos, setPratos] = useState<{ id: number; nome: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const [dataFiltro, setDataFiltro] = useState<string>('');
  const [pratoFiltro, setPratoFiltro] = useState<string>('todos');

  const fetchDados = async () => {
    setLoading(true);
    const [resView, resVotos, resPratos] = await Promise.all([
      supabase.from('vw_totem_ativo').select('*'),
      supabase.from('votos').select('*'),
      supabase.from('pratos').select('id, nome'),
    ]);

    if (resView.data) setCardapios(resView.data);
    if (resVotos.data) setVotos(resVotos.data);
    if (resPratos.data) setPratos(resPratos.data);
    setLoading(false);
  };

  useEffect(() => {
    fetchDados();
  }, []);

  const mapaCardapio = useMemo(() => {
    const map = new Map<number, CardapioViewItem>();
    cardapios.forEach((c) => map.set(c.cardapio_id, c));
    return map;
  }, [cardapios]);

  const mapaPratos = useMemo(() => {
    const map = new Map<number, string>();
    pratos.forEach((p) => map.set(p.id, p.nome));
    return map;
  }, [pratos]);

  // Resolve o nome real do prato registrado naquele voto
  const getPratoDoVoto = (v: VotoItem): string => {
    if (v.prato_id && mapaPratos.has(v.prato_id)) {
      return mapaPratos.get(v.prato_id)!;
    }
    return mapaCardapio.get(v.cardapio_id)?.nome_prato || 'Não definido';
  };

  // Lista única de pratos para o dropdown
  const listaPratos = useMemo(() => {
    const nomes = new Set<string>();
    pratos.forEach((p) => nomes.add(p.nome));
    votos.forEach((v) => {
      const nome = getPratoDoVoto(v);
      if (nome && nome !== 'Não definido') nomes.add(nome);
    });
    return Array.from(nomes).sort();
  }, [pratos, votos, mapaPratos, mapaCardapio]);

  // Votos filtrados pela data exata e pelo prato real do voto
  const votosFiltrados = useMemo(() => {
    return votos.filter((v) => {
      const passaData = dataFiltro === '' || v.data_voto === dataFiltro;
      const passaPrato =
        pratoFiltro === 'todos' || getPratoDoVoto(v) === pratoFiltro;

      return passaData && passaPrato;
    });
  }, [votos, mapaCardapio, mapaPratos, dataFiltro, pratoFiltro]);

  // Gráfico 1: As 3 Refeições juntas
  const dadosTresRefeicoes = useMemo(() => {
    const diaSemanaDaData = dataFiltro
      ? new Date(`${dataFiltro}T12:00:00`).getDay()
      : null;

    return TURNOS_CONFIG.map((t) => {
      const votosTurno = votosFiltrados.filter((v) => {
        const card = mapaCardapio.get(v.cardapio_id);
        return card?.turno === t.slug;
      });

      let nomePrato = 'Não definido';
      if (pratoFiltro !== 'todos') {
        nomePrato = pratoFiltro;
      } else if (votosTurno.length > 0) {
        const pratosUnicos = Array.from(
          new Set(votosTurno.map((v) => getPratoDoVoto(v)))
        );
        nomePrato = pratosUnicos.join(', ');
      } else if (diaSemanaDaData !== null) {
        const cardDia = cardapios.find(
          (c) => c.dia_semana === diaSemanaDaData && c.turno === t.slug
        );
        nomePrato = cardDia?.nome_prato || 'Sem votos no período';
      } else {
        nomePrato = 'Sem votos no período';
      }

      return {
        refeicao: t.label,
        prato: nomePrato,
        Positivo: votosTurno.filter((v) => v.tipo === 'positivo').length,
        Neutro: votosTurno.filter((v) => v.tipo === 'neutro').length,
        Negativo: votosTurno.filter((v) => v.tipo === 'negativo').length,
      };
    });
  }, [votosFiltrados, mapaCardapio, mapaPratos, cardapios, dataFiltro, pratoFiltro]);

  // Gráfico 2: Desempenho Geral por Prato
  const dadosPorPrato = useMemo(() => {
    const agrupado: Record<
      string,
      { prato: string; Positivo: number; Neutro: number; Negativo: number }
    > = {};

    votosFiltrados.forEach((v) => {
      const nome = getPratoDoVoto(v);

      if (!agrupado[nome]) {
        agrupado[nome] = {
          prato: nome,
          Positivo: 0,
          Neutro: 0,
          Negativo: 0,
        };
      }
      if (v.tipo === 'positivo') agrupado[nome].Positivo++;
      if (v.tipo === 'neutro') agrupado[nome].Neutro++;
      if (v.tipo === 'negativo') agrupado[nome].Negativo++;
    });

    return Object.values(agrupado);
  }, [votosFiltrados, mapaCardapio, mapaPratos]);

  // Tabela detalhada agrupada por data real e prato real
  const linhasTabela = useMemo(() => {
    const agrupado = new Map<
      string,
      {
        dataRaw: string;
        dia: string;
        turno: string;
        prato: string;
        Positivo: number;
        Neutro: number;
        Negativo: number;
      }
    >();

    votosFiltrados.forEach((v) => {
      const card = mapaCardapio.get(v.cardapio_id);
      if (!card) return;

      const nomePratoReal = getPratoDoVoto(v);
      const chave = `${v.data_voto}_${v.cardapio_id}_${v.prato_id ?? 0}`;

      if (!agrupado.has(chave)) {
        const [ano, mes, diaNum] = v.data_voto.split('-');
        const diaSemanaNome =
          DIAS_SEMANA.find((d) => d.valor === card.dia_semana)?.nome || '';

        agrupado.set(chave, {
          dataRaw: v.data_voto,
          dia: `${diaNum}/${mes}/${ano} (${diaSemanaNome})`,
          turno: card.turno_label,
          prato: nomePratoReal,
          Positivo: 0,
          Neutro: 0,
          Negativo: 0,
        });
      }

      const item = agrupado.get(chave)!;
      if (v.tipo === 'positivo') item.Positivo++;
      if (v.tipo === 'neutro') item.Neutro++;
      if (v.tipo === 'negativo') item.Negativo++;
    });

    return Array.from(agrupado.values()).sort((a, b) =>
      b.dataRaw.localeCompare(a.dataRaw)
    );
  }, [votosFiltrados, mapaCardapio, mapaPratos]);

  const totais = useMemo(() => {
    const pos = votosFiltrados.filter((v) => v.tipo === 'positivo').length;
    const neu = votosFiltrados.filter((v) => v.tipo === 'neutro').length;
    const neg = votosFiltrados.filter((v) => v.tipo === 'negativo').length;
    return { pos, neu, neg, total: votosFiltrados.length };
  }, [votosFiltrados]);

  return (
    <div className="flex bg-zinc-100 min-h-screen">
      <Menu />

      <main className="m-5 mb-8 w-full">
        <div className="flex justify-between items-center">
          <div className="flex gap-2 items-center text-zinc-800">
            <IoBarChart className="text-[30px]" />
            <h1 className="text-2xl font-bold">Métricas de Avaliação</h1>
          </div>
          <ActionButton onClick={fetchDados} disabled={loading}>
            {loading ? 'Atualizando...' : 'Atualizar dados'}
          </ActionButton>
        </div>

        <FilterMetrics
          dataFiltro={dataFiltro}
          setDataFiltro={setDataFiltro}
          pratoFiltro={pratoFiltro}
          setPratoFiltro={setPratoFiltro}
          listaPratos={listaPratos}
        />

        {/* Cards Rápidos */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-zinc-200 p-4 rounded-xl shadow-md">
            <p className="text-xs font-semibold text-zinc-600 uppercase">Total de Votos</p>
            <p className="text-2xl font-bold text-zinc-900 mt-1">{totais.total}</p>
          </div>
          <div className="bg-zinc-200 p-4 rounded-xl shadow-md">
            <p className="text-xs font-semibold text-emerald-700 uppercase">Positivos</p>
            <p className="text-2xl font-bold text-emerald-700 mt-1">{totais.pos}</p>
          </div>
          <div className="bg-zinc-200 p-4 rounded-xl shadow-md">
            <p className="text-xs font-semibold text-amber-600 uppercase">Neutros</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{totais.neu}</p>
          </div>
          <div className="bg-zinc-200 p-4 rounded-xl shadow-md">
            <p className="text-xs font-semibold text-red-700 uppercase">Negativos</p>
            <p className="text-2xl font-bold text-red-700 mt-1">{totais.neg}</p>
          </div>
        </div>

        {/* Área dos Gráficos */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div className="bg-zinc-200 p-5 rounded-xl shadow-md">
            <h2 className="font-bold text-zinc-800 mb-1">
              As 3 Refeições (Desjejum, Almoço e Jantar)
            </h2>
            <p className="text-xs text-zinc-600 mb-4">
              Passe o mouse sobre as barras para ver o prato servido
            </p>
            <div className="h-72 bg-zinc-100 p-2 rounded-lg">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dadosTresRefeicoes}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#d4d4d8" />
                  <XAxis dataKey="refeicao" fontSize={12} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip content={<TooltipRefeicao />} />
                  <Legend />
                  <Bar dataKey="Positivo" fill="#15803d" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Neutro" fill="#d97706" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Negativo" fill="#b91c1c" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-zinc-200 p-5 rounded-xl shadow-md">
            <h2 className="font-bold text-zinc-800 mb-1">
              Desempenho Geral por Prato
            </h2>
            <p className="text-xs text-zinc-600 mb-4">
              Avaliações acumuladas de cada prato
            </p>
            <div className="h-72 bg-zinc-100 p-2 rounded-lg">
              {dadosPorPrato.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-zinc-500">
                  Sem votos registrados para este filtro.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dadosPorPrato}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#d4d4d8" />
                    <XAxis dataKey="prato" fontSize={12} />
                    <YAxis allowDecimals={false} fontSize={12} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Positivo" fill="#15803d" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Neutro" fill="#d97706" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Negativo" fill="#b91c1c" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        <MetricsTable linhas={linhasTabela} />
      </main>
    </div>
  );
}