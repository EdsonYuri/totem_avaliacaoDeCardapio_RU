'use client';

import { IoMdSettings, IoMdMoon } from 'react-icons/io';
import { IoBarChart } from 'react-icons/io5';
import { MdRestaurantMenu } from 'react-icons/md';
import PageLinks from './pageLinks';

export default function Menu() {
  return (
    <aside className="flex flex-col justify-between w-56 bg-zinc-100 min-h-screen shadow-xl border-r border-zinc-300 flex-shrink-0 text-zinc-800 sticky top-0">
      <div>
        <div className="flex items-center gap-2 px-6 pt-8 text-zinc-900">
          <MdRestaurantMenu className="text-2xl" />
          <span className="font-bold text-lg tracking-tight">Totem RU</span>
        </div>

        <nav className="mt-[40px]">
          <ul className="flex flex-col gap-1">
            <PageLinks link="/" icon={<IoBarChart />}>
              Métricas
            </PageLinks>
            <PageLinks link="/configurar" icon={<MdRestaurantMenu />}>
              Configurar Cardápio
            </PageLinks>
          </ul>
        </nav>
      </div>

      <div className="flex items-center justify-around p-3 border-t border-zinc-200">
        <a
          href="/configurar"
          className="flex items-center justify-between gap-1 hover:underline box-content p-1 rounded-3xl transition duration-200 text-sm"
        >
          <IoMdSettings className="text-xl" />
          <p>Cardápio & QR</p>
        </a>

        <button
          type="button"
          title="Alternar tema"
          className="hover:text-zinc-500 transition duration-200 box-content p-1 rounded-full"
        >
          <IoMdMoon className="text-xl" />
        </button>
      </div>
    </aside>
  );
}