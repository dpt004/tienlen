import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { gameAPI } from '../../services/api';

interface LeaderboardEntry {
  id: string;
  username: string;
  coins: number;
  totalGames: number;
  totalWins: number;
  winRate: number;
}

export default function LeaderboardScreen() {
  const [data, setData] = useState<LeaderboardEntry[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    setRefreshing(true);
    try {
      const res = await gameAPI.getLeaderboard();
      setData(res.leaderboard || []);
    } catch {
      // ignore
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const getRankBadge = (index: number) => {
    if (index === 0) return { label: '#1', color: '#ffd700' };
    if (index === 1) return { label: '#2', color: '#cbd5e1' };
    if (index === 2) return { label: '#3', color: '#d97706' };
    return { label: `#${index + 1}`, color: '#64748b' };
  };

  return (
    <LinearGradient colors={['#101935', '#19123a', '#0c1224']} style={{ flex: 1 }}>
      <SafeAreaView style={styles.container}>
        <Text style={styles.title}>Bảng Xếp Hạng</Text>

        <FlatList
          data={data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={load} tintColor="#ffd700" />
          }
          renderItem={({ item, index }) => {
            const badge = getRankBadge(index);
            return (
              <View style={[styles.row, index < 3 && styles.topRow]}>
                <Text style={[styles.rank, { color: badge.color }]}>{badge.label}</Text>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {item.username.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.info}>
                  <Text style={styles.name}>{item.username}</Text>
                  <Text style={styles.stats}>
                    Thắng {item.totalWins}/{item.totalGames} ván ({item.winRate}%)
                  </Text>
                </View>
                <Text style={styles.coins}>{item.coins.toLocaleString()} xu</Text>
              </View>
            );
          }}
          ListEmptyComponent={
            <Text style={styles.empty}>Chưa có dữ liệu xếp hạng</Text>
          }
        />
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
    color: '#ffd700',
    paddingHorizontal: 18,
    marginBottom: 14,
  },
  list: {
    paddingHorizontal: 18,
    paddingBottom: 24,
  },
  row: {
    backgroundColor: '#1a1f2e',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#252f45',
  },
  topRow: {
    borderColor: 'rgba(255, 215, 0, 0.45)',
  },
  rank: {
    width: 36,
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#0d4b2d',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 16,
  },
  info: {
    flex: 1,
  },
  name: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  stats: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 2,
  },
  coins: {
    color: '#ffd700',
    fontWeight: '800',
    fontSize: 14,
  },
  empty: {
    color: '#64748b',
    textAlign: 'center',
    marginTop: 40,
  },
});
