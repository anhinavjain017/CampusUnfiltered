import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'motion/react';
import { Star } from 'lucide-react';
import type { College } from '../types';

export function Avatar({
  src,
  name,
  initials,
  tone = '#1E3A8A',
  size = 'md',
}: {
  src?: string;
  name: string;
  initials: string;
  tone?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const [failed, setFailed] = useState(false);
  const dims =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
        ? 'w-14 h-14 text-base'
        : size === 'xl'
          ? 'w-20 h-20 text-xl'
          : 'w-10 h-10 text-sm';

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${dims} rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700`}
      />
    );
  }

  return (
    <div
      style={{ backgroundColor: tone }}
      className={`${dims} rounded-full shrink-0 flex items-center justify-center font-display font-semibold text-white tracking-tight`}
      aria-label={name}
    >
      {initials}
    </div>
  );
}

export function CollegeCover({
  college,
  aspect = 'aspect-[4/3]',
}: {
  college: College;
  aspect?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (college.heroImage && !failed) {
    return (
      <div className={`relative w-full ${aspect} overflow-hidden bg-slate-900`}>
        <img
          src={college.heroImage}
          alt={`${college.shortName} campus view`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
          <span className="text-xs font-medium text-slate-200">
            {college.city}, {college.state} · Est. {college.establishedYear}
          </span>
          <span className="font-mono text-xs font-medium text-white">
            NIRF #{college.nirfRank}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full ${aspect} overflow-hidden flex flex-col justify-between p-5 text-white`}
      style={{
        background: `linear-gradient(135deg, ${college.crestColor} 0%, #0B132B 100%)`,
      }}
    >
      <svg
        className="absolute right-0 top-0 w-44 h-44 opacity-15 pointer-events-none"
        viewBox="0 0 160 160"
        fill="none"
        aria-hidden="true"
      >
        <path d="M20 140V40L80 15L140 40V140" stroke="white" strokeWidth="1.5" />
        <path d="M45 140V60H115V140" stroke="white" strokeWidth="1.2" />
        <line x1="65" y1="60" x2="65" y2="140" stroke="white" strokeWidth="1.2" />
        <line x1="95" y1="60" x2="95" y2="140" stroke="white" strokeWidth="1.2" />
      </svg>
      <div className="flex items-center justify-between text-xs text-white/80">
        <span>{college.type} Institute</span>
        <span className="font-mono">NIRF #{college.nirfRank}</span>
      </div>
      <div>
        <div className="font-display text-2xl font-bold tracking-tight leading-tight">
          {college.shortName}
        </div>
        <div className="text-xs text-white/75 mt-1">
          {college.city}, {college.state} · Est. {college.establishedYear}
        </div>
      </div>
    </div>
  );
}

export function AnimatedCounter({
  value,
  suffix = '',
  prefix = '',
}: {
  value: number;
  suffix?: string;
  prefix?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const duration = 850;
    const start = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(value * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [inView, value]);

  return (
    <span ref={ref} className="font-mono tabular-nums">
      {prefix}
      {display.toLocaleString('en-IN')}
      {suffix}
    </span>
  );
}

export function InteractiveStars({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange?: (val: number) => void;
  label?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const active = hover ?? value;

  return (
    <div className="flex items-center justify-between gap-3">
      {label && <span className="text-sm text-slate-700 dark:text-slate-300">{label}</span>}
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <motion.button
            key={star}
            type="button"
            whileTap={onChange ? { scale: 0.85 } : undefined}
            onMouseEnter={() => onChange && setHover(star)}
            onMouseLeave={() => onChange && setHover(null)}
            onClick={() => onChange?.(star)}
            disabled={!onChange}
            aria-label={`Rate ${star} out of 5`}
            className={`p-1 rounded transition-colors ${onChange ? 'cursor-pointer' : 'cursor-default'}`}
          >
            <Star
              className={`w-4 h-4 ${
                star <= active
                  ? 'fill-amber-500 text-amber-500'
                  : 'text-slate-300 dark:text-slate-700'
              }`}
            />
          </motion.button>
        ))}
        <span className="ml-1 font-mono text-xs text-slate-500 dark:text-slate-400 w-6 text-right">
          {value.toFixed(1)}
        </span>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0F172A] px-8 py-12 text-center">
      <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h3>
      <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 max-w-md mx-auto">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-5 py-2.5 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0F172A] p-5 animate-pulse">
      <div className="h-40 rounded-lg bg-slate-200 dark:bg-slate-800 mb-4" />
      <div className="h-5 w-2/3 bg-slate-200 dark:bg-slate-800 rounded mb-2" />
      <div className="h-3.5 w-1/2 bg-slate-200 dark:bg-slate-800 rounded mb-4" />
      <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
        <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded" />
      </div>
    </div>
  );
}
