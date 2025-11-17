import { useMemo } from "react";
import { createColumnHelper, type Table as TanStackTable, type Row } from "@tanstack/react-table";
import { Text, Checkbox } from "frosted-ui";
import { FaInstagram, FaTiktok } from "react-icons/fa";
import { motion } from "framer-motion";
import { LogIn } from "lucide-react";
import { colors } from "@/lib/tokens";
import type { Creator, DateRange } from "@/lib/types";
import { filterVideosByDateRange, calculatePostActivity, calculatePayout, calculateEngagementRate, calculateStatusFromVideos } from "@/lib/calc";
import { PostActivity } from "./activity";
import { Views } from "./views";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/shadcn/avatar";

function hasWeekPassed(startDate?: string): boolean {
  if (!startDate) return true; // If no start date, show data
  const parts = startDate.split('/');
  if (parts.length !== 2) return true;
  const today = new Date();
  const currentYear = today.getFullYear();
  const start = new Date(currentYear, parseInt(parts[0], 10) - 1, parseInt(parts[1], 10));
  const daysDiff = Math.floor((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return daysDiff >= 7;
}

const columnHelper = createColumnHelper<Creator>();

interface UseColumnsProps {
  profilePictureCache: Record<string, string>;
  dateRange: DateRange;
  setLoadedImages: (id: string) => void;
  onOpenCreator?: (creatorId: string) => void;
}

export function useColumns({ profilePictureCache, dateRange, setLoadedImages, onOpenCreator }: UseColumnsProps) {
  return useMemo(
    () => [
      {
        id: "select",
        header: ({ table }: { table: TanStackTable<Creator> }) => (
          <Checkbox
            checked={table.getIsAllRowsSelected()}
            onCheckedChange={(value) => table.toggleAllRowsSelected(!!value)}
          />
        ),
        cell: ({ row }: { row: Row<Creator> }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
          />
        ),
        enableSorting: false,
        size: 50,
        minSize: 50,
        maxSize: 50,
      },
      columnHelper.accessor("name", {
        header: () => (
          <Text size="1" className="text-text-muted font-normal">
            Name
          </Text>
        ),
        size: 220,
        minSize: 200,
        maxSize: 280,
        cell: (info) => {
          const creator = info.row.original;
          const computedStatus = creator.videos && creator.videos.length > 0
            ? calculateStatusFromVideos(creator.videos, creator.status)
            : creator.status || "attention";
          
          const imageUrl = profilePictureCache[creator.id] || creator.profilePictureUrl;
          const isInstagramImage = imageUrl && (imageUrl.includes('instagram') || imageUrl.includes('fbcdn.net'));
          const imageSrc = imageUrl 
            ? (isInstagramImage 
                ? `/api/image-proxy?url=${encodeURIComponent(imageUrl)}`
                : imageUrl)
            : undefined;
          
          return (
            <div className="flex items-center gap-2">
              <Avatar className="w-8 h-8 flex-shrink-0">
                {imageSrc ? (
                  <AvatarImage
                    key={`img-${creator.id}`}
                    src={imageSrc}
                    alt={creator.name}
                    className="object-cover"
                    referrerPolicy="no-referrer"
                    onLoad={() => {
                      setLoadedImages(creator.id);
                    }}
                    onError={() => {
                      setLoadedImages(creator.id);
                    }}
                  />
                ) : null}
                <AvatarFallback className="bg-gray-3 text-gray-9 text-xs font-medium">
                  {creator.name.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <Text size="2" weight="medium" className="whitespace-nowrap text-text-label">
                  {creator.name}
                </Text>
                <div className="flex items-center gap-1 mt-1">
                  {computedStatus === "active" ? (
                    <motion.div
                      className="w-2 h-2 rounded-full bg-brand-green"
                      animate={{
                        scale: [1, 1.2, 1],
                        opacity: [1, 0.7, 1],
                      }}
                      transition={{
                        duration: 2,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                    />
                  ) : computedStatus === "trial" ? (
                    <div className="w-2 h-2 rounded-full bg-gray-6" />
                  ) : computedStatus === "attention" ? (
                    <motion.div
                      className="w-2 h-2 rounded-full bg-brand-red"
                      animate={{
                        scale: [1, 1.2, 1],
                        opacity: [1, 0.7, 1],
                      }}
                      transition={{
                        duration: 2,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                    />
                  ) : (
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: colors.chart.blue }} />
                  )}
                  <Text 
                    size="1" 
                    className={
                      computedStatus === "active" 
                        ? "text-brand-green" 
                        : computedStatus === "attention"
                        ? "text-brand-red"
                        : "text-text-muted"
                    }
                  >
                    {computedStatus.charAt(0).toUpperCase() + computedStatus.slice(1)}
                  </Text>
                </div>
              </div>
            </div>
          );
        },
      }),
      columnHelper.display({
        id: "links",
        header: () => (
          <Text size="1" className="text-text-muted font-normal">
            Links
          </Text>
        ),
        size: 100,
        minSize: 90,
        maxSize: 120,
        cell: (info) => {
          const creator = info.row.original;
          return (
            <div className="flex items-center gap-3">
              <a 
                href={creator.instagramUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-gray-9 hover:text-gray-11 transition-colors"
              >
                <FaInstagram size={16} />
              </a>
              <a 
                href={creator.tiktokUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-gray-9 hover:text-gray-11 transition-colors"
              >
                <FaTiktok size={16} />
              </a>
            </div>
          );
        },
      }),
      columnHelper.display({
        id: "postActivity",
        header: () => (
          <Text size="1" className="text-text-muted font-normal">
            Quota (Last 7 Days)
          </Text>
        ),
        size: 180,
        minSize: 170,
        maxSize: 200,
        cell: (info) => {
          const creator = info.row.original;
          if (!hasWeekPassed(creator.startDate)) {
            return (
              <Text size="2" className="text-text-muted">
                N/A
              </Text>
            );
          }
          if (!creator.videos || creator.videos.length === 0) {
            return (
              <div className="py-1">
                <PostActivity activity={0} dayFlags={[false, false, false, false, false, false, false]} />
              </div>
            );
          }
          const { days, dayFlags } = calculatePostActivity(creator.videos);
          return (
            <div className="py-1">
              <PostActivity activity={days} dayFlags={dayFlags} />
            </div>
          );
        },
      }),
      columnHelper.display({
        id: "payout",
        header: () => (
          <Text size="1" className="text-text-muted font-normal">
            Total Payout
          </Text>
        ),
        size: 120,
        minSize: 110,
        maxSize: 140,
        cell: (info) => {
          const creator = info.row.original;
          if (!hasWeekPassed(creator.startDate)) {
            return (
              <Text size="2" className="text-text-muted">
                N/A
              </Text>
            );
          }
          if (!creator.videos || creator.videos.length === 0) {
            return (
              <Text size="2" className="text-gray-12">
                $0.00
              </Text>
            );
          }
          const filteredVideos = filterVideosByDateRange(creator.videos, dateRange);
          const filteredViews = filteredVideos.reduce((sum, video) => sum + (video.views || 0), 0);
          const payout = calculatePayout(filteredViews);
          return (
            <Text size="2" className="text-gray-12">
              ${payout.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </Text>
          );
        },
      }),
      columnHelper.display({
        id: "totalViews",
        header: () => (
          <Text size="1" className="text-text-muted font-normal">
            Cumulative Views
          </Text>
        ),
        size: 160,
        minSize: 150,
        maxSize: 180,
        cell: (info) => {
          const creator = info.row.original;
          if (!hasWeekPassed(creator.startDate)) {
            return (
              <Text size="2" className="text-text-muted">
                N/A
              </Text>
            );
          }
          if (!creator.videos || creator.videos.length === 0) {
            return (
              <Text size="2" className="text-text-muted">
                —
              </Text>
            );
          }
          const filteredVideos = filterVideosByDateRange(creator.videos, dateRange);
          const filteredViews = filteredVideos.reduce((sum, video) => sum + (video.views || 0), 0);
          
          return <Views creator={creator} filteredViews={filteredViews} />;
        },
      }),
      columnHelper.display({
        id: "engagement",
        header: () => (
          <Text size="1" className="text-text-muted font-normal">
            Engagement
          </Text>
        ),
        size: 130,
        minSize: 120,
        maxSize: 150,
        cell: (info) => {
          const creator = info.row.original;
          if (!hasWeekPassed(creator.startDate)) {
            return (
              <Text size="2" className="text-text-muted">
                N/A
              </Text>
            );
          }
          if (!creator.videos || creator.videos.length === 0) {
            return (
              <Text size="2" className="text-text-muted">
                —
              </Text>
            );
          }
          const filteredVideos = filterVideosByDateRange(creator.videos, dateRange);
          const engagementRate = calculateEngagementRate(filteredVideos);
          return (
            <Text size="2" className="text-gray-12">
              {engagementRate.toFixed(2)}%
            </Text>
          );
        },
      }),
      columnHelper.display({
        id: "open",
        header: () => (
          <Text size="1" className="text-text-muted font-normal">
            Details
          </Text>
        ),
        size: 110,
        minSize: 100,
        maxSize: 130,
        cell: (info) => {
          const creator = info.row.original;
          return (
            <button
              onClick={() => onOpenCreator?.(creator.id)}
              className="flex items-center justify-center text-gray-9 hover:text-gray-12 transition-colors"
              aria-label={`Open ${creator.name}`}
            >
              <LogIn size={16} />
            </button>
          );
        },
      }),
    ],
    [profilePictureCache, dateRange, setLoadedImages, onOpenCreator]
  );
}


