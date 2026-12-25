import { Easing } from "react-native-reanimated";

// Shared motion language for the camera rep counter. Calm, damped curves only —
// no snaps, no bounce. Pairs with the app-level curves in lib/animation.js.
export const REP_EASE = Easing.bezier(0.22, 1, 0.36, 1);
export const REP_EASE_IN = Easing.bezier(0.5, 0, 0.75, 0.4);

export const SPRING_CALM = { damping: 24, stiffness: 135, mass: 1 };
export const SPRING_GENTLE = { damping: 26, stiffness: 120, mass: 1 };
export const SPRING_PHASE = { damping: 22, stiffness: 150, mass: 1 };

export const TIMING_QUICK = { duration: 260, easing: REP_EASE };
export const TIMING_MED = { duration: 320, easing: REP_EASE };
export const TIMING_SLOW = { duration: 380, easing: REP_EASE };
export const TIMING_FADE_IN = { duration: 300, easing: REP_EASE };
export const TIMING_FADE_OUT = { duration: 220, easing: REP_EASE_IN };
