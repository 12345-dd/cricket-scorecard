export function Card({ as: Tag = 'section', className = '', ...props }) {
  return (
    <Tag className={`rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm sm:p-5 ${className}`} {...props} />
  );
}
