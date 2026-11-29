'use client';

import { useEffect, useRef } from 'react';

/** Lecteur vidéo avec reprise de lecture : la position est enregistrée à la pause, toutes les 30 s et à la fin. */
export function VideoPlayer({ src, lessonId, startAt }: { src: string; lessonId: string; startAt: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  const lastSent = useRef(0);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const send = (ended = false) => {
      const positionS = Math.floor(video.currentTime);
      if (!ended && Math.abs(positionS - lastSent.current) < 5) return;
      lastSent.current = positionS;
      void fetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lessonId, positionS, ended }),
        keepalive: true,
      });
    };
    const onLoaded = () => {
      if (startAt > 5 && startAt < video.duration - 5) video.currentTime = startAt;
    };
    const onPause = () => send();
    const onEnded = () => send(true);
    const timer = window.setInterval(() => { if (!video.paused) send(); }, 30_000);
    video.addEventListener('loadedmetadata', onLoaded);
    video.addEventListener('pause', onPause);
    video.addEventListener('ended', onEnded);
    return () => {
      window.clearInterval(timer);
      video.removeEventListener('loadedmetadata', onLoaded);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('ended', onEnded);
      if (!video.paused) send();
    };
  }, [lessonId, startAt]);

  return (
    <video
      ref={ref}
      src={src}
      controls
      playsInline
      preload="metadata"
      controlsList="nodownload"
      className="aspect-video w-full rounded-[18px] border border-line bg-black"
    />
  );
}
