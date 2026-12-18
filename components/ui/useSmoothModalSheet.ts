import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, useWindowDimensions } from "react-native";
import { useReducedMotion } from "../../lib/motion/useReducedMotion";

/**
 * Shared modal/sheet come-out animation lifecycle:
 * keeps the modal mounted during exit transition so both open & close animate smoothly.
 */
export function useSmoothModalSheet(visible: boolean) {
  const [rendered, setRendered] = useState(visible);
  const backdropOpacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const sheetTranslateY = useRef(new Animated.Value(visible ? 0 : 420)).current;
  const modalScale = useRef(new Animated.Value(visible ? 1 : 0.93)).current;
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= 768;
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (visible) {
      setRendered(true);
      if (reducedMotion) {
        backdropOpacity.setValue(1);
        sheetTranslateY.setValue(0);
        modalScale.setValue(1);
        return;
      }
      backdropOpacity.setValue(0);
      sheetTranslateY.setValue(420);
      modalScale.setValue(0.93);

      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 210,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: Platform.OS !== "web",
        }),
        isDesktop
          ? Animated.timing(modalScale, {
              toValue: 1,
              duration: 230,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: Platform.OS !== "web",
            })
          : Animated.timing(sheetTranslateY, {
              toValue: 0,
              duration: 250,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: Platform.OS !== "web",
            }),
      ]).start();
    } else if (rendered) {
      if (reducedMotion) {
        backdropOpacity.setValue(0);
        sheetTranslateY.setValue(420);
        modalScale.setValue(0.93);
        setRendered(false);
        return;
      }
      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 160,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: Platform.OS !== "web",
        }),
        isDesktop
          ? Animated.timing(modalScale, {
              toValue: 0.94,
              duration: 160,
              easing: Easing.in(Easing.cubic),
              useNativeDriver: Platform.OS !== "web",
            })
          : Animated.timing(sheetTranslateY, {
              toValue: 420,
              duration: 180,
              easing: Easing.in(Easing.cubic),
              useNativeDriver: Platform.OS !== "web",
            }),
      ]).start(() => {
        setRendered(false);
      });
    }
  }, [visible, isDesktop, reducedMotion]);

  return {
    rendered,
    isDesktop,
    backdropOpacity,
    sheetTranslateY,
    modalScale,
  };
}
