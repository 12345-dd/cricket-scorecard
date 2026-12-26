const VARIANTS = {
  // On the green board
  paint: 'bg-paint text-ink hover:brightness-95',
  outline: 'border-2 border-rail hover:bg-board-deep',
  // On white sheets
  board: 'bg-board text-plate hover:bg-board-deep',
  quiet: 'border-2 border-ink/25 text-ink hover:border-ink/50',
  danger: 'border-2 border-leather/50 text-leather hover:border-leather',
};

export const buttonClass = (variant) =>
  `inline-flex min-h-11 items-center justify-center rounded-md px-4 py-2 text-center font-bold disabled:opacity-60 ${VARIANTS[variant]}`;

export function Button({ variant = 'board', type = 'button', className = '', ...props }) {
  return <button type={type} className={`${buttonClass(variant)} ${className}`} {...props} />;
}
