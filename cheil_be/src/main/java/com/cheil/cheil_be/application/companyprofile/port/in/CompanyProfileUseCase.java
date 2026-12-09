package com.cheil.cheil_be.application.companyprofile.port.in;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import com.cheil.cheil_be.application.common.validation.InputValues;
import com.cheil.cheil_be.common.text.StringValues;

public interface CompanyProfileUseCase {

    Detail get();

    Detail update(ProfileCommand command);

    FinancialStatus addFinancialStatus(FinancialStatusCommand command);

    void deleteFinancialStatus(Long financialId);

    Attachment addAttachment(AttachmentCommand command);

    void deleteAttachment(Long attachmentId);

    record Detail(Profile profile, List<FinancialStatus> financialStatuses,
                  List<Attachment> attachments, List<History> histories) {
    }

    record Profile(Long profileId, String companyName, String businessRegistrationNo,
                   String corporateRegistrationNo, String representativeName, LocalDate establishedOn,
                   String postalCode, String address, String addressDetail, String phoneNo, String faxNo,
                   String homepageUrl, String businessType, String businessItem, String mainBusiness,
                   String memo, Instant createdAt, String createdId, Instant lastChangedAt,
                   String lastChangedId) {
    }

    record FinancialStatus(Long financialId, Integer fiscalYear, BigDecimal capitalAmountMillion,
                           BigDecimal salesAmountMillion, BigDecimal debtRatio, BigDecimal currentRatio,
                           String creditRating, LocalDate registeredOn, String note,
                           Instant createdAt, String createdId) {
    }

    record Attachment(Long attachmentId, String attachmentType, Integer fiscalYear,
                      LocalDate issuedOn, LocalDate validUntil, String fileId, String originalFilename,
                      Instant createdAt, String createdId, String grade) {
    }

    record History(Long histId, Instant changedAt, String changedBy, String changeType,
                   String changeSummary, String snapshotJson) {
    }

    record ProfileCommand(String companyName, String businessRegistrationNo,
                          String corporateRegistrationNo, String representativeName, LocalDate establishedOn,
                          String postalCode, String address, String addressDetail, String phoneNo, String faxNo,
                          String homepageUrl, String businessType, String businessItem, String mainBusiness,
                          String memo) {
        public ProfileCommand {
            companyName = InputValues.requiredText(companyName, "companyName");
            businessRegistrationNo = StringValues.trimToNull(businessRegistrationNo);
            corporateRegistrationNo = StringValues.trimToNull(corporateRegistrationNo);
            representativeName = StringValues.trimToNull(representativeName);
            postalCode = StringValues.trimToNull(postalCode);
            address = StringValues.trimToNull(address);
            addressDetail = StringValues.trimToNull(addressDetail);
            phoneNo = StringValues.trimToNull(phoneNo);
            faxNo = StringValues.trimToNull(faxNo);
            homepageUrl = StringValues.trimToNull(homepageUrl);
            businessType = StringValues.trimToNull(businessType);
            businessItem = StringValues.trimToNull(businessItem);
            mainBusiness = StringValues.trimToNull(mainBusiness);
            memo = StringValues.trimToNull(memo);
        }
    }

    record FinancialStatusCommand(Integer fiscalYear, BigDecimal capitalAmountMillion,
                                  BigDecimal salesAmountMillion, BigDecimal debtRatio,
                                  BigDecimal currentRatio, String creditRating,
                                  LocalDate registeredOn, String note) {
        public FinancialStatusCommand {
            if (fiscalYear == null) {
                throw com.cheil.cheil_be.application.common.exception.ApplicationException.badRequest(
                        "fiscalYear은(는) 필수입니다.");
            }
            creditRating = StringValues.trimToNull(creditRating);
            note = StringValues.trimToNull(note);
        }
    }

    record AttachmentCommand(String attachmentType, Integer fiscalYear,
                             LocalDate issuedOn, LocalDate validUntil, String fileId,
                             String originalFilename, String grade) {
        public AttachmentCommand {
            attachmentType = InputValues.requiredText(attachmentType, "attachmentType");
            fileId = InputValues.requiredText(fileId, "fileId");
            originalFilename = InputValues.requiredText(originalFilename, "originalFilename");
            if ("FINANCIAL".equals(attachmentType)) {
                InputValues.requireNonNull(fiscalYear, "기준년도는 필수입니다.");
                if (fiscalYear < 1000 || fiscalYear > 9999) {
                    throw com.cheil.cheil_be.application.common.exception.ApplicationException.badRequest("기준년도는 네 자리로 입력해 주세요.");
                }
                InputValues.requireNonNull(issuedOn, "발급일은 필수입니다.");
                InputValues.requireNonNull(validUntil, "만료일은 필수입니다.");
                if (validUntil.isBefore(issuedOn)) {
                    throw com.cheil.cheil_be.application.common.exception.ApplicationException.badRequest("만료일은 발급일보다 빠를 수 없습니다.");
                }
                grade = InputValues.requiredText(grade, 50, "등급");
            } else {
                grade = null;
            }
        }
    }
}
