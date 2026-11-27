import { Tabs } from 'expo-router';
import React from 'react';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#111827',
          borderTopColor: '#252f45',
          height: 50,
          paddingBottom: 6,
          paddingTop: 6,
        },
        tabBarIconStyle: { display: 'none' },
        tabBarLabelStyle: {
          fontSize: 13,
          fontWeight: '800',
        },
        tabBarActiveTintColor: '#ffcc00',
        tabBarInactiveTintColor: '#94a3b8',
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Sảnh' }} />
      <Tabs.Screen name="leaderboard" options={{ title: 'Xếp hạng' }} />
      <Tabs.Screen name="profile" options={{ title: 'Cá nhân' }} />
    </Tabs>
  );
}
