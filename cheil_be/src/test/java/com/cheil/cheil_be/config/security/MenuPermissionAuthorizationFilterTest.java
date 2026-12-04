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
                    List.of(), List.of(), List.of("/pq/bid-notice/*", "/auth/users", "/auth/password", "/file-attachments")),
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

    @Test
    void letsAReaderDeleteContactsAndReachCommentDeletionButKeepsContractDeletionProtected() throws Exception {
        MenuPermissionQueryUseCase permissions = mock(MenuPermissionQueryUseCase.class);
        when(permissions.findEffectivePermissions("stleekm")).thenReturn(List.of(new MenuPermissionResult(
                "work-overlap-contracts", "계약 관리", null, "/work-overlap/contracts", "PAGE", 0,
                true, true, true, false, false, false)));
        var filter = new MenuPermissionAuthorizationFilter(permissions, PROPERTIES, new ObjectMapper(), Clock.systemUTC());
        var commentRequest = request("DELETE", "/api/work-overlap-contracts/ABC/team-comments/7");
        commentRequest.addHeader(SecurityHeaders.PROGRAM_CODE, "work-overlap-contracts");
        var contactRequest = request("DELETE", "/api/work-overlap-contracts/ABC/contacts/COMPANY/7");
        contactRequest.addHeader(SecurityHeaders.PROGRAM_CODE, "work-overlap-contracts");

        FilterChain comments = mock(FilterChain.class);
        var commentResponse = new MockHttpServletResponse();
        filter.doFilter(commentRequest, commentResponse, comments);
        verify(comments).doFilter(commentRequest, commentResponse);

        FilterChain contacts = mock(FilterChain.class);
        var contactResponse = new MockHttpServletResponse();
        filter.doFilter(contactRequest, contactResponse, contacts);
        verify(contacts).doFilter(contactRequest, contactResponse);

        var contractRequest = request("DELETE", "/api/work-overlap-contracts/ABC");
        contractRequest.addHeader(SecurityHeaders.PROGRAM_CODE, "work-overlap-contracts");
        FilterChain contracts = mock(FilterChain.class);
        var contractResponse = new MockHttpServletResponse();
        filter.doFilter(contractRequest, contractResponse, contracts);
        verifyNoInteractions(contracts);
        assertThat(contractResponse.getStatus()).isEqualTo(HttpStatus.FORBIDDEN.value());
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
