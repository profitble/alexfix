"use client";

import { useMemo, useState, useEffect, useRef } from "react";
import { Text, Button, Dialog } from "frosted-ui";
import { Search, Send, Pencil, Image as ImageIcon, X } from "lucide-react";
import { Input } from "@/components/shadcn/input";
import { Textarea } from "@/components/shadcn/textarea";
import { MessageBubble } from "@/components/imessage/message-bubble";
import { imessageColors } from "@/lib/imessage-colors";
import { cn } from "@/lib/utils";
import { z } from "zod";
import { loadCreatorsFromSupabase } from "@/lib/supabase";
import type { Creator } from "@/lib/types";
import { CreatorCRMPanel } from "@/components/imessage/message-panel";

// localStorage key for custom conversation names
const CUSTOM_NAMES_KEY = "imessage_custom_names";

// Helper functions for localStorage
function getCustomNames(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const stored = localStorage.getItem(CUSTOM_NAMES_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
}

function saveCustomName(conversationId: string, name: string): void {
  if (typeof window === "undefined") return;
  try {
    const customNames = getCustomNames();
    if (name.trim()) {
      customNames[conversationId] = name.trim();
    } else {
      delete customNames[conversationId];
    }
    localStorage.setItem(CUSTOM_NAMES_KEY, JSON.stringify(customNames));
  } catch {
    // Ignore localStorage errors
  }
}

type MessageDirection = "incoming" | "outgoing";

interface MessageMedia {
  type: "image" | "video";
  url: string;
  thumbnail?: string;
  fileName?: string;
  fileSize?: number;
}

interface Message {
  id: string;
  body: string;
  direction: MessageDirection;
  timestamp: string;
  media?: MessageMedia[];
}

interface Conversation {
  id: string;
  title: string;
  subtitle?: string;
  accentColor?: string;
  messages: Message[];
  lastActive: string;
  unreadCount?: number;
  profilePictureUrl?: string;
  creatorId?: string;
}

interface MessageGroup {
  dateLabel: string;
  items: Message[];
}

const PRIMARY_PHONE_NUMBER = "+19492548744";

// Helper function to normalize phone numbers for comparison
function normalizePhoneNumber(phone: string): string {
  return phone.replace(/\D/g, "");
}

// Helper function to format phone number for display
function formatPhoneNumber(phone: string): string {
  const cleaned = normalizePhoneNumber(phone);
  if (cleaned.length === 11 && cleaned.startsWith("1")) {
    return `+1 (${cleaned.slice(1, 4)}) ${cleaned.slice(4, 7)}-${cleaned.slice(7)}`;
  }
  if (cleaned.length === 10) {
    return `+1 (${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
  }
  return phone; // Return as-is if format is unexpected
}

// Helper function to auto-format phone number as user types
function formatPhoneNumberInput(value: string): string {
  // Remove all non-digits
  const cleaned = value.replace(/\D/g, "");
  
  // If empty, return empty
  if (cleaned.length === 0) return "";
  
  // If starts with 1 and has 11 digits, format as +1 (XXX) XXX-XXXX
  if (cleaned.length === 11 && cleaned.startsWith("1")) {
    return `+1 (${cleaned.slice(1, 4)}) ${cleaned.slice(4, 7)}-${cleaned.slice(7)}`;
  }
  
  // If has 10 digits, format as +1 (XXX) XXX-XXXX
  if (cleaned.length >= 10) {
    return `+1 (${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6, 10)}`;
  }
  
  // If has 7+ digits, format as +1 (XXX) XXX-XX
  if (cleaned.length >= 7) {
    return `+1 (${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
  }
  
  // If has 4+ digits, format as +1 (XXX) XX
  if (cleaned.length >= 4) {
    return `+1 (${cleaned.slice(0, 3)}) ${cleaned.slice(3)}`;
  }
  
  // If has 1+ digits, format as +1 (XX
  if (cleaned.length >= 1) {
    return `+1 (${cleaned}`;
  }
  
  return value;
}

// Zod schema for phone number validation
const phoneNumberSchema = z.string().refine(
  (val) => {
    const cleaned = normalizePhoneNumber(val);
    // Must be 10 or 11 digits (11 if starts with 1)
    return cleaned.length === 10 || (cleaned.length === 11 && cleaned.startsWith("1"));
  },
  {
    message: "Please enter a valid 10-digit phone number",
  }
);

const DAY_IN_MS = 24 * 60 * 60 * 1000;

function formatMessageTime(timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function formatMessageDate(timestamp: string): string {
  const date = new Date(timestamp);
  const today = new Date();
  if (Number.isNaN(date.getTime())) {
    return "Unknown date";
  }

  const startOfMessageDate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );
  const startOfToday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const diffMs = startOfToday.getTime() - startOfMessageDate.getTime();
  const diffDays = Math.round(diffMs / DAY_IN_MS);

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays > -7 && diffDays < 7) {
    return date.toLocaleDateString([], { weekday: "long" });
  }

  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
  });
}

function formatListTimestamp(timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const today = new Date();
  const startOfDate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );
  const startOfToday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const diffMs = startOfToday.getTime() - startOfDate.getTime();
  const diffDays = Math.round(diffMs / DAY_IN_MS);

  if (diffDays === 0) {
    return formatMessageTime(timestamp);
  }
  if (diffDays === 1) {
    return "Yesterday";
  }
  if (diffDays > 1 && diffDays < 7) {
    return date.toLocaleDateString([], { weekday: "short" });
  }

  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
  });
}

function groupMessagesByDate(messages: Message[]): MessageGroup[] {
  const sorted = [...messages].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  const buckets = new Map<string, Message[]>();
  for (const message of sorted) {
    const label = formatMessageDate(message.timestamp);
    if (!buckets.has(label)) {
      buckets.set(label, []);
    }
    buckets.get(label)!.push(message);
  }

  const groups: MessageGroup[] = [];
  for (const [dateLabel, items] of buckets.entries()) {
    groups.push({ dateLabel, items });
  }
  return groups;
}

function sortMessages(messages: Message[]): Message[] {
  return [...messages].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
}

function toUnixSeconds(timestamp: string): number {
  const parsed = Date.parse(timestamp);
  if (Number.isNaN(parsed)) {
    return Math.floor(Date.now() / 1000);
  }
  return Math.floor(parsed / 1000);
}

const HAPPY_EMOJIS = ["😀", "😃", "😄", "😁", "😆", "😅", "🤣", "😂", "🙂", "🙃", "😉", "😊", "😇", "🥰", "😍", "🤩", "😘", "😗", "😚", "😙", "😋", "😛", "😜", "🤪", "😝"];

function getAvatarEmoji(id: string): string {
  // Generate a consistent emoji based on conversation ID
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = ((hash << 5) - hash) + id.charCodeAt(i);
    hash = hash & hash; // Convert to 32-bit integer
  }
  const index = Math.abs(hash) % HAPPY_EMOJIS.length;
  return HAPPY_EMOJIS[index];
}

export default function MessagesPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [creators, setCreators] = useState<Creator[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [draft, setDraft] = useState("");
  const [mediaAttachments, setMediaAttachments] = useState<File[]>([]);
  const [mediaPreviews, setMediaPreviews] = useState<string[]>([]);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isNewConversationDialogOpen, setIsNewConversationDialogOpen] = useState(false);
  const [newPhoneNumber, setNewPhoneNumber] = useState("");
  const [phoneNumberError, setPhoneNumberError] = useState<string | null>(null);
  const [isEditNameDialogOpen, setIsEditNameDialogOpen] = useState(false);
  const [editingConversationId, setEditingConversationId] = useState<string | null>(null);
  const [customName, setCustomName] = useState("");
  const [customNames, setCustomNames] = useState<Record<string, string>>({});
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const endOfMessagesRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);

  // Load custom names from localStorage on mount
  useEffect(() => {
    setCustomNames(getCustomNames());
  }, []);

  const sortedConversations = useMemo(() => {
    return [...conversations].sort(
      (a, b) => new Date(b.lastActive).getTime() - new Date(a.lastActive).getTime()
    );
  }, [conversations]);

  // Get display title for a conversation (custom name or phone number)
  const getDisplayTitle = (conversation: Conversation): string => {
    return customNames[conversation.id] || conversation.title;
  };

  const normalizedQuery = searchTerm.trim().toLowerCase();
  const filteredConversations = useMemo(() => {
    if (!normalizedQuery) return sortedConversations;
    return sortedConversations.filter((conversation) => {
      const lastMessage = conversation.messages.at(-1);
      const displayTitle = customNames[conversation.id] || conversation.title;
      const haystack = `${displayTitle} ${conversation.subtitle ?? ""} ${
        lastMessage?.body ?? ""
      }`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [normalizedQuery, sortedConversations, customNames]);

  const selectedConversation = useMemo(() => {
    if (!selectedConversationId) return null;
    return (
      conversations.find(
        (conversation) => conversation.id === selectedConversationId
      ) ?? null
    );
  }, [conversations, selectedConversationId]);

  const selectedCreator = useMemo(() => {
    if (!selectedConversation?.creatorId) return null;
    return creators.find((creator) => creator.id === selectedConversation.creatorId) || null;
  }, [creators, selectedConversation?.creatorId]);

  const groupedMessages = useMemo(
    () => groupMessagesByDate(selectedConversation?.messages ?? []),
    [selectedConversation]
  );

  useEffect(() => {
    if (!endOfMessagesRef.current) return;
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      endOfMessagesRef.current.scrollIntoView({ behavior: "auto", block: "end" });
      return;
    }

    const prefersReducedMotion = window
      .matchMedia("(prefers-reduced-motion: reduce)")
      .matches;

    endOfMessagesRef.current.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "end",
    });
  }, [groupedMessages, selectedConversationId]);

  // Fetch conversations from bridge server
  useEffect(() => {
    const fetchConversations = async () => {
      try {
        setLoading(true);
        setError(null);
        
        // Load creators from database for CRM panel
        const loadedCreators: Creator[] = await loadCreatorsFromSupabase();
        setCreators(loadedCreators);
        
        // Fetch conversations from bridge server
        const response = await fetch("/api/imessage/conversations");
        
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ error: "Unknown error" }));
          console.error("Bridge server error:", errorData);
          throw new Error(`Failed to fetch conversations: ${errorData.error || response.statusText}`);
        }
        
        const data = await response.json();
        
        // Transform bridge server format to Conversation format
        const transformedConversations: Conversation[] = data.map((conv: any) => {
          // Try to find matching creator by phone number
          const matchingCreator = loadedCreators.find((creator) => {
            // This is a simplified match - you might need to adjust based on how phone numbers are stored
            return false; // For now, we'll just use the phone number
          });
          
          return {
            id: conv.sender_id || conv.id,
            title: formatPhoneNumber(conv.sender_id || conv.id),
            subtitle: "iMessage • Mobile",
            accentColor: imessageColors.sent.background,
            lastActive: conv.last_timestamp 
              ? (typeof conv.last_timestamp === 'number' 
                  ? new Date(conv.last_timestamp * 1000).toISOString()
                  : conv.last_timestamp)
              : new Date().toISOString(),
            unreadCount: conv.unread_count || 0,
            messages: [], // Messages will be loaded when conversation is selected
            creatorId: matchingCreator?.id,
            profilePictureUrl: matchingCreator?.profilePictureUrl,
          };
        });
        
        setConversations(transformedConversations);
        
        // Auto-select primary conversation if it exists
        const primaryConv = transformedConversations.find(
          (c) => normalizePhoneNumber(c.id) === normalizePhoneNumber(PRIMARY_PHONE_NUMBER)
        );
        if (primaryConv) {
          setSelectedConversationId(primaryConv.id);
        } else if (transformedConversations.length > 0) {
          setSelectedConversationId(transformedConversations[0].id);
        }
      } catch (err) {
        console.error("Error fetching conversations:", err);
        setError(err instanceof Error ? err.message : "Failed to load conversations");
        // Don't show error if bridge server is not available yet
        if (err instanceof Error && err.message.includes("Failed to connect")) {
          setError("Bridge server not available. Make sure it's running on your 2nd computer.");
        }
      } finally {
        setLoading(false);
      }
    };

    fetchConversations();
  }, []);

  // Track which conversations have loaded messages
  const loadedMessagesRef = useRef<Set<string>>(new Set());

  // Fetch messages for selected conversation from bridge server
  useEffect(() => {
    if (!selectedConversationId) return;
    
    // Skip if we've already loaded messages for this conversation
    if (loadedMessagesRef.current.has(selectedConversationId)) {
      return;
    }

    const fetchMessages = async () => {
      try {
        const response = await fetch(`/api/imessage/messages/${encodeURIComponent(selectedConversationId)}`);
        
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ error: "Unknown error" }));
          console.error("Failed to fetch messages:", errorData);
          return;
        }
        
        const data = await response.json();
        
        // Transform bridge server format to Message format
        const transformedMessages: Message[] = (data.messages || []).map((msg: any) => ({
          id: `msg-${msg.timestamp}-${Math.random().toString(36).substr(2, 9)}`,
          body: msg.text || msg.message || "",
          direction: msg.is_from_user ? "incoming" : "outgoing",
          timestamp: typeof msg.timestamp === 'number' 
            ? new Date(msg.timestamp * 1000).toISOString()
            : (msg.date || new Date().toISOString()),
        }));
        
        // Mark as loaded before updating state
        loadedMessagesRef.current.add(selectedConversationId);
        
        // Update conversation with messages
        setConversations((previous) =>
          previous.map((conversation) =>
            conversation.id === selectedConversationId
              ? { ...conversation, messages: transformedMessages }
              : conversation
          )
        );
      } catch (err) {
        console.error("Error fetching messages:", err);
      }
    };

    fetchMessages();
  }, [selectedConversationId]);

  // WebSocket connection for real-time updates
  useEffect(() => {
    const connectWebSocket = () => {
      const wsUrl = process.env.NEXT_PUBLIC_IMESSAGE_WS_URL || "ws://localhost:8765/ws";
      const ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        console.log("WebSocket connected");
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          // Handle new message
          if (data.type === "message_received" || data.type === "message_sent") {
            const normalizedSenderId = normalizePhoneNumber(data.sender_id || "");
            
            // Handle Unix timestamp (convert to ISO string)
            let timestamp = data.timestamp;
            if (typeof timestamp === 'number') {
              timestamp = new Date(timestamp * 1000).toISOString();
            } else if (!timestamp) {
              timestamp = new Date().toISOString();
            }
            
            const messageBody = data.message || data.text || data.body || "";
            const messageId = data.message_id || `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            
            const newMessage: Message = {
              id: messageId,
              body: messageBody,
              direction: data.type === "message_sent" ? "outgoing" : "incoming",
              timestamp,
            };

            setConversations((previous) => {
              const existingConv = previous.find(
                (c) => normalizePhoneNumber(c.id) === normalizedSenderId
              );

              if (existingConv) {
                return previous.map((conversation) =>
                  normalizePhoneNumber(conversation.id) === normalizedSenderId
                    ? {
                        ...conversation,
                        messages: (() => {
                          // Check if message already exists to prevent duplicates
                          const existingMessageIndex = conversation.messages.findIndex(
                            (msg) => msg.id === messageId || 
                            (msg.body === messageBody && 
                             msg.direction === newMessage.direction &&
                             Math.abs(new Date(msg.timestamp).getTime() - new Date(timestamp).getTime()) < 2000)
                          );

                          if (existingMessageIndex !== -1) {
                            // Replace existing message (might be a temp one) with the real one
                            const updatedMessages = [...conversation.messages];
                            updatedMessages[existingMessageIndex] = newMessage;
                            return sortMessages(updatedMessages);
                          }

                          return sortMessages([...conversation.messages, newMessage]);
                        })(),
                        lastActive: newMessage.timestamp,
                        unreadCount:
                          newMessage.direction === "incoming" && conversation.id !== selectedConversationId
                            ? (conversation.unreadCount || 0) + 1
                            : conversation.unreadCount,
                      }
                    : conversation
                );
              } else {
                // Create new conversation only if it doesn't already exist
                const existingById = previous.find(
                  (c) => normalizePhoneNumber(c.id) === normalizedSenderId
                );
                
                if (existingById) {
                  // Conversation exists, just add the message
                  return previous.map((conversation) =>
                    normalizePhoneNumber(conversation.id) === normalizedSenderId
                      ? {
                          ...conversation,
                          messages: (() => {
                            const existingMessageIndex = conversation.messages.findIndex(
                              (msg) => msg.id === messageId || 
                              (msg.body === messageBody && 
                               msg.direction === newMessage.direction &&
                               Math.abs(new Date(msg.timestamp).getTime() - new Date(timestamp).getTime()) < 2000)
                            );

                            if (existingMessageIndex !== -1) {
                              const updatedMessages = [...conversation.messages];
                              updatedMessages[existingMessageIndex] = newMessage;
                              return sortMessages(updatedMessages);
                            }

                            return sortMessages([...conversation.messages, newMessage]);
                          })(),
                          lastActive: newMessage.timestamp,
                          unreadCount:
                            newMessage.direction === "incoming" && conversation.id !== selectedConversationId
                              ? (conversation.unreadCount || 0) + 1
                              : conversation.unreadCount,
                        }
                      : conversation
                  );
                }
                
                // Create new conversation
                const senderId = data.sender_id || "Unknown";
                const newConversation: Conversation = {
                  id: normalizedSenderId,
                  title: formatPhoneNumber(senderId),
                  subtitle: "iMessage • Mobile",
                  accentColor: imessageColors.sent.background,
                  lastActive: newMessage.timestamp,
                  unreadCount: newMessage.direction === "incoming" ? 1 : 0,
                  messages: [newMessage],
                };
                return [...previous, newConversation];
              }
            });
          }
        } catch (err) {
          console.error("Error parsing WebSocket message:", err);
        }
      };

      ws.onerror = (error) => {
        console.error("WebSocket error:", error);
        console.error("WebSocket URL was:", wsUrl);
        setError("WebSocket connection failed. Check that ngrok is running on your 2nd computer.");
      };

      ws.onclose = () => {
        console.log("WebSocket disconnected, reconnecting...");
        setTimeout(connectWebSocket, 3000);
      };

      wsRef.current = ws;
    };

    connectWebSocket();

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [selectedConversationId]);


  const handleConversationSelect = (conversationId: string) => {
    setSelectedConversationId(conversationId);
    setConversations((previous) =>
      previous.map((conversation) =>
        conversation.id === conversationId
          ? { ...conversation, unreadCount: 0 }
          : conversation
      )
    );
    // Reset loaded messages flag when switching conversations to allow refresh
    // (WebSocket will handle real-time updates, so we don't need to refetch)
  };

  const handleComposeClick = () => {
    setIsNewConversationDialogOpen(true);
  };

  const handleStartNewConversation = async () => {
    const trimmed = newPhoneNumber.trim();
    if (!trimmed) {
      setPhoneNumberError("Please enter a phone number");
      return;
    }

    // Validate phone number with Zod
    const validationResult = phoneNumberSchema.safeParse(trimmed);
    if (!validationResult.success) {
      setPhoneNumberError(validationResult.error.issues[0]?.message || "Invalid phone number");
      return;
    }

    setPhoneNumberError(null);
    const normalizedId = normalizePhoneNumber(trimmed);
    
    // Check if conversation already exists
    const existingConversation = conversations.find(
      (c) => normalizePhoneNumber(c.id) === normalizedId
    );

    if (existingConversation) {
      // Select existing conversation
      handleConversationSelect(existingConversation.id);
      setIsNewConversationDialogOpen(false);
      setNewPhoneNumber("");
      setPhoneNumberError(null);
      return;
    }

    // Create new conversation
    const newConversation: Conversation = {
      id: normalizedId,
      title: formatPhoneNumber(trimmed),
      subtitle: "iMessage • Mobile",
      accentColor: imessageColors.sent.background,
      lastActive: new Date().toISOString(),
      unreadCount: 0,
      messages: [],
    };

    setConversations((previous) => [...previous, newConversation]);
    handleConversationSelect(normalizedId);
    setIsNewConversationDialogOpen(false);
    setNewPhoneNumber("");
    setPhoneNumberError(null);
  };

  const handlePhoneNumberChange = (value: string) => {
    // Format the phone number as user types
    const formatted = formatPhoneNumberInput(value);
    setNewPhoneNumber(formatted);
    
    // Clear error when user starts typing
    if (phoneNumberError) {
      setPhoneNumberError(null);
    }
  };

  const handleEditNameClick = () => {
    if (!selectedConversation) return;
    setEditingConversationId(selectedConversation.id);
    setCustomName(customNames[selectedConversation.id] || "");
    setIsEditNameDialogOpen(true);
  };

  const handleSaveCustomName = () => {
    if (!editingConversationId) return;
    
    const trimmed = customName.trim();
    saveCustomName(editingConversationId, trimmed);
    
    // Update local state
    const updated = { ...customNames };
    if (trimmed) {
      updated[editingConversationId] = trimmed;
    } else {
      delete updated[editingConversationId];
    }
    setCustomNames(updated);
    
    setIsEditNameDialogOpen(false);
    setEditingConversationId(null);
    setCustomName("");
  };

  // Shared function to process media files
  const processMediaFiles = (files: File[]) => {
    if (files.length === 0) return;

    // Filter to images and videos only
    const mediaFiles = files.filter((file) => 
      file.type.startsWith("image/") || file.type.startsWith("video/")
    );

    if (mediaFiles.length === 0) {
      setError("Please select an image or video file");
      return;
    }

    // Limit to 10 files max
    const filesToAdd = mediaFiles.slice(0, 10 - mediaAttachments.length);
    setMediaAttachments((prev) => [...prev, ...filesToAdd]);

    // Generate previews
    filesToAdd.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        setMediaPreviews((prev) => [...prev, result]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    processMediaFiles(files);
    // Reset input
    event.target.value = "";
  };

  const handleRemoveMedia = (index: number) => {
    setMediaAttachments((prev) => prev.filter((_, i) => i !== index));
    setMediaPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  // Drag and drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(true);
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // Check if we're actually leaving the composer area (not just moving to a child)
    const relatedTarget = e.relatedTarget as HTMLElement;
    if (!e.currentTarget.contains(relatedTarget)) {
      setIsDraggingOver(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      processMediaFiles(files);
    }
  };

  // Paste handler
  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData.items);
    const imageItems = items.filter((item) => item.type.startsWith("image/"));

    if (imageItems.length === 0) {
      // Allow normal paste behavior for text
      return;
    }

    e.preventDefault();

    // Process each image from clipboard
    const filePromises = imageItems.map((item) => {
      return new Promise<File | null>((resolve) => {
        const file = item.getAsFile();
        if (file) {
          resolve(file);
        } else {
          resolve(null);
        }
      });
    });

    const files = (await Promise.all(filePromises)).filter(
      (file): file is File => file !== null
    );

    if (files.length > 0) {
      processMediaFiles(files);
    }
  };

  const handleSendMessage = async () => {
    if (!selectedConversation) return;
    const trimmed = draft.trim();
    const hasMedia = mediaAttachments.length > 0;
    
    if (!trimmed && !hasMedia) return;

    try {
      // Convert media files to data URLs for storage
      const mediaPromises = mediaAttachments.map(async (file) => {
        return new Promise<MessageMedia>((resolve) => {
          const reader = new FileReader();
          reader.onload = (e) => {
            const dataUrl = e.target?.result as string;
            resolve({
              type: file.type.startsWith("image/") ? "image" : "video",
              url: dataUrl,
              fileName: file.name,
              fileSize: file.size,
            });
          };
          reader.readAsDataURL(file);
        });
      });

      const media = await Promise.all(mediaPromises);

      // Send message via API (for now, just store locally)
      // In a real implementation, you'd upload media to a server first
      const response = await fetch("/api/imessage/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          recipient: selectedConversation.id,
          message: trimmed || (hasMedia ? "📷 Media" : ""),
          media: hasMedia ? media : undefined,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Unknown error" }));
        console.error("Failed to send message:", errorData, response.status);
        throw new Error(`Failed to send message: ${errorData.error || response.statusText}`);
      }

      // Optimistically add message to UI
      const timestamp = new Date().toISOString();
      const tempId = `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      const newMessage: Message = {
        id: tempId,
        body: trimmed || (hasMedia ? "📷 Media" : ""),
        direction: "outgoing",
        timestamp,
        media: hasMedia ? media : undefined,
      };

      // Ensure conversation is marked as having loaded messages
      if (!loadedMessagesRef.current.has(selectedConversation.id)) {
        loadedMessagesRef.current.add(selectedConversation.id);
      }

      setConversations((previous) =>
        previous.map((conversation) => {
          if (conversation.id !== selectedConversation.id) {
            return conversation;
          }

          // Check if message already exists to prevent duplicates
          const messageExists = conversation.messages.some(
            (msg) => 
              (msg.body === trimmed || (hasMedia && msg.media?.length)) && 
              msg.direction === "outgoing" && 
              Math.abs(new Date(msg.timestamp).getTime() - new Date(timestamp).getTime()) < 2000
          );

          if (messageExists) {
            return conversation;
          }

          return {
            ...conversation,
            messages: sortMessages([...conversation.messages, newMessage]),
            lastActive: timestamp,
            unreadCount: 0,
          };
        })
      );

      setDraft("");
      setMediaAttachments([]);
      setMediaPreviews([]);
      requestAnimationFrame(() => composerRef.current?.focus());
    } catch (err) {
      console.error("Error sending message:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to send message";
      setError(errorMessage);
      // Show error for 5 seconds
      setTimeout(() => setError(null), 5000);
    }
  };

  const handleComposerSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    handleSendMessage();
  };

  const handleComposerKeyDown = (
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSendMessage();
    }
  };

  // Clear media when conversation changes
  useEffect(() => {
    setMediaAttachments([]);
    setMediaPreviews([]);
  }, [selectedConversationId]);

  // Auto-resize textarea when draft changes
  useEffect(() => {
    if (composerRef.current) {
      composerRef.current.style.height = "40px";
      const scrollHeight = composerRef.current.scrollHeight;
      const newHeight = Math.min(scrollHeight, 120);
      composerRef.current.style.height = `${newHeight}px`;
      // Only enable scrolling when content exceeds max height
      if (scrollHeight > 120) {
        composerRef.current.style.overflowY = "auto";
      } else {
        composerRef.current.style.overflowY = "hidden";
      }
    }
  }, [draft]);

  const lastActiveLabel = selectedConversation
    ? formatListTimestamp(selectedConversation.lastActive)
    : null;

  return (
    <div className="flex flex-1 flex-col h-full min-h-0 overflow-hidden">
      <div className="flex-1 h-full min-h-0 overflow-hidden p-6">
        <div
          className="flex h-full min-h-0 overflow-hidden bg-[#F2F2F7] rounded-2xl border border-border shadow-md"
          aria-label="Messages workspace"
        >
          <div
            className="flex h-full min-h-0 flex-col w-[320px] flex-shrink-0 border-r border-[#D1D1D6] overflow-hidden rounded-tl-2xl rounded-bl-2xl"
            style={{ backgroundColor: imessageColors.sidebar }}
          >
            <div className="border-b border-[#E5E5EA] px-3 py-3 flex-shrink-0">
              <div className="flex items-center justify-between">
                <Text size="2" weight="bold" className="text-gray-12">
                  Messages
                </Text>
                <Button
                  color="green"
                  size="2"
                  variant="classic"
                  onClick={handleComposeClick}
                  aria-label="Compose a new message"
                >
                  New Message
                </Button>
              </div>

              <div className="relative mt-3">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 size-3 -translate-y-1/2 text-gray-10"
                  aria-hidden="true"
                />
                <Input
                  aria-label="Search conversations"
                  placeholder="Search name or number"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  className="border-[#D7D7DB] bg-white pl-7 text-sm text-gray-12 focus-visible:ring-2 focus-visible:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto">
              {loading ? (
                <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                  <Text size="1" weight="medium" className="text-gray-12">
                    Loading conversations...
                  </Text>
                </div>
              ) : error ? (
                <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                  <Text size="1" weight="medium" className="text-gray-12">
                    Error loading conversations
                  </Text>
                  <Text size="1" className="text-gray-11 mt-2">
                    {error}
                  </Text>
                </div>
              ) : filteredConversations.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                  <Text size="1" weight="medium" className="text-gray-12">
                    No conversations found
                  </Text>
                  <Text size="1" className="text-gray-11">
                    Try adjusting your search or clearing the filter.
                  </Text>
                </div>
              ) : (
                <ul
                  role="listbox"
                  aria-label="Conversation list"
                  className="space-y-0.5 px-2 py-2"
                >
                  {filteredConversations.map((conversation) => {
                    const isActive = conversation.id === selectedConversationId;
                    const lastMessage = conversation.messages.at(-1);
                    const preview = lastMessage
                      ? `${lastMessage.direction === "outgoing" ? "You: " : ""}${
                          lastMessage.body
                        }`
                      : "Tap to start a conversation.";
                    const previewText =
                      preview.length > 50 ? `${preview.slice(0, 47)}…` : preview;
                    const timestampLabel = formatListTimestamp(
                      lastMessage?.timestamp ?? conversation.lastActive
                    );

                    return (
                      <li key={conversation.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onClick={() => handleConversationSelect(conversation.id)}
                          className={cn(
                            "flex w-full min-w-0 items-center gap-2 rounded-xl px-2 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-500",
                            isActive ? "bg-[#E3F0FF]" : "hover:bg-[#F5F5F7]"
                          )}
                        >
                          <div
                            className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full leading-none overflow-hidden shadow-sm bg-gray-200"
                            style={{
                              backgroundColor:
                                conversation.profilePictureUrl 
                                  ? 'transparent' 
                                  : (conversation.accentColor ?? imessageColors.text.secondary),
                            }}
                            aria-hidden="true"
                          >
                            {conversation.profilePictureUrl ? (() => {
                              const imageUrl = conversation.profilePictureUrl;
                              const isInstagramImage = imageUrl && (imageUrl.includes('instagram') || imageUrl.includes('fbcdn.net'));
                              const imageSrc = isInstagramImage 
                                ? `/api/image-proxy?url=${encodeURIComponent(imageUrl)}`
                                : imageUrl;
                              
                              return (
                                <img
                                  src={imageSrc}
                                  alt={conversation.title}
                                  className="w-full h-full object-cover"
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    // Fallback to emoji if image fails to load
                                    const target = e.target as HTMLImageElement;
                                    target.style.display = 'none';
                                    const parent = target.parentElement;
                                    if (parent) {
                                      parent.style.fontSize = '21px';
                                      parent.style.lineHeight = '1';
                                      parent.textContent = getAvatarEmoji(conversation.id);
                                    }
                                  }}
                                />
                              );
                            })() : (
                              <span style={{ fontSize: '21px', lineHeight: '1' }}>
                                {getAvatarEmoji(conversation.id)}
                              </span>
                            )}
                          </div>

                          <div className="min-w-0 flex-1 overflow-hidden">
                            <div className="flex min-w-0 items-center justify-between gap-2">
                              <Text
                                size="1"
                                weight="medium"
                                className="min-w-0 truncate text-gray-12"
                              >
                                {getDisplayTitle(conversation)}
                              </Text>
                              <span className="flex-shrink-0 whitespace-nowrap text-[10px] text-gray-10 font-normal">
                                {timestampLabel}
                              </span>
                            </div>
                            <Text
                              size="1"
                              className="min-w-0 truncate text-gray-11"
                              aria-label={`Last message: ${preview}`}
                            >
                              {previewText}
                            </Text>
                          </div>

                          {conversation.unreadCount != null && conversation.unreadCount > 0 && (
                            <span
                              className="flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full bg-[#007AFF] text-[10px] font-semibold text-white"
                              aria-label={`${conversation.unreadCount} unread messages`}
                            >
                              {conversation.unreadCount > 99
                                ? "99+"
                                : conversation.unreadCount}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          <div
            className="flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-tr-2xl rounded-br-2xl"
            style={{ backgroundColor: imessageColors.background }}
          >
            {selectedConversation ? (
              <>
                <div className="flex items-center justify-between border-b border-[#D1D1D6] px-4 py-3 flex-shrink-0">
                  <div className="flex items-center gap-2">
                    <div
                      className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full leading-none overflow-hidden shadow-sm bg-gray-200"
                      style={{
                        backgroundColor:
                          selectedConversation.profilePictureUrl 
                            ? 'transparent' 
                            : (selectedConversation.accentColor ?? imessageColors.sent.background),
                      }}
                      aria-hidden="true"
                    >
                      {selectedConversation.profilePictureUrl ? (() => {
                        const imageUrl = selectedConversation.profilePictureUrl;
                        const isInstagramImage = imageUrl && (imageUrl.includes('instagram') || imageUrl.includes('fbcdn.net'));
                        const imageSrc = isInstagramImage 
                          ? `/api/image-proxy?url=${encodeURIComponent(imageUrl)}`
                          : imageUrl;
                        
                        return (
                          <img
                            src={imageSrc}
                            alt={selectedConversation.title}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              // Fallback to emoji if image fails to load
                              const target = e.target as HTMLImageElement;
                              target.style.display = 'none';
                              const parent = target.parentElement;
                              if (parent) {
                                parent.style.fontSize = '27px';
                                parent.style.lineHeight = '1';
                                parent.textContent = getAvatarEmoji(selectedConversation.id);
                              }
                            }}
                          />
                        );
                      })() : (
                        <span style={{ fontSize: '27px', lineHeight: '1' }}>
                          {getAvatarEmoji(selectedConversation.id)}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex flex-col gap-0.5">
                      <div className="flex items-center gap-2">
                        <Text size="2" weight="bold" className="truncate text-gray-12">
                          {getDisplayTitle(selectedConversation)}
                        </Text>
                        <button
                          type="button"
                          onClick={handleEditNameClick}
                          className="flex-shrink-0 p-1 text-gray-10 hover:text-gray-12 transition-colors"
                          aria-label="Edit conversation name"
                        >
                          <Pencil className="size-3" />
                        </button>
                      </div>
                      <Text size="1" className="text-gray-11">
                        {selectedConversation.subtitle ?? "Conversation"}
                      </Text>
                      {lastActiveLabel && (
                        <Text size="1" className="text-[10px] text-gray-10 font-normal">
                          Last active {lastActiveLabel}
                        </Text>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  className="min-h-0 overflow-y-auto px-4 py-4 !h-0 !max-h-full !flex-[1_1_0px]"
                  role="log"
                  aria-live="polite"
                  aria-label={`Messages with ${getDisplayTitle(selectedConversation)}`}
                >
                  {groupedMessages.map((group) => (
                    <section key={group.dateLabel} className="mb-4">
                      <div className="mb-2 flex justify-center">
                        <span className="rounded-full bg-[#D4D4DA] px-2 py-0.5 text-[10px] font-normal text-gray-10">
                          {group.dateLabel}
                        </span>
                      </div>
                      <div className="flex flex-col gap-2" role="list">
                        {group.items.map((message) => {
                          const timeLabel = formatMessageTime(message.timestamp);
                          return (
                            <div
                              key={message.id}
                              role="listitem"
                              aria-label={`${
                                message.direction === "outgoing" ? "Sent" : "Received"
                              } at ${timeLabel}`}
                              className="flex flex-col gap-0.5"
                            >
                              <MessageBubble
                                text={message.body}
                                isFromUser={message.direction === "outgoing"}
                                timestamp={toUnixSeconds(message.timestamp)}
                                showTimestamp={false}
                                media={message.media}
                              />
                              <span
                                className={cn(
                                  "text-[10px] text-gray-10 font-normal",
                                  message.direction === "outgoing"
                                    ? "self-end pr-2"
                                    : "self-start pl-2"
                                )}
                              >
                                {timeLabel}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  ))}
                  <div ref={endOfMessagesRef} />
                </div>

                <div
                  className={cn(
                    "border-t border-[#D1D1D6] px-4 py-3 flex-shrink-0 transition-colors",
                    isDraggingOver && "bg-blue-50 border-blue-300"
                  )}
                  style={{ backgroundColor: isDraggingOver ? "#E3F2FD" : "#F2F2F7" }}
                  onDragOver={handleDragOver}
                  onDragEnter={handleDragEnter}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  {/* Error Display */}
                  {error && (
                    <div className="mb-3 px-3 py-2 bg-red-50 border border-red-200 rounded-lg">
                      <Text size="1" className="text-red-600">
                        {error}
                      </Text>
                    </div>
                  )}
                  
                  {/* Media Previews */}
                  {mediaPreviews.length > 0 && (
                    <div className="mb-3 flex gap-2 overflow-x-auto pb-2">
                      {mediaPreviews.map((preview, index) => (
                        <div
                          key={index}
                          className="relative flex-shrink-0 h-[72px] w-[72px] rounded-[12px] overflow-hidden border border-[#D7D7DB] bg-gray-100 shadow-sm"
                        >
                          <img
                            src={preview}
                            alt={`Preview ${index + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveMedia(index)}
                            className="absolute top-1 right-1 w-5 h-5 flex items-center justify-center rounded-full bg-black/50 hover:bg-black/70 transition-colors"
                            aria-label="Remove media"
                          >
                            <X className="w-3 h-3 text-white" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={handleComposerSubmit}
                    className="flex flex-row items-center gap-2"
                    aria-label="Message composer"
                  >
                    <label className="sr-only" htmlFor="compose-message">
                      Message content
                    </label>
                    <label className="sr-only" htmlFor="media-input">
                      Attach media
                    </label>
                    <input
                      id="media-input"
                      ref={mediaInputRef}
                      type="file"
                      accept="image/*,video/*"
                      multiple
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => mediaInputRef.current?.click()}
                      className="h-9 w-9 flex-shrink-0 flex items-center justify-center rounded-[8px] border border-[#D7D7DB] bg-[#F1F1F3] hover:bg-[#E8E8ED] active:bg-[#DADAE2] transition-colors"
                      aria-label="Attach media"
                    >
                      <ImageIcon className="w-4 h-4" style={{ color: "#8E8E93" }} />
                    </button>
                    <Textarea
                      id="compose-message"
                      ref={composerRef}
                      value={draft}
                      onChange={(event) => {
                        setDraft(event.target.value);
                        // Auto-resize textarea
                        if (composerRef.current) {
                          composerRef.current.style.height = "40px";
                          const scrollHeight = composerRef.current.scrollHeight;
                          const newHeight = Math.min(scrollHeight, 120);
                          composerRef.current.style.height = `${newHeight}px`;
                          // Only enable scrolling when content exceeds max height
                          if (scrollHeight > 120) {
                            composerRef.current.style.overflowY = "auto";
                          } else {
                            composerRef.current.style.overflowY = "hidden";
                          }
                        }
                      }}
                      onKeyDown={handleComposerKeyDown}
                      onPaste={handlePaste}
                      placeholder={`Message ${getDisplayTitle(selectedConversation)}…`}
                      rows={1}
                      aria-label={`Message ${getDisplayTitle(selectedConversation)}`}
                      className="min-h-[40px] max-h-[120px] flex-1 resize-none rounded-[20px] border border-[#D7D7DB] bg-white px-4 text-base text-gray-12 placeholder:text-[#8E8E93] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-0"
                      style={{
                        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.8)",
                        height: "40px",
                        overflowY: "hidden",
                        paddingTop: "10px",
                        paddingBottom: "10px",
                        lineHeight: "20px",
                      }}
                    />
                    <button
                      type="submit"
                      disabled={!draft.trim() && mediaAttachments.length === 0}
                      className={cn(
                        "h-[40px] min-w-[72px] px-3 flex items-center justify-center gap-1.5 rounded-[20px] font-medium text-base transition-all",
                        !draft.trim() && mediaAttachments.length === 0
                          ? "bg-[#D1D1D6] text-[#8E8E93] cursor-not-allowed"
                          : "bg-[#007AFF] text-white hover:bg-[#0051D5] active:bg-[#0040B3] shadow-[0_1px_2px_rgba(0,0,0,0.2)]"
                      )}
                      aria-label="Send message"
                    >
                      <Send className="w-4 h-4" aria-hidden="true" />
                      <span>Send</span>
                    </button>
                  </form>
                </div>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 text-center">
                <Text size="2" weight="bold" className="text-gray-12">
                  Select a conversation
                </Text>
                <Text size="1" className="text-gray-11">
                  Choose a chat on the left to view messages and send replies.
                </Text>
              </div>
            )}
          </div>

          {/* CRM Panel - Third Column */}
          <CreatorCRMPanel 
            creator={selectedCreator} 
            conversationId={selectedConversationId}
          />
        </div>
      </div>

      <Dialog.Root 
        open={isNewConversationDialogOpen} 
        onOpenChange={(open) => {
          setIsNewConversationDialogOpen(open);
          if (!open) {
            setNewPhoneNumber("");
            setPhoneNumberError(null);
          }
        }}
      >
        <Dialog.Content className="max-w-md">
          <Dialog.Title>
            <Text size="4" weight="bold" className="text-gray-12">
              New Message
            </Text>
          </Dialog.Title>
          <Dialog.Description>
            <Text size="2" className="text-gray-11 mt-2">
              Enter a phone number to start a new conversation.
            </Text>
          </Dialog.Description>
          
          <div className="mt-6 space-y-4">
            <div>
              <label htmlFor="new-phone-number" className="sr-only">
                Phone number
              </label>
              <Input
                id="new-phone-number"
                type="tel"
                value={newPhoneNumber}
                onChange={(e) => handlePhoneNumberChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newPhoneNumber.trim() && !phoneNumberError) {
                    e.preventDefault();
                    handleStartNewConversation();
                  }
                }}
                placeholder="+1 (234) 567 - 8910"
                className={cn("w-full", phoneNumberError && "border-red-500 focus-visible:ring-red-500")}
                autoFocus
              />
              {phoneNumberError && (
                <Text size="1" className="text-red-500 mt-1">
                  {phoneNumberError}
                </Text>
              )}
            </div>
            
            <div className="flex justify-end gap-3 pt-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setIsNewConversationDialogOpen(false);
                  setNewPhoneNumber("");
                  setPhoneNumberError(null);
                }}
              >
                Cancel
              </Button>
              <Button
                color="green"
                onClick={handleStartNewConversation}
                disabled={!newPhoneNumber.trim() || !!phoneNumberError}
              >
                Start Conversation
              </Button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Root>

      <Dialog.Root 
        open={isEditNameDialogOpen} 
        onOpenChange={(open) => {
          setIsEditNameDialogOpen(open);
          if (!open) {
            setCustomName("");
            setEditingConversationId(null);
          }
        }}
      >
        <Dialog.Content className="max-w-md">
          <Dialog.Title>
            <Text size="4" weight="bold" className="text-gray-12">
              Edit Conversation Name
            </Text>
          </Dialog.Title>
          <Dialog.Description>
            <Text size="2" className="text-gray-11 mt-2">
              Change the display name for this conversation. Leave empty to use the phone number.
            </Text>
          </Dialog.Description>
          
          <div className="mt-6 space-y-4">
            <div>
              <label htmlFor="edit-conversation-name" className="sr-only">
                Conversation name
              </label>
              <Input
                id="edit-conversation-name"
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSaveCustomName();
                  }
                }}
                placeholder="Enter a custom name"
                className="w-full"
                autoFocus
              />
            </div>
            
            <div className="flex justify-end gap-3 pt-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setIsEditNameDialogOpen(false);
                  setCustomName("");
                  setEditingConversationId(null);
                }}
              >
                Cancel
              </Button>
              <Button
                color="green"
                onClick={handleSaveCustomName}
              >
                Save
              </Button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Root>
    </div>
  );
}
