package com.projectpulse.backend.service;

import com.projectpulse.backend.model.KnowledgeItem;
import com.projectpulse.backend.repository.KnowledgeRepository;
import dev.langchain4j.model.chat.ChatModel;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class KnowledgeSearchService {
    private final KnowledgeRepository repository;
    private final ChatModel chatModel;

    public KnowledgeSearchService(KnowledgeRepository repository, ChatModel chatModel) {
        this.repository = repository;
        this.chatModel = chatModel;
    }

    public String search(String question) {
        List<KnowledgeItem> items = repository.findAll();

        if (items.isEmpty()) {
            return "No saved project knowledge is available yet.";
        }

        String knowledge = items.stream()
            .map(item -> "Category: " + item.getCategory()
                + "\nTitle: " + item.getTitle()
                + "\nDescription: " + item.getDescription()
                + "\nTechnologies: " + item.getTechnologies())
            .collect(Collectors.joining("\n\n"));

        String prompt = """
            You are ProjectPulse AI, a project knowledge assistant.
            Answer using ONLY the saved knowledge below.
            Do not invent facts, people, decisions or deadlines.
            If information is unavailable, say so clearly.
            Give a concise answer and mention relevant knowledge titles.

            SAVED KNOWLEDGE:
            """ + knowledge + """

            USER QUESTION:
            """ + question;

        return chatModel.chat(prompt);
    }
}
