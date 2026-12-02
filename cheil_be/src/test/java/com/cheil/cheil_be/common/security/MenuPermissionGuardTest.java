package com.cheil.cheil_be.common.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cheil.cheil_be.application.userauth.port.in.MenuPermissionQueryUseCase;
import com.cheil.cheil_be.application.userauth.port.in.MenuPermissionResult;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.server.ResponseStatusException;

class MenuPermissionGuardTest {
    private static final String MENU_PATH = "/code/submit-stat-clients";
    private final MenuPermissionQueryUseCase permissions = mock(MenuPermissionQueryUseCase.class);
    private final MenuPermissionGuard guard = new MenuPermissionGuard(permissions);
    private final MockHttpServletRequest request = new MockHttpServletRequest();

    @BeforeEach
    void setUp() {
        request.setAttribute("loginId", "reader");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
        when(permissions.findEffectivePermissions("reader")).thenReturn(List.of(
                new MenuPermissionResult("submit-stat-clients", "Submission clients", null, MENU_PATH,
                        "PAGE", 0, true, true, true, false, false, false),
                new MenuPermissionResult("other-menu", "Other menu", null, "/other",
                        "PAGE", 0, true, true, true, true, true, true)));
    }

    @AfterEach
    void tearDown() {
        RequestContextHolder.resetRequestAttributes();
    }

    @Test
    void authorizesReadAtRegisteredPathWithLocalMenuCode() {
        assertThatCode(() -> guard.requireForPath(MENU_PATH, MenuPermissionAction.READ))
                .doesNotThrowAnyException();
    }

    @Test
    void rejectsUpdateWithoutTheTargetMenuPermission() {
        request.addHeader(SecurityHeaders.LOGIN_ID, "admin");

        assertThatThrownBy(() -> guard.requireForPath(MENU_PATH, MenuPermissionAction.UPDATE))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode().value()).isEqualTo(403));
        verify(permissions, never()).findEffectivePermissions("admin");
    }
}
