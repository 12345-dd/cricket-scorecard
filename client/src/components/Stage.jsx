import { Stadium } from './Stadium.jsx';

// A floodlit panel that fills the space it is given, for the big moments: a target, a result, a leader.
export function Stage({ as: Tag = 'div', className = '', children, ...props }) {
  return (
    <Tag className={`on-primary relative isolate flex min-h-0 flex-col items-center justify-center overflow-hidden rounded-2xl bg-panel text-center text-white ${className}`} {...props}>
      <Stadium className="w-full opacity-60 [mask-image:linear-gradient(to_top,black_30%,transparent)]" />
      {children}
    </Tag>
  );
}
