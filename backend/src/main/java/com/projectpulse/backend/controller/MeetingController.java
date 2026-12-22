
package com.projectpulse.backend.controller;

import com.projectpulse.backend.model.Meeting;
import com.projectpulse.backend.model.MeetingRequest;
import com.projectpulse.backend.service.MeetingService;

import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;

import java.util.List;

@RestController
@RequestMapping("/api/meetings")
public class MeetingController {

    private final MeetingService meetingService;

    public MeetingController(MeetingService meetingService) {
        this.meetingService = meetingService;
    }

    @PostMapping
    public Meeting createMeeting(@Valid @RequestBody MeetingRequest request) {
        return meetingService.createMeeting(request);
    }

    @GetMapping
    public List<Meeting> getAllMeetings() {
        return meetingService.getAllMeetings();
    }

    @GetMapping("/{id}")
    public Meeting getMeetingById(@PathVariable Long id) {
        return meetingService.getMeetingById(id);
    }

    @GetMapping("/project/{projectId}")
    public List<Meeting> getMeetingsByProjectId(
            @PathVariable Long projectId) {
        return meetingService.getMeetingsByProjectId(projectId);
    }

    @PutMapping("/{id}")
    public Meeting updateMeeting(
            @PathVariable Long id,
            @Valid @RequestBody MeetingRequest request) {
        return meetingService.updateMeeting(id, request);
    }

    @DeleteMapping("/{id}")
    public String deleteMeeting(@PathVariable Long id) {
        meetingService.deleteMeeting(id);
        return "Meeting deleted successfully with id: " + id;
    }
}

