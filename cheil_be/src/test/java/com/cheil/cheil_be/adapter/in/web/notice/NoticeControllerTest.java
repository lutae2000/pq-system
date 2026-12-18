package com.cheil.cheil_be.adapter.in.web.notice;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cheil.cheil_be.application.notice.port.in.BusinessNotificationUseCase;
import com.cheil.cheil_be.application.notice.model.NoticeDashboard;
import com.cheil.cheil_be.application.notice.port.in.NoticeAdminUseCase;
import com.cheil.cheil_be.application.notice.port.in.NoticeAdminUseCase.NoticeListScope;
import com.cheil.cheil_be.domain.notice.NoticeCategory;
import com.cheil.cheil_be.common.security.MenuPermissionAction;
import com.cheil.cheil_be.common.security.MenuPermissionGuard;
import com.cheil.cheil_be.domain.notice.Notice;
import java.util.List;
import org.junit.jupiter.api.Test;

class NoticeControllerTest {
    @Test
    void checksMenuPermissionAndKeepsContractDetailLink() {
        var notices = mock(NoticeAdminUseCase.class);
        var permissions = mock(MenuPermissionGuard.class);
        var controller = new NoticeController(notices, permissions);
        String menuPath = "/work-overlap/contracts";
        String detailPath = menuPath + "?contractNo=C0000001";
        var notice = new Notice(true, "C0000001", "2026-12-21 12:00", "2026-12-07 12:00", "N1", false,
                "2026-12-07 12:00", "계약 변경", detailPath, BusinessNotificationUseCase.NOTICE_TYPE);
        when(notices.findDashboard(NoticeCategory.BUSINESS)).thenReturn(new NoticeDashboard(List.of(notice), 10_000L));
        when(notices.findById("N1")).thenReturn(notice);

        assertThat(controller.list(NoticeListScope.DASHBOARD, NoticeCategory.BUSINESS).getBody()).isEmpty();
        when(permissions.hasForPath(menuPath, MenuPermissionAction.READ)).thenReturn(true);

        var dashboard = controller.list(NoticeListScope.DASHBOARD, NoticeCategory.BUSINESS);
        assertThat(dashboard.getHeaders().getFirst("X-Notice-Refresh-After-Ms")).isEqualTo("10000");
        assertThat(dashboard.getBody()).singleElement()
                .extracting(NoticeController.NoticeResponse::targetPath).isEqualTo(detailPath);
        assertThat(controller.get("N1").getBody()).isNotNull();
        verify(permissions).requireForPath(menuPath, MenuPermissionAction.READ);
    }
}
