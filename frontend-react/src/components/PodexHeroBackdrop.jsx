import { useEffect, useRef } from "react";

const BACKDROP_STYLES = `
.podex-ambient-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  overflow: hidden;
}

.podex-parallax-shell {
  position: absolute;
  inset: 0;
  transform: translate3d(0, 0, 0);
  will-change: transform;
}

.podex-ambient-orb {
  position: absolute;
  top: 50%;
  left: 50%;
  width: min(72vw, 720px);
  height: min(54vw, 480px);
  transform: translate3d(-58%, -56%, 0) scale(0.94) rotate(-6deg);
  border-radius: 999px;
  background:
    radial-gradient(circle at 30% 35%, rgba(139, 92, 246, 0.14) 0%, rgba(139, 92, 246, 0) 58%),
    radial-gradient(circle at 72% 64%, rgba(217, 70, 239, 0.11) 0%, rgba(217, 70, 239, 0) 56%),
    radial-gradient(circle at 50% 50%, rgba(168, 85, 247, 0.09) 0%, rgba(168, 85, 247, 0) 72%);
  filter: blur(48px);
  opacity: 1;
  will-change: transform;
  animation: podexAmbientDrift 12s ease-in-out infinite alternate;
  animation-play-state: running;
}

[data-theme="dark"] .podex-ambient-orb {
  background:
    radial-gradient(circle at 30% 35%, rgba(139, 92, 246, 0.14) 0%, rgba(139, 92, 246, 0) 58%),
    radial-gradient(circle at 72% 64%, rgba(217, 70, 239, 0.12) 0%, rgba(217, 70, 239, 0) 56%),
    radial-gradient(circle at 50% 50%, rgba(168, 85, 247, 0.1) 0%, rgba(168, 85, 247, 0) 72%);
}

@keyframes podexAmbientDrift {
  0% {
    transform: translate3d(-62%, -58%, 0) scale(0.92) rotate(-8deg);
  }
  50% {
    transform: translate3d(-38%, -44%, 0) scale(1.08) rotate(6deg);
  }
  100% {
    transform: translate3d(-54%, -38%, 0) scale(1.02) rotate(-3deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .podex-parallax-shell {
    transform: none !important;
  }

  .podex-ambient-orb {
    animation: none !important;
  }
}
`;

export function PodexHeroBackdrop() {
  const parallaxRef = useRef(null);

  useEffect(() => {
    const el = parallaxRef.current;
    if (!el) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (reducedMotion || !finePointer) return;

    let frameId = 0;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const onPointerMove = (e) => {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      targetX = nx * 36;
      targetY = ny * 26;
    };

    const tick = () => {
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;
      el.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;
      frameId = window.requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    frameId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.cancelAnimationFrame(frameId);
    };
  }, []);

  return (
    <div className="podex-ambient-layer" aria-hidden="true">
      <style>{BACKDROP_STYLES}</style>
      <div ref={parallaxRef} className="podex-parallax-shell">
        <div className="podex-ambient-orb" />
      </div>
    </div>
  );
}
