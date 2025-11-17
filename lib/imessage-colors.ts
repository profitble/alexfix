/**
 * iMessage Color Constants
 * Exact colors matching the native macOS Messages app
 */

export const imessageColors = {
  // Message bubbles
  sent: {
    background: '#007AFF', // iOS blue
    text: '#FFFFFF',
    border: '#007AFF',
  },
  received: {
    background: '#E9E9EB', // Light gray
    text: '#000000',
    border: '#E9E9EB',
  },
  
  // UI elements
  background: '#F2F2F7', // Light gray background
  sidebar: '#FFFFFF', // White sidebar
  input: '#FFFFFF', // White input area
  border: '#C6C6C8', // Light border
  
  // Text colors
  text: {
    primary: '#000000',
    secondary: '#8E8E93',
    tertiary: '#C7C7CC',
  },
  
  // Status colors
  unread: '#007AFF', // Blue dot
  active: '#34C759', // Green (active conversation)
} as const;

export const imessageSpacing = {
  messageBubble: {
    padding: '6px 8px',
    margin: '1.5px 0',
    borderRadius: '14px',
    maxWidth: '70%',
  },
  conversation: {
    padding: '8px 12px',
    gap: '6px',
  },
  input: {
    padding: '9px 12px',
    height: '36px',
  },
} as const;

export const imessageTypography = {
  message: {
    fontSize: '14px',
    lineHeight: '1.4',
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro", "Helvetica Neue", Arial, sans-serif',
  },
  timestamp: {
    fontSize: '11px',
    color: imessageColors.text.secondary,
  },
  conversation: {
    fontSize: '14px',
    fontWeight: '400',
  },
  preview: {
    fontSize: '12px',
    color: imessageColors.text.secondary,
  },
} as const;

