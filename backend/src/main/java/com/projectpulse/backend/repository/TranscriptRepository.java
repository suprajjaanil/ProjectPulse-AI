
package com.projectpulse.backend.repository;

import com.projectpulse.backend.model.Transcript;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TranscriptRepository
        extends JpaRepository<Transcript, Long> {

    List<Transcript> findByMeeting_Id(Long meetingId);
}
