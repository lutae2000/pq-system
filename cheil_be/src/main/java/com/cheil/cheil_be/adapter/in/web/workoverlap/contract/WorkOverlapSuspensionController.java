package com.cheil.cheil_be.adapter.in.web.workoverlap.contract;

import java.util.List;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapSuspension;
import com.cheil.cheil_be.application.workoverlap.contract.port.in.WorkOverlapSuspensionUseCase;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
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
@RequestMapping("/work-overlap-contracts/{contractNo}/suspensions")
public class WorkOverlapSuspensionController {
    private final WorkOverlapSuspensionUseCase useCase;

    @GetMapping
    public List<Response> list(@PathVariable String contractNo) {
        return useCase.list(contractNo).stream().map(row -> new Response(
                row.id(), row.rowNo(), row.stopStartDate(), row.stopEndDate(), row.restartDate())).toList();
    }

    @PostMapping
    public ResponseEntity<Void> create(@PathVariable String contractNo, @Valid @RequestBody Request request) {
        useCase.save(contractNo, request.toInput(null));
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}")
    public ResponseEntity<Void> update(@PathVariable String contractNo, @PathVariable long id, @Valid @RequestBody Request request) {
        useCase.save(contractNo, request.toInput(id));
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String contractNo, @PathVariable long id) {
        useCase.delete(contractNo, id);
        return ResponseEntity.noContent().build();
    }

    public record Request(@NotBlank @Size(max = 10) String stopStartDate, @Size(max = 10) String stopEndDate,
                          @Size(max = 10) String restartDate) {
        WorkOverlapSuspension toInput(Long id) {
            return new WorkOverlapSuspension(id, null, stopStartDate, stopEndDate, restartDate);
        }
    }

    public record Response(Long id, Long rowNo, String stopStartDate, String stopEndDate, String restartDate) {
    }
}
