
package com.projectpulse.backend.service;

import com.projectpulse.backend.model.LiveMeetingSession;
import com.projectpulse.backend.model.LiveMeetingUpdateRequest;
import com.projectpulse.backend.model.Meeting;
import com.projectpulse.backend.repository.LiveMeetingSessionRepository;
import com.projectpulse.backend.repository.MeetingRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class LiveMeetingService {

    private final LiveMeetingSessionRepository sessionRepository;
    private final MeetingRepository meetingRepository;

    public LiveMeetingService(
            LiveMeetingSessionRepository sessionRepository,
            MeetingRepository meetingRepository) {
        this.sessionRepository = sessionRepository;
        this.meetingRepository = meetingRepository;
    }

    public List<LiveMeetingSession> getAllSessions() {
        return sessionRepository.findAll();
    }

    public LiveMeetingSession getSession(Long meetingId) {
        return sessionRepository.findByMeeting_Id(meetingId)
                .orElseThrow(() ->
                        new RuntimeException("Live meeting session not found"));
    }

    @Transactional
    public LiveMeetingSession startMeeting(Long meetingId) {

        Meeting meeting = meetingRepository.findById(meetingId)
                .orElseThrow(() ->
                        new RuntimeException("Meeting not found: " + meetingId));

        LiveMeetingSession session = sessionRepository
                .findWithLockByMeeting_Id(meetingId)
                .orElseGet(LiveMeetingSession::new);

        if (session.getId() == null ||
                !"RUNNING".equals(session.getStatus())) {

            session.setMeeting(meeting);
            session.setStatus("RUNNING");
            session.setStartedAt(LocalDateTime.now());
            session.setEndedAt(null);

            if (session.getNotes() == null) {
                session.setNotes("");
            }

            if (session.getParticipants() == null) {
                session.setParticipants("[]");
            }
        }

        return sessionRepository.save(session);
    }

    @Transactional
    public LiveMeetingSession updateSession(
            Long meetingId,
            LiveMeetingUpdateRequest request) {

        LiveMeetingSession session = sessionRepository
                .findWithLockByMeeting_Id(meetingId)
                .orElseThrow(() ->
                        new RuntimeException("Start the meeting first"));

        if (request.getStatus() != null) {
            session.setStatus(request.getStatus());

            if ("ENDED".equals(request.getStatus())) {
                session.setEndedAt(LocalDateTime.now());
            }
        }

        if (request.getNotes() != null) {
            session.setNotes(request.getNotes());
        }

        if (request.getParticipants() != null) {
            session.setParticipants(request.getParticipants());
        }

        return sessionRepository.save(session);
    }

    @Transactional
    public LiveMeetingSession endMeeting(Long meetingId) {

        LiveMeetingSession session = sessionRepository
                .findWithLockByMeeting_Id(meetingId)
                .orElseThrow(() ->
                        new RuntimeException("Live meeting session not found"));

        session.setStatus("ENDED");
        session.setEndedAt(LocalDateTime.now());

        return sessionRepository.save(session);
    }
}
