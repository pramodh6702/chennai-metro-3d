// Shared mutable walk-mode joystick input, written by the WalkHud
// joystick in React and read by the three.js loop (no per-frame renders).
export const walkInput = {
  x: 0, // strafe: -1 (left) .. 1 (right)
  y: 0, // forward: -1 (pushed up/forward) .. 1 (pulled back)
  active: false,
};
