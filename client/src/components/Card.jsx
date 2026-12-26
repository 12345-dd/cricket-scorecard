export function Card({ as: Tag = 'section', className = '', ...props }) {
  return (
    <Tag className={`rounded-2xl border border-zinc-200/80 bg-white p-3 shadow-sm sm:p-5 ${className}`} {...props} />
  );
}
