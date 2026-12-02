import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Room } from '../../shared/types';

interface RoomCardProps {
  room: Room;
  onJoin: (code: string) => void;
}

export const RoomCard: React.FC<RoomCardProps> = ({ room, onJoin }) => {
  const isFull = room.players.length >= room.maxPlayers;
  const isPlaying = room.gameState?.phase === 'playing';

  return (
    <View style={styles.card}>
      <View style={styles.left}>
        <View style={styles.codeRow}>
          <Text style={styles.code}>Phòng {room.code}</Text>
          <View style={styles.playersBadge}>
            <Text style={styles.playersText}>
              {room.players.length}/{room.maxPlayers} người
            </Text>
          </View>
          {isPlaying && (
            <View style={styles.playingBadge}>
              <Text style={styles.playingText}>Đang chơi</Text>
            </View>
          )}
        </View>
        <Text style={styles.host} numberOfLines={1}>
          Chủ phòng: {room.players[0]?.username || '---'}
        </Text>
        <Text style={styles.bet}>Cược: {room.betAmount.toLocaleString()} xu/lá</Text>
      </View>

      <TouchableOpacity
        style={[styles.joinBtn, isFull && styles.joinBtnDisabled]}
        disabled={isFull}
        onPress={() => onJoin(room.code)}
      >
        <Text style={styles.joinText}>{isFull ? 'Đầy' : 'Vào'}</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1a1f2e',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#2a3347',
  },
  left: {
    flex: 1,
    marginRight: 12,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  code: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
  },
  playersBadge: {
    backgroundColor: '#0d4b2d',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  playersText: {
    color: '#a7f3d0',
    fontSize: 12,
    fontWeight: '700',
  },
  playingBadge: {
    backgroundColor: 'rgba(180, 83, 9, 0.35)',
    borderWidth: 1,
    borderColor: '#fbbf24',
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 8,
  },
  playingText: {
    color: '#fde047',
    fontSize: 11,
    fontWeight: '800',
  },
  host: {
    color: '#9fb3c8',
    fontSize: 13,
    marginTop: 4,
  },
  bet: {
    color: '#ffd700',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  joinBtn: {
    backgroundColor: '#1f6f43',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2ea062',
  },
  joinBtnDisabled: {
    backgroundColor: '#374151',
    borderColor: '#4b5563',
  },
  joinText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 14,
  },
});
