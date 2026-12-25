import { useCallback, useEffect, useRef, useState } from "react";
import { useAudioPlayer, setAudioModeAsync } from "expo-audio";
import { tapHaptic, selectionHaptic } from "../../../lib/haptics";
import { loadCameraRepMuted, setCameraRepMuted } from "../storage";

const REP_CHIME = require("../../../assets/rep-counter/rep-chime.wav");
const PARTIAL_TONE = require("../../../assets/rep-counter/rep-partial.wav");

// Subtle rep feedback: a quiet chime + light haptic on each valid rep, a softer
// tone on partial reps. The mute toggle silences audio only — the light haptic
// stays so the set still has a physical cue.
export function useRepFeedback() {
  const [muted, setMuted] = useState(false);
  const repPlayer = useAudioPlayer(REP_CHIME);
  const partialPlayer = useAudioPlayer(PARTIAL_TONE);
  const mutedRef = useRef(false);

  useEffect(() => {
    loadCameraRepMuted().then((value) => {
      mutedRef.current = value;
      setMuted(value);
    });
    setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false }).catch(() => {});
  }, []);

  const toggleMuted = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    setCameraRepMuted(next);
    return next;
  }, []);

  const replay = useCallback((player) => {
    try {
      player.seekTo(0);
      player.play();
    } catch {}
  }, []);

  const repFeedback = useCallback(() => {
    tapHaptic();
    if (!mutedRef.current) replay(repPlayer);
  }, [repPlayer, replay]);

  const partialFeedback = useCallback(() => {
    selectionHaptic();
    if (!mutedRef.current) replay(partialPlayer);
  }, [partialPlayer, replay]);

  return { muted, toggleMuted, repFeedback, partialFeedback };
}
