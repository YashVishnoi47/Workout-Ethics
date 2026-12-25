import { Easing } from "react-native-reanimated";

// Curves — strong ease-out for UI, ease-in-out for elements moving on screen.
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
export const EASE_SHEET = Easing.bezier(0.32, 0.72, 0, 1);

// Springs in Apple's designer parameters (duration ≈ response, dampingRatio controls overshoot).
export const SPRING_SETTLE = { duration: 400, dampingRatio: 1 };
export const SPRING_SNAP = { duration: 300, dampingRatio: 0.8 };
export const SPRING_POP = { duration: 350, dampingRatio: 0.75 };
