import React, { useEffect, useCallback } from "react";
import { router } from "expo-router";
import { useTabsWithTriggers } from "expo-router/ui";
import { TabSwipeBoundary } from "../../components/TabSwipeBoundary";
import { TABS } from "../../lib/tabGesture";
import { selectionHaptic } from "../../lib/haptics";

const triggers = TABS.map(({ name, href }) => ({ name, href, type: "internal", activityEnabled: false }));

export default function TabLayout() {
  const { NavigationContent, state, descriptors, navigation } = useTabsWithTriggers({
    triggers, activityEnabled: false,
  });
  const index = TABS.findIndex(tab => tab.name === state.routes[state.index].name);

  useEffect(() => {
    const timers = TABS.slice(1).map(({ href }, i) =>
      setTimeout(() => router.prefetch(href), 350 + i * 180)
    );
    return () => timers.forEach(clearTimeout);
  }, []);

  const select = useCallback((target) => {
    const name = TABS[target].name;
    const current = navigation.getState();
    if (current.routes[current.index].name === name) return;
    selectionHaptic();
    navigation.navigate(name);
  }, [navigation]);

  return (
    <NavigationContent>
      <TabSwipeBoundary index={index} onSelect={select}>
        {TABS.map(({ name }) => {
          // Router uses the name for a placeholder until a route is preloaded.
          const key = state.routes.find(route => route.name === name)?.key ?? name;
          return descriptors[key].render();
        })}
      </TabSwipeBoundary>
    </NavigationContent>
  );
}
