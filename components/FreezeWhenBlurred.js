import React, { useEffect, useState } from "react";
import { Freeze } from "react-freeze";
import { useIsFocused, usePathname } from "expo-router";

// Keeps off-screen tab content at its last rendered tree instead of letting
// every workout-log update re-render all five tabs in the background. When the
// tab becomes visible again React unfreezes it directly at the latest state.
export function FreezeWhenBlurred({ children }) {
  const focused = useIsFocused();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Never freeze the first render: inactive screens that are preloaded in the
  // background must be allowed to produce their first tree. After that commit,
  // freezing keeps hidden tabs from consuming every unrelated context update.
  const insideTabs = pathname === "/" || pathname === "/plan" || pathname === "/history" || pathname === "/stats" || pathname === "/settings";
  return <Freeze freeze={!focused && mounted && !insideTabs}>{children}</Freeze>;
}
