// Assessment export helpers (JSON download & printable PDF sheet)

function safeFilename(title) {
  return (title || "assessment")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "assessment";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function exportAssessmentJson(assessment) {
  const payload = {
    title: assessment.title,
    topic: assessment.topic,
    difficulty: assessment.difficulty,
    questionType: assessment.questionType,
    totalQuestions: assessment.questions?.length ?? assessment.numberOfQuestions ?? 0,
    createdAt: assessment.createdAt || null,
    questions: (assessment.questions || []).map((q) =>
      assessment.questionType === "CODING"
        ? {
            title: q.title || q.questionText,
            problemStatement: q.problemStatement,
            constraints: q.constraints,
            inputFormat: q.inputFormat,
            outputFormat: q.outputFormat,
            sampleCases: (q.sampleCases || []).map((s) => ({
              input: s.input,
              output: s.output,
            })),
            explanation: q.explanation,
          }
        : {
            questionText: q.questionText,
            options: (q.options || []).map((o) => ({
              optionText: o.optionText,
              correct: Boolean(o.correct),
            })),
            explanation: q.explanation,
          },
    ),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${safeFilename(assessment.title)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportAssessmentPrintablePdf(assessment) {
  const printWindow = window.open("", "_blank", "width=900,height=700");
  if (!printWindow) {
    window.alert("Please allow pop-ups in your browser to export as PDF.");
    return;
  }

  const questionsHtml = (assessment.questions || [])
    .map((q, index) => {
      if (assessment.questionType === "CODING") {
        const samples = (q.sampleCases || [])
          .map(
            (s, si) => `
              <div class="sample">
                <strong>Sample ${si + 1}</strong>
                <div><em>Input:</em><pre>${escapeHtml(s.input)}</pre></div>
                <div><em>Output:</em><pre>${escapeHtml(s.output)}</pre></div>
              </div>`,
          )
          .join("");

        return `
          <section class="question">
            <h3>${index + 1}. ${escapeHtml(q.title || q.questionText)}</h3>
            <p><strong>Problem Statement:</strong> ${escapeHtml(q.problemStatement)}</p>
            <p><strong>Constraints:</strong> ${escapeHtml(q.constraints)}</p>
            <p><strong>Input Format:</strong> ${escapeHtml(q.inputFormat)}</p>
            <p><strong>Output Format:</strong> ${escapeHtml(q.outputFormat)}</p>
            ${samples}
            ${q.explanation ? `<p class="explanation"><strong>Explanation:</strong> ${escapeHtml(q.explanation)}</p>` : ""}
          </section>`;
      }

      const options = (q.options || [])
        .map(
          (o, oi) =>
            `<li class="${o.correct ? "correct" : ""}">${String.fromCharCode(65 + oi)}. ${escapeHtml(o.optionText)}${o.correct ? " <strong>(Correct Answer)</strong>" : ""}</li>`,
        )
        .join("");

      return `
        <section class="question">
          <h3>${index + 1}. ${escapeHtml(q.questionText)}</h3>
          <ul>${options}</ul>
          ${q.explanation ? `<p class="explanation"><strong>Explanation:</strong> ${escapeHtml(q.explanation)}</p>` : ""}
        </section>`;
    })
    .join("");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(assessment.title || "Assessment")}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #1f2937; margin: 32px; line-height: 1.5; }
    header { border-bottom: 2px solid #4f46e5; padding-bottom: 12px; margin-bottom: 24px; }
    h1 { margin: 0 0 6px; font-size: 24px; color: #111827; }
    .meta { color: #4b5563; font-size: 13px; }
    .question { margin-bottom: 20px; padding: 14px 16px; border: 1px solid #e5e7eb; border-radius: 8px; page-break-inside: avoid; }
    .question h3 { margin: 0 0 10px; font-size: 16px; color: #111827; }
    ul { list-style: none; padding-left: 0; margin: 8px 0; }
    li { padding: 4px 8px; border-radius: 4px; margin-bottom: 4px; }
    li.correct { background: #ecfdf5; color: #065f46; }
    .sample { background: #f9fafb; border: 1px solid #e5e7eb; padding: 8px 10px; border-radius: 6px; margin-top: 8px; }
    pre { margin: 4px 0; white-space: pre-wrap; font-family: Consolas, monospace; font-size: 13px; }
    .explanation { margin-top: 10px; padding: 8px 10px; background: #eef2ff; border-radius: 6px; font-size: 13px; }
    @media print { body { margin: 16px; } }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(assessment.title || "Assessment")}</h1>
    <div class="meta">
      Topic: ${escapeHtml(assessment.topic)} &nbsp;|&nbsp;
      Difficulty: ${escapeHtml(assessment.difficulty)} &nbsp;|&nbsp;
      Type: ${escapeHtml(assessment.questionType)} &nbsp;|&nbsp;
      Questions: ${assessment.questions?.length ?? 0}
    </div>
  </header>
  ${questionsHtml}
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}
