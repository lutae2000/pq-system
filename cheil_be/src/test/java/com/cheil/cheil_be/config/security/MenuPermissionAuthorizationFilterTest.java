package com.cheil.cheil_be.config.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.Map;

import jakarta.servlet.FilterChain;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import com.cheil.cheil_be.application.userauth.port.in.MenuPermissionQueryUseCase;
import com.cheil.cheil_be.application.userauth.port.in.MenuPermissionResult;
import com.cheil.cheil_be.common.security.SecurityHeaders;
import tools.jackson.databind.ObjectMapper;

class MenuPermissionAuthorizationFilterTest {

    private static final AppSecurityProperties PROPERTIES = new AppSecurityProperties(
            new AppSecurityProperties.Token("test", "0123456789abcdef0123456789abcdef", Duration.ofHours(1)),
            null,
            Map.of(),
            new AppSecurityProperties.Filter(
                    List.of(), List.of(), List.of("/pq/bid-notice/*", "/auth/users", "/auth/password", "/file-attachments"),
                    List.of("/work-overlap-contracts/*/team-comments/*", "/work-overlap-contracts/*/contacts/*/*")),
            null);

    @Test
    void allowsAuthenticatedReadForDashboardBidNoticeDetail() throws Exception {
        MenuPermissionQueryUseCase permissions = mock(MenuPermissionQueryUseCase.class);
        FilterChain chain = mock(FilterChain.class);
        var filter = new MenuPermissionAuthorizationFilter(permissions, PROPERTIES, new ObjectMapper(), Clock.systemUTC());
        var request = request("GET", "/api/pq/bid-notice/20261072");
        var response = new MockHttpServletResponse();

        filter.doFilter(request, response, chain);

        verify(chain).doFilter(request, response);
        verifyNoInteractions(permissions);
    }

    @Test
    void allowsAuthenticatedReadForUserReferenceList() throws Exception {
        FilterChain chain = mock(FilterChain.class);
        var request = request("GET", "/api/auth/users");
        var response = new MockHttpServletResponse();

        filter().doFilter(request, response, chain);

        verify(chain).doFilter(request, response);
        assertThat(response.getStatus()).isEqualTo(HttpStatus.OK.value());
    }

    @Test
    void allowsAuthenticatedReadForFileAttachments() throws Exception {
        FilterChain chain = mock(FilterChain.class);
        var request = request("GET", "/api/file-attachments");
        request.setParameter("ownerId", "20261072");
        request.setParameter("ownerType", "BID_NOTICE");
        var response = new MockHttpServletResponse();

        filter().doFilter(request, response, chain);

        verify(chain).doFilter(request, response);
        assertThat(response.getStatus()).isEqualTo(HttpStatus.OK.value());
    }

    @Test
    void allowsAuthenticatedPasswordChangeWithoutMenuPermission() throws Exception {
        MenuPermissionQueryUseCase permissions = mock(MenuPermissionQueryUseCase.class);
        FilterChain chain = mock(FilterChain.class);
        var request = request("PATCH", "/api/auth/password");
        var response = new MockHttpServletResponse();

        new MenuPermissionAuthorizationFilter(permissions, PROPERTIES, new ObjectMapper(), Clock.systemUTC())
                .doFilter(request, response, chain);

        verify(chain).doFilter(request, response);
        verifyNoInteractions(permissions);
        assertThat(response.getStatus()).isEqualTo(HttpStatus.OK.value());
    }

    @Test
    void stillRequiresMenuPermissionForBidNoticeMutation() throws Exception {
        MenuPermissionQueryUseCase permissions = mock(MenuPermissionQueryUseCase.class);
        FilterChain chain = mock(FilterChain.class);
        var request = request("POST", "/api/pq/bid-notice/20261072");
        var response = new MockHttpServletResponse();

        new MenuPermissionAuthorizationFilter(permissions, PROPERTIES, new ObjectMapper(), Clock.systemUTC())
                .doFilter(request, response, chain);

        assertThat(response.getStatus()).isEqualTo(HttpStatus.FORBIDDEN.value());
        verifyNoInteractions(chain);
    }

    @ParameterizedTest
    @CsvSource({
            "/api/pq/participating-engineers/candidates/search, true",
            "/api/pq/participating-engineers/candidates/search, false",
            "/pq/engineer-performance-docs/project-histories/search, true",
            "/pq/engineer-performance-docs/project-histories/search, false"
    })
    void authorizesPostSearchByReadPermission(String uri, boolean canRead) throws Exception {
        MenuPermissionQueryUseCase permissions = mock(MenuPermissionQueryUseCase.class);
        when(permissions.findEffectivePermissions("stleekm")).thenReturn(List.of(new MenuPermissionResult(
                "pq", "PQ", null, "/pq", "PAGE", 0,
                true, true, canRead, !canRead, false, false)));
        var filter = new MenuPermissionAuthorizationFilter(permissions, PROPERTIES, new ObjectMapper(), Clock.systemUTC());
        var request = request("POST", uri);
        request.addHeader(SecurityHeaders.PROGRAM_CODE, "pq");
        var response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        if (canRead) {
            verify(chain).doFilter(request, response);
        } else {
            verifyNoInteractions(chain);
            assertThat(response.getStatus()).isEqualTo(HttpStatus.FORBIDDEN.value());
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "/api/work-overlap-contracts/ABC/team-comments/7",
            "/work-overlap-contracts/ABC/contacts/COMPANY/7"
    })
    void skipsMenuPermissionLookupForControllerAuthorizedDeletes(String uri) throws Exception {
        MenuPermissionQueryUseCase permissions = mock(MenuPermissionQueryUseCase.class);
        var filter = new MenuPermissionAuthorizationFilter(permissions, PROPERTIES, new ObjectMapper(), Clock.systemUTC());
        var request = request("DELETE", uri);
        request.addHeader(SecurityHeaders.PROGRAM_CODE, "work-overlap-contracts");
        var response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        verify(chain).doFilter(request, response);
        verifyNoInteractions(permissions);
    }

    @ParameterizedTest
    @CsvSource({
            "DELETE, /api/work-overlap-contracts/ABC",
            "PUT, /api/work-overlap-contracts/ABC/team-comments/7"
    })
    void stillChecksMenuPermissionForOtherContractRequests(String method, String uri) throws Exception {
        MenuPermissionQueryUseCase permissions = mock(MenuPermissionQueryUseCase.class);
        when(permissions.findEffectivePermissions("stleekm")).thenReturn(List.of(new MenuPermissionResult(
                "work-overlap-contracts", "계약 관리", null, "/work-overlap/contracts", "PAGE", 0,
                true, true, true, false, false, false)));
        var filter = new MenuPermissionAuthorizationFilter(permissions, PROPERTIES, new ObjectMapper(), Clock.systemUTC());
        var request = request(method, uri);
        request.addHeader(SecurityHeaders.PROGRAM_CODE, "work-overlap-contracts");
        var response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        assertThat(response.getStatus()).isEqualTo(HttpStatus.FORBIDDEN.value());
        verify(permissions).findEffectivePermissions("stleekm");
        verifyNoInteractions(chain);
    }

    private static MenuPermissionAuthorizationFilter filter() {
        return new MenuPermissionAuthorizationFilter(
                mock(MenuPermissionQueryUseCase.class), PROPERTIES, new ObjectMapper(), Clock.systemUTC());
    }

    private static MockHttpServletRequest request(String method, String uri) {
        var request = new MockHttpServletRequest(method, uri);
        request.setAttribute("loginId", "stleekm");
        return request;
    }
}
