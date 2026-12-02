import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { GameTable } from '../../components/GameTable';
import { useAuthStore } from '../../store/authStore';
import { useGameStore } from '../../store/gameStore';
import { showConfirm } from '../../utils/alert';

export default function GameScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuthStore();
  const {
    currentRoom,
    gameState,
    sortMode,
    selectedCardIndices,
    gameFinishedInfo,
    turnTimeRemaining,
    turnTimeTotal,
    toggleCardSelection,
    toggleSortHand,
    playCards,
    pass,
    startGame,
    leaveRoom,
    clearFinishedInfo,
  } = useGameStore();

  useEffect(() => {
    if (!currentRoom) {
      router.replace('/(tabs)');
    }
  }, [currentRoom]);

  const handleLeaveGame = () => {
    showConfirm('Rời bàn?', 'Bạn chắc chắn muốn rời khỏi ván bài?', 'Rời bàn', () => {
      leaveRoom();
      router.replace('/(tabs)');
    });
  };

  const handleBackToRoom = () => {
    clearFinishedInfo();
    router.replace(`/room/${id}`);
  };

  const isHost = currentRoom?.hostId === user?.id;
  const canContinue = (currentRoom?.players.length ?? 0) >= 2;
  const didIWin = gameFinishedInfo?.winner === user?.id;

  if (!gameState || !user) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <Text style={styles.loadingText}>Đang tải bàn chơi...</Text>
      </SafeAreaView>
    );
  }

  return (
    <LinearGradient colors={['#241354', '#1a0e40', '#10072b']} style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        {/* Top-left exit + bet pill (offset below top screen edge/dead zone) */}
        <View style={styles.topLeftOverlay} pointerEvents="box-none">
          <TouchableOpacity
            style={styles.homeCircleBtn}
            onPress={handleLeaveGame}
            hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
            activeOpacity={0.75}
          >
            <Text style={styles.homeCircleText}>⌂</Text>
          </TouchableOpacity>
          <View style={styles.betPill}>
            <Text style={styles.betLabel}>
              VÁN: {(currentRoom?.betAmount ?? 50).toLocaleString()} xu
            </Text>
          </View>
        </View>

        <GameTable
          gameState={gameState}
          myPlayerId={user.id}
          selectedIndices={selectedCardIndices}
          sortMode={sortMode}
          turnTimeRemaining={turnTimeRemaining}
          turnTimeTotal={turnTimeTotal}
          onToggleSelect={toggleCardSelection}
          onSortHand={toggleSortHand}
          onPlayCards={playCards}
          onPass={pass}
        />

        {/* Game Over Modal */}
        <Modal visible={Boolean(gameFinishedInfo)} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <ScrollView
              contentContainerStyle={styles.modalScrollWrap}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.modalCard}>
                <View style={[styles.resultBanner, didIWin ? styles.resultBannerWin : styles.resultBannerLose]}>
                  <Text style={styles.modalTitle}>
                    {didIWin ? 'Bạn Thắng!' : 'Bạn Thua!'}
                  </Text>
                </View>
                {gameFinishedInfo?.bonusNote ? (
                  <Text style={styles.bonusBanner}>{gameFinishedInfo.bonusNote}</Text>
                ) : null}

                <View style={styles.resultsList}>
                  {gameFinishedInfo?.results.map((r) => (
                    <View
                      key={r.playerId}
                      style={[
                        styles.resultRow,
                        r.place === 1 && styles.winnerRow,
                      ]}
                    >
                      <Text style={styles.placeText}>#{r.place}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.resultName}>
                          {r.username} {r.playerId === user.id ? '(Bạn)' : ''}
                        </Text>
                        <Text style={styles.cardsLeftText}>
                          {r.cardsLeft === 0 ? 'Về nhất!' : `Còn ${r.cardsLeft} lá`}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.coinsDelta,
                          r.coinsChange >= 0 ? styles.coinsWin : styles.coinsLose,
                        ]}
                      >
                        {r.coinsChange >= 0
                          ? `+${r.coinsChange.toLocaleString()}`
                          : r.coinsChange.toLocaleString()}{' '}
                        xu
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={styles.modalBtnRow}>
                  <TouchableOpacity style={styles.secondaryBtn} onPress={handleBackToRoom}>
                    <Text style={styles.secondaryBtnText}>Phòng Chờ</Text>
                  </TouchableOpacity>
                  {isHost ? (
                    <TouchableOpacity
                      style={[styles.returnBtn, !canContinue && styles.returnBtnDisabled]}
                      disabled={!canContinue}
                      onPress={startGame}
                    >
                      <Text style={styles.returnBtnText}>
                        {canContinue ? 'Chơi Tiếp' : 'Chờ Thêm Người'}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.waitingHostPill}>
                      <Text style={styles.waitingHostText}>Chờ chủ phòng...</Text>
                    </View>
                  )}
                </View>
              </View>
            </ScrollView>
          </View>
        </Modal>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    position: 'relative',
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: '#1a0e40',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  topLeftOverlay: {
    position: 'absolute',
    top: 22,
    left: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    zIndex: 50,
    elevation: 20,
  },
  homeCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(26, 15, 62, 0.94)',
    borderWidth: 1.5,
    borderColor: '#fbbf24',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 5,
    elevation: 10,
  },
  homeCircleText: {
    color: '#fef08a',
    fontSize: 20,
    fontWeight: '900',
    marginTop: -2,
  },
  betPill: {
    backgroundColor: 'rgba(19, 10, 48, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.5)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  betLabel: {
    color: '#fbbf24',
    fontWeight: '900',
    fontSize: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    justifyContent: 'center',
    padding: 16,
  },
  modalScrollWrap: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#1a0e40',
    borderRadius: 20,
    padding: 18,
    borderWidth: 2,
    borderColor: '#fbbf24',
  },
  resultBanner: {
    alignSelf: 'center',
    paddingHorizontal: 26,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    marginBottom: 10,
  },
  resultBannerWin: {
    backgroundColor: '#22c55e',
    borderColor: '#86efac',
    borderBottomColor: '#15803d',
  },
  resultBannerLose: {
    backgroundColor: '#dc2626',
    borderColor: '#fca5a5',
    borderBottomColor: '#991b1b',
  },
  modalTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
  },
  bonusBanner: {
    color: '#86efac',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 10,
  },
  resultsList: {
    gap: 6,
    marginBottom: 14,
  },
  resultRow: {
    backgroundColor: '#0f1420',
    borderRadius: 10,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  winnerRow: {
    borderWidth: 1,
    borderColor: '#ffd700',
    backgroundColor: '#132a20',
  },
  placeText: {
    color: '#ffd700',
    fontWeight: '900',
    fontSize: 15,
    width: 26,
  },
  resultName: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  cardsLeftText: {
    color: '#94a3b8',
    fontSize: 11,
  },
  coinsDelta: {
    fontWeight: '800',
    fontSize: 13,
  },
  coinsWin: {
    color: '#4ade80',
  },
  coinsLose: {
    color: '#f87171',
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#2a3347',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: '#e2e8f0',
    fontWeight: '700',
    fontSize: 13,
  },
  returnBtn: {
    flex: 1.5,
    backgroundColor: '#10b981',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  returnBtnDisabled: {
    backgroundColor: '#334155',
  },
  returnBtnText: {
    color: '#fff',
    fontWeight: '900',
    fontSize: 14,
  },
  waitingHostPill: {
    flex: 1.5,
    backgroundColor: '#0f1420',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waitingHostText: {
    color: '#fbbf24',
    fontWeight: '700',
    fontSize: 13,
  },
});
