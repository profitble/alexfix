import { memo } from "react";
import { Text } from "frosted-ui";
import { colors } from "@/lib/tokens";

interface PostActivityProps {
  activity: number;
  dayFlags?: boolean[];
}

export const PostActivity = memo(function PostActivity({ activity, dayFlags }: PostActivityProps) {
  const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const squares = [];
  for (let i = 0; i < 7; i++) {
    const isActive = dayFlags ? dayFlags[i] : i < activity;
    squares.push(
      <div key={i} className="flex flex-col items-center gap-0.5">
        <div
          className="w-4 h-4 rounded"
          style={{
            backgroundColor: isActive ? colors.brand.green : colors.brand.red,
          }}
        />
        <Text size="1" style={{ color: colors.text.muted }} className="text-xs">
          {dayLabels[i]}
        </Text>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1.5">
      {squares}
    </div>
  );
});

