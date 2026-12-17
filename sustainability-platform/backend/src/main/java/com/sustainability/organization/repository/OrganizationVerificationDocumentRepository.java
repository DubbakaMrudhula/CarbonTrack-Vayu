package com.sustainability.organization.repository;

import com.sustainability.organization.entity.OrganizationVerificationDocument;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OrganizationVerificationDocumentRepository extends JpaRepository<OrganizationVerificationDocument, Long> {

    List<OrganizationVerificationDocument> findByOrganizationIdOrderByIdAsc(Long organizationId);

    void deleteByOrganizationId(Long organizationId);
}
