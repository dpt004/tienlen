import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  FlatList,
  SafeAreaView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuthStore } from '../../store/authStore';
import { useGameStore } from '../../store/gameStore';

export default function WaitingRoomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuthStore();
  const {
    currentRoom,
    gameState,
    chatMessages,
    leaveRoom,
    toggleReady,
    startGame,
    sendChat,
  } = useGameStore();
  const [chatText, setChatText] = useState('');

  useEffect(() => {
    if (!currentRoom) {
      router.replace('/(tabs)');
    }
  }, [currentRoom]);

  useEffect(() => {
    if (gameState && gameState.phase === 'playing') {
      router.replace(`/game/${id}`);
    }
  }, [gameState?.phase]);

  if (!currentRoom) return null;

  const isHost = currentRoom.hostId === user?.id;
  const me = currentRoom.players.find((p) => p.id === user?.id);
  const isGameInProgress = currentRoom.gameState?.phase === 'playing';
  const allReady =
    currentRoom.players.length >= 2 &&
    currentRoom.players.filter((p) => p.id !== currentRoom.hostId).every((p) => p.isReady);

  const handleShareCode = async () => {
    try {
      await Share.share({
        message: `Vào chơi Tiến Lên Miền Nam cùng tôi! Mã phòng: ${currentRoom.code}`,
      });
    } catch {
      // ignore cancel
    }
  };

  const handleLeave = () => {
    leaveRoom();
    router.replace('/(tabs)');
  };

  const handleSendChat = () => {
    if (!chatText.trim()) return;
    sendChat(chatText);
    setChatText('');
  };

  return (
    <LinearGradient colors={['#101935', '#19123a', '#0c1224']} style={{ flex: 1 }}>
      <SafeAreaView style={styles.container}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.leaveBtn} onPress={handleLeave}>
            <Text style={styles.leaveText}>Rời phòng</Text>
          </TouchableOpacity>
          <Text style={styles.betText}>
            Cược: {currentRoom.betAmount.toLocaleString()} xu/lá
          </Text>
        </View>

        {/* 2-Column Landscape Room Layout */}
        <View style={styles.columns}>
          {/* Left Column: Room Code + Primary Action */}
          <View style={styles.leftCol}>
            <View style={styles.codeBanner}>
              <Text style={styles.codeLabel}>MÃ PHÒNG</Text>
              <Text style={styles.codeValue}>{currentRoom.code}</Text>
              <TouchableOpacity style={styles.shareBtn} onPress={handleShareCode}>
                <Text style={styles.shareText}>Chia sẻ mã mời bạn bè</Text>
              </TouchableOpacity>
            </View>

            {isGameInProgress ? (
              <View style={styles.inProgressNotice}>
                <Text style={styles.inProgressText}>
                  Ván đấu đang diễn ra — Chờ hết ván để chơi ván tiếp theo
                </Text>
              </View>
            ) : isHost ? (
              <TouchableOpacity
                style={[styles.primaryBtn, !allReady && styles.primaryBtnDisabled]}
                disabled={!allReady}
                onPress={startGame}
              >
                <Text style={styles.primaryBtnText}>
                  {currentRoom.players.length < 2
                    ? 'Đang chờ thêm bạn bè...'
                    : allReady
                    ? 'Bắt Đầu Ván Đấu'
                    : 'Đang chờ mọi người sẵn sàng...'}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.primaryBtn, me?.isReady && styles.unreadyBtn]}
                onPress={toggleReady}
              >
                <Text style={styles.primaryBtnText}>
                  {me?.isReady ? 'Hủy Sẵn Sàng' : 'Sẵn Sàng'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Right Column: Players + Chat */}
          <View style={styles.rightCol}>
            <Text style={styles.sectionTitle}>
              Người chơi ({currentRoom.players.length}/{currentRoom.maxPlayers})
            </Text>
            <View style={styles.playersBox}>
              {currentRoom.players.map((p) => {
                const pIsHost = p.id === currentRoom.hostId;
                return (
                  <View key={p.id} style={styles.playerRow}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>
                        {p.username.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.playerName} numberOfLines={1}>
                        {p.username} {p.id === user?.id ? '(Bạn)' : ''}
                      </Text>
                      <Text style={styles.playerCoins}>{p.coins.toLocaleString()} xu</Text>
                    </View>
                    {pIsHost ? (
                      <View style={styles.hostBadge}>
                        <Text style={styles.hostBadgeText}>Chủ phòng</Text>
                      </View>
                    ) : (
                      <View
                        style={[
                          styles.readyBadge,
                          p.isReady ? styles.readyYes : styles.readyNo,
                        ]}
                      >
                        <Text style={styles.readyBadgeText}>
                          {p.isReady ? 'Sẵn sàng' : 'Đang chờ'}
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>

            <View style={styles.chatContainer}>
              <FlatList
                data={chatMessages}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <Text style={styles.chatLine}>
                    <Text style={styles.chatUser}>{item.username}: </Text>
                    <Text style={styles.chatMsg}>{item.message}</Text>
                  </Text>
                )}
                ListEmptyComponent={
                  <Text style={styles.chatEmpty}>Nhắn tin với mọi người trong phòng...</Text>
                }
              />
              <View style={styles.chatInputRow}>
                <TextInput
                  style={styles.chatInput}
                  placeholder="Nhắn tin..."
                  placeholderTextColor="#64748b"
                  value={chatText}
                  onChangeText={setChatText}
                  onSubmitEditing={handleSendChat}
                />
                <TouchableOpacity style={styles.chatSendBtn} onPress={handleSendChat}>
                  <Text style={styles.chatSendText}>Gửi</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  leaveBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#1a1f2e',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  leaveText: {
    color: '#f87171',
    fontWeight: '700',
    fontSize: 12,
  },
  betText: {
    color: '#ffd700',
    fontWeight: '800',
    fontSize: 14,
  },
  columns: {
    flex: 1,
    flexDirection: 'row',
    gap: 14,
  },
  leftCol: {
    flex: 4,
    justifyContent: 'space-between',
  },
  rightCol: {
    flex: 6,
  },
  codeBanner: {
    flex: 1,
    backgroundColor: '#0d4b2d',
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#ffd700',
    marginBottom: 10,
  },
  codeLabel: {
    color: '#a7f3d0',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
  },
  codeValue: {
    color: '#ffd700',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 6,
    marginVertical: 6,
  },
  shareBtn: {
    backgroundColor: 'rgba(10, 14, 23, 0.45)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
  },
  shareText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
  },
  sectionTitle: {
    color: '#e2e8f0',
    fontWeight: '800',
    fontSize: 13,
    marginBottom: 6,
  },
  playersBox: {
    gap: 6,
    marginBottom: 8,
  },
  playerRow: {
    backgroundColor: '#1a1f2e',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#252f45',
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#1f6f43',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  avatarText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 13,
  },
  playerName: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  playerCoins: {
    color: '#ffd700',
    fontSize: 11,
  },
  hostBadge: {
    backgroundColor: 'rgba(255, 215, 0, 0.18)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ffd700',
  },
  hostBadgeText: {
    color: '#ffd700',
    fontWeight: '700',
    fontSize: 11,
  },
  readyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  readyYes: {
    backgroundColor: '#14532d',
  },
  readyNo: {
    backgroundColor: '#334155',
  },
  readyBadgeText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 11,
  },
  chatContainer: {
    flex: 1,
    backgroundColor: '#131824',
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: '#252f45',
  },
  chatLine: {
    marginBottom: 3,
    fontSize: 12,
  },
  chatUser: {
    color: '#ffd700',
    fontWeight: '700',
  },
  chatMsg: {
    color: '#e2e8f0',
  },
  chatEmpty: {
    color: '#64748b',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 8,
  },
  chatInputRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  chatInput: {
    flex: 1,
    backgroundColor: '#0a0e17',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: '#fff',
    fontSize: 12,
    borderWidth: 1,
    borderColor: '#2a3347',
  },
  chatSendBtn: {
    backgroundColor: '#1f6f43',
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: 8,
  },
  chatSendText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
  },
  primaryBtn: {
    backgroundColor: '#ffd700',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtnDisabled: {
    backgroundColor: '#334155',
  },
  inProgressNotice: {
    backgroundColor: 'rgba(180, 83, 9, 0.25)',
    borderWidth: 1.5,
    borderColor: '#fbbf24',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  inProgressText: {
    color: '#fde047',
    fontWeight: '800',
    fontSize: 13,
    textAlign: 'center',
  },
  unreadyBtn: {
    backgroundColor: '#475569',
  },
  primaryBtnText: {
    color: '#0a0e17',
    fontWeight: '900',
    fontSize: 14,
  },
});
