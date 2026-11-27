import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  Card,
  RANK_NAMES,
  Rank,
  SUIT_COLORS,
  SUIT_SYMBOLS,
} from '../../shared/types';

interface PlayingCardProps {
  card?: Card;
  isSelected?: boolean;
  isDisabled?: boolean;
  isDimmed?: boolean;
  isFaceDown?: boolean;
  size?: 'small' | 'medium' | 'large';
  scale?: number;
  onPress?: () => void;
}

const SIZES = {
  small: { width: 38, height: 54, rankFont: 10, centerFont: 16, cornerGap: 0 },
  medium: { width: 50, height: 72, rankFont: 13, centerFont: 24, cornerGap: 1 },
  large: { width: 56, height: 82, rankFont: 14, centerFont: 26, cornerGap: 1 },
};

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  isSelected = false,
  isDisabled = false,
  isDimmed = false,
  isFaceDown = false,
  size = 'medium',
  scale = 1,
  onPress,
}) => {
  const baseDim = SIZES[size];
  const dim = {
    width: Math.round(baseDim.width * scale),
    height: Math.round(baseDim.height * scale),
    rankFont: Math.max(9, Math.round(baseDim.rankFont * scale)),
    centerFont: Math.max(14, Math.round(baseDim.centerFont * scale)),
    cornerGap: baseDim.cornerGap,
  };
  const liftAnim = useRef(new Animated.Value(isSelected ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(liftAnim, {
      toValue: isSelected ? 1 : 0,
      friction: 6,
      tension: 140,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [isSelected, liftAnim]);

  if (isFaceDown || !card) {
    return (
      <View
        style={[
          styles.cardBase,
          styles.cardBack,
          { width: dim.width, height: dim.height },
        ]}
      >
        <View style={styles.cardBackInner}>
          <View style={styles.cardBackPattern}>
            <Text style={styles.cardBackEmblem}>♣</Text>
          </View>
        </View>
      </View>
    );
  }

  const rankText = RANK_NAMES[card.rank];
  const suitSymbol = SUIT_SYMBOLS[card.suit];
  const suitColor = SUIT_COLORS[card.suit];
  const isTwo = card.rank === Rank.Two;

  const translateY = liftAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -20],
  });
  const cardScale = liftAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.05],
  });

  const animatedStyle = {
    transform: [{ translateY }, { scale: cardScale }],
  };

  const innerContent = (
    <>
      <View style={[styles.topLeft, { gap: dim.cornerGap }]}>
        <Text
          style={[
            styles.rankText,
            { color: suitColor, fontSize: dim.rankFont },
            isTwo && styles.twoRank,
          ]}
        >
          {rankText}
        </Text>
        <Text style={[styles.smallSuit, { color: suitColor, fontSize: dim.rankFont - 2 }]}>
          {suitSymbol}
        </Text>
      </View>

      <View style={styles.center}>
        <Text style={[styles.centerSuit, { color: suitColor, fontSize: dim.centerFont }]}>
          {suitSymbol}
        </Text>
      </View>

      <View style={[styles.bottomRight, { gap: dim.cornerGap }]}>
        <Text
          style={[
            styles.rankText,
            { color: suitColor, fontSize: dim.rankFont },
            isTwo && styles.twoRank,
          ]}
        >
          {rankText}
        </Text>
        <Text style={[styles.smallSuit, { color: suitColor, fontSize: dim.rankFont - 2 }]}>
          {suitSymbol}
        </Text>
      </View>

      {isDimmed ? <View style={styles.dimOverlay} /> : null}
    </>
  );

  if (onPress) {
    return (
      <Animated.View style={animatedStyle}>
        <TouchableOpacity
          activeOpacity={0.85}
          disabled={isDisabled}
          onPress={onPress}
          style={[
            styles.cardBase,
            styles.cardFront,
            { width: dim.width, height: dim.height },
            isSelected && styles.cardSelectedBorder,
            isDisabled && styles.cardDisabled,
          ]}
        >
          {innerContent}
        </TouchableOpacity>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      style={[
        styles.cardBase,
        styles.cardFront,
        { width: dim.width, height: dim.height },
        isSelected && styles.cardSelectedBorder,
        isDisabled && styles.cardDisabled,
        animatedStyle,
      ]}
    >
      {innerContent}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  cardBase: {
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.5,
    shadowRadius: 5,
    elevation: 6,
    overflow: 'hidden',
  },
  cardFront: {
    backgroundColor: '#ffffff',
    borderWidth: 1.2,
    borderColor: '#cbd5e1',
    justifyContent: 'space-between',
    padding: 3,
  },
  cardSelectedBorder: {
    borderColor: '#fbbf24',
    borderWidth: 2.5,
    shadowColor: '#fbbf24',
    shadowOpacity: 0.9,
    shadowRadius: 10,
    elevation: 12,
  },
  cardDisabled: {
    opacity: 0.65,
  },
  dimOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 10, 35, 0.45)',
    borderRadius: 6,
  },
  cardBack: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    padding: 2.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardBackInner: {
    flex: 1,
    width: '100%',
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#60a5fa',
    backgroundColor: '#1d4ed8',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardBackPattern: {
    width: '76%',
    height: '76%',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(147, 197, 253, 0.45)',
    backgroundColor: 'rgba(30, 64, 175, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardBackEmblem: {
    color: 'rgba(147, 197, 253, 0.55)',
    fontSize: 16,
    fontWeight: '900',
  },
  topLeft: {
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerSuit: {
    textShadowColor: 'rgba(0,0,0,0.1)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  bottomRight: {
    alignItems: 'center',
    alignSelf: 'flex-end',
    transform: [{ rotate: '180deg' }],
  },
  rankText: {
    fontWeight: '900',
    lineHeight: 16,
  },
  twoRank: {
    fontWeight: '900',
  },
  smallSuit: {
    lineHeight: 14,
  },
});
