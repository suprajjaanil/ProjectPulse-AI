
package com.projectpulse.backend.repository;

import com.projectpulse.backend.model.AiAnalysis;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AiAnalysisRepository
        extends JpaRepository<AiAnalysis, Long> {

    Optional<AiAnalysis> findByTranscript_Id(Long transcriptId);
}
