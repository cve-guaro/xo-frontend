import React, { memo } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

type Props = {
  children: React.ReactNode;
  bottomPad?: number; // extra padding if you want (ex: tab bar height)
  edges?: ("top" | "bottom" | "left" | "right")[];
};

function ScreenWrapperBase({ children, bottomPad = 0, edges = ["top", "left", "right", "bottom"] }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.background}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "#0A0D14" }]} />
      <SafeAreaView style={styles.safe} edges={edges}>
          {children}
      </SafeAreaView>
    </View>
  );
}

export default memo(ScreenWrapperBase);

const styles = StyleSheet.create({
  background: { flex: 1 },
  safe: { flex: 1 },
  content: { flex: 1 },
});
