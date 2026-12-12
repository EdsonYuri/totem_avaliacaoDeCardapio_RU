'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BarChart3, UtensilsCrossed } from 'lucide-react';

export default function Navbar() {
  const pathname = usePathname();

  const navItems = [
    { href: '/', label: 'Métricas & Avaliações', icon: BarChart3 },
    { href: '/configurar', label: 'Configurar Cardápio & QR Code', icon: UtensilsCrossed },
  ];

  return (
    <header className="bg-blue-900 text-white shadow-md">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-lg tracking-tight">
          <span className="bg-blue-700 px-2.5 py-1 rounded text-sm">IoT</span>
          <span>Totem RU</span>
        </div>

        <nav className="flex gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const ativo = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
                  ativo
                    ? 'bg-white text-blue-900 shadow-sm'
                    : 'text-blue-100 hover:bg-blue-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}