import { useEffect, useRef } from "react";

const MESH_BACKDROP_STYLES = `
.podex-mesh-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  overflow: hidden;
}

.podex-mesh-canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.podex-emblem-anchor {
  position: absolute;
  left: 50%;
  top: 40%;
  transform: translate(-50%, -50%);
  pointer-events: none;
}

.podex-emblem-parallax {
  opacity: 0.09;
  transform: translate3d(0, 0, 0);
  will-change: transform;
}

[data-theme="dark"] .podex-emblem-parallax {
  opacity: 0.1;
}

@media (prefers-reduced-motion: reduce) {
  .podex-emblem-parallax {
    transform: none !important;
  }
}
`;

export function PodexHeroMeshBackdrop() {
  const canvasRef = useRef(null);
  const emblemRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    let rafId = 0;
    const pointer = { tx: 0, ty: 0, cx: 0, cy: 0 };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { width, height } = parent.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const initW = canvas.clientWidth || 1200;
    const initH = canvas.clientHeight || 600;
    const count = 36;
    const nodes = Array.from({ length: count }, () => ({
      x: Math.random() * initW,
      y: Math.random() * initH,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
    }));

    const renderFrame = (animate) => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      if (animate) {
        pointer.cx += (pointer.tx - pointer.cx) * 0.06;
        pointer.cy += (pointer.ty - pointer.cy) * 0.06;
        if (emblemRef.current) {
          emblemRef.current.style.transform = `translate3d(${pointer.cx.toFixed(1)}px, ${pointer.cy.toFixed(1)}px, 0)`;
        }

        for (const n of nodes) {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < 0 || n.x > w) n.vx *= -1;
          if (n.y < 0 || n.y > h) n.vy *= -1;
        }
      }

      ctx.lineWidth = 1;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[i].x - nodes[j].x;
          const dy = nodes[i].y - nodes[j].y;
          const dist = Math.hypot(dx, dy);
          if (dist < 145) {
            ctx.strokeStyle = `rgba(148, 163, 184, ${(1 - dist / 145) * 0.22})`;
            ctx.beginPath();
            ctx.moveTo(nodes[i].x, nodes[i].y);
            ctx.lineTo(nodes[j].x, nodes[j].y);
            ctx.stroke();
          }
        }
        ctx.fillStyle = "rgba(100, 116, 139, 0.32)";
        ctx.beginPath();
        ctx.arc(nodes[i].x, nodes[i].y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    if (reducedMotion) {
      renderFrame(false);
      window.addEventListener("resize", resize);
      return () => {
        window.removeEventListener("resize", resize);
      };
    }

    const onMove = (e) => {
      if (!finePointer) return;
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 24;
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 16;
    };

    window.addEventListener("resize", resize);
    if (finePointer) {
      window.addEventListener("pointermove", onMove, { passive: true });
    }

    const draw = () => {
      renderFrame(true);
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      if (finePointer) {
        window.removeEventListener("pointermove", onMove);
      }
    };
  }, []);

  return (
    <div className="podex-mesh-layer" aria-hidden="true">
      <style>{MESH_BACKDROP_STYLES}</style>
      <canvas ref={canvasRef} className="podex-mesh-canvas" />
      <div className="podex-emblem-anchor">
        <div ref={emblemRef} className="podex-emblem-parallax">
          <svg
            width="280"
            height="280"
            viewBox="0 0 280 280"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="140" cy="140" r="118" stroke="#FE5800" strokeWidth="14" />
            <circle
              cx="140"
              cy="140"
              r="86"
              stroke="#64748B"
              strokeWidth="2"
              strokeDasharray="8 8"
            />
            <polygon
              points="140,70 201,105 201,175 140,210 79,175 79,105"
              stroke="#FE5800"
              strokeWidth="3"
              fill="none"
            />
            <circle cx="140" cy="70" r="5" fill="#FE5800" />
            <circle cx="201" cy="105" r="5" fill="#FE5800" />
            <circle cx="201" cy="175" r="5" fill="#FE5800" />
            <circle cx="140" cy="210" r="5" fill="#FE5800" />
            <circle cx="79" cy="175" r="5" fill="#FE5800" />
            <circle cx="79" cy="105" r="5" fill="#FE5800" />
          </svg>
        </div>
      </div>
    </div>
  );
}
