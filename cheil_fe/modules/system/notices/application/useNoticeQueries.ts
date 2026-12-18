"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { AuthSession } from "@/lib/auth/authSession";
import { listNoticesAdmin, listNoticesDashboard, readNoticeEvents } from "@/modules/system/notices/api";
import { noticeQueryKeys } from "@/modules/system/notices/application/queryKeys";
import type { NoticeCategory } from "@/modules/system/notices/notice.types";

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
  const system = useDashboardNoticeList("SY", loginId, canLoad);
  const business = useDashboardNoticeList("BUSINESS", loginId, canLoad);

  useEffect(() => {
    if (!canLoad) return;

    let stopped = false;
    let connection: AbortController;
    let retryTimer: number;
    let watchdog: number;
    let refreshTimer: number | undefined;
    let retryDelay = 1_000;
    const pendingTypes = new Set<NoticeCategory>();

    const connect = async () => {
      connection = new AbortController();
      const resetWatchdog = () => {
        window.clearTimeout(watchdog);
        watchdog = window.setTimeout(() => connection.abort(), heartbeatTimeoutMs);
      };
      resetWatchdog();

      try {
        await readNoticeEvents(connection.signal, resetWatchdog, (type) => {
          if (stopped) return;
          retryDelay = 1_000;
          if (type) {
            pendingTypes.add(type);
          } else {
            pendingTypes.add("SY");
            pendingTypes.add("BUSINESS");
          }
          // 연속 신호를 한 번으로 합치고 여러 탭의 재조회 시점을 분산한다.
          if (refreshTimer === undefined) {
            refreshTimer = window.setTimeout(() => {
              refreshTimer = undefined;
              for (const pendingType of pendingTypes) {
                void queryClient.invalidateQueries({ queryKey: noticeQueryKeys.dashboard(pendingType, loginId) });
              }
              pendingTypes.clear();
            }, 150 + Math.random() * 450);
          }
        });
      } catch {
        // 서버나 프록시가 스트림을 끊으면 아래에서 연결을 다시 연다.
      } finally {
        window.clearTimeout(watchdog);
      }

      if (!stopped) {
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

  return {
    systemNotices: canLoad ? system.data?.notices : undefined,
    businessNotices: canLoad ? business.data?.notices : undefined,
    noticesLoaded: canLoad && system.isSuccess && business.isSuccess,
  };
}

function useDashboardNoticeList(type: NoticeCategory, loginId: string | undefined, enabled: boolean) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: noticeQueryKeys.dashboard(type, loginId),
    queryFn: ({ signal }) => listNoticesDashboard(type, signal),
    enabled,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });
  const refreshAfterMillis = query.data?.refreshAfterMillis;
  const { dataUpdatedAt } = query;
  useEffect(() => {
    if (!enabled || !refreshAfterMillis || refreshAfterMillis < 0) return;

    const refreshAt = dataUpdatedAt + refreshAfterMillis;
    let timer: number;
    const refreshAtBoundary = () => {
      const remaining = refreshAt - Date.now();
      if (remaining <= 0) {
        void queryClient.invalidateQueries({ queryKey: noticeQueryKeys.dashboard(type, loginId) });
      } else {
        // 브라우저 타이머 범위를 넘는 예약은 조회 없이 타이머만 다시 설정한다.
        timer = window.setTimeout(refreshAtBoundary, Math.min(remaining, maxTimerDelayMs));
      }
    };
    refreshAtBoundary();
    return () => window.clearTimeout(timer);
  }, [dataUpdatedAt, enabled, loginId, queryClient, refreshAfterMillis, type]);

  return query;
}
