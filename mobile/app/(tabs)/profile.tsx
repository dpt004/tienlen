import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { coinsAPI, getServerUrl, setServerUrl } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

interface TransactionItem {
  id: number;
  amount: number;
  type: string;
  description: string;
  createdAt: string;
}

export default function ProfileScreen() {
  const { user, logout, refreshUser } = useAuthStore();
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [showServerModal, setShowServerModal] = useState(false);
  const [serverInput, setServerInput] = useState(getServerUrl());

  const handleSaveServer = async () => {
    const saved = await setServerUrl(serverInput);
    setShowServerModal(false);
    Alert.alert('Đã lưu Server URL', `Đang dùng: ${saved}. Hãy đăng xuất và đăng nhập lại để kết nối lại.`);
  };

  useEffect(() => {
    refreshUser();
    coinsAPI
      .getHistory(15, 0)
      .then((res) => setTransactions(res.transactions || []))
      .catch(() => {});
  }, []);

  const winRate =
    user && user.totalGames > 0
      ? Math.round((user.totalWins / user.totalGames) * 100)
      : 0;

  return (
    <LinearGradient colors={['#101935', '#19123a', '#0c1224']} style={{ flex: 1 }}>
      <SafeAreaView style={styles.container}>
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {user?.username?.charAt(0).toUpperCase() || '?'}
            </Text>
          </View>
        <Text style={styles.username}>{user?.username}</Text>
        {user?.email && !user.email.endsWith('@tienlen.local') ? (
          <Text style={styles.email}>{user.email}</Text>
        ) : null}
        <View style={styles.coinPill}>
          <Text style={styles.coinText}>{(user?.coins ?? 0).toLocaleString()} xu</Text>
        </View>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statValue}>{user?.totalGames ?? 0}</Text>
          <Text style={styles.statLabel}>Tổng ván</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statValue}>{user?.totalWins ?? 0}</Text>
          <Text style={styles.statLabel}>Số ván thắng</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statValue}>{winRate}%</Text>
          <Text style={styles.statLabel}>Tỉ lệ thắng</Text>
        </View>
      </View>

      <Text style={styles.historyTitle}>Lịch sử xu gần đây</Text>
      <FlatList
        data={transactions}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.historyList}
        renderItem={({ item }) => (
          <View style={styles.txRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.txDesc}>{item.description}</Text>
              <Text style={styles.txDate}>
                {new Date(item.createdAt).toLocaleString('vi-VN')}
              </Text>
            </View>
            <Text
              style={[
                styles.txAmount,
                item.amount >= 0 ? styles.txPositive : styles.txNegative,
              ]}
            >
              {item.amount >= 0 ? `+${item.amount.toLocaleString()}` : item.amount.toLocaleString()}
            </Text>
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.emptyTx}>Chưa có giao dịch nào</Text>
        }
      />

      <View style={styles.footerBtns}>
        <TouchableOpacity
          style={styles.serverBtn}
          onPress={() => {
            setServerInput(getServerUrl());
            setShowServerModal(true);
          }}
        >
          <Text style={styles.serverBtnText}>Đổi Server URL</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
          <Text style={styles.logoutText}>Đăng Xuất</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={showServerModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Cấu hình Server URL</Text>
            <TextInput
              style={styles.modalInput}
              value={serverInput}
              onChangeText={setServerInput}
              autoCapitalize="none"
              placeholder="https://your-app.onrender.com"
              placeholderTextColor="#64748b"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => setShowServerModal(false)}
              >
                <Text style={styles.modalCancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalSave} onPress={handleSaveServer}>
                <Text style={styles.modalSaveText}>Lưu</Text>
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
    padding: 18,
  },
  profileCard: {
    backgroundColor: '#1a1f2e',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2a3347',
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#0d4b2d',
    borderWidth: 2,
    borderColor: '#ffd700',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  avatarText: {
    color: '#fff',
    fontSize: 30,
    fontWeight: '900',
  },
  username: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
  },
  email: {
    color: '#94a3b8',
    fontSize: 13,
    marginTop: 2,
  },
  coinPill: {
    marginTop: 12,
    backgroundColor: '#0f1420',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#ffd700',
  },
  coinText: {
    color: '#ffd700',
    fontWeight: '800',
    fontSize: 16,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    marginBottom: 16,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#1a1f2e',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#252f45',
  },
  statValue: {
    color: '#ffd700',
    fontSize: 20,
    fontWeight: '900',
  },
  statLabel: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 4,
  },
  historyTitle: {
    color: '#e2e8f0',
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 8,
  },
  historyList: {
    paddingBottom: 10,
  },
  txRow: {
    backgroundColor: '#131824',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  txDesc: {
    color: '#e2e8f0',
    fontSize: 13,
    fontWeight: '600',
  },
  txDate: {
    color: '#64748b',
    fontSize: 11,
    marginTop: 2,
  },
  txAmount: {
    fontWeight: '800',
    fontSize: 14,
    marginLeft: 10,
  },
  txPositive: {
    color: '#4ade80',
  },
  txNegative: {
    color: '#f87171',
  },
  emptyTx: {
    color: '#64748b',
    textAlign: 'center',
    marginTop: 20,
  },
  footerBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  serverBtn: {
    flex: 1,
    backgroundColor: '#1a1f2e',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2a3347',
  },
  serverBtnText: {
    color: '#cbd5e1',
    fontWeight: '700',
    fontSize: 14,
  },
  logoutBtn: {
    flex: 1,
    backgroundColor: '#7f1d1d',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  logoutText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 15,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: '#1a1f2e',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#2a3347',
  },
  modalTitle: {
    color: '#ffd700',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 12,
  },
  modalInput: {
    backgroundColor: '#0f1420',
    borderWidth: 1,
    borderColor: '#2e3952',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#fff',
    fontSize: 14,
    marginBottom: 14,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalCancel: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#2a3347',
  },
  modalCancelText: {
    color: '#fff',
    fontWeight: '600',
  },
  modalSave: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#1f8a4c',
  },
  modalSaveText: {
    color: '#fff',
    fontWeight: '700',
  },
});
