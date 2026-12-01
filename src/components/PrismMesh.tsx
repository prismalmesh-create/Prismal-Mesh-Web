// Malla triangulada generada con una semilla fija: siempre se ve igual.
// Cada triángulo es un facet de prisma; la luz viene de arriba a la izquierda.

const COLS = 10;
const ROWS = 7;
const W = 1000;
const H = 700;

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

type Pt = { x: number; y: number };

function buildTriangles() {
  const rand = rng(7);
  const cw = W / (COLS - 1);
  const ch = H / (ROWS - 1);
  const grid: Pt[][] = [];

  for (let r = 0; r < ROWS; r++) {
    const row: Pt[] = [];
    for (let c = 0; c < COLS; c++) {
      const edge = r === 0 || c === 0 || r === ROWS - 1 || c === COLS - 1;
      const jx = edge ? 0 : (rand() - 0.5) * cw * 0.7;
      const jy = edge ? 0 : (rand() - 0.5) * ch * 0.7;
      row.push({ x: c * cw + jx, y: r * ch + jy });
    }
    grid.push(row);
  }

  const fills = ["#C5A059", "#DFC17B", "#9E7B3B"];
  const tris: { d: string; fill: string; o: number; delay: number }[] = [];

  const push = (a: Pt, b: Pt, c: Pt) => {
    const cx = (a.x + b.x + c.x) / 3;
    const cy = (a.y + b.y + c.y) / 3;
    const light = 1 - (cx / W + cy / H) / 2; // 1 = esquina iluminada
    const o = Math.min(0.92, 0.12 + light * 0.55 + rand() * 0.3);
    const fill = fills[Math.floor(rand() * fills.length)];
    const dist = Math.hypot(cx - W / 2, cy - H / 2) / Math.hypot(W / 2, H / 2);
    tris.push({
      d: `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${b.x.toFixed(1)} ${b.y.toFixed(1)}L${c.x.toFixed(1)} ${c.y.toFixed(1)}Z`,
      fill,
      o: Number(o.toFixed(2)),
      delay: Math.round(dist * 700),
    });
  };

  for (let r = 0; r < ROWS - 1; r++) {
    for (let c = 0; c < COLS - 1; c++) {
      const p00 = grid[r][c];
      const p10 = grid[r][c + 1];
      const p01 = grid[r + 1][c];
      const p11 = grid[r + 1][c + 1];
      if ((r + c) % 2 === 0) {
        push(p00, p10, p11);
        push(p00, p11, p01);
      } else {
        push(p00, p10, p01);
        push(p10, p11, p01);
      }
    }
  }
  return tris;
}

const TRIANGLES = buildTriangles();

export default function PrismMesh({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={`mesh ${className}`}
      role="img"
      aria-label="Malla de triángulos dorados que forman un prisma"
    >
      {TRIANGLES.map((t, i) => (
        <path
          key={i}
          d={t.d}
          fill={t.fill}
          stroke="#0E0E10"
          strokeWidth="1.5"
          strokeLinejoin="round"
          className="tri"
          style={{ ["--o" as string]: t.o, animationDelay: `${t.delay}ms` }}
        />
      ))}
    </svg>
  );
}
