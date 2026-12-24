const h = React.createElement,
  { useState, useEffect } = React,
  R = Recharts;
const CATS = [
  "Food",
  "Transportation",
  "Shopping",
  "Education",
  "Entertainment",
  "Health",
  "Bills",
  "Others",
];
const COL = [
  "#059669",
  "#3b6fd4",
  "#d9860b",
  "#8b5cf6",
  "#d9467a",
  "#0e9aa7",
  "#b45a3c",
  "#7b8a86",
];
const rp = (n) =>
  (n < 0 ? "-" : "") + "Rp" + Math.abs(Math.round(n)).toLocaleString("id-ID");
const short = (n) =>
  Math.abs(n) >= 1e6
    ? (n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " jt"
    : Math.round(n / 1e3) + " rb";
const iso = (d) =>
  new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const TODAY = iso(new Date());
const mName = (m) =>
  new Date(m + "-02").toLocaleDateString("id-ID", {
    month: "short",
    year: "2-digit",
  });
const sum = (a, t) =>
  a.filter((x) => x.type === t).reduce((s, x) => s + x.amount, 0);

// Demo: enam bulan terakhir, total sesuai tabel contoh
function demo() {
  const tx = [],
    now = new Date();
  let id = 1;
  [
    [5, 3],
    [5.5, 3.2],
    [6, 3.5],
    [5.8, 3.1],
    [6.5, 3.8],
    [7, 4],
  ].forEach(([inc, exp], i) => {
    const d = (day) => {
      const s = iso(new Date(now.getFullYear(), now.getMonth() - 5 + i, day));
      return s > TODAY ? TODAY : s;
    };
    const add = (type, cat, amount, day) =>
      tx.push({ id: id++, type, cat, amount, date: d(day), demo: true });
    add("income", "Gaji", inc * 1e6, 1);
    add("save", "Tabungan", 1e6, 2);
    [0.3, 0.12, 0.12, 0.1, 0.08, 0.05, 0.18, 0.05].forEach((p, c) =>
      add("expense", CATS[c], Math.round(exp * 1e6 * p), 3 + c * 2),
    );
  });
  return tx;
}
const EMPTY = { v2: true, tx: [], budget: {}, target: 0 };
const DEMO = () => ({
  v2: true,
  tx: demo(),
  budget: {
    Food: 1300000,
    Transportation: 600000,
    Shopping: 450000,
    Education: 500000,
    Entertainment: 350000,
    Health: 300000,
    Bills: 800000,
    Others: 250000,
  },
  target: 8000000,
});
function load() {
  try {
    const d = JSON.parse(localStorage.getItem("finora"));
    if (!d) return EMPTY;
    if (d.v2) return d;
    const own = d.tx.filter((x) => !x.demo);
    return own.length ? { ...d, v2: true, tx: own } : EMPTY;
  } catch (e) {
    return EMPTY;
  }
}

// c = {day, mon, yr, dari, sampai}
function range(p, c) {
  if (p === "Custom") return [c.dari, c.sampai];
  if (p === "Tanggal") return [c.day, c.day];
  const awal = p === "Bulan" ? `${c.yr}-${c.mon}-01` : `${c.yr}-01-01`;
  const akhir =
    p === "Bulan" ? iso(new Date(+c.yr, +c.mon, 0, 12)) : `${c.yr}-12-31`;
  return [awal, akhir > TODAY ? TODAY : akhir];
}
// Kelompok harian (<=45 hari) atau bulanan, saldo dihitung dari seluruh riwayat
function series(tx, from, to, monthly) {
  const keys = [],
    d = new Date(from + "T12:00");
  while (iso(d) <= to && keys.length < 800) {
    const k = iso(d).slice(0, monthly ? 7 : 10);
    if (keys[keys.length - 1] !== k) keys.push(k);
    d.setDate(d.getDate() + 1);
  }
  const net = (a) => sum(a, "income") - sum(a, "expense") - sum(a, "save");
  let saldo = net(tx.filter((x) => x.date < from)),
    saved = sum(
      tx.filter((x) => x.date < from),
      "save",
    );
  return keys.map((k) => {
    const a = tx.filter(
        (x) => x.date.startsWith(k) && x.date >= from && x.date <= to,
      ),
      inc = sum(a, "income"),
      exp = sum(a, "expense"),
      change = net(a);
    saldo += change;
    saved += sum(a, "save");
    return {
      name: monthly ? mName(k) : k.slice(8) + "/" + k.slice(5, 7),
      Pemasukan: inc,
      Pengeluaran: exp,
      Selisih: inc - exp,
      Perubahan: change,
      Saldo: saldo,
      Tabungan: saved,
    };
  });
}
const Tip = ({ active, payload, label }) =>
  active && payload && payload.length
    ? h(
        "div",
        { className: "tip" },
        h("b", null, label || payload[0].name),
        payload.map((p) =>
          h(
            "div",
            { key: p.dataKey, style: { color: p.color || p.payload.fill } },
            p.name + ": " + rp(p.value),
          ),
        ),
      )
    : null;
const Card = (title, ...kids) =>
  h("section", { className: "card" }, h("h2", null, title), ...kids);
const Empty = (text) =>
  h(
    "p",
    { className: "muted", style: { padding: "3rem 0", textAlign: "center" } },
    text ||
      "Belum ada data pada periode ini. Tambahkan transaksi di tab Transaksi.",
  );

function Chart({ data, keys, type }) {
  const [off, setOff] = useState({});
  if (!data.some((d) => keys.some((k) => d[k[0]]))) return Empty();
  const C = type === "bar" ? R.BarChart : R.AreaChart;
  return h(
    R.ResponsiveContainer,
    { width: "100%", height: 260 },
    h(
      C,
      { data },
      h(R.CartesianGrid, { vertical: false, stroke: "var(--line)" }),
      h(R.XAxis, {
        dataKey: "name",
        tickLine: false,
        axisLine: false,
        minTickGap: 16,
      }),
      h(R.YAxis, {
        tickFormatter: short,
        width: 52,
        tickLine: false,
        axisLine: false,
      }),
      h(R.Tooltip, { content: h(Tip) }),
      h(R.Legend, {
        onClick: (e) => setOff({ ...off, [e.dataKey]: !off[e.dataKey] }),
      }),
      keys.map(([k, c]) =>
        type === "bar"
          ? h(R.Bar, {
              key: k,
              dataKey: k,
              fill: c,
              radius: [5, 5, 0, 0],
              hide: off[k],
            })
          : h(R.Area, {
              key: k,
              dataKey: k,
              type: "monotone",
              stroke: c,
              strokeWidth: 2.5,
              fill: c,
              fillOpacity: 0.14,
              hide: off[k],
              dot: data.length < 2 ? { r: 6, fill: c } : false,
            }),
      ),
    ),
  );
}
function Donut({ cats }) {
  const [sel, setSel] = useState(null),
    total = cats.reduce((s, c) => s + c.value, 0);
  if (!total) return Empty();
  const shown = cats.find((c) => c.name === sel && c.value);
  return h(
    "div",
    null,
    h(
      R.ResponsiveContainer,
      { width: "100%", height: 220 },
      h(
        R.PieChart,
        null,
        h(
          R.Pie,
          {
            data: cats.filter((c) => c.value),
            dataKey: "value",
            innerRadius: 62,
            outerRadius: 95,
            paddingAngle: 2,
            onClick: (d) => setSel(d.name),
          },
          cats
            .filter((c) => c.value)
            .map((c) =>
              h(R.Cell, {
                key: c.name,
                fill: c.fill,
                opacity: shown && sel !== c.name ? 0.3 : 1,
              }),
            ),
        ),
        h(R.Tooltip, { content: h(Tip) }),
      ),
    ),
    h(
      "p",
      { role: "status", style: { textAlign: "center", fontWeight: 800 } },
      shown ? `${sel}: ${rp(shown.value)}` : `Total: ${rp(total)}`,
    ),
    h(
      "div",
      { className: "bar" },
      cats
        .filter((c) => c.value)
        .map((c) =>
          h(
            "button",
            {
              key: c.name,
              type: "button",
              "aria-pressed": sel === c.name,
              onClick: () => setSel(sel === c.name ? null : c.name),
            },
            h("span", { style: { color: c.fill } }, "● "),
            `${c.name} ${((c.value / total) * 100).toFixed(0)}% · ${rp(c.value)}`,
          ),
        ),
    ),
  );
}
function Savings({ saved, target }) {
  if (!(target > 0))
    return Empty("Target tabungan belum diisi. Isi di kolom bawah.");
  const p = (saved / target) * 100;
  return h(
    "div",
    null,
    h(
      R.ResponsiveContainer,
      { width: "100%", height: 190 },
      h(
        R.RadialBarChart,
        {
          data: [{ v: Math.min(p, 100) }],
          innerRadius: "72%",
          outerRadius: "100%",
          startAngle: 90,
          endAngle: -270,
        },
        h(R.PolarAngleAxis, { type: "number", domain: [0, 100], tick: false }),
        h(R.RadialBar, {
          dataKey: "v",
          fill: "#059669",
          background: { fill: "var(--line)" },
          cornerRadius: 12,
        }),
      ),
    ),
    h(
      "p",
      { style: { textAlign: "center" } },
      h("b", null, p.toFixed(0) + "% tercapai"),
      h("br"),
      `${rp(saved)} dari ${rp(target)} · sisa ${rp(Math.max(target - saved, 0))}`,
    ),
  );
}
const PER = ["Harian", "Mingguan", "Bulanan", "Tahunan"];
// Mingguan, bulanan, tahunan dihitung otomatis dari anggaran harian
const limitsOf = (db, m, ref = TODAY) => {
  const day = (db.limits || {}).Harian || {};
  if (m === "Harian") return day;
  const y = +ref.slice(0, 4),
    n =
      m === "Mingguan"
        ? 7
        : m === "Bulanan"
          ? new Date(y, +ref.slice(5, 7), 0).getDate()
          : new Date(y, 1, 29).getDate() === 29
            ? 366
            : 365;
  const out = { ...(m === "Bulanan" ? db.budget : (db.limits || {})[m]) };
  CATS.forEach((c) => {
    if (day[c] !== undefined) out[c] = day[c] * n;
  });
  return out;
};
const Pick = ({ m, setM, label }) =>
  h(
    "div",
    { className: "bar", role: "group", "aria-label": label },
    PER.map((n) =>
      h(
        "button",
        {
          key: n,
          type: "button",
          "aria-pressed": m === n,
          onClick: () => setM(n),
        },
        n,
      ),
    ),
  );
function Budget({ tx, db, end }) {
  const [m, setM] = useState("Bulanan"),
    budget = limitsOf(db, m, end);
  const mon = new Date(end + "T12:00");
  mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  const sun = new Date(mon);
  sun.setDate(sun.getDate() + 6);
  const inP = (d) =>
    m === "Harian"
      ? d === end
      : m === "Mingguan"
        ? d >= iso(mon) && d <= iso(sun)
        : d.startsWith(end.slice(0, m === "Bulanan" ? 7 : 4));
  const tgl = (s) =>
    new Date(s + "T12:00").toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  const title =
    m === "Harian"
      ? tgl(end)
      : m === "Mingguan"
        ? tgl(iso(mon)) + " \u2013 " + tgl(iso(sun))
        : m === "Bulanan"
          ? mName(end.slice(0, 7))
          : end.slice(0, 4);
  const usedOf = (c) =>
    sum(
      tx.filter((x) => x.cat === c && inP(x.date)),
      "expense",
    );
  const rows = CATS.filter((c) => budget[c] || usedOf(c));
  return h(
    "div",
    null,
    h(Pick, { m, setM, label: "Periode anggaran" }),
    h("p", { className: "muted" }, `Anggaran ${m.toLowerCase()}, ${title}`),
    !rows.length
      ? Empty(`Belum ada anggaran ${m.toLowerCase()}. Isi di tab Transaksi.`)
      : rows.map((c) => {
          const used = usedOf(c),
            b = budget[c] || 0;
          if (!b)
            return h(
              "p",
              { key: c },
              h("b", null, c),
              ` \u00b7 terpakai ${rp(used)}, anggaran belum diisi`,
            );
          const p = (used / b) * 100,
            [col, word] =
              p > 100
                ? ["#dc2626", "Terlampaui"]
                : p >= 80
                  ? ["#d99a06", "Mendekati batas"]
                  : ["#059669", "Aman"];
          return h(
            "div",
            { key: c },
            h("b", null, c),
            ` \u00b7 ${word} \u00b7 ${p.toFixed(0)}%`,
            h(
              "div",
              { className: "muted" },
              `${rp(used)} dari ${rp(b)} \u00b7 sisa ${rp(b - used)}`,
            ),
            h(
              "div",
              { className: "meter" },
              h("i", {
                style: { width: Math.min(p, 100) + "%", background: col },
              }),
            ),
          );
        }),
  );
}
function BudgetForm({ db, setDb }) {
  const [m, setM] = useState("Harian"),
    cur = limitsOf(db, m),
    harian = m === "Harian";
  const save = (c, v) => {
    const Harian = { ...limitsOf(db, "Harian"), [c]: v },
      budget = { ...db.budget },
      limits = { ...db.limits, Harian };
    // harian dikosongkan: hapus juga nilai lama periode lain
    if (!v) {
      delete budget[c];
      ["Mingguan", "Tahunan"].forEach((p) => {
        limits[p] = { ...limits[p] };
        delete limits[p][c];
      });
    }
    setDb({ ...db, budget, limits });
  };
  return Card(
    "Anggaran per kategori",
    h(Pick, { m, setM, label: "Periode anggaran" }),
    h(
      "p",
      { className: "muted" },
      harian
        ? "Cukup isi di sini. Mingguan, bulanan, dan tahunan terhitung sendiri."
        : "Terhitung otomatis dari anggaran harian, tidak perlu diisi.",
    ),
    harian
      ? h(
          "div",
          { className: "bar" },
          CATS.map((c) =>
            h(
              "label",
              { key: c },
              c + " ",
              h(Money, {
                value: cur[c],
                placeholder: "Belum diisi",
                onChange: (v) => save(c, v),
              }),
            ),
          ),
        )
      : !CATS.some((c) => cur[c])
        ? Empty("Isi anggaran harian dulu.")
        : h(
            "table",
            null,
            h(
              "tbody",
              null,
              CATS.filter((c) => cur[c]).map((c) =>
                h(
                  "tr",
                  { key: c },
                  h("td", null, c),
                  h("td", null, rp(cur[c])),
                ),
              ),
            ),
          ),
  );
}
function insights(tx, cats, saved, target) {
  const now = new Date(),
    prev = iso(new Date(now.getFullYear(), now.getMonth() - 1, 1)).slice(0, 7),
    out = [];
  const a = tx.filter((x) => x.date.startsWith(TODAY.slice(0, 7))),
    b = tx.filter((x) => x.date.startsWith(prev));
  [
    ["income", "Pemasukan"],
    ["expense", "Pengeluaran"],
  ].forEach(([t, l]) => {
    const n = sum(a, t),
      o = sum(b, t);
    if (o)
      out.push(
        `${l} bulan ini ${n > o ? "naik" : n < o ? "turun" : "tetap"}${n !== o ? " " + Math.abs(((n - o) / o) * 100).toFixed(1) + "%" : ""} dibanding bulan lalu (bulan berjalan sampai hari ini).`,
      );
  });
  const top = [...cats].sort((x, y) => y.value - x.value)[0];
  if (top.value)
    out.push(
      `${top.name} adalah kategori pengeluaran terbesar pada periode ini: ${rp(top.value)}.`,
    );
  if (target > 0)
    out.push(
      `Target tabungan sudah tercapai ${((saved / target) * 100).toFixed(0)}%.`,
    );
  return out;
}

function Art() {
  const r = (x, y, w, ht, f, rx) =>
    h("rect", { x, y, width: w, height: ht, fill: f, rx: rx || 8 });
  return h(
    "svg",
    {
      viewBox: "0 0 420 340",
      role: "img",
      "aria-label":
        "Ilustrasi ponsel berisi grafik, tumpukan koin, dan tanaman yang tumbuh",
    },
    h("circle", { cx: 220, cy: 170, r: 160, fill: "#0f5443" }),
    r(130, 30, 170, 290, "#eafff6", 28),
    r(148, 62, 134, 62, "#059669", 14),
    [40, 70, 55, 100].map((v, i) =>
      h(
        "g",
        { key: i },
        r(152 + i * 33, 250 - v, 22, v, i % 2 ? "#e8665a" : "#059669"),
      ),
    ),
    r(150, 268, 130, 10, "#b9ddd0"),
    r(150, 288, 90, 10, "#b9ddd0"),
    [0, 1, 2, 3, 4].map((i) =>
      h("ellipse", {
        key: i,
        cx: 82,
        cy: 300 - i * 17,
        rx: 48,
        ry: 15,
        fill: "#f4c542",
        stroke: "#a87b0a",
        strokeWidth: 3,
      }),
    ),
    h("path", {
      d: "M335 260V165",
      stroke: "#b8f26b",
      strokeWidth: 8,
      fill: "none",
    }),
    h("path", {
      d: "M335 205q-55-5-50-50q45 0 50 50M335 180q5-55 55-55q0 50-55 55",
      fill: "#b8f26b",
    }),
    h("path", { d: "M300 255h70l-10 65h-50z", fill: "#e8665a" }),
  );
}
function Login({ onDone }) {
  const [mode, setMode] = useState("daftar"),
    [v, setV] = useState({ nama: "", email: "", sandi: "", ulang: "" }),
    [show, setShow] = useState(false),
    [msg, setMsg] = useState("");
  const reg = mode === "daftar";
  const submit = async (e) => {
    e.preventDefault();
    try {
      const email = v.nama.trim().toLowerCase(),
        all = JSON.parse(localStorage.getItem("finora-akun") || "{}");
      const buf = await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(email + ":" + v.sandi),
        ),
        hash = Array.from(new Uint8Array(buf), (b) =>
          b.toString(16).padStart(2, "0"),
        ).join("");
      if (reg) {
        if (!v.nama.trim()) return setMsg("Isi nama Anda.");
        if (v.sandi !== v.ulang) return setMsg("Ulangi sandi belum sama.");
        if (all[email])
          return setMsg("Nama ini sudah terdaftar. Silakan masuk.");
        all[email] = { nama: v.nama.trim(), hash };
        localStorage.setItem("finora-akun", JSON.stringify(all));
        setMode("masuk");
        setV({ ...v, sandi: "", ulang: "" });
        return setMsg("Akun dibuat. Sekarang masuk dengan sandi Anda.");
      }
      if (!all[email] || all[email].hash !== hash)
        return setMsg("Nama atau sandi salah. Belum punya akun? Daftar dulu.");
      onDone(all[email].nama);
    } catch (err) {
      setMsg("Browser ini tidak mengizinkan penyimpanan akun. Coba data demo.");
    }
  };
  const field = (k, label, type, auto) =>
    h(
      "label",
      null,
      label,
      h("input", {
        type,
        value: v[k],
        required: true,
        minLength: k === "email" || k === "nama" ? undefined : 6,
        autoComplete: auto,
        onChange: (e) => setV({ ...v, [k]: e.target.value }),
      }),
    );
  const pwType = show ? "text" : "password";
  return h(
    "form",
    { onSubmit: submit },
    h(
      "div",
      { className: "bar" },
      [
        ["daftar", "Daftar akun"],
        ["masuk", "Masuk"],
      ].map(([m, l]) =>
        h(
          "button",
          {
            key: m,
            type: "button",
            "aria-pressed": mode === m,
            style:
              mode === m
                ? {
                    background: "var(--text)",
                    color: "var(--card)",
                    width: "auto",
                  }
                : { width: "auto" },
            onClick: () => {
              setMode(m);
              setMsg("");
            },
          },
          l,
        ),
      ),
    ),
    h("h2", null, reg ? "Buat akun FINORA" : "Masuk ke FINORA"),
    field("nama", "Nama", "text", "username"),
    field("sandi", "Kata sandi (minimal 6 karakter)", pwType, "off"),
    reg && field("ulang", "Ulangi kata sandi", pwType, "off"),
    h(
      "button",
      { type: "button", "aria-pressed": show, onClick: () => setShow(!show) },
      show ? "Sembunyikan sandi" : "Lihat sandi",
    ),
    h("button", { type: "submit", className: "go" }, reg ? "Daftar" : "Masuk"),
    msg && h("p", { role: "status" }, h("b", null, msg)),
    h(
      "p",
      { className: "muted" },
      "Akun simulasi, hanya tersimpan di browser ini. Jangan pakai sandi asli.",
    ),
  );
}
function Goals({ db, setDb }) {
  const goals = db.goals || [],
    assets = db.assets || [],
    aktif = goals.filter((x) => !x.selesai),
    tercapai = goals.filter((x) => x.selesai);
  const [del, setDel] = useState(null);
  // saldo dan tabungan dari transaksi asli (bukan demo) otomatis jadi aset
  const asli = db.tx,
    auto = [];
  if (asli.length)
    auto.push([
      "Saldo dari transaksi",
      sum(asli, "income") - sum(asli, "expense") - sum(asli, "save"),
    ]);
  if (asli.some((x) => x.type === "save"))
    auto.push(["Tabungan", sum(asli, "save")]);
  const mark = (id, selesai) =>
    setDb({
      ...db,
      goals: goals.map((x) => (x.id === id ? { ...x, selesai } : x)),
    });
  const [g, setG] = useState({ nama: "", harga: "", bulan: "", ada: "" });
  const avg = (t) => {
    const l = db.tx.filter((x) => x.type === t),
      n = new Set(l.map((x) => x.date.slice(0, 7))).size;
    return n ? sum(l, t) / n : 0;
  };
  const income = db.salary || avg("income"),
    spend = avg("expense");
  const need = (x) => Math.max(x.harga - x.ada, 0) / x.bulan,
    totalNeed = aktif.reduce((s, x) => s + need(x), 0),
    limit = income - totalNeed;
  const inp = (st, set, k, label, type, extra) =>
    h(
      "label",
      null,
      label + " ",
      type === "money"
        ? h(Money, {
            value: st[k],
            required: true,
            ...extra,
            onChange: (v) => set({ ...st, [k]: v }),
          })
        : h("input", {
            type,
            value: st[k],
            required: true,
            ...extra,
            onChange: (e) => set({ ...st, [k]: e.target.value }),
          }),
    );
  const addGoal = (e) => {
    e.preventDefault();
    if (!(+g.harga > 0)) return;
    setDb({
      ...db,
      goals: [
        ...goals,
        {
          id: Date.now(),
          nama: g.nama,
          harga: +g.harga,
          bulan: +g.bulan,
          ada: +g.ada || 0,
        },
      ],
    });
    setG({ nama: "", harga: "", bulan: "", ada: "" });
  };
  const remove = (key, list, id) =>
    h(
      "button",
      {
        type: "button",
        onClick: () => {
          if (del !== id) return setDel(id);
          setDb({ ...db, [key]: list.filter((x) => x.id !== id) });
        },
      },
      del === id ? "Yakin hapus?" : "Hapus",
    );
  return h(
    "div",
    { className: "grid" },
    Card(
      "Keinginan yang ingin dicapai",
      h(
        "form",
        { onSubmit: addGoal, className: "bar" },
        inp(g, setG, "nama", "Keinginan", "text", {
          placeholder: "Contoh: beli motor",
        }),
        inp(g, setG, "harga", "Harga (Rp)", "money", { min: 1 }),
        inp(g, setG, "bulan", "Dalam berapa bulan", "number", {
          min: 1,
          max: 120,
          placeholder: "Contoh: 3",
        }),
        inp(g, setG, "ada", "Sudah disiapkan (Rp, boleh kosong)", "money", {
          min: 0,
          required: false,
        }),
        h("button", { type: "submit" }, "Tambah keinginan"),
      ),
      h(
        "label",
        null,
        "Penghasilan per bulan (Rp) ",
        h(Money, {
          value: db.salary,
          placeholder: avg("income") ? "Dari catatan transaksi" : "Belum diisi",
          onChange: (v) => setDb({ ...db, salary: v }),
        }),
      ),
    ),
    Card(
      "Saran untuk Anda",
      !aktif.length
        ? Empty("Tambahkan keinginan untuk melihat saran.")
        : h(
            "div",
            null,
            aktif.map((x) =>
              h(
                "div",
                { key: x.id, style: { marginBottom: "1rem" } },
                h("b", null, `${x.nama} · ${x.bulan} bulan`),
                h(
                  "p",
                  null,
                  need(x)
                    ? `Tabung ${rp(need(x))} per bulan (sekitar ${rp((need(x) * 12) / 52)} per minggu).`
                    : "Dananya sudah cukup.",
                ),
                h(
                  "div",
                  { className: "meter" },
                  h("i", {
                    style: {
                      width: Math.min((x.ada / x.harga) * 100, 100) + "%",
                      background: "#059669",
                    },
                  }),
                ),
                need(x) > 0 &&
                  income > spend &&
                  need(x) > income - spend &&
                  h(
                    "p",
                    { className: "muted" },
                    `Dengan sisa uang saat ini, dibutuhkan sekitar ${Math.ceil((x.harga - x.ada) / (income - spend))} bulan jika hanya mengejar target ini.`,
                  ),
                h(
                  "button",
                  { type: "button", onClick: () => mark(x.id, true) },
                  "Sudah terpenuhi",
                ),
                " ",
                remove("goals", goals, x.id),
              ),
            ),
            h(
              "p",
              null,
              h(
                "b",
                null,
                `Total tabungan yang dibutuhkan: ${rp(totalNeed)} per bulan.`,
              ),
            ),
            !income
              ? h(
                  "p",
                  null,
                  "Isi penghasilan per bulan agar batas pengeluaran bisa dihitung.",
                )
              : limit < 0
                ? h(
                    "p",
                    { role: "alert" },
                    `Belum realistis: tabungan yang dibutuhkan melebihi penghasilan sebesar ${rp(-limit)} per bulan. Perpanjang waktu atau tambah penghasilan.`,
                  )
                : h(
                    "div",
                    null,
                    h(
                      "p",
                      null,
                      `Batas pengeluaran: ${rp(limit)} per bulan (sekitar ${rp((limit * 12) / 365)} per hari).`,
                    ),
                    spend > 0 &&
                      h(
                        "p",
                        null,
                        spend > limit
                          ? `Rata-rata pengeluaran Anda ${rp(spend)}. Kurangi ${rp(spend - limit)} per bulan.`
                          : `Rata-rata pengeluaran Anda ${rp(spend)}, masih di dalam batas.`,
                      ),
                  ),
          ),
    ),
    Card(
      "Keinginan yang sudah terpenuhi",
      !tercapai.length
        ? Empty("Belum ada yang ditandai terpenuhi.")
        : h(
            "div",
            null,
            tercapai.map((x) =>
              h(
                "p",
                { key: x.id, style: { marginBottom: ".75rem" } },
                h("b", null, x.nama),
                ` · ${rp(x.harga)} `,
                h(
                  "button",
                  { type: "button", onClick: () => mark(x.id, false) },
                  "Batalkan tanda",
                ),
                " ",
                remove("goals", goals, x.id),
              ),
            ),
          ),
    ),
    h(AssetCard, { db, setDb, jenis: "uang", auto }),
    h(AssetCard, { db, setDb, jenis: "barang", auto: [] }),
  );
}
function AssetCard({ db, setDb, jenis, auto }) {
  const uang = jenis === "uang",
    all = db.assets || [],
    list = all.filter((x) => (x.jenis || "uang") === jenis);
  const [a, setA] = useState({ nama: "", nilai: "" }),
    [del, setDel] = useState(null);
  const add = (e) => {
    e.preventDefault();
    setDb({
      ...db,
      assets: [
        ...all,
        { id: Date.now(), jenis, nama: a.nama, nilai: +a.nilai },
      ],
    });
    setA({ nama: "", nilai: "" });
  };
  const total =
    list.reduce((s, x) => s + x.nilai, 0) + auto.reduce((s, x) => s + x[1], 0);
  return Card(
    uang ? "Aset uang" : "Aset barang",
    h(
      "form",
      { onSubmit: add, className: "bar" },
      h(
        "label",
        null,
        (uang ? "Nama" : "Nama barang") + " ",
        h("input", {
          value: a.nama,
          required: true,
          placeholder: uang ? "Tunai, rekening" : "Motor, laptop, HP",
          onChange: (e) => setA({ ...a, nama: e.target.value }),
        }),
      ),
      h(
        "label",
        null,
        (uang ? "Jumlah (Rp)" : "Perkiraan nilai (Rp)") + " ",
        h(Money, {
          value: a.nilai,
          required: true,
          onChange: (v) => setA({ ...a, nilai: v }),
        }),
      ),
      h("button", { type: "submit" }, uang ? "Tambah uang" : "Tambah barang"),
    ),
    !list.length && !auto.length
      ? Empty(
          uang
            ? "Belum ada uang yang dicatat."
            : "Belum ada barang yang dicatat.",
        )
      : h(
          "div",
          { className: "scroll" },
          h(
            "table",
            null,
            h(
              "tbody",
              null,
              auto.map(([n, v]) =>
                h(
                  "tr",
                  { key: n },
                  h("td", null, n),
                  h("td", null, rp(v)),
                  h("td", { className: "muted" }, "Otomatis"),
                ),
              ),
              list.map((x) =>
                h(
                  "tr",
                  { key: x.id },
                  h("td", null, x.nama),
                  h("td", null, rp(x.nilai)),
                  h(
                    "td",
                    null,
                    h(
                      "button",
                      {
                        type: "button",
                        onClick: () =>
                          setDb({
                            ...db,
                            assets: all.map((y) =>
                              y.id === x.id
                                ? { ...y, jenis: uang ? "barang" : "uang" }
                                : y,
                            ),
                          }),
                      },
                      uang ? "Pindah ke barang" : "Pindah ke uang",
                    ),
                    " ",
                    h(
                      "button",
                      {
                        type: "button",
                        onClick: () => {
                          if (del !== x.id) return setDel(x.id);
                          setDb({
                            ...db,
                            assets: all.filter((y) => y.id !== x.id),
                          });
                        },
                      },
                      del === x.id ? "Yakin hapus?" : "Hapus",
                    ),
                  ),
                ),
              ),
              h(
                "tr",
                null,
                h(
                  "td",
                  null,
                  h("b", null, uang ? "Total uang" : "Total barang"),
                ),
                h("td", null, h("b", null, rp(total))),
                h("td"),
              ),
            ),
          ),
        ),
  );
}
function Recap({ tx, onEdit, onReset }) {
  const [m, setM] = useState("Harian"),
    [open, setOpen] = useState(""),
    [del, setDel] = useState("");
  const tgl = (s) =>
    new Date(s + "T12:00").toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  const key = (s) => {
    if (m === "Harian") return s;
    if (m === "Bulanan") return s.slice(0, 7);
    if (m === "Tahunan") return s.slice(0, 4);
    const d = new Date(s + "T12:00");
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return iso(d);
  };
  const label = (k) =>
    m === "Harian"
      ? tgl(k)
      : m === "Mingguan"
        ? "Minggu mulai " + tgl(k)
        : m === "Bulanan"
          ? new Date(k + "-02").toLocaleDateString("id-ID", {
              month: "long",
              year: "numeric",
            })
          : k;
  const groups = {};
  tx.forEach((x) => (groups[key(x.date)] = groups[key(x.date)] || []).push(x));
  const keys = Object.keys(groups).sort().reverse();
  return h(
    "section",
    { className: "card", style: { gridColumn: "1 / -1" } },
    h("h2", null, "Rekap transaksi"),
    h(
      "div",
      { className: "bar", role: "group", "aria-label": "Jenis rekap" },
      ["Harian", "Mingguan", "Bulanan", "Tahunan"].map((n) =>
        h(
          "button",
          {
            key: n,
            type: "button",
            "aria-pressed": m === n,
            onClick: () => setM(n),
          },
          n,
        ),
      ),
    ),
    !keys.length
      ? Empty("Belum ada transaksi untuk direkap.")
      : h(
          "div",
          { className: "scroll", style: { maxHeight: 420, overflowY: "auto" } },
          h(
            "table",
            null,
            h(
              "thead",
              null,
              h(
                "tr",
                null,
                [
                  "Periode",
                  "Transaksi",
                  "Pemasukan",
                  "Pengeluaran",
                  "Tabungan",
                  "Sisa",
                  "Aksi",
                ].map((t) => h("th", { key: t }, t)),
              ),
            ),
            h(
              "tbody",
              null,
              keys.map((k) => {
                const a = groups[k],
                  i = sum(a, "income"),
                  e = sum(a, "expense"),
                  s = sum(a, "save");
                return h(
                  React.Fragment,
                  { key: k },
                  h(
                    "tr",
                    null,
                    h("td", null, label(k)),
                    h("td", null, a.length),
                    h("td", null, rp(i)),
                    h("td", null, rp(e)),
                    h("td", null, rp(s)),
                    h("td", null, rp(i - e - s)),
                    h(
                      "td",
                      null,
                      h(
                        "button",
                        {
                          type: "button",
                          "aria-expanded": open === m + k,
                          onClick: () => setOpen(open === m + k ? "" : m + k),
                        },
                        "Update",
                      ),
                      " ",
                      h(
                        "button",
                        {
                          type: "button",
                          onClick: () => {
                            if (del !== m + k) return setDel(m + k);
                            onReset(a.map((x) => x.id));
                            setDel("");
                          },
                        },
                        del === m + k
                          ? `Yakin hapus ${a.length} transaksi?`
                          : "Reset",
                      ),
                    ),
                  ),
                  open === m + k &&
                    a.map((x) =>
                      h(
                        "tr",
                        { key: x.id },
                        h(
                          "td",
                          { colSpan: 6 },
                          `${tgl(x.date)} · ${x.cat} · ${rp(x.amount)}`,
                        ),
                        h(
                          "td",
                          null,
                          h(
                            "button",
                            { type: "button", onClick: () => onEdit(x) },
                            "Ubah",
                          ),
                          " ",
                          h(
                            "button",
                            {
                              type: "button",
                              onClick: () => {
                                if (del !== "x" + x.id)
                                  return setDel("x" + x.id);
                                onReset([x.id]);
                                setDel("");
                              },
                            },
                            del === "x" + x.id ? "Yakin hapus?" : "Hapus",
                          ),
                        ),
                      ),
                    ),
                );
              }),
            ),
          ),
        ),
  );
}
function bilang(n) {
  const a = [
    "",
    "satu",
    "dua",
    "tiga",
    "empat",
    "lima",
    "enam",
    "tujuh",
    "delapan",
    "sembilan",
    "sepuluh",
    "sebelas",
  ];
  const j = (...x) => x.filter(Boolean).join(" ");
  if (n < 12) return a[n];
  if (n < 20) return j(a[n - 10], "belas");
  if (n < 100) return j(a[(n / 10) | 0], "puluh", a[n % 10]);
  if (n < 200) return j("seratus", bilang(n - 100));
  if (n < 1000) return j(a[(n / 100) | 0], "ratus", bilang(n % 100));
  if (n < 2000) return j("seribu", bilang(n - 1000));
  for (const [v, w] of [
    [1e12, "triliun"],
    [1e9, "miliar"],
    [1e6, "juta"],
    [1e3, "ribu"],
  ])
    if (n >= v) return j(bilang(Math.floor(n / v)), w, bilang(n % v));
}
// Kolom uang: titik ribuan otomatis dan terbilang
function Money({ value, onChange, ...props }) {
  return h(
    React.Fragment,
    null,
    h("input", {
      ...props,
      type: "text",
      inputMode: "numeric",
      value:
        value === "" || value == null
          ? ""
          : Number(value).toLocaleString("id-ID"),
      onChange: (e) => {
        const d = e.target.value.replace(/\D/g, "").slice(0, 13);
        onChange(d ? +d : "");
      },
    }),
    value > 0 &&
      h(
        "small",
        { className: "muted", style: { display: "block" } },
        bilang(+value) + " rupiah",
      ),
  );
}
// Riwayat: pilih tanggal, bulan, atau tahun yang ingin dilihat
function History({ tx, onEdit, onDelete }) {
  const [m, setM] = useState("Tanggal"),
    [day, setDay] = useState(""),
    [mon, setMon] = useState(""),
    [yr, setYr] = useState(TODAY.slice(0, 4)),
    [del, setDel] = useState(null);
  const years = [
    ...new Set([
      ...tx.map((x) => x.date.slice(0, 4)),
      ...[0, 1, 2, 3, 4].map((i) => String(+TODAY.slice(0, 4) - i)),
    ]),
  ]
    .sort()
    .reverse();
  const key =
    m === "Tanggal"
      ? day
      : m === "Bulan"
        ? mon && yr
          ? yr + "-" + mon
          : ""
        : yr;
  const rows = key
    ? tx
        .filter((x) => x.date.startsWith(key))
        .sort((a, b) => b.date.localeCompare(a.date))
    : [];
  const pilihTahun = h(
    "label",
    null,
    "Tahun ",
    h(
      "select",
      { value: yr, onChange: (e) => setYr(e.target.value) },
      years.map((y) => h("option", { key: y }, y)),
    ),
  );
  return h(
    "section",
    { className: "card", style: { gridColumn: "1 / -1" } },
    h("h2", null, "Riwayat transaksi"),
    h(
      "div",
      {
        className: "bar",
        role: "group",
        "aria-label": "Cari riwayat berdasarkan",
      },
      ["Tanggal", "Bulan", "Tahun"].map((n) =>
        h(
          "button",
          {
            key: n,
            type: "button",
            "aria-pressed": m === n,
            onClick: () => setM(n),
          },
          n,
        ),
      ),
    ),
    h(
      "div",
      { className: "bar" },
      m === "Tanggal" &&
        h(
          "label",
          null,
          "Tanggal ",
          h("input", {
            type: "date",
            max: TODAY,
            value: day,
            onChange: (e) => setDay(e.target.value),
          }),
        ),
      m === "Bulan" &&
        h(
          "label",
          null,
          "Bulan ",
          h(
            "select",
            { value: mon, onChange: (e) => setMon(e.target.value) },
            h("option", { value: "" }, "Pilih bulan"),
            [
              "Januari",
              "Februari",
              "Maret",
              "April",
              "Mei",
              "Juni",
              "Juli",
              "Agustus",
              "September",
              "Oktober",
              "November",
              "Desember",
            ].map((n, i) =>
              h("option", { key: n, value: String(i + 1).padStart(2, "0") }, n),
            ),
          ),
        ),
      m !== "Tanggal" && pilihTahun,
    ),
    !key
      ? Empty(`Pilih ${m.toLowerCase()} untuk melihat riwayat.`)
      : !rows.length
        ? Empty("Tidak ada transaksi pada waktu tersebut.")
        : h(
            "div",
            null,
            h(
              "p",
              null,
              `${rows.length} transaksi · pemasukan ${rp(sum(rows, "income"))} · pengeluaran ${rp(sum(rows, "expense"))} · tabungan ${rp(sum(rows, "save"))}`,
            ),
            h(
              "div",
              {
                className: "scroll",
                style: { maxHeight: 420, overflowY: "auto" },
              },
              h(
                "table",
                null,
                h(
                  "tbody",
                  null,
                  rows.map((x) =>
                    h(
                      "tr",
                      { key: x.id },
                      h("td", null, x.date.split("-").reverse().join("-")),
                      h("td", null, x.cat),
                      h("td", null, rp(x.amount)),
                      h(
                        "td",
                        null,
                        h(
                          "button",
                          { type: "button", onClick: () => onEdit(x) },
                          "Ubah",
                        ),
                        " ",
                        h(
                          "button",
                          {
                            type: "button",
                            onClick: () => {
                              if (del !== x.id) return setDel(x.id);
                              onDelete(x.id);
                            },
                          },
                          del === x.id ? "Yakin hapus?" : "Hapus",
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
  );
}
const BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];
function Periode({ p, setP, sel, setSel, tx, valid }) {
  const years = [
    ...new Set([
      ...tx.map((x) => x.date.slice(0, 4)),
      ...[0, 1, 2, 3, 4].map((i) => String(+TODAY.slice(0, 4) - i)),
    ]),
  ]
    .sort()
    .reverse();
  const tanggal = (k, label) =>
    h(
      "label",
      null,
      label + " ",
      h("input", {
        type: "date",
        max: TODAY,
        value: sel[k],
        onChange: (e) => setSel({ ...sel, [k]: e.target.value }),
      }),
    );
  const pilih = (k, label, opts) =>
    h(
      "label",
      null,
      label + " ",
      h(
        "select",
        {
          value: sel[k],
          onChange: (e) => setSel({ ...sel, [k]: e.target.value }),
        },
        opts.map(([v, l]) => h("option", { key: v, value: v }, l)),
      ),
    );
  return h(
    "div",
    null,
    h(
      "div",
      { className: "bar", role: "group", "aria-label": "Periode" },
      ["Tanggal", "Bulan", "Tahun", "Custom"].map((n) =>
        h(
          "button",
          {
            key: n,
            type: "button",
            "aria-pressed": p === n,
            onClick: () => setP(n),
          },
          n,
        ),
      ),
    ),
    h(
      "div",
      { className: "bar" },
      p === "Tanggal" && tanggal("day", "Tanggal"),
      p === "Bulan" &&
        pilih(
          "mon",
          "Bulan",
          BULAN.map((n, i) => [String(i + 1).padStart(2, "0"), n]),
        ),
      (p === "Bulan" || p === "Tahun") &&
        pilih(
          "yr",
          "Tahun",
          years.map((y) => [y, y]),
        ),
      p === "Custom" && tanggal("dari", "Dari"),
      p === "Custom" && tanggal("sampai", "Sampai"),
      !valid &&
        h(
          "span",
          { role: "alert" },
          "Tanggal belum diisi, terbalik, atau belum terjadi.",
        ),
    ),
  );
}
function Bebas({ db, setDb }) {
  const gaji = +db.salary || 0;
  const pos = [
    ["Makan dan minum", 0.4],
    ["Pulsa dan transportasi", 0.2],
    ["Dana darurat (tabung tiap bulan)", 0.2],
    ["Membantu orang", 0.1],
    ["Sisa belum dialokasikan", 0.1],
  ];
  return h(
    "div",
    { className: "grid" },
    Card(
      "Bebas finansial",
      h("p", { className: "muted" }, "Masukkan gaji atau pemasukan sebulan."),
      h(
        "label",
        null,
        "Pemasukan per bulan (Rp) ",
        h(Money, {
          value: db.salary,
          placeholder: "Contoh: 5.000.000",
          onChange: (v) => setDb({ ...db, salary: v }),
        }),
      ),
    ),
    !gaji
      ? Card("Rencana Anda", Empty("Isi pemasukan untuk melihat perhitungan."))
      : h(
          React.Fragment,
          null,
          Card(
            "Pembagian per bulan",
            pos.map(([n, p]) =>
              h(
                "div",
                { key: n },
                h("b", null, `${n} · ${p * 100}%`),
                h("div", null, rp(gaji * p)),
                h(
                  "div",
                  { className: "meter" },
                  h("i", {
                    style: { width: p * 100 + "%", background: "#059669" },
                  }),
                ),
              ),
            ),
            h(
              "p",
              { className: "muted" },
              `Jika rutin ditabung, dana darurat terkumpul ${rp(gaji * 0.2 * 6)} dalam 6 bulan.`,
            ),
          ),
          Card(
            "Target pemasukan 6 bulan ke depan",
            h(
              "p",
              { style: { fontSize: "1.8rem", fontWeight: 800 } },
              rp(gaji * 2) + " per bulan",
            ),
            h(
              "p",
              null,
              `Perlu tambahan ${rp(gaji)} per bulan dari pemasukan sekarang.`,
            ),
            h("h2", null, "Upgrade skill"),
            h(
              "p",
              null,
              "Pilih satu keahlian yang dibayar lebih tinggi, latihan rutin, lalu buat contoh hasil kerja untuk melamar atau menawarkan jasa.",
            ),
            h("h2", null, "Tambah side income"),
            h(
              "p",
              null,
              "Coba jasa atau jualan kecil sesuai keahlian dengan modal rendah. Cek hasilnya tiap bulan.",
            ),
            h(
              "p",
              { className: "muted" },
              "Ini panduan sederhana, bukan jaminan hasil atau nasihat keuangan profesional.",
            ),
          ),
        ),
  );
}
function App() {
  const [db, setDb] = useState(load),
    [page, setPage] = useState("Beranda"),
    [open, setOpen] = useState(false),
    [note, setNote] = useState(""),
    [user, setUser] = useState(() => {
      try {
        return sessionStorage.getItem("finora-user") || "";
      } catch (e) {
        return "";
      }
    }),
    [p, setP] = useState("Tahun"),
    [sel, setSel] = useState({
      day: TODAY,
      mon: TODAY.slice(5, 7),
      yr: TODAY.slice(0, 4),
      dari: TODAY.slice(0, 8) + "01",
      sampai: TODAY,
    });
  const blank = { type: "expense", cat: "Food", amount: "", date: TODAY },
    [f, setF] = useState(blank),
    [del, setDel] = useState(null);
  useEffect(() => {
    try {
      localStorage.setItem("finora", JSON.stringify(db));
    } catch (e) {}
  }, [db]);
  const { tx, budget, target } = db,
    [from, to] = range(p, sel),
    valid = from && to && from <= to;
  const inR = valid ? tx.filter((x) => x.date >= from && x.date <= to) : [];
  const days = valid ? (new Date(to) - new Date(from)) / 864e5 : 0;
  const trend = valid ? series(tx, from, to, days > 45) : [],
    months = valid ? series(tx, from, to, true) : [];
  const cats = CATS.map((c, i) => ({
    name: c,
    fill: COL[i],
    value: sum(
      inR.filter((x) => x.cat === c),
      "expense",
    ),
  }));
  const upto = tx.filter((x) => x.date <= (valid ? to : TODAY)),
    saved = sum(upto, "save"),
    balance = sum(upto, "income") - sum(upto, "expense") - saved;
  const opening = balance - trend.reduce((s, d) => s + d.Perubahan, 0),
    month = (valid ? to : TODAY).slice(0, 7);
  const inc = sum(inR, "income"),
    exp = sum(inR, "expense");
  const manual = (db.assets || []).filter(
      (x) => (x.jenis || "uang") === "uang",
    ),
    totalUang =
      sum(tx, "income") -
      sum(tx, "expense") +
      manual.reduce((s, x) => s + x.nilai, 0);
  const IE = [
    ["Pemasukan", "#059669"],
    ["Pengeluaran", "#e8665a"],
  ];
  const flow = Card(
    "Arus kas bulanan",
    h(Chart, {
      data: months,
      type: "bar",
      keys: [...IE, ["Selisih", "#3b6fd4"]],
    }),
  );
  const donut = Card("Distribusi pengeluaran", h(Donut, { cats }));
  const save = Card(
    "Target tabungan",
    h(Savings, { saved, target }),
    h(
      "label",
      null,
      "Ubah target (Rp) ",
      h(Money, {
        value: target,
        placeholder: "Belum diisi",
        onChange: (v) => setDb({ ...db, target: v }),
      }),
    ),
  );
  const bud = Card(
    "Performa anggaran",
    h(Budget, { tx, db, end: valid ? to : TODAY }),
  );
  const submit = (e) => {
    e.preventDefault();
    if (f.amount === "" || !f.date || f.date > TODAY) return;
    const row = {
      ...f,
      demo: false,
      amount: +f.amount,
      id: f.id || Date.now(),
      cat:
        f.type === "expense"
          ? CATS.includes(f.cat)
            ? f.cat
            : "Food"
          : f.type === "income"
            ? "Gaji"
            : "Tabungan",
    };
    // Transaksi pertama milik pengguna menggantikan data demo
    const rest = tx.filter((x) => x.id !== row.id && (f.id || !x.demo));
    setDb(
      !f.id && tx.some((x) => x.demo)
        ? { ...db, budget: {}, limits: {}, target: 0, tx: [row] }
        : { ...db, tx: [...rest, row] },
    );
    setF(blank);
  };
  const field = (label, key, el, props, kids) =>
    h(
      "label",
      null,
      label + " ",
      h(
        el,
        {
          ...props,
          value: f[key],
          onChange: (e) => setF({ ...f, [key]: e.target.value }),
        },
        kids,
      ),
    );
  let body;
  const sign = (u) => {
    setUser(u);
    try {
      sessionStorage.setItem("finora-user", u);
    } catch (e) {}
  };
  const go = (n, force) => {
    const ok = n === "Beranda" || user || force;
    setPage(ok ? n : "Beranda");
    setNote(ok ? "" : "Daftar atau masuk dulu untuk membuka " + n + ".");
    setOpen(false);
    scrollTo(0, 0);
  };
  if (page === "Beranda")
    body = h(
      "main",
      null,
      h(
        "section",
        { className: "hero" },
        h(
          "div",
          null,
          h("h1", null, "Uang Anda, terlihat jelas."),
          h(
            "p",
            null,
            "Catat pemasukan dan pengeluaran, pasang anggaran, lalu lihat ke mana uang pergi.",
          ),
          h(Art),
        ),
        h(
          "div",
          { className: "login", id: "akun" },
          note && h("p", { role: "alert" }, h("b", null, note)),
          user
            ? h(
                "div",
                null,
                h("h2", null, "Halo, " + user),
                h(
                  "button",
                  {
                    type: "button",
                    className: "go",
                    onClick: () => go("Transaksi"),
                  },
                  "Mulai mencatat",
                ),
              )
            : h(Login, {
                onDone: (u) => {
                  sign(u);
                  go("Dashboard", true);
                },
              }),
          (!tx.length || tx.every((x) => x.demo)) &&
            h(
              "button",
              {
                type: "button",
                onClick: () => {
                  setDb({
                    ...DEMO(),
                    goals: db.goals,
                    assets: db.assets,
                    salary: db.salary,
                  });
                  if (!user) sign("Tamu");
                  go("Dashboard", true);
                },
              },
              "Coba data demo",
            ),
        ),
      ),
      [
        [
          "Catat",
          "Masukkan pemasukan, pengeluaran, dan setoran tabungan dalam beberapa ketukan.",
          "Transaksi",
        ],
        [
          "Pantau",
          "Grafik arus kas, kategori, saldo, dan anggaran mengikuti catatan Anda.",
          "Dashboard",
        ],
        [
          "Pahami",
          "Ringkasan otomatis membandingkan bulan ini dengan bulan lalu.",
          "Reports & Analytics",
        ],
      ].map(([t, d, n]) =>
        h(
          "button",
          { key: t, type: "button", className: "feat", onClick: () => go(n) },
          h("b", null, t),
          h("span", null, d),
          h("span", null, "Buka"),
        ),
      ),
    );
  else if (page === "Bebas Finansial") body = h(Bebas, { db, setDb });
  else if (page === "Target & Aset") body = h(Goals, { db, setDb });
  else if (!tx.length && page !== "Transaksi")
    body = h(
      "section",
      {
        className: "card",
        style: { textAlign: "center", padding: "4rem 1rem" },
      },
      h("h2", null, "Mulai dari transaksi pertama"),
      h("p", { className: "muted" }, "Grafik akan muncul setelah ada data."),
      h(
        "button",
        { type: "button", onClick: () => setPage("Transaksi") },
        "Tambah transaksi",
      ),
    );
  else if (page === "Dashboard")
    body = h(
      "div",
      { className: "grid" },
      Card("Pemasukan vs pengeluaran", h(Chart, { data: trend, keys: IE })),
      Card(
        "Tren saldo transaksi",
        h(
          "p",
          { className: "muted" },
          `Awal ${rp(opening)} · perubahan ${rp(balance - opening)} · akhir ${rp(balance)}`,
        ),
        h(Chart, { data: trend, keys: [["Saldo", "#3b6fd4"]] }),
      ),
      flow,
      donut,
      save,
      bud,
    );
  else if (page === "Reports & Analytics")
    body = h(
      "div",
      null,
      h(
        "section",
        { className: "card", style: { marginBottom: "1rem" } },
        h("h2", null, "Ringkasan otomatis"),
        insights(tx, cats, saved, target).map((t) => h("p", { key: t }, t)),
      ),
      h(
        "div",
        { className: "grid" },
        Card(
          "Analisis pemasukan",
          h(
            "p",
            { className: "muted" },
            `Total ${rp(inc)} · rata-rata per bulan ${rp(inc / (months.length || 1))}`,
          ),
          h(Chart, { data: months, type: "bar", keys: [IE[0]] }),
        ),
        Card(
          "Analisis pengeluaran",
          h(
            "p",
            { className: "muted" },
            `Total ${rp(exp)} · rata-rata per bulan ${rp(exp / (months.length || 1))}`,
          ),
          h(Chart, { data: months, type: "bar", keys: [IE[1]] }),
        ),
        flow,
        donut,
        Card(
          "Pertumbuhan tabungan",
          h(Chart, { data: months, keys: [["Tabungan", "#059669"]] }),
        ),
        bud,
        Card(
          "Perbandingan bulanan",
          h(
            "div",
            { className: "scroll" },
            h(
              "table",
              null,
              h(
                "thead",
                null,
                h(
                  "tr",
                  null,
                  ["Bulan", "Pemasukan", "Pengeluaran", "Selisih"].map((x) =>
                    h("th", { key: x }, x),
                  ),
                ),
              ),
              h(
                "tbody",
                null,
                months
                  .filter((m) => m.Pemasukan || m.Pengeluaran)
                  .map((m) =>
                    h(
                      "tr",
                      { key: m.name },
                      h("td", null, m.name),
                      ["Pemasukan", "Pengeluaran", "Selisih"].map((k) =>
                        h("td", { key: k }, rp(m[k])),
                      ),
                    ),
                  ),
              ),
            ),
          ),
        ),
      ),
    );
  else
    body = h(
      "div",
      { className: "grid" },
      Card(
        f.id ? "Ubah transaksi" : "Tambah transaksi",
        h(
          "form",
          { onSubmit: submit, className: "bar" },
          field(
            "Jenis",
            "type",
            "select",
            {},
            [
              ["expense", "Pengeluaran"],
              ["income", "Pemasukan"],
              ["save", "Setor tabungan"],
            ].map(([v, l]) => h("option", { key: v, value: v }, l)),
          ),
          f.type === "expense" &&
            field(
              "Kategori",
              "cat",
              "select",
              {},
              CATS.map((c) => h("option", { key: c }, c)),
            ),
          h(
            "label",
            null,
            "Nominal (Rp) ",
            h(Money, {
              value: f.amount,
              required: true,
              placeholder: "Contoh: 50.000",
              onChange: (v) => setF({ ...f, amount: v }),
            }),
          ),
          field("Tanggal", "date", "input", {
            type: "date",
            max: TODAY,
            required: true,
          }),
          h("button", { type: "submit" }, f.id ? "Update" : "Tambah"),
          h(
            "button",
            { type: "button", onClick: () => setF(blank) },
            f.id ? "Batal" : "Reset form",
          ),
          tx.length
            ? h(
                "button",
                {
                  type: "button",
                  onClick: () => {
                    if (del !== "semua") return setDel("semua");
                    setDb({ ...db, tx: [] });
                    setF(blank);
                    setDel(null);
                  },
                },
                del === "semua"
                  ? "Yakin hapus semua transaksi?"
                  : "Reset semua transaksi",
              )
            : null,
        ),
        h(
          "p",
          { className: "muted" },
          "Menambah transaksi pertama Anda akan menghapus data demo.",
        ),
      ),
      h(History, {
        tx,
        onEdit: (x) => {
          setF(x);
          scrollTo(0, 0);
        },
        onDelete: (id) => {
          setDb({ ...db, tx: tx.filter((x) => x.id !== id) });
          setF(blank);
        },
      }),
      h(Recap, {
        tx,
        onEdit: (x) => {
          setF(x);
          scrollTo(0, 0);
        },
        onReset: (ids) => {
          setDb({ ...db, tx: tx.filter((x) => !ids.includes(x.id)) });
          setF(blank);
        },
      }),
      h(BudgetForm, { db, setDb }),
    );
  const btn = (label, on, click) =>
    h(
      "button",
      { key: label, type: "button", "aria-pressed": on, onClick: click },
      label,
    );
  const app =
      page !== "Beranda" &&
      page !== "Target & Aset" &&
      page !== "Bebas Finansial",
    has = (t) => tx.some((x) => x.type === t);
  return h(
    "div",
    null,
    h(
      "header",
      { className: "top" },
      h("span", { className: "logo" }, "FINORA"),
      h(
        "button",
        {
          id: "burger",
          type: "button",
          "aria-expanded": open,
          onClick: () => setOpen(!open),
        },
        "Menu",
      ),
      h(
        "nav",
        { className: open ? "open" : "" },
        [
          "Beranda",
          "Dashboard",
          "Transaksi",
          "Target & Aset",
          "Bebas Finansial",
          "Reports & Analytics",
        ].map((n) => btn(n, page === n, () => go(n))),
        user
          ? h(
              "button",
              {
                type: "button",
                onClick: () => {
                  sign("");
                  go("Beranda");
                },
              },
              "Keluar",
            )
          : h(
              "button",
              {
                type: "button",
                onClick: () => {
                  go("Beranda");
                  setTimeout(
                    () =>
                      document
                        .getElementById("akun")
                        ?.scrollIntoView({ behavior: "smooth" }),
                    50,
                  );
                },
              },
              "Daftar akun",
            ),
      ),
    ),
    app &&
      h(
        "div",
        { className: "bar" },
        tx.some((x) => x.demo) &&
          h(
            "span",
            { className: "muted" },
            "Demo Data: angka hanya ilustrasi.",
          ),
        tx.length
          ? h(
              "button",
              {
                type: "button",
                onClick: () => {
                  setDb({
                    ...EMPTY,
                    goals: db.goals,
                    assets: db.assets,
                    salary: db.salary,
                  });
                  setF(blank);
                },
              },
              "Kosongkan data",
            )
          : null,
      ),
    app && tx.length ? h(Periode, { p, setP, sel, setSel, tx, valid }) : null,
    app && (tx.length || manual.length)
      ? h(
          "div",
          { className: "sum" },
          [
            ["Saldo tersedia", totalUang, true],
            ["Pemasukan", inc, has("income")],
            ["Pengeluaran", exp, has("expense")],
            ["Tabungan", saved, has("save")],
          ]
            .filter((x) => x[2])
            .map(([l, v]) =>
              h(
                "div",
                { key: l },
                h("span", { className: "muted" }, l),
                h("b", null, rp(v)),
              ),
            ),
        )
      : null,
    body,
  );
}
ReactDOM.createRoot(document.getElementById("app")).render(h(App));
