
package com.projectpulse.backend.service;

import com.projectpulse.backend.model.Transcript;
import com.projectpulse.backend.model.AiAnalysis;
import com.projectpulse.backend.model.Task;
import com.projectpulse.backend.model.Project;

import com.projectpulse.backend.repository.TranscriptRepository;
import com.projectpulse.backend.repository.AiAnalysisRepository;
import com.projectpulse.backend.repository.TaskRepository;

import dev.langchain4j.model.chat.ChatModel;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

@Service
public class MeetingAiService {

    private final ChatModel chatModel;
    private final TranscriptRepository transcriptRepository;
    private final AiAnalysisRepository analysisRepository;
    private final KnowledgeService knowledgeService;
    private final TaskRepository taskRepository;

    public MeetingAiService(
            ChatModel chatModel,
            TranscriptRepository transcriptRepository,
            AiAnalysisRepository analysisRepository,
            KnowledgeService knowledgeService,
            TaskRepository taskRepository) {

        this.chatModel = chatModel;
        this.transcriptRepository = transcriptRepository;
        this.analysisRepository = analysisRepository;
        this.knowledgeService = knowledgeService;
        this.taskRepository = taskRepository;
    }

    @Transactional
    public AiAnalysis analyzeTranscript(Long transcriptId) {

        Transcript transcript = transcriptRepository.findById(transcriptId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Transcript not found"
                ));

        String prompt = """
                You are ProjectPulse AI, a professional Meeting-to-Project-Update Agent.

                Analyse the entire transcript and generate an accurate,
                structured project report.

                STRICT RULES:
                1. Use only information supported by the transcript.
                2. Never invent people, tasks, deadlines, decisions or progress.
                3. Distinguish suggestions from confirmed decisions.
                4. Include only actual actionable tasks.
                5. Do not assume work is completed merely because it was discussed.
                6. Do not invent blockers, milestones or responsibilities.
                7. Use concise, professional and understandable language.
                8. If information is unavailable, state that no information was mentioned.

                OUTPUT FORMAT:

                **MEETING SUMMARY**

                Write one concise paragraph summarising the meeting.

                **KEY DISCUSSION POINTS**

                List important topics discussed.

                **KEY DECISIONS**

                List only explicitly agreed decisions.
                If none, write: No decisions explicitly mentioned.

                **ACTION ITEMS**

                For each actual task:
                - Task: Specific task.
                  Assigned To: Person's name or Not assigned.
                  Deadline: Date in YYYY-MM-DD format or Not specified.
                  Status: Completed, In Progress, Planned or Not specified.

                If none, write: No actionable tasks mentioned in the meeting.

                **RESPONSIBLE PERSONS**

                List explicitly identified responsibilities.

                **DEADLINES**

                List explicitly mentioned deadlines.

                **PROJECT UPDATE**

                Completed:
                Currently In Progress:
                Pending:

                Include only transcript-supported information.

                **BLOCKERS**

                List explicitly mentioned blockers.
                If none, write: No blockers mentioned in the meeting.

                Do not return JSON, add an introduction or conclusion,
                repeat the transcript, or include your reasoning.

                MEETING TRANSCRIPT:

                """ + transcript.getTranscriptText();

        String result = chatModel.chat(prompt);

        AiAnalysis analysis = analysisRepository
                .findByTranscript_Id(transcriptId)
                .orElseGet(AiAnalysis::new);

        analysis.setAnalysisResult(result);
        analysis.setTranscript(transcript);

        AiAnalysis savedAnalysis = analysisRepository.save(analysis);

        // Automatically create tasks from meeting action items.
        try {
            createTasksFromActionItems(result, transcript);
        } catch (Exception e) {
            System.err.println(
                    "Task extraction failed for transcript "
                    + transcriptId + ": " + e.getMessage()
            );
        }

        // Preserve Knowledge Repository extraction.
        try {
            knowledgeService.extractAndSaveKnowledge(transcriptId);
        } catch (Exception e) {
            System.err.println(
                    "Knowledge extraction failed for transcript "
                    + transcriptId + ": " + e.getMessage()
            );
        }

        return savedAnalysis;
    }

    private void createTasksFromActionItems(
            String report,
            Transcript transcript) {

        int headingStart = report.toUpperCase(Locale.ROOT)
                .indexOf("**ACTION ITEMS**");

        if (headingStart == -1) {
            return;
        }

        int contentStart = headingStart + "**ACTION ITEMS**".length();

        int nextHeading = report.indexOf("**", contentStart);

        String section = nextHeading == -1
                ? report.substring(contentStart)
                : report.substring(contentStart, nextHeading);

        Project project = transcript.getMeeting().getProject();

        if (project == null) {
            return;
        }

        // Keep existing tasks and their manually updated statuses.
        Set<String> existingTitles = new HashSet<>();

        for (Task existing : taskRepository.findByTranscript_Id(transcript.getId())) {
            if (existing.getTitle() != null) {
                existingTitles.add(
                        existing.getTitle().trim().toLowerCase(Locale.ROOT)
                );
            }
        }

        Task currentTask = null;

        for (String line : section.split("\\R")) {

            String value = line.trim();

            if (value.matches("^[-*]\\s*Task\\s*:.*")) {

                if (currentTask != null) {
                    saveTaskIfNew(currentTask, existingTitles);
                }

                currentTask = new Task();

                String title = value.replaceFirst(
                        "^[-*]\\s*Task\\s*:\\s*", ""
                ).trim();

                currentTask.setTitle(title);
                currentTask.setProject(project);
                currentTask.setTranscript(transcript);
                currentTask.setStatus("PENDING");
                currentTask.setDescription(
                        "Automatically extracted from meeting action items."
                );
            }

            else if (currentTask != null
                    && value.matches("(?i)^Assigned To\\s*:.*")) {

                String assignedTo = value.replaceFirst(
                        "(?i)^Assigned To\\s*:\\s*", ""
                ).trim();

                if (!assignedTo.equalsIgnoreCase("Not assigned")) {
                    currentTask.setAssignedTo(assignedTo);
                }
            }

            else if (currentTask != null
                    && value.matches("(?i)^Deadline\\s*:.*")) {

                String deadline = value.replaceFirst(
                        "(?i)^Deadline\\s*:\\s*", ""
                ).trim();

                LocalDate dueDate = parseDeadline(deadline);

                if (dueDate != null) {
                    currentTask.setDueDate(dueDate);
                }
            }

            else if (currentTask != null
                    && value.matches("(?i)^Status\\s*:.*")) {

                String status = value.replaceFirst(
                        "(?i)^Status\\s*:\\s*", ""
                ).trim();

                if (status.equalsIgnoreCase("Completed")) {
                    currentTask.setStatus("COMPLETED");
                } else if (status.equalsIgnoreCase("In Progress")) {
                    currentTask.setStatus("IN_PROGRESS");
                } else {
                    currentTask.setStatus("PENDING");
                }
            }
        }

        if (currentTask != null) {
            saveTaskIfNew(currentTask, existingTitles);
        }
    }

    private void saveTaskIfNew(
            Task task,
            Set<String> existingTitles) {

        if (task.getTitle() == null || task.getTitle().isBlank()) {
            return;
        }

        String normalizedTitle = task.getTitle()
                .trim()
                .toLowerCase(Locale.ROOT);

        if (existingTitles.contains(normalizedTitle)) {
            return;
        }

        taskRepository.save(task);
        existingTitles.add(normalizedTitle);
    }

    private LocalDate parseDeadline(String deadline) {

        if (deadline == null
                || deadline.isBlank()
                || deadline.equalsIgnoreCase("Not specified")) {
            return null;
        }

        String[] formats = {
                "yyyy-MM-dd",
                "dd-MM-yyyy",
                "dd/MM/yyyy"
        };

        for (String format : formats) {
            try {
                return LocalDate.parse(
                        deadline,
                        DateTimeFormatter.ofPattern(format)
                );
            } catch (DateTimeParseException ignored) {
                // Try the next supported date format.
            }
        }

        return null;
    }

    public AiAnalysis getAnalysis(Long transcriptId) {

        return analysisRepository.findByTranscript_Id(transcriptId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "AI analysis not found"
                ));
    }
}
