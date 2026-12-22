
package com.projectpulse.backend.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.projectpulse.backend.model.KnowledgeItem;
import com.projectpulse.backend.model.Transcript;
import com.projectpulse.backend.repository.KnowledgeRepository;
import com.projectpulse.backend.repository.TranscriptRepository;
import dev.langchain4j.model.chat.ChatModel;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;

@Service
public class KnowledgeService {

    private final ChatModel chatModel;
    private final ObjectMapper objectMapper;
    private final TranscriptRepository transcriptRepository;
    private final KnowledgeRepository knowledgeRepository;

    public KnowledgeService(
            ChatModel chatModel,
            ObjectMapper objectMapper,
            TranscriptRepository transcriptRepository,
            KnowledgeRepository knowledgeRepository) {
        this.chatModel = chatModel;
        this.objectMapper = objectMapper;
        this.transcriptRepository = transcriptRepository;
        this.knowledgeRepository = knowledgeRepository;
    }

    @Transactional
    public List<KnowledgeItem> extractAndSaveKnowledge(Long transcriptId) {

        Transcript transcript = transcriptRepository.findById(transcriptId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Transcript not found"));

        String prompt = """
                You are ProjectPulse AI, a meeting knowledge extraction system.

                Extract reusable project knowledge from the transcript.

                Identify only information explicitly supported by the transcript:
                - PROBLEM: A problem or challenge discussed.
                - SOLUTION: A solution or approach proposed or agreed upon.
                - DECISION: A confirmed decision.
                - TECHNOLOGY: A tool, framework, language or technology discussed.
                - LESSON: A useful lesson or learning.

                Do not invent facts. Do not treat suggestions as confirmed decisions.
                Ignore greetings, unrelated conversation and repeated information.
                Do not create empty or generic records.
                If no useful knowledge is present, return an empty JSON array.

                Return ONLY a valid JSON array. Do not use Markdown or code fences.

                Each item must have exactly these fields:
                {
                  "category": "PROBLEM, SOLUTION, DECISION, TECHNOLOGY or LESSON",
                  "title": "Short meaningful title",
                  "description": "Explain the knowledge clearly",
                  "technologies": "Relevant technologies, or empty string"
                }

                MEETING TRANSCRIPT:
                """ + transcript.getTranscriptText();

        String response = chatModel.chat(prompt);

        String cleaned = response.trim()
                .replaceAll("(?s)^```(?:json)?\\s*", "")
                .replaceAll("\\s*```$", "")
                .trim();

        try {
            JsonNode root = objectMapper.readTree(cleaned);

            if (!root.isArray()) {
                throw new IllegalArgumentException(
                        "AI response is not a JSON array");
            }

            List<KnowledgeItem> items = new ArrayList<>();

            for (JsonNode node : root) {
                String category = node.path("category").asText("").trim();
                String title = node.path("title").asText("").trim();
                String description = node.path("description").asText("").trim();
                String technologies = node.path("technologies").asText("").trim();

                if (category.isEmpty() || title.isEmpty()
                        || description.isEmpty()) {
                    continue;
                }

                KnowledgeItem item = new KnowledgeItem();
                item.setCategory(category.toUpperCase());
                item.setTitle(title);
                item.setDescription(description);
                item.setTechnologies(technologies);
                item.setTranscript(transcript);

                items.add(item);
            }

            // Replace old extracted knowledge only after parsing succeeds.
            knowledgeRepository.deleteByTranscript_Id(transcriptId);

            if (!items.isEmpty()) {
                return knowledgeRepository.saveAll(items);
            }

            return items;

        } catch (Exception e) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Could not process AI knowledge extraction response: "
                            + e.getMessage());
        }
    }

    public List<KnowledgeItem> getAllKnowledge() {
        return knowledgeRepository.findAll();
    }

    public List<KnowledgeItem> getKnowledgeByTranscript(Long transcriptId) {
        return knowledgeRepository.findByTranscript_Id(transcriptId);
    }

    public List<KnowledgeItem> getKnowledgeByProject(Long projectId) {
        return knowledgeRepository
                .findByTranscript_Meeting_Project_Id(projectId);
    }
}
