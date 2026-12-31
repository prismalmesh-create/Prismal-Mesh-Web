// Íconos de línea sencillos (sin librerías). Heredan el color del texto.
type P = { className?: string };
const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export const IconHome = ({ className = "h-6 w-6" }: P) => (
  <svg {...base} className={className}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h5v-6h4v6h5V9.5" /></svg>
);
export const IconStore = ({ className = "h-6 w-6" }: P) => (
  <svg {...base} className={className}><path d="M4 9h16l-1 11H5L4 9Z" /><path d="M8.5 9V7a3.5 3.5 0 0 1 7 0v2" /></svg>
);
export const IconCart = ({ className = "h-6 w-6" }: P) => (
  <svg {...base} className={className}><path d="M3 4h2.2l2.1 11h10.4l2-8H6.3" /><circle cx="9" cy="19.5" r="1.3" /><circle cx="17" cy="19.5" r="1.3" /></svg>
);
export const IconUsers = ({ className = "h-6 w-6" }: P) => (
  <svg {...base} className={className}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5" /><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c1.8.7 3 2.4 3.5 5.2" /></svg>
);
export const IconMail = ({ className = "h-6 w-6" }: P) => (
  <svg {...base} className={className}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>
);
export const IconSearch = ({ className = "h-5 w-5" }: P) => (
  <svg {...base} className={className}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>
);
export const IconPlus = ({ className = "h-5 w-5" }: P) => (
  <svg {...base} strokeWidth={2.2} className={className}><path d="M12 5v14M5 12h14" /></svg>
);
export const IconMinus = ({ className = "h-5 w-5" }: P) => (
  <svg {...base} strokeWidth={2.2} className={className}><path d="M5 12h14" /></svg>
);
export const IconTrash = ({ className = "h-5 w-5" }: P) => (
  <svg {...base} className={className}><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13" /></svg>
);
export const IconClose = ({ className = "h-6 w-6" }: P) => (
  <svg {...base} strokeWidth={2} className={className}><path d="M6 6l12 12M18 6 6 18" /></svg>
);
export const IconCheck = ({ className = "h-5 w-5" }: P) => (
  <svg {...base} strokeWidth={2.2} className={className}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
);
export const IconBack = ({ className = "h-5 w-5" }: P) => (
  <svg {...base} strokeWidth={2} className={className}><path d="M15 5 8 12l7 7" /></svg>
);
export const IconShare = ({ className = "h-5 w-5" }: P) => (
  <svg {...base} className={className}><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 10.8 7.5-4.4M8.2 13.2l7.5 4.4" /></svg>
);
export const IconShield = ({ className = "h-6 w-6" }: P) => (
  <svg {...base} className={className}><path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6L12 3Z" /><path d="m8.8 12 2.2 2.2 4.3-4.4" /></svg>
);
export const IconGift = ({ className = "h-6 w-6" }: P) => (
  <svg {...base} className={className}><rect x="3.5" y="8.5" width="17" height="4" rx="1" /><path d="M5 12.5V20h14v-7.5M12 8.5V20" /><path d="M12 8.5C10.5 5 7 5 7 7s3 1.5 5 1.5ZM12 8.5c1.5-3.5 5-3.5 5-1.5s-3 1.5-5 1.5Z" /></svg>
);
export const IconPackage = ({ className = "h-6 w-6" }: P) => (
  <svg {...base} className={className}><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m12 12 8-4.5M12 12v9M12 12 4 7.5" /><path d="m16 5.25-8 4.5" /></svg>
);
export const IconHeart = ({ className = "h-5 w-5", filled = false }: P & { filled?: boolean }) => (
  <svg {...base} fill={filled ? "currentColor" : "none"} className={className}>
    <path d="M12 20.4s-7.5-4.7-9.2-9.2C1.6 8 3.6 4.8 6.9 4.5c2-.2 3.8.8 5.1 2.4 1.3-1.6 3.1-2.6 5.1-2.4 3.3.3 5.3 3.5 4.1 6.7-1.7 4.5-9.2 9.2-9.2 9.2Z" />
  </svg>
);
export const IconMessage = ({ className = "h-5 w-5" }: P) => (
  <svg {...base} className={className}>
    <path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L4 20l1.1-4.3A8.5 8.5 0 1 1 21 11.5Z" />
  </svg>
);
export const IconClock = ({ className = "h-5 w-5" }: P) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);
