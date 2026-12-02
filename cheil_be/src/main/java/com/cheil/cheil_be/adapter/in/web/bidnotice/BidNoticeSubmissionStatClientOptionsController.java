package com.cheil.cheil_be.adapter.in.web.bidnotice;

import com.cheil.cheil_be.application.bidnotice.port.in.SubmissionStatClientUseCase;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class BidNoticeSubmissionStatClientOptionsController {
    private final SubmissionStatClientUseCase useCase;

    @GetMapping("/pq/bid-notice/submission-stat-client-options")
    public List<OptionResponse> list() {
        return useCase.findOptions().stream()
                .map(client -> new OptionResponse(client.code(), client.clientName(), client.enabled()))
                .toList();
    }

    public record OptionResponse(String code, String clientName, boolean enabled) {}
}
