import { useState } from "react";
import { apiFetch } from "./Api";
import AiStatusBadge from "./AiStatusBadge";

const API_URL = "http://localhost:8080/api/assessments";

// Safely read API response
async function readResponse(response) {
  const text = await response.text();

  let data = {};

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (!response.ok) {
    throw new Error(
      data.message ||
        data.error ||
        data.detail ||
        text ||
        `Request failed with status ${response.status}`,
    );
  }

  return data;
}

function CodingGenerator() {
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

  // Generate coding questions
  const handleGenerate = async (e) => {
    e.preventDefault();

    setLoading(true);
    setError("");
    setSuccess("");
    setGeneratedData(null);
    setEditingIndex(null);

    try {
      const response = await apiFetch(`${API_URL}/generate-coding`, {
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

      const data = await readResponse(response);

      if (
        !data.questions ||
        !Array.isArray(data.questions) ||
        data.questions.length === 0
      ) {
        throw new Error("AI did not return any coding questions.");
      }

      setGeneratedData(data);
    } catch (err) {
      console.error("Coding generation error:", err);
      setError(err.message || "Failed to generate coding questions.");
    } finally {
      setLoading(false);
    }
  };

  // Edit / delete generated coding questions before saving
  const updateCodingQuestion = (qIndex, field, value) => {
    setGeneratedData((prev) => {
      const questions = [...prev.questions];
      questions[qIndex] = { ...questions[qIndex], [field]: value };
      return { ...prev, questions };
    });
  };

  const updateCodingSample = (qIndex, sIndex, field, value) => {
    setGeneratedData((prev) => {
      const questions = [...prev.questions];
      const sampleCases = [...(questions[qIndex].sampleCases || [])];
      sampleCases[sIndex] = { ...sampleCases[sIndex], [field]: value };
      questions[qIndex] = { ...questions[qIndex], sampleCases };
      return { ...prev, questions };
    });
  };

  const addCodingSample = (qIndex) => {
    setGeneratedData((prev) => {
      const questions = [...prev.questions];
      questions[qIndex] = {
        ...questions[qIndex],
        sampleCases: [
          ...(questions[qIndex].sampleCases || []),
          { input: "", output: "" },
        ],
      };
      return { ...prev, questions };
    });
  };

  const removeCodingSample = (qIndex, sIndex) => {
    setGeneratedData((prev) => {
      const questions = [...prev.questions];
      questions[qIndex] = {
        ...questions[qIndex],
        sampleCases: (questions[qIndex].sampleCases || []).filter(
          (_, idx) => idx !== sIndex,
        ),
      };
      return { ...prev, questions };
    });
  };

  const deleteCodingQuestion = (qIndex) => {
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

  // Save coding assessment
  const handleSave = async () => {
    if (!generatedData || !generatedData.questions?.length) {
      setError("Please generate at least one coding question before saving.");
      return;
    }

    const invalid = generatedData.questions.some(
      (q) => !q.title?.trim() || !q.problemStatement?.trim(),
    );

    if (invalid) {
      setError(
        "Each coding question must have a title and problem statement.",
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
        title: title.trim() || `${savedTopic} Coding Assessment`,
        topic: savedTopic,
        difficulty,
        questionType: "CODING",

        numberOfQuestions: generatedData.questions.length,

        questions: generatedData.questions.map((question, index) => ({
          questionText: question.title || `Coding Question ${index + 1}`,

          title: question.title,
          questionType: "CODING",

          problemStatement: question.problemStatement,
          constraints: question.constraints,
          inputFormat: question.inputFormat,
          outputFormat: question.outputFormat,
          explanation: question.explanation,

          sampleCases: (question.sampleCases || []).map((sample) => ({
            input: sample.input,
            output: sample.output,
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

      const result = await readResponse(response);

      setSuccess(
        `Coding assessment saved successfully! ID: ${
          result.assessmentId || "Saved"
        }`,
      );

      window.dispatchEvent(new Event("assessment-updated"));
    } catch (err) {
      console.error("Coding assessment save error:", err);
      setError(err.message || "Unable to save assessment.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="generator-container">
      <div className="generator-heading">
        <h2>AI Coding Question Generator</h2>

        <p>Generate programming problems using artificial intelligence.</p>
        <AiStatusBadge />
      </div>

      <div className="generator-card">
        <form onSubmit={handleGenerate}>
          <div className="form-group">
            <label>Assessment Title</label>

            <input
              type="text"
              placeholder="Example: Java Coding Assessment"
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
              <label>Programming Topic</label>

              <input
                type="text"
                placeholder="Example: Arrays, Strings, Linked List"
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
            </div>
          </div>

          <button
            type="submit"
            className="generate-button"
            disabled={loading || saving}
          >
            {loading
              ? "Generating Coding Questions..."
              : "Generate Coding Questions"}
          </button>
        </form>
      </div>

      {error && <div className="error-message">{error}</div>}

      {success && <div className="saved-message">✅ {success}</div>}

      {loading && (
        <div className="loading-message">
          AI is preparing coding problems. Please wait...
        </div>
      )}

      {generatedData && (
        <div className="results-container">
          <h2>Generated Coding Questions ({generatedData.questions.length})</h2>

          <p className="results-subtitle">
            {language && language !== "General" ? `${language} • ` : ""}
            {topic} | Difficulty: {difficulty}
          </p>

          <div className="review-banner">
            Please review AI-generated coding problems and sample outputs before
            saving. You can edit any field or delete unwanted questions.
          </div>

          {generatedData.questions.length === 0 ? (
            <div className="empty-state">
              <p>All generated questions were removed. Generate a new set to save.</p>
            </div>
          ) : (
            generatedData.questions.map((question, index) => (
              <div className="question-card" key={index}>
                <div className="question-card-header">
                  <h3>
                    Question {index + 1}: {question.title}
                  </h3>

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
                      onClick={() => deleteCodingQuestion(index)}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {editingIndex === index ? (
                  <>
                    <div className="form-group">
                      <label>Title</label>
                      <input
                        type="text"
                        value={question.title || ""}
                        onChange={(e) =>
                          updateCodingQuestion(index, "title", e.target.value)
                        }
                      />
                    </div>

                    <div className="form-group">
                      <label>Problem Statement</label>
                      <textarea
                        rows="4"
                        value={question.problemStatement || ""}
                        onChange={(e) =>
                          updateCodingQuestion(
                            index,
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
                          updateCodingQuestion(
                            index,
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
                          updateCodingQuestion(
                            index,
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
                          updateCodingQuestion(
                            index,
                            "outputFormat",
                            e.target.value,
                          )
                        }
                      />
                    </div>

                    <div className="coding-section">
                      <h4>Sample Test Cases</h4>

                      {(question.sampleCases || []).map(
                        (sample, sampleIndex) => (
                          <div className="sample-case" key={sampleIndex}>
                            <div className="form-group">
                              <label>Sample {sampleIndex + 1} Input</label>
                              <textarea
                                rows="2"
                                value={sample.input || ""}
                                onChange={(e) =>
                                  updateCodingSample(
                                    index,
                                    sampleIndex,
                                    "input",
                                    e.target.value,
                                  )
                                }
                              />
                            </div>

                            <div className="form-group">
                              <label>Sample {sampleIndex + 1} Output</label>
                              <textarea
                                rows="2"
                                value={sample.output || ""}
                                onChange={(e) =>
                                  updateCodingSample(
                                    index,
                                    sampleIndex,
                                    "output",
                                    e.target.value,
                                  )
                                }
                              />
                            </div>

                            <button
                              type="button"
                              className="delete-button"
                              onClick={() =>
                                removeCodingSample(index, sampleIndex)
                              }
                            >
                              Remove Sample
                            </button>
                          </div>
                        ),
                      )}

                      <button
                        type="button"
                        className="view-button"
                        onClick={() => addCodingSample(index)}
                      >
                        + Add Sample Case
                      </button>
                    </div>

                    <div className="form-group">
                      <label>Explanation</label>
                      <textarea
                        rows="3"
                        value={question.explanation || ""}
                        onChange={(e) =>
                          updateCodingQuestion(
                            index,
                            "explanation",
                            e.target.value,
                          )
                        }
                      />
                    </div>
                  </>
                ) : (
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

                    <div className="coding-section">
                      <h4>Sample Test Cases</h4>

                      {(question.sampleCases || []).map(
                        (sample, sampleIndex) => (
                          <div className="sample-case" key={sampleIndex}>
                            <h5>Sample {sampleIndex + 1}</h5>

                            <p>
                              <strong>Input:</strong>
                            </p>

                            <pre>{sample.input}</pre>

                            <p>
                              <strong>Output:</strong>
                            </p>

                            <pre>{sample.output}</pre>
                          </div>
                        ),
                      )}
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
              {saving ? "Saving..." : "Save Coding Assessment"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default CodingGenerator;
