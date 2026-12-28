import { useRef, useState } from "react";
import {
  motion,
  useScroll,
  useTransform,
  useMotionValueEvent,
  useReducedMotion,
} from "framer-motion";

export function PodexReveal({ children, className = "", delay = 0 }) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.35, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function ScrollLiftCard({ children, className = "", travel = 32 }) {
  const ref = useRef(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 92%", "end 15%"],
  });

  const y = useTransform(scrollYProgress, [0, 0.35, 0.85, 1], [travel, 0, 0, -travel * 0.5]);
  const scale = useTransform(scrollYProgress, [0, 0.35, 1], [0.975, 1, 0.99]);
  const opacity = useTransform(scrollYProgress, [0, 0.25, 0.95, 1], [0.45, 1, 1, 0.85]);

  if (prefersReduced) {
    return <div ref={ref} className={className}>{children}</div>;
  }

  return (
    <motion.div
      ref={ref}
      className={className}
      style={{ y, scale, opacity, willChange: "transform, opacity" }}
    >
      {children}
    </motion.div>
  );
}

export function ScrollAwareHeader({ children }) {
  const { scrollY } = useScroll();
  const [compact, setCompact] = useState(false);

  useMotionValueEvent(scrollY, "change", (latest) => {
    const prev = scrollY.getPrevious() ?? 0;
    if (latest > 72 && latest > prev) {
      setCompact(true);
    } else if (latest < prev || latest <= 72) {
      setCompact(false);
    }
  });

  return (
    <motion.header
      className="sticky top-0 z-40 transition-colors duration-300"
      animate={{
        backgroundColor: compact ? "rgba(12, 11, 12, 0.92)" : "rgba(255, 255, 255, 0.92)",
        color: compact ? "#ffffff" : "#0c0b0c",
        paddingTop: compact ? "0.45rem" : "0.75rem",
        paddingBottom: compact ? "0.45rem" : "0.75rem",
      }}
      style={{
        backdropFilter: "blur(14px)",
        borderBottom: "1px solid rgba(229, 231, 235, 0.7)",
      }}
    >
      {children}
    </motion.header>
  );
}
