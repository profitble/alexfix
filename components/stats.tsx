"use client";

import { memo } from "react";
import { Card, Text } from "frosted-ui";
import { UserRound, FilePlay, TrendingUp, Heart } from "lucide-react";

interface StatsProps {
  creatorsThisWeek: number;
  postsThisWeek: number;
  totalViews: number;
  likesBottedToday?: number;
}

export const Stats = memo(function Stats({ creatorsThisWeek, postsThisWeek, totalViews, likesBottedToday }: StatsProps) {
  const stats = [
    {
      icon: UserRound,
      label: "Week's Creators",
      value: creatorsThisWeek,
    },
    {
      icon: FilePlay,
      label: "Week's Posts",
      value: postsThisWeek,
    },
    {
      icon: TrendingUp,
      label: "Week's Views",
      value: totalViews.toLocaleString('en-US'),
    },
  ];

  if (likesBottedToday !== undefined) {
    stats.push({
      icon: Heart,
      label: "Likes Botted Today",
      value: likesBottedToday,
    });
  }

  return (
    <Card className="p-0 mb-6 pb-1 [&>*]:p-2 rounded-2xl border border-border bg-surface shadow-md">
      <div className="flex divide-x divide-border">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <div key={index} className="flex-1 p-1">
              <div className="flex flex-col">
                <div className="flex items-center gap-1">
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center">
                    <Icon className="text-gray-9" size={16} />
                  </div>
                  <Text size="2" className="text-gray-11">
                    {stat.label}
                  </Text>
                </div>
                <Text size="5" weight="bold" className="px-3" style={{ color: '#000000' }}>
                  {stat.value}
                </Text>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
});

