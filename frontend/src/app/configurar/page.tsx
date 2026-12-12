'use client';

import { useEffect, useState } from 'react';
import { MdRestaurantMenu, MdEdit, MdDelete, MdCheck, MdClose } from 'react-icons/md';
import { IoQrCodeOutline, IoAddCircleOutline } from 'react-icons/io5';

import Menu from '@/components/menu/menu';
import ActionButton from '@/components/buttons/actionButton';
import {
  supabase,
  PratoItem,
  DIAS_SEMANA,
  TURNOS_CONFIG,
  TurnoSlug,
} from '@/lib/supabase';

interface CardapioRow {
  id: number;
  dia_semana: number;
  turno: TurnoSlug;
  prato_id: number | null;
  link_avaliacao: string;
}

export default function ConfigurarPage() {
  // Estados gerais
  const [pratos, setPratos] = useState<PratoItem[]>([]);
  const [diaSelecionado, setDiaSelecionado] = useState<number>(1);
  const [selecoesTurno, setSelecoesTurno] = useState<Record<TurnoSlug, string>>({
    desjejum: '',
    almoco: '',
    jantar: '',
  });

  // Link global do QR Code
  const [linkGlobalQr, setLinkGlobalQr] = useState<string>('https://ru.ufrn.br/avaliar');
  const [salvandoQr, setSalvandoQr] = useState(false);

  // CRUD de Pratos
  const [novoPratoNome, setNovoPratoNome] = useState('');
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [editandoNome, setEditandoNome] = useState('');

  // Feedback e loading
  const [loading, setLoading] = useState(true);
  const [salvandoDia, setSalvandoDia] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  // 1. Carrega catálogo de pratos e link global atual
  const carregarPratosELink = async () => {
    const [resPratos, resLink] = await Promise.all([
      supabase.from('pratos').select('*').order('nome', { ascending: true }),
      supabase.from('cardapio').select('link_avaliacao').limit(1).maybeSingle(),
    ]);

    if (resPratos.data) setPratos(resPratos.data);
    if (resLink.data?.link_avaliacao) {
      setLinkGlobalQr(resLink.data.link_avaliacao);
    }
  };

  // 2. Carrega os pratos selecionados para o dia da semana escolhido
  const carregarProgramacaoDia = async (dia: number) => {
    setLoading(true);
    const { data, error } = await supabase
      .from('cardapio')
      .select('*')
      .eq('dia_semana', dia);

    if (error) {
      setMensagem({ tipo: 'erro', texto: 'Erro ao carregar dia: ' + error.message });
      setLoading(false);
      return;
    }

    const estado: Record<TurnoSlug, string> = {
      desjejum: '',
      almoco: '',
      jantar: '',
    };

    (data as CardapioRow[])?.forEach((row) => {
      if (row.turno in estado) {
        estado[row.turno] = row.prato_id ? String(row.prato_id) : '';
      }
    });

    setSelecoesTurno(estado);
    setLoading(false);
  };

  useEffect(() => {
    carregarPratosELink();
  }, []);

  useEffect(() => {
    carregarProgramacaoDia(diaSelecionado);
  }, [diaSelecionado]);

  // --- AÇÃO 1: Salvar Link Global do QR Code para TODOS os dias e turnos ---
  const salvarLinkGlobal = async (e: React.FormEvent) => {
    e.preventDefault();
    const linkLimpo = linkGlobalQr.trim();
    if (!linkLimpo) return;

    setSalvandoQr(true);
    setMensagem(null);

    const { error } = await supabase
      .from('cardapio')
      .update({ link_avaliacao: linkLimpo })
      .gte('dia_semana', 0); // Atualiza todas as linhas (dias 0 a 6)

    if (error) {
      setMensagem({ tipo: 'erro', texto: 'Erro ao atualizar link do QR Code: ' + error.message });
    } else {
      setMensagem({
        tipo: 'ok',
        texto: 'Link global do QR Code atualizado para todos os dias e refeições!',
      });
    }
    setSalvandoQr(false);
  };

  // --- AÇÃO 2: Salvar Pratos escolhidos nos selects do dia ---
  const salvarCardapioDia = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvandoDia(true);
    setMensagem(null);

    try {
      for (const turnoInfo of TURNOS_CONFIG) {
        const valorSelect = selecoesTurno[turnoInfo.slug];
        const pratoId = valorSelect ? Number(valorSelect) : null;

        const { error } = await supabase.from('cardapio').upsert(
          {
            dia_semana: diaSelecionado,
            turno: turnoInfo.slug,
            prato_id: pratoId,
            link_avaliacao: linkGlobalQr.trim() || 'https://ru.ufrn.br/avaliar',
          },
          { onConflict: 'dia_semana,turno' }
        );

        if (error) throw error;
      }

      setMensagem({
        tipo: 'ok',
        texto: 'Cardápio do dia atualizado com sucesso!',
      });
      await carregarProgramacaoDia(diaSelecionado);
    } catch (err: any) {
      setMensagem({
        tipo: 'erro',
        texto: 'Erro ao salvar cardápio: ' + (err.message || 'falha inesperada.'),
      });
    } finally {
      setSalvandoDia(false);
    }
  };

  // --- AÇÃO 3: CRUD de Pratos ---
  const criarPrato = async (e: React.FormEvent) => {
    e.preventDefault();
    const nome = novoPratoNome.trim();
    if (!nome) return;

    setMensagem(null);
    const { error } = await supabase.from('pratos').insert([{ nome }]);

    if (error) {
      setMensagem({
        tipo: 'erro',
        texto: error.code === '23505'
          ? 'Já existe um prato cadastrado com esse nome.'
          : 'Erro ao cadastrar prato: ' + error.message,
      });
      return;
    }

    setNovoPratoNome('');
    setMensagem({ tipo: 'ok', texto: `Prato "${nome}" cadastrado!` });
    await carregarPratosELink();
  };

  const iniciarEdicao = (prato: PratoItem) => {
    setEditandoId(prato.id);
    setEditandoNome(prato.nome);
  };

  const confirmarEdicao = async (id: number) => {
    const nome = editandoNome.trim();
    if (!nome) return;

    const { error } = await supabase
      .from('pratos')
      .update({ nome })
      .eq('id', id);

    if (error) {
      setMensagem({ tipo: 'erro', texto: 'Erro ao renomear prato: ' + error.message });
      return;
    }

    setEditandoId(null);
    setMensagem({ tipo: 'ok', texto: 'Prato atualizado com sucesso!' });
    await carregarPratosELink();
  };

  const excluirPrato = async (prato: PratoItem) => {
    const { error } = await supabase.from('pratos').delete().eq('id', prato.id);

    if (error) {
      setMensagem({ tipo: 'erro', texto: 'Erro ao excluir prato: ' + error.message });
      return;
    }

    setMensagem({ tipo: 'ok', texto: `Prato "${prato.nome}" removido.` });
    await carregarPratosELink();
    await carregarProgramacaoDia(diaSelecionado);
  };

  return (
    <div className="flex bg-zinc-100 min-h-screen">
      <Menu />

      <main className="m-5 mb-10 w-full max-w-6xl space-y-8">
        {/* Cabeçalho */}
        <div className="flex gap-2 items-center text-zinc-800">
          <MdRestaurantMenu className="text-[30px]" />
          <h1 className="text-2xl font-bold">Configurar Cardápio & QR Code</h1>
        </div>

        {/* Mensagem Global de Feedback */}
        {mensagem && (
          <div
            className={`p-3.5 rounded-xl border font-medium shadow-sm ${
              mensagem.tipo === 'ok'
                ? 'bg-zinc-200 border-emerald-600 text-emerald-900'
                : 'bg-zinc-200 border-red-600 text-red-900'
            }`}
          >
            {mensagem.texto}
          </div>
        )}

        {/* BLOCO 1: Link Global do QR Code */}
        <section className="bg-zinc-200 p-5 rounded-xl shadow-md">
          <div className="flex items-center gap-2 mb-2 text-zinc-800">
            <IoQrCodeOutline className="text-xl" />
            <h2 className="font-bold text-lg">Link Global do QR Code</h2>
          </div>
          <p className="text-xs text-zinc-600 mb-4">
            Este link será exibido no QR Code do totem para todos os dias e refeições.
          </p>

          <form onSubmit={salvarLinkGlobal} className="flex flex-col sm:flex-row gap-3">
            <input
              type="url"
              required
              placeholder="https://forms.gle/..."
              value={linkGlobalQr}
              onChange={(e) => setLinkGlobalQr(e.target.value)}
              className="flex-1 bg-zinc-600 placeholder:text-zinc-300 text-zinc-100 border-none px-3 py-2 rounded-md shadow-md focus:outline-zinc-900"
            />
            <ActionButton type="submit" disabled={salvandoQr}>
              {salvandoQr ? 'Aplicando...' : 'Aplicar para todos os dias'}
            </ActionButton>
          </form>
        </section>

        {/* Grid com Programação Semanal (esquerda) + CRUD de Pratos (direita) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* BLOCO 2: Escolher pratos do dia da semana (7 colunas) */}
          <section className="lg:col-span-7 bg-zinc-200 p-5 rounded-xl shadow-md space-y-5">
            <div>
              <h2 className="font-bold text-lg text-zinc-800 mb-3">
                Programação por Dia da Semana
              </h2>
              <div className="flex flex-wrap gap-2">
                {DIAS_SEMANA.map((dia) => (
                  <button
                    key={dia.valor}
                    type="button"
                    onClick={() => setDiaSelecionado(dia.valor)}
                    className={`px-3 py-1.5 rounded-xl text-sm font-medium shadow-md transition duration-200 cursor-pointer ${
                      diaSelecionado === dia.valor
                        ? 'bg-zinc-700 text-zinc-100'
                        : 'bg-zinc-300 text-zinc-800 hover:bg-zinc-400'
                    }`}
                  >
                    {dia.nome}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={salvarCardapioDia} className="space-y-4">
              {loading ? (
                <p className="text-sm text-zinc-600 py-4">Carregando turnos...</p>
              ) : (
                TURNOS_CONFIG.map((turno) => (
                  <div
                    key={turno.slug}
                    className="bg-zinc-100 p-4 rounded-lg shadow-sm space-y-1.5"
                  >
                    <div className="flex justify-between items-center">
                      <label
                        htmlFor={`select-${turno.slug}`}
                        className="font-bold text-zinc-800"
                      >
                        {turno.label}
                      </label>
                      <span className="text-xs text-zinc-500 font-mono">
                        {turno.slug}
                      </span>
                    </div>

                    <select
                      id={`select-${turno.slug}`}
                      value={selecoesTurno[turno.slug]}
                      onChange={(e) =>
                        setSelecoesTurno((prev) => ({
                          ...prev,
                          [turno.slug]: e.target.value,
                        }))
                      }
                      className="w-full bg-zinc-600 text-zinc-100 border-none px-3 py-2 rounded-md shadow-md focus:outline-zinc-900"
                    >
                      <option value="">-- Não definido --</option>
                      {pratos.map((prato) => (
                        <option key={prato.id} value={prato.id}>
                          {prato.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                ))
              )}

              <div className="flex justify-end pt-2">
                <ActionButton type="submit" disabled={salvandoDia || loading}>
                  {salvandoDia ? 'Salvando...' : 'Salvar Programação do Dia'}
                </ActionButton>
              </div>
            </form>
          </section>

          {/* BLOCO 3: CRUD do Catálogo de Pratos (5 colunas) */}
          <section className="lg:col-span-5 bg-zinc-200 p-5 rounded-xl shadow-md space-y-4">
            <h2 className="font-bold text-lg text-zinc-800">
              Catálogo de Pratos ({pratos.length})
            </h2>

            {/* Formulário de Criação */}
            <form onSubmit={criarPrato} className="flex gap-2">
              <input
                type="text"
                placeholder="Nome do novo prato..."
                value={novoPratoNome}
                onChange={(e) => setNovoPratoNome(e.target.value)}
                className="flex-1 bg-zinc-600 placeholder:text-zinc-300 text-zinc-100 border-none px-3 py-1.5 rounded-md shadow-md focus:outline-zinc-900"
              />
              <button
                type="submit"
                title="Adicionar prato"
                className="flex items-center gap-1 bg-zinc-600 hover:bg-zinc-700 text-zinc-100 px-3 py-1.5 rounded-xl shadow-md font-medium transition cursor-pointer"
              >
                <IoAddCircleOutline className="text-lg" />
                <span>Add</span>
              </button>
            </form>

            {/* Lista de Pratos (Read / Update / Delete) */}
            <div className="bg-zinc-100 rounded-lg max-h-[420px] overflow-y-auto divide-y divide-zinc-200 border border-zinc-300">
              {pratos.length === 0 ? (
                <p className="p-4 text-sm text-zinc-500 text-center">
                  Nenhum prato cadastrado ainda.
                </p>
              ) : (
                pratos.map((prato) => (
                  <div
                    key={prato.id}
                    className="flex items-center justify-between px-3 py-2.5 hover:bg-zinc-200/70 transition"
                  >
                    {editandoId === prato.id ? (
                      <div className="flex items-center gap-2 w-full">
                        <input
                          type="text"
                          value={editandoNome}
                          onChange={(e) => setEditandoNome(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') confirmarEdicao(prato.id);
                            if (e.key === 'Escape') setEditandoId(null);
                          }}
                          autoFocus
                          className="flex-1 bg-zinc-600 text-zinc-100 px-2.5 py-1 rounded text-sm focus:outline-zinc-900"
                        />
                        <button
                          type="button"
                          onClick={() => confirmarEdicao(prato.id)}
                          title="Confirmar"
                          className="p-1.5 text-emerald-700 hover:bg-emerald-100 rounded cursor-pointer"
                        >
                          <MdCheck className="text-lg" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditandoId(null)}
                          title="Cancelar"
                          className="p-1.5 text-zinc-600 hover:bg-zinc-300 rounded cursor-pointer"
                        >
                          <MdClose className="text-lg" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="text-sm font-medium text-zinc-800 truncate pr-2">
                          {prato.nome}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => iniciarEdicao(prato)}
                            title="Editar prato"
                            className="p-1.5 text-zinc-700 hover:bg-zinc-300 rounded transition cursor-pointer"
                          >
                            <MdEdit className="text-base" />
                          </button>
                          <button
                            type="button"
                            onClick={() => excluirPrato(prato)}
                            title="Excluir prato"
                            className="p-1.5 text-red-700 hover:bg-red-100 rounded transition cursor-pointer"
                          >
                            <MdDelete className="text-base" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}