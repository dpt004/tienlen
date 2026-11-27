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
import { evaluateSelectedPlay, getComboLabel } from '../utils/cardHelper';
import { useResponsiveLayout } from '../utils/responsive';
import { formatShortCoins, OpponentHand } from './OpponentHand';
import { PlayerHand } from './PlayerHand';
import { PlayingCard } from './PlayingCard';

interface GameTableProps {
  gameState: GameState;
  myPlayerId: string;
  selectedIndices: number[];
  sortMode?: 'rank' | 'smart';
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
  sortMode = 'rank',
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
  const playEval = evaluateSelectedPlay(
    me?.hand ?? [],
    selectedIndices,
    gameState.lastCombo,
    gameState.lastPlayerId,
    myPlayerId,
    gameState.isFirstTurn,
    isMyTurn
  );
  const canOutOfTurnFourPairCut = playEval.isFourPairCut;
  const canPlay = playEval.isValid;
  const lastPlayer = gameState.lastPlayerId
    ? players.find((p) => p.id === gameState.lastPlayerId)
    : null;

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
          <Text style={styles.feltWatermark}>♠ ♥ ♣ ♦</Text>
          <View style={styles.pileArea}>
            {gameState.lastCombo ? (
              <>
                <View style={[styles.comboInfoPill, isPowerPlay && styles.comboInfoPillPower]}>
                  <Text style={styles.comboInfoText} numberOfLines={1}>
                    {lastPlayer ? `${lastPlayer.username} • ` : ''}
                    {getComboLabel(gameState.lastCombo)}
                  </Text>
                </View>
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
              </>
            ) : (
              <View style={[styles.turnHintPill, isMyTurn && styles.turnHintPillActive]}>
                <Text style={[styles.turnHintText, isMyTurn && styles.turnHintTextActive]}>
                  {gameState.isFirstTurn
                    ? 'Ai giữ 3♠ đánh trước'
                    : isMyTurn
                    ? 'Lượt của bạn — Tự do ra bài'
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
            { minWidth: Math.round(118 * scale), paddingVertical: isCompactHeight ? 6 : 8 },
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
            {canOutOfTurnFourPairCut ? '⚡ Chặt 4 đôi thông' : 'Đánh'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.sortPillBtn} onPress={onSortHand}>
          <Text style={styles.sortPillText}>
            {sortMode === 'smart' ? '⇅ Bộ' : '⇅ Số'}
          </Text>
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
          <Text style={styles.myNameText} numberOfLines={1}>
            {me?.username || 'Bạn'}
          </Text>
          <View style={styles.coinDot} />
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
    borderRadius: 28,
    borderWidth: 2,
    borderColor: 'rgba(251, 191, 36, 0.35)',
    backgroundColor: 'rgba(4, 38, 26, 0.48)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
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
    position: 'relative',
  },
  feltWatermark: {
    position: 'absolute',
    fontSize: 30,
    letterSpacing: 10,
    color: 'rgba(255, 255, 255, 0.04)',
    fontWeight: '900',
  },
  pileArea: {
    minHeight: 74,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  comboInfoPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.35)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 2,
    maxWidth: 220,
  },
  comboInfoPillPower: {
    backgroundColor: 'rgba(124, 45, 18, 0.85)',
    borderColor: '#fbbf24',
  },
  comboInfoText: {
    color: '#f8fafc',
    fontSize: 11,
    fontWeight: '800',
  },
  currentComboLayer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  centerOverlap: {
    marginLeft: -18,
  },
  turnHintPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.25)',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 7,
  },
  turnHintPillActive: {
    backgroundColor: 'rgba(6, 78, 59, 0.85)',
    borderColor: '#34d399',
  },
  turnHintText: {
    color: 'rgba(226, 232, 240, 0.88)',
    fontSize: 13,
    fontWeight: '700',
  },
  turnHintTextActive: {
    color: '#a7f3d0',
    fontWeight: '800',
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
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 6,
  },
  passBtn: {
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    borderWidth: 1.5,
    borderColor: '#64748b',
  },
  playBtnActive: {
    backgroundColor: '#059669',
    borderWidth: 1.5,
    borderColor: '#6ee7b7',
    shadowColor: '#10b981',
    shadowOpacity: 0.5,
  },
  cutBtn: {
    backgroundColor: '#ea580c',
    borderWidth: 1.5,
    borderColor: '#fde047',
    shadowColor: '#f97316',
    shadowOpacity: 0.6,
  },
  btnMuted: {
    backgroundColor: 'rgba(30, 41, 59, 0.65)',
    borderWidth: 1,
    borderColor: '#334155',
    opacity: 0.45,
  },
  actionBtnText: {
    color: '#ffffff',
    fontWeight: '900',
    fontSize: 14,
    letterSpacing: 0.3,
  },
  sortPillBtn: {
    position: 'absolute',
    right: 16,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    borderWidth: 1.5,
    borderColor: '#64748b',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 6,
  },
  sortPillText: {
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: '800',
  },
  handContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  myCoinBar: {
    position: 'absolute',
    bottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderWidth: 1.5,
    borderColor: '#475569',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 3,
    zIndex: 10,
  },
  myCoinBarActive: {
    borderColor: '#22d3ee',
    backgroundColor: 'rgba(8, 51, 68, 0.95)',
    shadowColor: '#22d3ee',
    shadowOpacity: 0.5,
    shadowRadius: 6,
  },
  myNameText: {
    color: '#e2e8f0',
    fontWeight: '800',
    fontSize: 12,
    maxWidth: 100,
  },
  coinDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#64748b',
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
