import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import {
  Modal,
  SafeAreaView,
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
    selectedCardIndices,
    gameFinishedInfo,
    turnTimeRemaining,
    turnTimeTotal,
    toggleCardSelection,
    toggleSortHand,
    playCards,
    pass,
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

  if (!gameState || !user) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <Text style={styles.loadingText}>Đang tải bàn chơi...</Text>
      </SafeAreaView>
    );
  }

  return (
    <LinearGradient colors={['#0f4c35', '#0a3d2a', '#07301f']} style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        {/* Minimal top-left bar matching reference */}
        <View style={styles.topLeftOverlay}>
          <TouchableOpacity style={styles.homeCircleBtn} onPress={handleLeaveGame}>
            <Text style={styles.homeCircleText}>⌂</Text>
          </TouchableOpacity>
          <Text style={styles.betLabel}>
            VÁN: {(currentRoom?.betAmount ?? 50).toLocaleString()}
          </Text>
        </View>

        <GameTable
          gameState={gameState}
          myPlayerId={user.id}
          selectedIndices={selectedCardIndices}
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
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>VÁN BÀI KẾT THÚC</Text>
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

              <TouchableOpacity style={styles.returnBtn} onPress={handleBackToRoom}>
                <Text style={styles.returnBtnText}>Quay Lại Phòng Chờ</Text>
              </TouchableOpacity>
            </View>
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
    backgroundColor: '#134d37',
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
    top: 8,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    zIndex: 20,
  },
  homeCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderWidth: 1.5,
    borderColor: '#475569',
    justifyContent: 'center',
    alignItems: 'center',
  },
  homeCircleText: {
    color: '#e2e8f0',
    fontSize: 18,
    fontWeight: '900',
    marginTop: -2,
  },
  betLabel: {
    color: '#fbbf24',
    fontWeight: '900',
    fontSize: 13,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#1a1f2e',
    borderRadius: 18,
    padding: 18,
    borderWidth: 2,
    borderColor: '#ffd700',
  },
  modalTitle: {
    color: '#ffd700',
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 8,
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
  returnBtn: {
    backgroundColor: '#ffd700',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  returnBtnText: {
    color: '#0a0e17',
    fontWeight: '900',
    fontSize: 14,
  },
});
