"use client";

import { Box, CircularProgress, Toolbar, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useReducer, useState, type ReactNode } from "react";

import { Sidebar } from "@/components/layout/Sidebar";
import { TabFrameOutlet } from "@/components/layout/TabFrameOutlet";
import { TopHeader, TOP_HEADER_HEIGHT } from "@/components/layout/TopHeader";
import { useIdleLogout } from "@/hooks/useIdleLogout";
import { ROUTE_GUARD_ENABLED, readAuthSession, redirectToLogin, type AuthSession } from "@/lib/auth/authSession";
import { useAuthSession } from "@/lib/auth/useAuthSession";
import { NoticeLayerDialog } from "@/modules/system/notices/NoticeLayerDialog";
import { NotificationCenterDialog } from "@/modules/system/notices/NotificationCenterDialog";
import { getNotificationPreferences } from "@/modules/system/notices/api";
import { useDashboardNotices } from "@/modules/system/notices/application/useNoticeQueries";
import type { NoticeRecord } from "@/modules/system/notices/notice.types";
import { findMenuPermissionByPath, getReadableMenuPermissions } from "@/shared/navigation/menuPermissionUtils";
import { useMounted } from "@/hooks/useMounted";
import { useLayoutStore } from "@/store/layoutStore";
import { BrandingFavicon } from "@/modules/system/branding/BrandingFavicon";

const drawerWidth = 280;
const noticeDismissKey = "system-notice-dismiss-date";
const noticeHiddenKey = "system-notice-read";
const noticeReadKey = "system-notice-viewed";
const notificationRetentionDays = 14;
const notificationRetentionMs = notificationRetentionDays * 24 * 60 * 60 * 1000;
const hasTargetPath = (notice: { targetPath?: string | null }) => Boolean(notice.targetPath?.trim());
const getNotificationMenuPath = (targetPath: string) => targetPath.split(/[?#]/, 1)[0];
const resolveNoticeTargetPath = (notice: { content: string; targetPath?: string | null }) => {
  const targetPath = notice.targetPath?.trim() ?? "";
  const menuPath = getNotificationMenuPath(targetPath);
  if (menuPath !== "/pq/g2b-bid-notice-candidates" || targetPath.includes("?bidNtceNo=")) {
    return targetPath;
  }
  const bidNtceNo = notice.content.match(/[A-Za-z][0-9]{2}[A-Za-z]{2}[0-9]{8,}/)?.[0];
  return bidNtceNo ? `${menuPath}?bidNtceNo=${encodeURIComponent(bidNtceNo)}` : targetPath;
};

const readStoredIds = (key: string) => {
  try {
    return new Set<string>(JSON.parse(window.localStorage.getItem(key) ?? "[]"));
  } catch {
    return new Set<string>();
  }
};

const isPublicPath = (pathname: string) => pathname === "/" || pathname === "/login" || pathname.startsWith("/login/");

const firstReadablePath = (session: AuthSession) =>
  getReadableMenuPermissions(session.permissions)
    .filter((permission) => permission.menuPath)
    .at(0)
    ?.menuPath ?? "/dashboard";

const canAccessPath = (pathname: string, session: AuthSession) => {
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    return true;
  }

  if (!session.permissions?.length) {
    return true;
  }

  return findMenuPermissionByPath(pathname, session.permissions)?.readYn === true;
};

const getSeoulDateKey = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Seoul",
    year: "numeric",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  return `${year}-${month}-${day}`;
};

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const mounted = useMounted();
  const isPublicRoute = isPublicPath(pathname);
  const isNotificationManagementRoute = pathname === "/system/notifications" || pathname.startsWith("/system/notifications/");
  const shouldLoadNotices = !isPublicRoute && !isNotificationManagementRoute;
  const isSidebarOpen = useLayoutStore((state) => state.isSidebarOpen);
  const toggleSidebar = useLayoutStore((state) => state.toggleSidebar);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [systemNoticeOpen, setSystemNoticeOpen] = useState(false);
  const [selectedSystemNotice, setSelectedSystemNotice] = useState<NoticeRecord | null>(null);
  const [notificationRetentionStart] = useState(() => Date.now() - notificationRetentionMs);
  const [readNoticeVersion, setReadNoticeVersion] = useState(0);
  const currentSession = useAuthSession();
  const [authState, dispatchAuthState] = useReducer(
    (_state: "checking" | "allowed" | "blocked", nextState: "checking" | "allowed" | "blocked") => nextState,
    ROUTE_GUARD_ENABLED && !isPublicRoute ? "checking" : "allowed",
  );
  const { businessNotices, systemNotices, noticesLoaded } = useDashboardNotices(
    shouldLoadNotices && authState === "allowed",
    currentSession,
  );
  const notificationPreferencesQuery = useQuery({
    queryKey: ["notification-preferences"],
    queryFn: getNotificationPreferences,
    enabled: shouldLoadNotices && authState === "allowed",
  });

  const notificationUserKey = currentSession?.employeeNo ?? currentSession?.userName ?? "anonymous";
  const readNoticeIds = useMemo(() => {
    void readNoticeVersion;
    return mounted
      ? readStoredIds(`${noticeReadKey}:${notificationUserKey}`)
      : new Set<string>();
  }, [mounted, notificationUserKey, readNoticeVersion]);
  const hiddenNoticeIds = useMemo(() => {
    void readNoticeVersion;
    return mounted
      ? readStoredIds(`${noticeHiddenKey}:${notificationUserKey}`)
      : new Set<string>();
  }, [mounted, notificationUserKey, readNoticeVersion]);
  const sessionEnabled = mounted && !isPublicRoute && authState === "allowed" && Boolean(currentSession);
  const { remainingMs } = useIdleLogout({
    enabled: mounted && !isPublicRoute,
    session: currentSession,
  });

  const effectiveDrawerWidth = isSidebarOpen ? drawerWidth : 0;

  const businessNotifications = useMemo(() => {
    if (!shouldLoadNotices) {
      return [];
    }

    const preferences = notificationPreferencesQuery.data ?? {};
    return (businessNotices ?? []).filter((notice) => {
      if (!notice.active || !hasTargetPath(notice) || preferences[getNotificationMenuPath(notice.targetPath!.trim())] !== true) {
        return false;
      }
      const publishedAt = new Date(notice.publishAt.replace(" ", "T")).getTime();
      return !Number.isNaN(publishedAt) && publishedAt >= notificationRetentionStart;
    });
  }, [businessNotices, notificationPreferencesQuery.data, notificationRetentionStart, shouldLoadNotices]);

  const notificationNotices = useMemo(() => [...businessNotifications, ...(systemNotices ?? [])], [businessNotifications, systemNotices]);
  const unreadNoticeIds = useMemo(
    () => notificationNotices
      .filter((notice) => !readNoticeIds.has(notice.id) && !hiddenNoticeIds.has(notice.id))
      .map((notice) => notice.id),
    [notificationNotices, readNoticeIds, hiddenNoticeIds],
  );

  const markNoticesRead = (noticeIds: readonly string[]) => {
    if (noticeIds.length === 0) return;

    const key = `${noticeReadKey}:${notificationUserKey}`;
    const current = readStoredIds(key);
    noticeIds.forEach((id) => current.add(id));
    window.localStorage.setItem(key, JSON.stringify([...current]));
    setReadNoticeVersion((version) => version + 1);
  };

  const hideNotice = (noticeId: string) => {
    const key = `${noticeHiddenKey}:${notificationUserKey}`;
    const current = readStoredIds(key);
    current.add(noticeId);
    window.localStorage.setItem(key, JSON.stringify([...current]));
    setReadNoticeVersion((version) => version + 1);
  };

  useEffect(() => {
    if (!noticesLoaded) {
      return;
    }

    const userKey = readAuthSession()?.employeeNo ?? readAuthSession()?.userName ?? "anonymous";
    const retentionStart = Date.now() - notificationRetentionMs;
    const activeNoticeIds = new Set(
      [...(businessNotices ?? []), ...(systemNotices ?? [])]
        .filter((notice) => new Date(notice.publishAt.replace(" ", "T")).getTime() >= retentionStart)
        .map((notice) => notice.id),
    );
    const activeSystemNoticeIds = new Set(
      (systemNotices ?? []).map((notice) => notice.id),
    );
    for (const storageKey of [noticeReadKey, noticeHiddenKey]) {
      const key = `${storageKey}:${userKey}`;
      const current = readStoredIds(key);
      const retainedIds = new Set([...current].filter((noticeId) =>
        activeNoticeIds.has(noticeId) || (storageKey === noticeReadKey && activeSystemNoticeIds.has(noticeId)),
      ));
      if (retainedIds.size !== current.size) {
        window.localStorage.setItem(key, JSON.stringify([...retainedIds]));
      }
    }
  }, [businessNotices, noticesLoaded, systemNotices]);

  useEffect(() => {
    if (!ROUTE_GUARD_ENABLED || isPublicRoute) {
      dispatchAuthState("allowed");
      return;
    }

    const session = readAuthSession();
    if (!session) {
      dispatchAuthState("blocked");
      if (!currentSession) {
        redirectToLogin("/login");
      }
      return;
    }

    if (!canAccessPath(pathname, session)) {
      dispatchAuthState("blocked");
      router.replace(firstReadablePath(session));
      return;
    }

    dispatchAuthState("allowed");
  }, [currentSession, isPublicRoute, pathname, router]);

  useEffect(() => {
    if (isPublicRoute || authState !== "allowed" || !shouldLoadNotices) {
      return;
    }

    if (!systemNotices?.length) {
      return;
    }

    const storedDate = window.localStorage.getItem(noticeDismissKey);
    if (storedDate === getSeoulDateKey()) {
      return;
    }

    const timer = window.setTimeout(() => {
      setSystemNoticeOpen(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [authState, isPublicRoute, shouldLoadNotices, systemNotices?.length]);

  const handleDismissToday = () => {
    window.localStorage.setItem(noticeDismissKey, getSeoulDateKey());
    setSystemNoticeOpen(false);
  };

  if (ROUTE_GUARD_ENABLED && !isPublicRoute && authState === "checking") {
    return (
      <Box
        sx={{
          alignItems: "center",
          display: "flex",
          justifyContent: "center",
          minHeight: "100vh",
          bgcolor: "background.default",
          color: "text.secondary",
          gap: 2,
        }}
      >
        <CircularProgress size={24} />
        <Typography variant="body2">페이지를 여는 중입니다.</Typography>
      </Box>
    );
  }

  if (isPublicRoute) {
    return (
      <>
        <BrandingFavicon />
        {children}
      </>
    );
  }

  if (ROUTE_GUARD_ENABLED && authState === "blocked") {
    return null;
  }

  return (
    <>
      <BrandingFavicon />
      <Box sx={{ bgcolor: "background.default", display: "flex", height: "100vh", overflow: "hidden" }}>
        {effectiveDrawerWidth > 0 ? <Sidebar drawerWidth={effectiveDrawerWidth} /> : null}
        <TopHeader
          drawerWidth={effectiveDrawerWidth}
          noticeCount={shouldLoadNotices ? unreadNoticeIds.length : 0}
          onNoticeClick={shouldLoadNotices ? () => setNotificationOpen(true) : undefined}
          onSidebarToggle={toggleSidebar}
          sidebarCollapsed={!isSidebarOpen}
          sessionRemainingMs={sessionEnabled ? remainingMs : undefined}
        />
        <Box
          component="main"
          sx={{
            display: "flex",
            flexDirection: "column",
            flexGrow: 1,
            height: "100vh",
            minWidth: 0,
            overflow: "hidden",
            p: 0,
            pt: 0,
          }}
        >
          <Toolbar sx={{ flexShrink: 0, height: TOP_HEADER_HEIGHT, minHeight: `${TOP_HEADER_HEIGHT}px !important` }} />
          <TabFrameOutlet>
            {children}
          </TabFrameOutlet>
        </Box>

      {shouldLoadNotices ? (
        <NotificationCenterDialog
          notices={notificationNotices}
          onClose={() => setNotificationOpen(false)}
          onMarkAllRead={() => markNoticesRead(unreadNoticeIds)}
          onNoticeDismiss={(notice) => hideNotice(notice.id)}
          onNoticeClick={(notice) => {
            markNoticesRead([notice.id]);
            if (systemNotices?.some(({ id }) => id === notice.id)) {
              setSelectedSystemNotice(notice);
              return;
            }
            setNotificationOpen(false);
            if (notice.targetPath) {
              router.push(resolveNoticeTargetPath(notice));
            }
          }}
          open={notificationOpen}
          readNoticeIds={readNoticeIds}
          retentionDays={notificationRetentionDays}
          unreadCount={unreadNoticeIds.length}
          hiddenNoticeIds={hiddenNoticeIds}
        />
      ) : null}
      {shouldLoadNotices && selectedSystemNotice ? (
        <NoticeLayerDialog
          notices={[selectedSystemNotice]}
          onClose={() => setSelectedSystemNotice(null)}
          onNoticeClick={(notice) => {
            setSelectedSystemNotice(null);
            setNotificationOpen(false);
            router.push(resolveNoticeTargetPath(notice));
          }}
          open
        />
      ) : null}
      {shouldLoadNotices ? (
        <NoticeLayerDialog
          notices={systemNotices ?? []}
          onClose={() => setSystemNoticeOpen(false)}
          onDismissToday={handleDismissToday}
          open={systemNoticeOpen}
          showTodayHideOption
        />
      ) : null}
      </Box>
    </>
  );
}
