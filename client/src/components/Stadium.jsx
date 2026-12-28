import image from './images/stadium.webp';

// The stands at night, behind a panel. The picture is grey and only adds light, so the panel's own colour shows through.
// The panel needs: relative isolate overflow-hidden.
export function Stadium({ className = 'w-full max-w-3xl opacity-70' }) {
  return (
    <div
      aria-hidden="true"
      style={{ backgroundImage: `url("${image}")` }}
      className={`pointer-events-none absolute inset-y-0 right-0 -z-10 bg-cover bg-[position:50%_72%] mix-blend-screen [mask-image:linear-gradient(to_left,black_35%,transparent)] ${className}`}
    />
  );
}
