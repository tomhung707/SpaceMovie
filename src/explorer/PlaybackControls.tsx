import type { PlayerRef } from '@remotion/player';
import React, { useEffect, useState, type RefObject } from 'react';

export function PlaybackControls({ player, duration, silent }: { player: RefObject<PlayerRef | null>; duration: number; silent?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    const controller = player.current;
    if (!controller) return;
    setFrame(controller.getCurrentFrame());
    const onFrame = ({ detail }: { detail: { frame: number } }) => setFrame(detail.frame);
    const onMute = ({ detail }: { detail: { isMuted: boolean } }) => setMuted(detail.isMuted);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    controller.addEventListener('frameupdate', onFrame);
    controller.addEventListener('seeked', onFrame);
    controller.addEventListener('mutechange', onMute);
    controller.addEventListener('play', onPlay);
    controller.addEventListener('pause', onPause);
    return () => {
      controller.removeEventListener('frameupdate', onFrame);
      controller.removeEventListener('seeked', onFrame);
      controller.removeEventListener('mutechange', onMute);
      controller.removeEventListener('play', onPlay);
      controller.removeEventListener('pause', onPause);
    };
  }, [player]);

  return (
    <div className="playback" role="group" aria-label="Điều khiển phát">
      <button type="button" onClick={(event) => player.current?.toggle(event)}>{playing ? 'Tạm dừng' : 'Phát'}</button>
      <label className="scrubber">
        <span className="sr-only">Vị trí khung hình</span>
        <input type="range" min="0" max={duration - 1} value={Math.min(frame, duration - 1)}
          onChange={(event) => player.current?.seekTo(Number(event.target.value))} />
        <span aria-hidden="true">f{frame}/{duration - 1}</span>
      </label>
      {!silent && <button type="button" aria-label="Tắt tiếng" aria-pressed={muted}
        onClick={() => muted ? player.current?.unmute() : player.current?.mute()}>{muted ? 'Bật tiếng' : 'Tắt tiếng'}</button>}
      {document.fullscreenEnabled && <button type="button" onClick={() => player.current?.requestFullscreen()}>Toàn màn hình</button>}
    </div>
  );
}
