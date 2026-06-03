let selectedOcorrenciaId = null;

async function loadOcorrenciasCache() {
  try {
    try {
      await Promise.all([
        loadEquipesCache(),
        loadVeiculosCache()
      ]);
    } catch (e) {
      console.warn("Erro ao pré-carregar equipes/veículos para ocorrências:", e);
    }

    const [resOcor, resPac] = await Promise.all([
      fetch(API + "/ocorrencias/"),
      fetch(API + "/pacientes/")
    ]);

    if (!resOcor.ok || !resPac.ok) throw new Error("API failed");
    const backendOcorrencias = await resOcor.json();
    const pacientes = await resPac.json();

    ocorrenciasCache = backendOcorrencias.map(o => {
      let statusName = "Ativa";
      if (statusCache.length > 0) {
        const stObj = statusCache.find(s => s.id === o.status);
        if (stObj) {
          if (stObj.codigo === "FINALIZADO") statusName = "Finalizada";
          else if (stObj.codigo === "EM_ATENDIMENTO") statusName = "Em Atendimento";
          else statusName = "Ativa";
        }
      }

      let prioName = "Baixa";
      if (prioridadesCache.length > 0) {
        const priObj = prioridadesCache.find(p => p.id === o.prioridade);
        if (priObj) {
          if (priObj.codigo === "CRITICA") prioName = "Crítica";
          else if (priObj.codigo === "ALTA") prioName = "Alta";
          else if (priObj.codigo === "MEDIA") prioName = "Média";
          else prioName = "Baixa";
        }
      }

      let veiculoPlaca = "Não vinculado";
      if (o.veiculo && typeof veiculosCache !== "undefined") {
        const v = veiculosCache.find(ve => ve.id === o.veiculo);
        if (v) veiculoPlaca = v.placa;
      }

      let equipeNome = "Não vinculado";
      if (o.equipe && typeof equipesCache !== "undefined") {
        const eq = equipesCache.find(e => e.id === o.equipe);
        if (eq) equipeNome = eq.nome;
      }

      const pacObj = pacientes.find(p => p.id === o.paciente);
      const pacienteNome = pacObj ? pacObj.nome : "Não informado";

      return {
        id: o.id,
        titulo: o.titulo,
        prioridade: prioName,
        status: statusName,
        veiculo_nome: veiculoPlaca,
        equipe_nome: equipeNome,
        paciente: pacienteNome,
        endereco: o.local_informado,
        destino: o.destino,
        descricao: o.observacoes,
        data: o.horario_chamado ? o.horario_chamado.split("T")[0] : new Date().toISOString().split("T")[0]
      };
    });
  } catch (err) {
    console.error("Erro ao carregar ocorrências do backend:", err);
    showToast("Erro ao carregar dados das ocorrências.", "error");
  }
}

async function loadOcorrencias() {
  await loadOcorrenciasCache();

  const list = document.getElementById("ocorrenciasList");
  if (!list) return;
  list.innerHTML = "";

  const badge = document.getElementById("badgeTotalOcorrencias");
  if (badge) badge.textContent = ocorrenciasCache.length;

  ocorrenciasCache.forEach(o => {
    const card = document.createElement("div");
    card.className = "tracking-card";
    card.dataset.id = o.id;
    if (o.id === selectedOcorrenciaId) card.classList.add("selected");

    let statusClass = "badge-available";
    let icon = "ph-check-circle";
    if (o.status === "Ativa") { statusClass = "badge-emergency"; icon = "ph-warning-circle"; }
    else if (o.status === "Em Atendimento") { statusClass = "badge-route"; icon = "ph-clock"; }

    card.innerHTML = `
      <div class="tc-header">
        <h3 style="font-size: 14px;">${o.titulo.substring(0, 20)}...</h3>
        <span class="status-badge ${statusClass}">
          <i class="ph ${icon}"></i> ${o.status}
        </span>
      </div>
      <div style="font-size: 12px; color: var(--text-muted); margin-top: 10px;">
        <i class="ph ph-calendar"></i> ${o.data} | Prioridade: ${o.prioridade}
      </div>
    `;

    card.onclick = () => selectOcorrencia(o.id);
    list.appendChild(card);
  });

  closeDetails('ocorrencias');
}

function selectOcorrencia(id) {
  selectedOcorrenciaId = id;
  const o = ocorrenciasCache.find(oc => oc.id === id);
  if (!o) return;

  const cards = document.querySelectorAll("#ocorrenciasList .tracking-card");
  cards.forEach(card => {
    if (Number(card.dataset.id) === Number(id)) {
      card.classList.add("selected");
    } else {
      card.classList.remove("selected");
    }
  });

  const el = docId => document.getElementById(docId);
  if(el("detailOcorrenciaTitulo")) el("detailOcorrenciaTitulo").textContent = o.titulo || 'Sem Título';
  
  if(el("detailOcorrenciaStatus")) {
    let statusClass = "badge-available";
    let icon = "ph-check-circle";
    if (o.status === "Ativa") { statusClass = "badge-emergency"; icon = "ph-warning-circle"; }
    else if (o.status === "Em Atendimento") { statusClass = "badge-route"; icon = "ph-clock"; }

    el("detailOcorrenciaStatus").className = `status-badge ${statusClass}`;
    el("detailOcorrenciaStatus").innerHTML = `<i class="ph ${icon}"></i> ${o.status}`;
  }
  
  if(el("detailOcorrenciaPrioridade")) el("detailOcorrenciaPrioridade").textContent = o.prioridade || '-';
  if(el("detailOcorrenciaData")) el("detailOcorrenciaData").textContent = o.data || '-';
  if(el("detailOcorrenciaPaciente")) el("detailOcorrenciaPaciente").textContent = o.paciente || '-';
  if(el("detailOcorrenciaEndereco")) el("detailOcorrenciaEndereco").textContent = o.endereco || '-';
  if(el("detailOcorrenciaVeiculo")) el("detailOcorrenciaVeiculo").textContent = o.veiculo_nome || 'Não vinculado';
  if(el("detailOcorrenciaEquipe")) el("detailOcorrenciaEquipe").textContent = o.equipe_nome || 'Não vinculado';
  if(el("detailOcorrenciaDescricao")) el("detailOcorrenciaDescricao").textContent = o.descricao || '-';

  const btnEdit = el("btnEditOcorrencia");
  if(btnEdit) btnEdit.onclick = () => editOcorrencia(o.id);

  const btnDel = el("btnDeleteOcorrencia");
  if(btnDel) btnDel.onclick = () => {
    if(confirm(`Tem certeza que deseja remover a ocorrência "${o.titulo}"?`)) {
      deleteOcorrencia(o.id);
    }
  };

  const btnRes = el("btnResolverOcorrencia");
  if(btnRes) {
    btnRes.onclick = async () => {
      try {
        const finalizadoStatus = statusCache.find(s => s.codigo === "FINALIZADO") || { id: 3 };
        const res = await fetch(`${API}/ocorrencias/${o.id}/`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: finalizadoStatus.id })
        });
        if (!res.ok) throw new Error("Erro ao finalizar");
        showToast("Ocorrência finalizada!", "success");
      } catch (err) {
        console.error(err);
        showToast("Erro ao finalizar ocorrência.", "error");
      }
      loadOcorrencias();
    };
  }

  showDetails('ocorrencias');
}

document.getElementById("addOcorrenciaBtn").onclick = () => {
  ocorrenciaEditandoId = null;
  resetOcorrenciaForm();
  document.getElementById("saveOcorrencia").innerHTML = '<i class="ph ph-paper-plane-right"></i> Salvar Ocorrência';
  document.getElementById("ocorrenciaModal").classList.remove("hidden");
};

function resetOcorrenciaForm() {
  ["inputOcorrenciaTitulo", "inputOcorrenciaPaciente", "inputOcorrenciaPrioridade", "inputOcorrenciaEndereco", "inputOcorrenciaStatus", "inputOcorrenciaVeiculo", "inputOcorrenciaEquipe", "inputOcorrenciaDescricao"].forEach(id => {
    const el = document.getElementById(id);
    if(el) {
      el.value = (el.tagName === "SELECT") ? el.options[0].value : "";
      if(el.dataset) el.dataset.id = "";
    }
  });
  document.getElementById("ocorrenciaModal").classList.add("hidden");
}

document.getElementById("cancelOcorrencia").onclick = resetOcorrenciaForm;
const closeOcorrenciaModalBtn = document.getElementById("closeOcorrenciaModal");
if (closeOcorrenciaModalBtn) closeOcorrenciaModalBtn.onclick = resetOcorrenciaForm;

document.getElementById("saveOcorrencia").onclick = async () => {
  const data = {
    titulo: inputValue("inputOcorrenciaTitulo"),
    paciente: inputValue("inputOcorrenciaPaciente"),
    prioridade: inputValue("inputOcorrenciaPrioridade"),
    endereco: inputValue("inputOcorrenciaEndereco"),
    status: inputValue("inputOcorrenciaStatus"),
    veiculo_nome: inputValue("inputOcorrenciaVeiculo"),
    equipe_nome: inputValue("inputOcorrenciaEquipe"),
    descricao: inputValue("inputOcorrenciaDescricao"),
    data: new Date().toISOString().split('T')[0]
  };



  try {
    let prioObj = prioridadesCache.find(p => {
      const normInput = data.prioridade.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const normDb = p.nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      return normDb === normInput || normDb.includes(normInput) || normInput.includes(normDb);
    });
    if (!prioObj) prioObj = prioridadesCache[0] || { id: 1 };

    let statusObj = statusCache.find(s => {
      const normInput = data.status.toLowerCase().replace(" ", "_");
      const normDb = s.nome.toLowerCase().replace(" ", "_");
      return normDb === normInput || s.codigo.toLowerCase() === normInput;
    });
    if (!statusObj) statusObj = statusCache[0] || { id: 1 };

    let pacienteId = null;
    if (data.paciente) {
      const pacientesList = await fetch(API + "/pacientes/").then(r => r.json());
      const existingPac = pacientesList.find(p => p.nome.toLowerCase() === data.paciente.toLowerCase());
      if (existingPac) {
        pacienteId = existingPac.id;
      } else {
        const newPacRes = await fetch(API + "/pacientes/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nome: data.paciente, cpf: null, telefone: null })
        });
        if (newPacRes.ok) {
          const newPac = await newPacRes.json();
          pacienteId = newPac.id;
        }
      }
    }

    let veiculoId = null;
    if (data.veiculo_nome) {
      const v = veiculosCache.find(ve => data.veiculo_nome.toLowerCase().includes(ve.placa.toLowerCase()));
      if (v) veiculoId = v.id;
    }

    let equipeId = null;
    if (data.equipe_nome) {
      const eq = equipesCache.find(e => data.equipe_nome.toLowerCase().includes(e.nome.toLowerCase()) || e.nome.toLowerCase().includes(data.equipe_nome.toLowerCase()));
      if (eq) equipeId = eq.id;
    }

    const payload = {
      titulo: data.titulo,
      observacoes: data.descricao,
      prioridade: prioObj.id,
      status: statusObj.id,
      local_informado: data.endereco,
      destino: data.destino || "Hospital de Apoio",
      horario_chamado: new Date().toISOString(),
      paciente: pacienteId,
      veiculo: veiculoId,
      equipe: equipeId
    };

    const method = ocorrenciaEditandoId ? "PUT" : "POST";
    const url = ocorrenciaEditandoId ? `${API}/ocorrencias/${ocorrenciaEditandoId}/` : `${API}/ocorrencias/`;

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData[0] || "Erro ao salvar ocorrência");
    }

    showToast("Ocorrência registrada no banco de dados!", "success");
  } catch (err) {
    console.error(err);
    showToast(`Erro ao salvar ocorrência no backend: ${err.message}`, "error");
  }

  resetOcorrenciaForm();
  loadOcorrencias();
};

function editOcorrencia(id) {
  const o = ocorrenciasCache.find(oc => oc.id == id);
  if(!o) return;

  document.getElementById("inputOcorrenciaTitulo").value = o.titulo || "";
  document.getElementById("inputOcorrenciaPaciente").value = o.paciente || "";
  document.getElementById("inputOcorrenciaPrioridade").value = o.prioridade || "Baixa";
  document.getElementById("inputOcorrenciaEndereco").value = o.endereco || "";
  document.getElementById("inputOcorrenciaStatus").value = o.status || "Ativa";
  document.getElementById("inputOcorrenciaVeiculo").value = o.veiculo_nome || "";
  document.getElementById("inputOcorrenciaEquipe").value = o.equipe_nome || "";
  document.getElementById("inputOcorrenciaDescricao").value = o.descricao || "";

  ocorrenciaEditandoId = id;
  document.getElementById("saveOcorrencia").innerHTML = '<i class="ph ph-pencil-simple"></i> Atualizar Ocorrência';
  document.getElementById("ocorrenciaModal").classList.remove("hidden");
}

async function deleteOcorrencia(id) {

  try {
    const res = await fetch(`${API}/ocorrencias/${id}/`, { method: "DELETE" });
    if (!res.ok) throw new Error("API failed");
    showToast("Ocorrência removida do banco de dados!", "success");
    if (selectedOcorrenciaId == id) selectedOcorrenciaId = null;
  } catch (err) {
    console.error(err);
    showToast("Erro ao deletar ocorrência no backend.", "error");
  }

  loadOcorrencias();
}
