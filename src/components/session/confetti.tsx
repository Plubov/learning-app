import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useReducedMotion } from 'react-native-reanimated';

import { useNativeDriver } from '@/components/session/motion';

// Sage greens from the theme plus the warm colours of the template's figures.
const COLORS = ['#55847A', '#8DBDB1', '#F2C14E', '#E8A0B4', '#467268', '#F4E3C1'];
const PIECES = 60;
const FLIGHT_MS = 2600;

type Piece = {
  /** Where it is shot from, and where it is at the top of its flight (px). */
  fromX: number;
  peakX: number;
  peakY: number;
  /** How far it drifts sideways while falling. */
  drift: number;
  delay: number;
  size: number;
  color: string;
  /** Turns around each axis during the flight: flat spin and the 3D flutter. */
  spin: number;
  flipX: number;
  flipY: number;
};

function makePieces(width: number, height: number): Piece[] {
  return Array.from({ length: PIECES }, (_, i) => {
    // Two cannons in the bottom corners, the rest from the middle.
    const from = i % 3 === 0 ? width * 0.08 : i % 3 === 1 ? width * 0.92 : width / 2;
    return {
      fromX: from + (Math.random() - 0.5) * 30,
      peakX: Math.random() * width,
      peakY: height * (0.08 + Math.random() * 0.35),
      drift: (Math.random() - 0.5) * 140,
      delay: Math.random() * 350,
      size: 8 + Math.random() * 9,
      color: COLORS[i % COLORS.length],
      spin: (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random() * 3),
      flipX: 2 + Math.random() * 6,
      flipY: 1 + Math.random() * 5,
    };
  });
}

/**
 * Coloured paper shot up from the bottom of the screen (two corners and the
 * middle), which then flutters down, turning over in 3D like real paper. For
 * the end of a session; it plays once and ignores touches, so buttons under
 * it keep working.
 */
export function Confetti() {
  // With "reduce motion" on, the result page celebrates without it.
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const [pieces] = useState(() => makePieces(width, height));
  const [progress] = useState(() => pieces.map(() => new Animated.Value(0)));

  useEffect(() => {
    const animation = Animated.parallel(
      progress.map((value, i) =>
        Animated.timing(value, {
          toValue: 1,
          duration: FLIGHT_MS,
          delay: pieces[i].delay,
          // Linear time: the shape of the flight (fast up, slowing at the
          // top, speeding up as it falls) is in the interpolation below.
          easing: Easing.linear,
          useNativeDriver,
        }),
      ),
    );
    animation.start();
    return () => animation.stop();
  }, [pieces, progress]);

  if (reduced) return null;
  // Flight phases: shot up (0 to 0.22), hanging at the top, falling (to 1).
  const at = [0, 0.1, 0.22, 0.4, 1];
  return (
    <View style={styles.overlay} pointerEvents="none">
      {pieces.map((piece, i) => {
        const start = height + 20;
        const end = height + 60;
        const rise = start - piece.peakY;
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: piece.size,
              height: piece.size * 0.6,
              borderRadius: 2,
              backgroundColor: piece.color,
              opacity: progress[i].interpolate({ inputRange: [0, 0.03, 0.88, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { perspective: 300 },
                {
                  translateX: progress[i].interpolate({
                    inputRange: at,
                    outputRange: [
                      piece.fromX,
                      piece.fromX + (piece.peakX - piece.fromX) * 0.7,
                      piece.peakX,
                      piece.peakX + piece.drift * 0.3,
                      piece.peakX + piece.drift,
                    ],
                  }),
                },
                {
                  translateY: progress[i].interpolate({
                    inputRange: at,
                    outputRange: [start, start - rise * 0.8, piece.peakY, piece.peakY + (end - piece.peakY) * 0.15, end],
                  }),
                },
                {
                  rotate: progress[i].interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', `${piece.spin * 180}deg`],
                  }),
                },
                {
                  rotateX: progress[i].interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', `${piece.flipX * 360}deg`],
                  }),
                },
                {
                  rotateY: progress[i].interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', `${piece.flipY * 360}deg`],
                  }),
                },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' },
});
