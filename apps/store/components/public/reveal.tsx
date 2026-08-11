"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

/**
 * Reveal progressivo ao rolar (fade + translate ao entrar no viewport),
 * equivalente ao padrão do Skiper UI implementado direto com `motion`
 * (`whileInView`), como permitido pelo escopo quando o registry externo não
 * está acessível. `viewport={{ once: true }}` evita re-disparar a cada
 * scroll e `margin` faz o reveal começar um pouco antes do elemento entrar
 * de fato na tela — sem travar o scroll em conexões lentas (é só CSS
 * transform/opacity, nada bloqueante acima da dobra).
 */
export function Reveal({ children, className, delay = 0, y = 24 }: RevealProps) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}
