package com.cheil.cheil_be.adapter.out.persistence.apilog;

import org.springframework.data.repository.Repository;

/**
 * API 호출 로그 엔티티를 DB에 저장하는 Spring Data JPA 저장소입니다.
 */
interface ApiCallLogJpaRepository extends Repository<ApiCallLogEntity, Long> {

    <S extends ApiCallLogEntity> S save(S entity);
}
