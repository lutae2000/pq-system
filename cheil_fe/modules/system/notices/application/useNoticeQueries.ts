"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { AuthSession } from "@/lib/auth/authSession";
import { listNoticesAdmin, listNoticesDashboard, readNoticeEvents } from "@/modules/system/notices/api";
import { noticeQueryKeys } from "@/modules/system/notices/application/queryKeys";

export function useNoticeQueries({ enabled }: { enabled: boolean }) {
  const noticesQuery = useQuery({
    queryKey: noticeQueryKeys.list(),
    queryFn: listNoticesAdmin,
    enabled,
    placeholderData: keepPreviousData,
  });

  return { noticesQuery };
}

const heartbeatTimeoutMs = 45_000;
const maxRetryDelayMs = 60_000;
const maxTimerDelayMs = 2_147_483_647;

export function useDashboardNotices(enabled: boolean, session: AuthSession | null) {
  const loginId = session?.loginId;
  const accessToken = session?.accessToken;
  const canLoad = enabled && Boolean(accessToken);
  const queryClient = useQueryClient();
  const [streamFailed, setStreamFailed] = useState(false);
  const query = useQuery({
    queryKey: noticeQueryKeys.dashboard(loginId),
    queryFn: ({ signal }) => listNoticesDashboard(signal),
    enabled: canLoad,
    refetchOnWindowFocus: false,
    refetchInterval: streamFailed ? maxRetryDelayMs : false,
  });

  useEffect(() => {
    if (!canLoad) return;

    let stopped = false;
    let connection: AbortController;
    let retryTimer: number;
    let watchdog: number;
    let refreshTimer: number | undefined;
    let retryDelay = 1_000;

    const connect = async () => {
      connection = new AbortController();
      const resetWatchdog = () => {
        window.clearTimeout(watchdog);
        watchdog = window.setTimeout(() => connection.abort(), heartbeatTimeoutMs);
      };
      resetWatchdog();

      try {
        await readNoticeEvents(connection.signal, resetWatchdog, () => {
          if (stopped) return;
          retryDelay = 1_000;
          setStreamFailed(false);
          // 연속 신호를 한 번으로 합치고 여러 탭의 재조회 시점을 분산한다.
          if (refreshTimer === undefined) {
            refreshTimer = window.setTimeout(() => {
              refreshTimer = undefined;
              void queryClient.invalidateQueries({ queryKey: noticeQueryKeys.dashboard(loginId) });
            }, 150 + Math.random() * 450);
          }
        });
      } catch {
        // 서버나 프록시가 스트림을 끊으면 아래에서 연결을 다시 연다.
      } finally {
        window.clearTimeout(watchdog);
      }

      if (!stopped) {
        setStreamFailed(true);
        retryTimer = window.setTimeout(() => void connect(), retryDelay * (0.5 + Math.random() * 0.5));
        retryDelay = Math.min(retryDelay * 2, maxRetryDelayMs);
      }
    };

    void connect();
    return () => {
      stopped = true;
      connection.abort();
      window.clearTimeout(retryTimer);
      window.clearTimeout(watchdog);
      window.clearTimeout(refreshTimer);
    };
  }, [accessToken, canLoad, loginId, queryClient]);

  const refreshAfterMillis = query.data?.refreshAfterMillis;
  const { dataUpdatedAt } = query;
  useEffect(() => {
    if (!canLoad || !refreshAfterMillis || refreshAfterMillis < 0) return;

    const refreshAt = dataUpdatedAt + refreshAfterMillis;
    let timer: number;
    const refreshAtBoundary = () => {
      const remaining = refreshAt - Date.now();
      if (remaining <= 0) {
        void queryClient.invalidateQueries({ queryKey: noticeQueryKeys.dashboard(loginId) });
      } else {
        // 브라우저 타이머 범위를 넘는 예약은 조회 없이 타이머만 다시 설정한다.
        timer = window.setTimeout(refreshAtBoundary, Math.min(remaining, maxTimerDelayMs));
      }
    };
    refreshAtBoundary();
    return () => window.clearTimeout(timer);
  }, [canLoad, dataUpdatedAt, loginId, queryClient, refreshAfterMillis]);

  return { notices: canLoad ? query.data?.notices : undefined, noticesLoaded: canLoad && query.isSuccess };
}
