import { useEffect, useRef, useState } from 'react';
import type { PortfolioItem } from '../../lib/dataStore';
import { photoAlt, splitDescription } from '../../lib/portfolioText';
import type { Lang } from '../../i18n/utils';

interface Props {
  items: PortfolioItem[];
  lang: Lang;
  dateLabel: string;
  viewImageLabel: string;
  closeLabel: string;
  previousLabel: string;
  nextLabel: string;
}

const SWIPE_THRESHOLD_PX = 40;

function describe(item: PortfolioItem, lang: Lang) {
  return splitDescription(lang === 'ar' ? item.descriptionAr : item.descriptionEn);
}

function formatDate(dateStr: string, lang: Lang): string {
  try {
    return new Date(dateStr).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export default function PortfolioGallery({ items, viewImageLabel, ...labels }: Props) {
  const { lang, dateLabel } = labels;
  const [active, setActive] = useState<PortfolioItem | null>(null);

  return (
    <>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const { title, details } = describe(item, lang);
          return (
            <button
              type="button"
              key={item.id}
              onClick={() => setActive(item)}
              className="group flex flex-col overflow-hidden rounded-3xl border border-brand-100 bg-white text-start transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-brand-950/10"
              aria-label={`${viewImageLabel}: ${title}`}
            >
              <div className="relative aspect-[3/4] w-full overflow-hidden bg-brand-100">
                <img
                  src={item.images[0]}
                  alt={photoAlt(item, item.images[0], lang)}
                  width={900}
                  height={1200}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-contain transition duration-500 group-hover:scale-105"
                />
                {item.images.length > 1 && (
                  <span dir="ltr" className="absolute end-2 top-2 rounded-full bg-brand-950/75 px-2.5 py-1 text-xs font-semibold text-white">
                    1 / {item.images.length}
                  </span>
                )}
              </div>
              <div className="flex w-full flex-1 flex-col p-5">
                <p className="line-clamp-2 font-bold leading-relaxed text-brand-950">{title}</p>
                {details && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-brand-800">{details}</p>}
                <p className="mt-auto pt-3 text-xs text-brand-700">
                  {dateLabel}: {formatDate(item.date, lang)}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {active && <ProjectDialog key={active.id} item={active} onClose={() => setActive(null)} {...labels} />}
    </>
  );
}

interface ProjectDialogProps extends Omit<Props, 'items' | 'viewImageLabel'> {
  item: PortfolioItem;
  onClose: () => void;
}

function ProjectDialog({ item, onClose, lang, dateLabel, closeLabel, previousLabel, nextLabel }: ProjectDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const touchStartX = useRef<number | null>(null);
  const [index, setIndex] = useState(0);

  const { title, details } = describe(item, lang);
  const count = item.images.length;
  const isRtl = lang === 'ar';

  const step = (by: number) => setIndex((i) => (i + by + count) % count);
  // In Arabic the next photo is on the left, matching the arrow buttons.
  const stepTowards = (side: 'left' | 'right') => step((side === 'right') === isRtl ? -1 : 1);

  useEffect(() => {
    dialogRef.current?.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  // Load the next photo early so the slide changes without a wait.
  useEffect(() => {
    if (count > 1) new Image().src = item.images[(index + 1) % count];
  }, [index, count, item]);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowRight') stepTowards('right');
    if (e.key === 'ArrowLeft') stepTowards('left');
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(deltaX) < SWIPE_THRESHOLD_PX) return;
    // Dragging the photo right uncovers the one on the left, and vice versa.
    stepTowards(deltaX > 0 ? 'left' : 'right');
  }

  const roundButton =
    'flex h-11 w-11 items-center justify-center rounded-full bg-brand-950/75 text-white transition hover:bg-brand-950';

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && dialogRef.current?.close()}
      onKeyDown={handleKeyDown}
      aria-labelledby="project-title"
      className="m-auto h-[calc(100dvh-1.5rem)] max-h-[860px] w-[calc(100%-1.5rem)] max-w-6xl overflow-hidden rounded-3xl bg-white text-brand-950 backdrop:bg-brand-950/90"
    >
      <button
        type="button"
        onClick={() => dialogRef.current?.close()}
        aria-label={closeLabel}
        className={`${roundButton} absolute end-3 top-3 z-10`}
      >
        <StrokeIcon d="M6 18 18 6M6 6l12 12" />
      </button>

      <div className="h-full overflow-y-auto md:grid md:grid-cols-[1.25fr_1fr] md:overflow-hidden">
        <div
          className="relative h-[58dvh] touch-pan-y select-none bg-brand-950 md:h-full"
          onTouchStart={(e) => (touchStartX.current = e.touches[0].clientX)}
          onTouchEnd={handleTouchEnd}
        >
          {/* The key swaps the element, so an old photo never stays under a new number while loading. */}
          <img
            key={item.images[index]}
            src={item.images[index]}
            alt={`${photoAlt(item, item.images[index], lang)} (${index + 1}/${count})`}
            className="h-full w-full object-contain"
          />
          {count > 1 && (
            <>
              <button type="button" onClick={() => step(-1)} aria-label={previousLabel} className={`${roundButton} absolute start-3 top-1/2 -translate-y-1/2`}>
                <StrokeIcon d="M15.75 19.5 8.25 12l7.5-7.5" className="rtl:rotate-180" />
              </button>
              <button type="button" onClick={() => step(1)} aria-label={nextLabel} className={`${roundButton} absolute end-3 top-1/2 -translate-y-1/2`}>
                <StrokeIcon d="m8.25 4.5 7.5 7.5-7.5 7.5" className="rtl:rotate-180" />
              </button>
              <span dir="ltr" aria-live="polite" className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-brand-950/75 px-3 py-1 text-sm font-semibold text-white">
                {index + 1} / {count}
              </span>
            </>
          )}
        </div>

        <div className="p-6 md:overflow-y-auto md:p-8 md:pt-16" tabIndex={0}>
          <h2 id="project-title" className="text-xl font-extrabold leading-relaxed md:text-2xl md:leading-relaxed">
            {title}
          </h2>
          <p className="mt-2 text-sm text-brand-700">
            {dateLabel}: {formatDate(item.date, lang)}
          </p>
          {details && <p className="mt-5 whitespace-pre-line text-[15px] leading-loose text-brand-900">{details}</p>}
        </div>
      </div>
    </dialog>
  );
}

function StrokeIcon({ d, className = '' }: { d: string; className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className={`h-6 w-6 ${className}`} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  );
}
