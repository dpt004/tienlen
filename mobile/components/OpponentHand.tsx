import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Player } from '../../shared/types';
import { useResponsiveLayout } from '../utils/responsive';
import { PlayingCard } from './PlayingCard';

interface OpponentHandProps {
  player: Player;
  isCurrentTurn: boolean;
  position: 'top' | 'left' | 'right';
  turnTimeRemaining?: number;
  turnTimeTotal?: number;
}

export function formatShortCoins(coins: number): string {
  if (coins >= 1000) {
    const k = coins / 1000;
    return Number.isInteger(k) ? `${k}K` : `${k.toFixed(1)}K`;
  }
  return String(coins);
}

export const OpponentHand: React.FC<OpponentHandProps> = ({
  player,
  isCurrentTurn,
  turnTimeRemaining,
  turnTimeTotal = 30,
}) => {
  const { cardScale } = useResponsiveLayout();
  const cardCount = player.cardCount ?? player.hand.length;
  const hasCards = cardCount > 0;
  const isLowCards = hasCards && cardCount <= 3;
  const timerFraction = isCurrentTurn && turnTimeRemaining != null
    ? turnTimeRemaining / turnTimeTotal
    : 1;
  const isUrgent = isCurrentTurn && turnTimeRemaining != null && turnTimeRemaining <= 10;

  const ringW = Math.round(48 * cardScale);
  const ringH = Math.round(64 * cardScale);

  return (
    <View style={styles.wrapper}>
      {/* Avatar circle with timer ring + card count badge */}
      <View style={styles.avatarArea}>
        {isCurrentTurn && (
          <View style={[
            styles.timerRing,
            { width: ringW, height: ringH },
            isUrgent && styles.timerRingUrgent,
            { opacity: timerFraction > 0 ? 1 : 0.3 },
          ]} />
        )}
        <View style={[styles.avatar, { minHeight: Math.round(54 * cardScale) }, isCurrentTurn && styles.avatarActive]}>
          {hasCards ? (
            <View style={styles.cardCountWrap}>
              <PlayingCard isFaceDown size="small" scale={cardScale} />
              <View style={[styles.cardCountBadge, isLowCards && styles.cardCountBadgeLow]}>
                <Text style={styles.cardCountText}>{cardCount}</Text>
              </View>
            </View>
          ) : (
            <View style={styles.finishedPill}>
              <Text style={styles.finishedText}>HẾT</Text>
            </View>
          )}
        </View>
      </View>

      <View style={[styles.nameBar, isCurrentTurn && styles.nameBarActive]}>
        <Text style={styles.nameText} numberOfLines={1}>
          {player.username}
        </Text>
        <Text style={styles.coinText}>
          {formatShortCoins(player.coins)}
        </Text>
      </View>

      {isCurrentTurn && turnTimeRemaining != null && (
        <View style={[styles.timerBadge, isUrgent && styles.timerBadgeUrgent]}>
          <Text style={[styles.timerText, isUrgent && styles.timerTextUrgent]}>
            {turnTimeRemaining}s
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: 3,
  },
  avatarArea: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  timerRing: {
    position: 'absolute',
    width: 50,
    height: 66,
    borderRadius: 10,
    borderWidth: 2.5,
    borderColor: '#22d3ee',
    zIndex: 0,
  },
  timerRingUrgent: {
    borderColor: '#ef4444',
  },
  avatar: {
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    minHeight: 54,
    zIndex: 1,
  },
  avatarActive: {
    shadowColor: '#22d3ee',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
    elevation: 10,
  },
  cardCountWrap: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardCountBadge: {
    position: 'absolute',
    bottom: -4,
    right: -6,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#0f172a',
    borderWidth: 1.5,
    borderColor: '#fbbf24',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 3,
    elevation: 6,
  },
  cardCountBadgeLow: {
    backgroundColor: '#991b1b',
    borderColor: '#fca5a5',
  },
  cardCountText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '900',
  },
  finishedPill: {
    backgroundColor: '#059669',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#34d399',
  },
  finishedText: {
    color: '#ffffff',
    fontWeight: '900',
    fontSize: 11,
    letterSpacing: 1,
  },
  nameBar: {
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    minWidth: 74,
    maxWidth: 120,
    alignItems: 'center',
  },
  nameBarActive: {
    borderColor: '#22d3ee',
    backgroundColor: 'rgba(8, 51, 68, 0.9)',
  },
  nameText: {
    color: '#e2e8f0',
    fontWeight: '800',
    fontSize: 10,
  },
  coinText: {
    color: '#fcd34d',
    fontWeight: '700',
    fontSize: 10,
  },
  timerBadge: {
    backgroundColor: 'rgba(8, 51, 68, 0.85)',
    borderWidth: 1,
    borderColor: '#22d3ee',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  timerBadgeUrgent: {
    backgroundColor: 'rgba(127, 29, 29, 0.85)',
    borderColor: '#ef4444',
  },
  timerText: {
    color: '#22d3ee',
    fontWeight: '900',
    fontSize: 10,
  },
  timerTextUrgent: {
    color: '#ef4444',
  },
});
