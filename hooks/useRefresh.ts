import { useState, useEffect, useCallback, useMemo } from 'react';

interface TimeUntilRefresh {
  hours: number;
  minutes: number;
  localTime: string;
}

interface UseRefreshOptions {
  refreshHour?: number;
  refreshMinute?: number;
  updateInterval?: number;
}

interface UseRefreshReturn {
  isRefreshing: boolean;
  setIsRefreshing: (value: boolean) => void;
  timeUntilRefresh: TimeUntilRefresh;
  nextRefreshTime: Date;
  getNextRefreshTime: () => Date;
}

export function useRefresh(options: UseRefreshOptions = {}): UseRefreshReturn {
  const {
    refreshHour = 0,
    refreshMinute = 0,
    updateInterval = 60000,
  } = options;

  const [isRefreshing, setIsRefreshing] = useState(false);

  const getNextRefreshTime = useCallback(() => {
    const now = new Date();
    const nextRefresh = new Date(now);
    
    nextRefresh.setHours(refreshHour, refreshMinute, 0, 0);
    
    if (nextRefresh.getTime() <= now.getTime()) {
      nextRefresh.setDate(nextRefresh.getDate() + 1);
    }
    
    return nextRefresh;
  }, [refreshHour, refreshMinute]);

  const nextRefreshTime = useMemo(() => getNextRefreshTime(), [getNextRefreshTime]);

  const calculateTimeUntilRefresh = useCallback((): TimeUntilRefresh => {
    const nextRefresh = getNextRefreshTime();
    const msUntilRefresh = nextRefresh.getTime() - Date.now();
    
    const hours = Math.floor(msUntilRefresh / (1000 * 60 * 60));
    const minutes = Math.floor((msUntilRefresh % (1000 * 60 * 60)) / (1000 * 60));
    
    const localTime = nextRefresh.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZoneName: 'short',
    });
    
    return { hours, minutes, localTime };
  }, [getNextRefreshTime]);

  const [timeUntilRefresh, setTimeUntilRefresh] = useState<TimeUntilRefresh>(() =>
    calculateTimeUntilRefresh()
  );

  useEffect(() => {
    const updateCountdown = () => {
      setTimeUntilRefresh(calculateTimeUntilRefresh());
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, updateInterval);

    return () => clearInterval(interval);
  }, [calculateTimeUntilRefresh, updateInterval]);

  return {
    isRefreshing,
    setIsRefreshing,
    timeUntilRefresh,
    nextRefreshTime,
    getNextRefreshTime,
  };
}

