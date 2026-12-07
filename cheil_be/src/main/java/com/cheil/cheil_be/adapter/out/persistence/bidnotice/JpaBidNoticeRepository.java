package com.cheil.cheil_be.adapter.out.persistence.bidnotice;

import static com.cheil.cheil_be.adapter.out.persistence.bidnotice.QBidNoticeEntity.bidNoticeEntity;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

import jakarta.persistence.EntityManager;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.support.PageableExecutionUtils;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import com.querydsl.core.BooleanBuilder;
import com.querydsl.core.Tuple;
import com.querydsl.core.types.OrderSpecifier;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.core.types.dsl.ComparableExpressionBase;
import com.querydsl.core.types.dsl.Expressions;
import com.querydsl.core.types.dsl.StringExpression;
import com.querydsl.core.types.dsl.StringPath;
import com.querydsl.jpa.impl.JPAQueryFactory;

import com.cheil.cheil_be.application.bidnotice.port.in.BidNoticeSearchCondition;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeCalendarRow;
import com.cheil.cheil_be.application.bidnotice.model.BidNoticeListRow;
import com.cheil.cheil_be.application.bidnotice.port.out.BidNoticeRepository;
import com.cheil.cheil_be.adapter.out.persistence.client.QClientEntity;
import com.cheil.cheil_be.adapter.out.persistence.department.QDepartmentEntity;
import com.cheil.cheil_be.domain.bidnotice.BidNotice;

@Repository
@RequiredArgsConstructor
public class JpaBidNoticeRepository implements BidNoticeRepository {

    private static final DateTimeFormatter DATETIME_KEY_FORMAT = DateTimeFormatter.ofPattern("yyyyMMddHHmm");
    private static final DateTimeFormatter DATE_KEY_FORMAT = DateTimeFormatter.ofPattern("yyyyMMdd");

    private final BidNoticeJpaRepository bidNoticeJpaRepository;
    private final EntityManager entityManager;
    private final JPAQueryFactory queryFactory;

    @Override
    public Page<BidNoticeListRow> findAll(BidNoticeSearchCondition condition, Pageable pageable, String employeeNo) {
        QClientEntity client = new QClientEntity("client");
        BooleanBuilder predicate = toPredicate(condition, client);
        QDepartmentEntity department = new QDepartmentEntity("department");
        // EXISTS preserves one row per notice even when several engineers match.
        BooleanExpression workedByCurrentUser = StringUtils.hasText(employeeNo)
                ? Expressions.booleanTemplate("""
                        cast(sql('(exists (select 1 from pq_engineer_document_value_settings s
                            where s.bid_seq = ? and (s.created_id = ? or s.last_changed_id = ?))
                            or exists (select 1 from pq_find_engr_info f
                            where f.bid_seq = ? and f.work_duty_id = ?))',
                            {0}, {1}, {1}, {0}, {1}) as Boolean)
                        """, bidNoticeEntity.bidSeq, Expressions.constant(employeeNo))
                : Expressions.FALSE;
        var query = queryFactory
                .select(bidNoticeEntity, client.orderNameLong, department.deptName, workedByCurrentUser)
                .from(bidNoticeEntity)
                .leftJoin(client).on(client.clientCode.eq(bidNoticeEntity.orderClient))
                .leftJoin(department).on(department.deptCode.eq(bidNoticeEntity.departmentCode))
                .where(predicate)
                .orderBy(listOrder(pageable.getSort(), client, department));

        if (pageable.isPaged()) {
            query.offset(pageable.getOffset()).limit(pageable.getPageSize());
        }

        List<BidNoticeListRow> content = query.fetch().stream()
                .map(row -> toRow(row, client, department, Boolean.TRUE.equals(row.get(workedByCurrentUser))))
                .toList();

        return PageableExecutionUtils.getPage(
                content,
                pageable,
                () -> {
                    var countQuery = queryFactory.select(bidNoticeEntity.count()).from(bidNoticeEntity);
                    if (condition != null && StringUtils.hasText(condition.orderClient())) {
                        countQuery.leftJoin(client).on(client.clientCode.eq(bidNoticeEntity.orderClient));
                    }
                    return countQuery.where(predicate).fetchOne();
                }
        );
    }

    private OrderSpecifier<?>[] listOrder(Sort sort, QClientEntity client, QDepartmentEntity department) {
        List<OrderSpecifier<?>> order = new ArrayList<>();
        for (Sort.Order requested : sort) {
            ComparableExpressionBase<?> field = switch (requested.getProperty()) {
                case "bidSeq" -> bidNoticeEntity.bidSeq;
                case "participateYn" -> bidNoticeEntity.participateYn;
                case "bidSuccessYn" -> bidNoticeEntity.bidSuccessYn;
                case "departmentName" -> department.deptName.coalesce(bidNoticeEntity.departmentCode);
                case "businessType" -> bidNoticeEntity.businessType;
                case "orderClientName" -> client.orderNameLong.coalesce(bidNoticeEntity.orderClient);
                case "projectName" -> bidNoticeEntity.projectName;
                case "announceDate" -> bidNoticeEntity.announceDate;
                case "pqSubmitDate" -> pqSubmissionSortKey();
                case "bidClosingDate" -> bidNoticeEntity.bidClosingDate;
                case "bidSubmissionDate" -> bidNoticeEntity.bidSubmissionDate;
                case "bidDate" -> bidNoticeEntity.bidDate;
                case "designAmt" -> bidNoticeEntity.designAmt;
                case "superDecideEmpno" -> bidNoticeEntity.superDecideEmpno;
                default -> null;
            };
            if (field != null) {
                order.add(requested.isAscending() ? field.asc().nullsLast() : field.desc().nullsLast());
            }
        }
        if (order.isEmpty()) {
            order.add(pqSubmissionSortKey().desc().nullsLast());
        }
        if (sort.getOrderFor("bidSeq") == null) {
            order.add(bidNoticeEntity.bidSeq.desc());
        }
        return order.toArray(OrderSpecifier<?>[]::new);
    }

    private StringExpression pqSubmissionSortKey() {
        StringExpression compact = bidNoticeEntity.pqSubmitDate.trim();
        var timestamp = Expressions.stringTemplate("""
                concat(substring({0}, 1, 4), '-', substring({0}, 5, 2), '-', substring({0}, 7, 2),
                       ' ', substring({0}, 9, 2), ':', substring({0}, 11, 2))
                """.strip(), compact);
        // The displayed date is empty for invalid legacy values, even when the database column is non-null.
        return Expressions.stringTemplate("""
                case when length({0}) = 12 and cast(function('pg_input_is_valid', {1}, 'timestamp') as Boolean) = true
                     then {0} else null end
                """.strip(), compact, timestamp);
    }

    @Override
    public List<BidNoticeCalendarRow> findAllByCalendarDateBetween(LocalDate startDate, LocalDate endDate, String departmentCode) {
        BooleanBuilder predicate = new BooleanBuilder(bidNoticeEntity.participateYn.eq("Y"));
        predicate.and(calendarDateBetween(startDate, endDate));
        addEqualsIfPresent(predicate, bidNoticeEntity.departmentCode, normalizeDepartmentCode(departmentCode));

        QClientEntity client = new QClientEntity("client");
        return queryFactory
                .select(bidNoticeEntity, client.orderNameLong)
                .from(bidNoticeEntity)
                .leftJoin(client).on(client.clientCode.eq(bidNoticeEntity.orderClient))
                .where(predicate)
                .orderBy(
                        bidNoticeEntity.pqSubmitDate.asc().nullsLast(),
                        bidNoticeEntity.bidDate.asc().nullsLast(),
                        bidNoticeEntity.bidSeq.asc()
                )
                .fetch()
                .stream()
                .map(row -> new BidNoticeCalendarRow(row.get(bidNoticeEntity).toDomain(), row.get(client.orderNameLong)))
                .toList();
    }

    @Override
    public Optional<BidNotice> findByBidSeq(Long bidSeq) {
        return bidNoticeJpaRepository.findById(bidSeq).map(BidNoticeEntity::toDomain);
    }

    @Override
    public Optional<BidNoticeListRow> findWithClientNameByBidSeq(Long bidSeq) {
        QClientEntity client = new QClientEntity("client");
        QDepartmentEntity department = new QDepartmentEntity("department");
        Tuple row = queryFactory
                .select(bidNoticeEntity, client.orderNameLong, department.deptName)
                .from(bidNoticeEntity)
                .leftJoin(client).on(client.clientCode.eq(bidNoticeEntity.orderClient))
                .leftJoin(department).on(department.deptCode.eq(bidNoticeEntity.departmentCode))
                .where(bidNoticeEntity.bidSeq.eq(bidSeq))
                .fetchOne();
        return Optional.ofNullable(row).map(result -> toRow(result, client, department, false));
    }

    private BidNoticeListRow toRow(Tuple row, QClientEntity client, QDepartmentEntity department, boolean workedByCurrentUser) {
        BidNotice bidNotice = row.get(bidNoticeEntity).toDomain();
        String clientName = row.get(client.orderNameLong);
        String orderClientName = StringUtils.hasText(clientName) ? clientName : bidNotice.orderClient();
        String departmentName = row.get(department.deptName);
        return new BidNoticeListRow(bidNotice, orderClientName,
                StringUtils.hasText(departmentName) ? departmentName : bidNotice.departmentCode(), workedByCurrentUser);
    }

    @Override
    public boolean existsByBidSeq(Long bidSeq) {
        return bidNoticeJpaRepository.existsById(bidSeq);
    }

    @Override
    public Long allocateBidSeq(int year) {
        long prefix = Math.multiplyExact(year, 100_000L);
        long firstBidSeq = prefix + 1;
        long lastBidSeq = prefix + 99_999;

        entityManager.createNativeQuery("select pg_advisory_xact_lock(:lock_key)")
                .setParameter("lock_key", (long) year)
                .getSingleResult();

        Long lastAllocatedBidSeq = queryFactory
                .select(bidNoticeEntity.bidSeq.max())
                .from(bidNoticeEntity)
                .where(bidNoticeEntity.bidSeq.between(firstBidSeq, lastBidSeq))
                .fetchOne();
        long nextBidSeq = lastAllocatedBidSeq == null ? firstBidSeq : lastAllocatedBidSeq + 1;
        if (nextBidSeq > lastBidSeq) {
            throw new IllegalStateException("해당 연도의 공고번호가 모두 사용되었습니다.");
        }
        return nextBidSeq;
    }

    @Override
    public BidNotice saveNew(BidNotice bidNotice) {
        BidNoticeEntity entity = BidNoticeEntity.from(bidNotice);
        entityManager.persist(entity);
        return entity.toDomain();
    }

    @Override
    public BidNotice save(BidNotice bidNotice) {
        return bidNoticeJpaRepository.save(BidNoticeEntity.from(bidNotice)).toDomain();
    }

    @Override
    public void deleteByBidSeq(Long bidSeq) {
        bidNoticeJpaRepository.deleteById(bidSeq);
    }

    private BooleanBuilder toPredicate(BidNoticeSearchCondition condition, QClientEntity client) {
        BooleanBuilder predicate = new BooleanBuilder();
        if (condition == null) {
            return predicate;
        }

        if (StringUtils.hasText(condition.keyword())) {
            String keyword = "%" + condition.keyword().trim().toLowerCase(Locale.ROOT) + "%";
            predicate.and(
                    bidNoticeEntity.projectName.lower().like(keyword)
                            .or(bidNoticeEntity.orderClient.lower().like(keyword))
                            .or(bidNoticeEntity.primeContractor.lower().like(keyword))
                            .or(bidNoticeEntity.remark.lower().like(keyword))
            );
        }

        if (StringUtils.hasText(condition.orderClient())) {
            String orderClient = condition.orderClient().trim();
            predicate.and(client.orderNameLong.containsIgnoreCase(orderClient)
                    .or(bidNoticeEntity.orderClient.containsIgnoreCase(orderClient)));
        }
        if (StringUtils.hasText(condition.remark())) {
            predicate.and(bidNoticeEntity.remark.containsIgnoreCase(condition.remark().trim()));
        }

        addEqualsIfPresent(predicate, bidNoticeEntity.departmentCode, condition.departmentCode());
        addEqualsIfPresent(predicate, bidNoticeEntity.orderMethod, condition.orderMethod());
        addEqualsIfPresent(predicate, bidNoticeEntity.superDecideEmpno, condition.superDecideEmpno());
        addEqualsIfPresent(predicate, bidNoticeEntity.bidType, condition.bidType());
        if (StringUtils.hasText(condition.bidMethod())) {
            predicate.and(bidNoticeEntity.bidMethod.trim().eq(condition.bidMethod().trim()));
        }
        addEqualsIfPresent(predicate, bidNoticeEntity.businessType, condition.businessType());
        addEqualsIfPresent(predicate, bidNoticeEntity.fieldOfWorkCode, condition.fieldOfWorkCode());
        addEqualsIfPresent(predicate, bidNoticeEntity.scopeOfWorkCode, condition.scopeOfWorkCode());
        addDateOnlyRangeIfPresent(predicate, bidNoticeEntity.announceDate, condition.bidClosingDateFrom(), condition.bidClosingDateTo());
        addDateRangeIfPresent(predicate, bidNoticeEntity.bidDate, condition.bidDateFrom(), condition.bidDateTo());
        addDateRangeIfPresent(predicate, bidNoticeEntity.pqSubmitDate, condition.pqSubmitDateFrom(), condition.pqSubmitDateTo());
        addEqualsIfPresent(predicate, bidNoticeEntity.bidSuccessYn, condition.bidSuccessYn());
        if (!condition.participationStatuses().isEmpty()) {
            predicate.and(bidNoticeEntity.participateYn.in(condition.participationStatuses()));
        }

        return predicate;
    }

    private BooleanExpression calendarDateBetween(LocalDate startDate, LocalDate endDate) {
        String from = dateTimeKey(startDate.atStartOfDay());
        String to = dateTimeKey(endDate.plusDays(1).atStartOfDay());

        return bidNoticeEntity.pqSubmitDate.goe(from)
                .and(bidNoticeEntity.pqSubmitDate.lt(to))
                .or(bidNoticeEntity.bidDate.goe(from)
                        .and(bidNoticeEntity.bidDate.lt(to)))
                .or(bidNoticeEntity.interviewDate.goe(dateKey(startDate))
                        .and(bidNoticeEntity.interviewDate.loe(dateKey(endDate))));
    }

    private void addEqualsIfPresent(BooleanBuilder predicate, StringPath path, String value) {
        if (StringUtils.hasText(value)) {
            predicate.and(path.eq(value.trim()));
        }
    }

    private void addDateRangeIfPresent(BooleanBuilder predicate, StringPath path, LocalDate from, LocalDate to) {
        if (from != null) {
            predicate.and(path.goe(dateTimeKey(from.atStartOfDay())));
        }
        if (to != null) {
            predicate.and(path.lt(dateTimeKey(to.plusDays(1).atStartOfDay())));
        }
    }

    private void addDateOnlyRangeIfPresent(BooleanBuilder predicate, StringPath path, LocalDate from, LocalDate to) {
        if (from != null) {
            predicate.and(path.goe(dateKey(from)));
        }
        if (to != null) {
            predicate.and(path.lt(dateKey(to.plusDays(1))));
        }
    }

    private String normalizeDepartmentCode(String departmentCode) {
        if (!StringUtils.hasText(departmentCode) || "All".equalsIgnoreCase(departmentCode.trim())) {
            return null;
        }
        return departmentCode.trim();
    }

    private String dateTimeKey(LocalDateTime value) {
        return value == null ? null : DATETIME_KEY_FORMAT.format(value);
    }

    private String dateKey(LocalDate value) {
        return value == null ? null : DATE_KEY_FORMAT.format(value);
    }
}
