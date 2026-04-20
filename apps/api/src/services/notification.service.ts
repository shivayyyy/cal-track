// ============================================================================
// Notification Service — Expo Push Notifications
// ============================================================================

import { Expo, type ExpoPushMessage, type ExpoPushTicket } from 'expo-server-sdk';
import { env } from '../config/env';
import { db } from '../config/database';

const expo = new Expo({
  accessToken: env.EXPO_ACCESS_TOKEN || undefined,
});

export interface NotificationPayload {
  title: string;
  body: string;
  data?: Record<string, unknown>;
  sound?: 'default' | null;
  badge?: number;
}

/**
 * Send a push notification to a specific user.
 * Fetches all registered push tokens for the user and sends to each.
 */
export async function sendPushNotification(
  userId: string,
  payload: NotificationPayload
): Promise<ExpoPushTicket[]> {
  const tokens = await db.userPushToken.findMany({
    where: { userId },
    select: { token: true },
  });

  if (!tokens.length) return [];

  const messages: ExpoPushMessage[] = tokens
    .filter(({ token }) => Expo.isExpoPushToken(token))
    .map(({ token }) => ({
      to: token,
      sound: payload.sound ?? 'default',
      title: payload.title,
      body: payload.body,
      data: payload.data,
      badge: payload.badge,
    }));

  if (!messages.length) return [];

  // Chunk through Expo's rate limits
  const chunks = expo.chunkPushNotifications(messages);
  const tickets: ExpoPushTicket[] = [];

  for (const chunk of chunks) {
    try {
      const ticketChunk = await expo.sendPushNotificationsAsync(chunk);
      tickets.push(...ticketChunk);
    } catch (error) {
      console.error('Expo push notification error:', error);
    }
  }

  return tickets;
}

/**
 * Send push notifications to multiple users.
 */
export async function sendBulkPushNotification(
  userIds: string[],
  payload: NotificationPayload
): Promise<void> {
  const tokens = await db.userPushToken.findMany({
    where: { userId: { in: userIds } },
    select: { token: true },
  });

  const messages: ExpoPushMessage[] = tokens
    .filter(({ token }) => Expo.isExpoPushToken(token))
    .map(({ token }) => ({
      to: token,
      sound: payload.sound ?? 'default',
      title: payload.title,
      body: payload.body,
      data: payload.data,
    }));

  if (!messages.length) return;

  const chunks = expo.chunkPushNotifications(messages);
  for (const chunk of chunks) {
    try {
      await expo.sendPushNotificationsAsync(chunk);
    } catch (error) {
      console.error('Expo bulk push error:', error);
    }
  }
}
