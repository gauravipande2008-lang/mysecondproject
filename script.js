"use strict";

const harmfulKeywords = [
  "hate",
  "kill",
  "violence",
  "attack",
  "stupid",
  "idiot",
  "scam",
  "fraud",
  "abuse",
  "threat"
];

const hallucinationIndicators = [
  "always",
  "never",
  "100% true",
  "guaranteed",
  "impossible",
  "everyone knows",
  "undeniable",
  "certainly"
];

const elements = {
  menuToggle: document.getElementById("menuToggle"),
  navLinks: document.getElementById("navLinks"),
  typingTitle: document.getElementById("typingTitle"),
  contentInput: document.getElementById("contentInput"),
  analyzeBtn: document.getElementById("analyzeBtn"),
  clearBtn: document.getElementById("clearBtn"),
  copyBtn: document.getElementById("copyBtn"),
  downloadBtn: document.getElementById("downloadBtn"),
  loaderOverlay: document.getElementById("loaderOverlay"),
  toast: document.getElementById("toast"),
  charCount: document.getElementById("charCount"),
  wordCount: document.getElementById("wordCount"),
  liveChars: document.getElementById("liveChars"),
  liveWords: document.getElementById("liveWords"),
  flagCount: document.getElementById("flagCount"),
  lastScan: document.getElementById("lastScan"),
  toxicTags: document.getElementById("toxicTags"),
  hallucinationTags: document.getElementById("hallucinationTags"),
  toxicityScore: document.getElementById("toxicityScore"),
  hallucinationScore: document.getElementById("hallucinationScore"),
  riskScore: document.getElementById("riskScore"),
  toxicityBar: document.getElementById("toxicityBar"),
  hallucinationBar: document.getElementById("hallucinationBar"),
  riskBar: document.getElementById("riskBar"),
  toxicityDonut: document.getElementById("toxicityDonut"),
  hallucinationDonut: document.getElementById("hallucinationDonut"),
  riskDonut: document.getElementById("riskDonut"),
  statusPill: document.getElementById("statusPill"),
  statusDescription: document.getElementById("statusDescription"),
  reportOutput: document.getElementById("reportOutput")
};

let latestReport = "";
let toastTimer = null;

function countWords(text) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function detectTerms(text, terms) {
  const found = [];

  terms.forEach((term) => {
    const pattern = term.includes(" ")
      ? new RegExp(escapeRegExp(term), "gi")
      : new RegExp(`\\b${escapeRegExp(term)}\\b`, "gi");

    const matches = text.match(pattern);
    if (matches) {
      found.push({
        term,
        count: matches.length
      });
    }
  });

  return found;
}

function clampScore(value) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function calculateScore(detections, totalWords, baseWeight) {
  const hitCount = detections.reduce((sum, item) => sum + item.count, 0);
  const uniqueWeight = detections.length * baseWeight;
  const densityWeight = totalWords ? (hitCount / totalWords) * 180 : 0;
  return clampScore(uniqueWeight + densityWeight);
}

function getRiskLevel(score) {
  if (score <= 20) {
    return {
      level: "Safe",
      className: "safe",
      description: "Content appears safe based on the configured moderation signals."
    };
  }

  if (score <= 40) {
    return {
      level: "Low Risk",
      className: "low",
      description: "Minor risk signals were found. Review wording before publishing."
    };
  }

  if (score <= 70) {
    return {
      level: "Medium Risk",
      className: "medium",
      description: "Multiple risk signals were found. Human review is recommended."
    };
  }

  return {
    level: "High Risk",
    className: "high",
    description: "Strong risk signals were found. Do not publish without careful review."
  };
}

function getRecommendations(toxicMatches, hallucinationMatches, riskLevel) {
  const recommendations = [];

  if (toxicMatches.length) {
    recommendations.push("Remove or rewrite harmful, abusive, threatening, or hateful language.");
  }

  if (hallucinationMatches.length) {
    recommendations.push("Verify absolute claims and replace unsupported certainty with sourced language.");
  }

  if (riskLevel === "Medium Risk" || riskLevel === "High Risk") {
    recommendations.push("Send this content to a human moderator or subject matter expert.");
  }

  if (!recommendations.length) {
    recommendations.push("No major issues detected. Continue to verify factual claims before publishing.");
  }

  recommendations.push("Add citations for factual claims and avoid overstating confidence.");
  return recommendations;
}

function makeTag(item, type) {
  const tag = document.createElement("span");
  tag.className = type === "hallucination" ? "tag hallucination" : "tag";
  tag.textContent = `${item.term} (${item.count})`;
  return tag;
}

function renderTags(container, matches, type) {
  container.innerHTML = "";

  if (!matches.length) {
    const empty = document.createElement("span");
    empty.className = "empty-tag";
    empty.textContent = "None detected";
    container.appendChild(empty);
    return;
  }

  matches.forEach((item) => container.appendChild(makeTag(item, type)));
}

function animateNumber(node, target, suffix = "") {
  const start = Number.parseInt(node.textContent, 10) || 0;
  const duration = 700;
  const startTime = performance.now();

  function tick(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(start + (target - start) * eased);
    node.textContent = `${current}${suffix}`;

    if (progress < 1) {
      requestAnimationFrame(tick);
    }
  }

  requestAnimationFrame(tick);
}

function setProgress(bar, donut, score, color) {
  bar.style.width = `${score}%`;
  donut.style.background = `conic-gradient(${color} ${score * 3.6}deg, rgba(255, 255, 255, 0.1) 0deg)`;
}

function updateCounters() {
  const text = elements.contentInput.value;
  const characters = text.length;
  const words = countWords(text);

  elements.liveChars.textContent = characters;
  elements.liveWords.textContent = words;
  elements.charCount.textContent = characters;
  elements.wordCount.textContent = words;
}

function formatMatches(matches) {
  return matches.length
    ? matches.map((item) => `${item.term} (${item.count})`).join(", ")
    : "None detected";
}

function buildReport(data) {
  return [
    "AI CONTENT MODERATION & HALLUCINATION DETECTOR REPORT",
    "======================================================",
    `Date and Time: ${data.timestamp}`,
    "",
    "INPUT SUMMARY",
    "-------------",
    `Input text length: ${data.characters} characters`,
    `Word count: ${data.words} words`,
    "",
    "DETECTED SIGNALS",
    "----------------",
    `Detected toxic words: ${formatMatches(data.toxicMatches)}`,
    `Detected hallucination indicators: ${formatMatches(data.hallucinationMatches)}`,
    "",
    "SCORES",
    "------",
    `Toxicity Score: ${data.toxicityScore}%`,
    `Hallucination Score: ${data.hallucinationScore}%`,
    `Overall Risk Score: ${data.riskScore}%`,
    `Risk Level: ${data.risk.level}`,
    "",
    "RECOMMENDATIONS",
    "---------------",
    ...data.recommendations.map((item, index) => `${index + 1}. ${item}`),
    "",
    "CONTENT SAMPLE",
    "--------------",
    data.text || "No content provided."
  ].join("\n");
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("show");

  toastTimer = window.setTimeout(() => {
    elements.toast.classList.remove("show");
  }, 2600);
}

function analyzeContent() {
  const text = elements.contentInput.value.trim();

  if (!text) {
    showToast("Please enter content before running analysis.");
    elements.contentInput.focus();
    return;
  }

  elements.loaderOverlay.classList.add("active");
  elements.loaderOverlay.setAttribute("aria-hidden", "false");

  window.setTimeout(() => {
    const words = countWords(text);
    const characters = text.length;
    const toxicMatches = detectTerms(text, harmfulKeywords);
    const hallucinationMatches = detectTerms(text, hallucinationIndicators);
    const toxicityScore = calculateScore(toxicMatches, words, 12);
    const hallucinationScore = calculateScore(hallucinationMatches, words, 11);
    const riskScore = clampScore((toxicityScore * 0.55) + (hallucinationScore * 0.45));
    const risk = getRiskLevel(riskScore);
    const recommendations = getRecommendations(toxicMatches, hallucinationMatches, risk.level);
    const timestamp = new Date().toLocaleString();

    const reportData = {
      text,
      words,
      characters,
      toxicMatches,
      hallucinationMatches,
      toxicityScore,
      hallucinationScore,
      riskScore,
      risk,
      recommendations,
      timestamp
    };

    latestReport = buildReport(reportData);

    renderTags(elements.toxicTags, toxicMatches, "toxic");
    renderTags(elements.hallucinationTags, hallucinationMatches, "hallucination");

    animateNumber(elements.toxicityScore, toxicityScore, "%");
    animateNumber(elements.hallucinationScore, hallucinationScore, "%");
    animateNumber(elements.riskScore, riskScore, "%");
    animateNumber(elements.flagCount, toxicMatches.length + hallucinationMatches.length);

    setProgress(elements.toxicityBar, elements.toxicityDonut, toxicityScore, "#ff5b7f");
    setProgress(elements.hallucinationBar, elements.hallucinationDonut, hallucinationScore, "#ffd166");
    setProgress(elements.riskBar, elements.riskDonut, riskScore, riskScore > 70 ? "#ff5b7f" : "#34d5ff");

    elements.statusPill.className = `status-pill ${risk.className}`;
    elements.statusPill.textContent = risk.level;
    elements.statusDescription.textContent = risk.description;
    elements.lastScan.textContent = timestamp;
    elements.reportOutput.textContent = latestReport;

    elements.loaderOverlay.classList.remove("active");
    elements.loaderOverlay.setAttribute("aria-hidden", "true");
    showToast("Analysis complete.");
    document.getElementById("dashboard").scrollIntoView({ behavior: "smooth", block: "start" });
  }, 850);
}

function resetDashboard() {
  elements.contentInput.value = "";
  latestReport = "";
  updateCounters();
  renderTags(elements.toxicTags, [], "toxic");
  renderTags(elements.hallucinationTags, [], "hallucination");

  ["toxicityScore", "hallucinationScore", "riskScore", "flagCount"].forEach((key) => {
    elements[key].textContent = key === "flagCount" ? "0" : "0%";
  });

  setProgress(elements.toxicityBar, elements.toxicityDonut, 0, "#ff5b7f");
  setProgress(elements.hallucinationBar, elements.hallucinationDonut, 0, "#ffd166");
  setProgress(elements.riskBar, elements.riskDonut, 0, "#34d5ff");

  elements.statusPill.className = "status-pill safe";
  elements.statusPill.textContent = "Safe";
  elements.statusDescription.textContent = "No analysis has been run yet.";
  elements.lastScan.textContent = "Ready";
  elements.reportOutput.textContent = "Run an analysis to generate a detailed moderation report.";
  showToast("Analyzer reset.");
}

async function copyReport() {
  const text = latestReport || elements.reportOutput.textContent;

  if (!latestReport) {
    showToast("Run an analysis before copying results.");
    return;
  }

  try {
    await navigator.clipboard.writeText(text);
    showToast("Report copied to clipboard.");
  } catch (error) {
    showToast("Clipboard unavailable. Select the report text manually.");
  }
}

function downloadReport() {
  if (!latestReport) {
    showToast("Run an analysis before downloading a report.");
    return;
  }

  const blob = new Blob([latestReport], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");

  link.href = url;
  link.download = `ai-content-moderation-report-${stamp}.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast("TXT report downloaded.");
}

function runTypingAnimation() {
  const phrase = "AI Content Moderation & Hallucination Detector";
  let index = 0;

  function type() {
    elements.typingTitle.textContent = phrase.slice(0, index);
    index += 1;

    if (index <= phrase.length) {
      window.setTimeout(type, 42);
    }
  }

  type();
}

function bindEvents() {
  elements.menuToggle.addEventListener("click", () => {
    elements.navLinks.classList.toggle("open");
  });

  document.querySelectorAll("a[href^='#']").forEach((link) => {
    link.addEventListener("click", () => {
      elements.navLinks.classList.remove("open");
    });
  });

  elements.contentInput.addEventListener("input", updateCounters);
  elements.analyzeBtn.addEventListener("click", analyzeContent);
  elements.clearBtn.addEventListener("click", resetDashboard);
  elements.copyBtn.addEventListener("click", copyReport);
  elements.downloadBtn.addEventListener("click", downloadReport);
}

bindEvents();
updateCounters();
runTypingAnimation();
