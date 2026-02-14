let token = null;

function authHeaders() {
  return token ? { "Content-Type": "application/json", "x-auth": token } : { "Content-Type": "application/json" };
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

document.getElementById("date").value = todayISO();

document.getElementById("btnLogin").addEventListener("click", async () => {
  const username = document.getElementById("user").value.trim();
  const password = document.getElementById("pass").value.trim();

  const res = await fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    document.getElementById("loginStatus").textContent = "Falha no login: " + (data.error || res.status);
    token = null;
    return;
  }
  token = data.token;
  document.getElementById("loginStatus").textContent = "Login OK (demo).";
});

document.getElementById("btnLoad").addEventListener("click", async () => {
  const date = document.getElementById("date").value || todayISO();
  const res = await fetch(`/api/dashboard/today?date=${date}`, { headers: authHeaders() });
  const data = await res.json();

  if (!res.ok) {
    document.getElementById("dashboard").innerHTML = `<p class="muted">Erro: ${data.error || res.status}</p>`;
    return;
  }

  // monta pendências a partir da frequência (08:00,20:00)
  const doneSet = new Set(data.administrations.map(a => `${a.prescription_id}@${a.admin_time}@${a.status}`));
  const rows = [];

  for (const p of data.prescriptions) {
    const times = (p.frequency || "").split(",").map(t => t.trim()).filter(Boolean);
    for (const t of times) {
      const isDone = [...doneSet].some(x => x.startsWith(`${p.prescription_id}@${t}@DONE`));
      rows.push({
        resident: p.resident_name,
        room: p.room || "",
        medication: p.medication_name,
        dosage: p.dosage,
        time: t,
        status: isDone ? "DONE" : "TODO",
        prescription_id: p.prescription_id
      });
    }
  }

  // render
  const html = `
    <p class="small">Data: <b>${data.date}</b></p>
    <table class="table">
      <thead>
        <tr><th>Idoso</th><th>Quarto</th><th>Medicamento</th><th>Dose</th><th>Horário</th><th>Status</th><th>Ação</th></tr>
      </thead>
      <tbody>
        ${rows.map(r => `
          <tr>
            <td>${r.resident}</td>
            <td>${r.room}</td>
            <td>${r.medication}</td>
            <td>${r.dosage}</td>
            <td>${r.time}</td>
            <td><span class="badge ${r.status === "DONE" ? "done" : "todo"}">${r.status}</span></td>
            <td>${r.status === "DONE" ? "-" : `<button data-pid="${r.prescription_id}" data-time="${r.time}" class="btnDone">Marcar</button>`}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
  document.getElementById("dashboard").innerHTML = html;

  // bind actions
  document.querySelectorAll(".btnDone").forEach(btn => {
    btn.addEventListener("click", async () => {
      const pid = Number(btn.getAttribute("data-pid"));
      const time = btn.getAttribute("data-time");

      const res2 = await fetch("/api/administrations", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          prescription_id: pid,
          admin_date: date,
          admin_time: time,
          status: "DONE",
          notes: ""
        })
      });

      if (res2.ok) {
        // recarrega
        document.getElementById("btnLoad").click();
      } else {
        const err = await res2.json().catch(() => ({}));
        alert("Erro ao registrar: " + (err.error || res2.status));
      }
    });
  });
});

document.getElementById("btnCsv").addEventListener("click", async () => {
  const from = document.getElementById("from").value;
  const to = document.getElementById("to").value;
  if (!from || !to) return alert("Preencha FROM e TO.");

  const url = `/api/reports/weekly.csv?from=${from}&to=${to}`;
  const res = await fetch(url, { headers: authHeaders() });
  if (!res.ok) {
    const t = await res.text();
    alert("Erro: " + t);
    return;
  }
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `relatorio_${from}_a_${to}.csv`;
  a.click();
});
