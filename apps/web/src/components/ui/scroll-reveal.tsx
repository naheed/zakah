/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { motion, useInView, Variants, UseInViewOptions } from "framer-motion";
import { useEffect, useRef, ReactNode, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Prerendered pages must be readable before any script runs, so their content is never hidden first.
 * The browser skips the reveal too on a page that arrived prerendered, or its text would blink.
 */
function skipsReveal() {
  if (typeof window === "undefined") return true;
  return document.documentElement.dataset.prerendered === window.location.pathname.replace(/\/$/, "");
}

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  duration?: number;
  once?: boolean;
  margin?: UseInViewOptions["margin"];
  variant?: "fade" | "slide-up" | "slide-left" | "slide-right" | "scale";
}

const variants: Record<string, Variants> = {
  fade: {
    hidden: { opacity: 0 },
    visible: { opacity: 1 },
  },
  "slide-up": {
    hidden: { opacity: 0, y: 24 },
    visible: { opacity: 1, y: 0 },
  },
  "slide-left": {
    hidden: { opacity: 0, x: 24 },
    visible: { opacity: 1, x: 0 },
  },
  "slide-right": {
    hidden: { opacity: 0, x: -24 },
    visible: { opacity: 1, x: 0 },
  },
  scale: {
    hidden: { opacity: 0, scale: 0.95 },
    visible: { opacity: 1, scale: 1 },
  },
};

function supportsIntersectionObserver() {
  return typeof window !== "undefined" && "IntersectionObserver" in window;
}

export function ScrollReveal({
  children,
  className,
  delay = 0,
  duration = 0.5,
  once = true,
  margin = "-50px",
  variant = "slide-up",
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once, margin });
  const [forceVisible, setForceVisible] = useState(skipsReveal);
  const [startVisible] = useState(forceVisible);

  // Accessibility: Check for reduced motion preference
  // If true, we skip the 'hidden' state and render immediately visible.
  const prefersReducedMotion = typeof window !== "undefined"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;

  // Fail-open: if IntersectionObserver is unavailable (or never fires in some iframes),
  // ensure content becomes visible so pages don't render as blank.
  useEffect(() => {
    if (!supportsIntersectionObserver()) {
      setForceVisible(true);
      return;
    }

    if (isInView) return;

    const el = ref.current;
    if (!el) return;

    // Only auto-reveal elements that should be visible on initial paint.
    const rect = el.getBoundingClientRect();
    const nearViewport = rect.top < window.innerHeight + 100;
    if (!nearViewport) return;

    const t = window.setTimeout(() => setForceVisible(true), 350);
    return () => window.clearTimeout(t);
  }, [isInView]);

  const shouldShow = forceVisible || isInView || prefersReducedMotion;

  return (
    <motion.div
      ref={ref}
      initial={prefersReducedMotion || startVisible ? "visible" : "hidden"}
      animate={shouldShow ? "visible" : "hidden"}
      variants={variants[variant]}
      transition={{
        type: "spring",
        stiffness: 300,
        damping: 30,
        delay: prefersReducedMotion ? 0 : delay,
        duration: prefersReducedMotion ? 0 : duration,
      }}
      className={cn(className)}
    >
      {children}
    </motion.div>
  );
}

interface StaggerContainerProps {
  children: ReactNode;
  className?: string;
  staggerDelay?: number;
  once?: boolean;
  margin?: UseInViewOptions["margin"];
}

export function StaggerContainer({
  children,
  className,
  staggerDelay = 0.1,
  once = true,
  margin = "-50px",
}: StaggerContainerProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once, margin });
  const [forceVisible, setForceVisible] = useState(skipsReveal);
  const [startVisible] = useState(forceVisible);

  useEffect(() => {
    if (!supportsIntersectionObserver()) {
      setForceVisible(true);
      return;
    }

    if (isInView) return;

    const el = ref.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const nearViewport = rect.top < window.innerHeight + 100;
    if (!nearViewport) return;

    const t = window.setTimeout(() => setForceVisible(true), 350);
    return () => window.clearTimeout(t);
  }, [isInView]);

  const shouldShow = forceVisible || isInView;

  return (
    <motion.div
      ref={ref}
      initial={startVisible ? "visible" : "hidden"}
      animate={shouldShow ? "visible" : "hidden"}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: staggerDelay,
          },
        },
      }}
      className={cn(className)}
    >
      {children}
    </motion.div>
  );
}

interface StaggerItemProps {
  children: ReactNode;
  className?: string;
  variant?: "fade" | "slide-up" | "slide-left" | "slide-right" | "scale";
  as?: "div" | "li" | "span";
}

export function StaggerItem({
  children,
  className,
  variant = "slide-up",
  as = "div",
}: StaggerItemProps) {
  const Component = as === "li" ? motion.li : as === "span" ? motion.span : motion.div;

  return (
    <Component
      variants={variants[variant]}
      transition={{
        type: "spring",
        stiffness: 300,
        damping: 30,
      }}
      className={cn(className)}
    >
      {children}
    </Component>
  );
}
