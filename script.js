const STORAGE_KEY = "classroom-attendance-v1";

const elements = {
  date: document.querySelector("#attendance-date"),
  todayLabel: document.querySelector("#today-label"),
  notice: document.querySelector("#notice"),
  totalStudents: document.querySelector("#total-students"),
  classesMarked: document.querySelector("#classes-marked"),
  presentToday: document.querySelector("#present-today"),
  classAverage: document.querySelector("#class-average"),
  rows: document.querySelector("#student-rows"),
  emptyState: document.querySelector("#empty-state"),
  noResults: document.querySelector("#no-results"),
  search: document.querySelector("#student-search"),
  recordCount: document.querySelector("#record-count"),
  statusDate: document.querySelector("#status-date"),
  tableFooter: document.querySelector("#table-footer-text"),
  form: document.querySelector("#student-form"),
  reportStudent: document.querySelector("#report-student"),
  reportContent: document.querySelector("#report-content"),
};

let noticeTimer;
let students = loadStudents();

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function loadStudents() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(saved)) {
      throw new Error("Stored student data is not a list.");
    }

    return saved.filter((student) => (
      student &&
      typeof student.id === "string" &&
      typeof student.name === "string" &&
      typeof student.registerNumber === "string" &&
      typeof student.department === "string" &&
      typeof student.year === "string" &&
      student.attendance &&
      typeof student.attendance === "object" &&
      !Array.isArray(student.attendance)
    ));
  } catch (error) {
    showNotice("Student data could not be loaded from this browser. Check storage settings and refresh.", "error");
    return [];
  }
}

function saveStudents() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
    return true;
  } catch (error) {
    showNotice("Your changes could not be saved. Check that browser storage is available.", "error");
    return false;
  }
}

function showNotice(message, type) {
  window.clearTimeout(noticeTimer);
  elements.notice.textContent = message;
  elements.notice.className = `notice ${type || "success"}`;
  elements.notice.hidden = false;
  noticeTimer = window.setTimeout(() => {
    elements.notice.hidden = true;
  }, 5000);
}

function formatDate(dateString) {
  if (!dateString) return "";
  const date = new Date(`${dateString}T00:00:00`);
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

function percentageFor(student) {
  const statuses = Object.values(student.attendance);
  if (statuses.length === 0) return 0;
  const present = statuses.filter((status) => status === "Present").length;
  return Math.round((present / statuses.length) * 100);
}

function createCell(className, text) {
  const cell = document.createElement("td");
  if (className) cell.className = className;
  cell.textContent = text;
  return cell;
}

function renderRows() {
  const date = elements.date.value;
  const query = elements.search.value.trim().toLocaleLowerCase();
  const filtered = students.filter((student) => (
    student.name.toLocaleLowerCase().includes(query) ||
    student.registerNumber.toLocaleLowerCase().includes(query)
  ));

  elements.rows.replaceChildren();
  filtered.forEach((student) => {
    const row = document.createElement("tr");
    const nameCell = document.createElement("td");
    const studentIdentity = document.createElement("div");
    studentIdentity.className = "student-identity";
    const initials = document.createElement("span");
    initials.className = "student-avatar";
    initials.textContent = student.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    const name = document.createElement("span");
    name.className = "student-name";
    name.textContent = student.name;
    studentIdentity.append(initials, name);
    nameCell.append(studentIdentity);

    const statusCell = document.createElement("td");
    const statusSelect = document.createElement("select");
    statusSelect.className = "status-select";
    statusSelect.setAttribute("aria-label", `Attendance status for ${student.name}`);
    [
      { value: "", label: "Select status" },
      { value: "Present", label: "Present" },
      { value: "Absent", label: "Absent" },
    ].forEach((optionData) => {
      const option = document.createElement("option");
      option.value = optionData.value;
      option.textContent = optionData.label;
      statusSelect.append(option);
    });
    statusSelect.value = student.attendance[date] || "";
    statusCell.append(statusSelect);

    const saveCell = document.createElement("td");
    const saveButton = document.createElement("button");
    saveButton.type = "button";
    saveButton.className = "row-save-button";
    saveButton.textContent = student.attendance[date] ? "Update" : "Save";
    saveButton.addEventListener("click", () => {
      const selectedStatus = statusSelect.value;
      if (!selectedStatus) {
        statusSelect.focus();
        showNotice("Choose Present or Absent before saving attendance.", "error");
        return;
      }

      student.attendance[date] = selectedStatus;
      const saved = saveStudents();
      render();
      if (saved) showNotice(`Attendance saved for ${student.name}.`, "success");
    });
    saveCell.append(saveButton);

    const savedStatus = student.attendance[date];
    const statusBadge = document.createElement("span");
    statusBadge.className = savedStatus ? `status-badge ${savedStatus.toLowerCase()}` : "status-badge unmarked";
    statusBadge.textContent = savedStatus || "Not marked";
    statusCell.prepend(statusBadge);

    const attendanceCell = document.createElement("td");
    const percent = document.createElement("div");
    percent.className = "attendance-percent";
    const value = document.createElement("strong");
    value.textContent = `${percentageFor(student)}%`;
    const track = document.createElement("span");
    track.className = "progress-track";
    const fill = document.createElement("i");
    fill.style.width = `${percentageFor(student)}%`;
    track.append(fill);
    percent.append(value, track);
    attendanceCell.append(percent);

    row.append(
      nameCell,
      createCell("register-cell", student.registerNumber),
      createCell("", student.department),
      createCell("year-cell", `Year ${student.year}`),
      statusCell,
      attendanceCell,
      saveCell,
    );
    elements.rows.append(row);
  });

  elements.emptyState.hidden = students.length > 0;
  elements.noResults.hidden = students.length === 0 || filtered.length > 0;
  elements.recordCount.textContent = `${students.length} ${students.length === 1 ? "student" : "students"}`;
  elements.tableFooter.textContent = `Showing ${filtered.length} of ${students.length} ${students.length === 1 ? "student" : "students"}`;
}

function renderStats() {
  const date = elements.date.value;
  const marked = students.filter((student) => student.attendance[date]);
  const present = marked.filter((student) => student.attendance[date] === "Present").length;
  const percentages = students.map(percentageFor);
  const average = percentages.length
    ? Math.round(percentages.reduce((sum, value) => sum + value, 0) / percentages.length)
    : 0;

  elements.totalStudents.textContent = String(students.length);
  elements.classesMarked.replaceChildren();
  elements.classesMarked.append(document.createTextNode(`${marked.length} `));
  const total = document.createElement("small");
  total.textContent = `/ ${students.length}`;
  elements.classesMarked.append(total);
  elements.presentToday.textContent = String(present);
  elements.classAverage.textContent = `${average}%`;
  elements.statusDate.textContent = date ? `· ${formatDate(date)}` : "";
  elements.todayLabel.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date());
}

function renderReport() {
  const selectedId = elements.reportStudent.value;
  const selectedStudent = students.find((student) => student.id === selectedId);
  elements.reportStudent.replaceChildren();

  if (students.length === 0) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "Add students to see reports";
    elements.reportStudent.append(option);
    elements.reportStudent.disabled = true;
    const emptyMessage = document.createElement("div");
    emptyMessage.className = "report-empty";
    emptyMessage.textContent = "Your attendance report will appear here once you add students.";
    elements.reportContent.replaceChildren(emptyMessage);
    return;
  }

  elements.reportStudent.disabled = false;
  students.forEach((student) => {
    const option = document.createElement("option");
    option.value = student.id;
    option.textContent = `${student.name} · ${student.registerNumber}`;
    elements.reportStudent.append(option);
  });

  const currentStudent = selectedStudent || students[0];
  elements.reportStudent.value = currentStudent.id;
  const statuses = Object.values(currentStudent.attendance);
  const totalClasses = statuses.length;
  const presentDays = statuses.filter((status) => status === "Present").length;
  const absentDays = statuses.filter((status) => status === "Absent").length;
  const percent = percentageFor(currentStudent);

  elements.reportContent.replaceChildren();
  const summary = document.createElement("div");
  summary.className = "report-summary";
  const studentName = document.createElement("strong");
  studentName.textContent = currentStudent.name;
  const register = document.createElement("span");
  register.textContent = currentStudent.registerNumber;
  summary.append(studentName, register);

  const percentage = document.createElement("div");
  percentage.className = "report-percentage";
  const value = document.createElement("strong");
  value.textContent = `${percent}%`;
  const label = document.createElement("span");
  label.textContent = "Attendance";
  percentage.append(value, label);

  const progress = document.createElement("div");
  progress.className = "report-progress";
  const progressFill = document.createElement("i");
  progressFill.style.width = `${percent}%`;
  progress.append(progressFill);

  const metrics = document.createElement("div");
  metrics.className = "report-metrics";
  [
    { label: "Total classes", value: totalClasses, className: "" },
    { label: "Present days", value: presentDays, className: "metric-present" },
    { label: "Absent days", value: absentDays, className: "metric-absent" },
  ].forEach((metric) => {
    const item = document.createElement("div");
    item.className = "report-metric";
    const metricValue = document.createElement("strong");
    metricValue.className = metric.className;
    metricValue.textContent = String(metric.value);
    const metricLabel = document.createElement("span");
    metricLabel.textContent = metric.label;
    item.append(metricValue, metricLabel);
    metrics.append(item);
  });

  elements.reportContent.append(summary, percentage, progress, metrics);
}

function render() {
  renderStats();
  renderRows();
  renderReport();
}

elements.date.value = localDateString(new Date());
elements.date.addEventListener("change", render);
elements.search.addEventListener("input", renderRows);
elements.reportStudent.addEventListener("change", renderReport);

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(elements.form);
  const name = String(formData.get("name") || "").trim();
  const registerNumber = String(formData.get("registerNumber") || "").trim();
  const department = String(formData.get("department") || "").trim();
  const year = String(formData.get("year") || "");

  if (!name || !registerNumber || !department || !year) {
    showNotice("Complete every student detail before adding.", "error");
    return;
  }
  if (students.some((student) => student.registerNumber.toLocaleLowerCase() === registerNumber.toLocaleLowerCase())) {
    showNotice("That register number is already in the classroom.", "error");
    document.querySelector("#register-number").focus();
    return;
  }

  students.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    registerNumber,
    department,
    year,
    attendance: {},
  });
  const saved = saveStudents();
  elements.form.reset();
  render();
  if (saved) showNotice(`${name} has been added to the classroom.`, "success");
});

render();