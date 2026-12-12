'use client';

import { GrPowerReset } from 'react-icons/gr';

interface FilterMetricsProps {
  dataFiltro: string; // formato YYYY-MM-DD ou ''
  setDataFiltro: (val: string) => void;
  pratoFiltro: string;
  setPratoFiltro: (val: string) => void;
  listaPratos: string[];
}

export default function FilterMetrics({
  dataFiltro,
  setDataFiltro,
  pratoFiltro,
  setPratoFiltro,
  listaPratos,
}: FilterMetricsProps) {
  const resetarFiltros = () => {
    setDataFiltro('');
    setPratoFiltro('todos');
  };

  return (
    <div className="my-8">
      <p className="mb-2 font-semibold text-zinc-800">Filtrar Métricas</p>
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-xs font-medium text-zinc-600 mb-1">
            Dia do Mês
          </label>
          <input
            type="date"
            value={dataFiltro}
            onChange={(e) => setDataFiltro(e.target.value)}
            className="bg-zinc-300 text-zinc-800 border-none px-3 py-1.5 rounded-md shadow-md focus:outline-zinc-700"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-600 mb-1">
            Prato Específico
          </label>
          <select
            value={pratoFiltro}
            onChange={(e) => setPratoFiltro(e.target.value)}
            className="bg-zinc-300 text-zinc-800 border-none px-3 py-1.5 rounded-md shadow-md focus:outline-zinc-700 min-w-[200px]"
          >
            <option value="todos">Todos os pratos</option>
            {listaPratos.map((prato) => (
              <option key={prato} value={prato}>
                {prato}
              </option>
            ))}
          </select>
        </div>

        {(dataFiltro !== '' || pratoFiltro !== 'todos') && (
          <button
            type="button"
            onClick={resetarFiltros}
            title="Limpar filtros"
            className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-md bg-zinc-300 hover:bg-zinc-400 transition duration-200 text-zinc-800 shadow-sm cursor-pointer"
          >
            <GrPowerReset />
            <span>Limpar</span>
          </button>
        )}
      </div>
    </div>
  );
}