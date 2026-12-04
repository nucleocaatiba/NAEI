
// ========================================
// ELEMENTOS
// ========================================

const newStudentSection = document.getElementById("new-student-section");
const studentSection = document.getElementById("student-section");

const userName = document.getElementById("user-name");
const userRole = document.getElementById("user-role");
const logoutButton = document.getElementById("logout-btn");

const form = document.getElementById("student-form");
const fullNameInput = document.getElementById("full-name");
const birthDateInput = document.getElementById("birth-date");
const diagnosisInput = document.getElementById("diagnosis");
const diagnosisLevelInput = document.getElementById("diagnosis-level");
const notesInput = document.getElementById("student-notes");
const message = document.getElementById("form-message");
const saveButton = document.getElementById("save-student");

const studentName = document.getElementById("student-name");
const studentDiagnosis = document.getElementById("student-diagnosis");
const studentBirth = document.getElementById("student-birth");

const profileName = document.getElementById("profile-name");
const profileBirth = document.getElementById("profile-birth");
const studentAvatar = document.getElementById("student-avatar");

const recordsList = document.getElementById("records-list");
const newRecordButton = document.getElementById("new-record-btn");
const exportPdfButton = document.getElementById("export-pdf-btn");
const printStudentName = document.getElementById("print-student-name");

const studentId = new URLSearchParams(window.location.search).get("id");


// ========================================
// CORES DAS ESPECIALIDADES
// ========================================

function normalizeProfession(value) {
    return String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

function getProfessionClass(profession) {

    const p = normalizeProfession(profession);

    if (p.includes("neuropsicopedagog"))
        return "profession-neuropsicopedagogo";

    if (p.includes("psicopedagog"))
        return "profession-psicopedagogo";

    if (p.includes("neuropsicolog"))
        return "profession-neuropsicologo";

    if (p.includes("psicolog"))
        return "profession-psicologo";

    if (p.includes("fono"))
        return "profession-fonoaudiologo";

    if (p.includes("musical"))
        return "profession-musicalizador";

    if (p.includes("assistente social") || p.includes("servico social"))
        return "profession-assistente-social";

    if (p.includes("psicomotric"))
        return "profession-psicomotricista";

    return "profession-default";
}


// ========================================
// INICIALIZAÇÃO
// ========================================

async function init() {

    try {

        const {
            data: { user },
            error
        } = await supabaseClient.auth.getUser();

        if (error || !user) {
            window.location.href = "index.html";
            return;
        }

        await loadProfile(user.id);

        if (studentId) {

            newStudentSection.style.display = "none";
            studentSection.style.display = "block";

            await loadStudent();

        } else {

            newStudentSection.style.display = "block";
            studentSection.style.display = "none";

        }

    } catch (error) {

        console.error("Erro ao iniciar página:", error);

        if (studentSection) {
            studentSection.innerHTML =
                '<div class="empty-message">Não foi possível carregar esta página.</div>';
        }
    }
}


// ========================================
// PERFIL DO PROFISSIONAL
// ========================================

async function loadProfile(userId) {

    const { data, error } = await supabaseClient
        .from("profiles")
        .select("full_name, profession")
        .eq("id", userId)
        .single();

    if (error) {

        console.error("Erro ao carregar perfil:", error);

        userName.textContent = "Profissional";
        userRole.textContent = "";

        return;
    }

    userName.textContent = data.full_name || "Profissional";
    userRole.textContent = data.profession || "";
}


// ========================================
// CADASTRAR ALUNO
// ========================================

form.addEventListener("submit", async function(event) {

    event.preventDefault();
    clearMessage();

    const fullName = fullNameInput.value.trim();
    const birthDate = birthDateInput.value || null;
    const diagnosis = diagnosisInput.value.trim() || null;
    const diagnosisLevel = diagnosisLevelInput.value.trim() || null;
    const notes = notesInput.value.trim() || null;

    if (!fullName) {
        showMessage("Digite o nome completo do aluno.", "error");
        return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "Salvando...";

    try {

        const {
            data: { user },
            error: authError
        } = await supabaseClient.auth.getUser();

        if (authError || !user) {
            throw new Error("Sua sessão expirou. Faça login novamente.");
        }

        const { data: student, error: studentError } =
            await supabaseClient
                .from("students")
                .insert({
                    full_name: fullName,
                    birth_date: birthDate,
                    diagnosis: diagnosis,
                    diagnosis_level: diagnosisLevel,
                    notes: notes
                })
                .select()
                .single();

        if (studentError) {
            throw new Error(studentError.message);
        }

        showMessage("Aluno cadastrado com sucesso!", "success");

        setTimeout(() => {
            window.location.href = `aluno.html?id=${student.id}`;
        }, 700);

    } catch (error) {

        console.error("Erro no cadastro:", error);

        showMessage(
            error.message || "Erro ao salvar aluno.",
            "error"
        );

    } finally {

        saveButton.disabled = false;
        saveButton.textContent = "Salvar aluno";

    }

});


// ========================================
// CARREGAR FICHA
// ========================================

async function loadStudent() {

    const { data: student, error } = await supabaseClient
        .from("students")
        .select(`
            id,
            full_name,
            birth_date,
            diagnosis,
            diagnosis_level,
            notes
        `)
        .eq("id", studentId)
        .single();

    if (error || !student) {

        console.error("Erro ao carregar aluno:", error);

        studentName.textContent = "Aluno não encontrado";
        studentBirth.textContent = "";
        studentDiagnosis.textContent = "";

        recordsList.innerHTML =
            '<div class="empty-message">Não foi possível localizar esse aluno.</div>';

        return;
    }

    document.title = `${student.full_name} - NAEI`;

    studentName.textContent = student.full_name;
    profileName.textContent = student.full_name;
    printStudentName.textContent = student.full_name;

    const birthAndAge = buildBirthAndAge(student.birth_date);

    studentBirth.textContent = birthAndAge;
    profileBirth.textContent = birthAndAge;

    const diagnosis = [
        student.diagnosis,
        student.diagnosis_level
    ].filter(Boolean).join(" — ");

    studentDiagnosis.textContent =
        diagnosis || "Diagnóstico não informado";

    if (!diagnosis) {
        studentDiagnosis.classList.add("diagnosis-not-informed");
    }

    studentAvatar.textContent =
        student.full_name.trim().charAt(0).toUpperCase();

    await loadRecords();
}


// ========================================
// CALCULAR IDADE
// ========================================

function buildBirthAndAge(dateString) {

    if (!dateString) {
        return "Data de nascimento não informada";
    }

    const birth = parseLocalDate(dateString);

    if (!birth) {
        return "Data de nascimento não informada";
    }

    const today = new Date();

    let years = today.getFullYear() - birth.getFullYear();
    let months = today.getMonth() - birth.getMonth();

    if (today.getDate() < birth.getDate()) {
        months--;
    }

    if (months < 0) {
        years--;
        months += 12;
    }

    let age;

    if (years > 0) {

        age = `${years} ${years === 1 ? "ano" : "anos"}`;

    } else {

        const totalMonths = Math.max(
            0,
            (today.getFullYear() - birth.getFullYear()) * 12 +
            today.getMonth() - birth.getMonth() -
            (today.getDate() < birth.getDate() ? 1 : 0)
        );

        age = `${totalMonths} ${totalMonths === 1 ? "mês" : "meses"}`;
    }

    return `Nascimento: ${formatDate(dateString)} • Idade: ${age}`;
}

function parseLocalDate(value) {

    const parts = String(value).split("-").map(Number);

    if (parts.length !== 3 || parts.some(Number.isNaN)) {
        return null;
    }

    const date = new Date(parts[0], parts[1] - 1, parts[2]);

    if (
        date.getFullYear() !== parts[0] ||
        date.getMonth() !== parts[1] - 1 ||
        date.getDate() !== parts[2] ||
        date > new Date()
    ) {
        return null;
    }

    return date;
}


// ========================================
// CARREGAR PRONTUÁRIOS
// ========================================

async function loadRecords() {

    recordsList.innerHTML =
        '<div class="loading-message">Carregando histórico...</div>';

    const { data, error } = await supabaseClient
        .from("records")
        .select(`
            id,
            attendance_date,
            content,
            professional_id,
            profiles (
                full_name,
                profession
            )
        `)
        .eq("student_id", studentId)
        .order("attendance_date", { ascending: false });

    if (error) {

        console.error("Erro ao carregar prontuários:", error);

        recordsList.innerHTML =
            '<div class="empty-message">Não foi possível carregar o histórico.</div>';

        return;
    }

    if (!data || data.length === 0) {

        recordsList.innerHTML =
            '<div class="empty-message">Ainda não existem atendimentos registrados.</div>';

        return;
    }

    recordsList.innerHTML = "";

    data.forEach(record => {

        const profession = record.profiles?.profession || "";

        const card = document.createElement("article");

        card.className =
            `record-card ${getProfessionClass(profession)}`;

        const header = document.createElement("div");
        header.className = "record-header";

        const dateBlock = document.createElement("div");

        const date = document.createElement("div");
        date.className = "record-date";
        date.textContent = formatDate(record.attendance_date);

        const title = document.createElement("h3");
        title.textContent = "Registro de atendimento";

        dateBlock.append(date, title);

        const professionalBlock = document.createElement("div");
        professionalBlock.className = "record-professional";

        const professionalName = document.createElement("strong");
        professionalName.textContent =
            record.profiles?.full_name || "Profissional";

        const professionLabel = document.createElement("span");
        professionLabel.className = "profession-label";
        professionLabel.textContent =
            profession || "Especialidade não informada";

        professionalBlock.append(
            professionalName,
            professionLabel
        );

        header.append(dateBlock, professionalBlock);

        const content = document.createElement("div");
        content.className = "record-content";

        const field = document.createElement("div");
        field.className = "record-field";

        const fieldTitle = document.createElement("strong");
        fieldTitle.textContent = "Registro";

        const paragraph = document.createElement("p");
        paragraph.textContent = record.content || "";

        field.append(fieldTitle, paragraph);
        content.appendChild(field);

        card.append(header, content);

        recordsList.appendChild(card);

    });
}


// ========================================
// NOVO ATENDIMENTO
// ========================================

if (newRecordButton) {

    newRecordButton.addEventListener("click", function() {

        window.location.href =
            `prontuario.html?student_id=${encodeURIComponent(studentId)}`;

    });

}


// ========================================
// EXPORTAR PDF
// ========================================

if (exportPdfButton) {

    exportPdfButton.addEventListener("click", function() {

        window.print();

    });

}


// ========================================
// LOGOUT
// ========================================

if (logoutButton) {

    logoutButton.addEventListener("click", async function() {

        const { error } =
            await supabaseClient.auth.signOut();

        if (error) {

            console.error("Erro ao sair:", error);
            alert("Não foi possível sair do sistema.");

            return;
        }

        window.location.href = "index.html";

    });

}


// ========================================
// MENSAGENS
// ========================================

function showMessage(text, type) {
    message.textContent = text;
    message.className = `form-message ${type}`;
}

function clearMessage() {
    message.textContent = "";
    message.className = "form-message";
}


// ========================================
// FORMATAR DATA
// ========================================

function formatDate(value) {

    if (!value) return "";

    const parts = String(value).split("-");

    if (parts.length !== 3) return value;

    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}


// ========================================
// INICIAR
// ========================================

init();
