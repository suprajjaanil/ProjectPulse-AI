
package com.projectpulse.backend.service;

import com.projectpulse.backend.model.Meeting;
import com.projectpulse.backend.model.MeetingRequest;
import com.projectpulse.backend.model.Project;
import com.projectpulse.backend.repository.MeetingRepository;
import com.projectpulse.backend.repository.ProjectRepository;

import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class MeetingService {

    private final MeetingRepository meetingRepository;
    private final ProjectRepository projectRepository;

    public MeetingService(
            MeetingRepository meetingRepository,
            ProjectRepository projectRepository) {
        this.meetingRepository = meetingRepository;
        this.projectRepository = projectRepository;
    }

    public Meeting createMeeting(MeetingRequest request) {

        Project project = projectRepository.findById(request.getProjectId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Project not found"));

        Meeting meeting = new Meeting();
        meeting.setMeetingTitle(request.getMeetingTitle());
        meeting.setMeetingDate(request.getMeetingDate());
        meeting.setDescription(request.getDescription());
        meeting.setProject(project);

        return meetingRepository.save(meeting);
    }

    public List<Meeting> getAllMeetings() {
        return meetingRepository.findAll();
    }

    public Meeting getMeetingById(Long id) {
        return meetingRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Meeting not found with id: " + id));
    }

    public List<Meeting> getMeetingsByProjectId(Long projectId) {

        if (!projectRepository.existsById(projectId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND, "Project not found");
        }

        return meetingRepository.findByProject_Id(projectId);
    }

    public Meeting updateMeeting(Long id, MeetingRequest request) {

        Meeting existingMeeting = getMeetingById(id);

        Project project = projectRepository.findById(request.getProjectId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Project not found"));

        existingMeeting.setMeetingTitle(request.getMeetingTitle());
        existingMeeting.setMeetingDate(request.getMeetingDate());
        existingMeeting.setDescription(request.getDescription());
        existingMeeting.setProject(project);

        return meetingRepository.save(existingMeeting);
    }

    public void deleteMeeting(Long id) {
        if (!meetingRepository.existsById(id)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND, "Meeting not found with id: " + id);
        }

        meetingRepository.deleteById(id);
    }
}
