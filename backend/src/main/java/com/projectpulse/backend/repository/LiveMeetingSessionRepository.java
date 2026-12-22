
package com.projectpulse.backend.repository;

import com.projectpulse.backend.model.LiveMeetingSession;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import jakarta.persistence.LockModeType;
import java.util.Optional;

public interface LiveMeetingSessionRepository
        extends JpaRepository<LiveMeetingSession, Long> {

    Optional<LiveMeetingSession> findByMeeting_Id(Long meetingId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<LiveMeetingSession> findWithLockByMeeting_Id(Long meetingId);
}
