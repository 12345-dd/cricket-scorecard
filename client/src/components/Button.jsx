const VARIANTS = {
  primary: 'bg-primary-600 text-white hover:bg-primary-700',
  // accent and glass are for the scoreboard panel.
  accent: 'bg-highlight-400 text-ink-950 hover:bg-highlight-300',
  glass: 'bg-white/15 text-white ring-1 ring-white/25 ring-inset hover:bg-white/25',
  secondary: 'bg-white text-ink-900 ring-1 ring-primary-200 ring-inset hover:bg-primary-50',
  danger: 'bg-red-50 text-red-700 hover:bg-red-100',
};

export const buttonClass = (variant = 'primary') =>
  `inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-5 py-2 text-center text-[15px] font-bold transition-colors disabled:opacity-60 ${VARIANTS[variant]}`;

export function Button({ variant, type = 'button', className = '', ...props }) {
  return <button type={type} className={`${buttonClass(variant)} ${className}`} {...props} />;
}

// A button showing only an icon. The label is read aloud and shown on hover.
export function IconButton({ icon: Icon, label, variant = 'secondary', ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-11 shrink-0 place-items-center rounded-control transition-colors disabled:opacity-60 ${VARIANTS[variant]}`}
      {...props}
    >
      <Icon size={19} aria-hidden="true" />
    </button>
  );
}
