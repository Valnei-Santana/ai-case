import { useEffect, useRef } from 'react';
import type { PlantHealth } from '../lib/format';

interface PlantViewerProps {
  health: PlantHealth;
}

interface Frond {
  angle: number;
  length: number;
  elevation: number;
  phase: number;
}

const LOOKS: Record<PlantHealth, { droop: number; base: number; tip: number; light: number }> = {
  ok: { droop: 0.3, base: 128, tip: 96, light: 44 },
  attention: { droop: 0.75, base: 110, tip: 44, light: 48 },
  critical: { droop: 1.2, base: 70, tip: 24, light: 44 },
};

const HEALTH_LABEL: Record<PlantHealth, string> = {
  ok: 'saudável',
  attention: 'em atenção',
  critical: 'em estado crítico',
};

function createFronds(): Frond[] {
  let seed = 11;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: 15 }, (_, index) => ({
    angle: (index / 15) * Math.PI * 2 + (random() - 0.5) * 0.35,
    length: 0.72 + random() * 0.3,
    elevation: 0.55 + random() * 0.45,
    phase: random() * Math.PI * 2,
  }));
}

// Visualização 2D com projeção em perspectiva: as folhas caem e amarelam conforme o estado.
export function PlantViewer({ health }: PlantViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const healthRef = useRef(health);
  healthRef.current = health;

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    const fronds = createFronds();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;

    const draw = (now: number) => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const ratio = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
      if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);

      const look = LOOKS[healthRef.current];
      const yaw = reducedMotion ? 0.6 : now * 0.00035;
      const scale = Math.min(width, height) * 0.36;
      const centerX = width / 2;
      const baseY = height * 0.6;
      const pitch = 0.42;
      const distance = 3.4;

      const project = (x: number, y: number, z: number) => {
        const xr = x * Math.cos(yaw) - z * Math.sin(yaw);
        const zr = x * Math.sin(yaw) + z * Math.cos(yaw);
        const yr = y * Math.cos(pitch) + zr * Math.sin(pitch);
        const depth = -y * Math.sin(pitch) + zr * Math.cos(pitch);
        const k = distance / (distance + depth);
        return { x: centerX + xr * scale * k, y: baseY - yr * scale * k, z: depth };
      };

      const sway = reducedMotion ? 0 : now * 0.0011;
      const items = fronds
        .map((frond) => {
          const angle = frond.angle + Math.sin(sway + frond.phase) * 0.04;
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          const points = Array.from({ length: 17 }, (_, index) => {
            const t = index / 16;
            const radius = frond.length * t * 0.95;
            const y =
              0.12 +
              frond.elevation * frond.length * Math.sin(t * Math.PI * 0.7) * 0.85 -
              look.droop * t * t * 0.55;
            const x = radius * cos;
            const z = radius * sin;
            return { t, x, y, z, screen: project(x, y, z) };
          });
          const depth = points.reduce((total, point) => total + point.screen.z, 0) / points.length;
          return { cos, sin, length: frond.length, points, depth };
        })
        .sort((a, b) => b.depth - a.depth);

      const drawFrond = (item: (typeof items)[number]) => {
        const shade = -Math.max(-1, Math.min(1, item.depth * 2)) * 7;
        for (let index = 1; index < item.points.length; index++) {
          const previous = item.points[index - 1];
          const point = item.points[index];
          const hue = look.base + (look.tip - look.base) * point.t * point.t;
          context.strokeStyle = `hsl(${hue}, 62%, ${look.light + shade + point.t * 10}%)`;
          context.lineCap = 'round';
          context.lineWidth = Math.max(0.8, 2.4 * (1 - point.t) * (scale / 130));
          context.beginPath();
          context.moveTo(previous.screen.x, previous.screen.y);
          context.lineTo(point.screen.x, point.screen.y);
          context.stroke();

          if (index > 1) {
            const leaflet = (0.11 * (1 - point.t) + 0.025) * item.length;
            context.lineWidth = Math.max(0.7, 1.5 * (scale / 130));
            for (const side of [-1, 1]) {
              const end = project(
                point.x - item.sin * leaflet * side + item.cos * leaflet * 0.4,
                point.y - leaflet * 0.35 - look.droop * 0.03,
                point.z + item.cos * leaflet * side + item.sin * leaflet * 0.4,
              );
              context.beginPath();
              context.moveTo(point.screen.x, point.screen.y);
              context.lineTo(end.x, end.y);
              context.stroke();
            }
          }
        }
      };

      const drawPot = () => {
        const rimWidth = scale * 0.42;
        const rimHeight = scale * 0.11;
        const potHeight = scale * 0.5;
        const bottomWidth = scale * 0.3;
        context.fillStyle = 'rgba(0, 0, 0, 0.35)';
        context.beginPath();
        context.ellipse(centerX, baseY + potHeight + 4, rimWidth * 1.1, rimHeight * 0.9, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#b8643f';
        context.beginPath();
        context.moveTo(centerX - rimWidth, baseY);
        context.lineTo(centerX - bottomWidth, baseY + potHeight);
        context.ellipse(centerX, baseY + potHeight, bottomWidth, rimHeight * 0.7, 0, Math.PI, 0, true);
        context.lineTo(centerX + rimWidth, baseY);
        context.closePath();
        context.fill();
        context.fillStyle = '#9c4f2e';
        context.beginPath();
        context.ellipse(centerX, baseY, rimWidth, rimHeight, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#2a1e15';
        context.beginPath();
        context.ellipse(centerX, baseY, rimWidth * 0.86, rimHeight * 0.74, 0, 0, Math.PI * 2);
        context.fill();
      };

      items.filter((item) => item.depth > 0).forEach(drawFrond);
      drawPot();
      items.filter((item) => item.depth <= 0).forEach(drawFrond);

      if (!reducedMotion) frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="plant-viewer"
      role="img"
      aria-label={`Ilustração da planta, ${HEALTH_LABEL[health]}`}
    />
  );
}
