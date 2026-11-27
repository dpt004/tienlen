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
  const hasCards = (player.cardCount ?? player.hand.length) > 0;
  const timerFraction = isCurrentTurn && turnTimeRemaining != null
    ? turnTimeRemaining / turnTimeTotal
    : 1;
  const isUrgent = isCurrentTurn && turnTimeRemaining != null && turnTimeRemaining <= 10;

  const ringW = Math.round(48 * cardScale);
  const ringH = Math.round(64 * cardScale);

  return (
    <View style={styles.wrapper}>
      {/* Gold-rimmed avatar + card back */}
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
            <PlayingCard isFaceDown size="small" scale={cardScale} />
          ) : (
            <View style={styles.finishedPill}>
              <Text style={styles.finishedText}>HẾT</Text>
            </View>
          )}
        </View>
      </View>

      <View style={[styles.nameBar, isCurrentTurn && styles.nameBarActive]}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarInitial}>
            {player.username.charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={styles.nameInfo}>
          <Text style={styles.nameText} numberOfLines={1}>
            {player.username}
          </Text>
          <View style={styles.coinRow}>
            <View style={styles.goldCoinDot} />
            <Text style={styles.coinText}>
              {formatShortCoins(player.coins)}
            </Text>
          </View>
        </View>
      </View>

      {isCurrentTurn && turnTimeRemaining != null && (
        <View style={[styles.timerBadge, isUrgent && styles.timerBadgeUrgent]}>
          <Text style={[styles.timerText, isUrgent && styles.timerTextUrgent]}>
            ⏱ {turnTimeRemaining}s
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(19, 10, 48, 0.88)',
    borderWidth: 1.5,
    borderColor: 'rgba(251, 191, 36, 0.55)',
    borderRadius: 16,
    paddingHorizontal: 7,
    paddingVertical: 3,
    minWidth: 88,
    maxWidth: 132,
  },
  nameBarActive: {
    borderColor: '#fbbf24',
    backgroundColor: 'rgba(46, 26, 94, 0.95)',
    shadowColor: '#fbbf24',
    shadowOpacity: 0.55,
    shadowRadius: 8,
    elevation: 8,
  },
  avatarCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#312e81',
    borderWidth: 1.5,
    borderColor: '#fbbf24',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    color: '#fef08a',
    fontWeight: '900',
    fontSize: 10,
  },
  nameInfo: {
    flex: 1,
  },
  nameText: {
    color: '#f8fafc',
    fontWeight: '800',
    fontSize: 10,
  },
  coinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  goldCoinDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fbbf24',
    borderWidth: 1,
    borderColor: '#fef08a',
  },
  coinText: {
    color: '#fcd34d',
    fontWeight: '800',
    fontSize: 10,
  },
  timerBadge: {
    backgroundColor: 'rgba(19, 10, 48, 0.9)',
    borderWidth: 1,
    borderColor: '#fbbf24',
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  timerBadgeUrgent: {
    backgroundColor: 'rgba(127, 29, 29, 0.9)',
    borderColor: '#ef4444',
  },
  timerText: {
    color: '#fde047',
    fontWeight: '900',
    fontSize: 10,
  },
  timerTextUrgent: {
    color: '#ef4444',
  },
});
