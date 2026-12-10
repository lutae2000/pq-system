package com.cheil.cheil_be.application.companyperformance.service;

import static com.cheil.cheil_be.application.common.validation.InputValues.requiredText;

import com.cheil.cheil_be.application.companyperformance.model.ConstructionKind;
import com.cheil.cheil_be.application.companyperformance.model.ConstructionKindCodes;
import com.cheil.cheil_be.application.companyperformance.port.in.CompanyPerformanceConstructionKindUseCase;
import com.cheil.cheil_be.application.companyperformance.port.out.CompanyPerformanceConstructionKindRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.cheil.cheil_be.application.common.exception.ApplicationException;

@Service
@RequiredArgsConstructor
public class CompanyPerformanceConstructionKindQueryService implements CompanyPerformanceConstructionKindUseCase {
  private final CompanyPerformanceConstructionKindRepository repository;

  @Override
  @Transactional(readOnly = true)
  public List<ConstructionKind> findByPerformanceSeq(Long seq) {
    return seq == null ? List.of() : repository.findByPerformanceSeq(seq);
  }

  @Override
  @Transactional
  public ConstructionKind create(Long seq, ConstructionKindCodes request) {
    ConstructionKindCodes normalized = normalize(request);
    Long id = repository.create(seq, normalized);
    return findById(seq, id);
  }

  @Override
  @Transactional
  public ConstructionKind update(Long seq, Long id, ConstructionKindCodes request) {
    int updated = repository.update(seq, id, normalize(request));
    if (updated != 1) throw ApplicationException.notFound("Construction kind was not found.");
    return findById(seq, id);
  }

  @Override
  @Transactional
  public void delete(Long seq, Long id) {
    if (repository.delete(seq, id) != 1) throw ApplicationException.notFound("Construction kind was not found.");
  }

  private ConstructionKind findById(Long seq, Long id) {
    ConstructionKind result = repository.findById(seq, id);
    if (result == null) throw ApplicationException.notFound("Construction kind was not found.");
    return result;
  }

  private ConstructionKindCodes normalize(ConstructionKindCodes request) {
    if (request == null)
      throw ApplicationException.badRequest("Request body is required.");
    return new ConstructionKindCodes(
        requiredText(request.level1Code(), "level1Code"),
        requiredText(request.level2Code(), "level2Code"),
        requiredText(request.level3Code(), "level3Code"));
  }

}
