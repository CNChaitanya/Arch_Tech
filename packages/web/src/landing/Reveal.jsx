import { motion, useReducedMotion } from 'framer-motion';

// Small helper: fades + lifts a block into view once its top hits ~15% up
// the viewport. Under `prefers-reduced-motion`, becomes opacity-only.
export function Reveal({ children, delay = 0, y = 24, as = 'div', ...rest }) {
  const reduce = useReducedMotion();
  const MotionTag = motion[as] || motion.div;
  return (
    <MotionTag
      initial={reduce ? { opacity: 0 } : { opacity: 0, y }}
      whileInView={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{
        duration: reduce ? 0.2 : 0.7,
        delay,
        ease: [0.16, 1, 0.3, 1]
      }}
      {...rest}
    >
      {children}
    </MotionTag>
  );
}

// A softer stagger container — its children can use Reveal.Item.
export function RevealStagger({ children, delay = 0, gap = 0.08, ...rest }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      variants={{
        hidden: {},
        visible: {
          transition: { staggerChildren: reduce ? 0 : gap, delayChildren: delay }
        }
      }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

Reveal.Item = function RevealItem({ children, y = 16, as = 'div', ...rest }) {
  const reduce = useReducedMotion();
  const MotionTag = motion[as] || motion.div;
  return (
    <MotionTag
      variants={{
        hidden: reduce ? { opacity: 0 } : { opacity: 0, y },
        visible: reduce
          ? { opacity: 1, transition: { duration: 0.2 } }
          : { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] } }
      }}
      {...rest}
    >
      {children}
    </MotionTag>
  );
};
