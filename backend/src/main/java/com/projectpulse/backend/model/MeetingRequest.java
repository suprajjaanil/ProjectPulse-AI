
package com.projectpulse.backend.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

public class MeetingRequest {

    @NotNull(message = "Project ID is required")
    private Long projectId;

    @NotBlank(message = "Meeting title cannot be empty")
    @Size(max = 200, message = "Title cannot exceed 200 characters")
    private String meetingTitle;

    @NotNull(message = "Meeting date is required")
    private LocalDateTime meetingDate;

    @Size(max = 5000, message = "Description cannot exceed 5000 characters")
    private String description;

    public MeetingRequest() {}

    public Long getProjectId() { return projectId; }
    public void setProjectId(Long projectId) { this.projectId = projectId; }

    public String getMeetingTitle() { return meetingTitle; }
    public void setMeetingTitle(String meetingTitle) {
        this.meetingTitle = meetingTitle;
    }

    public LocalDateTime getMeetingDate() { return meetingDate; }
    public void setMeetingDate(LocalDateTime meetingDate) {
        this.meetingDate = meetingDate;
    }

    public String getDescription() { return description; }
    public void setDescription(String description) {
        this.description = description;
    }
}
