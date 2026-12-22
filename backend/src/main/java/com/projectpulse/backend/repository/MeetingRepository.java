
package com.projectpulse.backend.repository;

import com.projectpulse.backend.model.Meeting;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MeetingRepository extends JpaRepository<Meeting, Long> {

    List<Meeting> findByProject_Id(Long projectId);
}
