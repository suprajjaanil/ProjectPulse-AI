
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:8080";
const configuredFrontendUrl = import.meta.env.VITE_FRONTEND_URL || "";
const isLocalFrontend = /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);
const PUBLIC_FRONTEND_URL = (
  isLocalFrontend && configuredFrontendUrl && !/localhost|127\.0\.0\.1/i.test(configuredFrontendUrl)
    ? configuredFrontendUrl
    : window.location.origin
).replace(/\/$/, "");

const panel = {
  background: "rgba(255,255,255,0.035)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "14px",
  padding: "20px",
};

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px",
  borderRadius: "9px",
  border: "1px solid rgba(255,255,255,0.15)",
  background: "#20232b",
  color: "white",
  font: "inherit",
};

const buttonStyle = {
  border: "1px solid rgba(255,255,255,.16)",
  borderRadius: "8px",
  padding: "10px 13px",
  cursor: "pointer",
  color: "white",
  background: "rgba(255,255,255,.08)",
  font: "inherit",
};

const parsePeople = (value) => {
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const normalize = (data) =>
  data ? { ...data, participants: parsePeople(data.participants) } : null;

const duration = (seconds = 0) => {
  const s = Math.max(0, Number(seconds) || 0);
  return [
    Math.floor(s / 3600),
    Math.floor((s % 3600) / 60),
    s % 60,
  ].map((n) => String(n).padStart(2, "0")).join(":");
};

export default function LiveMeeting({ meetings = [] }) {
  const initialRoom =
    new URLSearchParams(window.location.search).get("joinMeeting") || "";

  const [selectedMeeting, setSelectedMeeting] = useState(initialRoom);
  const [session, setSession] = useState(null);
  const [participantName, setParticipantName] = useState("");
  const [myName, setMyName] = useState("");
  const [notes, setNotes] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [notifyPerson, setNotifyPerson] = useState("");

  const notesRef = useRef(null);
  const notifiedRef = useRef(new Set());

  const participants = session?.participants || [];

  const activeSession =
    session?.active === true || session?.status === "RUNNING";

  const meetingId = session?.meetingId || selectedMeeting;

  const meeting = useMemo(
    () => meetings.find((m) => String(m.id) === String(meetingId)),
    [meetings, meetingId]
  );

  const meetingTitle =
    meeting?.meetingTitle ||
    meeting?.title ||
    meeting?.name ||
    `Meeting ${meetingId || ""}`;

  const isInvitee = Boolean(initialRoom);

  const request = async (url, options = {}) => {
    const response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        "ngrok-skip-browser-warning": "true",
        ...(options.headers || {}),
      },
    });

    const body = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        body.message || body.error || `Request failed (${response.status})`
      );
    }

    return body;
  };

  
const loadSession = useCallback(async (id, quiet = false) => {
  if (!id) return;

  try {
    const response = await fetch(`${API}/api/live-meetings/${id}`, {
  headers: {
    "ngrok-skip-browser-warning": "true"
  }
});

    if (!response.ok) {
      throw new Error(`Server returned ${response.status}`);
    }

    const rawData = await response.json();
    const data = normalize(rawData);

    setSession(data);
    setSelectedMeeting(String(data.meetingId || id));

    if (document.activeElement !== notesRef.current) {
      setNotes(data?.notes || "");
    }

    setElapsed(Number(data?.elapsedSeconds) || 0);

    if (!quiet) {
      setMessage("Meeting room connected. You can now join.");
    }
  } catch (error) {
    if (!quiet) {
      setMessage(`Could not load room: ${error.message}`);
    }
  }
}, []);


  useEffect(() => {
    if (selectedMeeting && !session) {
      loadSession(selectedMeeting);
    }
  }, [selectedMeeting, session, loadSession]);

  useEffect(() => {
    if (!meetingId || !session) return;

    const timer = setInterval(() => {
      loadSession(meetingId, true);
    }, 2500);

    return () => clearInterval(timer);
  }, [meetingId, session?.id, loadSession]);

  useEffect(() => {
    if (!activeSession) {
      setElapsed(Number(session?.elapsedSeconds) || 0);
      return;
    }

    const update = () => {
      const start = session?.startedAt
        ? new Date(session.startedAt).getTime()
        : 0;

      if (start) {
        setElapsed(Math.max(0, Math.floor((Date.now() - start) / 1000)));
      }
    };

    update();

    const timer = setInterval(update, 1000);

    return () => clearInterval(timer);
  }, [activeSession, session?.startedAt, session?.elapsedSeconds]);

  useEffect(() => {
    if (!myName || !notes) return;

    const escaped = myName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const marker = new RegExp(`@notify\\(\\s*${escaped}\\s*\\)`, "i");

    if (marker.test(notes) && !notifiedRef.current.has(notes)) {
      notifiedRef.current.add(notes);

      if (
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        new Notification("ProjectPulse AI — Meeting update", {
          body: `You were mentioned in ${meetingTitle}. Please check the meeting notes.`,
        });
      }
    }
  }, [notes, myName, meetingTitle]);

  async function endMeeting() {
    if (!meetingId || !activeSession) return;
    if (!window.confirm("End this meeting session? Participants will no longer be able to join.")) return;

    setBusy(true);
    try {
      const data = normalize(
        await request(`${API}/api/live-meetings/${meetingId}/end`, {
          method: "POST",
        })
      );
      setSession(data);
      setElapsed(Number(data?.elapsedSeconds) || 0);
      setMessage("Meeting ended successfully. You can return to the meeting list and create or start another meeting.");
    } catch (e) {
      setMessage(`Could not end meeting: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  function returnToMeetingList() {
    setSession(null);
    setSelectedMeeting("");
    setNotes("");
    setMyName("");
    setParticipantName("");
    setNotifyPerson("");
    setElapsed(0);
    setMessage("Choose a meeting to start a new session.");
    const url = new URL(window.location.href);
    url.searchParams.delete("joinMeeting");
    window.history.replaceState({}, "", url);
  }

  async function startMeeting() {
    if (!selectedMeeting) {
      setMessage("Select an existing meeting first.");
      return;
    }

    setBusy(true);

    try {
      const data = normalize(
        await request(
          `${API}/api/live-meetings/${selectedMeeting}/start`,
          { method: "POST" }
        )
      );

      setSession(data);
      setNotes(data?.notes || "");

      setMessage(
        "Meeting started. You can now copy and share the invitation link."
      );
    } catch (e) {
      setMessage(`Could not start meeting: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function saveChanges(nextPeople = participants, nextNotes = notes) {
    if (!meetingId || !session?.startedAt) return false;

    try {
      const data = normalize(
        await request(`${API}/api/live-meetings/${meetingId}`, {
          method: "PUT",
          body: JSON.stringify({
            notes: nextNotes,
            participants: JSON.stringify(nextPeople),
          }),
        })
      );

      setSession(data);
      return true;
    } catch (e) {
      setMessage(`Save failed: ${e.message}`);
      return false;
    }
  }

  async function joinRoom() {
    const name = participantName.trim();

    if (!name) {
      setMessage("Enter your name to join.");
      return;
    }

    if (!session?.startedAt) {
      setMessage("The host needs to start this meeting before you join.");
      return;
    }

    const existing = participants.find(
      (p) => p.name?.toLowerCase() === name.toLowerCase()
    );

    const next = existing
      ? participants.map((p) =>
          p.name.toLowerCase() === name.toLowerCase()
            ? { ...p, status: "PRESENT" }
            : p
        )
      : [
          ...participants,
          {
            name,
            status: "PRESENT",
            joinedAt: new Date().toISOString(),
          },
        ];

    if (await saveChanges(next, notes)) {
      setMyName(name);
      setParticipantName("");
      setMessage(`Welcome, ${name}. You have joined the meeting.`);
    }
  }

  async function addParticipant() {
    const name = participantName.trim();

    if (!name) {
      setMessage("Enter a participant name.");
      return;
    }

    if (
      participants.some(
        (p) => p.name?.toLowerCase() === name.toLowerCase()
      )
    ) {
      setMessage("That participant is already in the list.");
      return;
    }

    if (
      await saveChanges(
        [...participants, { name, status: "ABSENT" }],
        notes
      )
    ) {
      setParticipantName("");
    }
  }

  async function updateAttendance(name, status) {
    await saveChanges(
      participants.map((p) =>
        p.name === name ? { ...p, status } : p
      ),
      notes
    );
  }

  async function removeParticipant(name) {
    await saveChanges(
      participants.filter((p) => p.name !== name),
      notes
    );
  }

  async function saveNotes(value) {
    setNotes(value);

    const ok = await saveChanges(participants, value);

    if (ok) {
      setMessage("Meeting notes saved.");
    }
  }

  async function notifyAbsent() {
    if (!notifyPerson) {
      setMessage("Choose a participant to notify.");
      return;
    }

    const marker = `@notify(${notifyPerson})`;

    const nextNotes = notes.includes(marker)
      ? notes
      : `${notes}${notes ? "\n" : ""}${marker} — You were mentioned in the meeting.`;

    setNotes(nextNotes);

    const ok = await saveChanges(participants, nextNotes);

    if (ok) {
      setMessage(
        `Notification marker sent for ${notifyPerson}. They will receive a browser notification while their room is open and notifications are enabled.`
      );
    }
  }

  async function copyInvite() {
    const link = `${PUBLIC_FRONTEND_URL}/?joinMeeting=${meetingId}`;

    try {
      await navigator.clipboard.writeText(link);
      setMessage("Invitation link copied. Send it to your friends.");
    } catch {
      window.prompt("Copy this invitation link:", link);
    }
  }

  async function enableNotifications() {
    if (!("Notification" in window)) {
      setMessage("This browser does not support notifications.");
      return;
    }

    const permission = await Notification.requestPermission();

    setMessage(
      permission === "granted"
        ? "Browser notifications enabled on this device."
        : "Please allow notifications in your browser."
    );
  }

  const presentCount = participants.filter(
    (p) => p.status === "PRESENT"
  ).length;

  const absentPeople = participants.filter(
    (p) => p.status !== "PRESENT"
  );

  return (
    <section className="content-card page-card">
      <div
        className="section-heading"
        style={{ flexWrap: "wrap", gap: 12 }}
      >
        <div>
          <h2>Live Meeting Room</h2>
          <p style={{ opacity: 0.7, marginTop: 7 }}>
            Invite friends, track attendance and share meeting updates in real time.
          </p>
        </div>

        <button
          className="secondary-btn"
          onClick={enableNotifications}
        >
          Enable Notifications
        </button>
      </div>

      {message && (
        <div
          style={{
            ...panel,
            marginTop: 18,
            color: "#9ee5c2",
            fontSize: 13,
          }}
        >
          {message}
        </div>
      )}

      {!session?.startedAt && (
        <div style={{ ...panel, marginTop: 20 }}>
          <h3 style={{ marginTop: 0 }}>
            {isInvitee ? "Join a meeting" : "Choose a meeting"}
          </h3>

          {isInvitee ? (
            <p style={{ opacity: 0.7 }}>
              You were invited to room #{initialRoom}. Enter your name after the host starts the room.
            </p>
          ) : (
            <select
              style={inputStyle}
              value={selectedMeeting}
              onChange={(e) => {
                setSelectedMeeting(e.target.value);
                setSession(null);
              }}
            >
              <option value="">-- Select an existing meeting --</option>
              {meetings.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.meetingTitle || m.title || m.name || `Meeting ${m.id}`}
                </option>
              ))}
            </select>
          )}

          {!isInvitee && (
            <button
              className="primary-btn"
              style={{ marginTop: 12 }}
              onClick={startMeeting}
              disabled={!selectedMeeting || busy}
            >
              {busy ? "Starting..." : "▶ Start Meeting"}
            </button>
          )}
        </div>
      )}

      {session?.startedAt && (
        <>
          <div
            style={{
              ...panel,
              marginTop: 20,
              textAlign: "center",
            }}
          >
            <div
              style={{
                color: activeSession ? "#65dfa5" : "#f2c879",
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: 1,
              }}
            >
              {activeSession
                ? "● MEETING IN PROGRESS"
                : "○ SESSION ENDED"}
            </div>

            <h1
              style={{
                fontSize: "clamp(34px, 7vw, 54px)",
                margin: "16px 0",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {duration(elapsed)}
            </h1>

            <p style={{ opacity: 0.75 }}>
              {meetingTitle} · Room #{meetingId}
            </p>

            <div
              style={{
                display: "flex",
                justifyContent: "center",
                flexWrap: "wrap",
                gap: 10,
                marginTop: 15,
              }}
            >
              {activeSession && (
                <button className="primary-btn" onClick={copyInvite}>
                  Copy invitation link
                </button>
              )}

              <span style={{ ...buttonStyle, cursor: "default" }}>
                {presentCount}/{participants.length} joined
              </span>

              {activeSession ? (
                <button
                  style={{ ...buttonStyle, background: "rgba(190,65,65,.22)", borderColor: "rgba(255,100,100,.45)" }}
                  onClick={endMeeting}
                  disabled={busy}
                >
                  {busy ? "Ending..." : "End Meeting"}
                </button>
              ) : (
                <button className="primary-btn" onClick={returnToMeetingList}>
                  Back to Meetings
                </button>
              )}
            </div>

            {activeSession && !myName && (
              <div
                style={{
                  maxWidth: 440,
                  margin: "18px auto 0",
                  display: "flex",
                  gap: 8,
                }}
              >
                <input
                  style={inputStyle}
                  value={participantName}
                  onChange={(e) => setParticipantName(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === "Enter" && joinRoom()
                  }
                  placeholder="Your name to join"
                />

                <button className="primary-btn" onClick={joinRoom}>
                  Join
                </button>
              </div>
            )}

            {activeSession && myName && (
              <p style={{ color: "#8fe0b5" }}>
                Joined as {myName}
              </p>
            )}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))",
              gap: 18,
              marginTop: 20,
            }}
          >
            <div style={panel}>
              <h3 style={{ marginTop: 0 }}>
                Participants & Attendance
              </h3>

              <p style={{ opacity: 0.65, fontSize: 13 }}>
                Friends joining through the invitation link appear here automatically.
              </p>

              {!isInvitee && (
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    style={inputStyle}
                    value={participantName}
                    onChange={(e) => setParticipantName(e.target.value)}
                    placeholder="Add expected participant"
                  />

                  <button className="primary-btn" onClick={addParticipant}>
                    Add
                  </button>
                </div>
              )}

              <p style={{ fontSize: 13, marginTop: 18 }}>
                Participants: <strong>{participants.length}</strong>
                {" · "}Present: <strong>{presentCount}</strong>
                {" · "}Absent:{" "}
                <strong>{participants.length - presentCount}</strong>
              </p>

              {participants.map((p) => (
                <div
                  key={p.name}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    padding: "10px 0",
                    borderBottom: "1px solid rgba(255,255,255,.08)",
                    flexWrap: "wrap",
                  }}
                >
                  <span
                    style={{
                      color:
                        p.status === "PRESENT"
                          ? "#8fe0b5"
                          : "#f0c879",
                    }}
                  >
                    {p.status === "PRESENT" ? "●" : "○"} {p.name}
                  </span>

                  {!isInvitee && (
                    <div style={{ display: "flex", gap: 5 }}>
                      <button
                        style={buttonStyle}
                        onClick={() =>
                          updateAttendance(p.name, "PRESENT")
                        }
                      >
                        Present
                      </button>

                      <button
                        style={buttonStyle}
                        onClick={() =>
                          updateAttendance(p.name, "ABSENT")
                        }
                      >
                        Absent
                      </button>

                      <button
                        style={buttonStyle}
                        onClick={() => removeParticipant(p.name)}
                      >
                        ×
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div style={panel}>
              <h3 style={{ marginTop: 0 }}>
                Notify an absent participant
              </h3>

              <p style={{ opacity: 0.7, fontSize: 13 }}>
                Choose someone marked absent. Their open meeting page checks for the notification marker.
              </p>

              <select
                style={inputStyle}
                value={notifyPerson}
                onChange={(e) => setNotifyPerson(e.target.value)}
              >
                <option value="">Choose absent participant</option>
                {absentPeople.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>

              <button
                className="primary-btn"
                style={{ marginTop: 10 }}
                onClick={notifyAbsent}
                disabled={!notifyPerson}
              >
                Send browser notification
              </button>

              <p
                style={{
                  fontSize: 12,
                  opacity: 0.55,
                  lineHeight: 1.5,
                }}
              >
                For the demo, the recipient must have the room open and allow browser notifications. This is not an SMS or offline push notification.
              </p>
            </div>
          </div>

          <div style={{ ...panel, marginTop: 20 }}>
            <h3 style={{ marginTop: 0 }}>Shared Meeting Notes</h3>

            <textarea
              ref={notesRef}
              style={{
                ...inputStyle,
                resize: "vertical",
                lineHeight: 1.7,
              }}
              rows={7}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={() => saveNotes(notes)}
              placeholder="Write discussion points and decisions..."
            />

            <p style={{ opacity: 0.55, fontSize: 11 }}>
              Notes are saved when you leave this field. Room updates refresh every 2.5 seconds.
            </p>
          </div>
        </>
      )}
    </section>
  );
}
