export function Card({ as: Tag = 'section', className = '', ...props }) {
  return (
    <Tag className={`rounded-2xl bg-white p-3 shadow-card ring-1 ring-ink-950/5 sm:p-5 ${className}`} {...props} />
  );
}
