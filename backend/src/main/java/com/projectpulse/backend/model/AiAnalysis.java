
package com.projectpulse.backend.model;

import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;
import java.time.LocalDateTime;

@Entity
@Table(name = "ai_analyses")
public class AiAnalysis {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "analysis_result",
            nullable = false,
            columnDefinition = "TEXT")
    private String analysisResult;

    @Column(name = "generated_at",
            insertable = false,
            updatable = false)
    private LocalDateTime generatedAt;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "transcript_id",
            nullable = false,
            unique = true)
    private Transcript transcript;

    public AiAnalysis() {
    }

    public Long getId() {
        return id;
    }

    public String getAnalysisResult() {
        return analysisResult;
    }

    public void setAnalysisResult(String analysisResult) {
        this.analysisResult = analysisResult;
    }

    public LocalDateTime getGeneratedAt() {
        return generatedAt;
    }

    @JsonIgnore
    public Transcript getTranscript() {
        return transcript;
    }

    public void setTranscript(Transcript transcript) {
        this.transcript = transcript;
    }

    public Long getTranscriptId() {
        return transcript != null ? transcript.getId() : null;
    }
}
