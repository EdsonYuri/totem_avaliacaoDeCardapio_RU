interface LinhaResumo {
  prato: string;
  dia: string;
  turno: string;
  Positivo: number;
  Neutro: number;
  Negativo: number;
}

export default function MetricsTable({ linhas }: { linhas: LinhaResumo[] }) {
  return (
    <div className="bg-zinc-100 rounded-xl shadow-md p-4 overflow-x-auto">
      <h2 className="font-bold text-zinc-800 mb-3">Detalhamento por Refeição</h2>
      <table className="w-full text-sm bg-white">
        <thead className="bg-zinc-300 text-zinc-900">
          <tr>
            <th>Dia</th>
            <th>Turno</th>
            <th>Prato</th>
            <th>Positivos</th>
            <th>Neutros</th>
            <th>Negativos</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {linhas.length === 0 ? (
            <tr>
              <td colSpan={7} className="text-zinc-500 py-4">
                Nenhum dado encontrado para o filtro selecionado.
              </td>
            </tr>
          ) : (
            linhas.map((item, idx) => {
              const total = item.Positivo + item.Neutro + item.Negativo;
              return (
                <tr key={idx}>
                  <td>{item.dia}</td>
                  <td>{item.turno}</td>
                  <td className="font-medium">{item.prato}</td>
                  <td className="text-emerald-700 font-semibold">{item.Positivo}</td>
                  <td className="text-amber-600 font-semibold">{item.Neutro}</td>
                  <td className="text-red-700 font-semibold">{item.Negativo}</td>
                  <td className="font-bold">{total}</td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}