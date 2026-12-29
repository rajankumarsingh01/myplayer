import { useEffect, useRef, useState } from 'react';
import { useEventListener } from 'expo';
import type { VideoPlayer } from 'expo-video';
import Transfer from '../../modules/transfer';
import Sync from '../../modules/transfer/sync';

export type WatchRole = 'none' | 'host' | 'guest';

export function useWatchSync(player: VideoPlayer) {
  const [role, setRole] = useState<WatchRole>('none');
  const [qr, setQr] = useState<string | null>(null);
  const [peers, setPeers] = useState(0);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const activeRef = useRef(true);

  const sendState = () => {
    Sync.broadcast(
      JSON.stringify({
        playing: player.playing,
        position: player.currentTime,
        rate: player.playbackRate,
        duration: player.duration,
      }),
    );
  };

  useEffect(() => {
    if (role !== 'host') return;
    const timer = setInterval(sendState, 1000);
    return () => clearInterval(timer);
  }, [role, player]);

  useEventListener(player, 'playingChange', () => {
    if (role === 'host') sendState();
  });

  useEventListener(Sync, 'onPeers', ({ count }) => setPeers(count));

  useEventListener(Sync, 'onMessage', ({ data }) => {
    if (role !== 'guest') return;
    try {
      const state = JSON.parse(data);
      setStatus(
        Math.abs(state.duration - player.duration) > 2
          ? 'This looks like a different video'
          : null,
      );
      if (player.playbackRate !== state.rate) player.playbackRate = state.rate;
      if (Math.abs(player.currentTime - state.position) > 0.8) {
        player.currentTime = state.position;
      }
      if (state.playing && !player.playing) player.play();
      if (!state.playing && player.playing) player.pause();
    } catch {
      // kharab message ko chhod do
    }
  });

  useEventListener(Sync, 'onClosed', ({ message }) => {
    setRole('none');
    setStatus(message);
  });

  useEffect(() => {
    activeRef.current = true;
    return () => {
      activeRef.current = false;
      Sync.stop();
    };
  }, []);

  const host = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const started = await Sync.startHost();
      if (!activeRef.current) return;
      setQr(started.qr);
      setPeers(0);
      setRole('host');
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Couldn’t start hosting');
    } finally {
      setBusy(false);
    }
  };

  const join = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const text = await Transfer.scanQr();
      if (!text) return;

      let data;
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
      if (data?.v !== 'watch1') {
        setStatus('This isn’t a “Watch together” QR code');
        return;
      }

      await Sync.join(String(data.ip), String(data.token), String(data.fp));
      if (activeRef.current) setRole('guest');
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Couldn’t join');
    } finally {
      setBusy(false);
    }
  };

  const stop = () => {
    Sync.stop();
    setRole('none');
    setQr(null);
    setStatus(null);
  };

  return { role, qr, peers, status, busy, host, join, stop };
}