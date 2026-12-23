
import { useEffect, useState } from "react";
import LiveMeeting from "./LiveMeeting.jsx";
import "./App.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:8080";
const TRANSCRIPTION_API =
  import.meta.env.VITE_TRANSCRIPTION_API_URL || "http://127.0.0.1:8000";

async function apiFetch(url, options = {}) {
  return fetch(url, {
    ...options,
    headers: {
      "ngrok-skip-browser-warning": "true",
      ...(options.headers || {}),
    },
  });
}

// -------------------- DATE HELPERS --------------------

function formatDate(value) {
  if (!value) return "Not specified";
  const date = new Date(value);
  if (isNaN(date.getTime())) return String(value);

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatDateTime(value) {
  if (!value) return "Not available";
  const date = new Date(value);
  if (isNaN(date.getTime())) return String(value);

  return (
    date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }) +
    " " +
    date.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    })
  );
}

// -------------------- REPORT PARSER --------------------

const SECTION_ALIASES = {
  summary: ["MEETING SUMMARY", "SUMMARY"],
  decisions: ["KEY DECISIONS", "DECISIONS"],
  actions: ["ACTION ITEMS", "TASKS", "ACTION ITEM"],
  responsible: ["RESPONSIBLE PERSONS", "RESPONSIBLE PERSON", "OWNERS"],
  deadlines: ["DEADLINES", "TIMELINES"],
  progress: ["PROJECT UPDATE", "PROJECT PROGRESS", "PROGRESS UPDATE"],
  blockers: ["BLOCKERS", "ISSUES", "RISKS"],
};

function cleanText(text) {
  return String(text || "")
    .replace(/\*\*/g, "")
    .replace(/^#{1,6}\s*/gm, "")
    .trim();
}

function extractSections(text) {
  const sections = {};
  if (!text) return sections;

  const headingMap = {};

  Object.entries(SECTION_ALIASES).forEach(([key, aliases]) => {
    aliases.forEach((alias) => {
      headingMap[alias] = key;
    });
  });

  let currentSection = "summary";
  sections.summary = [];

  for (const line of cleanText(text).split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const heading = trimmed
      .replace(/[:\-]+$/, "")
      .trim()
      .toUpperCase();

    if (headingMap[heading]) {
      currentSection = headingMap[heading];
      if (!sections[currentSection]) sections[currentSection] = [];
      continue;
    }

    if (!sections[currentSection]) sections[currentSection] = [];
    sections[currentSection].push(trimmed);
  }

  Object.keys(sections).forEach((key) => {
    sections[key] = sections[key].join("\n").trim();
  });

  return sections;
}

function splitItems(text) {
  if (!text) return [];

  return text
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^\s*[-*•]\s*/, "")
        .replace(/^\s*\d+[.)]\s*/, "")
        .trim()
    )
    .filter(Boolean);
}

function parseActionItem(item) {
  let task = item;
  let owner = "Unassigned";
  let deadline = "Not specified";

  const ownerMatch = item.match(
    /^([A-Za-z][A-Za-z\s.'-]{0,40}):\s*(.+)$/
  );

  if (ownerMatch) {
    owner = ownerMatch[1].trim();
    task = ownerMatch[2].trim();
  }

  const deadlineMatch = task.match(
    /\b(?:by|deadline:|due:)\s*(.+)$/i
  );

  if (deadlineMatch) {
    deadline = deadlineMatch[1].trim();
    task = task.replace(deadlineMatch[0], "").trim();
  }

  return { task, owner, deadline };
}

function getReportText(report) {
  if (typeof report === "string") return report;
  if (report?.analysisResult) return report.analysisResult;
  if (report?.content) return report.content;
  if (report?.result) return report.result;
  if (report?.analysis) return report.analysis;
  return "";
}

// -------------------- APP --------------------

function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [projects, setProjects] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [projectForm, setProjectForm] = useState({ projectName: "", description: "" });
  const [projectError, setProjectError] = useState("");
  const [projectSaving, setProjectSaving] = useState(false);
  const [selectedMeeting, setSelectedMeeting] = useState("");
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [reports, setReports] = useState([]);

  // MEETING FORM

  const [showMeetingForm, setShowMeetingForm] = useState(false);
  const [meetingTitle, setMeetingTitle] = useState("");
  const [projectId, setProjectId] = useState("");
  const [meetingDate, setMeetingDate] = useState("");

  // NOTIFICATIONS AND ACTIVITY

  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [activities, setActivities] = useState([]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  function addNotification(title, message) {
    setNotifications((previous) => [
      {
        id: Date.now() + Math.random(),
        title,
        message,
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        read: false,
      },
      ...previous,
    ]);
  }

  function addActivity(message) {
    setActivities((previous) =>
      [
        {
          id: Date.now() + Math.random(),
          message,
          time: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
        ...previous,
      ].slice(0, 8)
    );
  }

  function markAllNotificationsRead() {
    setNotifications((previous) =>
      previous.map((item) => ({ ...item, read: true }))
    );
  }

  // KNOWLEDGE REPOSITORY

  const [knowledgeItems, setKnowledgeItems] = useState([]);
  const [knowledgeLoading, setKnowledgeLoading] = useState(false);
  const [knowledgeError, setKnowledgeError] = useState("");
  const [knowledgeSearch, setKnowledgeSearch] = useState("");
  const [knowledgeCategory, setKnowledgeCategory] = useState("ALL");

  // AI KNOWLEDGE SEARCH

  const [knowledgeQuestion, setKnowledgeQuestion] = useState("");
  const [knowledgeAnswer, setKnowledgeAnswer] = useState("");
  const [knowledgeSearchLoading, setKnowledgeSearchLoading] = useState(false);
  const [knowledgeSearchError, setKnowledgeSearchError] = useState("");

  // TASK MANAGEMENT

  const [tasks, setTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [taskError, setTaskError] = useState("");
  const [taskProjectFilter, setTaskProjectFilter] = useState("ALL");
  const [showTaskForm, setShowTaskForm] = useState(false);

  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    assignedTo: "",
    dueDate: "",
    projectId: "",
    transcriptId: "",
  });

  // -------------------- LOAD DASHBOARD DATA --------------------

  async function loadData() {
    try {
      const [p, m] = await Promise.all([
        apiFetch(`${API}/api/projects`),
        apiFetch(`${API}/api/meetings`),
      ]);

      if (!p.ok || !m.ok) {
        throw new Error("Could not load dashboard");
      }

      const projectData = await p.json();
      const meetingData = await m.json();

      setProjects(Array.isArray(projectData) ? projectData : []);
      setMeetings(Array.isArray(meetingData) ? meetingData : []);
    } catch (error) {
      console.error("Dashboard loading error:", error);
      setStatus("Dashboard data could not be loaded.");
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  // -------------------- CREATE PROJECT --------------------

  async function createProject() {
    const projectName = projectForm.projectName.trim();
    if (!projectName) {
      setProjectError("Enter a project name.");
      return;
    }

    setProjectSaving(true);
    setProjectError("");
    try {
      const response = await apiFetch(`${API}/api/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName,
          description: projectForm.description.trim(),
        }),
      });
      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || `Project creation failed (${response.status})`);
      }

      setProjectForm({ projectName: "", description: "" });
      setShowProjectForm(false);
      addNotification("Project created", projectName);
      addActivity(`New project created: ${projectName}`);
      await loadData();
    } catch (error) {
      setProjectError(error.message || "Could not create project.");
    } finally {
      setProjectSaving(false);
    }
  }

  // -------------------- LOAD KNOWLEDGE --------------------

  async function loadKnowledge() {
    setKnowledgeLoading(true);
    setKnowledgeError("");

    try {
      const response = await apiFetch(`${API}/api/knowledge`);

      if (!response.ok) {
        throw new Error(`Could not load knowledge (${response.status})`);
      }

      const data = await response.json();
      setKnowledgeItems(Array.isArray(data) ? data : []);
    } catch (error) {
      setKnowledgeError(error.message);
    } finally {
      setKnowledgeLoading(false);
    }
  }

  useEffect(() => {
    if (activePage === "Knowledge Repository") {
      loadKnowledge();
    }
  }, [activePage]);

  // -------------------- AI KNOWLEDGE SEARCH --------------------

  async function askKnowledgeQuestion() {
    const question = knowledgeQuestion.trim();

    if (!question) {
      setKnowledgeSearchError("Please enter a question first.");
      return;
    }

    setKnowledgeSearchLoading(true);
    setKnowledgeSearchError("");
    setKnowledgeAnswer("");

    try {
      const response = await apiFetch(`${API}/api/knowledge-search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Knowledge search failed (${response.status}): ${errorText}`
        );
      }

      const data = await response.json();

      if (!data.answer) {
        throw new Error("The AI did not return an answer.");
      }

      setKnowledgeAnswer(data.answer);
    } catch (error) {
      setKnowledgeSearchError(
        error.message || "Could not connect to AI Knowledge Search."
      );
    } finally {
      setKnowledgeSearchLoading(false);
    }
  }

  function askSuggestedQuestion(question) {
    setKnowledgeQuestion(question);
    setKnowledgeAnswer("");
    setKnowledgeSearchError("");
  }

  // -------------------- CREATE MEETING --------------------

  async function createMeeting() {
    if (!meetingTitle.trim() || !projectId || !meetingDate) {
      setStatus("Please enter meeting title, select project and choose date and time.");
      return;
    }

    const createdTitle = meetingTitle.trim();

    try {
      setStatus("Creating meeting...");

      const response = await apiFetch(`${API}/api/meetings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meetingTitle: createdTitle,
          projectId: Number(projectId),
          meetingDate:
            meetingDate.length === 16
              ? `${meetingDate}:00`
              : meetingDate,
          description: "",
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(error || `HTTP ${response.status}`);
      }

      setMeetingTitle("");
      setProjectId("");
      setMeetingDate("");
      setShowMeetingForm(false);
      setStatus("Meeting created successfully!");

      addNotification(
        "Meeting created",
        `${createdTitle} was added successfully.`
      );

      addActivity(`New meeting created: ${createdTitle}`);

      await loadData();
    } catch (error) {
      console.error("Meeting creation failed:", error);
      setStatus(`Meeting creation failed: ${error.message}`);
    }
  }

  // -------------------- AUDIO / VIDEO UPLOAD --------------------

  async function uploadRecording() {
    if (!selectedMeeting) {
      setStatus("Please select a meeting.");
      return;
    }

    if (!file) {
      setStatus("Please choose an audio or video file.");
      return;
    }

    setLoading(true);
    setStatus("Uploading file for transcription...");

    try {
      const isVideo = file.type.startsWith("video/");
      const isAudio = file.type.startsWith("audio/");

      if (!isVideo && !isAudio) {
        throw new Error("Please select a valid audio or video file.");
      }

      const uploadedFileName = file.name;
      const formData = new FormData();
      formData.append("file", file);

      const transcriptionUrl = isVideo
        ? `${TRANSCRIPTION_API}/transcribe-video`
        : `${TRANSCRIPTION_API}/transcribe`;

      let transcriptionResponse;

      try {
        transcriptionResponse = await fetch(transcriptionUrl, {
          method: "POST",
          body: formData,
        });
      } catch (networkError) {
        throw new Error(
          "Cannot connect to transcription service at port 8000. Check whether FastAPI is running."
        );
      }

      if (!transcriptionResponse.ok) {
        const errorBody = await transcriptionResponse.text();
        throw new Error(
          `Transcription service error (${transcriptionResponse.status}): ${errorBody}`
        );
      }

      const transcriptionData = await transcriptionResponse.json();

      if (transcriptionData.error) {
        throw new Error(transcriptionData.error);
      }

      const transcriptText = transcriptionData.transcript;

      if (!transcriptText || !transcriptText.trim()) {
        throw new Error(
          "No speech was detected. Please try another recording."
        );
      }

      setStatus("Transcription successful. Saving transcript...");

      const saveResponse = await apiFetch(`${API}/api/transcripts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meetingId: Number(selectedMeeting),
          transcriptText,
        }),
      });

      if (!saveResponse.ok) {
        const saveError = await saveResponse.text();
        throw new Error(
          `Transcript saving failed (${saveResponse.status}): ${saveError}`
        );
      }

      const saved = await saveResponse.json();

      if (!saved.id) {
        throw new Error("No transcript ID was returned.");
      }

      setStatus("Transcript saved. Generating AI report...");

      const analysisResponse = await fetch(
        `${API}/api/ai/transcripts/${saved.id}/analyze`,
        { method: "POST" }
      );

      if (!analysisResponse.ok) {
        const analysisError = await analysisResponse.text();
        throw new Error(
          `AI report generation failed (${analysisResponse.status}): ${analysisError}`
        );
      }

      setStatus(
        "Success! Transcript, AI report and knowledge extraction completed."
      );

      addNotification(
        "AI report generated",
        `Analysis for ${uploadedFileName} is ready.`
      );

      addActivity(
        `Recording transcribed and AI report generated: ${uploadedFileName}`
      );

      setFile(null);
      setSelectedMeeting("");

      await loadData();
      await loadKnowledge();
      await loadReports();
    } catch (error) {
      setStatus(`Error: ${error.message}`);
      console.error("Upload and analysis error:", error);
    } finally {
      setLoading(false);
    }
  }

  // -------------------- LOAD AI REPORTS --------------------

  async function loadReports() {
    const allReports = [];

    for (const meeting of meetings) {
      try {
        const transcriptResponse = await fetch(
          `${API}/api/transcripts/meeting/${meeting.id}`
        );

        if (!transcriptResponse.ok) continue;

        const transcriptData = await transcriptResponse.json();

        if (!transcriptData?.length) continue;

        const latest = transcriptData[transcriptData.length - 1];

        const reportResponse = await fetch(
          `${API}/api/ai/transcripts/${latest.id}/analysis`
        );

        if (reportResponse.ok) {
          const report = await reportResponse.json();

          allReports.push({
            meeting,
            report,
            transcript: latest,
          });
        }
      } catch (error) {
        console.error("Could not load report:", meeting.id, error);
      }
    }

    setReports(allReports);
  }

  useEffect(() => {
    if (meetings.length > 0) {
      loadReports();
    } else {
      setReports([]);
    }
  }, [meetings]);

  // -------------------- TASK MANAGEMENT --------------------

  async function loadTasks() {
    setTasksLoading(true);
    setTaskError("");

    try {
      const response = await apiFetch(`${API}/api/tasks`);

      if (!response.ok) {
        throw new Error(`Could not load tasks (${response.status})`);
      }

      const data = await response.json();
      setTasks(Array.isArray(data) ? data : []);
    } catch (error) {
      setTaskError(error.message || "Could not load tasks.");
    } finally {
      setTasksLoading(false);
    }
  }

  useEffect(() => {
    if (activePage === "Task Management") {
      loadTasks();
    }
  }, [activePage]);

  async function createTask() {
    if (!taskForm.title.trim() || !taskForm.projectId) {
      setTaskError("Enter a task title and select a project.");
      return;
    }

    setTaskError("");

    try {
      const response = await apiFetch(`${API}/api/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: taskForm.title.trim(),
          description: taskForm.description.trim(),
          assignedTo: taskForm.assignedTo.trim(),
          dueDate: taskForm.dueDate || null,
          projectId: Number(taskForm.projectId),
          transcriptId: taskForm.transcriptId.trim()
            ? Number(taskForm.transcriptId)
            : null,
        }),
      });

      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || `Task creation failed (${response.status})`);
      }

      addNotification("Task created", taskForm.title.trim());
      addActivity(`New task created: ${taskForm.title.trim()}`);

      setTaskForm({
        title: "",
        description: "",
        assignedTo: "",
        dueDate: "",
        projectId: "",
        transcriptId: "",
      });

      setShowTaskForm(false);
      await loadTasks();
    } catch (error) {
      setTaskError(error.message || "Could not create task.");
    }
  }

  async function updateTaskStatus(taskId, newStatus) {
    setTaskError("");

    try {
      const response = await apiFetch(`${API}/api/tasks/${taskId}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || `Status update failed (${response.status})`);
      }

      await loadTasks();
    } catch (error) {
      setTaskError(error.message || "Could not update task status.");
    }
  }

  async function deleteTask(taskId) {
    if (!window.confirm("Delete this task?")) return;

    setTaskError("");

    try {
      const response = await apiFetch(`${API}/api/tasks/${taskId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || `Task deletion failed (${response.status})`);
      }

      await loadTasks();
    } catch (error) {
      setTaskError(error.message || "Could not delete task.");
    }
  }

  // -------------------- UPCOMING MEETINGS --------------------

  const upcomingMeetings = meetings
    .filter((meeting) => {
      const value =
        meeting.meetingDate || meeting.date || meeting.startTime;

      if (!value) return false;

      const date = new Date(value);
      return !isNaN(date.getTime()) && date >= new Date();
    })
    .sort((a, b) => {
      const dateA = new Date(
        a.meetingDate || a.date || a.startTime
      );
      const dateB = new Date(
        b.meetingDate || b.date || b.startTime
      );
      return dateA - dateB;
    })
    .slice(0, 5);

  // -------------------- TASK MANAGEMENT UI --------------------

  function renderTaskManagement() {
    const visibleTasks = tasks.filter((task) =>
      taskProjectFilter === "ALL"
        ? true
        : Number(task.projectId ?? task.project?.id) ===
          Number(taskProjectFilter)
    );

    const completedCount = visibleTasks.filter(
      (task) => task.status === "COMPLETED"
    ).length;

    const inProgressCount = visibleTasks.filter(
      (task) => task.status === "IN_PROGRESS"
    ).length;

    const pendingCount = visibleTasks.filter(
      (task) => task.status === "PENDING"
    ).length;

    const completion = visibleTasks.length
      ? Math.round((completedCount / visibleTasks.length) * 100)
      : 0;

    const inputStyle = {
      width: "100%",
      boxSizing: "border-box",
      marginTop: "7px",
      padding: "12px",
      borderRadius: "9px",
      border: "1px solid rgba(255,255,255,0.14)",
      background: "rgba(0,0,0,0.2)",
      color: "inherit",
      font: "inherit",
    };

    const fieldStyle = {
      display: "block",
      marginBottom: "14px",
      fontSize: "13px",
      fontWeight: "600",
    };

    return (
      <section className="content-card page-card">
        <div className="section-heading" style={{ flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h2>Task Management</h2>
            <p style={{ opacity: 0.7, marginTop: "7px" }}>
              Track action items extracted from meeting discussions and manage
              tasks manually.
            </p>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button
              className="secondary-btn"
              onClick={loadTasks}
              disabled={tasksLoading}
            >
              {tasksLoading ? "Refreshing..." : "↻ Refresh"}
            </button>

            <button
              className="primary-btn"
              onClick={() => setShowTaskForm((current) => !current)}
            >
              {showTaskForm ? "Close Form" : "+ Add Task"}
            </button>
          </div>
        </div>

        {taskError && (
          <div style={{
            margin: "16px 0",
            padding: "13px 15px",
            borderRadius: "10px",
            color: "#ffaaaa",
            background: "rgba(255,70,70,0.08)",
            border: "1px solid rgba(255,100,100,0.25)",
          }}>
            {taskError}
          </div>
        )}

        {showTaskForm && (
          <div style={{
            marginTop: "20px",
            padding: "20px",
            borderRadius: "14px",
            background: "rgba(255,255,255,0.035)",
            border: "1px solid rgba(255,255,255,0.1)",
          }}>
            <h3 style={{ marginTop: 0, marginBottom: "18px" }}>
              Create a Task
            </h3>

            <label style={fieldStyle}>
              Task title *
              <input
                style={inputStyle}
                value={taskForm.title}
                onChange={(e) =>
                  setTaskForm({ ...taskForm, title: e.target.value })
                }
                placeholder="Enter task title"
              />
            </label>

            <label style={fieldStyle}>
              Description
              <textarea
                style={{ ...inputStyle, minHeight: "78px", resize: "vertical" }}
                value={taskForm.description}
                onChange={(e) =>
                  setTaskForm({ ...taskForm, description: e.target.value })
                }
                placeholder="Add task details"
              />
            </label>

            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
              gap: "14px",
            }}>
              <label style={fieldStyle}>
                Assigned to
                <input
                  style={inputStyle}
                  value={taskForm.assignedTo}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, assignedTo: e.target.value })
                  }
                  placeholder="Person responsible"
                />
              </label>

              <label style={fieldStyle}>
                Due date
                <input
                  type="date"
                  style={inputStyle}
                  value={taskForm.dueDate}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, dueDate: e.target.value })
                  }
                />
              </label>

              <label style={fieldStyle}>
                Project *
                <select
                  style={inputStyle}
                  value={taskForm.projectId}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, projectId: e.target.value })
                  }
                >
                  <option value="">-- Select project --</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.projectName || project.name || project.title}
                    </option>
                  ))}
                </select>
              </label>

              <label style={fieldStyle}>
                Transcript ID (optional)
                <input
                  type="number"
                  min="1"
                  style={inputStyle}
                  value={taskForm.transcriptId}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, transcriptId: e.target.value })
                  }
                  placeholder="Link to a transcript"
                />
              </label>
            </div>

            <div style={{
              display: "flex",
              gap: "10px",
              justifyContent: "flex-end",
            }}>
              <button
                className="secondary-btn"
                onClick={() => setShowTaskForm(false)}
              >
                Cancel
              </button>

              <button className="primary-btn" onClick={createTask}>
                Save Task
              </button>
            </div>
          </div>
        )}

        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          gap: "12px",
          marginTop: "22px",
        }}>
          {[
            ["Total Tasks", visibleTasks.length],
            ["Pending", pendingCount],
            ["In Progress", inProgressCount],
            ["Completed", completedCount],
          ].map(([label, value]) => (
            <div key={label} style={{
              padding: "17px",
              borderRadius: "12px",
              background: "rgba(255,255,255,0.035)",
              border: "1px solid rgba(255,255,255,0.08)",
            }}>
              <p style={{ margin: 0, opacity: 0.65, fontSize: "12px" }}>
                {label}
              </p>
              <h2 style={{ margin: "8px 0 0", fontSize: "25px" }}>
                {value}
              </h2>
            </div>
          ))}
        </div>

        <div style={{ marginTop: "20px" }}>
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            gap: "12px",
            alignItems: "center",
            marginBottom: "9px",
          }}>
            <strong style={{ fontSize: "13px" }}>Overall completion</strong>
            <span style={{ fontSize: "13px", opacity: 0.75 }}>
              {completion}%
            </span>
          </div>

          <div style={{
            height: "9px",
            borderRadius: "20px",
            overflow: "hidden",
            background: "rgba(255,255,255,0.1)",
          }}>
            <div style={{
              width: `${completion}%`,
              height: "100%",
              borderRadius: "20px",
              background: "#55c99a",
              transition: "width 0.25s ease",
            }} />
          </div>
        </div>

        <div style={{ marginTop: "24px", maxWidth: "320px" }}>
          <label style={{
            display: "block",
            marginBottom: "8px",
            fontSize: "13px",
          }}>
            Filter by project
          </label>

          <select
            style={inputStyle}
            value={taskProjectFilter}
            onChange={(e) => setTaskProjectFilter(e.target.value)}
          >
            <option value="ALL">All Projects</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.projectName || project.name || project.title}
              </option>
            ))}
          </select>
        </div>

        <div style={{ marginTop: "22px" }}>
          {tasksLoading ? (
            <div className="empty-state">Loading tasks...</div>
          ) : visibleTasks.length === 0 ? (
            <div className="empty-state">
              No tasks found. Generate an AI meeting report to extract action
              items, or add a task manually.
            </div>
          ) : (
            <div style={{ display: "grid", gap: "12px" }}>
              {visibleTasks.map((task) => {
                const relatedProject = projects.find(
                  (project) =>
                    Number(project.id) ===
                    Number(task.projectId ?? task.project?.id)
                );

                return (
                  <article key={task.id} style={{
                    padding: "18px",
                    borderRadius: "13px",
                    background: "rgba(255,255,255,0.03)",
                    border: "1px solid rgba(255,255,255,0.09)",
                  }}>
                    <div style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: "14px",
                      flexWrap: "wrap",
                    }}>
                      <div style={{ flex: "1 1 250px" }}>
                        <h3 style={{ margin: "0 0 8px", fontSize: "16px" }}>
                          {task.title}
                        </h3>

                        {task.description && (
                          <p style={{
                            margin: "0 0 10px",
                            opacity: 0.72,
                            lineHeight: "1.6",
                          }}>
                            {task.description}
                          </p>
                        )}

                        <div style={{
                          display: "flex",
                          gap: "14px",
                          flexWrap: "wrap",
                          fontSize: "12px",
                          opacity: 0.7,
                        }}>
                          <span>
                            Project: {relatedProject?.projectName ||
                              relatedProject?.name ||
                              relatedProject?.title ||
                              `#${task.projectId ?? task.project?.id ?? "—"}`}
                          </span>
                          <span>Assigned: {task.assignedTo || "Unassigned"}</span>
                          <span>Due: {formatDate(task.dueDate)}</span>
                          {task.transcriptId && (
                            <span>Transcript: {task.transcriptId}</span>
                          )}
                        </div>
                      </div>

                      <div style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "9px",
                        flexWrap: "wrap",
                      }}>
                        <select
                          aria-label={`Status for ${task.title}`}
                          value={task.status || "PENDING"}
                          onChange={(e) =>
                            updateTaskStatus(task.id, e.target.value)
                          }
                          style={{
                            padding: "9px 10px",
                            borderRadius: "8px",
                            border: "1px solid rgba(255,255,255,0.14)",
                            background: "#20232b",
                            color: "inherit",
                          }}
                        >
                          <option value="PENDING">Pending</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="COMPLETED">Completed</option>
                        </select>

                        <button
                          className="secondary-btn"
                          onClick={() => deleteTask(task.id)}
                          style={{ color: "#ffaaaa" }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    );
  }

  // -------------------- NAVIGATION --------------------

  const navItems = [
    "Dashboard",
    "Projects",
    "Meetings",
    "Live Meeting",
    "AI Updates",
    "Task Management",
    "Knowledge Repository",
    "AI Knowledge Search",
  ];

  // -------------------- DOWNLOAD REPORT --------------------

  function downloadReport(item) {
    const rawText = getReportText(item.report);

    const reportDate =
      item.report?.generatedAt ||
      item.meeting?.meetingDate ||
      item.meeting?.date ||
      item.meeting?.createdAt;

    const meetingName =
      item.meeting.meetingTitle ||
      item.meeting.title ||
      item.meeting.name ||
      "Untitled Meeting";

    const content = `
PROJECTPULSE AI - MEETING REPORT

Meeting Title: ${meetingName}
Meeting ID: ${item.meeting.id}
Report Generated: ${formatDateTime(reportDate)}
AI Report ID: ${item.report?.id ?? "Not available"}
Transcript ID: ${
      item.report?.transcriptId ??
      item.transcript?.id ??
      "Not available"
    }

==================================================

${rawText || "AI report not available."}

==================================================

Generated by ProjectPulse AI
`;

    const blob = new Blob([content], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    const safeTitle = meetingName
      .replace(/[<>:"/\\|?*]/g, "")
      .replace(/\s+/g, "_");

    link.href = url;
    link.download = `ProjectPulse_${safeTitle}_Report.txt`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  // -------------------- REPORT UI HELPERS --------------------

  const cardStyle = {
    background: "rgba(255,255,255,0.035)",
    border: "1px solid rgba(255,255,255,0.09)",
    borderRadius: "14px",
    padding: "20px",
    marginTop: "16px",
  };

  const headingStyle = {
    fontSize: "15px",
    fontWeight: "700",
    marginBottom: "14px",
    letterSpacing: "0.2px",
  };

  const mutedStyle = {
    opacity: 0.7,
    fontSize: "13px",
  };

  function renderBulletSection(title, text) {
    const items = splitItems(text);

    return (
      <div style={cardStyle}>
        <h4 style={headingStyle}>{title}</h4>
        {items.length === 0 ? (
          <p style={mutedStyle}>Not specified in the meeting.</p>
        ) : (
          <ul style={{ paddingLeft: "22px", margin: 0 }}>
            {items.map((item, index) => (
              <li key={index} style={{
                marginBottom: "10px",
                lineHeight: "1.7",
              }}>
                {item}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  function renderActions(text) {
    const items = splitItems(text).map(parseActionItem);

    return (
      <div style={cardStyle}>
        <h4 style={headingStyle}>Action Items</h4>

        {items.length === 0 ? (
          <p style={mutedStyle}>No action items identified.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{
              width: "100%",
              borderCollapse: "collapse",
              textAlign: "left",
            }}>
              <thead>
                <tr>
                  {["Task", "Responsible Person", "Deadline"].map((heading) => (
                    <th key={heading} style={{
                      padding: "12px",
                      borderBottom: "1px solid rgba(255,255,255,0.12)",
                      fontSize: "12px",
                      opacity: 0.7,
                    }}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => (
                  <tr key={index}>
                    <td style={{
                      padding: "14px 12px",
                      borderBottom: "1px solid rgba(255,255,255,0.07)",
                      lineHeight: "1.6",
                    }}>
                      {item.task}
                    </td>
                    <td style={{
                      padding: "14px 12px",
                      borderBottom: "1px solid rgba(255,255,255,0.07)",
                    }}>
                      {item.owner}
                    </td>
                    <td style={{
                      padding: "14px 12px",
                      borderBottom: "1px solid rgba(255,255,255,0.07)",
                    }}>
                      {item.deadline}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  function renderReport(item, index) {
    const rawText = getReportText(item.report);
    const sections = extractSections(rawText);

    const reportDate =
      item.report?.generatedAt ||
      item.meeting?.meetingDate ||
      item.meeting?.date ||
      item.meeting?.createdAt;

    const meetingName =
      item.meeting.meetingTitle ||
      item.meeting.title ||
      item.meeting.name ||
      "Untitled Meeting";

    return (
      <div
        className="report-card"
        key={item.report?.id || index}
        style={{
          border: "1px solid rgba(255,255,255,0.12)",
          borderRadius: "18px",
          padding: "24px",
          marginBottom: "24px",
        }}
      >
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "16px",
          flexWrap: "wrap",
        }}>
          <div>
            <h3 style={{ fontSize: "20px", marginBottom: "8px" }}>
              {meetingName}
            </h3>
            <p style={mutedStyle}>Meeting ID: {item.meeting.id}</p>
          </div>

          <div style={{
            padding: "10px 14px",
            borderRadius: "10px",
            border: "1px solid rgba(255,255,255,0.12)",
          }}>
            <p style={{
              fontSize: "12px",
              opacity: 0.7,
              marginBottom: "5px",
            }}>
              REPORT GENERATED
            </p>
            <strong>{formatDateTime(reportDate)}</strong>
          </div>
        </div>

        <button
          className="primary-btn"
          style={{ marginTop: "16px" }}
          onClick={() => downloadReport(item)}
        >
          ↓ Download Meeting Report
        </button>

        <div style={cardStyle}>
          <h4 style={headingStyle}>Meeting Summary</h4>
          <p style={{ lineHeight: "1.8", whiteSpace: "pre-wrap" }}>
            {sections.summary || "Summary not available."}
          </p>
        </div>

        {renderBulletSection("Key Decisions", sections.decisions)}
        {renderActions(sections.actions)}
        {renderBulletSection("Responsible Persons", sections.responsible)}
        {renderBulletSection("Deadlines", sections.deadlines)}
        {renderBulletSection("Blockers & Issues", sections.blockers)}

        <div style={cardStyle}>
          <h4 style={headingStyle}>Project Progress Update</h4>
          <p style={{ lineHeight: "1.8", whiteSpace: "pre-wrap" }}>
            {sections.progress || "Project update not available."}
          </p>
        </div>

        <details style={cardStyle}>
          <summary style={{ cursor: "pointer", fontWeight: "700" }}>
            Report Details & Evidence
          </summary>
          <div style={{ marginTop: "15px", lineHeight: "1.8" }}>
            <p><strong>Meeting ID:</strong> {item.meeting.id}</p>
            <p><strong>AI Report ID:</strong> {item.report?.id ?? "Not available"}</p>
            <p>
              <strong>Transcript ID:</strong>{" "}
              {item.report?.transcriptId ?? item.transcript?.id ?? "Not available"}
            </p>
            <p><strong>Generated:</strong> {formatDateTime(reportDate)}</p>
          </div>
        </details>

        <details style={cardStyle}>
          <summary style={{ cursor: "pointer", fontWeight: "700" }}>
            View Original AI Analysis
          </summary>
          <pre style={{
            marginTop: "16px",
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
            lineHeight: "1.7",
            fontSize: "13px",
          }}>
            {rawText || "Original report not available."}
          </pre>
        </details>
      </div>
    );
  }

  // -------------------- KNOWLEDGE REPOSITORY UI --------------------

  function renderKnowledgeRepository() {
    const searchTerm = knowledgeSearch.trim().toLowerCase();

    const filteredItems = knowledgeItems.filter((item) => {
      const matchesCategory =
        knowledgeCategory === "ALL" ||
        item.category?.toUpperCase() === knowledgeCategory;

      const searchableText = [
        item.title,
        item.description,
        item.technologies,
        item.category,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesCategory && searchableText.includes(searchTerm);
    });

    return (
      <section className="content-card page-card">
        <div className="section-heading knowledge-heading">
          <div>
            <h2>Knowledge Repository</h2>
            <p className="knowledge-subtitle">
              Reusable knowledge extracted from your meeting discussions.
            </p>
          </div>

          <button
            className="primary-btn"
            onClick={loadKnowledge}
            disabled={knowledgeLoading}
          >
            {knowledgeLoading ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>

        <div className="knowledge-stats">
          <div className="knowledge-stat">
            <span>Total Knowledge Items</span>
            <strong>{knowledgeItems.length}</strong>
          </div>
          <div className="knowledge-stat">
            <span>Problems</span>
            <strong>{knowledgeItems.filter((i) => i.category?.toUpperCase() === "PROBLEM").length}</strong>
          </div>
          <div className="knowledge-stat">
            <span>Solutions</span>
            <strong>{knowledgeItems.filter((i) => i.category?.toUpperCase() === "SOLUTION").length}</strong>
          </div>
          <div className="knowledge-stat">
            <span>Technologies</span>
            <strong>{knowledgeItems.filter((i) => i.category?.toUpperCase() === "TECHNOLOGY").length}</strong>
          </div>
        </div>

        <div className="knowledge-controls">
          <input
            type="text"
            placeholder="Search knowledge, descriptions or technologies..."
            value={knowledgeSearch}
            onChange={(e) => setKnowledgeSearch(e.target.value)}
          />

          <select
            value={knowledgeCategory}
            onChange={(e) => setKnowledgeCategory(e.target.value)}
          >
            <option value="ALL">All Categories</option>
            <option value="PROBLEM">Problems</option>
            <option value="SOLUTION">Solutions</option>
            <option value="DECISION">Decisions</option>
            <option value="TECHNOLOGY">Technologies</option>
            <option value="LESSON">Lessons</option>
          </select>
        </div>

        {knowledgeLoading ? (
          <div className="empty-state">Loading knowledge...</div>
        ) : knowledgeError ? (
          <div className="knowledge-error">{knowledgeError}</div>
        ) : filteredItems.length === 0 ? (
          <div className="empty-state">
            {knowledgeItems.length === 0
              ? "No knowledge extracted yet. Generate an AI report from a meeting to populate this repository."
              : "No knowledge items match your search or category."}
          </div>
        ) : (
          <div className="knowledge-grid">
            {filteredItems.map((item) => {
              const transcript = item.transcript;
              const meetingId =
                transcript?.meeting?.id ?? transcript?.meetingId;

              const relatedMeeting = meetings.find(
                (meeting) => Number(meeting.id) === Number(meetingId)
              );

              const relatedProjectId =
                relatedMeeting?.project?.id ??
                relatedMeeting?.projectId ??
                transcript?.meeting?.project?.id;

              const relatedProject = projects.find(
                (project) => Number(project.id) === Number(relatedProjectId)
              );

              const category = (item.category || "OTHER").toUpperCase();

              return (
                <article className="knowledge-card" key={item.id}>
                  <div className="knowledge-card-top">
                    <span className={`knowledge-badge ${category.toLowerCase()}`}>
                      {category}
                    </span>
                    <span className="knowledge-id">#{item.id}</span>
                  </div>

                  <h3>{item.title}</h3>
                  <p className="knowledge-description">{item.description}</p>

                  {item.technologies && (
                    <div className="technology-list">
                      <span className="technology-label">TECHNOLOGIES</span>
                      <p>{item.technologies}</p>
                    </div>
                  )}

                  <div className="knowledge-context">
                    <p>
                      <strong>Meeting:</strong>{" "}
                      {relatedMeeting
                        ? relatedMeeting.meetingTitle ||
                          relatedMeeting.title ||
                          relatedMeeting.name ||
                          `Meeting #${meetingId}`
                        : meetingId
                          ? `Meeting #${meetingId}`
                          : "Not linked"}
                    </p>
                    <p>
                      <strong>Project:</strong>{" "}
                      {relatedProject
                        ? relatedProject.projectName ||
                          relatedProject.name ||
                          relatedProject.title
                        : relatedProjectId
                          ? `Project #${relatedProjectId}`
                          : "Not available"}
                    </p>
                    <p><strong>Transcript ID:</strong> {transcript?.id ?? "Not available"}</p>
                    <p><strong>Extracted:</strong> {formatDateTime(item.createdAt)}</p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  // -------------------- AI KNOWLEDGE SEARCH UI --------------------

  function renderKnowledgeSearch() {
    const suggestedQuestions = [
      "Which technologies have we used in our meetings?",
      "What problems have been identified?",
      "What solutions have been discussed?",
      "What important decisions have been made?",
      "What lessons have we learned?",
    ];

    return (
      <section className="content-card page-card">
        <div style={{ marginBottom: "28px" }}>
          <p style={{
            fontSize: "12px",
            letterSpacing: "1.5px",
            opacity: 0.65,
            marginBottom: "10px",
          }}>
            PROJECT INTELLIGENCE
          </p>

          <h2 style={{ fontSize: "26px", marginBottom: "10px" }}>
            AI Knowledge Search
          </h2>

          <p style={{ opacity: 0.7, lineHeight: "1.7" }}>
            Ask questions about your project discussions. ProjectPulse AI
            searches the knowledge extracted from your meetings and generates
            answers using the saved information.
          </p>
        </div>

        <div style={{
          background: "rgba(255,255,255,0.035)",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: "16px",
          padding: "22px",
        }}>
          <label style={{
            display: "block",
            fontWeight: "600",
            marginBottom: "12px",
          }}>
            Ask your project question
          </label>

          <textarea
            value={knowledgeQuestion}
            onChange={(e) => setKnowledgeQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (!knowledgeSearchLoading) askKnowledgeQuestion();
              }
            }}
            placeholder="Example: Which technologies have we used in our meetings?"
            rows={4}
            style={{
              width: "100%",
              boxSizing: "border-box",
              resize: "vertical",
              padding: "15px",
              borderRadius: "10px",
              border: "1px solid rgba(255,255,255,0.15)",
              background: "rgba(0,0,0,0.2)",
              color: "inherit",
              fontSize: "14px",
              lineHeight: "1.6",
              outline: "none",
              fontFamily: "inherit",
            }}
          />

          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
            marginTop: "14px",
          }}>
            <span style={{ opacity: 0.55, fontSize: "12px" }}>
              Press Enter to ask or Shift + Enter for a new line.
            </span>

            <button
              className="primary-btn"
              onClick={askKnowledgeQuestion}
              disabled={knowledgeSearchLoading}
            >
              {knowledgeSearchLoading ? "Searching..." : "✦ Ask ProjectPulse AI"}
            </button>
          </div>
        </div>

        <div style={{ marginTop: "28px" }}>
          <h3 style={{ fontSize: "15px", marginBottom: "14px" }}>
            Suggested Questions
          </h3>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {suggestedQuestions.map((question, index) => (
              <button
                key={index}
                type="button"
                onClick={() => askSuggestedQuestion(question)}
                style={{
                  textAlign: "left",
                  padding: "13px 16px",
                  borderRadius: "10px",
                  border: "1px solid rgba(255,255,255,0.1)",
                  background: "rgba(255,255,255,0.025)",
                  color: "inherit",
                  cursor: "pointer",
                  fontSize: "13px",
                  fontFamily: "inherit",
                }}
              >
                {question}
              </button>
            ))}
          </div>
        </div>

        {knowledgeSearchError && (
          <div style={{
            marginTop: "22px",
            padding: "15px",
            borderRadius: "10px",
            border: "1px solid rgba(255,100,100,0.3)",
            background: "rgba(255,70,70,0.08)",
            color: "#ff9999",
            lineHeight: "1.6",
          }}>
            {knowledgeSearchError}
          </div>
        )}

        {knowledgeSearchLoading && (
          <div style={{
            marginTop: "24px",
            padding: "24px",
            borderRadius: "12px",
            background: "rgba(255,255,255,0.035)",
            border: "1px solid rgba(255,255,255,0.09)",
          }}>
            <p style={{ opacity: 0.75 }}>
              ProjectPulse AI is searching your saved project knowledge...
            </p>
          </div>
        )}

        {knowledgeAnswer && !knowledgeSearchLoading && (
          <div style={{
            marginTop: "26px",
            padding: "22px",
            borderRadius: "14px",
            border: "1px solid rgba(255,255,255,0.13)",
            background: "rgba(255,255,255,0.035)",
          }}>
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "10px",
              marginBottom: "16px",
              flexWrap: "wrap",
            }}>
              <h3 style={{ fontSize: "16px", margin: 0 }}>
                ✦ ProjectPulse AI Answer
              </h3>
              <span style={{
                fontSize: "11px",
                opacity: 0.65,
                border: "1px solid rgba(255,255,255,0.15)",
                padding: "5px 9px",
                borderRadius: "20px",
              }}>
                Based on saved knowledge
              </span>
            </div>

            <div style={{
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              lineHeight: "1.9",
              fontSize: "14px",
            }}>
              {knowledgeAnswer}
            </div>

            <button
              className="secondary-btn"
              style={{ marginTop: "20px" }}
              onClick={() => {
                setKnowledgeQuestion("");
                setKnowledgeAnswer("");
                setKnowledgeSearchError("");
              }}
            >
              Clear Search
            </button>
          </div>
        )}

        {!knowledgeAnswer && !knowledgeSearchLoading && (
          <div style={{
            marginTop: "25px",
            opacity: 0.55,
            fontSize: "12px",
            lineHeight: "1.7",
          }}>
            Answers are generated using the knowledge saved in your Knowledge
            Repository. If a detail is not available in the saved information,
            the AI is instructed to say so rather than inventing an answer.
          </div>
        )}
      </section>
    );
  }

  // -------------------- MAIN UI --------------------

  return (
    <div className="app">

      {/* SIDEBAR */}

      <aside className="sidebar">
        <div className="logo">ProjectPulse AI</div>
        <p className="sidebar-label">WORKSPACE</p>

        {navItems.map((item) => (
          <button
            key={item}
            className={`nav-item ${activePage === item ? "active" : ""}`}
            onClick={() => setActivePage(item)}
          >
            <span>{item}</span>
          </button>
        ))}

        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <p>Turn discussions into project progress.</p>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}

      <main className="main-content">

        {/* TOPBAR WITH NOTIFICATIONS */}

        <header className="topbar">
          <span>{activePage}</span>

          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "18px",
            position: "relative",
          }}>
            <button
              onClick={() => setShowNotifications((value) => !value)}
              aria-label="Notifications"
              style={{
                position: "relative",
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: "10px",
                padding: "10px 13px",
                color: "inherit",
                cursor: "pointer",
                fontSize: "19px",
              }}
            >
              🔔
              {unreadCount > 0 && (
                <span style={{
                  position: "absolute",
                  top: "-7px",
                  right: "-7px",
                  background: "#e45d68",
                  color: "white",
                  borderRadius: "20px",
                  fontSize: "10px",
                  padding: "3px 6px",
                }}>
                  {unreadCount}
                </span>
              )}
            </button>

            <div className="profile">
              <div className="avatar">P</div>
              <span>Workspace</span>
            </div>

            {showNotifications && (
              <div style={{
                position: "absolute",
                top: "55px",
                right: "100px",
                width: "300px",
                maxWidth: "80vw",
                zIndex: 1000,
                padding: "17px",
                borderRadius: "13px",
                background: "#20232b",
                border: "1px solid rgba(255,255,255,0.15)",
                boxShadow: "0 12px 35px rgba(0,0,0,0.4)",
              }}>
                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}>
                  <strong>Notifications</strong>
                  <button
                    onClick={markAllNotificationsRead}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#80cbb0",
                      cursor: "pointer",
                      fontSize: "11px",
                    }}
                  >
                    Mark all read
                  </button>
                </div>

                <div style={{
                  marginTop: "12px",
                  maxHeight: "280px",
                  overflowY: "auto",
                }}>
                  {notifications.length === 0 ? (
                    <p style={{ opacity: 0.6, fontSize: "13px" }}>
                      No notifications yet.
                    </p>
                  ) : (
                    notifications.map((item) => (
                      <div key={item.id} style={{
                        padding: "12px 0",
                        borderBottom: "1px solid rgba(255,255,255,0.08)",
                        opacity: item.read ? 0.6 : 1,
                      }}>
                        <strong style={{ fontSize: "13px" }}>
                          {item.read ? "✓ " : "● "}{item.title}
                        </strong>
                        <p style={{
                          fontSize: "12px",
                          opacity: 0.75,
                          margin: "5px 0",
                        }}>
                          {item.message}
                        </p>
                        <span style={{ fontSize: "10px", opacity: 0.5 }}>
                          {item.time}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* DASHBOARD */}

        {activePage === "Dashboard" && (
          <>
            <section className="welcome">
              <div>
                <p className="welcome-tag">YOUR PROJECT WORKSPACE</p>
                <h1>Turn meetings into meaningful progress.</h1>
                <p>
                  Keep track of projects, meetings and AI-generated updates.
                </p>
              </div>

              <button
                className="primary-btn"
                onClick={() => {
                  setStatus("");
                  setShowMeetingForm(true);
                }}
              >
                + New Meeting
              </button>
            </section>

            <section className="stats">
              <div className="stat-card">
                <p>Total Projects</p>
                <h2>{projects.length}</h2>
              </div>
              <div className="stat-card">
                <p>Total Meetings</p>
                <h2>{meetings.length}</h2>
              </div>
              <div className="stat-card">
                <p>AI Updates</p>
                <h2>{reports.length}</h2>
              </div>
            </section>

            <section className="content-card">
              <div className="section-heading">
                <h2>Your Projects</h2>
                <button
                  className="secondary-btn"
                  onClick={() => setActivePage("Projects")}
                >
                  View all
                </button>
              </div>

              {projects.length === 0 ? (
                <div className="empty-state">No projects found.</div>
              ) : (
                <div className="project-grid">
                  {projects.map((project) => (
                    <div className="project-card" key={project.id}>
                      <div className="project-icon">P</div>
                      <h3>
                        {project.projectName || project.name || project.title}
                      </h3>
                      <p>{project.description || "Project workspace"}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="content-card">
              <div className="section-heading">
                <h2>Recent Meetings</h2>
                <button
                  className="secondary-btn"
                  onClick={() => setActivePage("Meetings")}
                >
                  View all
                </button>
              </div>

              {meetings.length === 0 ? (
                <div className="empty-state">No meetings yet.</div>
              ) : (
                <div className="meeting-list">
                  {meetings.slice(0, 5).map((meeting) => (
                    <div className="meeting-row" key={meeting.id}>
                      <div className="meeting-icon">M</div>
                      <div>
                        <h3>
                          {meeting.meetingTitle ||
                            meeting.title ||
                            meeting.name}
                        </h3>
                        <p>Meeting #{meeting.id}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* UPCOMING MEETINGS AND RECENT ACTIVITY */}

            <section style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: "18px",
              marginTop: "20px",
            }}>
              <div className="content-card">
                <h2>📅 Upcoming Meetings</h2>

                {upcomingMeetings.length === 0 ? (
                  <p style={{ opacity: 0.65 }}>
                    No upcoming meetings scheduled.
                  </p>
                ) : (
                  upcomingMeetings.map((meeting) => (
                    <div key={meeting.id} style={{
                      padding: "13px 0",
                      borderBottom: "1px solid rgba(255,255,255,0.08)",
                    }}>
                      <strong>
                        {meeting.meetingTitle ||
                          meeting.title ||
                          meeting.name}
                      </strong>
                      <p style={{
                        fontSize: "12px",
                        opacity: 0.65,
                        marginTop: "6px",
                      }}>
                        {formatDateTime(
                          meeting.meetingDate ||
                          meeting.date ||
                          meeting.startTime
                        )}
                      </p>
                    </div>
                  ))
                )}
              </div>

              <div className="content-card">
                <h2>⚡ Recent Activity</h2>

                {activities.length === 0 ? (
                  <p style={{ opacity: 0.65 }}>
                    Your recent project activities will appear here.
                  </p>
                ) : (
                  activities.map((activity) => (
                    <div key={activity.id} style={{
                      padding: "13px 0",
                      borderBottom: "1px solid rgba(255,255,255,0.08)",
                    }}>
                      <p style={{ fontSize: "13px", margin: 0 }}>
                        {activity.message}
                      </p>
                      <span style={{ fontSize: "11px", opacity: 0.55 }}>
                        {activity.time}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </>
        )}

        {/* PROJECTS */}

        {activePage === "Projects" && (
          <section className="content-card page-card">
            <div className="section-heading">
              <div>
                <h2>Your Projects</h2>
                <p style={{ opacity: 0.7 }}>Create and manage your project workspaces.</p>
              </div>
              <button
                className="primary-btn"
                onClick={() => {
                  setProjectError("");
                  setShowProjectForm(true);
                }}
              >
                + New Project
              </button>
            </div>
            {projects.length === 0 ? (
              <div className="empty-state">No projects yet. Create your first project.</div>
            ) : (
              <div className="project-grid">
                {projects.map((project) => (
                  <div className="project-card" key={project.id}>
                    <div className="project-icon">P</div>
                    <h3>
                      {project.projectName || project.name || project.title}
                    </h3>
                    <p>{project.description || "Project workspace"}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* MEETINGS */}

        {activePage === "Meetings" && (
          <>
            <section className="content-card page-card">
              <div className="section-heading">
                <h2>Meetings</h2>
                <button
                  className="primary-btn"
                  onClick={() => {
                    setStatus("");
                    setShowMeetingForm(true);
                  }}
                >
                  + New Meeting
                </button>
              </div>

              {meetings.length === 0 ? (
                <div className="empty-state">No meetings yet.</div>
              ) : (
                meetings.map((meeting) => (
                  <div className="meeting-row" key={meeting.id}>
                    <div className="meeting-icon">M</div>
                    <div>
                      <h3>
                        {meeting.meetingTitle ||
                          meeting.title ||
                          meeting.name}
                      </h3>
                      <p>
                        Meeting #{meeting.id} ·{" "}
                        {formatDateTime(
                          meeting.meetingDate || meeting.date
                        )}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </section>

            <section className="content-card">
              <h2>Upload Recording</h2>

              <label>Select Meeting</label>
              <select
                value={selectedMeeting}
                onChange={(e) => setSelectedMeeting(e.target.value)}
              >
                <option value="">-- Select meeting --</option>
                {meetings.map((meeting) => (
                  <option key={meeting.id} value={meeting.id}>
                    {meeting.meetingTitle ||
                      meeting.title ||
                      meeting.name ||
                      `Meeting ${meeting.id}`}
                  </option>
                ))}
              </select>

              <label>Select Audio or Video</label>
              <input
                type="file"
                accept="audio/*,video/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />

              {file && <p>Selected: {file.name}</p>}

              <button
                className="primary-btn upload-btn"
                disabled={loading}
                onClick={uploadRecording}
              >
                {loading ? "Processing..." : "Upload & Generate Report"}
              </button>

              {status && <p className="status">{status}</p>}
            </section>
          </>
        )}

        {/* AI UPDATES */}

        {activePage === "AI Updates" && (
          <section className="content-card page-card">
            <div className="section-heading">
              <div>
                <h2>AI Project Updates</h2>
                <p style={{ opacity: 0.7 }}>
                  Structured meeting intelligence and project progress.
                </p>
              </div>
            </div>

            {reports.length === 0 ? (
              <div className="empty-state">
                AI reports will appear here after meeting analysis.
              </div>
            ) : (
              reports.map((item, index) => renderReport(item, index))
            )}
          </section>
        )}

        {/* TASK MANAGEMENT */}

        {activePage === "Task Management" && renderTaskManagement()}
        {activePage === "Live Meeting" && (
  <LiveMeeting meetings={meetings} />
)}

        {/* KNOWLEDGE REPOSITORY */}

        {activePage === "Knowledge Repository" && renderKnowledgeRepository()}

        {/* AI KNOWLEDGE SEARCH */}

        {activePage === "AI Knowledge Search" && renderKnowledgeSearch()}

        {/* CREATE PROJECT MODAL */}

        {showProjectForm && (
          <div className="modal-overlay">
            <div className="modal">
              <h2>Create Project</h2>
              <label>Project name</label>
              <input
                value={projectForm.projectName}
                onChange={(e) => setProjectForm((p) => ({ ...p, projectName: e.target.value }))}
                placeholder="Enter project name"
                maxLength={150}
              />
              <label>Description</label>
              <textarea
                value={projectForm.description}
                onChange={(e) => setProjectForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="What is this project about?"
                rows={4}
                maxLength={1000}
              />
              {projectError && <p className="status">{projectError}</p>}
              <div className="modal-actions">
                <button
                  className="secondary-btn"
                  onClick={() => {
                    setShowProjectForm(false);
                    setProjectError("");
                  }}
                  disabled={projectSaving}
                >
                  Cancel
                </button>
                <button className="primary-btn" onClick={createProject} disabled={projectSaving}>
                  {projectSaving ? "Creating..." : "Create Project"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CREATE MEETING MODAL */}

        {showMeetingForm && (
          <div className="modal-overlay">
            <div className="modal">
              <h2>Create Meeting</h2>

              <label>Meeting title</label>
              <input
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                placeholder="Enter meeting title"
              />

              <label>Select Project</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
              >
                <option value="">-- Select project --</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.projectName || project.name || project.title}
                  </option>
                ))}
              </select>

              <label>Meeting Date and Time</label>
              <input
                type="datetime-local"
                value={meetingDate}
                onChange={(e) => setMeetingDate(e.target.value)}
              />

              {status && (
                <p className="status" style={{ marginTop: "12px" }}>
                  {status}
                </p>
              )}

              <div className="modal-actions">
                <button
                  className="secondary-btn"
                  onClick={() => {
                    setShowMeetingForm(false);
                    setStatus("");
                  }}
                >
                  Cancel
                </button>

                <button
                  className="primary-btn"
                  onClick={createMeeting}
                >
                  Create
                </button>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}

export default App;
