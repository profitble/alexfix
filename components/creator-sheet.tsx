"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import { Card, Text } from "frosted-ui";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/shadcn/sheet";
import { ScrollArea } from "@/components/shadcn/scroll-area";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/shadcn/accordion";
import type { Creator } from "@/lib/types";
import { calculatePayout } from "@/lib/calc";
import { colors, constants } from "@/lib/tokens";

interface CreatorDetailsSheetProps {
  creator?: Creator | null;
  creators?: Creator[];
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

function getMonthToDateVideos(creator: Creator) {
  if (!creator.videos || creator.videos.length === 0) return [];
  
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  
  const monthStart = new Date(currentYear, currentMonth, 1);
  monthStart.setHours(0, 0, 0, 0);
  const monthEnd = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59, 999);
  
  return creator.videos.filter((video) => {
    const timestamp = video.createTime || video.timestamp;
    if (!timestamp) return false;
    const videoDate = new Date(timestamp * constants.timestamp.millisecondsPerSecond);
    const views = video.views || 0;
    return videoDate >= monthStart && videoDate <= monthEnd && views >= constants.video.minimumViews;
  });
}

export function CreatorDetailsSheet({
  creator,
  creators,
  isOpen,
  onOpenChange,
}: CreatorDetailsSheetProps) {
  const activeCreators = useMemo(() => {
    if (creators && creators.length > 0) {
      return creators.filter(c => c.status === 'active').slice(0, 3);
    }
    return creator ? [creator] : [];
  }, [creators, creator]);

  const displayCreator = creator || activeCreators[0] || null;

  const monthVideos = useMemo(() => {
    if (!displayCreator) return [];
    const videos = getMonthToDateVideos(displayCreator);
    return videos.sort((a, b) => {
      const timestampA = a.createTime || a.timestamp || 0;
      const timestampB = b.createTime || b.timestamp || 0;
      return timestampB - timestampA;
    });
  }, [displayCreator]);

  const monthViews = useMemo(() => {
    return monthVideos.reduce((sum, video) => sum + (video.views || 0), 0);
  }, [monthVideos]);

  const monthPayout = useMemo(() => {
    return calculatePayout(monthViews);
  }, [monthViews]);

  const statusStyles: Record<
    "active" | "trial" | "attention" | "inactive",
    { label: string; dotColor: string; textColor: string }
  > = {
    active: {
      label: "Active",
      dotColor: colors.brand.green,
      textColor: colors.brand.green,
    },
    trial: {
      label: "Trial",
      dotColor: colors.text.muted,
      textColor: colors.text.muted,
    },
    attention: {
      label: "Attention",
      dotColor: colors.brand.red,
      textColor: colors.brand.red,
    },
    inactive: {
      label: "Inactive",
      dotColor: colors.text.muted,
      textColor: colors.text.muted,
    },
  };

  const formatCurrency = (num: number): string => {
    return `$${Math.round(num).toLocaleString('en-US')}`;
  };

  const formatNumberK = (num: number): string => {
    if (num >= constants.formatting.millionThreshold) {
      const m = Math.floor(num / 10000) / 100;
      return `${m}M`;
    }
    if (num >= constants.formatting.thousandThreshold) {
      const k = Math.floor(num / 100) / 10;
      return `${k}K`;
    }
    return Math.floor(num).toString();
  };

  const numberFormatter = useMemo(
    () =>
      new Intl.NumberFormat("en-US", {
        maximumFractionDigits: 0,
      }),
    []
  );

  const formatStartDate = (startDate: string | undefined): string => {
    if (!startDate) return '—';
    
    const parts = startDate.split('/');
    if (parts.length !== 2) {
      try {
        const date = new Date(startDate);
        if (!isNaN(date.getTime())) {
          const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
          const month = monthNames[date.getMonth()];
          const day = date.getDate();
          return `${month} ${day}`;
        }
      } catch {
        return startDate;
      }
      return startDate;
    }
    
    const month = parseInt(parts[0], 10);
    const day = parseInt(parts[1], 10);
    
    if (isNaN(month) || isNaN(day) || month < 1 || month > 12 || day < 1 || day > 31) {
      return startDate;
    }
    
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return `${monthNames[month - 1]} ${day}`;
  };

  if (!displayCreator) return null;

  const statusMeta = statusStyles[displayCreator.status as keyof typeof statusStyles];

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const currentDay = now.getDate();
  
  const monthStart = new Date(currentYear, currentMonth, 1);
  monthStart.setHours(0, 0, 0, 0);
  
  const currentWeek = Math.min(Math.ceil(currentDay / constants.week.divisor), constants.week.maxWeeksPerMonth);
  
  const weekStartDay = (currentWeek - 1) * 7 + 1;
  const weekStart = new Date(currentYear, currentMonth, weekStartDay);
  weekStart.setHours(0, 0, 0, 0);
  
  const viewsBeforeThisWeek = monthVideos.reduce((sum, video) => {
    const timestamp = video.createTime || video.timestamp;
    if (!timestamp) return sum;
    const videoDate = new Date(timestamp * constants.timestamp.millisecondsPerSecond);
    // Only count views from videos posted BEFORE this week
    if (videoDate < weekStart) {
      return sum + (video.views || 0);
    }
    // Videos posted during this week contribute 0 to "before this week"
    return sum;
  }, 0);
  
  const thisWeekViews = monthViews - viewsBeforeThisWeek;
  const thisWeekPay = calculatePayout(thisWeekViews);
  
  const activeVideos = monthVideos.filter((video) => {
    const timestamp = video.createTime || video.timestamp;
    if (!timestamp) return false;
    const videoDate = new Date(timestamp * constants.timestamp.millisecondsPerSecond);
    // Count videos posted during this week
    return videoDate >= weekStart;
  }).length;

  const getWeeklyPayouts = (video: typeof monthVideos[0], videoIndex: number) => {
    const currentPayout = calculatePayout(video.views || 0);
    
    const videoHash = (video.videoId || `video_${videoIndex}`).split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const mockMultiplier = (videoHash % 10) / 10 + 0.3;
    
    const timestamp = video.createTime || video.timestamp;
    let videoWeek = 1;
    if (timestamp) {
      const videoDate = new Date(timestamp * constants.timestamp.millisecondsPerSecond);
      const videoDay = videoDate.getDate();
      videoWeek = Math.min(Math.ceil(videoDay / constants.week.divisor), constants.week.maxWeeksPerMonth);
    }
    
    const weeks: { week: number; payout: number }[] = [];
    let totalPaid = 0;
    
    for (let week = 1; week <= currentWeek; week++) {
      if (week < videoWeek) {
        weeks.push({ week, payout: 0 });
      } else if (week === videoWeek) {
        const weekPayout = week === currentWeek 
          ? Math.max(0, Math.round((currentPayout - totalPaid) * 100) / 100)
          : Math.round(currentPayout * mockMultiplier * 0.4 * 100) / 100;
        weeks.push({ week, payout: weekPayout });
        totalPaid += weekPayout;
      } else if (week < currentWeek) {
        const incrementalPayout = Math.round(currentPayout * mockMultiplier * 0.15 * 100) / 100;
        const adjustedPayout = totalPaid + incrementalPayout > currentPayout 
          ? Math.max(0, Math.round((currentPayout - totalPaid) * 100) / 100)
          : incrementalPayout;
        weeks.push({ week, payout: adjustedPayout });
        totalPaid += adjustedPayout;
      } else {
        const weekPayout = Math.max(0, Math.round((currentPayout - totalPaid) * 100) / 100);
        weeks.push({ week, payout: weekPayout });
        totalPaid += weekPayout;
      }
    }
    
    for (let week = currentWeek + 1; week <= 4; week++) {
      weeks.push({ week, payout: 0 });
    }

    const nextPayout = currentWeek <= 4 ? weeks[currentWeek - 1]?.payout || 0 : 0;
    return { weeks, nextPayout };
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        data-creator-sheet
        style={{
          maxWidth: '640px',
          width: '100%',
          padding: 0,
          display: 'flex',
          flexDirection: 'column',
          height: '100vh',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
          <div 
            style={{ 
              borderBottom: `1px solid ${colors.border.light}`, 
              backgroundColor: '#ffffff', 
              padding: '14px 40px 14px 18px',
              transition: 'all 0.3s ease',
            }}
            className="animate-in slide-in-from-top-2"
          >
            <SheetHeader style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <SheetTitle>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <Text style={{ fontSize: '18px', fontWeight: 600, color: colors.text.label, lineHeight: '1.3', letterSpacing: '-0.01em' }}>
                      {displayCreator.name}
                    </Text>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        borderRadius: '9999px',
                        backgroundColor: colors.background.hover,
                        padding: '3px 10px',
                        fontSize: '12px',
                        fontWeight: 500,
                        color: statusMeta.textColor || colors.text.label,
                        height: 'fit-content',
                        lineHeight: '1.2',
                      }}
                    >
                      <motion.span
                        aria-hidden="true"
                        style={{
                          display: 'inline-block',
                          width: '5px',
                          height: '5px',
                          borderRadius: '50%',
                          backgroundColor: statusMeta.dotColor || colors.brand.green,
                        }}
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
                      {statusMeta.label}
                    </span>
                  </div>
                  <Text style={{ fontSize: '12px', color: colors.text.muted, lineHeight: '1.4' }}>
                    Created: {formatStartDate(displayCreator.startDate)}
                  </Text>
                </div>
              </SheetTitle>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ fontSize: '12px', color: colors.text.muted, lineHeight: '1.4' }}>
                    Total Earnings
                  </span>
                  <span style={{ fontSize: '18px', fontWeight: 600, color: colors.text.label, lineHeight: '1.3' }}>
                    {formatCurrency(monthPayout)}
                  </span>
                  <span style={{ fontSize: '11px', color: colors.text.muted, marginTop: '2px', lineHeight: '1.4' }}>
                    ({formatNumberK(monthViews)} views × ${constants.payout.ratePerThousandViews} CPM)
                  </span>
                </div>
              </div>
            </SheetHeader>
            <div
              style={{
                marginTop: '14px',
                borderRadius: '6px',
                border: `1px solid ${colors.border.light}`,
                backgroundColor: colors.background.sidebar,
                padding: '14px',
              }}
            >
              <div
                style={{
                  display: 'grid',
                  gap: '14px',
                  gridTemplateColumns: 'repeat(2, 1fr)',
                }}
                role="list"
                aria-label="Creator summary"
              >
                <div role="listitem">
                  <dl>
                    <dt style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.05em', color: colors.text.muted, lineHeight: '1.4', marginBottom: '6px' }}>
                      Week&apos;s Views
                    </dt>
                    <dd style={{ fontSize: '15px', fontWeight: 600, color: colors.text.label, lineHeight: '1.3' }}>
                      {formatNumberK(thisWeekViews)}
                    </dd>
                    <dd style={{ fontSize: '11px', color: colors.text.muted, marginTop: '4px', fontStyle: 'italic', lineHeight: '1.4' }}>
                      ({formatNumberK(monthViews)} month so far - {formatNumberK(viewsBeforeThisWeek)} from prior weeks)
                    </dd>
                  </dl>
                </div>
                <div role="listitem">
                  <dl>
                    <dt style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.05em', color: colors.text.muted, lineHeight: '1.4', marginBottom: '6px' }}>
                      Videos Tracked
                    </dt>
                    <dd style={{ fontSize: '15px', fontWeight: 600, color: colors.text.label, lineHeight: '1.3' }}>
                      {formatNumberK(activeVideos)}
                    </dd>
                    <dd style={{ fontSize: '11px', color: colors.text.muted, marginTop: '4px', fontStyle: 'italic', lineHeight: '1.4' }}>
                      (videos posted so far this month)
                    </dd>
                  </dl>
                </div>
                <div role="listitem">
                  <dl>
                    <dt style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.05em', color: colors.text.muted, lineHeight: '1.4', marginBottom: '6px' }}>
                      Week&apos;s Earnings
                    </dt>
                    <dd style={{ fontSize: '15px', fontWeight: 600, color: colors.text.label, lineHeight: '1.3' }}>
                      {formatCurrency(thisWeekPay)}
                    </dd>
                    <dd style={{ fontSize: '11px', color: colors.text.muted, marginTop: '4px', fontStyle: 'italic', lineHeight: '1.4' }}>
                      ({formatNumberK(thisWeekViews)} views at ${constants.payout.ratePerThousandViews} CPM)
                    </dd>
                  </dl>
                </div>
                <div role="listitem">
                  <dl>
                    <dt style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.05em', color: colors.text.muted, lineHeight: '1.4', marginBottom: '6px' }}>
                      Total Views
                    </dt>
                    <dd style={{ fontSize: '15px', fontWeight: 600, color: colors.text.label, lineHeight: '1.3' }}>
                      {formatNumberK(monthViews)}
                    </dd>
                    <dd style={{ fontSize: '11px', color: colors.text.muted, marginTop: '4px', fontStyle: 'italic', lineHeight: '1.4' }}>
                      (views so far this month)
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <ScrollArea style={{ flex: 1 }}>
            <div style={{ padding: '18px 24px' }}>
              <section aria-labelledby="videos-heading">
                <header 
                  className="sheet-header-fade"
                  style={{ 
                    marginBottom: '10px', 
                    display: 'flex', 
                    flexDirection: 'column', 
                    gap: '2px',
                  }}
                >
                  <Text
                    id="videos-heading"
                    style={{ fontSize: '13px', fontWeight: 600, color: colors.text.label }}
                  >
                    Earnings This Month — Week {currentWeek}
                  </Text>
                </header>

                <div 
                  style={{ 
                    display: 'flex', 
                    flexDirection: 'column', 
                    gap: '8px',
                  }} 
                  role="list"
                >
                  {monthVideos.map((video, idx) => {
                    const views = video.views || 0;
                    
                    let videoUrl = '';
                    if (displayCreator.tiktokUrl && video.videoId) {
                      const usernameMatch = displayCreator.tiktokUrl.match(/@([^/?]+)/);
                      if (usernameMatch) {
                        videoUrl = `https://www.tiktok.com/@${usernameMatch[1]}/video/${video.videoId}`;
                      } else {
                        const urlMatch = displayCreator.tiktokUrl.match(/tiktok\.com\/@([^/?]+)/);
                        if (urlMatch) {
                          videoUrl = `https://www.tiktok.com/@${urlMatch[1]}/video/${video.videoId}`;
                        }
                      }
                    } else if (displayCreator.instagramUrl && video.shortcode) {
                      const usernameMatch = displayCreator.instagramUrl.match(/instagram\.com\/([^/?]+)/);
                      if (usernameMatch) {
                        videoUrl = `https://www.instagram.com/p/${video.shortcode}/`;
                      }
                    }
                    
                    if (!videoUrl) {
                      videoUrl = displayCreator.tiktokUrl || displayCreator.instagramUrl || '#';
                    }
                    
                    const removeHashtags = (text: string): string => {
                      return text.replace(/#\w+/g, '').trim();
                    };
                    
                    const videoTitle = video.caption
                      ? removeHashtags(video.caption)
                      : `Video ${idx + 1}`;

                    const formatPostedDate = (video: typeof monthVideos[0]): string => {
                      const timestamp = video.createTime || video.timestamp;
                      if (!timestamp) return '—';
                      const videoDate = new Date(timestamp * constants.timestamp.millisecondsPerSecond);
                      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
                      const dayName = dayNames[videoDate.getDay()];
                      const month = videoDate.getMonth() + 1;
                      const day = videoDate.getDate();
                      return `${dayName}. ${month}/${day}`;
                    };

                    const postedDate = formatPostedDate(video);
                    
                    const platform = video.videoId ? 'TikTok' : (video.shortcode ? 'Instagram' : '');

                    return (
                      <Card
                        key={idx}
                        role="listitem"
                        className="overflow-hidden shadow-md transition-all duration-200 hover:shadow-lg hover:scale-[1.01] sheet-video-card"
                        style={{ 
                          animationDelay: `${idx * 50}ms`,
                        }}
                      >
                        <div 
                          style={{ 
                            display: 'flex', 
                            flexDirection: 'column', 
                            gap: '8px', 
                            padding: '10px', 
                            borderRadius: '6px', 
                            border: `1px solid ${colors.border.light}`, 
                            backgroundColor: '#ffffff',
                            transition: 'border-color 0.2s ease',
                          }}
                          className="hover:border-gray-300"
                        >
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <a
                              href={videoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ 
                                fontSize: '13px', 
                                fontWeight: 600, 
                                color: colors.brand.blue,
                                textDecoration: 'underline',
                                lineHeight: '1.4',
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.opacity = '0.8';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.opacity = '1';
                              }}
                            >
                              {videoTitle}
                            </a>
                            <Text style={{ fontSize: '10px', color: colors.text.muted }}>
                              Posted: {postedDate}{platform ? ` │ ${platform}` : ''}
                            </Text>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px', color: colors.text.label }}>
                              <span>Total Views: {formatNumberK(views)}</span>
                            </div>
                          </div>

                          <div 
                            style={{ 
                              borderRadius: '5px', 
                              border: `1px solid ${colors.border.light}`, 
                              backgroundColor: colors.background.sidebar,
                              transition: 'all 0.2s ease',
                            }}
                            className="hover:bg-gray-100"
                          >
                            <Accordion type="single" collapsible>
                              <AccordionItem value="payout-breakdown" style={{ border: 'none' }}>
                                <AccordionTrigger 
                                  style={{ 
                                    fontSize: '10px', 
                                    fontWeight: 500, 
                                    color: colors.text.label, 
                                    padding: '6px',
                                    minHeight: '44px',
                                    transition: 'color 0.2s ease',
                                  }}
                                  className="hover:text-gray-900"
                                >
                                  Payout Breakdown
                                </AccordionTrigger>
                                <AccordionContent className="[&>div]:pb-0" style={{ padding: '0 6px 6px 6px' }}>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '10px' }}>
                                    {(() => {
                                      const { weeks } = getWeeklyPayouts(video, idx);
                                      const currentPayout = calculatePayout(video.views || 0);
                                      
                                      let cumulativeViews = 0;
                                      const weekData = weeks.slice(0, currentWeek).map((weekData) => {
                                        const weekViews = Math.round((weekData.payout / constants.payout.ratePerThousandViews) * 1000);
                                        const startViews = cumulativeViews;
                                        cumulativeViews += weekViews;
                                        return {
                                          week: weekData.week,
                                          payout: weekData.payout,
                                          views: weekViews,
                                          startViews,
                                          endViews: cumulativeViews,
                                        };
                                      });
                                      
                                      const alreadyPaid = weekData
                                        .filter(w => w.week < currentWeek)
                                        .reduce((sum, w) => sum + w.payout, 0);
                                      
                                      const currentWeekData = weekData.find(w => w.week === currentWeek);
                                      
                                      return (
                                        <>
                                          {weekData.map((week) => (
                                            <div key={week.week} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <span style={{ color: colors.text.muted }}>
                                                  Week {week.week}: {numberFormatter.format(week.startViews)} → {numberFormatter.format(week.endViews)} (+{numberFormatter.format(week.views)} views)
                                                </span>
                                                <span style={{ fontWeight: 500, color: colors.text.label }}>
                                                  = {formatCurrency(week.payout)}
                                                </span>
                                              </div>
                                            </div>
                                          ))}
                                          <div style={{ marginTop: '4px', paddingTop: '4px', borderTop: `1px solid ${colors.border.light}` }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                              <span style={{ color: colors.text.muted }}>
                                                Total Earned (so far):
                                              </span>
                                              <span style={{ fontWeight: 500, color: colors.text.label }}>
                                                {formatCurrency(currentPayout)}
                                              </span>
                                            </div>
                                            {alreadyPaid > 0 && (
                                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '3px' }}>
                                                <span style={{ color: colors.text.muted }}>
                                                  Already Paid (Weeks 1-{currentWeek - 1}):
                                                </span>
                                                <span style={{ fontWeight: 500, color: colors.text.label }}>
                                                  −{formatCurrency(alreadyPaid)}
                                                </span>
                                              </div>
                                            )}
                                          </div>
                                          {currentWeekData && (
                                            <div style={{ marginTop: '4px', paddingTop: '4px', borderTop: `1px solid ${colors.border.light}` }}>
                                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <span style={{ fontWeight: 600, color: colors.text.label }}>
                                                  Week {currentWeek} Pay:
                                                </span>
                                                <span style={{ fontWeight: 600, color: colors.text.label }}>
                                                  {formatCurrency(currentWeekData.payout)}
                                                </span>
                                              </div>
                                              <div style={{ fontSize: '9px', color: colors.text.muted, lineHeight: '1.4', marginTop: '3px' }}>
                                                ({numberFormatter.format(currentWeekData.startViews)} → {numberFormatter.format(views)} = +{numberFormatter.format(currentWeekData.views)} views)
                                              </div>
                                            </div>
                                          )}
                                        </>
                                      );
                                    })()}
                                  </div>
                                </AccordionContent>
                              </AccordionItem>
                            </Accordion>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </section>
            </div>
          </ScrollArea>
        </div>
      </SheetContent>
    </Sheet>
  );
}
