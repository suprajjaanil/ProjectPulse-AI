
package com.projectpulse.backend.controller;

import com.projectpulse.backend.model.KnowledgeItem;
import com.projectpulse.backend.service.KnowledgeService;

import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/knowledge")
@CrossOrigin(origins = "http://localhost:5173")
public class KnowledgeController {

    private final KnowledgeService knowledgeService;

    public KnowledgeController(KnowledgeService knowledgeService) {
        this.knowledgeService = knowledgeService;
    }

    // Get all saved knowledge
    @GetMapping
    public List<KnowledgeItem> getAllKnowledge() {
        return knowledgeService.getAllKnowledge();
    }

    // Get knowledge from a particular transcript
    @GetMapping("/transcript/{transcriptId}")
    public List<KnowledgeItem> getByTranscript(
            @PathVariable Long transcriptId) {
        return knowledgeService.getKnowledgeByTranscript(transcriptId);
    }

    // Get knowledge belonging to a project
    @GetMapping("/project/{projectId}")
    public List<KnowledgeItem> getByProject(
            @PathVariable Long projectId) {
        return knowledgeService.getKnowledgeByProject(projectId);
    }

    // Extract knowledge from a transcript
    @PostMapping("/extract/{transcriptId}")
    public List<KnowledgeItem> extractKnowledge(
            @PathVariable Long transcriptId) {
        return knowledgeService.extractAndSaveKnowledge(transcriptId);
    }
}
