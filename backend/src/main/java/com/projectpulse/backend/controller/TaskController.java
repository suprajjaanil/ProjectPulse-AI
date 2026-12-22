package com.projectpulse.backend.controller;

import com.projectpulse.backend.model.*;
import com.projectpulse.backend.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/tasks")
@CrossOrigin(origins = "http://localhost:5173")
public class TaskController {

    private final TaskRepository taskRepository;
    private final ProjectRepository projectRepository;
    private final TranscriptRepository transcriptRepository;

    public TaskController(
            TaskRepository taskRepository,
            ProjectRepository projectRepository,
            TranscriptRepository transcriptRepository) {
        this.taskRepository = taskRepository;
        this.projectRepository = projectRepository;
        this.transcriptRepository = transcriptRepository;
    }

    @GetMapping
    public List<Task> getAllTasks() {
        return taskRepository.findAll();
    }

    @GetMapping("/project/{projectId}")
    public List<Task> getProjectTasks(@PathVariable Long projectId) {
        return taskRepository.findByProject_Id(projectId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Task createTask(@RequestBody TaskRequest request) {
        if (request.getTitle() == null || request.getTitle().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Task title is required");
        }

        Project project = projectRepository.findById(request.getProjectId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Project not found"));

        Task task = new Task();
        task.setTitle(request.getTitle().trim());
        task.setDescription(request.getDescription());
        task.setAssignedTo(request.getAssignedTo());
        task.setDueDate(request.getDueDate());
        task.setProject(project);

        if (request.getTranscriptId() != null) {
            Transcript transcript = transcriptRepository.findById(request.getTranscriptId())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Transcript not found"));
            task.setTranscript(transcript);
        }

        return taskRepository.save(task);
    }

    @PutMapping("/{taskId}/status")
    public Task updateTaskStatus(
            @PathVariable Long taskId,
            @RequestBody Map<String, String> request) {

        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Task not found"));

        String status = request.get("status");

        if (status == null ||
                !List.of("PENDING", "IN_PROGRESS", "COMPLETED").contains(status)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Status must be PENDING, IN_PROGRESS or COMPLETED");
        }

        task.setStatus(status);
        return taskRepository.save(task);
    }

    @DeleteMapping("/{taskId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTask(@PathVariable Long taskId) {
        if (!taskRepository.existsById(taskId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Task not found");
        }
        taskRepository.deleteById(taskId);
    }

    @GetMapping("/project/{projectId}/progress")
    public Map<String, Object> getProjectProgress(@PathVariable Long projectId) {
        List<Task> tasks = taskRepository.findByProject_Id(projectId);

        long total = tasks.size();
        long completed = tasks.stream()
                .filter(t -> "COMPLETED".equals(t.getStatus())).count();
        long inProgress = tasks.stream()
                .filter(t -> "IN_PROGRESS".equals(t.getStatus())).count();
        long pending = tasks.stream()
                .filter(t -> "PENDING".equals(t.getStatus())).count();

        int percentage = total == 0 ? 0 : (int) Math.round(completed * 100.0 / total);

        return Map.of(
                "totalTasks", total,
                "completed", completed,
                "inProgress", inProgress,
                "pending", pending,
                "completionPercentage", percentage
        );
    }
}
