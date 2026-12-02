package com.cheil.cheil_be.application.bidnotice.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.cheil.cheil_be.application.bidnotice.port.in.BidNoticeUpsertCommand;
import com.cheil.cheil_be.application.bidnotice.port.out.BidNoticeAttachmentRepository;
import com.cheil.cheil_be.application.bidnotice.port.out.BidNoticeRepository;
import com.cheil.cheil_be.application.bidnotice.port.out.SubmissionStatClientRepository;
import com.cheil.cheil_be.application.common.exception.ApplicationException;
import com.cheil.cheil_be.application.common.port.out.AuthenticatedAccountPort;
import com.cheil.cheil_be.application.common.port.out.CurrentActorPort;
import com.cheil.cheil_be.domain.bidnotice.BidNotice;
import java.time.Clock;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class BidNoticeAdminServiceTest {
    private static final long BID_SEQ = 20261001L;

    private final BidNoticeRepository repository = mock(BidNoticeRepository.class);
    private final SubmissionStatClientRepository statClients = mock(SubmissionStatClientRepository.class);
    private final BidNoticeAdminService service = new BidNoticeAdminService(
            repository, statClients, mock(BidNoticeAttachmentRepository.class),
            mock(CurrentActorPort.class), mock(AuthenticatedAccountPort.class), Clock.systemUTC());

    @BeforeEach
    void setUp() {
        BidNotice existing = mock(BidNotice.class);
        when(existing.bidSeq()).thenReturn(BID_SEQ);
        when(existing.submissionStatClientCode()).thenReturn("001");
        when(repository.findByBidSeq(BID_SEQ)).thenReturn(Optional.of(existing));
        when(repository.save(any(BidNotice.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void updatesMappingToAnEnabledCode() {
        when(statClients.reserveEnabledCode("002")).thenReturn(true);

        assertThat(service.update(BID_SEQ, requestWithCode(" 002 ")).submissionStatClientCode()).isEqualTo("002");
    }

    @Test
    void rejectsANewMappingToAnInactiveOrUnknownCode() {
        assertThatThrownBy(() -> service.update(BID_SEQ, requestWithCode("003")))
                .isInstanceOf(ApplicationException.class)
                .hasMessageContaining("사용 중인 제출현황 통계 발주처");
    }

    @Test
    void preservesExistingMappingWhenTheCodeIsOmittedOrResubmitted() {
        assertThat(service.update(BID_SEQ, requestWithCode(null)).submissionStatClientCode()).isEqualTo("001");
        assertThat(service.update(BID_SEQ, requestWithCode("001")).submissionStatClientCode()).isEqualTo("001");
        verifyNoInteractions(statClients);
    }

    @Test
    void clearsTheMappingWhenAClientSelectsNoCode() {
        assertThat(service.update(BID_SEQ, requestWithCode("")).submissionStatClientCode()).isNull();
        verifyNoInteractions(statClients);
    }

    private BidNoticeUpsertCommand requestWithCode(String code) {
        BidNoticeUpsertCommand command = mock(BidNoticeUpsertCommand.class);
        when(command.projectName()).thenReturn("Sample bid notice");
        when(command.participateYn()).thenReturn("Y");
        when(command.submissionStatClientCode()).thenReturn(code);
        return command;
    }
}
