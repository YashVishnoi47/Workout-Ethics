// Copy for the in-app accuracy guide. Short, scannable, practical — the goal is
// near-perfect rep detection on the first try.

export const GUIDE_SECTIONS = [
  {
    icon: "phone-portrait-outline",
    title: "Phone placement",
    body: "Prop the phone securely about 2–3 m away so the joints that matter stay fully inside the frame for the entire rep. A stable surface beats handheld every time — wobble reads as movement.",
  },
  {
    icon: "camera-outline",
    title: "Camera angle",
    body: "A 45° side view or a pure side profile tracks presses, rows, squats and hinges far better than straight-on. Straight-on shots flatten depth and make lockout and the bottom position look identical.",
  },
  {
    icon: "eye-off-outline",
    title: "Occlusion & background",
    body: "Keep rack uprights, plates and mirror reflections clear of the tracked joints. A quiet background matters — people walking behind you can pull the tracker away. Face your working side toward the camera.",
  },
  {
    icon: "sunny-outline",
    title: "Lighting & clothing",
    body: "Even front or overhead lighting works best; strong backlighting turns you into a silhouette. Fitted clothing keeps elbows, shoulders, hips and knees sharp and readable.",
  },
  {
    icon: "speedometer-outline",
    title: "Tempo & full range",
    body: "Pause briefly at lockout and at the bottom. Partial reps are intentionally filtered out — move through the full range and avoid bouncing reps so they count.",
  },
  {
    icon: "volume-high-outline",
    title: "Cues & adjustments",
    body: "Listen for the quiet chime on each rep so you never have to look at the screen mid-set. If a rep slips through, nudge the count with −1 / +1 before confirming.",
  },
];

export const GUIDE_FOOTER =
  "Everything runs on-device. No video is recorded, uploaded or stored — only the rep count leaves this screen.";
