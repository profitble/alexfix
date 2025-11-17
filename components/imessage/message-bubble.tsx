"use client";

import { memo } from "react";
import { imessageColors, imessageTypography } from "@/lib/imessage-colors";
import { cn } from "@/lib/utils";

interface MessageMedia {
  type: "image" | "video";
  url: string;
  thumbnail?: string;
  fileName?: string;
  fileSize?: number;
}

interface MessageBubbleProps {
  text: string;
  isFromUser: boolean;
  timestamp: number;
  showTimestamp?: boolean;
  media?: MessageMedia[];
}

export const MessageBubble = memo(function MessageBubble({
  text,
  isFromUser,
  timestamp,
  showTimestamp = false,
  media,
}: MessageBubbleProps) {
  const date = new Date(timestamp * 1000);
  const timeString = date.toLocaleTimeString('en-US', { 
    hour: 'numeric', 
    minute: '2-digit',
    hour12: true 
  });

  const hasMedia = media && media.length > 0;
  const hasText = text.trim().length > 0;

  return (
    <div
      className={`flex flex-col mb-0.5 ${
        isFromUser ? "items-end" : "items-start"
      }`}
    >
      {showTimestamp && (
        <div className="text-xs text-gray-500 mb-0.5 px-1.5">
          {timeString}
        </div>
      )}
      <div
        className={cn(
          "rounded-xl shadow-sm max-w-[70%] overflow-hidden",
          hasMedia && !hasText && "p-0",
          (!hasMedia || hasText) && "px-2 py-1.5"
        )}
        style={{
          backgroundColor: isFromUser 
            ? imessageColors.sent.background 
            : imessageColors.received.background,
          color: isFromUser 
            ? imessageColors.sent.text 
            : imessageColors.received.text,
          borderRadius: isFromUser
            ? '14px 14px 4px 14px' // Sent: smaller top-right
            : '14px 14px 14px 4px', // Received: smaller top-left
          ...(hasText ? imessageTypography.message : {}),
        }}
      >
        {/* Media Display */}
        {hasMedia && (
          <div className={cn(
            "flex flex-col gap-1",
            hasText && "mb-1.5"
          )}>
            {media.map((item, index) => (
              <div key={index} className="relative rounded-lg overflow-hidden max-w-full">
                {item.type === "image" ? (
                  <img
                    src={item.url}
                    alt={item.fileName || `Image ${index + 1}`}
                    className="max-w-full h-auto max-h-[300px] object-contain"
                  />
                ) : (
                  <video
                    src={item.url}
                    controls
                    className="max-w-full h-auto max-h-[300px]"
                    preload="metadata"
                  >
                    Your browser does not support the video tag.
                  </video>
                )}
              </div>
            ))}
          </div>
        )}
        
        {/* Text Display */}
        {hasText && (
          <p className="m-0 whitespace-pre-wrap">{text}</p>
        )}
      </div>
    </div>
  );
});

