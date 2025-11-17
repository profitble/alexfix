import { imessageColors } from "./imessage-colors";
import type { Creator } from "./types";

export interface MockMessageMedia {
  type: "image" | "video";
  url: string;
  thumbnail?: string;
  fileName?: string;
  fileSize?: number;
}

export interface MockMessage {
  id: string;
  body: string;
  direction: "incoming" | "outgoing";
  timestamp: string;
  media?: MockMessageMedia[];
}

export interface MockConversation {
  id: string;
  title: string;
  subtitle?: string;
  accentColor?: string;
  messages: MockMessage[];
  lastActive: string;
  unreadCount?: number;
  profilePictureUrl?: string;
  creatorId?: string;
}

// Generate a deterministic fake phone number from creator ID
function generatePhoneNumberFromId(id: string): string {
  // Hash the ID to get a consistent number
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = ((hash << 5) - hash) + id.charCodeAt(i);
    hash = hash & hash; // Convert to 32-bit integer
  }
  
  // Generate last 7 digits (555-XXXX format)
  const last7 = Math.abs(hash).toString().padStart(7, '0').slice(-7);
  const area = last7.slice(0, 3);
  const number = last7.slice(3);
  
  return `+1 (555) ${area}-${number}`;
}

// Generate normalized phone number (digits only) for comparison
function normalizePhoneNumber(phone: string): string {
  return phone.replace(/\D/g, "");
}

// Mock message templates for variety
const mockMessageTemplates = [
  {
    incoming: ["Hey! How are you doing?", "Thanks for reaching out!", "That sounds great!", "I'll check it out.", "Sounds good to me!", "Let me know when you're ready.", "Perfect timing!", "I appreciate it!"],
    outgoing: ["I'm doing great, thanks for asking!", "No problem at all!", "Happy to help!", "Let me get back to you on that.", "I'll send it over shortly.", "Thanks for the update!", "Looking forward to it!", "Let's schedule something soon."]
  },
  {
    incoming: ["Just wanted to follow up on our conversation.", "Are you available this week?", "Can we reschedule?", "What do you think about this idea?", "I have a quick question.", "Thanks for your help!", "This looks amazing!", "When can we meet?"],
    outgoing: ["Yes, I'm available!", "That works for me.", "Let me check my calendar.", "I think that's a great idea!", "Sure, what's your question?", "You're welcome!", "I'm glad you like it!", "How about next week?"]
  },
  {
    incoming: ["The content is looking great!", "I'll send over the files soon.", "Can you review this when you get a chance?", "What's your availability like?", "I'm excited about this project!", "Let me know your thoughts.", "This is exactly what I was looking for.", "Thanks for being so responsive!"],
    outgoing: ["Thanks! I'll take a look.", "Perfect, I'll review it today.", "I'm pretty flexible this week.", "I'm excited too!", "I'll get back to you with feedback.", "I'm glad it matches what you need!", "Happy to help!", "No problem at all!"]
  }
];

// Generate mock messages for a creator
function generateMockMessages(creatorName: string, messageSetIndex: number): MockMessage[] {
  const templates = mockMessageTemplates[messageSetIndex % mockMessageTemplates.length];
  const messages: MockMessage[] = [];
  
  // Generate 8-12 messages with varied timestamps
  const messageCount = 8 + (messageSetIndex % 5);
  const now = Date.now();
  
  for (let i = 0; i < messageCount; i++) {
    const daysAgo = Math.floor(i / 3); // Spread messages over a few days
    const hoursOffset = (i % 3) * 2; // 2 hour intervals
    const minutesOffset = (i % 2) * 30; // 30 minute intervals
    
    const timestamp = new Date(now - (daysAgo * 24 * 60 * 60 * 1000) - (hoursOffset * 60 * 60 * 1000) - (minutesOffset * 60 * 1000));
    
    // Alternate between incoming and outgoing, starting with incoming
    const isIncoming = i % 2 === 0;
    const messagePool = isIncoming ? templates.incoming : templates.outgoing;
    const messageIndex = (i + messageSetIndex) % messagePool.length;
    
    messages.push({
      id: `msg-${creatorName}-${i}-${Date.now()}`,
      body: messagePool[messageIndex],
      direction: isIncoming ? "incoming" : "outgoing",
      timestamp: timestamp.toISOString(),
    });
  }
  
  return messages.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
}

// Generate mock conversations from real creators
export function generateMockConversationsForCreators(creators: Creator[]): MockConversation[] {
  return creators.map((creator, index) => {
    const phoneNumber = generatePhoneNumberFromId(creator.id);
    const normalizedPhone = normalizePhoneNumber(phoneNumber);
    const messages = generateMockMessages(creator.name, index);
    const lastActive = messages.length > 0 
      ? messages[messages.length - 1].timestamp 
      : new Date().toISOString();
    
    return {
      id: normalizedPhone,
      title: creator.name,
      subtitle: "iMessage • Mobile",
      accentColor: imessageColors.sent.background,
      lastActive,
      unreadCount: index % 3 === 0 ? Math.floor(Math.random() * 3) : 0, // Some have unread messages
      messages,
      profilePictureUrl: creator.profilePictureUrl,
      creatorId: creator.id,
    };
  });
}

