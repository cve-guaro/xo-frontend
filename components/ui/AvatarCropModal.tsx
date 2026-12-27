import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useReducedMotion } from "../../lib/motion/useReducedMotion";

const USE_NATIVE = Platform.OS !== "web";
const CROP_VIEW_SIZE = 260;
const OUTPUT_SIZE = 512;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

export interface AvatarCropModalProps {
  visible: boolean;
  imageSrc: string | null;
  language?: string;
  uploading?: boolean;
  onCancel: () => void;
  onConfirm: (blob: Blob) => void;
}

export default function AvatarCropModal({
  visible,
  imageSrc,
  language = "en",
  uploading = false,
  onCancel,
  onConfirm,
}: AvatarCropModalProps) {
  const isEN = language === "en";
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const reducedMotion = useReducedMotion();

  const canvasSize = Math.min(CROP_VIEW_SIZE, Math.max(220, width - 80));

  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [imgDims, setImgDims] = useState<{ w: number; h: number } | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const imgRef = useRef<any>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; baseX: number; baseY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    baseX: 0,
    baseY: 0,
  });

  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) {
      anim.setValue(0);
      return;
    }
    if (reducedMotion) {
      anim.setValue(1);
      return;
    }
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE,
    }).start();
  }, [visible, reducedMotion, anim]);

  // Reset and measure image when a new imageSrc arrives
  useEffect(() => {
    if (!visible || !imageSrc || Platform.OS !== "web") {
      setImgDims(null);
      setLoadErr(null);
      return;
    }
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setLoadErr(null);
    const img = new (window as any).Image();
    img.onload = () => {
      imgRef.current = img;
      setImgDims({ w: img.naturalWidth || img.width, h: img.naturalHeight || img.height });
    };
    img.onerror = () => {
      imgRef.current = null;
      setLoadErr(isEN ? "Could not load this image." : "ይህን ምስል መጫን አልተቻለም።");
    };
    img.src = imageSrc;
  }, [visible, imageSrc, isEN]);

  // Compute displayed image box so it always covers the square crop viewport
  const getDrawMetrics = useCallback(
    (z: number, dims: { w: number; h: number } | null) => {
      if (!dims || !dims.w || !dims.h) return { drawW: canvasSize, drawH: canvasSize, maxPanX: 0, maxPanY: 0 };
      const baseScale = Math.max(canvasSize / dims.w, canvasSize / dims.h);
      const drawW = dims.w * baseScale * z;
      const drawH = dims.h * baseScale * z;
      const maxPanX = Math.max(0, (drawW - canvasSize) / 2);
      const maxPanY = Math.max(0, (drawH - canvasSize) / 2);
      return { drawW, drawH, maxPanX, maxPanY };
    },
    [canvasSize]
  );

  const clampOffset = useCallback(
    (x: number, y: number, z: number) => {
      const { maxPanX, maxPanY } = getDrawMetrics(z, imgDims);
      return {
        x: Math.max(-maxPanX, Math.min(maxPanX, x)),
        y: Math.max(-maxPanY, Math.min(maxPanY, y)),
      };
    },
    [getDrawMetrics, imgDims]
  );

  const updateZoom = useCallback(
    (next: number) => {
      const clampedZ = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(next.toFixed(2))));
      setZoom(clampedZ);
      setOffset((cur) => clampOffset(cur.x, cur.y, clampedZ));
    },
    [clampOffset]
  );

  const handleReset = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  // Web pointer drag handlers
  const handlePointerDown = (e: any) => {
    if (Platform.OS !== "web") return;
    e.preventDefault?.();
    const clientX = e.clientX ?? e.nativeEvent?.clientX ?? e.touches?.[0]?.clientX ?? 0;
    const clientY = e.clientY ?? e.nativeEvent?.clientY ?? e.touches?.[0]?.clientY ?? 0;
    dragRef.current = { active: true, startX: clientX, startY: clientY, baseX: offset.x, baseY: offset.y };
    try {
      e.currentTarget?.setPointerCapture?.(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: any) => {
    if (!dragRef.current.active || Platform.OS !== "web") return;
    const clientX = e.clientX ?? e.nativeEvent?.clientX ?? e.touches?.[0]?.clientX ?? 0;
    const clientY = e.clientY ?? e.nativeEvent?.clientY ?? e.touches?.[0]?.clientY ?? 0;
    const dx = clientX - dragRef.current.startX;
    const dy = clientY - dragRef.current.startY;
    setOffset(clampOffset(dragRef.current.baseX + dx, dragRef.current.baseY + dy, zoom));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleWheel = (e: any) => {
    if (Platform.OS !== "web") return;
    e.preventDefault?.();
    const delta = (e.deltaY ?? 0) > 0 ? -0.12 : 0.12;
    updateZoom(zoom + delta);
  };

  // Crop to crisp 512x512 JPEG blob
  const handleApplyCrop = () => {
    if (Platform.OS !== "web" || !imgRef.current || !imgDims || processing || uploading) return;
    setProcessing(true);
    try {
      const img = imgRef.current;
      const { drawW, drawH } = getDrawMetrics(zoom, imgDims);
      const canvas = document.createElement("canvas");
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");

      // Map visible square viewport [0..canvasSize] to natural image coordinates
      const ratio = OUTPUT_SIZE / canvasSize;
      const destW = drawW * ratio;
      const destH = drawH * ratio;
      const destX = (OUTPUT_SIZE - destW) / 2 + offset.x * ratio;
      const destY = (OUTPUT_SIZE - destH) / 2 + offset.y * ratio;

      ctx.fillStyle = "#0B0F17";
      ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, destX, destY, destW, destH);

      canvas.toBlob(
        (blob) => {
          setProcessing(false);
          if (!blob) {
            setLoadErr(isEN ? "Could not crop image." : "ምስሉን መቁረጥ አልተቻለም።");
            return;
          }
          onConfirm(blob);
        },
        "image/jpeg",
        0.88
      );
    } catch {
      setProcessing(false);
      setLoadErr(isEN ? "Could not crop image." : "ምስሉን መቁረጥ አልተቻለም።");
    }
  };

  if (!visible || !imageSrc) return null;

  const { drawW, drawH } = getDrawMetrics(zoom, imgDims);
  const busy = processing || uploading;

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={busy ? () => {} : onCancel}>
      <Animated.View style={[styles.overlay, isDesktop && styles.overlayDesktop, { opacity: anim }]}>
        <Pressable style={styles.backdrop} disabled={busy} onPress={onCancel} />
        <Animated.View
          accessibilityRole="alert"
          accessibilityViewIsModal
          style={[
            styles.card,
            isDesktop ? styles.cardDesktop : styles.cardMobile,
            {
              transform: [
                {
                  translateY: anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [isDesktop ? 16 : 48, 0],
                  }),
                },
                {
                  scale: anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [isDesktop ? 0.96 : 1, 1],
                  }),
                },
              ],
            },
          ]}
        >
          {!isDesktop && <View style={styles.dragHandle} />}

          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.title}>{isEN ? "Adjust photo" : "ፎቶ አስተካክል"}</Text>
              <Text style={styles.subtitle}>
                {isEN ? "Drag to reposition, zoom to fit" : "ለማስተካከል ይጎትቱ እና ያቅርቡ"}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onCancel}
              disabled={busy}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel={isEN ? "Close cropper" : "ዝጋ"}
            >
              <Ionicons name="close" size={18} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          {/* Crop Stage */}
          <View style={styles.stageWrap}>
            {loadErr ? (
              <View style={[styles.cropBox, { width: canvasSize, height: canvasSize, alignItems: "center", justifyContent: "center", padding: 16 }]}>
                <Ionicons name="alert-circle-outline" size={28} color="#F87171" />
                <Text style={styles.errorText}>{loadErr}</Text>
              </View>
            ) : !imgDims ? (
              <View style={[styles.cropBox, { width: canvasSize, height: canvasSize, alignItems: "center", justifyContent: "center" }]}>
                <ActivityIndicator color="#0EA5E9" />
              </View>
            ) : Platform.OS === "web" ? (
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onWheel={handleWheel}
                style={{
                  position: "relative",
                  width: canvasSize,
                  height: canvasSize,
                  borderRadius: 20,
                  overflow: "hidden",
                  backgroundColor: "#0B0F17",
                  cursor: "grab",
                  touchAction: "none",
                  userSelect: "none",
                  border: "1px solid #1E293B",
                }}
              >
                <img
                  src={imageSrc}
                  alt="Crop preview"
                  draggable={false}
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    width: drawW,
                    height: drawH,
                    transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                    pointerEvents: "none",
                    maxWidth: "none",
                    maxHeight: "none",
                  }}
                />
                {/* Circular avatar guide mask */}
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    pointerEvents: "none",
                    borderRadius: "50%",
                    boxShadow: "0 0 0 999px rgba(11, 15, 23, 0.58)",
                    border: "2px solid rgba(56, 189, 248, 0.85)",
                  }}
                />
              </div>
            ) : null}
          </View>

          {/* Zoom Controls */}
          <View style={styles.zoomRow}>
            <TouchableOpacity
              onPress={() => updateZoom(zoom - 0.15)}
              disabled={busy || zoom <= MIN_ZOOM}
              style={[styles.zoomIconBtn, zoom <= MIN_ZOOM && { opacity: 0.4 }]}
              accessibilityRole="button"
              accessibilityLabel={isEN ? "Zoom out" : "አርቅ"}
            >
              <Ionicons name="remove" size={18} color="#F1F5F9" />
            </TouchableOpacity>

            {Platform.OS === "web" && (
              <input
                type="range"
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={0.01}
                value={zoom}
                aria-label="Zoom level"
                onChange={(e) => updateZoom(parseFloat(e.target.value))}
                style={{
                  flex: 1,
                  accentColor: "#0EA5E9",
                  height: 4,
                  cursor: "pointer",
                }}
              />
            )}

            <TouchableOpacity
              onPress={() => updateZoom(zoom + 0.15)}
              disabled={busy || zoom >= MAX_ZOOM}
              style={[styles.zoomIconBtn, zoom >= MAX_ZOOM && { opacity: 0.4 }]}
              accessibilityRole="button"
              accessibilityLabel={isEN ? "Zoom in" : "አቅርብ"}
            >
              <Ionicons name="add" size={18} color="#F1F5F9" />
            </TouchableOpacity>

            <Text style={styles.zoomLabel}>{`${zoom.toFixed(1)}x`}</Text>

            <TouchableOpacity
              onPress={handleReset}
              disabled={busy}
              style={styles.resetBtn}
              accessibilityRole="button"
              accessibilityLabel={isEN ? "Reset crop" : "እንደገና አዘጋጅ"}
            >
              <Ionicons name="refresh" size={15} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          {/* Footer Buttons */}
          <View style={styles.footer}>
            <TouchableOpacity
              onPress={onCancel}
              disabled={busy}
              style={styles.cancelBtn}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={isEN ? "Cancel" : "ሰርዝ"}
            >
              <Text style={styles.cancelText}>{isEN ? "Cancel" : "ሰርዝ"}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleApplyCrop}
              disabled={busy || !imgDims || Boolean(loadErr)}
              style={[styles.applyBtn, (busy || !imgDims || Boolean(loadErr)) && { opacity: 0.6 }]}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={isEN ? "Apply and upload" : "ቆርጠህ ጫን"}
            >
              {busy ? (
                <ActivityIndicator size="small" color="#031926" />
              ) : (
                <>
                  <Ionicons name="checkmark" size={17} color="#031926" />
                  <Text style={styles.applyText}>{isEN ? "Apply & upload" : "አስቀምጥ"}</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  overlayDesktop: {
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(11, 15, 23, 0.82)",
  },
  card: {
    backgroundColor: "#0F1520",
    borderColor: "#1E293B",
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 22,
    gap: 16,
  },
  cardMobile: {
    width: "100%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomWidth: 0,
  },
  cardDesktop: {
    width: "100%",
    maxWidth: 400,
    borderRadius: 20,
    paddingTop: 20,
  },
  dragHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(71, 85, 105, 0.6)",
    alignSelf: "center",
    marginBottom: -4,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  title: {
    color: "#F1F5F9",
    fontSize: 19,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  subtitle: {
    color: "#94A3B8",
    fontSize: 12.5,
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#1B2538",
    borderWidth: 1,
    borderColor: "#1E293B",
    alignItems: "center",
    justifyContent: "center",
  },
  stageWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
  },
  cropBox: {
    borderRadius: 20,
    backgroundColor: "#0B0F17",
    borderWidth: 1,
    borderColor: "#1E293B",
  },
  errorText: {
    color: "#FCA5A5",
    fontSize: 13,
    marginTop: 8,
    textAlign: "center",
  },
  zoomRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: "#141C2B",
    borderWidth: 1,
    borderColor: "#1E293B",
  },
  zoomIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#1B2538",
    alignItems: "center",
    justifyContent: "center",
  },
  zoomLabel: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
    width: 34,
    textAlign: "right",
  },
  resetBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#1B2538",
    alignItems: "center",
    justifyContent: "center",
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingTop: 2,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: "#1B2538",
    borderWidth: 1,
    borderColor: "#1E293B",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: {
    color: "#F1F5F9",
    fontSize: 13.5,
    fontWeight: "600",
  },
  applyBtn: {
    flex: 1.25,
    height: 46,
    borderRadius: 12,
    backgroundColor: "#0EA5E9",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  applyText: {
    color: "#031926",
    fontSize: 13.5,
    fontWeight: "700",
  },
});
