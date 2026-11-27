import React, { useEffect, useRef } from 'react';
import { Animated, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Card } from '../../shared/types';
import { useResponsiveLayout } from '../utils/responsive';
import { PlayingCard } from './PlayingCard';

interface PlayerHandProps {
  cards: Card[];
  selectedIndices: number[];
  onToggleSelect: (index: number) => void;
  isMyTurn: boolean;
}

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export const PlayerHand: React.FC<PlayerHandProps> = ({
  cards,
  selectedIndices,
  onToggleSelect,
}) => {
  const { width, cardScale } = useResponsiveLayout();
  const dealAnim = useRef(new Animated.Value(0)).current;
  const prevLenRef = useRef(0);

  useEffect(() => {
    if (cards.length > prevLenRef.current) {
      dealAnim.setValue(0);
      Animated.spring(dealAnim, {
        toValue: 1,
        friction: 7,
        tension: 65,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
    } else if (cards.length > 0 && prevLenRef.current === 0) {
      dealAnim.setValue(1);
    }
    prevLenRef.current = cards.length;
  }, [cards.length, dealAnim]);

  const handTranslateY = dealAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [30, 0],
  });

  // Dynamically compute card overlap so all 13 cards fit across different phone widths
  const cardWidth = Math.round(56 * cardScale);
  const availableWidth = Math.max(width - 48, 260);
  const overlap =
    cards.length > 1
      ? Math.max(
          -Math.round(cardWidth * 0.56),
          Math.min(-Math.round(14 * cardScale), Math.floor((availableWidth - cardWidth * cards.length) / (cards.length - 1)))
        )
      : 0;

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          height: Math.round(108 * cardScale),
          opacity: dealAnim,
          transform: [{ translateY: handTranslateY }],
        },
      ]}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {cards.map((card, index) => (
          <View
            key={`${card.rank}-${card.suit}`}
            style={[styles.cardSlot, index > 0 && { marginLeft: overlap }]}
          >
            <PlayingCard
              card={card}
              size="large"
              scale={cardScale}
              isSelected={selectedIndices.includes(index)}
              isDisabled={false}
              onPress={() => onToggleSelect(index)}
            />
          </View>
        ))}
      </ScrollView>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    height: 108,
    justifyContent: 'flex-end',
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 22,
    paddingBottom: 4,
    alignItems: 'flex-end',
    flexGrow: 1,
    justifyContent: 'center',
  },
  cardSlot: {
    zIndex: 1,
  },
  overlap: {
    marginLeft: -16,
  },
});
