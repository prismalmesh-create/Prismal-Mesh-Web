export default function Logo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <polygon points="32,6 58,52 6,52" fill="#C5A059" />
      <polygon points="32,6 32,52 6,52" fill="#9E7B3B" />
      <polygon points="32,6 58,52 32,52" fill="#DFC17B" />
      <polygon points="32,28 45,52 19,52" fill="#0E0E10" />
    </svg>
  );
}
