import { apiClient } from "@/lib/http/apiClient";
import { apiRequest } from "@/lib/http/apiRequest";
import { localDateTimeText } from "@/modules/common/formatters";

import type { NoticeCategory, NoticeRecord } from "./notice.types";

export type NotificationPreferenceOption = {
  notificationCode: string;
  notificationName: string;
  description: string | null;
  menuPath: string;
  receiveYn: boolean;
};

export async function getNotificationPreferences(): Promise<Record<string, boolean>> {
  return apiRequest(apiClient.get<Record<string, boolean>>("/system/notification-preferences"), "알림 설정을 불러오지 못했습니다.");
}

export async function listNotificationPreferenceOptions(): Promise<NotificationPreferenceOption[]> {
  return apiRequest(apiClient.get<NotificationPreferenceOption[]>("/system/notification-preferences/options"), "알림 설정 목록을 불러오지 못했습니다.");
}

export async function saveNotificationPreference(menuPath: string, receiveYn: boolean): Promise<void> {
  await apiRequest(apiClient.put("/system/notification-preferences", { menuPath, receiveYn }), "알림 설정을 저장하지 못했습니다.");
}

export async function createBusinessNotice(params: { title: string; content: string; targetPath: string }): Promise<NoticeRecord> {
  const now = new Date();
  const end = new Date(now);
  end.setFullYear(end.getFullYear() + 1);
  return createNotice({
    active: true,
    content: params.content,
    exposureEndAt: localDateTimeText(end),
    exposureStartAt: localDateTimeText(now),
    id: "",
    important: false,
    publishAt: localDateTimeText(now),
    targetPath: params.targetPath,
    title: params.title,
    type: "BUSINESS",
  });
}


export async function listNoticesAdmin(): Promise<NoticeRecord[]> {
  return apiRequest(apiClient.get("/system/notices?scope=ADMIN"), "공지사항 목록을 불러오지 못했습니다.");
}

export async function listNoticesDashboard(type: NoticeCategory, signal: AbortSignal) {
  const response = apiClient.get<NoticeRecord[]>("/system/notices", { params: { scope: "DASHBOARD", type }, signal });
  return apiRequest(response.then(({ data, headers }) => ({
    data: {
      notices: data.filter((notice) => {
        const code = notice.type?.trim().toUpperCase();
        return (!code || code === "SY" || code === "SYSTEM" ? "SY" : "BUSINESS") === type;
      }),
      refreshAfterMillis: Number(headers["x-notice-refresh-after-ms"] ?? 0),
    },
  })), "공지사항 목록을 불러오지 못했습니다.");
}

export async function readNoticeEvents(signal: AbortSignal, onActivity: () => void, onChange: (type?: NoticeCategory) => void) {
  const response = await apiClient.get<ReadableStream<Uint8Array>>("/system/notices/events", {
    adapter: "fetch",
    headers: { Accept: "text/event-stream" },
    responseType: "stream",
    signal,
    timeout: 0,
  });
  if (!String(response.headers["content-type"]).startsWith("text/event-stream")) {
    await response.data.cancel();
    throw new Error("알림 스트림 응답 형식이 올바르지 않습니다.");
  }

  const reader = response.data.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  try {
    while (!signal.aborted) {
      const { value, done } = await reader.read();
      if (done) return;
      onActivity();
      // 한 이벤트가 여러 네트워크 청크로 나뉠 수 있어 미완성 이벤트는 남겨 둔다.
      const frames = (pending + decoder.decode(value, { stream: true })).split(/\r?\n\r?\n/);
      pending = frames.pop() ?? "";
      for (const frame of frames) {
        if (/^event: ?ready\r?$/m.test(frame)) {
          onChange();
        } else if (/^event: ?notices-changed\r?$/m.test(frame)) {
          const type = /^data: ?(SY|BUSINESS)\r?$/m.exec(frame)?.[1];
          onChange(type === "SY" || type === "BUSINESS" ? type : undefined);
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export async function getNotice(noticeId: string): Promise<NoticeRecord> {
  return apiRequest(apiClient.get(`/system/notices/${encodeURIComponent(noticeId)}`), "공지사항을 불러오지 못했습니다.");
}

export async function createNotice(request: NoticeRecord): Promise<NoticeRecord> {
  return apiRequest(apiClient.post("/system/notices", request), "공지사항을 저장하지 못했습니다.");
}

export async function updateNotice(noticeId: string, request: NoticeRecord): Promise<NoticeRecord> {
  return apiRequest(apiClient.put(`/system/notices/${encodeURIComponent(noticeId)}`, request), "공지사항을 저장하지 못했습니다.");
}

export async function deleteNotice(noticeId: string): Promise<void> {
  await apiRequest(apiClient.delete(`/system/notices/${encodeURIComponent(noticeId)}`), "공지사항을 삭제하지 못했습니다.");
}
