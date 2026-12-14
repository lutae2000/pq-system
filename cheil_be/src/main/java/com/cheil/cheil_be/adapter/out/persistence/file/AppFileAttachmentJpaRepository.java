package com.cheil.cheil_be.adapter.out.persistence.file;

import com.cheil.cheil_be.application.file.model.FileAttachment;
import com.cheil.cheil_be.application.file.port.out.FileAttachmentQueryRepository;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AppFileAttachmentJpaRepository
        extends JpaRepository<AppFileAttachmentEntity, Long>, FileAttachmentQueryRepository {

    @Override
    @Query("""
            select new com.cheil.cheil_be.application.file.model.FileAttachment(
                a.attachmentId, a.ownerType, a.ownerId, a.attachmentType, a.fileId, a.originalFilename,
                a.contentType, a.fileSize, a.downloadUrl, a.displayOrder, a.createdAt, a.createdId
            )
            from AppFileAttachmentEntity a
            where a.ownerType = :ownerType and a.ownerId = :ownerId
            order by a.displayOrder asc nulls last, a.createdAt desc, a.attachmentId desc
            """)
    List<FileAttachment> findByOwner(@Param("ownerType") String ownerType, @Param("ownerId") String ownerId);

    List<AppFileAttachmentEntity> findByOwnerTypeAndOwnerIdOrderByCreatedAtDesc(String ownerType, String ownerId);

    List<AppFileAttachmentEntity> findByOwnerTypeAndOwnerIdOrderByCreatedAtAsc(String ownerType, String ownerId);

    List<AppFileAttachmentEntity> findByOwnerTypeAndOwnerIdInOrderByCreatedAtAsc(String ownerType, List<String> ownerIds);

    Optional<AppFileAttachmentEntity> findByFileId(String fileId);
}
