// The ground from above: boundary rope and inner circle.
export function Ground({ className }) {
  return (
    <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="none" className={className}>
      <ellipse cx="200" cy="100" rx="192" ry="92" className="fill-white/8 stroke-white/45" strokeWidth="2" />
      <ellipse cx="200" cy="100" rx="122" ry="62" className="fill-white/6 stroke-white/35" strokeWidth="1.500" strokeDasharray="5 6" />
    </svg>
  );
}
