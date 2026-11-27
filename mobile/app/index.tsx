import { Redirect } from 'expo-router';
import React from 'react';
import { useAuthStore } from '../store/authStore';

export default function Index() {
  const { token, isInitialized } = useAuthStore();

  if (!isInitialized) {
    return null;
  }

  if (token) {
    return <Redirect href="/(tabs)" />;
  }

  return <Redirect href="/(auth)/login" />;
}
