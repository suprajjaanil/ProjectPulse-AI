
package com.projectpulse.backend.controller;

import com.projectpulse.backend.model.Transcript;
import com.projectpulse.backend.model.TranscriptRequest;
import com.projectpulse.backend.repository.TranscriptRepository;
import com.projectpulse.backend.repository.MeetingRepository;
import com.projectpulse.backend.model.Meeting;

import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/transcripts")
public class TranscriptController {

    private final TranscriptRepository transcriptRepository;
    private final MeetingRepository meetingRepository;

    public TranscriptController(
            TranscriptRepository transcriptRepository,
            MeetingRepository meetingRepository) {
        this.transcriptRepository = transcriptRepository;
        this.meetingRepository = meetingRepository;
    }

    // Save transcript
    @PostMapping
    public Transcript saveTranscript(@RequestBody TranscriptRequest request) {

        Meeting meeting = meetingRepository.findById(request.getMeetingId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Meeting not found"));

        if (request.getTranscriptText() == null ||
                request.getTranscriptText().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Transcript text is required");
        }

        Transcript transcript = new Transcript();
        transcript.setTranscriptText(request.getTranscriptText());
        transcript.setMeeting(meeting);

        return transcriptRepository.save(transcript);
    }

    // Retrieve transcripts belonging to a meeting
    @GetMapping("/meeting/{meetingId}")
    public List<Transcript> getTranscriptsByMeeting(
            @PathVariable Long meetingId) {

        if (!meetingRepository.existsById(meetingId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND, "Meeting not found");
        }

        return transcriptRepository.findByMeeting_Id(meetingId);
    }
}
