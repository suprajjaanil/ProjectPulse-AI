
package com.projectpulse.backend.controller;

import com.projectpulse.backend.model.LiveMeetingSession;
import com.projectpulse.backend.model.LiveMeetingUpdateRequest;
import com.projectpulse.backend.service.LiveMeetingService;

import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/live-meetings")
@CrossOrigin(origins = "*")
public class LiveMeetingController {

    private final LiveMeetingService liveMeetingService;

    public LiveMeetingController(LiveMeetingService liveMeetingService) {
        this.liveMeetingService = liveMeetingService;
    }

    @GetMapping
    public List<LiveMeetingSession> getAllSessions() {
        return liveMeetingService.getAllSessions();
    }

    @GetMapping("/{meetingId}")
    public LiveMeetingSession getSession(@PathVariable Long meetingId) {
        return liveMeetingService.getSession(meetingId);
    }

    @PostMapping("/{meetingId}/start")
    public LiveMeetingSession startMeeting(@PathVariable Long meetingId) {
        return liveMeetingService.startMeeting(meetingId);
    }

    @PutMapping("/{meetingId}")
    public LiveMeetingSession updateSession(
            @PathVariable Long meetingId,
            @RequestBody LiveMeetingUpdateRequest request) {
        return liveMeetingService.updateSession(meetingId, request);
    }
    @PostMapping("/{meetingId}/end")
public LiveMeetingSession endMeeting(@PathVariable Long meetingId) {
    return liveMeetingService.endMeeting(meetingId);
}
}

