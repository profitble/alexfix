"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Button, Text } from "frosted-ui";
import { Plus16, Trash20 } from "@frosted-ui/icons";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageActions,
  MessageAction,
} from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputBody,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  type PromptInputMessage,
} from "@/components/ai-elements/prompt-input";
import {
  InputGroup,
  InputGroupTextarea,
  InputGroupAddon,
  InputGroupButton,
} from "@/components/shadcn/input-group";
import {
  Tool,
  ToolHeader,
  ToolContent,
  ToolInput,
  ToolOutput,
} from "@/components/ai-elements/tool";
import { Spinner } from "@/components/shadcn/spinner";
import { useChat } from "@ai-sdk/react";
import { CopyIcon, RefreshCcwIcon, Check, Settings, PencilIcon } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/shadcn/popover";
import Image from "next/image";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import type { Components } from "react-markdown";
import { WeekComparisonChart } from "@/components/chart/comparison-chart";

interface MCPConversation {
  id: string;
  title: string;
  createdAt: number;
  messages: Array<{
    id: string;
    role: "user" | "assistant";
    content: string;
  }>;
}

const STORAGE_KEY = "kalshi-mcp-conversations";

export default function MCPPage() {
  const [conversations, setConversations] = useState<MCPConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const isSyncingRef = useRef(false);
  const isSavingRef = useRef(false);

  // Load conversations from API on mount
  useEffect(() => {
    const loadConversations = async () => {
      try {
        const res = await fetch('/api/conversations');
        if (res.ok) {
          const data = await res.json();
          const loaded = data.conversations || [];
          if (loaded.length > 0) {
            setConversations(loaded);
            if (!activeConversationId) {
              setActiveConversationId(loaded[0].id);
            }
          }
        }
      } catch (error) {
        console.error("Failed to load conversations:", error);
        // Fallback to localStorage
        try {
          const stored = localStorage.getItem(STORAGE_KEY);
          if (stored) {
            const parsed = JSON.parse(stored) as MCPConversation[];
            if (parsed.length > 0) {
              setConversations(parsed);
              if (!activeConversationId) {
                setActiveConversationId(parsed[0].id);
              }
            }
          }
        } catch (localError) {
          console.error("Failed to load from localStorage:", localError);
        }
      }
    };
    loadConversations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save conversations to API whenever they change (with debouncing)
  useEffect(() => {
    if (conversations.length === 0) return;
    if (isSyncingRef.current) return; // Don't save while syncing

    const timeoutId = setTimeout(async () => {
      try {
        // Enforce 10 conversation limit - keep most recent
        const sorted = [...conversations].sort((a, b) => b.createdAt - a.createdAt);
        const limited = sorted.slice(0, 10);

        const res = await fetch('/api/conversations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ conversations: limited }),
          cache: 'no-store',
        });

        if (res.ok) {
          const data = await res.json();
          // Update state if API trimmed conversations
          if (data.conversations.length < conversations.length) {
            setConversations(data.conversations);
          }
        }
      } catch (error) {
        console.error("Failed to save conversations to API:", error);
        // Fallback to localStorage
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
        } catch (localError) {
          console.error("Failed to save to localStorage:", localError);
        }
      }
    }, 500); // Debounce by 500ms

    return () => clearTimeout(timeoutId);
  }, [conversations]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) || null,
    [conversations, activeConversationId]
  );

  const { messages, sendMessage, status, regenerate, setMessages } = useChat({
    id: activeConversationId || undefined,
  });

  // Sync messages with active conversation when switching
  useEffect(() => {
    if (isSavingRef.current) return;
    
    isSyncingRef.current = true;
    if (activeConversation) {
      if (activeConversation.messages.length > 0) {
        const uiMessages = activeConversation.messages.map((msg) => ({
          id: msg.id,
          role: msg.role,
          parts: [
            {
              type: "text" as const,
              text: msg.content,
            },
          ],
        }));
        // Only update if messages are different
        const currentIds = messages.map((m) => m.id).join(",");
        const newIds = uiMessages.map((m) => m.id).join(",");
        if (currentIds !== newIds) {
          setMessages(uiMessages);
        }
      } else if (messages.length > 0) {
        setMessages([]);
      }
    } else if (messages.length > 0) {
      setMessages([]);
    }
    // Reset syncing flag after state update
    setTimeout(() => {
      isSyncingRef.current = false;
    }, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeConversationId]);

  const handleNewChat = useCallback(() => {
    const newId = `mcp-${Date.now()}`;
    const newConversation: MCPConversation = {
      id: newId,
      title: "New Chat",
      createdAt: Date.now(),
      messages: [],
    };
    setConversations((prev) => {
      const updated = [newConversation, ...prev];
      // Enforce 10 conversation limit
      return updated.slice(0, 10);
    });
    setActiveConversationId(newId);
    setMessages([]);
    setIsPopoverOpen(false);
  }, [setMessages]);

  // Auto-create a new conversation when all conversations are deleted
  useEffect(() => {
    if (conversations.length === 0 && activeConversationId === null) {
      // Defer to next tick to break synchronous cascade
      const timerId = setTimeout(() => {
        handleNewChat();
      }, 0);

      return () => clearTimeout(timerId);
    }
  }, [conversations.length, activeConversationId, handleNewChat]);

  // Save messages to conversation when they change
  useEffect(() => {
    if (isSyncingRef.current) return;
    if (!activeConversationId) return;
    // Don't save while streaming (wait for completion)
    if (status === 'streaming') return;

    isSavingRef.current = true;
    const conversationMessages = messages
      .filter((msg) => msg.parts && msg.parts.length > 0)
      .map((msg) => {
        const textPart = msg.parts?.find((p) => p.type === "text");
        return {
          id: msg.id,
          role: msg.role as "user" | "assistant",
          content: textPart && "text" in textPart ? textPart.text : "",
        };
      })
      .filter((msg) => msg.content);

    setConversations((prev) => {
      const existingConv = prev.find((c) => c.id === activeConversationId);
      if (!existingConv) {
        isSavingRef.current = false;
        return prev;
      }

      // Check if messages actually changed to avoid loops
      const currentMessageIds = existingConv.messages.map((m) => m.id).join(",");
      const newMessageIds = conversationMessages.map((m) => m.id).join(",");
      if (currentMessageIds === newMessageIds) {
        isSavingRef.current = false;
        return prev;
      }

      // Update title from first user message if it's still the default
      let title = existingConv.title;
      const firstUserMessage = conversationMessages.find((m) => m.role === "user");
      if (existingConv.title === "New Chat" && firstUserMessage) {
        // Generate AI summary asynchronously
        (async () => {
          try {
            const res = await fetch('/api/summarize', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ text: firstUserMessage.content }),
            });
            const data = await res.json();
            if (data.summary) {
              setConversations((prevConv) =>
                prevConv.map((c) =>
                  c.id === activeConversationId ? { ...c, title: data.summary } : c
                )
              );
              return;
            }
          } catch (err) {
            console.error('Failed to generate summary:', err);
          }
          // Fallback to truncation
          const truncated = firstUserMessage.content.length > 30
            ? firstUserMessage.content.substring(0, 27).trim() + '...'
            : firstUserMessage.content;
          setConversations((prevConv) =>
            prevConv.map((c) =>
              c.id === activeConversationId ? { ...c, title: truncated } : c
            )
          );
        })();
        // Use truncated version as temporary title
        title = firstUserMessage.content.length > 30
          ? firstUserMessage.content.substring(0, 27).trim() + '...'
          : firstUserMessage.content;
      }

      isSavingRef.current = false;
      const updated = prev.map((conv) =>
        conv.id === activeConversationId
          ? {
              ...conv,
              messages: conversationMessages,
              title,
            }
          : conv
      );
      // Enforce 10 conversation limit - keep most recent
      return updated.sort((a, b) => b.createdAt - a.createdAt).slice(0, 10);
    });
  }, [messages, activeConversationId, status]);

  const handleSelectConversation = useCallback((id: string) => {
    setActiveConversationId(id);
    setIsPopoverOpen(false);
  }, []);

  const handleDeleteConversation = useCallback(
    async (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      try {
        const res = await fetch(`/api/conversations?id=${id}`, {
          method: 'DELETE',
        });
        if (!res.ok) {
          throw new Error('Failed to delete conversation');
        }
      } catch (error) {
        console.error('Failed to delete conversation from API:', error);
      }
      setConversations((prev) => {
        const filtered = prev.filter((c) => c.id !== id);
        if (activeConversationId === id && filtered.length > 0) {
          setActiveConversationId(filtered[0].id);
        } else if (activeConversationId === id && filtered.length === 0) {
          setActiveConversationId(null);
        }
        return filtered;
      });
    },
    [activeConversationId]
  );

  const handleSubmit = useCallback(
    (message: PromptInputMessage) => {
      if (!message.text?.trim()) return;

      // Create new conversation if none exists
      if (!activeConversationId) {
        handleNewChat();
        return;
      }

      sendMessage(
        { text: message.text },
        {
          body: {
            model: "gpt-4o",
          },
        }
      );

      setInput("");
    },
    [activeConversationId, sendMessage, handleNewChat]
  );

  const handleEditSubmit = useCallback(
    (messageId: string) => {
      if (!editText.trim()) {
        setEditingMessageId(null);
        return;
      }

      // Find the message and remove it along with all messages after it
      // sendMessage will add a new user message, so we remove the edited one to prevent duplicates
      const messageIndex = messages.findIndex((m) => m.id === messageId);
      if (messageIndex === -1) return;

      // Remove all messages after the edited one, and remove the edited message itself
      const updatedMessages = messages.slice(0, messageIndex);

      setMessages(updatedMessages);
      setEditingMessageId(null);
      setEditText("");

      // Resend the edited message
      sendMessage(
        { text: editText },
        {
          body: {
            model: "gpt-4o",
          },
        }
      );
    },
    [editText, messages, sendMessage, setMessages]
  );

  // Markdown components with custom table styling matching Apple HCI guidelines
  const markdownComponents: Components = useMemo(() => ({
    table: ({ children }) => (
      <div className="overflow-x-auto my-4 -mx-2">
        <table className="min-w-full divide-y divide-gray-200 border border-gray-200 rounded-lg overflow-hidden">
          {children}
        </table>
      </div>
    ),
    thead: ({ children }) => (
      <thead className="bg-gray-50">{children}</thead>
    ),
    tbody: ({ children }) => (
      <tbody className="bg-white divide-y divide-gray-200">{children}</tbody>
    ),
    tr: ({ children }) => (
      <tr className="hover:bg-gray-50 transition-colors">{children}</tr>
    ),
    th: ({ children }) => (
      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider border-b border-gray-200">
        {children}
      </th>
    ),
    td: ({ children }) => (
      <td className="px-4 py-3 text-sm text-gray-900 whitespace-nowrap border-b border-gray-100">
        {children}
      </td>
    ),
    p: ({ children }) => <p className="mb-4 last:mb-0 leading-relaxed">{children}</p>,
    ul: ({ children }) => <ul className="list-disc list-inside mb-4 space-y-1">{children}</ul>,
    ol: ({ children }) => <ol className="list-decimal list-inside mb-4 space-y-1">{children}</ol>,
    li: ({ children }) => <li className="text-gray-900">{children}</li>,
    strong: ({ children }) => <strong className="font-semibold text-gray-12">{children}</strong>,
    em: ({ children }) => <em className="italic">{children}</em>,
    code: ({ children, className }) => {
      const isInline = !className;
      if (isInline) {
        return (
        <code className="px-1.5 py-0.5 bg-gray-100 rounded text-sm font-mono text-gray-900">
          {children}
        </code>
        );
      }

      // Check if this is a chart code block
      const codeString = String(children).replace(/\n$/, '');
      try {
        const parsed = JSON.parse(codeString);
        if (parsed.chartType === 'comparison' && parsed.chartData && parsed.weekLabels) {
          return (
            <WeekComparisonChart
              data={parsed.chartData}
              weekLabels={parsed.weekLabels}
              growthPercentage={parsed.growthPercentage || 0}
            />
          );
        }
      } catch {
        // Not JSON or not a chart, render as normal code block
      }

      return <code className={className}>{children}</code>;
    },
    pre: ({ children }) => (
      <pre className="overflow-x-auto bg-gray-50 rounded-lg p-4 my-4 border border-gray-200">
        {children}
      </pre>
    ),
    h1: ({ children }) => <h1 className="text-2xl font-bold mb-4 mt-6 first:mt-0">{children}</h1>,
    h2: ({ children }) => <h2 className="text-xl font-semibold mb-3 mt-5 first:mt-0">{children}</h2>,
    h3: ({ children }) => <h3 className="text-lg font-semibold mb-2 mt-4 first:mt-0">{children}</h3>,
    blockquote: ({ children }) => (
      <blockquote className="border-l-4 border-gray-300 pl-4 my-4 italic text-gray-700">
        {children}
      </blockquote>
    ),
  }), []);

  return (
    <div className="h-full flex flex-col">
      {/* Header with Conversations Popover */}
      <div className="flex-shrink-0 sticky top-0 z-20 border-b border-border/50 bg-white/95 backdrop-blur-xl px-8 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-end">
          <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
            <PopoverTrigger asChild>
              <button
                className="h-9 w-9 flex items-center justify-center rounded-lg bg-white border border-border/50 hover:bg-gray-50 transition-colors shadow-sm hover:shadow-md"
                aria-label="Conversations"
              >
                <Settings className="h-4 w-4 text-gray-12" />
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-0 shadow-lg border-border/50" align="end">
              <div className="px-4 py-3 border-b border-border/50">
                <div className="flex items-center justify-between">
                  <Text size="3" weight="semi-bold" className="text-gray-12">
                    Conversations
                  </Text>
                  <Button
                    color="green"
                    size="2"
                    variant="classic"
                    onClick={() => {
                      handleNewChat();
                      setIsPopoverOpen(false);
                    }}
                    className="h-8 px-3"
                  >
                    <Plus16 className="mr-1.5" />
                    New Chat
                  </Button>
                </div>
              </div>
              <div className="max-h-[400px] overflow-y-auto">
                {conversations.length === 0 ? (
                  <div className="px-4 py-16 text-center">
                    <Text size="2" className="text-gray-11 leading-relaxed">
                      No conversations yet.
                      <br />
                      Start a new chat!
                    </Text>
                  </div>
                ) : (
                  <div className="py-2">
                    {conversations.map((conversation) => (
                      <div
                        key={conversation.id}
                        className="group flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50/50 transition-colors cursor-pointer"
                        onClick={() => handleSelectConversation(conversation.id)}
                      >
                        <div
                          className={`flex-1 min-w-0 ${
                            activeConversationId === conversation.id
                              ? "font-medium text-gray-12"
                              : "text-gray-11"
                          }`}
                        >
                          <div className="truncate text-sm leading-5">
                            {conversation.title}
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="1"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteConversation(conversation.id, e);
                          }}
                          className="opacity-0 group-hover:opacity-100 transition-opacity h-7 w-7 p-0 shrink-0 hover:bg-gray-200/50"
                          aria-label="Delete conversation"
                        >
                          <Trash20 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* Main Chat Area - Fixed Position */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {/* Scroll container wrapper - creates positioning context */}
        <div className="flex-1 min-h-0 overflow-hidden relative">
          <Conversation 
            className="absolute inset-0" 
          >
            <ConversationContent>
            <div 
              className="max-w-4xl mx-auto px-8 pt-6 pb-32 space-y-6"
              style={{ width: '100%', maxWidth: '56rem', minWidth: 0 }}
            >
                {messages.length === 0 && (
                  <div className="pt-4 pb-12">
                    <Message 
                      from="assistant"
                      className="flex-row items-start gap-4 max-w-full"
                      style={{ minWidth: 0, maxWidth: '100%' }}
                    >
                      <div 
                        className="flex-shrink-0 w-10 h-10"
                        style={{ minWidth: '2.5rem', maxWidth: '2.5rem' }}
                      >
                        <div className="h-10 w-10 rounded-xl overflow-hidden bg-white border border-border/50 shadow-sm flex items-center justify-center">
                          <Image
                            src="/assets/images/logo.png"
                            alt="Kalshi"
                            width={40}
                            height={40}
                            className="object-contain"
                          />
                        </div>
                      </div>
                      <MessageContent 
                        className="flex-1 min-w-0"
                        style={{ minWidth: 0, maxWidth: '100%' }}
                      >
                        <ReactMarkdown 
                          remarkPlugins={[remarkGfm, remarkBreaks]} 
                          components={markdownComponents}
                        >
                          Hello! I can help you query your creator data. Ask me about creators, analytics, videos, payouts, or anything else related to your Kalshi dashboard.
                        </ReactMarkdown>
                      </MessageContent>
                    </Message>
                  </div>
                )}

                {messages.map((message) => (
                  <div 
                    key={message.id} 
                    className="space-y-6 w-full"
                    style={{ minWidth: 0 }}
                  >
                    {message.parts?.map((part, i) => {
                      if (part.type === "text") {
                        return (
                          <Message 
                            key={`${message.id}-${i}`}
                            from={message.role}
                            className={message.role === "assistant" ? "flex-row items-start gap-4 max-w-full" : "max-w-full"}
                            style={{ 
                              minWidth: 0,
                              maxWidth: '100%',
                              width: '100%'
                            }}
                          >
                            {message.role === "assistant" && (
                              <div 
                                className="flex-shrink-0 w-10 h-10"
                                style={{ minWidth: '2.5rem', maxWidth: '2.5rem' }}
                              >
                                <div className="h-10 w-10 rounded-xl overflow-hidden bg-white border border-border/50 shadow-sm flex items-center justify-center">
                                  <Image
                                    src="/assets/images/logo.png"
                                    alt="Kalshi"
                                    width={40}
                                    height={40}
                                    className="object-contain"
                                  />
                                </div>
                              </div>
                            )}
                            <div className={message.role === "assistant" ? "flex-1 min-w-0 flex flex-col" : "flex flex-col"}>
                              {message.role === "user" && editingMessageId === message.id ? (
                                <div className="w-full">
                                  <InputGroup className="overflow-hidden">
                                    <InputGroupTextarea
                                      value={editText}
                                      onChange={(e) => setEditText(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter" && !e.shiftKey) {
                                          e.preventDefault();
                                          handleEditSubmit(message.id);
                                        }
                                        if (e.key === "Escape") {
                                          setEditingMessageId(null);
                                          setEditText("");
                                        }
                                      }}
                                      className="field-sizing-content max-h-32 min-h-16"
                                      placeholder="Edit your message..."
                                      autoFocus
                                    />
                                    <InputGroupAddon align="block-end" className="justify-end gap-2 px-3 pb-3">
                                      <InputGroupButton
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => {
                                          setEditingMessageId(null);
                                          setEditText("");
                                        }}
                                      >
                                        Cancel
                                      </InputGroupButton>
                                      <InputGroupButton
                                        variant="default"
                                        size="sm"
                                        onClick={() => handleEditSubmit(message.id)}
                                      >
                                        Save
                                      </InputGroupButton>
                                    </InputGroupAddon>
                                  </InputGroup>
                                </div>
                              ) : (
                                <>
                                  <div className={message.role === "user" ? "group" : ""}>
                            <MessageContent 
                                      className={message.role === "assistant" ? "min-w-0" : ""}
                              style={{ 
                                minWidth: 0,
                                maxWidth: '100%',
                                wordWrap: 'break-word',
                                overflowWrap: 'break-word'
                              }}
                            >
                              <ReactMarkdown 
                                remarkPlugins={[remarkGfm, remarkBreaks]} 
                                components={markdownComponents}
                              >
                                {part.text}
                              </ReactMarkdown>
                            </MessageContent>
                                    {message.role === "user" &&
                                      i === message.parts.length - 1 && (
                                        <MessageActions className="flex items-center gap-2 mt-1 mb-1 opacity-0 group-hover:opacity-100 transition-opacity justify-end">
                                          <MessageAction
                                            onClick={async () => {
                                              await navigator.clipboard.writeText(part.text);
                                              setCopiedMessageId(message.id);
                                              setTimeout(() => setCopiedMessageId(null), 2000);
                                            }}
                                            label={copiedMessageId === message.id ? "Copied" : "Copy"}
                                            className="h-6 w-6 flex items-center justify-center p-0"
                                          >
                                            {copiedMessageId === message.id ? (
                                              <Check className="size-3.5" />
                                            ) : (
                                              <CopyIcon className="size-3.5" />
                                            )}
                                          </MessageAction>
                                          <MessageAction
                                            onClick={() => {
                                              setEditingMessageId(message.id);
                                              setEditText(part.text);
                                            }}
                                            label="Edit"
                                            className="h-6 w-6 flex items-center justify-center p-0"
                                          >
                                            <PencilIcon className="size-3.5" />
                                          </MessageAction>
                                        </MessageActions>
                                      )}
                                  </div>
                            {message.role === "assistant" &&
                              i === message.parts.length - 1 &&
                              message.id === messages[messages.length - 1]?.id && (
                                      <MessageActions className="flex items-center gap-2 mt-3 mb-1">
                                  <MessageAction
                                    onClick={() => regenerate()}
                                    label="Retry"
                                    className="h-6 w-6 flex items-center justify-center p-0"
                                  >
                                    <RefreshCcwIcon className="size-3.5" />
                                  </MessageAction>
                                  <MessageAction
                                    onClick={async () => {
                                      await navigator.clipboard.writeText(part.text);
                                      setCopiedMessageId(message.id);
                                      setTimeout(() => setCopiedMessageId(null), 2000);
                                    }}
                                    label={copiedMessageId === message.id ? "Copied" : "Copy"}
                                    className="h-6 w-6 flex items-center justify-center p-0"
                                  >
                                    {copiedMessageId === message.id ? (
                                      <Check className="size-3.5" />
                                    ) : (
                                      <CopyIcon className="size-3.5" />
                                    )}
                                  </MessageAction>
                                </MessageActions>
                              )}
                                </>
                              )}
                            </div>
                          </Message>
                        );
                      }
                      
                      if (part.type.startsWith("tool-")) {
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        const toolPart = part as any;
                        return (
                          <div 
                            key={`${message.id}-${i}`} 
                            className="ml-14 w-full"
                            style={{ minWidth: 0, maxWidth: 'calc(100% - 3.5rem)' }}
                          >
                            <Tool>
                              <ToolHeader
                                type={toolPart.type}
                                state={toolPart.state}
                                title={toolPart.type.split("-").slice(1).join("-")}
                              />
                              <ToolContent>
                                {toolPart.state === "input-streaming" ||
                                toolPart.state === "input-available" ? (
                                  <ToolInput input={toolPart.input} />
                                ) : null}
                                {toolPart.state === "output-available" ||
                                toolPart.state === "output-error" ? (
                                  <ToolOutput
                                    output={toolPart.output}
                                    errorText={toolPart.errorText}
                                  />
                                ) : null}
                              </ToolContent>
                            </Tool>
                          </div>
                        );
                      }
                      
                      return null;
                    })}
                  </div>
                ))}

                {(status === "submitted" || status === "streaming") && (
                  <div 
                    className="flex items-start gap-4 w-full"
                    style={{
                      minHeight: '3rem',
                      minWidth: 0,
                      width: '100%'
                    }}
                  >
                    <div 
                      className="flex-shrink-0 w-10 h-10"
                      style={{ minWidth: '2.5rem', maxWidth: '2.5rem' }}
                    >
                      <div className="h-10 w-10 rounded-xl overflow-hidden bg-white border border-border/50 shadow-sm flex items-center justify-center">
                        <Image
                          src="/assets/images/logo.png"
                          alt="Kalshi"
                          width={40}
                          height={40}
                          className="object-contain"
                        />
                      </div>
                    </div>
                    <div 
                      className="flex-1 min-w-0 flex items-center pt-2.5"
                      style={{ minWidth: 0, minHeight: '2.5rem' }}
                    >
                      <Spinner className="size-5 text-gray-9" />
                    </div>
                  </div>
                )}
              </div>
            </ConversationContent>
            <ConversationScrollButton />
          </Conversation>
        </div>

        <div className="flex-shrink-0 border-t border-border/50 bg-white/95 backdrop-blur-xl shadow-[0_-1px_0_0_rgba(0,0,0,0.05)] px-8">
          <div className="max-w-4xl mx-auto py-6">
            <PromptInput onSubmit={handleSubmit}>
              <PromptInputBody>
                <PromptInputTextarea
                  onChange={(e) => setInput(e.target.value)}
                  value={input}
                  placeholder="Ask about creators, analytics, videos, payouts..."
                  className="max-h-32 overflow-y-auto"
                />
              </PromptInputBody>
              <PromptInputFooter>
                <PromptInputSubmit
                  disabled={!input.trim() && status !== "submitted"}
                  status={status}
                />
              </PromptInputFooter>
            </PromptInput>
          </div>
        </div>
      </div>
    </div>
  );
}
