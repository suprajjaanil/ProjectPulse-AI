package com.projectpulse.backend.controller;

import com.projectpulse.backend.service.KnowledgeSearchService;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/knowledge-search")
@CrossOrigin(origins = "http://localhost:5173")
public class KnowledgeSearchController {
    private final KnowledgeSearchService searchService;

    public KnowledgeSearchController(KnowledgeSearchService searchService) {
        this.searchService = searchService;
    }

    @PostMapping
    public Map<String, String> search(@RequestBody Map<String, String> request) {
        String question = request.getOrDefault("question", "").trim();

        if (question.isEmpty()) {
            return Map.of("answer", "Please enter a question.");
        }

        return Map.of("answer", searchService.search(question));
    }
}
