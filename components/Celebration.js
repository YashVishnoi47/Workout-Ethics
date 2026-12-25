import React, { useEffect, useMemo, useState } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { EASE_OUT } from "../lib/animation";

const DURATION = 2300;
const PIECES_PER_POPPER = 16;
const CONFETTI_COLORS = ["#22c77a", "#68e1a0", "#0b9968", "#f8c34e", "#d6f5dd", "#3eafc6"];

const rand = (min, max) => min + Math.random() * (max - min);

// Two party poppers fire from the bottom corners. Every piece follows one
// parabola driven by a single shared progress value on the UI thread: no
// per-piece timers, no JS work after mount. Pieces flutter (scaleY follows a
// cosine, like paper), and each carries a faint lagging ghost along the same
// path, which reads as motion blur at the fast start of the throw.
function makePieces(width, height) {
  const pieces = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < PIECES_PER_POPPER; i += 1) {
      const vy = height * rand(1.7, 2.7);
      const kind = i % 3;
      pieces.push({
        key: `${side}-${i}`,
        x0: side < 0 ? width * 0.06 : width * 0.94,
        y0: height * 0.86,
        vx: -side * width * rand(0.22, 0.78),
        vy,
        g: vy * 1.5,
        delay: rand(0, 140),
        life: rand(1500, 1950),
        rot: rand(-540, 540),
        flutter: rand(8, 18),
        w: kind === 1 ? 6 : rand(7, 11),
        h: kind === 1 ? 6 : rand(12, 18),
        kind,
        color: CONFETTI_COLORS[(i + (side > 0 ? 2 : 0)) % CONFETTI_COLORS.length],
      });
    }
  }
  return pieces;
}

function pieceStyle(progress, piece, lag, strength) {
  "worklet";
  const raw = (progress.get() * DURATION - piece.delay) / piece.life - lag;
  const t = Math.max(0, Math.min(1, raw));
  const fade = t < 0.72 ? 1 : (1 - t) / 0.28;
  return {
    opacity: raw <= 0 ? 0 : fade * strength,
    transform: [
      { translateX: piece.x0 + piece.vx * t },
      { translateY: piece.y0 - piece.vy * t + piece.g * t * t },
      { rotate: `${piece.rot * t}deg` },
      { scaleY: Math.cos(t * piece.flutter) },
    ],
  };
}

function Piece({ progress, piece, color }) {
  const main = useAnimatedStyle(() => pieceStyle(progress, piece, 0, 1));
  const ghost = useAnimatedStyle(() => pieceStyle(progress, piece, 0.035, 0.22));
  const shape = {
    position: "absolute",
    left: 0,
    top: 0,
    width: piece.w,
    height: piece.h,
    borderRadius: piece.kind === 1 ? piece.w / 2 : 2,
    backgroundColor: piece.kind === 2 ? "transparent" : color,
    borderWidth: piece.kind === 2 ? 1.5 : 0,
    borderColor: color,
  };
  return (
    <>
      <Animated.View pointerEvents="none" style={[shape, ghost]} />
      <Animated.View pointerEvents="none" style={[shape, main]} />
    </>
  );
}

function Popper() {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(reducedMotion ? 1 : 0.78);
  const opacity = useSharedValue(0);
  useEffect(() => {
    opacity.set(withSequence(withTiming(1, { duration: 140, easing: EASE_OUT }), withDelay(1100, withTiming(0, { duration: 420, easing: Easing.bezier(0.23, 1, 0.32, 1) }))));
    if (!reducedMotion) scale.set(withSpring(1, { duration: 450, dampingRatio: 0.78 }));
  }, [opacity, scale, reducedMotion]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, right: 0, top: "26%", alignItems: "center" }, style]}>
      <View style={{ alignItems: "center", paddingHorizontal: 26, paddingVertical: 19, borderRadius: 26, backgroundColor: "#10291d", borderWidth: 1, borderColor: "#4cd68d" }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: "#137748", alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="trophy" color="#f8c34e" size={33} />
        </View>
        <Text style={{ marginTop: 12, color: "#ffffff", fontSize: 20, fontWeight: "800", letterSpacing: -0.4 }}>Workout complete!</Text>
      </View>
    </Animated.View>
  );
}

function Burst() {
  const { width, height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);
  const pieces = useMemo(() => (reducedMotion ? [] : makePieces(width, height)), [width, height, reducedMotion]);

  useEffect(() => {
    progress.set(withTiming(1, { duration: DURATION, easing: Easing.linear }));
  }, [progress]);

  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, overflow: "hidden", zIndex: 50 }}>
      {pieces.map((piece) => <Piece key={piece.key} progress={progress} piece={piece} color={piece.color} />)}
      <Popper />
    </View>
  );
}

// Bump the trigger to celebrate a completed workout.
export function Celebration({ trigger }) {
  const [active, setActive] = useState(null);

  useEffect(() => {
    if (!trigger) return undefined;
    setActive(trigger);
    const timeout = setTimeout(() => setActive(null), DURATION + 250);
    return () => clearTimeout(timeout);
  }, [trigger]);

  return active ? <Burst key={active} /> : null;
}
