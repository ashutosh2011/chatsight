"use client";
import { useEffect, useRef, useState } from "react";

/** Mounts children only once the placeholder is near the viewport (keeps heavy chunks off the critical path). */
export function LazyMount({
  children,
  fallback,
  rootMargin = "800px",
}: {
  children: React.ReactNode;
  fallback: React.ReactNode;
  rootMargin?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (show) return;
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) return setShow(true);
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setShow(true), { rootMargin });
    io.observe(el);
    const onHash = () => setShow(true);
    window.addEventListener("hashchange", onHash);
    return () => {
      io.disconnect();
      window.removeEventListener("hashchange", onHash);
    };
  }, [show, rootMargin]);
  return <div ref={ref}>{show ? children : fallback}</div>;
}
