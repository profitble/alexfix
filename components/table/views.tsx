import { memo } from "react";
import { Text } from "frosted-ui";
import { AreaChart, Area, ResponsiveContainer } from "recharts";
import { colors } from "@/lib/tokens";
import type { Creator } from "@/lib/types";

interface ViewsProps {
  creator: Creator;
  filteredViews: number;
}

export const Views = memo(function Views({ creator, filteredViews }: ViewsProps) {
  if (filteredViews === 0) {
    return (
      <Text size="2" style={{ color: colors.text.muted }}>
        —
      </Text>
    );
  }
  
  return (
    <div className="flex flex-col gap-1 items-center" style={{ width: 80 }}>
      <div className="w-[80px] h-[32px]" style={{ minWidth: 0, minHeight: 0 }}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
          <AreaChart data={creator.viewsTrendData} margin={{ top: 2, right: 0, left: 0, bottom: 2 }}>
            <defs>
              <linearGradient id={`gradient-${creator.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={colors.brand.red} stopOpacity={0.3} />
                <stop offset="100%" stopColor={colors.brand.red} stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <Area
              type="monotone"
              dataKey="value"
              stroke={colors.brand.red}
              strokeWidth={1.5}
              fill={`url(#gradient-${creator.id})`}
              isAnimationActive={false}
              dot={false}
              activeDot={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <Text size="1" style={{ color: colors.text.black, fontSize: '11px' }} className="whitespace-nowrap">
        {filteredViews.toLocaleString()} views
      </Text>
    </div>
  );
});

