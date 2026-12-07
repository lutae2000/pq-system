package com.cheil.cheil_be.adapter.in.web.bidnotice;

import com.cheil.cheil_be.application.bidnotice.model.SubmissionStatClient;
import com.cheil.cheil_be.application.bidnotice.model.SubmissionStatClientSearch;
import com.cheil.cheil_be.application.bidnotice.port.in.SubmissionStatClientUseCase;
import com.cheil.cheil_be.common.paging.PageRequests;
import com.cheil.cheil_be.common.security.MenuPermissionAction;
import com.cheil.cheil_be.common.security.MenuPermissionGuard;
import com.cheil.cheil_be.common.web.PageResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/pq/submit-stat-clients")
@RequiredArgsConstructor
public class SubmissionStatClientController {
    private static final String MENU_PATH = "/code/submit-stat-clients";

    private final SubmissionStatClientUseCase useCase;
    private final MenuPermissionGuard menuPermissionGuard;

    @GetMapping
    public PageResponse<ClientResponse> list(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Boolean enabled,
            Pageable pageable
    ) {
        menuPermissionGuard.requireForPath(MENU_PATH, MenuPermissionAction.READ);
        return PageResponse.from(useCase.findAll(new SubmissionStatClientSearch(keyword, enabled), PageRequests.of(pageable)),
                ClientResponse::from);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public void create(@Valid @RequestBody ClientRequest request) {
        menuPermissionGuard.requireForPath(MENU_PATH, MenuPermissionAction.CREATE);
        useCase.create(request.toModel());
    }

    @PutMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void update(@Valid @RequestBody ClientRequest request) {
        menuPermissionGuard.requireForPath(MENU_PATH, MenuPermissionAction.UPDATE);
        useCase.update(request.toModel());
    }

    public record ClientRequest(
            @NotBlank @Size(max = SubmissionStatClient.CODE_MAX_LENGTH) String code,
            @NotBlank @Size(max = SubmissionStatClient.NAME_MAX_LENGTH) String clientName,
            @NotNull @PositiveOrZero Integer sortOrder,
            @NotNull Boolean enabled
    ) {
        SubmissionStatClient toModel() {
            return new SubmissionStatClient(code, clientName, sortOrder, enabled);
        }
    }

    public record ClientResponse(String code, String clientName, int sortOrder, boolean enabled,
                                 java.time.Instant createdAt, String createdId,
                                 java.time.Instant lastChangedAt, String lastChangedId) {
        static ClientResponse from(SubmissionStatClient client) {
            return new ClientResponse(client.code(), client.clientName(), client.sortOrder(), client.enabled(),
                    client.createdAt(), client.createdId(), client.lastChangedAt(), client.lastChangedId());
        }
    }
}
