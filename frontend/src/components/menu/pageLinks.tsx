'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ReactNode } from 'react';

interface PageLinksProps {
  link: string;
  icon?: ReactNode;
  children: ReactNode;
}

export default function PageLinks({ link, icon, children }: PageLinksProps) {
  const pathname = usePathname();
  const ativo = pathname === link;

  return (
    <li>
      <Link
        href={link}
        className={`flex items-center gap-2.5 px-6 py-3 font-medium transition duration-200 ${
          ativo
            ? 'bg-zinc-300 text-black border-r-4 border-zinc-800 font-semibold'
            : 'text-zinc-700 hover:bg-zinc-200 hover:text-black'
        }`}
      >
        {icon && <span className="text-lg shrink-0">{icon}</span>}
        <span>{children}</span>
      </Link>
    </li>
  );
}