'use strict';

// Student data is loaded from the REST API; no browser-side sample or storage.
let students = [];

const getElement = (id) => document.getElementById(id);
const tableBody = getElement('student-table-body');
const studentForm = getElement('student-entry-form');
const filterForm = document.querySelector('.filter-bar');
const detailsPanel = getElement('student-details');
let editingRegisterNumber = null;
let isSubmitting = false;
let isLoadingStudents = false;
const departmentDefaults = ['Business Administration', 'Computer Science', 'Electronics', 'Mechanical Engineering'];

function normalizeStudent(student) {
  return {
    id: student.id,
    registerNumber: student.student_id ?? student.registerNumber ?? '',
    fullName: student.full_name ?? student.fullName ?? '',
    email: student.email ?? '',
    phone: student.phone ?? '',
    gender: student.gender ?? '',
    department: student.department ?? '',
    year: String(student.year ?? ''),
    address: student.address ?? ''
  };
}

async function apiRequest(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers }
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || payload.message || `Request failed (${response.status}).`);
  }
  return payload;
}

function studentFromResponse(payload) {
  return normalizeStudent(payload.student ?? payload.data ?? payload);
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function getYearLabel(year) {
  const labels = { '1': 'First year', '2': 'Second year', '3': 'Third year', '4': 'Fourth year' };
  return labels[String(year)] || `Year ${year}`;
}

function populateDepartmentOptions() {
  const departments = [...new Set([...departmentDefaults, ...students.map((student) => student.department).filter(Boolean)])].sort();
  const filter = getElement('department-filter');
  const formSelect = getElement('department');
  const selectedFilter = filter.value;
  const selectedDepartment = formSelect.value;

  filter.innerHTML = '<option value="">All departments</option>';
  formSelect.innerHTML = '<option value="">Select department</option>';

  departments.forEach((department) => {
    const safeDepartment = escapeHTML(department);
    filter.insertAdjacentHTML('beforeend', `<option value="${safeDepartment}">${safeDepartment}</option>`);
    formSelect.insertAdjacentHTML('beforeend', `<option value="${safeDepartment}">${safeDepartment}</option>`);
  });

  filter.value = departments.includes(selectedFilter) ? selectedFilter : '';
  formSelect.value = departments.includes(selectedDepartment) ? selectedDepartment : '';
}

function getFilteredStudents() {
  const searchTerm = getElement('student-search').value.trim().toLocaleLowerCase();
  const department = getElement('department-filter').value;
  const year = getElement('year-filter').value;

  return students.filter((student) => {
    const matchesSearch = !searchTerm ||
      student.fullName.toLocaleLowerCase().includes(searchTerm) ||
      student.registerNumber.toLocaleLowerCase().includes(searchTerm);
    const matchesDepartment = !department || student.department === department;
    const matchesYear = !year || String(student.year) === year;
    return matchesSearch && matchesDepartment && matchesYear;
  });
}

function renderStudentTable() {
  const visibleStudents = getFilteredStudents();
  getElement('student-record-count').textContent = `${students.length} ${students.length === 1 ? 'student' : 'students'}`;

  if (visibleStudents.length === 0) {
    const message = isLoadingStudents ? 'Loading student records…' : 'No students match these filters.';
    tableBody.innerHTML = `<tr class="empty-state-row"><td colspan="6">${message}</td></tr>`;
    getElement('student-list-status').textContent = isLoadingStudents ? 'Loading student records.' : 'No matching students found.';
    return;
  }

  tableBody.innerHTML = visibleStudents.map((student) => {
    const registerNumber = escapeHTML(student.registerNumber);
    const id = escapeHTML(student.id);
    return `
      <tr>
        <td>${registerNumber}</td>
        <td>${escapeHTML(student.fullName)}</td>
        <td>${escapeHTML(student.email)}</td>
        <td>${escapeHTML(student.department)}</td>
        <td>${escapeHTML(getYearLabel(student.year))}</td>
        <td>
          <div class="table-actions">
            <button class="button button-secondary" type="button" data-action="details" data-id="${id}">View</button>
            <button class="button button-edit" type="button" data-action="edit" data-id="${id}">Edit</button>
            <button class="button button-delete" type="button" data-action="delete" data-id="${id}">Delete</button>
          </div>
        </td>
      </tr>`;
  }).join('');

  getElement('student-list-status').textContent = `${visibleStudents.length} ${visibleStudents.length === 1 ? 'student' : 'students'} shown.`;
}

function updateDashboardStatistics() {
  getElement('total-students').textContent = students.length;
  getElement('department-count').textContent = new Set(students.map((student) => student.department)).size;
  getElement('first-year-count').textContent = students.filter((student) => String(student.year) === '1').length;
  getElement('second-year-count').textContent = students.filter((student) => String(student.year) === '2').length;
}

function refreshDashboard() {
  populateDepartmentOptions();
  updateDashboardStatistics();
  renderStudentTable();
}

async function loadStudents() {
  isLoadingStudents = true;
  renderStudentTable();
  try {
    const payload = await apiRequest('/api/students');
    const records = Array.isArray(payload) ? payload : (payload.students ?? payload.data);
    if (!Array.isArray(records)) throw new Error('The student list response was not in the expected format.');
    students = records.map(normalizeStudent);
    refreshDashboard();
    return true;
  } catch (error) {
    students = [];
    refreshDashboard();
    getElement('student-list-status').textContent = error.message;
    showStatus(error.message, 'error');
    return false;
  } finally {
    isLoadingStudents = false;
    renderStudentTable();
  }
}

function showStatus(message, type = 'success') {
  const status = getElement('form-status');
  status.textContent = message;
  status.dataset.type = type;
  status.classList.toggle('is-error', type === 'error');
  status.classList.toggle('is-success', type === 'success');
}

function clearStatus() {
  const status = getElement('form-status');
  status.textContent = '';
  delete status.dataset.type;
  status.classList.remove('is-error', 'is-success');
}

function readStudentForm() {
  const formData = new FormData(studentForm);
  return {
    registerNumber: formData.get('registerNumber').trim(),
    fullName: formData.get('fullName').trim(),
    email: formData.get('email').trim(),
    phone: formData.get('phone').trim(),
    gender: formData.get('gender'),
    department: formData.get('department'),
    year: formData.get('year'),
    address: formData.get('address').trim()
  };
}

function validateStudent(student) {
  if (!student.registerNumber || !student.fullName || !student.email || !student.department || !student.year) {
    return 'Please complete all required fields.';
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(student.email)) {
    return 'Enter a valid email address.';
  }

  const duplicate = students.some((existing) =>
    existing.registerNumber.toLocaleLowerCase() === student.registerNumber.toLocaleLowerCase() &&
    String(existing.id) !== String(editingRegisterNumber)
  );
  if (duplicate) {
    return 'That register number is already in use.';
  }

  return '';
}

function setFormMode(isEditing) {
  getElement('student-form-heading').textContent = isEditing ? 'Edit student' : 'Add a student';
  studentForm.querySelector('[type="submit"]').textContent = isEditing ? 'Save changes' : 'Save student';
}

function resetStudentForm() {
  studentForm.reset();
  getElement('register-number').readOnly = false;
  editingRegisterNumber = null;
  setFormMode(false);
  clearStatus();
}

async function startEditingStudent(id) {
  try {
    const student = studentFromResponse(await apiRequest(`/api/students/${encodeURIComponent(id)}`));
    editingRegisterNumber = student.id;
    getElement('register-number').value = student.registerNumber;
    getElement('register-number').readOnly = true;
    getElement('full-name').value = student.fullName;
    getElement('email').value = student.email;
    getElement('phone').value = student.phone;
    getElement('gender').value = student.gender;
    getElement('department').value = student.department;
    getElement('year').value = String(student.year);
    getElement('address').value = student.address;
    setFormMode(true);
    showStatus(`Editing ${student.fullName}. Update the fields and save your changes.`, 'success');
    getElement('student-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
    getElement('full-name').focus({ preventScroll: true });
  } catch (error) {
    showStatus(error.message, 'error');
  }
}

async function showStudentDetails(id) {
  try {
    const student = studentFromResponse(await apiRequest(`/api/students/${encodeURIComponent(id)}`));

    const detailValues = {
      'detail-register-number': student.registerNumber,
      'detail-full-name': student.fullName,
      'detail-email': student.email,
      'detail-phone': student.phone,
      'detail-gender': student.gender,
      'detail-department': student.department,
      'detail-year': getYearLabel(student.year),
      'detail-address': student.address
    };
    Object.entries(detailValues).forEach(([fieldId, value]) => {
      getElement(fieldId).textContent = value || 'Not provided';
    });
    detailsPanel.hidden = false;
    getElement('close-details').focus();
  } catch (error) {
    showStatus(error.message, 'error');
  }
}

function closeStudentDetails() {
  detailsPanel.hidden = true;
}

async function deleteStudent(id) {
  const student = students.find((record) => String(record.id) === String(id));
  if (!student) return;
  const confirmed = window.confirm(`Delete ${student.fullName} (${student.registerNumber})?`);
  if (!confirmed) return;
  try {
    await apiRequest(`/api/students/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (String(editingRegisterNumber) === String(id)) resetStudentForm();
    if (!detailsPanel.hidden && getElement('detail-register-number').textContent === student.registerNumber) closeStudentDetails();
    if (await loadStudents()) showStatus(`${student.fullName} was deleted.`, 'success');
  } catch (error) {
    showStatus(error.message, 'error');
  }
}

async function handleStudentSubmit(event) {
  event.preventDefault();
  if (isSubmitting) return;
  clearStatus();

  if (!studentForm.reportValidity()) return;
  const student = readStudentForm();
  const validationMessage = validateStudent(student);
  if (validationMessage) {
    showStatus(validationMessage, 'error');
    return;
  }

  isSubmitting = true;
  const submitButton = studentForm.querySelector('[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = editingRegisterNumber ? 'Saving…' : 'Adding…';
  try {
    const isEditing = Boolean(editingRegisterNumber);
    const body = {
      student_id: student.registerNumber,
      full_name: student.fullName,
      email: student.email,
      phone: student.phone,
      gender: student.gender,
      department: student.department,
      year: Number(student.year),
      address: student.address
    };
    const url = isEditing ? `/api/students/${encodeURIComponent(editingRegisterNumber)}` : '/api/students';
    await apiRequest(url, { method: isEditing ? 'PUT' : 'POST', body: JSON.stringify(body) });
    resetStudentForm();
    if (await loadStudents()) showStatus(`${student.fullName} was ${isEditing ? 'updated' : 'added'} successfully.`, 'success');
  } catch (error) {
    showStatus(error.message, 'error');
  } finally {
    isSubmitting = false;
    submitButton.disabled = false;
    setFormMode(Boolean(editingRegisterNumber));
  }
}

function handleTableAction(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;

  const { action, id } = button.dataset;
  if (action === 'details') showStudentDetails(id);
  if (action === 'edit') startEditingStudent(id);
  if (action === 'delete') deleteStudent(id);
}

function initializeDashboard() {
  loadStudents();

  studentForm.addEventListener('submit', handleStudentSubmit);
  studentForm.addEventListener('reset', () => {
    window.setTimeout(() => {
      getElement('register-number').readOnly = false;
      if (editingRegisterNumber) resetStudentForm();
      else {
        setFormMode(false);
        clearStatus();
      }
    }, 0);
  });
  tableBody.addEventListener('click', handleTableAction);
  getElement('student-search').addEventListener('input', renderStudentTable);
  getElement('department-filter').addEventListener('change', renderStudentTable);
  getElement('year-filter').addEventListener('change', renderStudentTable);
  filterForm.addEventListener('submit', (event) => event.preventDefault());
  filterForm.addEventListener('reset', () => window.setTimeout(renderStudentTable, 0));
  getElement('close-details').addEventListener('click', closeStudentDetails);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !detailsPanel.hidden) closeStudentDetails();
  });
}

document.addEventListener('DOMContentLoaded', initializeDashboard);
