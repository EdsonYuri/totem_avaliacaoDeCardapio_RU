import { MouseEventHandler, ReactNode } from 'react';

interface ActionButtonProps {
  onClick?: MouseEventHandler<HTMLButtonElement>;
  type?: 'button' | 'submit';
  disabled?: boolean;
  children: ReactNode;
}

export default function ActionButton({
  onClick,
  type = 'button',
  disabled = false,
  children,
}: ActionButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="font-medium px-4 bg-zinc-600 shadow-xl text-zinc-200 rounded-xl p-2 hover:bg-zinc-700 transition duration-200 disabled:opacity-50 cursor-pointer"
    >
      {children}
    </button>
  );
}