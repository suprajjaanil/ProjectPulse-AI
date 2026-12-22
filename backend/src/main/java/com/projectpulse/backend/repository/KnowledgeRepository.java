package com.projectpulse.backend.repository;

import com.projectpulse.backend.model.KnowledgeItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface KnowledgeRepository extends JpaRepository<KnowledgeItem, Long> {

    List<KnowledgeItem> findByTranscript_Id(Long transcriptId);

    List<KnowledgeItem> findByTranscript_Meeting_Project_Id(Long projectId);

    void deleteByTranscript_Id(Long transcriptId);
}