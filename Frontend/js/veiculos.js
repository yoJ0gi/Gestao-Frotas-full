let selectedVehicleId = null;

async function loadVeiculosCache() {

  try {
    const res = await fetch(API + "/veiculos/");
    if (!res.ok) throw new Error("API failed");
    veiculosCache = await res.json();
  } catch (err) {
    console.error("Erro ao carregar veículos do backend:", err);
    showToast("Erro ao carregar dados dos veículos.", "error");
  }
}

async function loadVeiculos() {
  await loadVeiculosCache();

  const list = document.getElementById("veiculosList");
  list.innerHTML = "";

  const statuses = [
    { label: "Disponível", class: "badge-available", icon: "ph-check-circle" },
    { label: "Em rota", class: "badge-route", icon: "ph-navigation-arrow" },
    { label: "Emergência", class: "badge-emergency", icon: "ph-warning-circle" },
    { label: "Manutenção", class: "badge-maintenance", icon: "ph-wrench" }
  ];

  veiculosCache.forEach((v, index) => {
    const card = document.createElement("div");
    card.className = "tracking-card";
    card.dataset.id = v.id;
    if (v.id === selectedVehicleId) card.classList.add("selected");

    let status = statuses[0];
    if (disponibilidadesCache.length > 0) {
      const dispObj = disponibilidadesCache.find(d => d.id === v.disponibilidade);
      if (dispObj) {
        if (dispObj.codigo === "DISPONIVEL") status = statuses[0];
        else if (dispObj.codigo === "ATENDENDO") status = statuses[1];
        else if (dispObj.codigo === "EMERGENCIA") status = statuses[2];
        else if (dispObj.codigo === "INATIVA") status = statuses[3];
      }
    } else {
      status = statuses[index % statuses.length];
    }

    card.innerHTML = `
      <div class="tc-header">
        <h3>${v.placa}</h3>
        <span class="status-badge ${status.class}">
          <i class="ph ${status.icon}"></i> ${status.label}
        </span>
      </div>
      <div class="tc-image">
        <img src="assets/ambulance.png" alt="Ambulância" />
      </div>
    `;

    card.onclick = () => selectVehicle(v.id, status);

    list.appendChild(card);
  });

  closeDetails('veiculos');
}

function selectVehicle(id, status) {
  selectedVehicleId = id;
  const v = veiculosCache.find(ve => ve.id === id);
  if (!v) return;

  const cards = document.querySelectorAll("#veiculosList .tracking-card");
  cards.forEach(card => {
    if (Number(card.dataset.id) === Number(id)) {
      card.classList.add("selected");
    } else {
      card.classList.remove("selected");
    }
  });

  const detailPlate = document.getElementById("detailPlate");
  if(detailPlate) detailPlate.textContent = v.placa;
  
  const detailStatus = document.getElementById("detailStatus");
  if(detailStatus) {
    detailStatus.className = `status-badge ${status.class}`;
    detailStatus.innerHTML = `<i class="ph ${status.icon}"></i> ${status.label}`;
  }

  const el = docId => document.getElementById(docId);
  if(el("detailModelo")) el("detailModelo").textContent = `${v.marca || ''} ${v.modelo || ''}`;
  if(el("detailCategoria")) el("detailCategoria").textContent = `${v.categoria || 'Não definida'} (CNH: ${v.cnh_necessaria || '-'})`;
  if(el("detailAno")) el("detailAno").textContent = v.ano || '-';
  if(el("detailKm")) el("detailKm").textContent = `${v.km || 0} km`;

  let motoristaNome = "Não atribuído";
  if (typeof equipesCache !== "undefined") {
    const equipe = equipesCache.find(e => e.veiculo === v.id);
    if (equipe && typeof funcionariosCache !== "undefined") {
      const cond = funcionariosCache.find(f => f.id === equipe.condutor);
      if (cond) motoristaNome = cond.nome;
    }
  }
  if(el("detailMotorista")) el("detailMotorista").textContent = motoristaNome;

  const btnEdit = el("btnEditVeiculo");
  if(btnEdit) btnEdit.onclick = () => editVeiculo(v.id);

  const btnDel = el("btnDeleteVeiculo");
  if(btnDel) btnDel.onclick = () => {
    if(confirm(`Tem certeza que deseja remover o veículo ${v.placa}?`)) {
      deleteVeiculo(v.id);
    }
  };

  showDetails('veiculos');
}

document.getElementById("addVeiculoBtn").onclick = () => {
  veiculoEditandoId = null;
  resetVeiculoForm();
  document.getElementById("saveVeiculo").innerHTML = '<i class="ph ph-floppy-disk"></i> Salvar Veículo';
  document.getElementById("veiculoModal").classList.remove("hidden");
};

document.getElementById("cancelVeiculo").onclick = resetVeiculoForm;
document.getElementById("closeVeiculoModal").onclick = resetVeiculoForm;

document.getElementById("saveVeiculo").onclick = async () => {
  const data = {
    placa: inputValue("inputPlaca"),
    marca: inputValue("inputMarca"),
    modelo: inputValue("inputModelo"),
    categoria: inputValue("inputCategoria"),
    cnh_necessaria: inputValue("inputCnhNecessaria") || "D",
    ano: parseInt(inputValue("inputAno")),
    km: parseInt(inputValue("inputKm")),
  };



  try {
    const dispObj = disponibilidadesCache.find(d => d.codigo === "DISPONIVEL") || { id: 1 };
    data.disponibilidade = dispObj.id;

    const method = veiculoEditandoId ? "PUT" : "POST";
    const url = veiculoEditandoId ? `${API}/veiculos/${veiculoEditandoId}/` : `${API}/veiculos/`;

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error("API Error");
    showToast("Veículo salvo com sucesso no banco de dados!", "success");
  } catch (err) {
    console.error(err);
    showToast("Erro ao salvar no backend.", "error");
  }

  resetVeiculoForm();
  loadVeiculos();
};

function resetVeiculoForm() {
  ["inputPlaca", "inputMarca", "inputModelo", "inputCategoria", "inputCnhNecessaria", "inputAno", "inputKm", "inputMotorista"].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.value = "";
      el.dataset.id = "";
    }
  });

  document.getElementById("veiculoModal").classList.add("hidden");
}

async function editVeiculo(id) {
  const v = veiculosCache.find(v => v.id == id);

  document.getElementById("inputPlaca").value = v.placa || "";
  document.getElementById("inputMarca").value = v.marca || "";
  document.getElementById("inputModelo").value = v.modelo || "";
  document.getElementById("inputCategoria").value = v.categoria || "";
  document.getElementById("inputCnhNecessaria").value = v.cnh_necessaria || "D";
  document.getElementById("inputAno").value = v.ano || "";
  document.getElementById("inputKm").value = v.km || "";

  veiculoEditandoId = id;
  document.getElementById("saveVeiculo").innerHTML = '<i class="ph ph-pencil-simple"></i> Atualizar Veículo';
  document.getElementById("veiculoModal").classList.remove("hidden");
}

async function deleteVeiculo(id) {

  try {
    const res = await fetch(`${API}/veiculos/${id}/`, { method: "DELETE" });
    if (!res.ok) throw new Error("API Error");
    showToast("Veículo removido do banco de dados!", "success");
    if (selectedVehicleId == id) selectedVehicleId = null;
  } catch(e) {
    console.error(e);
    showToast("Erro ao excluir veículo do backend.", "error");
  }
  loadVeiculos();
}


let usingMockManutencoes = false;
let manutencoesCache = [];

async function loadManutencoes() {
  await loadVeiculosCache();

  let data = [];
  try {
    if (usingMockManutencoes) {
      data = manutencoesCache;
    } else {
      data = await fetch(API + "/manutencoes").then(r => {
        if (!r.ok) throw new Error("API failed");
        return r.json();
      });
    }
  } catch (err) {
    console.warn("Backend offline, usando dados mockados de manutenções");
    usingMockManutencoes = true;
    data = manutencoesCache;
  }

  const list = document.getElementById("manutencoesList");
  list.innerHTML = "";

  data.forEach(m => {
    const div = document.createElement("div");
    div.className = "card";
    div.innerHTML = `
      <p>${m.veiculo_placa} - ${m.data} - ${m.status}</p>
      <button onclick="editManutencao(${m.id})">Editar</button>
      <button onclick="deleteManutencao(${m.id})">Excluir</button>
    `;
    list.appendChild(div);
  });
}

document.getElementById("addManutencaoBtn").onclick = () => {
  manutencaoEditandoId = null;
  document.getElementById("manutencaoForm").classList.remove("hidden");
};

document.getElementById("cancelManutencao").onclick = () => {
  document.getElementById("manutencaoForm").classList.add("hidden");
};

document.getElementById("saveManutencao").onclick = async () => {
  const veiculoId = inputVeiculoManut.dataset.id;

  if (!veiculoId) return showToast("Selecione um veículo válido", "warning");

  const veiculo = veiculosCache.find(v => v.id == veiculoId);
  const placa = veiculo ? veiculo.placa : inputVeiculoManut.value;

  const data = {
    veiculo_id: veiculoId,
    veiculo_placa: placa,
    data: inputDataManut.value,
    status: inputStatusManut.value
  };

  const method = manutencaoEditandoId ? "PUT" : "POST";
  const url = manutencaoEditandoId ? `${API}/manutencoes/${manutencaoEditandoId}` : `${API}/manutencoes`;

  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error("API failed");
  } catch (err) {
    console.warn("Backend offline, salvando manutenção no cache local");
    if (manutencaoEditandoId) {
      const idx = manutencoesCache.findIndex(m => m.id == manutencaoEditandoId);
      if (idx > -1) manutencoesCache[idx] = { ...manutencoesCache[idx], ...data };
    } else {
      const newId = manutencoesCache.length > 0 ? Math.max(...manutencoesCache.map(m => m.id)) + 1 : 1;
      manutencoesCache.push({ id: newId, ...data });
    }
  }

  document.getElementById("manutencaoForm").classList.add("hidden");
  loadManutencoes();
};

async function editManutencao(id) {
  let m;
  try {
    if (usingMockManutencoes) {
      m = manutencoesCache.find(m => m.id == id);
    } else {
      const data = await fetch(API + "/manutencoes").then(r => r.json());
      m = data.find(m => m.id == id);
    }
  } catch(e) {
    m = manutencoesCache.find(m => m.id == id);
  }
  if (!m) return;

  const veiculo = veiculosCache.find(v => v.id == m.veiculo_id);

  inputVeiculoManut.value = veiculo ? `${veiculo.placa} - ${veiculo.modelo}` : "";
  inputVeiculoManut.dataset.id = m.veiculo_id;

  inputDataManut.value = m.data;
  inputStatusManut.value = m.status;

  manutencaoEditandoId = id;
  document.getElementById("manutencaoForm").classList.remove("hidden");
}

async function deleteManutencao(id) {
  try {
    const res = await fetch(`${API}/manutencoes/${id}`, { method: "DELETE" });
    if (!res.ok) throw new Error("API failed");
  } catch(e) {
    console.warn("Backend offline, removendo manutenção do cache local");
    manutencoesCache = manutencoesCache.filter(m => m.id != id);
  }
  loadManutencoes();
}


let usingMockAbastecimentos = false;
let abastecimentosCache = [];

async function loadAbastecimentos() {
  await loadVeiculosCache();

  let data = [];
  try {
    if (usingMockAbastecimentos) {
      data = abastecimentosCache;
    } else {
      data = await fetch(API + "/abastecimentos").then(r => {
        if (!r.ok) throw new Error("API failed");
        return r.json();
      });
    }
  } catch (err) {
    console.warn("Backend offline, usando dados mockados de abastecimentos");
    usingMockAbastecimentos = true;
    data = abastecimentosCache;
  }

  const list = document.getElementById("abastecimentosList");
  list.innerHTML = "";

  data.forEach(a => {
    const div = document.createElement("div");
    div.className = "card";
    div.innerHTML = `
      <p>${a.veiculo_placa} - ${a.data} - ${a.tipo_combustivel}</p>
      <p>Posto: ${a.posto || "N/A"} | ${a.litros}L - R$${a.valor}</p>
      <button onclick="editAbastecimento(${a.id})">Editar</button>
      <button onclick="deleteAbastecimento(${a.id})">Excluir</button>
    `;
    list.appendChild(div);
  });
}

async function editAbastecimento(id) {
  let a;
  try {
    if (usingMockAbastecimentos) {
      a = abastecimentosCache.find(a => a.id == id);
    } else {
      const data = await fetch(API + "/abastecimentos").then(r => r.json());
      a = data.find(a => a.id == id);
    }
  } catch(e) {
    a = abastecimentosCache.find(a => a.id == id);
  }
  if (!a) return;

  inputVeiculoAbast.value = a.veiculo_placa;
  inputVeiculoAbast.dataset.id = a.veiculo_id;
  inputDataAbast.value = a.data;
  selectOption(a.tipo_combustivel);
  inputPostPosto = document.getElementById("inputPosto");
  if (inputPostPosto) inputPostPosto.value = a.posto || "";
  inputLitros.value = a.litros;
  inputValor.value = a.valor;

  abastecimentoEditandoId = id;
  document.getElementById("abastecimentoForm").classList.remove("hidden");
}

async function deleteAbastecimento(id) {
  try {
    const res = await fetch(`${API}/abastecimentos/${id}`, { method: "DELETE" });
    if (!res.ok) throw new Error("API failed");
  } catch(e) {
    console.warn("Backend offline, removendo abastecimento do cache local");
    abastecimentosCache = abastecimentosCache.filter(a => a.id != id);
  }
  loadAbastecimentos();
}

document.getElementById("addAbastecimentoBtn").onclick = () => {
  abastecimentoEditandoId = null;
  resetAbastecimentoForm();
  document.getElementById("abastecimentoForm").classList.remove("hidden");
};

document.getElementById("cancelAbastecimento").onclick = () => {
  resetAbastecimentoForm();
};

function resetAbastecimentoForm() {
  ["inputVeiculoAbast", "inputDataAbast", "inputPosto", "inputLitros", "inputValor"].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.value = "";
      el.dataset.id = "";
    }
  });

  const comb = document.getElementById("combustivel");
  if (comb) comb.value = "";
  document.getElementById("abastecimentoForm").classList.add("hidden");
}

document.getElementById("saveAbastecimento").onclick = async () => {
  const veiculoId = inputVeiculoAbast.dataset.id;

  if (!veiculoId) return showToast("Selecione um veículo válido", "warning");

  const veiculo = veiculosCache.find(v => v.id == veiculoId);
  const placa = veiculo ? veiculo.placa : inputVeiculoAbast.value;

  const tipoCombustivel = document.getElementById("combustivel").value;
  const data = {
    veiculo_id: veiculoId,
    veiculo_placa: placa,
    data: inputValue("inputDataAbast"),
    tipo_combustivel: tipoCombustivel,
    posto: inputValue("inputPosto"),
    litros: inputValue("inputLitros"),
    valor: inputValue("inputValor")
  };

  const method = abastecimentoEditandoId ? "PUT" : "POST";
  const url = abastecimentoEditandoId ? `${API}/abastecimentos/${abastecimentoEditandoId}` : `${API}/abastecimentos`;

  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error("API failed");
  } catch (err) {
    console.warn("Backend offline, salvando abastecimento no cache local");
    if (abastecimentoEditandoId) {
      const idx = abastecimentosCache.findIndex(a => a.id == abastecimentoEditandoId);
      if (idx > -1) abastecimentosCache[idx] = { ...abastecimentosCache[idx], ...data };
    } else {
      const newId = abastecimentosCache.length > 0 ? Math.max(...abastecimentosCache.map(a => a.id)) + 1 : 1;
      abastecimentosCache.push({ id: newId, ...data });
    }
  }

  resetAbastecimentoForm();
  loadAbastecimentos();
};
