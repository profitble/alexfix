import type { Creator, DateRange } from "./types";
import { FUNCTIONS_URL, safeFetch } from "./api";
import { getFirstName, extractBaseProfileUrl, parseStartDate } from "./utils";
import { calculatePayout, calculatePostActivity, calculateStatusFromPostActivity, calculateStatusFromVideos } from "./calc";
import { parseCSVLine, validateCSVFile } from "./csv";
import { getTotalViews, generateTrendData } from "./helpers";
import { constants } from "./tokens";

interface MigrationCallbacks {
  onCreatorAdded: (creator: Creator) => Promise<void>;
  onProfilePictureSet: (id: string, url: string) => void;
  onImageLoaded: (id: string) => void;
  onProgress?: (message: string) => void;
}

interface CreatorToFetch {
  index: number;
  instagram_url: string;
  tiktok_url: string;
  start_date: string | null;
}

const BATCH_SIZE = constants.migration.batchSize;
const MAX_ATTEMPTS = constants.migration.maxAttempts;
const MAX_TIME_MS = constants.migration.maxTimeMs;
const BATCH_DELAY_MS = constants.migration.batchDelayMs;

export async function processMigration(
  file: File,
  dateRange: DateRange,
  callbacks: MigrationCallbacks
): Promise<{ success: boolean; processedCount: number; failedCount: number; totalAttempts: number }> {
  const validation = await validateCSVFile(file);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid CSV file');
  }

  const text = await file.text();
  const lines = text.split('\n').filter(line => line.trim().length > 0);

  if (lines.length === 0) {
    throw new Error('CSV file is empty');
  }

  const headers = parseCSVLine(lines[0]);
  const newCreators: Creator[] = [];
  const creatorsToFetch: CreatorToFetch[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    
    if (values.length === 0 || values.every(v => !v)) continue;

    const row: Record<string, string> = {};
    headers.forEach((header, index) => {
      row[header.toLowerCase()] = values[index] || '';
    });

    if (!row.instagram_url && !row.tiktok_url) {
      callbacks.onProgress?.(`Skipping creator ${row.name || 'Unknown'}: No social media links`);
      continue;
    }

    const creatorName = getFirstName(row.name || '');
    const newCreatorId = `csv-${Date.now()}-${i}`;
    const startDate = parseStartDate(row.created_at || '');
    let createdAt = row.created_at;
    if (!createdAt || !createdAt.includes('T')) {
      createdAt = new Date().toISOString();
    }
    const newCreator: Creator = {
      id: newCreatorId,
      name: creatorName,
      status: 'attention', // Default to attention instead of inactive
      postActivity: 0,
      totalViews: 0,
      peakViews: 0,
      viewsTrendData: [],
      instagramUrl: row.instagram_url ? extractBaseProfileUrl(row.instagram_url) : '',
      tiktokUrl: row.tiktok_url ? extractBaseProfileUrl(row.tiktok_url) : '',
      payout: calculatePayout(0),
      createdAt: createdAt,
      startDate: startDate || undefined,
    };

    newCreators.push(newCreator);
    
    creatorsToFetch.push({
      index: newCreators.length - 1,
      instagram_url: row.instagram_url || '',
      tiktok_url: row.tiktok_url || '',
      start_date: startDate,
    });
  }

  let failedCount = 0;
  let totalAttempts = 0;
  if (creatorsToFetch.length > 0) {
    const retryResult = await fetchCreatorsWithRetry(creatorsToFetch, newCreators, dateRange, callbacks);
    failedCount = retryResult.failedCount;
    totalAttempts = retryResult.totalAttempts;
  }

  return {
    success: failedCount === 0,
    processedCount: newCreators.length,
    failedCount,
    totalAttempts,
  };
}

async function fetchCreatorsWithRetry(
  creatorsToFetch: CreatorToFetch[],
  newCreators: Creator[],
  dateRange: DateRange,
  callbacks: MigrationCallbacks
): Promise<{ failedCount: number; totalAttempts: number }> {
  const startTime = Date.now();
  let failedCreators = [...creatorsToFetch];
  let attempt = 0;
  const successfullyProcessed = new Set<number>();

  callbacks.onProgress?.(`Starting migration: ${creatorsToFetch.length} creators to fetch`);

  while (failedCreators.length > 0 && attempt < MAX_ATTEMPTS && (Date.now() - startTime) < MAX_TIME_MS) {
    attempt++;
    callbacks.onProgress?.(`Migration attempt ${attempt}: Fetching ${failedCreators.length} creators`);

    try {
      const remainingFailed: CreatorToFetch[] = [];
      let hasRateLimit = false;

      for (let batchStart = 0; batchStart < failedCreators.length; batchStart += BATCH_SIZE) {
        const batch = failedCreators.slice(batchStart, batchStart + BATCH_SIZE);

        const fetchPromises = batch.map(async ({ index, instagram_url, tiktok_url, start_date }) => {
          try {
            if (!instagram_url && !tiktok_url) {
              return { index, data: null, instagram_url, tiktok_url };
            }

            const requestBody = {
              instagram_url: instagram_url || '', 
              tiktok_url: tiktok_url || '', 
              start_date: start_date || null 
            };

            const res = await safeFetch(`${FUNCTIONS_URL}/refresh-creator-data`, {
              method: 'POST',
              body: JSON.stringify(requestBody),
            });

            if (res.status === 429) {
              hasRateLimit = true;
              return { index, data: null, instagram_url, tiktok_url, rateLimited: true };
            }
            if (res.status === 503) {
              return { index, data: null, instagram_url, tiktok_url, rateLimited: true };
            }
            if (!res.ok) {
              return { index, data: null, instagram_url, tiktok_url };
            }
            const data = await res.json();
            return { index, data, instagram_url, tiktok_url };
          } catch {
            return { index, data: null, instagram_url, tiktok_url };
          }
        });

        const results = await Promise.all(fetchPromises);

        if (batchStart + BATCH_SIZE < failedCreators.length) {
          await new Promise(resolve => setTimeout(resolve, BATCH_DELAY_MS));
        }

        for (const result of results) {
          const { index, data, instagram_url, tiktok_url, rateLimited } = result;
          const creator = newCreators[index];
          let needsTiktokRetry = false;
          let needsInstagramRetry = false;
          let isComplete = false;

          if (!instagram_url && !tiktok_url) {
            isComplete = true;
          } else if (rateLimited) {
            if (tiktok_url) needsTiktokRetry = true;
            if (instagram_url) needsInstagramRetry = true;
          } else if (data?.results?.[0]) {
            const apiResult = data.results[0];

            if (tiktok_url && apiResult.tiktokStatus === 'FAILED') {
              needsTiktokRetry = true;
            }
            if (instagram_url && apiResult.instagramStatus === 'FAILED') {
              needsInstagramRetry = true;
            }

            if (apiResult.instagramStats?.profilePicUrl) {
              const picUrl = apiResult.instagramStats.profilePicUrl;
              creator.profilePictureUrl = picUrl;
              callbacks.onProfilePictureSet(creator.id, picUrl);
            } else if (apiResult.tiktokStats?.profilePicUrl) {
              const picUrl = apiResult.tiktokStats.profilePicUrl;
              creator.profilePictureUrl = picUrl;
              callbacks.onProfilePictureSet(creator.id, picUrl);
            }

            const totalViews = getTotalViews(apiResult);
            const allVideos = [
              ...(apiResult.tiktokStats?.videos || []),
              ...(apiResult.instagramStats?.videos || [])
            ];

              const peakViews = allVideos.reduce((max, video) => Math.max(max, video.views || 0), 0);
            const trendData = generateTrendData(allVideos);
              const { days, dayFlags } = calculatePostActivity(allVideos);

              creator.totalViews = totalViews;
              creator.peakViews = peakViews;
              creator.viewsTrendData = trendData;
              creator.payout = calculatePayout(totalViews);
              creator.videos = allVideos;
              creator.postActivity = days;
              creator.postActivityDays = dayFlags;
              creator.status = calculateStatusFromVideos(allVideos, creator.status); // Compute dynamically from videos, preserve trial

            if (!needsTiktokRetry && !needsInstagramRetry) {
              isComplete = true;
            }
          } else {
            if (tiktok_url) needsTiktokRetry = true;
            if (instagram_url) needsInstagramRetry = true;
          }

          if (isComplete) {
            successfullyProcessed.add(index);
            if (creator.profilePictureUrl) {
            callbacks.onImageLoaded(creator.id);
            }
            try {
              await callbacks.onCreatorAdded(creator);
            } catch {
              successfullyProcessed.delete(index);
              if (!remainingFailed.find(f => f.index === index)) {
                remainingFailed.push({
                  index,
                  instagram_url,
                  tiktok_url,
                  start_date: batch.find(c => c.index === index)?.start_date || null
                });
              }
            }
          }

          if (needsTiktokRetry || needsInstagramRetry) {
            if (!successfullyProcessed.has(index)) {
            const failedCreator = batch.find(c => c.index === index);
            remainingFailed.push({
              index,
              instagram_url,
              tiktok_url,
              start_date: failedCreator?.start_date || null
            });
          }
          }
        }
      }

      failedCreators = remainingFailed;

      if (failedCreators.length > 0) {
        const baseDelay = hasRateLimit ? constants.migration.rateLimitDelayMs : constants.migration.baseDelayMs;
        const calculatedDelay = baseDelay * Math.pow(2, attempt - 1);
        const delay = Math.min(calculatedDelay, constants.migration.maxDelayMs);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    } catch {
      const calculatedDelay = constants.migration.baseDelayMs * Math.pow(2, attempt - 1);
      const delay = Math.min(calculatedDelay, constants.migration.maxDelayMs);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  const totalTime = Math.floor((Date.now() - startTime) / 1000);
  if (failedCreators.length > 0) {
    callbacks.onProgress?.(`Migration stopped: ${failedCreators.length} creators still failed after ${attempt} attempts (${totalTime}s total)`);
  } else {
    callbacks.onProgress?.(`Migration complete: All ${creatorsToFetch.length} creators processed successfully (${totalTime}s total)`);
  }

  return {
    failedCount: failedCreators.length,
    totalAttempts: attempt,
  };
}

