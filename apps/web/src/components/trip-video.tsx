'use client';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Maximize2, Pause, Play, X } from 'lucide-react';
import type { Media as MediaType } from '@stella/shared/public-contract';
import { connectionHints, heroVideoAllowed } from '@/lib/hero-video-policy';
import './trip-video.css';

/** The clip that keeps the whole frame: portrait footage → portrait file. */
function nativeSource(media: MediaType) {
  const { vertical, horizontal } = media.video ?? {};
  return (
    (media.height > media.width
      ? (vertical ?? horizontal)
      : (horizontal ?? vertical)) ?? undefined
  );
}

/**
 * Video slide of the trip gallery (owner request, 2026-12-29): plays by
 * itself, muted and looping, while the slide is on screen, and a tap opens it
 * full screen in its own shape. Nothing downloads until the slide is first
 * seen, and the best-quality file only when it is opened. Visitors with
 * reduced motion, Save-Data or 2G get a play button instead of autoplay. The
 * slide's image stays underneath until the first frame is ready.
 */
export function TripVideo({ media }: { media: MediaType }) {
  const t = useTranslations();
  const root = useRef<HTMLDivElement>(null),
    video = useRef<HTMLVideoElement>(null),
    dialog = useRef<HTMLDialogElement>(null),
    resumeAt = useRef(0);
  const [src, setSrc] = useState<string>(),
    [visible, setVisible] = useState(false),
    // null until the browser's preferences are known, then the visitor's choice.
    [wanted, setWanted] = useState<boolean | null>(null),
    [ready, setReady] = useState(false),
    [open, setOpen] = useState(false),
    [failed, setFailed] = useState(false);
  const inline = nativeSource(media),
    // Best quality, whole frame: requested only when the viewer opens.
    full = media.video?.full ?? inline;

  useEffect(() => {
    setWanted(
      heroVideoAllowed({
        slideId: 'trip',
        played: new Set(),
        reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
        connection: connectionHints(),
      }),
    );
    const observer = new IntersectionObserver(
      (entries) => setVisible((entries.at(-1)?.intersectionRatio ?? 0) >= 0.5),
      { threshold: [0, 0.5, 1] },
    );
    if (root.current) observer.observe(root.current);
    return () => observer.disconnect();
  }, []);

  const playing = visible && wanted === true && !open;
  useEffect(() => {
    if (!playing || src) return;
    // Phones show a near-square frame: use the clip that was not cropped.
    const wide = matchMedia('(min-width: 768px)').matches;
    setSrc((wide ? media.video?.horizontal : null) ?? inline);
  }, [playing, src, media, inline]);
  useEffect(() => {
    const element = video.current;
    if (!element || !src) return;
    if (!playing) {
      element.pause();
      return;
    }
    // iOS only autoplays when the property itself is set.
    element.muted = true;
    element.play().catch((error: unknown) => {
      // Refused (e.g. Low Power Mode): offer the play button. A play() that
      // was only interrupted by pause() is not a refusal.
      if (error instanceof DOMException && error.name === 'NotAllowedError')
        setWanted(false);
    });
  }, [playing, src]);

  // Inside a trip panel, Escape must close this viewer and not the panel,
  // which listens on document in the capture phase.
  useEffect(() => {
    if (!open) return;
    dialog.current?.showModal();
    const escape = (event: KeyboardEvent) => {
      // Once closed, the key is the panel's again: this listener is removed
      // only after the dialog's later `close` event.
      if (event.key !== 'Escape' || !dialog.current?.open) return;
      event.stopPropagation();
      event.preventDefault();
      dialog.current.close();
    };
    window.addEventListener('keydown', escape, true);
    return () => window.removeEventListener('keydown', escape, true);
  }, [open]);

  if (failed || !inline) return null;
  const paused = wanted === false;
  return (
    <div className="trip-video" ref={root}>
      {src && (
        <video
          ref={video}
          className={ready ? 'ready' : undefined}
          src={src}
          muted
          loop
          playsInline
          preload="metadata"
          aria-label={media.alt.text}
          lang={media.alt.lang}
          onPlaying={() => setReady(true)}
          onError={() => setFailed(true)}
        />
      )}
      <button
        type="button"
        className="trip-video-open"
        aria-haspopup="dialog"
        aria-label={t('videoEnlarge')}
        onClick={() => {
          resumeAt.current = video.current?.currentTime ?? 0;
          setOpen(true);
        }}
      >
        <span className="trip-video-icon" aria-hidden="true">
          <Maximize2 size={18} />
        </span>
      </button>
      <button
        type="button"
        className="trip-video-icon trip-video-toggle"
        aria-label={t(paused ? 'videoPlay' : 'videoPause')}
        onClick={() => setWanted(paused)}
      >
        {paused ? (
          <Play size={18} aria-hidden />
        ) : (
          <Pause size={18} aria-hidden />
        )}
      </button>
      <noscript>
        <video controls playsInline preload="none" src={inline} />
      </noscript>
      <dialog
        ref={dialog}
        className="trip-video-dialog"
        aria-label={media.alt.text}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        {open && (
          <>
            <video
              src={full}
              controls
              autoPlay
              muted
              loop
              playsInline
              aria-label={media.alt.text}
              lang={media.alt.lang}
              onLoadedMetadata={(event) => {
                event.currentTarget.currentTime = resumeAt.current;
              }}
            />
            <button
              type="button"
              className="trip-video-icon trip-video-close"
              aria-label={t('close')}
              onClick={() => dialog.current?.close()}
              autoFocus
            >
              <X size={22} aria-hidden />
            </button>
          </>
        )}
      </dialog>
    </div>
  );
}
