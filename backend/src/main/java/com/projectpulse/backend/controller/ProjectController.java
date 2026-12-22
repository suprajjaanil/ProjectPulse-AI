
package com.projectpulse.backend.controller;

import com.projectpulse.backend.model.Project;
import com.projectpulse.backend.model.ProjectRequest;
import com.projectpulse.backend.service.ProjectService;

import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;

import java.util.List;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {

    private final ProjectService projectService;

    public ProjectController(ProjectService projectService) {
        this.projectService = projectService;
    }

    // Create a new project
    @PostMapping
    public Project createProject(@Valid @RequestBody ProjectRequest request) {

        Project project = new Project(
                request.getProjectName(),
                request.getDescription()
        );

        return projectService.createProject(project);
    }

    // Get all projects
    @GetMapping
    public List<Project> getAllProjects() {
        return projectService.getAllProjects();
    }

    // Get a project by ID
    @GetMapping("/{id}")
    public Project getProjectById(@PathVariable Long id) {
        return projectService.getProjectById(id);
    }

    // Update an existing project
    @PutMapping("/{id}")
    public Project updateProject(
            @PathVariable Long id,
            @Valid @RequestBody ProjectRequest request) {

        Project updatedProject = new Project(
                request.getProjectName(),
                request.getDescription()
        );

        return projectService.updateProject(id, updatedProject);
    }

    // Delete an existing project
    @DeleteMapping("/{id}")
    public String deleteProject(@PathVariable Long id) {

        projectService.deleteProject(id);

        return "Project deleted successfully with id: " + id;
    }
}
