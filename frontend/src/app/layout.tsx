import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Totem RU - Painel de Gestão',
  description: 'Dashboard de métricas e configuração do Totem RU',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body className="bg-zinc-200 text-black box-border">{children}</body>
    </html>
  );
}