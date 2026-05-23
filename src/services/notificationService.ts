/**
 * @file Centralized service for handling all outbound user notifications (e.g., email, push notifications).
 * This service is designed to be the single source of truth for sending notifications,
 * promoting consistency, and allowing for better error handling, logging, and retries.
 */

import { API_BASE_URL } from '@/config';
import { LogLevel, LogCategory } from '@/types';

// In a real app, this would be imported from a central logging service.
// For now, we'll use a placeholder.
const FAKE_LOGGER = {
  add: (message: string, level: LogLevel, category: LogCategory, details: Record<string, unknown>) => {
    console.log(`[${level}] [${category}] ${message}`, details);
  }
};


/**
 * Defines the payload for a generic notification.
 * This can be expanded to include more fields like `smsContent`, `pushPayload`, etc.
 */
export interface NotificationPayload {
  to: string; // The recipient's email address
  subject: string;
  htmlBody: string;
  textBody: string; // A plain-text version of the email for compatibility
  metadata?: Record<string, unknown>; // For logging and tracking purposes
}

/**
 * Sends a notification by making an API call to the backend.
 *
 * @param payload The notification content.
 * @returns A promise that resolves to true if the notification was sent successfully, false otherwise.
 */
export const sendNotification = async (payload: NotificationPayload): Promise<boolean> => {
  FAKE_LOGGER.add(
    `Attempting to send notification to ${payload.to}`,
    LogLevel.INFO,
    LogCategory.EMAIL,
    { subject: payload.subject, ...payload.metadata }
  );

  try {
    const response = await fetch(`${API_BASE_URL}/api/emails/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorBody = await response.json();
      throw new Error(errorBody.error || 'API responded with an error');
    }

    const result = await response.json();

    FAKE_LOGGER.add(
        `Successfully sent notification to ${payload.to}`,
        LogLevel.SUCCESS,
        LogCategory.EMAIL,
        { response: result }
    );
    return true;

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    FAKE_LOGGER.add(
      `Failed to send notification to ${payload.to}: ${errorMessage}`,
      LogLevel.ERROR,
      LogCategory.EMAIL,
      { payload }
    );
    return false;
  }
};

const notificationService = {
  sendNotification,
};

export default notificationService;
