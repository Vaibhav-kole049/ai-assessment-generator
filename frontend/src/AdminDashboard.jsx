import { useEffect, useMemo, useState } from "react";
import { apiFetch, getApiError } from "./Api";

const API_BASE = "http://localhost:8080/api/admin";

function getInitials(name, fallback = "U") {
  if (!name) return fallback;
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  return parts
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
}

function AdminDashboard({ onNavigate }) {
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalAssessments: 0,
    totalMcqAssessments: 0,
    totalCodingAssessments: 0,
  });
  const [users, setUsers] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  // Interactive controls
  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [hoveredSegment, setHoveredSegment] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedAssessment, setSelectedAssessment] = useState(null);

  const fetchDashboardData = async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError("");

    try {
      const [statsRes, usersRes, assessmentsRes] = await Promise.all([
        apiFetch(`${API_BASE}/dashboard/stats`),
        apiFetch(`${API_BASE}/users`),
        apiFetch(`${API_BASE}/assessments`),
      ]);

      if (!statsRes.ok) {
        throw new Error(
          await getApiError(statsRes, "Unable to load admin statistics."),
        );
      }
      if (!usersRes.ok) {
        throw new Error(
          await getApiError(usersRes, "Unable to load users list."),
        );
      }
      if (!assessmentsRes.ok) {
        throw new Error(
          await getApiError(assessmentsRes, "Unable to load assessments list."),
        );
      }

      const [statsData, usersData, assessmentsData] = await Promise.all([
        statsRes.json(),
        usersRes.json(),
        assessmentsRes.json(),
      ]);

      setStats(statsData);
      setUsers(Array.isArray(usersData) ? usersData : []);
      setAssessments(Array.isArray(assessmentsData) ? assessmentsData : []);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message || "Something went wrong loading dashboard data.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        fetchDashboardData(false);
      }
    });
    const onUpdated = () => fetchDashboardData(true);
    window.addEventListener("assessment-updated", onUpdated);
    return () => {
      active = false;
      window.removeEventListener("assessment-updated", onUpdated);
    };
  }, []);

  // Derived analytics
  const analytics = useMemo(() => {
    const total = assessments.length || 0;
    const mcqCount = assessments.filter((a) => a.questionType === "MCQ").length;
    const codingCount = assessments.filter(
      (a) => a.questionType === "CODING",
    ).length;

    const totalQuestions = assessments.reduce(
      (sum, a) => sum + (a.questions?.length ?? a.numberOfQuestions ?? 0),
      0,
    );

    const difficulties = { Easy: 0, Medium: 0, Hard: 0 };
    assessments.forEach((a) => {
      const d = (a.difficulty || "").toLowerCase();
      if (d === "easy") difficulties.Easy++;
      else if (d === "medium" || d === "intermediate") difficulties.Medium++;
      else if (d === "hard") difficulties.Hard++;
    });

    const adminCount = users.filter((u) => u.role === "ADMIN").length;
    const userCount = users.filter((u) => u.role !== "ADMIN").length;

    return {
      total,
      mcqCount,
      codingCount,
      totalQuestions,
      mcqPct: total ? Math.round((mcqCount / total) * 100) : 0,
      codingPct: total ? Math.round((codingCount / total) * 100) : 0,
      difficulties,
      adminCount,
      userCount,
      adminPct: users.length ? Math.round((adminCount / users.length) * 100) : 0,
    };
  }, [assessments, users]);

  // Filtered recent users
  const filteredUsers = useMemo(() => {
    const query = userSearch.trim().toLowerCase();
    return [...users]
      .sort((a, b) => b.id - a.id)
      .filter((user) => {
        const matchesRole = roleFilter === "ALL" || user.role === roleFilter;
        const matchesQuery =
          !query ||
          (user.fullName || "").toLowerCase().includes(query) ||
          (user.email || "").toLowerCase().includes(query) ||
          String(user.id).includes(query);
        return matchesRole && matchesQuery;
      })
      .slice(0, 6);
  }, [users, userSearch, roleFilter]);

  const recentAssessments = useMemo(() => {
    return [...assessments].sort((a, b) => b.id - a.id).slice(0, 5);
  }, [assessments]);

  // SVG Donut chart geometry
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const mcqStroke =
    analytics.total > 0
      ? (analytics.mcqCount / analytics.total) * circumference
      : 0;
  const codingStroke =
    analytics.total > 0
      ? (analytics.codingCount / analytics.total) * circumference
      : 0;

  const kpiCards = [
    {
      title: "Total Users",
      value: stats.totalUsers,
      subtitle: `${analytics.adminCount} Admin · ${analytics.userCount} User`,
      icon: "👥",
      accent: "indigo",
      target: "User Management",
    },
    {
      title: "Total Assessments",
      value: stats.totalAssessments,
      subtitle: `${analytics.totalQuestions} total questions saved`,
      icon: "📚",
      accent: "emerald",
      target: "Assessment Management",
    },
    {
      title: "MCQ Assessments",
      value: stats.totalMcqAssessments,
      subtitle: `${analytics.mcqPct}% of all assessments`,
      icon: "❓",
      accent: "amber",
      target: "Assessment Management",
    },
    {
      title: "Coding Assessments",
      value: stats.totalCodingAssessments,
      subtitle: `${analytics.codingPct}% of all assessments`,
      icon: "💻",
      accent: "sky",
      target: "Assessment Management",
    },
  ];

  const handleNavigate = (page) => {
    if (onNavigate) onNavigate(page);
  };

  if (loading) {
    return (
      <div className="adm-dash">
        <div className="adm-dash-header">
          <div>
            <h2>Admin Dashboard</h2>
            <p>Loading live platform metrics...</p>
          </div>
        </div>
        <div className="adm-kpi-grid">
          {[1, 2, 3, 4].map((i) => (
            <div className="adm-kpi-card adm-skeleton" key={i} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="adm-dash">
      {/* Header */}
      <div className="adm-dash-header">
        <div>
          <h2>Admin Dashboard</h2>
          <p>
            Monitor users, assessments, and AI generation activity in real time.
            {lastUpdated && (
              <span className="adm-updated">
                {" "}
                · Updated {lastUpdated.toLocaleTimeString()}
              </span>
            )}
          </p>
        </div>

        <button
          className="adm-refresh-btn"
          onClick={() => fetchDashboardData(true)}
          disabled={refreshing}
        >
          {refreshing ? "Refreshing..." : "↻ Refresh Dashboard"}
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}

      {/* Interactive KPI Cards */}
      <div className="adm-kpi-grid">
        {kpiCards.map((card) => (
          <button
            type="button"
            className={`adm-kpi-card accent-${card.accent}`}
            key={card.title}
            onClick={() => handleNavigate(card.target)}
          >
            <div className="adm-kpi-icon">{card.icon}</div>
            <div className="adm-kpi-body">
              <span className="adm-kpi-label">{card.title}</span>
              <strong className="adm-kpi-value">{card.value}</strong>
              <span className="adm-kpi-sub">{card.subtitle}</span>
            </div>
            <span className="adm-kpi-arrow">→</span>
          </button>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="adm-quick-bar">
        <span className="adm-quick-label">Quick Actions</span>
        <div className="adm-quick-buttons">
          <button
            type="button"
            className="adm-chip-btn primary"
            onClick={() => handleNavigate("Generate MCQs")}
          >
            + Generate MCQs
          </button>
          <button
            type="button"
            className="adm-chip-btn"
            onClick={() => handleNavigate("Generate Coding")}
          >
            &lt;/&gt; Generate Coding
          </button>
          <button
            type="button"
            className="adm-chip-btn"
            onClick={() => handleNavigate("User Management")}
          >
            Manage Users
          </button>
          <button
            type="button"
            className="adm-chip-btn"
            onClick={() => handleNavigate("Assessment Management")}
          >
            All Assessments
          </button>
        </div>
      </div>

      {/* Interactive Analytics Row */}
      <div className="adm-analytics-grid">
        {/* Assessment Type Donut */}
        <div className="adm-panel">
          <div className="adm-panel-head">
            <h3>Assessment Breakdown</h3>
            <span className="adm-panel-meta">Hover segment</span>
          </div>

          <div className="adm-donut-wrap">
            <svg viewBox="0 0 140 140" className="adm-donut-svg">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#eef2f7"
                strokeWidth="16"
              />
              {analytics.mcqCount > 0 && (
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#6366f1"
                  strokeWidth={hoveredSegment === "MCQ" ? "20" : "16"}
                  strokeDasharray={`${mcqStroke} ${circumference}`}
                  strokeDashoffset="0"
                  transform="rotate(-90 70 70)"
                  className="adm-donut-seg"
                  onMouseEnter={() => setHoveredSegment("MCQ")}
                  onMouseLeave={() => setHoveredSegment(null)}
                />
              )}
              {analytics.codingCount > 0 && (
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#0ea5e9"
                  strokeWidth={hoveredSegment === "CODING" ? "20" : "16"}
                  strokeDasharray={`${codingStroke} ${circumference}`}
                  strokeDashoffset={-mcqStroke}
                  transform="rotate(-90 70 70)"
                  className="adm-donut-seg"
                  onMouseEnter={() => setHoveredSegment("CODING")}
                  onMouseLeave={() => setHoveredSegment(null)}
                />
              )}
              <text x="70" y="66" textAnchor="middle" className="adm-donut-num">
                {hoveredSegment === "MCQ"
                  ? analytics.mcqCount
                  : hoveredSegment === "CODING"
                    ? analytics.codingCount
                    : analytics.total}
              </text>
              <text x="70" y="84" textAnchor="middle" className="adm-donut-lbl">
                {hoveredSegment || "Total"}
              </text>
            </svg>

            <div className="adm-legend">
              <div
                className={`adm-legend-item ${hoveredSegment === "MCQ" ? "active" : ""}`}
                onMouseEnter={() => setHoveredSegment("MCQ")}
                onMouseLeave={() => setHoveredSegment(null)}
              >
                <span className="adm-dot mcq" />
                <span>MCQ Assessments</span>
                <strong>
                  {analytics.mcqCount} ({analytics.mcqPct}%)
                </strong>
              </div>
              <div
                className={`adm-legend-item ${hoveredSegment === "CODING" ? "active" : ""}`}
                onMouseEnter={() => setHoveredSegment("CODING")}
                onMouseLeave={() => setHoveredSegment(null)}
              >
                <span className="adm-dot coding" />
                <span>Coding Assessments</span>
                <strong>
                  {analytics.codingCount} ({analytics.codingPct}%)
                </strong>
              </div>
            </div>
          </div>
        </div>

        {/* Difficulty Distribution + Role Split */}
        <div className="adm-panel">
          <div className="adm-panel-head">
            <h3>Difficulty Distribution</h3>
            <span className="adm-panel-meta">
              {analytics.total} assessments
            </span>
          </div>

          <div className="adm-bars">
            {[
              { label: "Easy", count: analytics.difficulties.Easy, cls: "easy" },
              {
                label: "Medium",
                count: analytics.difficulties.Medium,
                cls: "medium",
              },
              { label: "Hard", count: analytics.difficulties.Hard, cls: "hard" },
            ].map((item) => {
              const pct = analytics.total
                ? Math.round((item.count / analytics.total) * 100)
                : 0;
              return (
                <div className="adm-bar-row" key={item.label}>
                  <div className="adm-bar-meta">
                    <span>{item.label}</span>
                    <strong>
                      {item.count} ({pct}%)
                    </strong>
                  </div>
                  <div className="adm-bar-track">
                    <div
                      className={`adm-bar-fill ${item.cls}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="adm-role-split">
            <div className="adm-bar-meta">
              <span>User Roles Split</span>
              <strong>
                {analytics.adminCount} Admin · {analytics.userCount} User
              </strong>
            </div>
            <div className="adm-role-track">
              <div
                className="adm-role-admin"
                style={{ width: `${analytics.adminPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Tables Row: Recent Users & Recent Assessments */}
      <div className="adm-tables-grid">
        {/* Recent Users Card */}
        <div className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h3>Recent Users</h3>
              <span className="adm-panel-meta">
                Click any user to view details
              </span>
            </div>
            <button
              type="button"
              className="adm-link-btn"
              onClick={() => handleNavigate("User Management")}
            >
              View All →
            </button>
          </div>

          <div className="adm-table-toolbar">
            <input
              type="text"
              placeholder="Search name, email or ID..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
            <div className="adm-role-pills">
              {["ALL", "ADMIN", "USER"].map((role) => (
                <button
                  type="button"
                  key={role}
                  className={roleFilter === role ? "pill active" : "pill"}
                  onClick={() => setRoleFilter(role)}
                >
                  {role === "ALL" ? "All" : role}
                </button>
              ))}
            </div>
          </div>

          <div className="adm-table-scroll">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Email</th>
                  <th>Role</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan="3" className="adm-empty-cell">
                      No matching users found.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => (
                    <tr
                      key={user.id}
                      className="adm-clickable-row"
                      onClick={() => setSelectedUser(user)}
                    >
                      <td>
                        <div className="adm-user-cell">
                          <span
                            className={`adm-mini-avatar ${user.role === "ADMIN" ? "admin" : ""}`}
                          >
                            {getInitials(user.fullName)}
                          </span>
                          <div>
                            <strong>{user.fullName || "Unnamed User"}</strong>
                            <small>ID #{user.id}</small>
                          </div>
                        </div>
                      </td>
                      <td className="adm-email-cell">{user.email}</td>
                      <td>
                        <span
                          className={
                            user.role === "ADMIN"
                              ? "role-badge admin-role"
                              : "role-badge user-role"
                          }
                        >
                          {user.role}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Assessments Card */}
        <div className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h3>Recent Assessments</h3>
              <span className="adm-panel-meta">
                Click any row for a quick summary
              </span>
            </div>
            <button
              type="button"
              className="adm-link-btn"
              onClick={() => handleNavigate("Assessment Management")}
            >
              View All →
            </button>
          </div>

          <div className="adm-table-scroll">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Assessment</th>
                  <th>Type</th>
                  <th>Qs</th>
                </tr>
              </thead>
              <tbody>
                {recentAssessments.length === 0 ? (
                  <tr>
                    <td colSpan="3" className="adm-empty-cell">
                      No assessments created yet.
                    </td>
                  </tr>
                ) : (
                  recentAssessments.map((item) => (
                    <tr
                      key={item.id}
                      className="adm-clickable-row"
                      onClick={() => setSelectedAssessment(item)}
                    >
                      <td>
                        <div className="adm-assess-cell">
                          <strong>{item.title}</strong>
                          <small>
                            {item.topic} · {item.difficulty}
                          </small>
                        </div>
                      </td>
                      <td>
                        <span
                          className={
                            item.questionType === "MCQ"
                              ? "assessment-type-badge mcq-type"
                              : "assessment-type-badge coding-type"
                          }
                        >
                          {item.questionType}
                        </span>
                      </td>
                      <td>
                        <strong>
                          {item.questions?.length ?? item.numberOfQuestions ?? 0}
                        </strong>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* User Quick View Modal */}
      {selectedUser && (
        <div
          className="adm-modal-backdrop"
          onClick={() => setSelectedUser(null)}
        >
          <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3>User Profile</h3>
              <button
                type="button"
                className="adm-modal-close"
                onClick={() => setSelectedUser(null)}
              >
                ×
              </button>
            </div>
            <div className="adm-modal-body">
              <div className="adm-modal-user">
                <div
                  className={`adm-mini-avatar lg ${selectedUser.role === "ADMIN" ? "admin" : ""}`}
                >
                  {getInitials(selectedUser.fullName)}
                </div>
                <div>
                  <h4>{selectedUser.fullName || "Unnamed User"}</h4>
                  <p>{selectedUser.email}</p>
                </div>
              </div>
              <div className="adm-detail-list">
                <div>
                  <span>User ID</span>
                  <strong>#{selectedUser.id}</strong>
                </div>
                <div>
                  <span>Role</span>
                  <span
                    className={
                      selectedUser.role === "ADMIN"
                        ? "role-badge admin-role"
                        : "role-badge user-role"
                    }
                  >
                    {selectedUser.role}
                  </span>
                </div>
                <div>
                  <span>Assessments Created</span>
                  <strong>
                    {
                      assessments.filter(
                        (a) => a.userEmail === selectedUser.email,
                      ).length
                    }
                  </strong>
                </div>
              </div>
            </div>
            <div className="adm-modal-foot">
              <button
                type="button"
                className="adm-chip-btn primary"
                onClick={() => {
                  setSelectedUser(null);
                  handleNavigate("User Management");
                }}
              >
                Manage in User Management →
              </button>
              <button
                type="button"
                className="adm-chip-btn"
                onClick={() => setSelectedUser(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assessment Quick View Modal */}
      {selectedAssessment && (
        <div
          className="adm-modal-backdrop"
          onClick={() => setSelectedAssessment(null)}
        >
          <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3>Assessment Summary</h3>
              <button
                type="button"
                className="adm-modal-close"
                onClick={() => setSelectedAssessment(null)}
              >
                ×
              </button>
            </div>
            <div className="adm-modal-body">
              <h4 className="adm-modal-title">{selectedAssessment.title}</h4>
              <div className="adm-detail-list">
                <div>
                  <span>Topic</span>
                  <strong>{selectedAssessment.topic}</strong>
                </div>
                <div>
                  <span>Difficulty</span>
                  <strong>{selectedAssessment.difficulty}</strong>
                </div>
                <div>
                  <span>Type</span>
                  <strong>{selectedAssessment.questionType}</strong>
                </div>
                <div>
                  <span>Questions</span>
                  <strong>
                    {selectedAssessment.questions?.length ??
                      selectedAssessment.numberOfQuestions ??
                      0}
                  </strong>
                </div>
                <div>
                  <span>Created By</span>
                  <strong>
                    {selectedAssessment.userFullName || "Unknown"} (
                    {selectedAssessment.userEmail || "—"})
                  </strong>
                </div>
              </div>
            </div>
            <div className="adm-modal-foot">
              <button
                type="button"
                className="adm-chip-btn primary"
                onClick={() => {
                  setSelectedAssessment(null);
                  handleNavigate("Assessment Management");
                }}
              >
                Open in Assessment Management →
              </button>
              <button
                type="button"
                className="adm-chip-btn"
                onClick={() => setSelectedAssessment(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDashboard;
