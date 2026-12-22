                  Structured meeting intelligence and project progress.
                </p>
              </div>
            </div>

            {reports.length === 0 ? (
              <div className="empty-state">
                AI reports will appear here after meeting analysis.
              </div>
            ) : (
              reports.map((item, index) =>
                renderReport(item, index)
              )
            )}
          </section>
        )}

        {/* TASK MANAGEMENT */}

        {activePage === "Task Management" &&
          renderTaskManagement()}

        {/* KNOWLEDGE REPOSITORY */}

        {activePage === "Knowledge Repository" &&
          renderKnowledgeRepository()}

        {/* AI KNOWLEDGE SEARCH */}

        {activePage === "AI Knowledge Search" &&
          renderKnowledgeSearch()}

        {/* CREATE MEETING MODAL */}

        {showMeetingForm && (
          <div className="modal-overlay">
            <div className="modal">
              <h2>Create Meeting</h2>

              <label>Meeting title</label>

              <input
                value={meetingTitle}
                onChange={(e) =>
                  setMeetingTitle(e.target.value)
                }
                placeholder="Enter meeting title"
              />

              <label>Select Project</label>

              <select
                value={projectId}
                onChange={(e) =>
                  setProjectId(e.target.value)
                }
              >
                <option value="">-- Select project --</option>

                {projects.map((project) => (
                  <option
                    key={project.id}
                    value={project.id}
                  >
                    {project.name || project.title}
                  </option>
                ))}
              </select>

              <div className="modal-actions">
                <button
                  className="secondary-btn"
                  onClick={() => setShowMeetingForm(false)}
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
