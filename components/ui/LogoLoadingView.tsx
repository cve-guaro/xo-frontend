import React from "react";
import { Platform, StyleSheet, View } from "react-native";
import { AnimatedXoetLogo } from "./AnimatedXoetLogo";

export function LogoLoadingView({ maxWidth = 148 }: { maxWidth?: number }) {
  return (
    <View style={styles.root} accessibilityRole="progressbar" accessibilityLabel="Loading XO Ethiopia">
      <AnimatedXoetLogo maxWidth={maxWidth} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: "100%",
    minHeight: Platform.OS === "web" ? ("100dvh" as any) : undefined,
    backgroundColor: "#0B0F17",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
});

export default LogoLoadingView;
