package com.cheil.cheil_be.adapter.out.persistence.workoverlap.contract;

import java.math.BigDecimal;
import java.math.RoundingMode;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContractCommand;
import com.cheil.cheil_be.application.workoverlap.contract.model.WorkOverlapContract;
import com.cheil.cheil_be.adapter.out.persistence.common.AuditEntity;

@Entity
@Table(name = "work_overlap_contracts")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class WorkOverlapContractEntity extends AuditEntity {

    @Id
    @Column(name = "contract_no", nullable = false, length = 8)
    private String contractNo;

    @Column(name = "service_type", length = 100)
    private String serviceType;

    @Column(name = "client_name", length = 300)
    private String clientName;

    @Column(name = "supervising_department_code", length = 20)
    private String supervisingDepartmentCode;

    @Column(name = "public_contract_yn", nullable = false)
    private boolean publicContractYn = true;

    @Column(name = "service_name", nullable = false, length = 500)
    private String serviceName;

    @Column(name = "construction_start_date", length = 8)
    private String constructionStartDate;

    @Column(name = "construction_complete_date", length = 8)
    private String constructionCompleteDate;

    @Column(name = "management_service_complete_date", length = 8)
    private String managementServiceCompleteDate;

    @org.hibernate.annotations.Formula("""
            (SELECT h.stop_start_date FROM work_overlap_contract_period_histories h
             WHERE h.contract_no = contract_no ORDER BY h.row_no DESC LIMIT 1)
            """)
    private String constructionStopFromDate;

    @org.hibernate.annotations.Formula("""
            (SELECT h.stop_end_date FROM work_overlap_contract_period_histories h
             WHERE h.contract_no = contract_no ORDER BY h.row_no DESC LIMIT 1)
            """)
    private String constructionStopToDate;

    @org.hibernate.annotations.Formula("""
            (SELECT h.restart_date FROM work_overlap_contract_period_histories h
             WHERE h.contract_no = contract_no ORDER BY h.row_no DESC LIMIT 1)
            """)
    private String restartDate;

    @Column(name = "contract_amount", precision = 18)
    private BigDecimal contractAmount;

    @Column(name = "share_amount", precision = 18)
    private BigDecimal shareAmount;

    @Column(name = "joint_contract_ratio", length = 100)
    private String jointContractRatio;

    @Column(name = "performance_certification", nullable = false)
    private boolean performanceCertification;

    @Column(name = "participate_list_document", nullable = false)
    private boolean participateListDocument;

    @Column(name = "cems_confirm", nullable = false)
    private boolean cemsConfirm;

    @Column(name = "cems_registered", nullable = false)
    private boolean cemsRegistered;

    @Column(name = "remark", columnDefinition = "TEXT")
    private String remark;

    public WorkOverlapContractEntity(String contractNo, WorkOverlapContractCommand request) {
        this.contractNo = contractNo;
        update(request);
    }

    public void update(WorkOverlapContractCommand request) {
        serviceType = request.serviceType();
        clientName = request.clientName();
        supervisingDepartmentCode = request.supervisingDepartmentCode();
        publicContractYn = request.publicContractYn() == null || request.publicContractYn();
        serviceName = request.serviceName();
        constructionStartDate = request.constructionStartDate();
        constructionCompleteDate = request.constructionCompleteDate();
        managementServiceCompleteDate = request.managementServiceCompleteDate();
        contractAmount = amountAfterUpdate(contractAmount, request.contractAmount());
        shareAmount = amountAfterUpdate(shareAmount, request.shareAmount());
        jointContractRatio = request.jointContractRatio();
        performanceCertification = Boolean.TRUE.equals(request.performanceCertification());
        participateListDocument = Boolean.TRUE.equals(request.participateListDocument());
        cemsConfirm = Boolean.TRUE.equals(request.cemsConfirm());
        if (request.cemsRegistered() != null) {
            cemsRegistered = request.cemsRegistered();
        }
        remark = request.remark();
    }

    private BigDecimal amountAfterUpdate(BigDecimal existing, BigDecimal requested) {
        if (existing != null && requested != null
                && existing.compareTo(requested.setScale(0, RoundingMode.HALF_UP)) == 0) {
            return existing;
        }
        return requested;
    }

    public WorkOverlapContract toModel() {
        return new WorkOverlapContract(
                contractNo,
                serviceType,
                clientName,
                supervisingDepartmentCode,
                publicContractYn,
                serviceName,
                constructionStartDate,
                constructionCompleteDate,
                managementServiceCompleteDate,
                constructionStopFromDate,
                constructionStopToDate,
                restartDate,
                contractAmount,
                shareAmount,
                jointContractRatio,
                performanceCertification,
                participateListDocument,
                cemsConfirm,
                cemsRegistered,
                remark,
                createdAt == null ? null : createdAt.toString(),
                createdId,
                lastChangedAt == null ? null : lastChangedAt.toString(),
                lastChangedId,
                null
        );
    }
}
