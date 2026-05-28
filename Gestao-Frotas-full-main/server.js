const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();

// URL do Django backend
const DJANGO_URL = process.env.DJANGO_URL || "http://localhost:8000";

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ===================== HELPERS =====================

// Monta headers de autorização para repassar ao Django
function buildDjangoHeaders(req) {
  const headers = { "Content-Type": "application/json" };
  if (req.headers.authorization) {
    headers["Authorization"] = req.headers.authorization;
  }
  return headers;
}

// Fetch genérico para o Django
async function djangoFetch(path, options = {}) {
  // Garante trailing slash que o Django exige
  const cleanPath = path.endsWith("/") ? path : path + "/";
  const url = `${DJANGO_URL}${cleanPath}`;
  const res = await fetch(url, options);
  return res;
}

// ===================== BFF: /api/login/ =====================
// O frontend envia { email, senha }
// O Django espera { username, password }
app.post("/api/login/", async (req, res) => {
  try {
    const { email, senha, username, password } = req.body;
    const djangoRes = await djangoFetch("/api/login/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: username || email,
        password: password || senha
      })
    });

    const data = await djangoRes.text();
    res.status(djangoRes.status).setHeader("Content-Type", djangoRes.headers.get("content-type") || "application/json").send(data);
  } catch (err) {
    res.status(502).json({ error: "Django indisponível para login", detail: err.message });
  }
});

// ===================== BFF: /api/veiculos =====================
// Django retorna: { id, placa, marca, modelo, categoria, cnh_necessaria, ano, km, disponibilidade }
// Frontend espera: { id, placa, marca, modelo, categoria, ano, km, motorista_nome }

app.get("/api/veiculos", async (req, res) => {
  try {
    const headers = buildDjangoHeaders(req);
    const [veiculosRes, dispRes] = await Promise.all([
      djangoFetch("/api/veiculos/", { headers }),
      djangoFetch("/api/disponibilidades/", { headers })
    ]);

    if (!veiculosRes.ok) {
      return res.status(veiculosRes.status).json({ error: "Erro ao buscar veículos" });
    }

    const veiculos = await veiculosRes.json();
    const disponibilidades = dispRes.ok ? await dispRes.json() : [];
    const dispMap = {};
    disponibilidades.forEach(d => { dispMap[d.id] = d.nome; });

    const result = veiculos.map(v => ({
      id: v.id,
      placa: v.placa,
      marca: v.marca,
      modelo: v.modelo,
      categoria: v.categoria,
      ano: v.ano,
      km: v.km,
      motorista_nome: "",
      disponibilidade_nome: dispMap[v.disponibilidade] || "Desconhecido",
      disponibilidade_id: v.disponibilidade
    }));

    res.json(result);
  } catch (err) {
    res.status(502).json({ error: "Django indisponível", detail: err.message });
  }
});

app.post("/api/veiculos", async (req, res) => {
  try {
    const headers = buildDjangoHeaders(req);

    // Buscar ID de disponibilidade "Disponivel"
    let disponibilidadeId = req.body.disponibilidade;
    if (!disponibilidadeId) {
      const dispRes = await djangoFetch("/api/disponibilidades/", { headers });
      if (dispRes.ok) {
        const disps = await dispRes.json();
        const disp = disps.find(d => d.nome.toLowerCase().includes("disponivel") || d.nome.toLowerCase().includes("disponível"));
        disponibilidadeId = disp ? disp.id : 1;
      }
    }

    const djangoBody = {
      placa: req.body.placa,
      marca: req.body.marca,
      modelo: req.body.modelo,
      categoria: req.body.categoria,
      cnh_necessaria: req.body.cnh_necessaria || "B",
      ano: parseInt(req.body.ano) || new Date().getFullYear(),
      km: parseInt(req.body.km) || 0,
      disponibilidade: disponibilidadeId
    };

    const djangoRes = await djangoFetch("/api/veiculos/", {
      method: "POST",
      headers,
      body: JSON.stringify(djangoBody)
    });

    const data = await djangoRes.text();
    res.status(djangoRes.status).setHeader("Content-Type", djangoRes.headers.get("content-type") || "application/json").send(data);
  } catch (err) {
    res.status(502).json({ error: "Django indisponível", detail: err.message });
  }
});

app.put("/api/veiculos/:id", async (req, res) => {
  try {
    const headers = buildDjangoHeaders(req);

    // Buscar veículo atual para pegar disponibilidade_id caso não enviado
    let disponibilidadeId = req.body.disponibilidade;
    if (!disponibilidadeId) {
      const currentRes = await djangoFetch(`/api/veiculos/${req.params.id}/`, { headers });
      if (currentRes.ok) {
        const current = await currentRes.json();
        disponibilidadeId = current.disponibilidade;
      }
    }

    const djangoBody = {
      placa: req.body.placa,
      marca: req.body.marca,
      modelo: req.body.modelo,
      categoria: req.body.categoria,
      cnh_necessaria: req.body.cnh_necessaria || "B",
      ano: parseInt(req.body.ano) || new Date().getFullYear(),
      km: parseInt(req.body.km) || 0,
      disponibilidade: disponibilidadeId
    };

    const djangoRes = await djangoFetch(`/api/veiculos/${req.params.id}/`, {
      method: "PUT",
      headers,
      body: JSON.stringify(djangoBody)
    });

    const data = await djangoRes.text();
    res.status(djangoRes.status).setHeader("Content-Type", djangoRes.headers.get("content-type") || "application/json").send(data);
  } catch (err) {
    res.status(502).json({ error: "Django indisponível", detail: err.message });
  }
});

app.delete("/api/veiculos/:id", async (req, res) => {
  try {
    const headers = buildDjangoHeaders(req);
    const djangoRes = await djangoFetch(`/api/veiculos/${req.params.id}/`, {
      method: "DELETE",
      headers
    });
    res.sendStatus(djangoRes.status);
  } catch (err) {
    res.status(502).json({ error: "Django indisponível", detail: err.message });
  }
});

// ===================== BFF: /api/motoristas =====================
// Unifica Funcionario + CNH do Django em um formato flat para o frontend

app.get("/api/motoristas", async (req, res) => {
  try {
    const headers = buildDjangoHeaders(req);
    const [funcRes, cnhRes, dispRes] = await Promise.all([
      djangoFetch("/api/funcionarios/", { headers }),
      djangoFetch("/api/cnhs/", { headers }),
      djangoFetch("/api/disponibilidades/", { headers })
    ]);

    if (!funcRes.ok) {
      return res.status(funcRes.status).json({ error: "Erro ao buscar funcionários" });
    }

    const funcionarios = await funcRes.json();
    const cnhs = cnhRes.ok ? await cnhRes.json() : [];
    const disponibilidades = dispRes.ok ? await dispRes.json() : [];

    const dispMap = {};
    disponibilidades.forEach(d => { dispMap[d.id] = d.nome; });

    // Mapear CNH por funcionario (matricula)
    const cnhMap = {};
    cnhs.forEach(c => { cnhMap[c.funcionario] = c; });

    // Filtrar apenas funcionários que possuem CNH (motoristas)
    const motoristas = funcionarios
      .filter(f => cnhMap[f.matricula])
      .map(f => {
        const cnh = cnhMap[f.matricula];
        const dispNome = dispMap[f.disponibilidade] || "Disponível";
        // Calcular idade a partir de data_nascimento
        let idade = "";
        if (f.data_nascimento) {
          const nascimento = new Date(f.data_nascimento);
          const hoje = new Date();
          idade = Math.floor((hoje - nascimento) / (365.25 * 24 * 60 * 60 * 1000));
        }
        return {
          id: f.matricula,
          nome: f.nome,
          cpf: f.cpf,
          telefone: f.telefone,
          email: f.email,
          idade,
          cnh: cnh.numero,
          validade_cnh: cnh.validade,
          status: dispNome
        };
      });

    res.json(motoristas);
  } catch (err) {
    res.status(502).json({ error: "Django indisponível", detail: err.message });
  }
});

app.post("/api/motoristas", async (req, res) => {
  try {
    const headers = buildDjangoHeaders(req);

    // Buscar disponibilidade "Disponivel"
    const dispRes = await djangoFetch("/api/disponibilidades/", { headers });
    let disponibilidadeId = 1;
    if (dispRes.ok) {
      const disps = await dispRes.json();
      const disp = disps.find(d => d.nome.toLowerCase().includes("disponivel") || d.nome.toLowerCase().includes("disponível"));
      if (disp) disponibilidadeId = disp.id;
    }

    // Converter idade para data_nascimento aproximada
    let dataNascimento = null;
    if (req.body.idade) {
      const ano = new Date().getFullYear() - parseInt(req.body.idade);
      dataNascimento = `${ano}-01-01`;
    }

    // 1. Criar Funcionário
    const funcBody = {
      cpf: (req.body.cpf || "").replace(/\D/g, ""),
      nome: req.body.nome,
      data_nascimento: dataNascimento || "1990-01-01",
      telefone: req.body.telefone || "",
      email: req.body.email || "",
      disponibilidade: disponibilidadeId
    };

    const funcRes = await djangoFetch("/api/funcionarios/", {
      method: "POST",
      headers,
      body: JSON.stringify(funcBody)
    });

    if (!funcRes.ok) {
      const errText = await funcRes.text();
      return res.status(funcRes.status).json({ error: "Erro ao criar funcionário", detail: errText });
    }

    const funcionario = await funcRes.json();

    // 2. Criar CNH
    const cnhBody = {
      funcionario: funcionario.matricula,
      numero: req.body.cnh || "",
      categoria: req.body.categoria_cnh || "B",
      validade: req.body.validade_cnh || "2030-01-01"
    };

    const cnhRes2 = await djangoFetch("/api/cnhs/", {
      method: "POST",
      headers,
      body: JSON.stringify(cnhBody)
    });

    if (!cnhRes2.ok) {
      const errText = await cnhRes2.text();
      return res.status(cnhRes2.status).json({ error: "Erro ao criar CNH", detail: errText });
    }

    res.json({ id: funcionario.matricula });
  } catch (err) {
    res.status(502).json({ error: "Django indisponível", detail: err.message });
  }
});

app.put("/api/motoristas/:id", async (req, res) => {
  try {
    const headers = buildDjangoHeaders(req);
    const matricula = req.params.id;

    // Buscar disponibilidade atual
    const currentFuncRes = await djangoFetch(`/api/funcionarios/${matricula}/`, { headers });
    let disponibilidadeId = 1;
    if (currentFuncRes.ok) {
      const current = await currentFuncRes.json();
      disponibilidadeId = current.disponibilidade;
    }

    // Converter idade para data_nascimento
    let dataNascimento = null;
    if (req.body.idade) {
      const ano = new Date().getFullYear() - parseInt(req.body.idade);
      dataNascimento = `${ano}-01-01`;
    }

    // 1. Atualizar Funcionário
    const funcBody = {
      cpf: (req.body.cpf || "").replace(/\D/g, ""),
      nome: req.body.nome,
      data_nascimento: dataNascimento || "1990-01-01",
      telefone: req.body.telefone || "",
      email: req.body.email || "",
      disponibilidade: disponibilidadeId
    };

    const funcRes = await djangoFetch(`/api/funcionarios/${matricula}/`, {
      method: "PUT",
      headers,
      body: JSON.stringify(funcBody)
    });

    if (!funcRes.ok) {
      const errText = await funcRes.text();
      return res.status(funcRes.status).json({ error: "Erro ao atualizar funcionário", detail: errText });
    }

    // 2. Atualizar CNH (buscar a CNH desse funcionário primeiro)
    const cnhsRes = await djangoFetch("/api/cnhs/", { headers });
    if (cnhsRes.ok) {
      const cnhs = await cnhsRes.json();
      const cnhExistente = cnhs.find(c => c.funcionario == matricula);
      if (cnhExistente) {
        const cnhBody = {
          funcionario: parseInt(matricula),
          numero: req.body.cnh || cnhExistente.numero,
          categoria: req.body.categoria_cnh || cnhExistente.categoria,
          validade: req.body.validade_cnh || cnhExistente.validade
        };

        await djangoFetch(`/api/cnhs/${cnhExistente.id}/`, {
          method: "PUT",
          headers,
          body: JSON.stringify(cnhBody)
        });
      }
    }

    res.sendStatus(200);
  } catch (err) {
    res.status(502).json({ error: "Django indisponível", detail: err.message });
  }
});

app.delete("/api/motoristas/:id", async (req, res) => {
  try {
    const headers = buildDjangoHeaders(req);
    const matricula = req.params.id;

    // Deletar CNH primeiro (se existir)
    const cnhsRes = await djangoFetch("/api/cnhs/", { headers });
    if (cnhsRes.ok) {
      const cnhs = await cnhsRes.json();
      const cnhExistente = cnhs.find(c => c.funcionario == matricula);
      if (cnhExistente) {
        await djangoFetch(`/api/cnhs/${cnhExistente.id}/`, {
          method: "DELETE",
          headers
        });
      }
    }

    // Deletar Funcionário
    const djangoRes = await djangoFetch(`/api/funcionarios/${matricula}/`, {
      method: "DELETE",
      headers
    });

    res.sendStatus(djangoRes.status);
  } catch (err) {
    res.status(502).json({ error: "Django indisponível", detail: err.message });
  }
});

// ===================== PROXY GENÉRICO =====================
// Todas as outras rotas /api/* são repassadas diretamente ao Django
app.all("/api/{*path}", async (req, res) => {
  try {
    const headers = buildDjangoHeaders(req);
    const options = { method: req.method, headers };

    if (["POST", "PUT", "PATCH"].includes(req.method) && req.body) {
      options.body = JSON.stringify(req.body);
    }

    const djangoRes = await djangoFetch(`/api/${req.params.path}`, options);
    const data = await djangoRes.text();

    res.status(djangoRes.status);
    const ct = djangoRes.headers.get("content-type");
    if (ct) res.setHeader("Content-Type", ct);
    res.send(data);
  } catch (err) {
    res.status(502).json({ error: "Django indisponível", detail: err.message });
  }
});

// ===================== FALLBACK: Serve index.html =====================
app.get("{*path}", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ===================== START =====================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Gateway MedFleet rodando em http://localhost:${PORT}`);
  console.log(`Proxy ativo para Django em ${DJANGO_URL}`);
});
