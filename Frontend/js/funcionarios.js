let selectedFuncionarioId = null;

async function loadFuncionariosCache() {
  try {
    const [resFunc, resCnh, resProf] = await Promise.all([
      fetch(API + "/funcionarios/"),
      fetch(API + "/cnhs/"),
      fetch(API + "/profissionais-saude/")
    ]);

    if (!resFunc.ok || !resCnh.ok || !resProf.ok) {
      throw new Error("Erro ao carregar dados do backend");
    }

    const funcionarios = await resFunc.json();
    const cnhs = await resCnh.json();
    const profissionais = await resProf.json();
    profissionaisSaudeCache = profissionais;

    funcionariosCache = funcionarios.map(func => {
      const cnh = cnhs.find(c => c.funcionario === func.matricula);
      const prof = profissionais.find(p => p.funcionario === func.matricula);

      let cargoName = "Funcionário";
      if (prof) {
        const cModel = cargosCache.find(c => c.id === prof.cargo);
        cargoName = cModel ? cModel.nome : "Profissional de Saúde";
        if (cargoName === "Medico") cargoName = "Médico";
        if (cargoName === "Enfermeiro") cargoName = "Enfermeiro";
        if (cargoName === "Tecnico de Enfermagem") cargoName = "Socorrista";
      } else if (cnh) {
        cargoName = "Motorista";
      }

      let idade = "";
      if (func.data_nascimento) {
        const birth = new Date(func.data_nascimento);
        const today = new Date();
        idade = today.getFullYear() - birth.getFullYear();
        const m = today.getMonth() - birth.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
          idade--;
        }
      }

      let status = "Disponível";
      if (disponibilidadesCache.length > 0) {
        const disp = disponibilidadesCache.find(d => d.id === func.disponibilidade);
        if (disp) {
          if (disp.codigo === "ATENDENDO") {
            status = "Em Rota";
          } else if (disp.codigo === "INATIVA") {
            status = "Inativo";
          }
        }
      }

      return {
        id: func.matricula,
        nome: func.nome,
        cargo: cargoName,
        cpf: func.cpf,
        apto_dirigir: cnh ? "Sim" : "Não",
        cnh: cnh ? cnh.numero : "",
        validade_cnh: cnh ? cnh.validade : "",
        registro: prof ? prof.numero_registro : "",
        idade: idade,
        telefone: func.telefone,
        email: func.email,
        status: status
      };
    });
  } catch (err) {
    console.error("Erro ao carregar funcionários do backend:", err);
    showToast("Erro ao carregar dados dos funcionários.", "error");
  }
}

async function loadFuncionarios(filter = null) {
  await loadFuncionariosCache();

  const titleEl = document.getElementById("funcionariosPageTitle");
  const subtitleEl = document.getElementById("funcionariosPageSubtitle");
  if (titleEl) {
    titleEl.textContent = filter ? filter + "s" : "Funcionários";
  }
  if (subtitleEl) {
    subtitleEl.textContent = filter 
      ? `Listando todos os ${filter.toLowerCase()}s vinculados à frota hospitalar` 
      : "Todos os profissionais vinculados à frota hospitalar";
  }

  const list = document.getElementById("funcionariosList");
  if (list) list.innerHTML = "";

  const filtered = filter 
    ? funcionariosCache.filter(f => f.cargo === filter)
    : funcionariosCache;

  filtered.forEach(f => {
    const card = document.createElement("div");
    card.className = "tracking-card";
    card.dataset.id = f.id;
    if (f.id === selectedFuncionarioId) card.classList.add("selected");

    let statusBadge = `<span class="status-badge badge-available"><i class="ph ph-check-circle"></i> Disponível</span>`;
    if (f.status === "Em Rota") {
      statusBadge = `<span class="status-badge badge-route"><i class="ph ph-navigation-arrow"></i> Em Rota</span>`;
    }

    card.innerHTML = `
      <div class="tc-header">
        <h3>${f.nome}</h3>
        ${statusBadge}
      </div>
      <div style="font-size: 12px; color: var(--text-muted); margin-top: 5px;">
        ${f.cargo} ${f.registro ? '| ' + f.registro : ''}
      </div>
      <div class="tc-image" style="display: flex; justify-content: center; align-items: center; padding: 1rem 0;">
        <i class="ph ph-user-circle" style="font-size: 64px; color: var(--text-muted);"></i>
      </div>
    `;

    card.onclick = () => selectFuncionario(f.id);
    if (list) list.appendChild(card);
  });

  closeDetails('funcionarios');
}

function selectFuncionario(id) {
  selectedFuncionarioId = id;
  const f = funcionariosCache.find(func => func.id == id);
  if (!f) return;

  const cards = document.querySelectorAll("#funcionariosList .tracking-card");
  cards.forEach(card => {
    if (card.dataset.id == id) {
      card.classList.add("selected");
    } else {
      card.classList.remove("selected");
    }
  });

  const el = docId => document.getElementById(docId);
  
  if (el("detailFuncNome")) el("detailFuncNome").textContent = f.nome || 'Sem Nome';
  if (el("detailFuncStatus")) {
    const statusEl = el("detailFuncStatus");
    if (f.status === "Em Rota") {
      statusEl.className = "status-badge badge-route";
      statusEl.innerHTML = `<i class="ph ph-navigation-arrow"></i> Em Rota`;
    } else {
      statusEl.className = "status-badge badge-available";
      statusEl.innerHTML = `<i class="ph ph-check-circle"></i> Disponível`;
    }
  }

  if (el("detailFuncCargo")) el("detailFuncCargo").textContent = f.cargo || '-';
  if (el("detailFuncIdade")) el("detailFuncIdade").textContent = f.idade ? `${f.idade} anos` : '-';
  if (el("detailFuncCpf")) el("detailFuncCpf").textContent = f.cpf || '-';
  if (el("detailFuncTelefone")) el("detailFuncTelefone").textContent = f.telefone || '-';
  if (el("detailFuncEmail")) el("detailFuncEmail").textContent = f.email || '-';
  if (el("detailFuncApto")) el("detailFuncApto").textContent = f.apto_dirigir || "Não";

  const cnhBox = el("detailFuncCnhBox");
  const validadeCnhBox = el("detailFuncValidadeCnhBox");
  const registroBox = el("detailFuncRegistroBox");

  if (f.apto_dirigir === "Sim") {
    if (cnhBox) cnhBox.style.display = "block";
    if (validadeCnhBox) validadeCnhBox.style.display = "block";

    if (el("detailFuncCnh")) el("detailFuncCnh").textContent = f.cnh || '-';
    if (el("detailFuncValidadeCnh")) {
      if (f.validade_cnh) {
        const parts = f.validade_cnh.split("-");
        el("detailFuncValidadeCnh").textContent = parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : f.validade_cnh;
      } else {
        el("detailFuncValidadeCnh").textContent = '-';
      }
    }
  } else {
    if (cnhBox) cnhBox.style.display = "none";
    if (validadeCnhBox) validadeCnhBox.style.display = "none";
  }

  if (f.cargo === "Motorista") {
    if (registroBox) registroBox.style.display = "none";
  } else {
    if (registroBox) registroBox.style.display = "block";
    if (el("detailFuncRegistro")) el("detailFuncRegistro").textContent = f.registro || '-';
  }

  const btnEdit = el("btnEditFuncionario");
  if (btnEdit) btnEdit.onclick = () => editFuncionario(f.id);

  const btnDel = el("btnDeleteFuncionario");
  if (btnDel) btnDel.onclick = () => {
    if (confirm(`Tem certeza que deseja remover o funcionário ${f.nome}?`)) {
      deleteFuncionario(f.id);
    }
  };

  showDetails('funcionarios');
}

const addFuncBtn = document.getElementById("addFuncionarioBtn");
if (addFuncBtn) {
  addFuncBtn.onclick = () => {
    funcionarioEditandoId = null;
    resetFuncionarioForm();
    document.getElementById("saveFuncionario").innerHTML = '<i class="ph ph-floppy-disk"></i> Salvar Funcionário';
    document.getElementById("funcionarioModal").classList.remove("hidden");
  };
}

function resetFuncionarioForm() {
  ["inputFuncNome", "inputFuncCargo", "inputFuncCpf", "inputFuncIdade", "inputFuncTelefone", "inputFuncEmail", "inputFuncCnh", "inputFuncValidadeCnh", "inputFuncRegistro"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  
  const aptoSelect = document.getElementById("inputFuncApto");
  if (aptoSelect) {
    aptoSelect.value = "Não";
    aptoSelect.disabled = false;
  }

  updateModalConditionalFields("", "Não");
  document.getElementById("funcionarioModal").classList.add("hidden");
}

const cancelFuncBtn = document.getElementById("cancelFuncionario");
if (cancelFuncBtn) cancelFuncBtn.onclick = resetFuncionarioForm;

const closeFuncModalBtn = document.getElementById("closeFuncionarioModal");
if (closeFuncModalBtn) closeFuncModalBtn.onclick = resetFuncionarioForm;

function updateModalConditionalFields(cargo, aptoDirigir) {
  const fieldCnh = document.getElementById("fieldCnh");
  const fieldValidadeCnh = document.getElementById("fieldValidadeCnh");
  const fieldRegistro = document.getElementById("fieldRegistro");
  const aptoSelect = document.getElementById("inputFuncApto");

  let currentApto = aptoDirigir;

  if (cargo === "Motorista") {
    if (aptoSelect) {
      aptoSelect.value = "Sim";
      aptoSelect.disabled = true;
    }
    currentApto = "Sim";
  } else {
    if (aptoSelect) {
      aptoSelect.disabled = false;
    }
  }

  if (currentApto === "Sim") {
    if (fieldCnh) fieldCnh.classList.remove("hidden");
    if (fieldValidadeCnh) fieldValidadeCnh.classList.remove("hidden");
  } else {
    if (fieldCnh) fieldCnh.classList.add("hidden");
    if (fieldValidadeCnh) fieldValidadeCnh.classList.add("hidden");
  }

  if (cargo === "Médico" || cargo === "Enfermeiro" || cargo === "Socorrista") {
    if (fieldRegistro) fieldRegistro.classList.remove("hidden");
  } else {
    if (fieldRegistro) fieldRegistro.classList.add("hidden");
  }
}

const cargoSelect = document.getElementById("inputFuncCargo");
const aptoSelect = document.getElementById("inputFuncApto");

if (cargoSelect) {
  cargoSelect.addEventListener("change", (e) => {
    const aptoVal = aptoSelect ? aptoSelect.value : "Não";
    updateModalConditionalFields(e.target.value, aptoVal);
  });
}

if (aptoSelect) {
  aptoSelect.addEventListener("change", (e) => {
    const cargoVal = cargoSelect ? cargoSelect.value : "";
    updateModalConditionalFields(cargoVal, e.target.value);
  });
}

const saveFuncBtn = document.getElementById("saveFuncionario");
if (saveFuncBtn) {
  saveFuncBtn.onclick = async () => {
    const cargo = inputValue("inputFuncCargo");
    const apto = cargo === "Motorista" ? "Sim" : inputValue("inputFuncApto");
    const data = {
      nome: inputValue("inputFuncNome"),
      cargo: cargo,
      cpf: inputValue("inputFuncCpf").replace(/\D/g, ""),
      idade: inputValue("inputFuncIdade"),
      telefone: inputValue("inputFuncTelefone"),
      email: inputValue("inputFuncEmail"),
      apto_dirigir: apto,
      cnh: apto === "Sim" ? inputValue("inputFuncCnh") : "",
      validade_cnh: apto === "Sim" ? inputValue("inputFuncValidadeCnh") : "",
      registro: cargo !== "Motorista" ? inputValue("inputFuncRegistro") : "",
      status: "Disponível"
    };



    try {
      const dispObj = disponibilidadesCache.find(d => d.codigo === "DISPONIVEL") || { id: 1 };
      const birthYear = new Date().getFullYear() - parseInt(data.idade || 30);
      const data_nascimento = `${birthYear}-01-01`;

      const funcionarioPayload = {
        nome: data.nome,
        cpf: data.cpf,
        telefone: data.telefone,
        email: data.email,
        data_nascimento: data_nascimento,
        disponibilidade: dispObj.id
      };

      let matricula = funcionarioEditandoId;

      if (funcionarioEditandoId && typeof funcionarioEditandoId === 'number') {
        const res = await fetch(`${API}/funcionarios/${funcionarioEditandoId}/`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(funcionarioPayload)
        });
        if (!res.ok) throw new Error("Erro ao atualizar funcionário");
      } else {
        const res = await fetch(`${API}/funcionarios/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(funcionarioPayload)
        });
        if (!res.ok) throw new Error("Erro ao criar funcionário");
        const resData = await res.json();
        matricula = resData.matricula;
      }

      const cnhs = await fetch(API + "/cnhs/").then(r => r.json());
      const existingCnh = cnhs.find(c => c.funcionario === matricula);

      if (data.apto_dirigir === "Sim") {
        const cnhPayload = {
          funcionario: matricula,
          numero: data.cnh,
          categoria: "D",
          validade: data.validade_cnh
        };

        if (existingCnh) {
          const res = await fetch(`${API}/cnhs/${existingCnh.id}/`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(cnhPayload)
          });
          if (!res.ok) throw new Error("Erro ao atualizar CNH");
        } else {
          const res = await fetch(`${API}/cnhs/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(cnhPayload)
          });
          if (!res.ok) throw new Error("Erro ao criar CNH");
        }
      } else if (existingCnh) {
        await fetch(`${API}/cnhs/${existingCnh.id}/`, { method: "DELETE" });
      }

      const profs = await fetch(API + "/profissionais-saude/").then(r => r.json());
      const existingProf = profs.find(p => p.funcionario === matricula);
      const isHealthProf = ["Médico", "Enfermeiro", "Socorrista", "Motorista"].includes(data.cargo);

      if (isHealthProf) {
        let dbCargo = cargosCache.find(c => {
          const normCargo = data.cargo.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          const normDbCargo = c.nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          return normDbCargo === normCargo || normDbCargo.includes(normCargo) || normCargo.includes(normDbCargo);
        });

        const cargoId = dbCargo ? dbCargo.id : (cargosCache[0] ? cargosCache[0].id : 1);

        const profPayload = {
          funcionario: matricula,
          cargo: cargoId,
          numero_registro: data.registro || null
        };

        if (existingProf) {
          const res = await fetch(`${API}/profissionais-saude/${existingProf.id}/`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(profPayload)
          });
          if (!res.ok) throw new Error("Erro ao atualizar profissional de saúde");
        } else {
          const res = await fetch(`${API}/profissionais-saude/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(profPayload)
          });
          if (!res.ok) throw new Error("Erro ao criar profissional de saúde");
        }
      } else if (existingProf) {
        await fetch(`${API}/profissionais-saude/${existingProf.id}/`, { method: "DELETE" });
      }

      showToast("Funcionário salvo com sucesso no banco de dados!", "success");
    } catch (err) {
      console.error(err);
      showToast("Erro ao salvar funcionário no banco de dados.", "error");
    }

    resetFuncionarioForm();
    await loadFuncionarios(currentFuncionarioFilter);
  };
}

function editFuncionario(id) {
  const f = funcionariosCache.find(func => func.id == id);
  if (!f) return;

  document.getElementById("inputFuncNome").value = f.nome || "";
  document.getElementById("inputFuncCargo").value = f.cargo || "";
  document.getElementById("inputFuncCpf").value = f.cpf || "";
  document.getElementById("inputFuncIdade").value = f.idade || "";
  document.getElementById("inputFuncTelefone").value = f.telefone || "";
  document.getElementById("inputFuncEmail").value = f.email || "";

  const aptoSelect = document.getElementById("inputFuncApto");
  const aptoVal = f.apto_dirigir || "Não";
  if (aptoSelect) aptoSelect.value = aptoVal;

  updateModalConditionalFields(f.cargo, aptoVal);

  if (aptoVal === "Sim") {
    document.getElementById("inputFuncCnh").value = f.cnh || "";
    document.getElementById("inputFuncValidadeCnh").value = f.validade_cnh || "";
  } else {
    document.getElementById("inputFuncCnh").value = "";
    document.getElementById("inputFuncValidadeCnh").value = "";
  }

  if (f.cargo !== "Motorista") {
    document.getElementById("inputFuncRegistro").value = f.registro || "";
  } else {
    document.getElementById("inputFuncRegistro").value = "";
  }

  funcionarioEditandoId = id;
  document.getElementById("saveFuncionario").innerHTML = '<i class="ph ph-pencil-simple"></i> Atualizar Funcionário';
  document.getElementById("funcionarioModal").classList.remove("hidden");
}

async function deleteFuncionario(id) {

  try {
    const cnhs = await fetch(API + "/cnhs/").then(r => r.json());
    const cnh = cnhs.find(c => c.funcionario === id);
    if (cnh) {
      const res = await fetch(`${API}/cnhs/${cnh.id}/`, { method: "DELETE" });
      if (!res.ok) throw new Error("Erro ao deletar CNH do funcionário");
    }

    const profs = await fetch(API + "/profissionais-saude/").then(r => r.json());
    const prof = profs.find(p => p.funcionario === id);
    if (prof) {
      const res = await fetch(`${API}/profissionais-saude/${prof.id}/`, { method: "DELETE" });
      if (!res.ok) throw new Error("Erro ao deletar registro de saúde do funcionário");
    }

    const res = await fetch(`${API}/funcionarios/${id}/`, { method: "DELETE" });
    if (!res.ok) throw new Error("Erro ao deletar funcionário");

    showToast("Funcionário excluído do banco de dados!", "success");
    if (selectedFuncionarioId == id) selectedFuncionarioId = null;
  } catch (err) {
    console.error(err);
    showToast("Erro ao excluir funcionário do banco de dados.", "error");
  }

  await loadFuncionarios(currentFuncionarioFilter);
}
