import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { GameState, Player, Rank } from '../../shared/types';
import { useResponsiveLayout } from '../utils/responsive';
import { formatShortCoins, OpponentHand } from './OpponentHand';
import { PlayerHand } from './PlayerHand';
import { PlayingCard } from './PlayingCard';

interface GameTableProps {
  gameState: GameState;
  myPlayerId: string;
  selectedIndices: number[];
  turnTimeRemaining: number;
  turnTimeTotal: number;
  onToggleSelect: (index: number) => void;
  onSortHand: () => void;
  onPlayCards: () => void;
  onPass: () => void;
}

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export const GameTable: React.FC<GameTableProps> = ({
  gameState,
  myPlayerId,
  selectedIndices,
  turnTimeRemaining,
  turnTimeTotal,
  onToggleSelect,
  onSortHand,
  onPlayCards,
  onPass,
}) => {
  const { scale, cardScale, isCompactHeight } = useResponsiveLayout();
  const players = gameState.players;
  const myIndex = players.findIndex((p) => p.id === myPlayerId);
  const currentTurnPlayer = players[gameState.currentPlayerIndex];
  const isMyTurn = currentTurnPlayer?.id === myPlayerId;
  const canPass =
    isMyTurn &&
    gameState.lastCombo !== null &&
    gameState.lastPlayerId !== myPlayerId;
  const me = myIndex !== -1 ? players[myIndex] : null;
  const canOutOfTurnFourPairCut =
    !isMyTurn &&
    gameState.lastCombo !== null &&
    gameState.lastPlayerId !== myPlayerId &&
    selectedIndices.length === 8;
  const canPlay = (isMyTurn && selectedIndices.length > 0) || canOutOfTurnFourPairCut;

  const isUrgent = turnTimeRemaining <= 10;
  const timerPercent = Math.max(
    0,
    Math.min(100, (turnTimeRemaining / (turnTimeTotal || 30)) * 100)
  );

  const throwAnim = useRef(new Animated.Value(1)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const comboKey = gameState.lastCombo
    ? `${gameState.lastPlayerId}-${gameState.lastCombo.cards
        .map((c) => `${c.rank}:${c.suit}`)
        .join(',')}`
    : 'empty';

  const isPowerPlay =
    gameState.lastCombo?.type === 'four_of_a_kind' ||
    gameState.lastCombo?.type === 'three_pair_straight' ||
    gameState.lastCombo?.type === 'four_pair_straight' ||
    (gameState.lastCombo?.type === 'single' &&
      gameState.lastCombo.cards[0]?.rank === Rank.Two);

  useEffect(() => {
    if (!gameState.lastCombo) return;

    throwAnim.setValue(0);
    Animated.spring(throwAnim, {
      toValue: 1,
      friction: 6,
      tension: 120,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();

    if (isPowerPlay) {
      shakeAnim.setValue(0);
      Animated.sequence([
        Animated.timing(shakeAnim, { toValue: 8, duration: 45, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(shakeAnim, { toValue: -8, duration: 45, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(shakeAnim, { toValue: 5, duration: 45, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(shakeAnim, { toValue: -5, duration: 45, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(shakeAnim, { toValue: 0, duration: 45, useNativeDriver: USE_NATIVE_DRIVER }),
      ]).start();
    }
  }, [comboKey]);

  const orderedOpponents: Player[] = [];
  if (myIndex !== -1) {
    for (let i = 1; i < players.length; i++) {
      orderedOpponents.push(players[(myIndex + i) % players.length]);
    }
  }

  let leftPlayer: Player | undefined;
  let topPlayer: Player | undefined;
  let rightPlayer: Player | undefined;

  if (orderedOpponents.length === 1) {
    topPlayer = orderedOpponents[0];
  } else if (orderedOpponents.length === 2) {
    leftPlayer = orderedOpponents[0];
    rightPlayer = orderedOpponents[1];
  } else if (orderedOpponents.length >= 3) {
    leftPlayer = orderedOpponents[0];
    topPlayer = orderedOpponents[1];
    rightPlayer = orderedOpponents[2];
  }

  const centerTranslateY = throwAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [34, 0],
  });
  const centerScale = throwAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.74, 1],
  });

  return (
    <View style={styles.table}>
      {/* Top opponent */}
      <View style={[styles.topRow, { minHeight: Math.round(64 * scale) }]}>
        {topPlayer ? (
          <OpponentHand
            player={topPlayer}
            isCurrentTurn={currentTurnPlayer?.id === topPlayer.id}
            position="top"
            turnTimeRemaining={turnTimeRemaining}
            turnTimeTotal={turnTimeTotal}
          />
        ) : null}
      </View>

      {/* Middle row: Left opponent, Center play pile, Right opponent */}
      <View style={[styles.middleRow, { paddingHorizontal: Math.round(12 * scale) }]}>
        <View style={[styles.sideSlot, { width: Math.round(96 * scale) }]}>
          {leftPlayer && (
            <OpponentHand
              player={leftPlayer}
              isCurrentTurn={currentTurnPlayer?.id === leftPlayer.id}
              position="left"
              turnTimeRemaining={turnTimeRemaining}
              turnTimeTotal={turnTimeTotal}
            />
          )}
        </View>

        <View style={styles.centerZone}>
          <View style={styles.pileArea}>
            {gameState.lastCombo ? (
              <Animated.View
                style={[
                  styles.currentComboLayer,
                  {
                    opacity: throwAnim,
                    transform: [
                      { translateY: centerTranslateY },
                      { translateX: shakeAnim },
                      { scale: centerScale },
                    ],
                  },
                ]}
              >
                {gameState.lastCombo.cards.map((card, i) => (
                  <View
                    key={`cur-${card.rank}-${card.suit}-${i}`}
                    style={i > 0 ? { marginLeft: -Math.round(18 * cardScale) } : undefined}
                  >
                    <PlayingCard card={card} size="medium" scale={cardScale} />
                  </View>
                ))}
              </Animated.View>
            ) : (
              <View style={styles.turnHintPill}>
                <Text style={styles.turnHintText}>
                  {gameState.isFirstTurn
                    ? 'Ai giữ 3♠ đánh trước'
                    : isMyTurn
                    ? 'Lượt của bạn'
                    : `Lượt của ${currentTurnPlayer?.username || '...'}`}
                </Text>
              </View>
            )}
          </View>
        </View>

        <View style={[styles.sideSlot, { width: Math.round(96 * scale) }]}>
          {rightPlayer && (
            <OpponentHand
              player={rightPlayer}
              isCurrentTurn={currentTurnPlayer?.id === rightPlayer.id}
              position="right"
              turnTimeRemaining={turnTimeRemaining}
              turnTimeTotal={turnTimeTotal}
            />
          )}
        </View>
      </View>

      {/* Symmetric Action Row above Hand + Sort button on right */}
      <View style={[styles.actionRowWrap, { gap: Math.round(16 * scale) }]}>
        <TouchableOpacity
          style={[
            styles.actionBtn,
            { minWidth: Math.round(112 * scale), paddingVertical: isCompactHeight ? 6 : 8 },
            styles.passBtn,
            !canPass && styles.btnMuted,
          ]}
          disabled={!canPass}
          onPress={onPass}
        >
          <Text style={[styles.actionBtnText, { fontSize: Math.round(14 * Math.min(scale, 1.1)) }]}>
            Bỏ lượt
          </Text>
        </TouchableOpacity>

        {isMyTurn ? (
          <View style={[styles.myTimerPill, isUrgent && styles.myTimerPillUrgent]}>
            <Text style={[styles.myTimerText, isUrgent && styles.myTimerTextUrgent]}>
              {turnTimeRemaining}s
            </Text>
          </View>
        ) : (
          <View style={styles.myTimerSpacer} />
        )}

        <TouchableOpacity
          style={[
            styles.actionBtn,
            { minWidth: Math.round(112 * scale), paddingVertical: isCompactHeight ? 6 : 8 },
            canOutOfTurnFourPairCut
              ? styles.cutBtn
              : canPlay
              ? styles.playBtnActive
              : styles.btnMuted,
          ]}
          disabled={!canPlay}
          onPress={onPlayCards}
        >
          <Text style={[styles.actionBtnText, { fontSize: Math.round(14 * Math.min(scale, 1.1)) }]}>
            {canOutOfTurnFourPairCut ? 'Chặt 4 đôi thông' : 'Đánh'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.sortCircleBtn} onPress={onSortHand}>
          <Text style={styles.sortCircleText}>↻</Text>
        </TouchableOpacity>
      </View>

      {/* Bottom Hand + Player Coin Bar overlapping bottom edge */}
      <View style={styles.handContainer}>
        {me && (
          <PlayerHand
            cards={me.hand}
            selectedIndices={selectedIndices}
            onToggleSelect={onToggleSelect}
            isMyTurn={isMyTurn}
          />
        )}

        <View style={[styles.myCoinBar, isMyTurn && styles.myCoinBarActive]}>
          <Text style={styles.myCoinText}>
            {formatShortCoins(me?.coins ?? 0)}
          </Text>
        </View>

        {/* Bottom 30s countdown bar */}
        <View style={styles.timerBarTrack}>
          <View
            style={[
              styles.timerBarFill,
              isUrgent && styles.timerBarFillUrgent,
              { width: `${timerPercent}%` },
            ]}
          />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  table: {
    flex: 1,
    justifyContent: 'space-between',
    margin: 6,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(251, 191, 36, 0.22)',
    backgroundColor: 'rgba(6, 46, 32, 0.35)',
    overflow: 'hidden',
  },
  topRow: {
    alignItems: 'center',
    minHeight: 68,
    justifyContent: 'flex-start',
    paddingTop: 4,
  },
  middleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  sideSlot: {
    width: 100,
    alignItems: 'center',
  },
  centerZone: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 90,
  },
  pileArea: {
    minHeight: 74,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentComboLayer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  centerOverlap: {
    marginLeft: -18,
  },
  turnHintPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.25)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  turnHintText: {
    color: 'rgba(226, 232, 240, 0.85)',
    fontSize: 13,
    fontWeight: '700',
  },
  actionRowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    paddingHorizontal: 24,
    marginBottom: 2,
    position: 'relative',
  },
  myTimerPill: {
    minWidth: 44,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(8, 51, 68, 0.85)',
    borderWidth: 1.5,
    borderColor: '#22d3ee',
    alignItems: 'center',
  },
  myTimerPillUrgent: {
    backgroundColor: 'rgba(127, 29, 29, 0.85)',
    borderColor: '#ef4444',
  },
  myTimerText: {
    color: '#22d3ee',
    fontWeight: '900',
    fontSize: 12,
  },
  myTimerTextUrgent: {
    color: '#fca5a5',
  },
  myTimerSpacer: {
    width: 44,
  },
  actionBtn: {
    minWidth: 118,
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 5,
  },
  passBtn: {
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderWidth: 1.5,
    borderColor: '#475569',
  },
  playBtnActive: {
    backgroundColor: '#059669',
    borderWidth: 1.5,
    borderColor: '#34d399',
  },
  cutBtn: {
    backgroundColor: '#ea580c',
    borderWidth: 1.5,
    borderColor: '#fdba74',
  },
  btnMuted: {
    backgroundColor: 'rgba(55, 65, 81, 0.7)',
    borderWidth: 1,
    borderColor: '#4b5563',
    opacity: 0.55,
  },
  actionBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 14,
  },
  sortCircleBtn: {
    position: 'absolute',
    right: 18,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    borderWidth: 1.5,
    borderColor: '#475569',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 6,
  },
  sortCircleText: {
    color: '#e2e8f0',
    fontSize: 18,
    fontWeight: '900',
    marginTop: -2,
  },
  handContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  myCoinBar: {
    position: 'absolute',
    bottom: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1.5,
    borderColor: '#475569',
    borderRadius: 8,
    paddingHorizontal: 22,
    paddingVertical: 2,
    zIndex: 10,
  },
  myCoinBarActive: {
    borderColor: '#22d3ee',
    backgroundColor: 'rgba(8, 51, 68, 0.9)',
  },
  myCoinText: {
    color: '#fcd34d',
    fontWeight: '900',
    fontSize: 13,
  },
  timerBarTrack: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },
  timerBarFill: {
    height: 3,
    backgroundColor: '#22d3ee',
  },
  timerBarFillUrgent: {
    backgroundColor: '#ef4444',
  },
});
