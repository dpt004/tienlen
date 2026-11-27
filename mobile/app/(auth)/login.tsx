import { LinearGradient } from 'expo-linear-gradient';
import { Link } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { getServerUrl, setServerUrl } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

export default function LoginScreen() {
  const { login, isLoading } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showServerModal, setShowServerModal] = useState(false);
  const [serverInput, setServerInput] = useState(getServerUrl());

  useEffect(() => {
    setServerInput(getServerUrl());
  }, [showServerModal]);

  const handleLogin = async () => {
    setError('');
    if (!email.trim() || !password) {
      setError('Vui lòng nhập đầy đủ email và mật khẩu');
      return;
    }

    try {
      await login(email.trim(), password);
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        'Không thể kết nối máy chủ. Kiểm tra Server URL hoặc mạng Wi-Fi.';
      setError(msg);
    }
  };

  const handleSaveServer = async () => {
    const saved = await setServerUrl(serverInput);
    setShowServerModal(false);
    Alert.alert('Đã lưu', `Server URL: ${saved}`);
  };

  return (
    <LinearGradient colors={['#121b38', '#1e103c', '#0b1021']} style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        <ScrollView contentContainerStyle={styles.inner}>
          {/* Decorative fanned cards */}
          <View style={styles.fanRow}>
            <View style={[styles.miniDecorCard, { transform: [{ rotate: '-14deg' }] }]}>
              <Text style={styles.decorBlack}>3♠</Text>
            </View>
            <View style={[styles.miniDecorCard, { transform: [{ rotate: '-5deg' }, { translateY: -6 }] }]}>
              <Text style={styles.decorRed}>A♥</Text>
            </View>
            <View style={[styles.miniDecorCard, { transform: [{ rotate: '6deg' }, { translateY: -6 }] }]}>
              <Text style={styles.decorRed}>2♦</Text>
            </View>
            <View style={[styles.miniDecorCard, { transform: [{ rotate: '16deg' }] }]}>
              <Text style={styles.decorRed}>2♥</Text>
            </View>
          </View>

          <Text style={styles.title}>TIẾN LÊN</Text>
          <Text style={styles.subtitle}>MIỀN NAM • CHƠI CÙNG BẠN BÈ</Text>

        <View style={styles.card}>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="nhapemail@example.com"
            placeholderTextColor="#64748b"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />

          <Text style={styles.label}>Mật khẩu</Text>
          <TextInput
            style={styles.input}
            placeholder="••••••••"
            placeholderTextColor="#64748b"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <TouchableOpacity
            onPress={handleLogin}
            disabled={isLoading}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={['#1f8a4c', '#0d4b2d']}
              style={styles.loginBtn}
            >
              {isLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.loginBtnText}>Đăng Nhập</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Chưa có tài khoản? </Text>
            <Link href="/(auth)/register" asChild>
              <TouchableOpacity>
                <Text style={styles.linkText}>Đăng ký ngay</Text>
              </TouchableOpacity>
            </Link>
          </View>
        </View>

        <TouchableOpacity
          style={styles.serverBtn}
          onPress={() => setShowServerModal(true)}
        >
          <Text style={styles.serverBtnText}>Server: {getServerUrl()}</Text>
        </TouchableOpacity>
        </ScrollView>

      <Modal visible={showServerModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Cấu hình Server URL</Text>
            <Text style={styles.modalDesc}>
              Nhập địa chỉ backend (VD: http://192.168.1.10:3000 hoặc URL Render/ngrok).
              Để trống để tự động nhận theo Expo Go.
            </Text>
            <TextInput
              style={styles.input}
              value={serverInput}
              onChangeText={setServerInput}
              autoCapitalize="none"
              placeholder="http://192.168.1.x:3000"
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
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  inner: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 18,
  },
  fanRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  miniDecorCard: {
    width: 44,
    height: 60,
    backgroundColor: '#fffdf7',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#ffcc00',
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: -6,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 6,
  },
  decorBlack: {
    color: '#1a1a2e',
    fontSize: 16,
    fontWeight: '900',
  },
  decorRed: {
    color: '#e94560',
    fontSize: 16,
    fontWeight: '900',
  },
  title: {
    fontSize: 38,
    fontWeight: '900',
    color: '#ffcc00',
    textAlign: 'center',
    letterSpacing: 3,
    marginTop: 4,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#6ee7b7',
    textAlign: 'center',
    letterSpacing: 1.5,
    marginBottom: 24,
  },
  card: {
    backgroundColor: '#1a1f2e',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#2a3347',
  },
  errorText: {
    backgroundColor: 'rgba(233, 69, 96, 0.15)',
    color: '#ff6b81',
    padding: 10,
    borderRadius: 8,
    marginBottom: 14,
    fontSize: 13,
    textAlign: 'center',
  },
  label: {
    color: '#cbd5e1',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#0f1420',
    borderWidth: 1,
    borderColor: '#2e3952',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#fff',
    fontSize: 15,
    marginBottom: 14,
  },
  loginBtn: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  loginBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 18,
  },
  footerText: {
    color: '#94a3b8',
    fontSize: 14,
  },
  linkText: {
    color: '#ffd700',
    fontSize: 14,
    fontWeight: '700',
  },
  serverBtn: {
    marginTop: 20,
    alignItems: 'center',
  },
  serverBtnText: {
    color: '#64748b',
    fontSize: 12,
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
    marginBottom: 8,
  },
  modalDesc: {
    color: '#94a3b8',
    fontSize: 13,
    marginBottom: 14,
    lineHeight: 19,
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
