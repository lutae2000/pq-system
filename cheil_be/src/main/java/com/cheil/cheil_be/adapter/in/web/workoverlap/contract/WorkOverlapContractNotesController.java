package com.cheil.cheil_be.adapter.in.web.workoverlap.contract;

import java.time.Instant;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContact;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapTeamComment;
import com.cheil.cheil_be.application.workoverlap.contract.port.in.WorkOverlapContractNotesUseCase;
import com.cheil.cheil_be.common.paging.PageRequests;
import com.cheil.cheil_be.common.security.MenuPermissionGuard;
import com.cheil.cheil_be.common.security.MenuPermissionAction;
import com.cheil.cheil_be.common.web.PageResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/work-overlap-contracts/{contractNo}")
public class WorkOverlapContractNotesController {
    private static final String MENU_PATH = "/work-overlap/contracts";

    private final WorkOverlapContractNotesUseCase useCase;
    private final MenuPermissionGuard permissions;

    @GetMapping("/contacts/{group}")
    public ResponseEntity<PageResponse<ContactResponse>> listContacts(@PathVariable String contractNo,
                                                                       @PathVariable WorkOverlapContact.Group group,
                                                                       @PageableDefault(size = 5) Pageable pageable) {
        permissions.requireForPath(MENU_PATH, MenuPermissionAction.READ);
        var result = useCase.listContacts(contractNo, group, PageRequests.of(pageable)).map(ContactResponse::from);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(PageResponse.from(result));
    }

    @PostMapping("/contacts/{group}")
    public ResponseEntity<ContactResponse> createContact(@PathVariable String contractNo,
                                                          @PathVariable WorkOverlapContact.Group group, @Valid @RequestBody ContactRequest request) {
        permissions.requireForPath(MENU_PATH, MenuPermissionAction.CREATE);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ContactResponse.from(useCase.createContact(contractNo, group, request.toInput())));
    }

    @PutMapping("/contacts/{group}/{id}")
    public ResponseEntity<ContactResponse> updateContact(@PathVariable String contractNo, @PathVariable WorkOverlapContact.Group group,
                                                          @PathVariable long id, @Valid @RequestBody ContactRequest request) {
        permissions.requireForPath(MENU_PATH, MenuPermissionAction.UPDATE);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ContactResponse.from(useCase.updateContact(contractNo, group, id, request.toInput())));
    }

    @DeleteMapping("/contacts/{group}/{id}")
    public ResponseEntity<Void> deleteContact(@PathVariable String contractNo, @PathVariable WorkOverlapContact.Group group, @PathVariable long id) {
        permissions.requireForPath(MENU_PATH, MenuPermissionAction.DELETE);
        useCase.deleteContact(contractNo, group, id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/team-comments")
    public ResponseEntity<PageResponse<CommentResponse>> listComments(@PathVariable String contractNo, @PageableDefault(size = 5) Pageable pageable) {
        permissions.requireForPath(MENU_PATH, MenuPermissionAction.READ);
        var result = useCase.listComments(contractNo, PageRequests.of(pageable)).map(CommentResponse::from);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(PageResponse.from(result));
    }

    @PostMapping("/team-comments")
    public CommentResponse createComment(@PathVariable String contractNo, @Valid @RequestBody NewCommentRequest request) {
        permissions.requireForPath(MENU_PATH, MenuPermissionAction.CREATE);
        return CommentResponse.from(useCase.createComment(contractNo,
                new WorkOverlapTeamComment.Input(request.author(), request.comment()), request.commentedAt()));
    }

    @PutMapping("/team-comments/{id}")
    public CommentResponse updateComment(@PathVariable String contractNo, @PathVariable long id, @Valid @RequestBody CommentRequest request) {
        permissions.requireForPath(MENU_PATH, MenuPermissionAction.UPDATE);
        return CommentResponse.from(useCase.updateComment(contractNo, id, new WorkOverlapTeamComment.Input(request.author(), request.comment())));
    }

    @DeleteMapping("/team-comments/{id}")
    public ResponseEntity<Void> deleteComment(@PathVariable String contractNo, @PathVariable long id) {
        permissions.requireForPath(MENU_PATH, MenuPermissionAction.READ);
        useCase.deleteComment(contractNo, id, permissions.hasForPath(MENU_PATH, MenuPermissionAction.DELETE));
        return ResponseEntity.noContent().build();
    }

    public record ContactRequest(@Size(max = 100) String responsibility, @Size(max = 100) String department,
                                 @NotBlank @Size(max = 100) String name, @Size(max = 50) String phone) {
        WorkOverlapContact.Input toInput() {
            return new WorkOverlapContact.Input(responsibility, department, name, phone);
        }
    }

    public record ContactResponse(long id, String responsibility, String department, String name, String phone) {
        static ContactResponse from(WorkOverlapContact contact) {
            return new ContactResponse(contact.id(), contact.responsibility(), contact.department(), contact.name(), contact.phone());
        }
    }

    public record NewCommentRequest(@NotBlank @Size(max = 100) String author, @NotBlank @Size(max = 4000) String comment,
                                    @NotNull Instant commentedAt) {
    }

    public record CommentRequest(@NotBlank @Size(max = 100) String author, @NotBlank @Size(max = 4000) String comment) {
    }

    public record CommentResponse(long id, String author, String comment, String commentedAt, boolean ownedByCurrentUser) {
        static CommentResponse from(WorkOverlapTeamComment.View comment) {
            return new CommentResponse(comment.id(), comment.author(), comment.comment(), comment.commentedAt().toString(),
                    comment.ownedByCurrentUser());
        }
    }
}
