import { useState, useEffect } from "react";
import CodingGenerator from "./CodingGenerator";
import Login from "./Login";
import Register from "./Register";
import { apiFetch, getApiError } from "./Api";
import {
  exportAssessmentJson,
  exportAssessmentPrintablePdf,
} from "./exportUtils";
import "./App.css";
import AdminDashboard from "./AdminDashboard";
import UserManagement from "./UserManagement";
import AdminAssessmentManagement from "./AdminAssessmentManagement";
import Profile from "./Profile";
import AiStatusBadge from "./AiStatusBadge";

const API_URL = "http://localhost:8080/api/assessments";

// Notify other components that assessment data has changed
function notifyAssessmentUpdated() {
  window.dispatchEvent(new Event("assessment-updated"));
}

// ==========================================
// MCQ GENERATOR
// ==========================================

function MCQGenerator() {
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState("Java");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("Easy");
  const [numberOfQuestions, setNumberOfQuestions] = useState(5);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [generatedData, setGeneratedData] = useState(null);
  const [editingIndex, setEditingIndex] = useState(null);

  // Generate MCQs
  const handleGenerate = async (e) => {
    e.preventDefault();

    if (!topic.trim()) {
      setError("Please enter a topic.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");
    setGeneratedData(null);
    setEditingIndex(null);

    try {
      const response = await apiFetch(`${API_URL}/generate-mcq`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          language,
          topic: topic.trim(),
          difficulty,
          numberOfQuestions: Number(numberOfQuestions),
        }),
      });

      if (!response.ok) {
        const errorMessage = await getApiError(
          response,
          "Failed to generate MCQ questions.",
        );
        throw new Error(errorMessage);
      }

      const data = await response.json();

      if (!Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error("No questions were generated.");
      }

      setGeneratedData(data);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  // Edit / delete generated MCQs before saving
  const updateMcqQuestion = (qIndex, field, value) => {
    setGeneratedData((prev) => {
      const questions = [...prev.questions];
      questions[qIndex] = { ...questions[qIndex], [field]: value };
      return { ...prev, questions };
    });
  };

  const updateMcqOptionText = (qIndex, oIndex, value) => {
    setGeneratedData((prev) => {
      const questions = [...prev.questions];
      const options = [...questions[qIndex].options];
      options[oIndex] = { ...options[oIndex], optionText: value };
      questions[qIndex] = { ...questions[qIndex], options };
      return { ...prev, questions };
    });
  };

  const setMcqCorrectOption = (qIndex, oIndex) => {
    setGeneratedData((prev) => {
      const questions = [...prev.questions];
      const options = questions[qIndex].options.map((opt, idx) => ({
        ...opt,
        correct: idx === oIndex,
      }));
      questions[qIndex] = { ...questions[qIndex], options };
      return { ...prev, questions };
    });
  };

  const deleteMcqQuestion = (qIndex) => {
    setGeneratedData((prev) => ({
      ...prev,
      questions: prev.questions.filter((_, idx) => idx !== qIndex),
    }));
    setEditingIndex((prev) => {
      if (prev === null) return null;
      if (prev === qIndex) return null;
      return prev > qIndex ? prev - 1 : prev;
    });
  };

  // Save MCQ Assessment
  const handleSave = async () => {
    if (!generatedData || !generatedData.questions?.length) {
      setError("Generate at least one question before saving.");
      return;
    }

    const invalid = generatedData.questions.some((question) => {
      const options = question.options || [];
      const correctCount = options.filter((o) => o.correct).length;
      return (
        !question.questionText?.trim() ||
        options.length < 2 ||
        options.some((o) => !o.optionText?.trim()) ||
        correctCount !== 1
      );
    });

    if (invalid) {
      setError(
        "Each question must have text, non-empty options, and exactly one correct answer.",
      );
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const savedTopic =
        language &&
        language !== "General" &&
        !topic.toLowerCase().includes(language.toLowerCase())
          ? `${language} - ${topic.trim()}`
          : topic.trim();

      const assessmentData = {
        title: title.trim() || `${savedTopic} Assessment`,
        topic: savedTopic,
        difficulty,
        questionType: "MCQ",
        numberOfQuestions: generatedData.questions.length,

        questions: generatedData.questions.map((question) => ({
          questionText: question.questionText,
          questionType: "MCQ",
          explanation: question.explanation,

          options: (question.options || []).map((option) => ({
            optionText: option.optionText,
            correct: option.correct,
          })),
        })),
      };

      const response = await apiFetch(`${API_URL}/save`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(assessmentData),
      });

      if (!response.ok) {
        const errorMessage = await getApiError(
          response,
          "Unable to save MCQ assessment.",
        );
        throw new Error(errorMessage);
      }

      const result = await response.json();

      setSuccess(`Assessment saved successfully! ID: ${result.assessmentId}`);

      notifyAssessmentUpdated();
    } catch (err) {
      setError(err.message || "Unable to save assessment.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="generator-container">
      <div className="generator-heading">
        <h2>AI MCQ Generator</h2>
        <p>Generate multiple-choice questions using artificial intelligence.</p>
        <AiStatusBadge />
      </div>

      <div className="generator-card">
        <form onSubmit={handleGenerate}>
          <div className="form-group">
            <label>Assessment Title</label>
            <input
              type="text"
              placeholder="Java Interview Assessment"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Language / Subject</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                <option value="Java">Java</option>
                <option value="Spring Boot">Spring Boot</option>
                <option value="SQL">SQL</option>
                <option value="DSA">DSA</option>
                <option value="JavaScript">JavaScript</option>
                <option value="Python">Python</option>
                <option value="C++">C++</option>
                <option value="C">C</option>
                <option value="General">General / Other</option>
              </select>
            </div>

            <div className="form-group">
              <label>Topic</label>
              <input
                type="text"
                placeholder="Example: Arrays, OOPs, Collections"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>

            <div className="form-group">
              <label>Number of Questions</label>
              <input
                type="number"
                min="1"
                max="20"
                value={numberOfQuestions}
                onChange={(e) => setNumberOfQuestions(e.target.value)}
                required
              />
              <small className="field-hint">
                1–20 (3–5 recommended for fast local generation)
              </small>
            </div>
          </div>

          <button
            type="submit"
            className="generate-button"
            disabled={loading || saving}
          >
            {loading ? "Generating..." : "Generate MCQs"}
          </button>
        </form>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="saved-message">✅ {success}</div>}

      {loading && (
        <div className="loading-message">
          AI is generating questions. Please wait...
        </div>
      )}

      {generatedData && (
        <div className="results-container">
          <h2>Generated Questions ({generatedData.questions.length})</h2>

          <p className="results-subtitle">
            {language && language !== "General" ? `${language} • ` : ""}
            {topic} | Difficulty: {difficulty}
          </p>

          <div className="review-banner">
            Please review AI-generated answers before saving. You can edit any
            question, change the correct option, or delete unwanted questions.
          </div>

          {generatedData.questions.length === 0 ? (
            <div className="empty-state">
              <p>All generated questions were removed. Generate a new set to save.</p>
            </div>
          ) : (
            generatedData.questions.map((question, index) => (
              <div className="question-card" key={index}>
                <div className="question-card-header">
                  <h3>Question {index + 1}</h3>

                  <div className="question-card-actions">
                    <button
                      type="button"
                      className="view-button"
                      onClick={() =>
                        setEditingIndex(editingIndex === index ? null : index)
                      }
                    >
                      {editingIndex === index ? "Done Editing" : "Edit"}
                    </button>

                    <button
                      type="button"
                      className="delete-button"
                      onClick={() => deleteMcqQuestion(index)}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {editingIndex === index ? (
                  <>
                    <div className="form-group">
                      <label>Question Text</label>
                      <textarea
                        rows="3"
                        value={question.questionText || ""}
                        onChange={(e) =>
                          updateMcqQuestion(index, "questionText", e.target.value)
                        }
                      />
                    </div>

                    <div className="options-list">
                      {(question.options || []).map((option, optionIndex) => (
                        <div className="review-option-row" key={optionIndex}>
                          <input
                            type="radio"
                            name={`mcq-review-correct-${index}`}
                            checked={!!option.correct}
                            onChange={() => setMcqCorrectOption(index, optionIndex)}
                            title="Mark as correct answer"
                          />
                          <input
                            type="text"
                            value={option.optionText || ""}
                            placeholder={`Option ${String.fromCharCode(65 + optionIndex)}`}
                            onChange={(e) =>
                              updateMcqOptionText(
                                index,
                                optionIndex,
                                e.target.value,
                              )
                            }
                          />
                        </div>
                      ))}
                    </div>

                    <div className="form-group">
                      <label>Explanation</label>
                      <textarea
                        rows="3"
                        value={question.explanation || ""}
                        onChange={(e) =>
                          updateMcqQuestion(index, "explanation", e.target.value)
                        }
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <p className="question-text">{question.questionText}</p>

                    <div className="options-list">
                      {question.options?.map((option, optionIndex) => (
                        <div
                          key={optionIndex}
                          className={
                            option.correct
                              ? "option-item correct-option"
                              : "option-item"
                          }
                        >
                          {String.fromCharCode(65 + optionIndex)}.{" "}
                          {option.optionText}
                          {option.correct && (
                            <span className="correct-label">Correct Answer</span>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="explanation">
                      <strong>Explanation:</strong>
                      <p>{question.explanation}</p>
                    </div>
                  </>
                )}
              </div>
            ))
          )}

          {generatedData.questions.length > 0 && (
            <button
              className="save-button"
              onClick={handleSave}
              disabled={saving || loading}
            >
              {saving ? "Saving..." : "Save MCQ Assessment"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ==========================================
// MY ASSESSMENTS
// ==========================================

function MyAssessments() {
  const [assessments, setAssessments] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [questionTypeFilter, setQuestionTypeFilter] = useState("ALL");
  const [difficultyFilter, setDifficultyFilter] = useState("ALL");
  const [sortOrder, setSortOrder] = useState("NEWEST");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [selectedId, setSelectedId] = useState(null);
  const [editingAssessment, setEditingAssessment] = useState(null);

  // Fetch all assessments
  const fetchAssessments = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await apiFetch(API_URL);

      if (!response.ok) {
        const errorMessage = await getApiError(
          response,
          "Unable to retrieve assessments.",
        );

        throw new Error(errorMessage);
      }

      const data = await response.json();
      setAssessments(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Unable to retrieve assessments.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    Promise.resolve().then(() => {
      if (isMounted) {
        fetchAssessments();
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  // Start editing
  const handleEdit = (assessment) => {
    const copy = JSON.parse(JSON.stringify(assessment));

    copy.questions = (copy.questions || []).map((question) => ({
      ...question,
      options: question.options || [],
      sampleCases: question.sampleCases || [],
    }));

    setEditingAssessment(copy);
    setSelectedId(null);
    setError("");
    setSuccess("");
  };

  // Update assessment fields
  const updateAssessmentField = (field, value) => {
    setEditingAssessment((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  // Update question fields
  const updateQuestionField = (questionIndex, field, value) => {
    setEditingAssessment((previous) => {
      const questions = [...previous.questions];

      questions[questionIndex] = {
        ...questions[questionIndex],
        [field]: value,
      };

      return { ...previous, questions };
    });
  };

  // Update MCQ option
  const updateOptionField = (questionIndex, optionIndex, field, value) => {
    setEditingAssessment((previous) => {
      const questions = [...previous.questions];
      const options = [...questions[questionIndex].options];

      options[optionIndex] = {
        ...options[optionIndex],
        [field]: value,
      };

      questions[questionIndex] = {
        ...questions[questionIndex],
        options,
      };

      return { ...previous, questions };
    });
  };

  // Update coding sample case
  const updateSampleField = (questionIndex, sampleIndex, field, value) => {
    setEditingAssessment((previous) => {
      const questions = [...previous.questions];
      const sampleCases = [...questions[questionIndex].sampleCases];

      sampleCases[sampleIndex] = {
        ...sampleCases[sampleIndex],
        [field]: value,
      };

      questions[questionIndex] = {
        ...questions[questionIndex],
        sampleCases,
      };

      return { ...previous, questions };
    });
  };

  // Add a new question
  const addQuestion = () => {
    const isCoding = editingAssessment.questionType === "CODING";

    const newQuestion = {
      questionText: "",
      questionType: isCoding ? "CODING" : "MCQ",
      title: "",
      problemStatement: "",
      constraints: "",
      inputFormat: "",
      outputFormat: "",
      explanation: "",

      options: isCoding
        ? []
        : [
            { optionText: "", correct: false },
            { optionText: "", correct: false },
            { optionText: "", correct: false },
            { optionText: "", correct: false },
          ],

      sampleCases: isCoding ? [{ input: "", output: "" }] : [],
    };

    setEditingAssessment((previous) => ({
      ...previous,
      questions: [...previous.questions, newQuestion],
      numberOfQuestions: previous.questions.length + 1,
    }));
  };

  // Remove question
  const removeQuestion = (questionIndex) => {
    setEditingAssessment((previous) => {
      const questions = previous.questions.filter(
        (_, index) => index !== questionIndex,
      );

      return {
        ...previous,
        questions,
        numberOfQuestions: questions.length,
      };
    });
  };

  // Add MCQ option
  const addOption = (questionIndex) => {
    setEditingAssessment((previous) => {
      const questions = [...previous.questions];

      questions[questionIndex] = {
        ...questions[questionIndex],
        options: [
          ...questions[questionIndex].options,
          { optionText: "", correct: false },
        ],
      };

      return { ...previous, questions };
    });
  };

  // Remove MCQ option
  const removeOption = (questionIndex, optionIndex) => {
    setEditingAssessment((previous) => {
      const questions = [...previous.questions];

      questions[questionIndex] = {
        ...questions[questionIndex],
        options: questions[questionIndex].options.filter(
          (_, index) => index !== optionIndex,
        ),
      };

      return { ...previous, questions };
    });
  };

  // Add sample case
  const addSampleCase = (questionIndex) => {
    setEditingAssessment((previous) => {
      const questions = [...previous.questions];

      questions[questionIndex] = {
        ...questions[questionIndex],
        sampleCases: [
          ...questions[questionIndex].sampleCases,
          { input: "", output: "" },
        ],
      };

      return { ...previous, questions };
    });
  };

  // Remove sample case
  const removeSampleCase = (questionIndex, sampleIndex) => {
    setEditingAssessment((previous) => {
      const questions = [...previous.questions];

      questions[questionIndex] = {
        ...questions[questionIndex],
        sampleCases: questions[questionIndex].sampleCases.filter(
          (_, index) => index !== sampleIndex,
        ),
      };

      return { ...previous, questions };
    });
  };

  // Save updated assessment
  const handleUpdate = async () => {
    if (!editingAssessment.title?.trim() || !editingAssessment.topic?.trim()) {
      setError("Assessment title and topic are required.");
      return;
    }

    if (!editingAssessment.questions.length) {
      setError("An assessment must contain at least one question.");
      return;
    }

    if (editingAssessment.questionType === "MCQ") {
      const invalidQuestion = editingAssessment.questions.some((question) => {
        const options = question.options || [];

        const correctCount = options.filter((option) => option.correct).length;

        return (
          !question.questionText?.trim() ||
          options.length < 2 ||
          options.some((option) => !option.optionText?.trim()) ||
          correctCount !== 1
        );
      });

      if (invalidQuestion) {
        setError(
          "Each MCQ must have at least two options and exactly one correct answer.",
        );
        return;
      }
    }

    if (editingAssessment.questionType === "CODING") {
      const invalidQuestion = editingAssessment.questions.some(
        (question) =>
          !question.title?.trim() || !question.problemStatement?.trim(),
      );

      if (invalidQuestion) {
        setError(
          "Each coding question must have a title and problem statement.",
        );
        return;
      }
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const assessmentData = {
        title: editingAssessment.title,
        topic: editingAssessment.topic,
        difficulty: editingAssessment.difficulty,
        questionType: editingAssessment.questionType,
        numberOfQuestions: editingAssessment.questions.length,

        questions: editingAssessment.questions.map((question) => ({
          questionText: question.title || question.questionText,
          title: question.title,
          questionType: question.questionType,
          problemStatement: question.problemStatement,
          constraints: question.constraints,
          inputFormat: question.inputFormat,
          outputFormat: question.outputFormat,
          explanation: question.explanation,

          options:
            question.questionType === "CODING"
              ? []
              : (question.options || []).map((option) => ({
                  optionText: option.optionText,
                  correct: option.correct,
                })),

          sampleCases:
            question.questionType === "CODING"
              ? (question.sampleCases || []).map((sample) => ({
                  input: sample.input,
                  output: sample.output,
                }))
              : [],
        })),
      };

      const response = await apiFetch(`${API_URL}/${editingAssessment.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(assessmentData),
      });

      if (!response.ok) {
        throw new Error("Failed to update assessment.");
      }

      setSuccess("Assessment updated successfully!");
      setSelectedId(null);
      setEditingAssessment(null);

      await fetchAssessments();

      notifyAssessmentUpdated();
    } catch (err) {
      setError(err.message || "Failed to update assessment.");
    } finally {
      setSaving(false);
    }
  };

  // Delete assessment
  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this assessment?",
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      const response = await apiFetch(`${API_URL}/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Unable to delete assessment.");
      }

      setSuccess("Assessment deleted successfully!");

      if (selectedId === id) {
        setSelectedId(null);
      }

      await fetchAssessments();

      notifyAssessmentUpdated();
    } catch (err) {
      setError(err.message || "Unable to delete assessment.");
    }
  };
  // Filter assessments by title or topic
  const filteredAssessments = assessments.filter((assessment) => {
    const search = searchTerm.toLowerCase().trim();

    const matchesSearch =
      (assessment.title || "").toLowerCase().includes(search) ||
      (assessment.topic || "").toLowerCase().includes(search);

    const matchesQuestionType =
      questionTypeFilter === "ALL" ||
      assessment.questionType === questionTypeFilter;

    const matchesDifficulty =
      difficultyFilter === "ALL" ||
      (assessment.difficulty || "").toUpperCase() === difficultyFilter;

    return matchesSearch && matchesQuestionType && matchesDifficulty;
  });
  const sortedAssessments = [...filteredAssessments].sort((a, b) => {
    switch (sortOrder) {
      case "OLDEST":
        return new Date(a.createdAt) - new Date(b.createdAt);

      case "TITLE_ASC":
        return (a.title || "").localeCompare(b.title || "");

      case "TITLE_DESC":
        return (b.title || "").localeCompare(a.title || "");

      case "NEWEST":
      default:
        return new Date(b.createdAt) - new Date(a.createdAt);
    }
  });

  return (
    <div className="generator-container">
      <div className="generator-heading">
        <h2>My Assessments</h2>
        <p>Manage your saved MCQ and coding assessments.</p>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="saved-message">✅ {success}</div>}

      {editingAssessment ? (
        <div className="generator-card edit-assessment-card">
          <h2>Edit Assessment</h2>

          <div className="form-group">
            <label>Assessment Title</label>
            <input
              value={editingAssessment.title || ""}
              onChange={(e) => updateAssessmentField("title", e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Topic</label>
            <input
              value={editingAssessment.topic || ""}
              onChange={(e) => updateAssessmentField("topic", e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Difficulty</label>
            <select
              value={editingAssessment.difficulty || "Easy"}
              onChange={(e) =>
                updateAssessmentField("difficulty", e.target.value)
              }
            >
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
          </div>

          <h3>Questions</h3>

          {editingAssessment.questions.map((question, qIndex) => (
            <div className="question-card" key={qIndex}>
              <h3>Question {qIndex + 1}</h3>

              {editingAssessment.questionType === "CODING" ? (
                <>
                  <div className="form-group">
                    <label>Question Title</label>
                    <input
                      value={question.title || ""}
                      onChange={(e) =>
                        updateQuestionField(qIndex, "title", e.target.value)
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Problem Statement</label>
                    <textarea
                      rows="4"
                      value={question.problemStatement || ""}
                      onChange={(e) =>
                        updateQuestionField(
                          qIndex,
                          "problemStatement",
                          e.target.value,
                        )
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Constraints</label>
                    <textarea
                      rows="2"
                      value={question.constraints || ""}
                      onChange={(e) =>
                        updateQuestionField(
                          qIndex,
                          "constraints",
                          e.target.value,
                        )
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Input Format</label>
                    <textarea
                      rows="2"
                      value={question.inputFormat || ""}
                      onChange={(e) =>
                        updateQuestionField(
                          qIndex,
                          "inputFormat",
                          e.target.value,
                        )
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Output Format</label>
                    <textarea
                      rows="2"
                      value={question.outputFormat || ""}
                      onChange={(e) =>
                        updateQuestionField(
                          qIndex,
                          "outputFormat",
                          e.target.value,
                        )
                      }
                    />
                  </div>

                  <h4>Sample Test Cases</h4>

                  {(question.sampleCases || []).map((sample, sIndex) => (
                    <div className="sample-case" key={sIndex}>
                      <div className="form-group">
                        <label>Input</label>
                        <textarea
                          rows="2"
                          value={sample.input || ""}
                          onChange={(e) =>
                            updateSampleField(
                              qIndex,
                              sIndex,
                              "input",
                              e.target.value,
                            )
                          }
                        />
                      </div>

                      <div className="form-group">
                        <label>Expected Output</label>
                        <textarea
                          rows="2"
                          value={sample.output || ""}
                          onChange={(e) =>
                            updateSampleField(
                              qIndex,
                              sIndex,
                              "output",
                              e.target.value,
                            )
                          }
                        />
                      </div>

                      <button
                        type="button"
                        className="delete-button"
                        onClick={() => removeSampleCase(qIndex, sIndex)}
                      >
                        Remove Sample
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    className="view-button"
                    onClick={() => addSampleCase(qIndex)}
                  >
                    + Add Sample Case
                  </button>
                </>
              ) : (
                <>
                  <div className="form-group">
                    <label>Question Text</label>
                    <textarea
                      rows="3"
                      value={question.questionText || ""}
                      onChange={(e) =>
                        updateQuestionField(
                          qIndex,
                          "questionText",
                          e.target.value,
                        )
                      }
                    />
                  </div>

                  <h4>Options</h4>

                  {question.options.map((option, oIndex) => (
                    <div className="form-row" key={oIndex}>
                      <div className="form-group">
                        <input
                          value={option.optionText || ""}
                          placeholder={`Option ${oIndex + 1}`}
                          onChange={(e) =>
                            updateOptionField(
                              qIndex,
                              oIndex,
                              "optionText",
                              e.target.value,
                            )
                          }
                        />
                      </div>

                      <div className="form-group">
                        <label>
                          <input
                            type="radio"
                            name={`correct-${qIndex}`}
                            checked={option.correct}
                            onChange={() => {
                              const updatedOptions = question.options.map(
                                (item, index) => ({
                                  ...item,
                                  correct: index === oIndex,
                                }),
                              );

                              setEditingAssessment((previous) => {
                                const questions = [...previous.questions];

                                questions[qIndex] = {
                                  ...questions[qIndex],
                                  options: updatedOptions,
                                };

                                return { ...previous, questions };
                              });
                            }}
                          />
                          Correct Answer
                        </label>
                      </div>

                      <button
                        type="button"
                        className="delete-button"
                        onClick={() => removeOption(qIndex, oIndex)}
                      >
                        Remove
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    className="view-button"
                    onClick={() => addOption(qIndex)}
                  >
                    + Add Option
                  </button>
                </>
              )}

              <div className="form-group">
                <label>Explanation</label>
                <textarea
                  rows="3"
                  value={question.explanation || ""}
                  onChange={(e) =>
                    updateQuestionField(qIndex, "explanation", e.target.value)
                  }
                />
              </div>

              <button
                type="button"
                className="delete-button"
                onClick={() => removeQuestion(qIndex)}
              >
                Remove Question
              </button>
            </div>
          ))}

          <button type="button" className="view-button" onClick={addQuestion}>
            + Add Question
          </button>

          <div className="assessment-actions">
            <button
              className="save-button"
              onClick={handleUpdate}
              disabled={saving}
            >
              {saving ? "Updating..." : "Save Changes"}
            </button>

            <button
              className="delete-button"
              onClick={() => setEditingAssessment(null)}
              disabled={saving}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="assessment-filter-bar">
            <div className="form-group assessment-search">
              <label>Search</label>
              <input
                type="text"
                placeholder="Title or topic..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Question Type</label>
              <select
                value={questionTypeFilter}
                onChange={(e) => setQuestionTypeFilter(e.target.value)}
              >
                <option value="ALL">All Types</option>
                <option value="MCQ">MCQ</option>
                <option value="CODING">Coding</option>
              </select>
            </div>

            <div className="form-group">
              <label>Difficulty</label>
              <select
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value)}
              >
                <option value="ALL">All Difficulties</option>
                <option value="EASY">Easy</option>
                <option value="MEDIUM">Medium</option>
                <option value="HARD">Hard</option>
              </select>
            </div>

            <div className="form-group">
              <label>Sort By</label>
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              >
                <option value="NEWEST">Newest First</option>
                <option value="OLDEST">Oldest First</option>
                <option value="TITLE_ASC">Title (A-Z)</option>
                <option value="TITLE_DESC">Title (Z-A)</option>
              </select>
            </div>

            <button
              className="generate-button assessment-refresh-btn"
              onClick={fetchAssessments}
              disabled={loading}
            >
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          {loading && (
            <div className="loading-message">Loading assessments...</div>
          )}

          {!loading && filteredAssessments.length === 0 && (
            <div className="empty-state">
              {assessments.length === 0 ? (
                <>
                  <h3>No saved assessments found.</h3>
                  <p>Create your first assessment using AI.</p>
                </>
              ) : (
                <>
                  <h3>No matching assessments found.</h3>
                  <p>Try searching with a different title or topic.</p>
                </>
              )}
            </div>
          )}

          {!loading &&
            sortedAssessments.map((assessment) => (
              <div className="saved-assessment-card" key={assessment.id}>
                <div className="assessment-details">
                  <h3>{assessment.title}</h3>
                  <p>Topic: {assessment.topic}</p>
                  <p>Difficulty: {assessment.difficulty}</p>
                  <p>Type: {assessment.questionType}</p>
                  <p>Questions: {assessment.questions?.length || 0}</p>
                  <p>Assessment ID: {assessment.id}</p>
                </div>

                <div className="assessment-actions">
                  <button
                    className="view-button"
                    onClick={() =>
                      setSelectedId(
                        selectedId === assessment.id ? null : assessment.id,
                      )
                    }
                  >
                    {selectedId === assessment.id
                      ? "Hide Questions"
                      : "View Questions"}
                  </button>

                  <button
                    className="generate-button"
                    onClick={() => handleEdit(assessment)}
                  >
                    Edit Assessment
                  </button>

                  <button
                    className="export-button"
                    onClick={() => exportAssessmentJson(assessment)}
                  >
                    Export JSON
                  </button>

                  <button
                    className="export-button"
                    onClick={() => exportAssessmentPrintablePdf(assessment)}
                  >
                    Export PDF
                  </button>

                  <button
                    className="delete-button"
                    onClick={() => handleDelete(assessment.id)}
                  >
                    Delete Assessment
                  </button>
                </div>

                {selectedId === assessment.id && (
                  <div className="saved-questions">
                    {assessment.questions?.map((question, index) => (
                      <div className="question-card" key={question.id || index}>
                        <h3>Question {index + 1}</h3>

                        <p className="question-text">
                          {question.title || question.questionText}
                        </p>

                        {assessment.questionType === "CODING" ? (
                          <>
                            <div className="coding-section">
                              <h4>Problem Statement</h4>
                              <p>{question.problemStatement}</p>
                            </div>

                            <div className="coding-section">
                              <h4>Constraints</h4>
                              <p>{question.constraints}</p>
                            </div>

                            <div className="coding-section">
                              <h4>Input Format</h4>
                              <p>{question.inputFormat}</p>
                            </div>

                            <div className="coding-section">
                              <h4>Output Format</h4>
                              <p>{question.outputFormat}</p>
                            </div>

                            {question.sampleCases?.map((sample, sIndex) => (
                              <div
                                className="sample-case"
                                key={sample.id || sIndex}
                              >
                                <h5>Sample {sIndex + 1}</h5>
                                <strong>Input:</strong>
                                <pre>{sample.input}</pre>
                                <strong>Output:</strong>
                                <pre>{sample.output}</pre>
                              </div>
                            ))}
                          </>
                        ) : (
                          <div className="options-list">
                            {question.options?.map((option, optionIndex) => (
                              <div
                                key={option.id || optionIndex}
                                className={
                                  option.correct
                                    ? "option-item correct-option"
                                    : "option-item"
                                }
                              >
                                {option.optionText}
                                {option.correct && " ✓"}
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="explanation">
                          <strong>Explanation:</strong>
                          <p>{question.explanation}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
        </>
      )}
    </div>
  );
}

// ==========================================
// DASHBOARD WITH LIVE MYSQL STATISTICS
// ==========================================

function Dashboard({ onNavigate }) {
  const [stats, setStats] = useState({
    totalAssessments: 0,
    totalQuestions: 0,
    mcqAssessments: 0,
    codingAssessments: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch dashboard statistics
  const fetchDashboardStats = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await apiFetch(`${API_URL}/stats/summary`);

      if (!response.ok) {
        throw new Error("Unable to load dashboard statistics.");
      }

      const data = await response.json();
      setStats(data);
    } catch (err) {
      setError(err.message || "Unable to load dashboard statistics.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    Promise.resolve().then(() => {
      if (isMounted) {
        fetchDashboardStats();
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  // Automatically refresh statistics when assessments change
  useEffect(() => {
    window.addEventListener("assessment-updated", fetchDashboardStats);

    return () => {
      window.removeEventListener("assessment-updated", fetchDashboardStats);
    };
  }, []);

  return (
    <div className="dashboard">
      <section className="welcome-card">
        <p>AI POWERED PLATFORM</p>
        <h2>Welcome to Assessify!</h2>

        <p>
          Create intelligent assessments and coding questions with Artificial
          Intelligence.
        </p>

        <button onClick={() => onNavigate("Generate MCQs")}>
          Generate Assessment
        </button>
      </section>

      <section className="stats-grid">
        <div className="stat-card">
          <h3>Total Assessments</h3>
          <h2>{loading ? "..." : stats.totalAssessments}</h2>
          <p>Created assessments</p>
        </div>

        <div className="stat-card">
          <h3>AI Generated Questions</h3>
          <h2>{loading ? "..." : stats.totalQuestions}</h2>
          <p>Questions stored in database</p>
        </div>

        <div className="stat-card">
          <h3>MCQ Assessments</h3>
          <h2>{loading ? "..." : stats.mcqAssessments}</h2>
          <p>Multiple-choice assessments</p>
        </div>

        <div className="stat-card">
          <h3>Coding Assessments</h3>
          <h2>{loading ? "..." : stats.codingAssessments}</h2>
          <p>Programming assessments</p>
        </div>
      </section>

      {error && (
        <div className="error-message">
          {error}
          <button onClick={fetchDashboardStats}>Retry</button>
        </div>
      )}

      <section className="quick-actions">
        <h2>Quick Actions</h2>
        <p>Start creating your assessments</p>

        <div className="action-grid">
          <div className="action-card">
            <h3>✧ Generate MCQs</h3>
            <p>Generate multiple-choice questions using AI.</p>

            <button onClick={() => onNavigate("Generate MCQs")}>
              Get Started →
            </button>
          </div>

          <div className="action-card">
            <h3>&lt;/&gt; Coding Questions</h3>
            <p>Generate programming problems with sample test cases.</p>

            <button onClick={() => onNavigate("Generate Coding")}>
              Get Started →
            </button>
          </div>

          <div className="action-card">
            <h3>▤ My Assessments</h3>
            <p>View, edit and delete saved assessments.</p>

            <button onClick={() => onNavigate("My Assessments")}>
              View Assessments →
            </button>
          </div>
        </div>
      </section>

      <button
        className="generate-button"
        onClick={fetchDashboardStats}
        disabled={loading}
      >
        {loading ? "Loading..." : "Refresh Dashboard Statistics"}
      </button>
    </div>
  );
}
// ==========================================
// MAIN APP WITH JWT AUTHENTICATION
// ==========================================

function App() {
  const [activePage, setActivePage] = useState("Dashboard");

  const [isAuthenticated, setIsAuthenticated] = useState(
    !!localStorage.getItem("token"),
  );

  const [showRegister, setShowRegister] = useState(false);

  // NEW: Store whether the logged-in user is an ADMIN
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);

  const menuItems = isAdmin
    ? [
        "Dashboard",
        "User Management",
        "Assessment Management",
        "Generate MCQs",
        "Generate Coding",
        "My Assessments",
        "My Profile",
      ]
    : [
        "Dashboard",
        "Generate MCQs",
        "Generate Coding",
        "My Assessments",
        "My Profile",
      ];
  // Automatically handle expired or invalid JWT
  useEffect(() => {
    const handleAuthExpired = () => {
      localStorage.removeItem("token");
      setIsAuthenticated(false);
      setIsAdmin(false);
      setCurrentUser(null);
      setShowRegister(false);
      setActivePage("Dashboard");
    };

    window.addEventListener("auth-expired", handleAuthExpired);

    return () => {
      window.removeEventListener("auth-expired", handleAuthExpired);
    };
  }, []);

  // Load current user profile & check ADMIN access
  useEffect(() => {
    let isMounted = true;

    const loadUserContext = async () => {
      if (!isAuthenticated || !localStorage.getItem("token")) {
        setIsAdmin(false);
        setCurrentUser(null);
        return;
      }

      try {
        const [adminRes, profileRes] = await Promise.all([
          apiFetch("http://localhost:8080/api/admin/dashboard/stats"),
          apiFetch("http://localhost:8080/api/profile"),
        ]);

        if (isMounted) {
          setIsAdmin(adminRes.ok);
          if (profileRes.ok) {
            setCurrentUser(await profileRes.json());
          }
        }
      } catch (error) {
        console.error("Error loading user context:", error);

        if (isMounted) {
          setIsAdmin(false);
        }
      }
    };

    loadUserContext();
    window.addEventListener("profile-updated", loadUserContext);

    return () => {
      isMounted = false;
      window.removeEventListener("profile-updated", loadUserContext);
    };
  }, [isAuthenticated]);

  // Logout
  const handleLogout = () => {
    localStorage.removeItem("token");
    setIsAuthenticated(false);
    setIsAdmin(false);
    setCurrentUser(null);
    setShowRegister(false);
    setActivePage("Dashboard");
  };

  const userInitials = currentUser?.fullName
    ? currentUser.fullName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join("")
    : isAdmin
      ? "AD"
      : "US";

  // Show Registration Page
  if (!isAuthenticated && showRegister) {
    return (
      <Register
        onRegisterSuccess={() => setShowRegister(false)}
        onLoginClick={() => setShowRegister(false)}
      />
    );
  }

  // Show Login Page
  if (!isAuthenticated) {
    return (
      <Login
        onLoginSuccess={() => {
          setIsAuthenticated(true);
          setActivePage("Dashboard");
        }}
        onRegisterClick={() => setShowRegister(true)}
      />
    );
  }

  // Main Dashboard
  return (
    <div className="app-container">
      <aside className="sidebar">
        <h2>✧ Assessify</h2>

        <p className="brand-subtitle">AI Assessment Generator</p>

        <h4>WORKSPACE</h4>

        {menuItems.map((item) => (
          <button
            key={item}
            className={activePage === item ? "menu-item active" : "menu-item"}
            onClick={() => setActivePage(item)}
          >
            {item}
          </button>
        ))}

        <div className="admin-profile">
          <div className="avatar">{userInitials}</div>

          <div>
            <strong>
              {currentUser?.fullName || (isAdmin ? "Administrator" : "User")}
            </strong>
            <p>{isAdmin ? "Admin Account" : "User Account"}</p>
          </div>
        </div>

        <button className="logout-button" onClick={handleLogout}>
          Logout
        </button>
      </aside>

      <main className="main-content">
        <header className="header">
          <div>
            <p>Workspace / {activePage}</p>
            <h1>{activePage}</h1>
          </div>

          <span className="online-status">● System Online</span>
        </header>

        {activePage === "Dashboard" &&
          (isAdmin ? (
            <AdminDashboard onNavigate={setActivePage} />
          ) : (
            <Dashboard onNavigate={setActivePage} />
          ))}

        {activePage === "User Management" && isAdmin && <UserManagement />}
        {activePage === "Assessment Management" && isAdmin && (
          <AdminAssessmentManagement />
        )}

        {activePage === "Generate MCQs" && <MCQGenerator />}

        {activePage === "Generate Coding" && <CodingGenerator />}

        {activePage === "My Assessments" && <MyAssessments />}
        {activePage === "My Profile" && <Profile />}
      </main>
    </div>
  );
}

export default App;
