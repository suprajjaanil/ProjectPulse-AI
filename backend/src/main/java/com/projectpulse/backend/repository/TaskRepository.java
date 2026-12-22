package com.projectpulse.backend.repository;

import com.projectpulse.backend.model.Task;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface TaskRepository extends JpaRepository<Task, Long> {
    List<Task> findByProject_Id(Long projectId);
    List<Task> findByTranscript_Id(Long transcriptId);
}
