
package com.projectpulse.backend.controller;

import com.projectpulse.backend.model.AiAnalysis;
import com.projectpulse.backend.service.MeetingAiService;

import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/ai")
public class AiController {

    private final MeetingAiService meetingAiService;

    public AiController(MeetingAiService meetingAiService) {
        this.meetingAiService = meetingAiService;
    }

    // Generate and save AI analysis
    @PostMapping("/transcripts/{transcriptId}/analyze")
    public AiAnalysis analyzeTranscript(
            @PathVariable Long transcriptId) {

        return meetingAiService.analyzeTranscript(transcriptId);
    }

    // Retrieve saved AI analysis
    @GetMapping("/transcripts/{transcriptId}/analysis")
    public AiAnalysis getAnalysis(
            @PathVariable Long transcriptId) {

        return meetingAiService.getAnalysis(transcriptId);
    }
}
