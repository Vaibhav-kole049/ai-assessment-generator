import { useEffect, useState } from "react";
import { apiFetch, getApiError } from "./Api";
import {
  exportAssessmentJson,
  exportAssessmentPrintablePdf,
} from "./exportUtils";

function AdminAssessmentManagement() {
  const [assessments, setAssessments] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("ALL");
  const [selectedAssessment, setSelectedAssessment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const fetchAssessments = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await apiFetch(
        "http://localhost:8080/api/admin/assessments",
      );

      if (!response.ok) {
        throw new Error(
          await getApiError(response, "Unable to load assessments."),
        );
      }

      const data = await response.json();
      setAssessments(data);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        fetchAssessments();
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleDeleteAssessment = async (id) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this assessment?",
    );

    if (!confirmDelete) return;

    setError("");
    setSuccessMessage("");

    try {
      const response = await apiFetch(
        `http://localhost:8080/api/admin/assessments/${id}`,
        { method: "DELETE" },
      );

      if (!response.ok) {
        throw new Error(
          await getApiError(response, "Unable to delete assessment."),
        );
      }

      setAssessments((previous) =>
        previous.filter((assessment) => assessment.id !== id),
      );

      setSelectedAssessment(null);
      setSuccessMessage("Assessment deleted successfully!");
      window.dispatchEvent(new Event("assessment-updated"));
    } catch (err) {
      setError(err.message || "Something went wrong.");
    }
  };

  const filteredAssessments = assessments.filter((assessment) => {
    const search = searchTerm.toLowerCase();

    const matchesSearch =
      assessment.title?.toLowerCase().includes(search) ||
      assessment.topic?.toLowerCase().includes(search) ||
      assessment.userFullName?.toLowerCase().includes(search) ||
      assessment.userEmail?.toLowerCase().includes(search);

    const matchesType =
      filterType === "ALL" || assessment.questionType === filterType;

    return matchesSearch && matchesType;
  });

  if (loading) {
    return (
      <div className="admin-assessment-page">
        <h2>Assessment Management</h2>
        <p>Loading assessments...</p>
      </div>
    );
  }

  return (
    <div className="admin-assessment-page">
      <div className="admin-assessment-heading">
        <div>
          <h2>Assessment Management</h2>
          <p>View and manage assessments created by all users.</p>
        </div>

        <button className="generate-button" onClick={fetchAssessments}>
          Refresh Assessments
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}

      {successMessage && (
        <div className="success-message">{successMessage}</div>
      )}

      <div className="assessment-management-summary">
        <div className="assessment-summary-card">
          <h3>{assessments.length}</h3>
          <p>Total Assessments</p>
        </div>

        <div className="assessment-summary-card">
          <h3>{assessments.filter((a) => a.questionType === "MCQ").length}</h3>
          <p>MCQ Assessments</p>
        </div>

        <div className="assessment-summary-card">
          <h3>
            {assessments.filter((a) => a.questionType === "CODING").length}
          </h3>
          <p>Coding Assessments</p>
        </div>
      </div>

      <div className="assessment-management-toolbar">
        <input
          type="text"
          placeholder="Search by title, topic, user name or email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />

        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
        >
          <option value="ALL">All Assessments</option>
          <option value="MCQ">MCQ</option>
          <option value="CODING">Coding</option>
        </select>
      </div>

      <div className="admin-assessment-table-container">
        <table className="admin-assessment-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Title</th>
              <th>Topic</th>
              <th>Type</th>
              <th>User</th>
              <th>Questions</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {filteredAssessments.length === 0 ? (
              <tr>
                <td colSpan="7">No assessments found.</td>
              </tr>
            ) : (
              filteredAssessments.map((assessment) => (
                <tr key={assessment.id}>
                  <td>{assessment.id}</td>
                  <td>{assessment.title}</td>
                  <td>{assessment.topic}</td>

                  <td>
                    <span
                      className={
                        assessment.questionType === "MCQ"
                          ? "assessment-type-badge mcq-type"
                          : "assessment-type-badge coding-type"
                      }
                    >
                      {assessment.questionType}
                    </span>
                  </td>

                  <td>
                    <div>{assessment.userFullName || "Unknown"}</div>
                    <small>{assessment.userEmail || "No email"}</small>
                  </td>

                  <td>{assessment.numberOfQuestions}</td>

                  <td>
                    <div className="assessment-action-buttons">
                      <button
                        className="view-assessment-button"
                        onClick={() => setSelectedAssessment(assessment)}
                      >
                        View
                      </button>

                      <button
                        className="delete-user-button"
                        onClick={() => handleDeleteAssessment(assessment.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Assessment Details Modal */}

      {selectedAssessment && (
        <div
          className="assessment-modal-overlay"
          onClick={() => setSelectedAssessment(null)}
        >
          <div
            className="assessment-details-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="assessment-modal-header">
              <h2>Assessment Details</h2>

              <button onClick={() => setSelectedAssessment(null)}>×</button>
            </div>

            {/* Assessment Information */}

            <div className="assessment-details-content">
              <h3>Assessment Information</h3>

              <p>
                <strong>Assessment ID:</strong> {selectedAssessment.id}
              </p>

              <p>
                <strong>Title:</strong> {selectedAssessment.title}
              </p>

              <p>
                <strong>Topic:</strong> {selectedAssessment.topic}
              </p>

              <p>
                <strong>Difficulty:</strong> {selectedAssessment.difficulty}
              </p>

              <p>
                <strong>Question Type:</strong>{" "}
                {selectedAssessment.questionType}
              </p>

              <p>
                <strong>Number of Questions:</strong>{" "}
                {selectedAssessment.numberOfQuestions}
              </p>

              <p>
                <strong>Created By:</strong>{" "}
                {selectedAssessment.userFullName || "Unknown"}
              </p>

              <p>
                <strong>User Email:</strong>{" "}
                {selectedAssessment.userEmail || "Not available"}
              </p>

              <p>
                <strong>Created At:</strong>{" "}
                {selectedAssessment.createdAt
                  ? new Date(selectedAssessment.createdAt).toLocaleString()
                  : "Not available"}
              </p>
            </div>

            <hr />

            {/* Generated Questions */}

            <div className="admin-generated-questions">
              <h3>Generated Questions</h3>

              {!selectedAssessment.questions ||
              selectedAssessment.questions.length === 0 ? (
                <p>No questions available.</p>
              ) : (
                selectedAssessment.questions.map((question, index) => (
                  <div className="admin-question-card" key={question.id}>
                    <h4>Question {index + 1}</h4>

                    <p className="admin-question-text">
                      {question.questionText || question.title}
                    </p>

                    {/* MCQ Options */}

                    {question.questionType === "MCQ" && (
                      <div className="admin-mcq-options">
                        <h5>Options</h5>

                        {question.options?.map((option) => (
                          <div
                            key={option.id}
                            className={
                              option.correct
                                ? "admin-option correct-option"
                                : "admin-option"
                            }
                          >
                            {option.optionText}

                            {option.correct && (
                              <strong> ✓ Correct Answer</strong>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Coding Question Details */}

                    {question.questionType === "CODING" && (
                      <div className="admin-coding-details">
                        <h5>Problem Statement</h5>
                        <p>{question.problemStatement || "Not available"}</p>

                        <h5>Constraints</h5>
                        <p>{question.constraints || "Not available"}</p>

                        <h5>Input Format</h5>
                        <p>{question.inputFormat || "Not available"}</p>

                        <h5>Output Format</h5>
                        <p>{question.outputFormat || "Not available"}</p>

                        <h5>Sample Test Cases</h5>

                        {question.sampleCases?.length > 0 ? (
                          question.sampleCases.map((sampleCase) => (
                            <div
                              className="admin-sample-case"
                              key={sampleCase.id}
                            >
                              <p>
                                <strong>Input:</strong>
                              </p>
                              <pre>{sampleCase.input}</pre>

                              <p>
                                <strong>Expected Output:</strong>
                              </p>
                              <pre>{sampleCase.output}</pre>
                            </div>
                          ))
                        ) : (
                          <p>No sample test cases available.</p>
                        )}
                      </div>
                    )}

                    {/* Explanation */}

                    <div className="admin-question-explanation">
                      <h5>Explanation</h5>

                      <p>
                        {question.explanation || "No explanation available."}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="assessment-actions">
              <button
                className="view-button"
                onClick={() => exportAssessmentJson(selectedAssessment)}
              >
                Export JSON
              </button>

              <button
                className="view-button"
                onClick={() => exportAssessmentPrintablePdf(selectedAssessment)}
              >
                Export PDF
              </button>

              <button
                className="generate-button"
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

export default AdminAssessmentManagement;
