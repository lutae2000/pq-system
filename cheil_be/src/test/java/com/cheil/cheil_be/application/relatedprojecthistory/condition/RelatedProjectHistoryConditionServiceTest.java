package com.cheil.cheil_be.application.relatedprojecthistory.condition;

import static com.cheil.cheil_be.application.relatedprojecthistory.condition.RelatedProjectHistoryConditionScope.COMPANY_PERFORMANCE;
import static com.cheil.cheil_be.application.relatedprojecthistory.condition.RelatedProjectHistoryConditionScope.ENGINEER_PERFORMANCE;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.cheil.cheil_be.application.common.exception.ApplicationErrorType;
import com.cheil.cheil_be.application.common.exception.ApplicationException;
import com.cheil.cheil_be.application.common.port.out.AuthenticatedAccountPort;
import com.cheil.cheil_be.application.relatedprojecthistory.condition.port.out.RelatedProjectHistoryConditionRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class RelatedProjectHistoryConditionServiceTest {

    private final RelatedProjectHistoryConditionRepository repository = mock(RelatedProjectHistoryConditionRepository.class);
    private final AuthenticatedAccountPort currentActor = mock(AuthenticatedAccountPort.class);
    private final RelatedProjectHistoryConditionService service = new RelatedProjectHistoryConditionService(
            repository, currentActor, new ProjectHistoryConditionJsonCodec());

    @Test
    void readsAndWritesConditionsForTheAuthenticatedAccountBidAndScope() {
        String conditions = "[{\"conditionType\":\"constructionKind\",\"level1Code\":\"01\"}]";
        RelatedProjectHistoryConditionData saved = new RelatedProjectHistoryConditionData(
                7L, conditions, null, "E100", null, "E100");
        when(currentActor.authenticatedEmployeeNo()).thenReturn(Optional.of("E100"));
        when(repository.save(7L, "E100", ENGINEER_PERFORMANCE, conditions)).thenReturn(saved);
        when(repository.find(7L, "E100", ENGINEER_PERFORMANCE)).thenReturn(Optional.of(saved));

        assertThat(service.save(7L, ENGINEER_PERFORMANCE, conditions)).isEqualTo(saved);
        assertThat(service.findByBidSeq(7L, ENGINEER_PERFORMANCE)).isEqualTo(saved);
        assertThat(service.findByBidSeq(8L, ENGINEER_PERFORMANCE)).isEqualTo(RelatedProjectHistoryConditionData.empty(8L));

        assertThat(service.findByBidSeq(7L, COMPANY_PERFORMANCE)).isEqualTo(RelatedProjectHistoryConditionData.empty(7L));
        String companyConditions = "[{\"conditionType\":\"constructionKind\",\"level1Code\":\"02\"}]";
        RelatedProjectHistoryConditionData companySaved = new RelatedProjectHistoryConditionData(
                7L, companyConditions, null, "E100", null, "E100");
        when(repository.save(7L, "E100", COMPANY_PERFORMANCE, companyConditions)).thenReturn(companySaved);
        assertThat(service.save(7L, COMPANY_PERFORMANCE, companyConditions)).isEqualTo(companySaved);
        when(repository.find(7L, "E100", COMPANY_PERFORMANCE)).thenReturn(Optional.of(companySaved));
        assertThat(service.findByBidSeq(7L, COMPANY_PERFORMANCE)).isEqualTo(companySaved);
        assertThat(service.findByBidSeq(7L, ENGINEER_PERFORMANCE)).isEqualTo(saved);

        when(currentActor.authenticatedEmployeeNo()).thenReturn(Optional.of("E200"));
        assertThat(service.findByBidSeq(7L, ENGINEER_PERFORMANCE)).isEqualTo(RelatedProjectHistoryConditionData.empty(7L));
        RelatedProjectHistoryConditionData cleared = RelatedProjectHistoryConditionData.empty(7L);
        when(repository.save(7L, "E200", ENGINEER_PERFORMANCE, "[]")).thenReturn(cleared);
        assertThat(service.save(7L, ENGINEER_PERFORMANCE, "[]")).isEqualTo(cleared);
    }

    @Test
    void rejectsConditionAccessWithoutAnAuthenticatedAccount() {
        when(currentActor.authenticatedEmployeeNo()).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.findByBidSeq(7L, COMPANY_PERFORMANCE))
                .isInstanceOfSatisfying(ApplicationException.class,
                        error -> assertThat(error.errorType()).isEqualTo(ApplicationErrorType.UNAUTHORIZED));
        assertThatThrownBy(() -> service.save(7L, ENGINEER_PERFORMANCE, "[]"))
                .isInstanceOfSatisfying(ApplicationException.class,
                        error -> assertThat(error.errorType()).isEqualTo(ApplicationErrorType.UNAUTHORIZED));
        verifyNoInteractions(repository);
    }
}
