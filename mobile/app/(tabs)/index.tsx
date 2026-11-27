import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Modal,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { BAILOUT_AMOUNT, BAILOUT_THRESHOLD, DAILY_BONUS } from '../../../shared/types';
import { RoomCard } from '../../components/RoomCard';
import { useAuthStore } from '../../store/authStore';
import { useGameStore } from '../../store/gameStore';
import { showAlert, showPromptConfirm } from '../../utils/alert';

const BET_OPTIONS = [50, 100, 150, 200, 500];
const PLAYER_OPTIONS = [2, 3, 4];

export default function LobbyScreen() {
  const router = useRouter();
  const {
    user,
    canClaimDaily,
    canClaimBailout,
    bailoutUsedToday,
    claimDailyBonus,
    claimBailout,
    refreshUser,
  } = useAuthStore();
  const { rooms, currentRoom, fetchRooms, createRoom, joinRoom } = useGameStore();

  const [refreshing, setRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [betAmount, setBetAmount] = useState(50);
  const [betInput, setBetInput] = useState('50');
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [isPrivate, setIsPrivate] = useState(false);
  const [roomCodeInput, setRoomCodeInput] = useState('');

  useEffect(() => {
    fetchRooms();
  }, []);

  useEffect(() => {
    if (currentRoom) {
      router.push(`/room/${currentRoom.id}`);
    }
  }, [currentRoom?.id]);

  const handleRefresh = async () => {
    setRefreshing(true);
    fetchRooms();
    await refreshUser();
    setRefreshing(false);
  };

  const handleClaimDaily = async () => {
    try {
      const msg = await claimDailyBonus();
      showAlert('Thưởng hàng ngày', msg);
    } catch (err: any) {
      showAlert('Thông báo', err?.response?.data?.error || 'Không thể nhận thưởng');
    }
  };

  const handleClaimBailout = async () => {
    showPromptConfirm(
      'Phao cứu sinh',
      'Nhập "tôi là con gà" để nhận cứu trợ:',
      'tôi là con gà',
      async () => {
        try {
          const msg = await claimBailout();
          showAlert('Phao cứu sinh', msg);
        } catch (err: any) {
          showAlert('Thông báo', err?.response?.data?.error || 'Không thể nhận cứu trợ');
        }
      }
    );
  };

  const updateBet = (val: number) => {
    const clamped = Math.max(50, Math.min(50000, val));
    setBetAmount(clamped);
    setBetInput(String(clamped));
  };

  const handleCreateRoom = () => {
    const parsed = Number(betInput.trim());
    if (!Number.isFinite(parsed) || parsed < 50 || parsed > 50000 || parsed % 50 !== 0) {
      showAlert(
        'Mức cược không hợp lệ',
        'Mức cược mỗi lá phải là bội số của 50 (VD: 50, 100, 150, 200...)'
      );
      return;
    }
    setShowCreateModal(false);
    createRoom(parsed, isPrivate, maxPlayers);
  };

  const handleJoinByCode = () => {
    const code = roomCodeInput.trim().toUpperCase();
    if (code.length < 4) {
      showAlert('Lỗi', 'Vui lòng nhập mã phòng hợp lệ');
      return;
    }
    setShowCodeModal(false);
    setRoomCodeInput('');
    joinRoom(code);
  };

  return (
    <LinearGradient colors={['#101935', '#19123a', '#0c1224']} style={{ flex: 1 }}>
      <SafeAreaView style={styles.container}>
        {/* Compact Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>
            Sảnh Chơi <Text style={styles.welcome}>• {user?.username}</Text>
          </Text>
          <View style={styles.coinBadge}>
            <Text style={styles.coinText}>{(user?.coins ?? 0).toLocaleString()} xu</Text>
          </View>
        </View>

        {/* 2-Column Landscape Body */}
        <View style={styles.bodyColumns}>
          {/* Left Column: Actions & Bonuses */}
          <ScrollView
            style={styles.leftColumn}
            contentContainerStyle={styles.leftColumnContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[styles.actionBtn, styles.createBtn]}
                onPress={() => setShowCreateModal(true)}
              >
                <Text style={styles.actionText}>Tạo Phòng</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, styles.codeBtn]}
                onPress={() => setShowCodeModal(true)}
              >
                <Text style={styles.actionText}>Nhập Mã</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.dailyBanner}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.dailyTitle}>Điểm danh hàng ngày</Text>
                <Text style={styles.dailySub}>
                  +{DAILY_BONUS.toLocaleString()} xu/ngày
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.dailyBtn, !canClaimDaily && styles.dailyBtnDisabled]}
                disabled={!canClaimDaily}
                onPress={handleClaimDaily}
              >
                <Text style={styles.dailyBtnText}>
                  {canClaimDaily ? 'Nhận' : 'Đã nhận'}
                </Text>
              </TouchableOpacity>
            </View>

            {(user?.coins ?? 0) < BAILOUT_THRESHOLD && (
              <View style={styles.bailoutBanner}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.bailoutTitle}>Phao cứu sinh</Text>
                  <Text style={styles.bailoutSub}>
                    +{BAILOUT_AMOUNT.toLocaleString()} xu (dưới {BAILOUT_THRESHOLD} xu)
                  </Text>
                </View>
                <TouchableOpacity
                  style={[styles.bailoutBtn, !canClaimBailout && styles.dailyBtnDisabled]}
                  disabled={!canClaimBailout}
                  onPress={handleClaimBailout}
                >
                  <Text style={styles.bailoutBtnText}>
                    {canClaimBailout
                      ? 'Nhận'
                      : bailoutUsedToday
                      ? 'Đã dùng'
                      : 'Chưa mở'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>

          {/* Right Column: Room List */}
          <View style={styles.rightColumn}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Phòng công khai ({rooms.length})</Text>
              <TouchableOpacity onPress={fetchRooms}>
                <Text style={styles.refreshText}>Làm mới</Text>
              </TouchableOpacity>
            </View>

            <FlatList
              data={rooms}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={handleRefresh}
                  tintColor="#ffd700"
                />
              }
              renderItem={({ item }) => <RoomCard room={item} onJoin={joinRoom} />}
              ListEmptyComponent={
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>Chưa có phòng công khai nào</Text>
                  <Text style={styles.emptySub}>
                    Bấm "Tạo Phòng" và chia sẻ mã cho bạn bè
                  </Text>
                </View>
              }
            />
          </View>
        </View>

        {/* Create Room Modal */}
        <Modal visible={showCreateModal} transparent animationType="slide">
          <View style={styles.modalOverlay}>
            <ScrollView contentContainerStyle={styles.modalScrollWrap}>
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>Tạo Phòng Mới</Text>

                <Text style={styles.modalLabel}>Mức cược mỗi lá (bội số của 50 xu)</Text>
                <View style={styles.stepperRow}>
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => updateBet(betAmount - 50)}
                  >
                    <Text style={styles.stepBtnText}>-50</Text>
                  </TouchableOpacity>
                  <TextInput
                    style={styles.betTextInput}
                    keyboardType="numeric"
                    value={betInput}
                    onChangeText={(txt) => {
                      const digits = txt.replace(/[^0-9]/g, '');
                      setBetInput(digits);
                      const n = Number(digits);
                      if (Number.isFinite(n) && n >= 50) {
                        setBetAmount(n);
                      }
                    }}
                  />
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => updateBet(betAmount + 50)}
                  >
                    <Text style={styles.stepBtnText}>+50</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.minCoinsHint}>
                  Cần tối thiểu: {((Number(betInput) || 50) * 13).toLocaleString()} xu để vào bàn
                </Text>

                <View style={styles.chipsRow}>
                  {BET_OPTIONS.map((bet) => (
                    <TouchableOpacity
                      key={bet}
                      style={[styles.chip, Number(betInput) === bet && styles.chipActive]}
                      onPress={() => updateBet(bet)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          Number(betInput) === bet && styles.chipTextActive,
                        ]}
                      >
                        {bet.toLocaleString()}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.modalLabel}>Số người tối đa</Text>
                <View style={styles.chipsRow}>
                  {PLAYER_OPTIONS.map((n) => (
                    <TouchableOpacity
                      key={n}
                      style={[styles.chip, maxPlayers === n && styles.chipActive]}
                      onPress={() => setMaxPlayers(n)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          maxPlayers === n && styles.chipTextActive,
                        ]}
                      >
                        {n} người
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={styles.switchRow}>
                  <View>
                    <Text style={styles.modalLabel}>Phòng riêng tư</Text>
                    <Text style={styles.switchSub}>Chỉ vào được bằng mã mời</Text>
                  </View>
                  <Switch
                    value={isPrivate}
                    onValueChange={setIsPrivate}
                    trackColor={{ false: '#334155', true: '#1f8a4c' }}
                    thumbColor="#ffd700"
                  />
                </View>

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => setShowCreateModal(false)}
                  >
                    <Text style={styles.cancelText}>Hủy</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.confirmBtn} onPress={handleCreateRoom}>
                    <Text style={styles.confirmText}>Tạo Phòng</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </View>
        </Modal>

        {/* Join by Code Modal */}
        <Modal visible={showCodeModal} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={[styles.modalCard, { alignSelf: 'center' }]}>
              <Text style={styles.modalTitle}>Nhập Mã Phòng</Text>
              <TextInput
                style={styles.codeInput}
                placeholder="VD: AB12CD"
                placeholderTextColor="#64748b"
                autoCapitalize="characters"
                maxLength={6}
                value={roomCodeInput}
                onChangeText={setRoomCodeInput}
              />
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setShowCodeModal(false)}
                >
                  <Text style={styles.cancelText}>Hủy</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.confirmBtn} onPress={handleJoinByCode}>
                  <Text style={styles.confirmText}>Vào Phòng</Text>
                </TouchableOpacity>
              </View>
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
    paddingTop: 8,
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 10,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#fff',
  },
  welcome: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '600',
  },
  coinBadge: {
    backgroundColor: '#1a1f2e',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ffd700',
  },
  coinText: {
    color: '#ffd700',
    fontWeight: '800',
    fontSize: 14,
  },
  bodyColumns: {
    flex: 1,
    flexDirection: 'row',
    gap: 14,
    paddingBottom: 8,
  },
  leftColumn: {
    flex: 4.2,
  },
  leftColumnContent: {
    gap: 10,
    paddingBottom: 12,
  },
  rightColumn: {
    flex: 5.8,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#252f45',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 12,
  },
  createBtn: {
    backgroundColor: '#10b981',
    borderWidth: 1.5,
    borderColor: '#6ee7b7',
  },
  codeBtn: {
    backgroundColor: '#6d28d9',
    borderWidth: 1.5,
    borderColor: '#c4b5fd',
  },
  actionText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 14,
  },
  dailyBanner: {
    backgroundColor: '#132a20',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1f6f43',
  },
  dailyTitle: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 13,
  },
  dailySub: {
    color: '#86efac',
    fontSize: 12,
    marginTop: 2,
  },
  dailyBtn: {
    backgroundColor: '#ffd700',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9,
  },
  dailyBtnDisabled: {
    backgroundColor: '#334155',
  },
  dailyBtnText: {
    color: '#0a0e17',
    fontWeight: '800',
    fontSize: 12,
  },
  bailoutBanner: {
    backgroundColor: '#2d161b',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e94560',
  },
  bailoutTitle: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 13,
  },
  bailoutSub: {
    color: '#fda4af',
    fontSize: 12,
    marginTop: 2,
  },
  bailoutBtn: {
    backgroundColor: '#e94560',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9,
  },
  bailoutBtnText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionTitle: {
    color: '#e2e8f0',
    fontSize: 14,
    fontWeight: '800',
  },
  refreshText: {
    color: '#ffd700',
    fontWeight: '700',
    fontSize: 12,
  },
  listContent: {
    paddingBottom: 12,
    flexGrow: 1,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
  },
  emptyText: {
    color: '#cbd5e1',
    fontSize: 14,
    fontWeight: '700',
  },
  emptySub: {
    color: '#64748b',
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    padding: 18,
  },
  modalScrollWrap: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCard: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#1a1f2e',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#2e3952',
  },
  modalTitle: {
    color: '#ffd700',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 12,
    textAlign: 'center',
  },
  modalLabel: {
    color: '#e2e8f0',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  stepBtn: {
    backgroundColor: '#0d4b2d',
    borderWidth: 1,
    borderColor: '#2ea062',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  stepBtnText: {
    color: '#fff',
    fontWeight: '900',
    fontSize: 14,
  },
  betTextInput: {
    flex: 1,
    backgroundColor: '#0f1420',
    borderWidth: 1,
    borderColor: '#ffd700',
    borderRadius: 10,
    paddingVertical: 7,
    color: '#ffd700',
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
  },
  minCoinsHint: {
    color: '#94a3b8',
    fontSize: 11,
    marginBottom: 10,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  chip: {
    flex: 1,
    backgroundColor: '#0f1420',
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2e3952',
  },
  chipActive: {
    backgroundColor: '#0d4b2d',
    borderColor: '#ffd700',
  },
  chipText: {
    color: '#94a3b8',
    fontWeight: '700',
    fontSize: 12,
  },
  chipTextActive: {
    color: '#ffd700',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  switchSub: {
    color: '#94a3b8',
    fontSize: 11,
  },
  codeInput: {
    backgroundColor: '#0f1420',
    borderWidth: 1,
    borderColor: '#ffd700',
    borderRadius: 12,
    paddingVertical: 12,
    color: '#fff',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 6,
    textAlign: 'center',
    marginBottom: 16,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#2a3347',
    alignItems: 'center',
  },
  cancelText: {
    color: '#fff',
    fontWeight: '700',
  },
  confirmBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#ffd700',
    alignItems: 'center',
  },
  confirmText: {
    color: '#0a0e17',
    fontWeight: '800',
  },
});
