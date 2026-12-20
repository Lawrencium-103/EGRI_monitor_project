/**
 * Generates deterministic synthetic fixtures for the EGRI Election Security
 * Dashboard in the exact public sheet schema. All data is fictional.
 *
 * Run: npm run sample
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "public", "sample");
const DATA_VERSION = "20261219-1632";
const AS_OF = "2026-12-19";
const START = "2026-06-29";
const DAY = 86_400_000;

const states = JSON.parse(fs.readFileSync(path.join(ROOT, "shared", "ng-states.json"), "utf8")).states;
const lgasByState = JSON.parse(fs.readFileSync(path.join(ROOT, "shared", "ng-lgas.json"), "utf8"));
const stateNames = states.map((s) => s.name);
const zoneOf = new Map(states.map((s) => [s.name, s.zone]));
const zones = ["North-Central", "North-East", "North-West", "South-East", "South-South", "South-West"];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20261219);
const rand = () => rng();
const randInt = (min, max) => min + Math.floor(rand() * (max - min + 1));
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function toDate(value) {
  return new Date(`${value}T00:00:00Z`);
}
function iso(date) {
  return date.toISOString().slice(0, 10);
}
function addDays(value, days) {
  const date = typeof value === "string" ? toDate(value) : value;
  return iso(new Date(date.getTime() + days * DAY));
}
function monthOf(value) {
  return value.slice(0, 7);
}
function mondayOf(value) {
  const date = toDate(value);
  const day = date.getUTCDay();
  const delta = day === 0 ? -6 : 1 - day;
  return addDays(value, delta);
}
function range(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}
function fmtDay(value) {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(
    toDate(value),
  );
}

const weeks = [];
for (let d = START; d <= AS_OF; d = addDays(d, 7)) weeks.push(d);

const weeklyWeights = [1, 1, 2, 2, 1, 2, 2, 4, 2, 3, 4, 4, 6, 5, 6, 8, 8, 7, 8, 8, 9, 7, 8, 7, 5];
if (weeks.length !== weeklyWeights.length) throw new Error("week fixture mismatch");

const stateQuotas = {
  Delta: 17,
  Plateau: 11,
  Benue: 10,
  Zamfara: 10,
  Kaduna: 9,
  Sokoto: 7,
  Borno: 7,
  Kano: 6,
  Katsina: 6,
  Bauchi: 4,
  Nasarawa: 4,
  Rivers: 4,
  Enugu: 4,
  Ebonyi: 3,
  "Cross River": 3,
  Niger: 3,
  Kogi: 3,
  Taraba: 3,
  Adamawa: 3,
  Abia: 3,
};

const categoryQuotas = {
  "Attack on rally": 26,
  "Thuggery or cult": 20,
  "Communal conflict": 17,
  "Attack on candidate": 13,
  Intimidation: 11,
  "Vote buying": 9,
  Kidnapping: 5,
  Disinformation: 5,
  Other: 14,
};
const groupOfCategory = {
  "Attack on rally": "Violence",
  "Thuggery or cult": "Violence",
  "Communal conflict": "Violence",
  "Attack on candidate": "Violence",
  Kidnapping: "Violence",
  Intimidation: "Intimidation",
  "Vote buying": "Misconduct",
  Disinformation: "Information",
  Other: "Other",
};
const statusQuotas = { Confirmed: 54, Corroborated: 42, Resolved: 24 };

const riskByState = {
  Zamfara: "Critical",
  Delta: "High",
  Plateau: "High",
  Benue: "High",
  Kaduna: "High",
  Sokoto: "Medium-High",
  Borno: "Medium-High",
  Kano: "Medium-High",
  Katsina: "Medium-High",
  Bauchi: "Medium",
  Nasarawa: "Medium",
  Rivers: "Medium",
  Enugu: "Medium",
  Niger: "Medium",
  Kogi: "Medium",
  Ebonyi: "Low",
  "Cross River": "Low",
  Taraba: "Low",
  Adamawa: "Low",
  Abia: "Low",
};
const riskApproval = {
  Delta: "2026-12-15",
  Plateau: "2026-11-28",
  Benue: "2026-12-02",
  Kaduna: "2026-11-22",
  Zamfara: "2026-12-08",
  Sokoto: "2026-11-26",
  Borno: "2026-12-04",
  Kano: "2026-11-19",
  Katsina: "2026-12-01",
  Bauchi: "2026-11-14",
  Nasarawa: "2026-11-21",
  Rivers: "2026-11-27",
  Enugu: "2026-11-30",
  Niger: "2026-11-17",
  Kogi: "2026-12-06",
  Ebonyi: "2026-11-12",
  "Cross River": "2026-11-24",
  Taraba: "2026-11-29",
  Adamawa: "2026-11-16",
  Abia: "2026-12-03",
};
const priorRisk = {
  Delta: "Medium-High",
  Plateau: "Medium",
  Benue: "Medium-High",
  Kaduna: "Medium-High",
  Zamfara: "High",
  Sokoto: "Medium",
  Borno: "Medium",
  Kano: "Medium",
  Katsina: "Medium",
  Bauchi: "Low",
  Nasarawa: "Low",
  Rivers: "Low",
  Enugu: "Low",
  Niger: "Low",
  Kogi: "Low",
  Ebonyi: "Not assessed",
  "Cross River": "Not assessed",
  Taraba: "Not assessed",
  Adamawa: "Not assessed",
  Abia: "Not assessed",
};

const stateCode = {
  Abia: "ABY",
  Adamawa: "ADM",
  "Akwa Ibom": "AKI",
  Anambra: "ANB",
  Bauchi: "BAU",
  Bayelsa: "BAY",
  Benue: "BEN",
  Borno: "BOR",
  "Cross River": "CRS",
  Delta: "DEL",
  Ebonyi: "EBO",
  Edo: "EDO",
  Ekiti: "EKI",
  Enugu: "ENU",
  FCT: "FCT",
  Gombe: "GOM",
  Imo: "IMO",
  Jigawa: "JIG",
  Kaduna: "KAD",
  Kano: "KAN",
  Katsina: "KAT",
  Kebbi: "KEB",
  Kogi: "KOG",
  Kwara: "KWA",
  Lagos: "LAG",
  Nasarawa: "NAS",
  Niger: "NIG",
  Ogun: "OGU",
  Ondo: "OND",
  Osun: "OSU",
  Oyo: "OYO",
  Plateau: "PLA",
  Rivers: "RIV",
  Sokoto: "SOK",
  Taraba: "TAR",
  Yobe: "YOB",
  Zamfara: "ZAM",
};

const incidents = [];
const statePool = shuffle(Object.entries(stateQuotas).flatMap(([state, count]) => Array(count).fill(state)));
const categoryPool = shuffle(Object.entries(categoryQuotas).flatMap(([category, count]) => Array(count).fill(category)));
const statusPool = shuffle(Object.entries(statusQuotas).flatMap(([status, count]) => Array(count).fill(status)));
let incidentNumber = 0;

for (let w = 0; w < weeks.length; w += 1) {
  const weekStart = weeks[w];
  const count = weeklyWeights[w];
  for (let i = 0; i < count; i += 1) {
    let dayOffset = randInt(0, w === weeks.length - 1 ? 5 : 6);
    let date = addDays(weekStart, dayOffset);
    if (date < "2026-07-01") date = addDays("2026-07-01", randInt(0, 1));
    const state = statePool[incidentNumber];
    const category = categoryPool[incidentNumber];
    const status = statusPool[incidentNumber];
    const lgaList = lgasByState[state] ?? [];
    let lga = "";
    const roll = rand();
    if (lgaList.length && roll < 0.68) lga = pick(lgaList);
    else if (roll >= 0.9) lga = "Not recorded";
    incidentNumber += 1;
    incidents.push({
      incident_id: `EGRI-${date.slice(2, 4)}${date.slice(5, 7)}${date.slice(8, 10)}-${stateCode[state]}-T${String(
        incidentNumber,
      ).padStart(3, "0")}`,
      date_lagos: date,
      week_start: mondayOf(date),
      month: monthOf(date),
      time_known: rand() < 0.82 ? "yes" : "no",
      state,
      zone: zoneOf.get(state),
      lga,
      category,
      category_group: groupOfCategory[category],
      status,
      confirmed_deaths: 0,
      confirmed_injuries: 0,
      data_version: DATA_VERSION,
    });
  }
}

function distribute(total, items, maxPer) {
  const counts = items.map(() => 0);
  if (!items.length || total <= 0) return counts;
  const order = shuffle(items.map((_, i) => i));
  let left = total;
  for (const index of order) {
    if (left <= 0) break;
    const give = Math.min(maxPer, left, randInt(1, Math.max(1, Math.ceil(total / Math.min(items.length, total)))));
    counts[index] += give;
    left -= give;
  }
  let cursor = 0;
  while (left > 0) {
    const index = order[cursor % order.length];
    const room = maxPer - counts[index];
    if (room > 0) {
      const give = Math.min(room, left);
      counts[index] += give;
      left -= give;
    }
    cursor += 1;
    if (cursor > order.length * maxPer * 2) break;
  }
  return counts;
}

const deathTargets = {
  "Attack on rally": 14,
  "Communal conflict": 13,
  "Attack on candidate": 8,
  "Thuggery or cult": 5,
  Kidnapping: 3,
  Other: 4,
};
const injuryTargets = {
  "Attack on rally": 38,
  "Communal conflict": 30,
  "Attack on candidate": 18,
  "Thuggery or cult": 16,
  Kidnapping: 6,
  Intimidation: 8,
  "Vote buying": 2,
  Disinformation: 1,
  Other: 3,
};
for (const [category, target] of Object.entries(deathTargets)) {
  const items = incidents.filter((incident) => incident.category === category);
  const counts = distribute(target, items, 6);
  items.forEach((incident, i) => {
    incident.confirmed_deaths = counts[i];
  });
}
for (const [category, target] of Object.entries(injuryTargets)) {
  const items = incidents.filter((incident) => incident.category === category);
  const counts = distribute(target, items, 8);
  items.forEach((incident, i) => {
    incident.confirmed_injuries = counts[i];
  });
}

incidents.sort((a, b) => (a.date_lagos < b.date_lagos ? -1 : a.date_lagos > b.date_lagos ? 1 : 0));

const window30 = [addDays(AS_OF, -29), AS_OF];
const windowPrior30 = [addDays(AS_OF, -59), addDays(AS_OF, -30)];
const inWindow = (date, [from, to]) => date >= from && date <= to;
const verifiedIncidents = incidents;
const stateRows = stateNames.map((state) => {
  const rows = verifiedIncidents.filter((i) => i.state === state);
  return {
    state,
    zone: zoneOf.get(state),
    risk_level: riskByState[state] ?? "Not assessed",
    risk_approved_date: riskApproval[state] ?? "",
    verified_total: rows.length,
    verified_30d: rows.filter((i) => inWindow(i.date_lagos, window30)).length,
    verified_prior_30d: rows.filter((i) => inWindow(i.date_lagos, windowPrior30)).length,
    confirmed_deaths: rows.reduce((sum, i) => sum + i.confirmed_deaths, 0),
    confirmed_injuries: rows.reduce((sum, i) => sum + i.confirmed_injuries, 0),
    last_incident_date: rows.length ? rows[rows.length - 1].date_lagos : "",
  };
});

const lgaRows = [];
for (const state of stateNames) {
  const groups = new Map();
  for (const incident of incidents.filter((i) => i.state === state)) {
    const key = incident.lga && incident.lga !== "Not recorded" ? incident.lga : "Not recorded";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(incident);
  }
  for (const [lga, rows] of [...groups.entries()].sort((a, b) => b[1].length - a[1].length)) {
    lgaRows.push({
      state,
      lga,
      verified_total: rows.length,
      verified_30d: rows.filter((i) => inWindow(i.date_lagos, window30)).length,
      confirmed_deaths: rows.reduce((sum, i) => sum + i.confirmed_deaths, 0),
    });
  }
}

const weeklyRows = weeks.map((weekStart, index) => {
  const rows = incidents.filter((i) => i.week_start === weekStart);
  const window = weeklyWeights.slice(Math.max(0, index - 3), index + 1);
  const ma4 = window.reduce((sum, n) => sum + n, 0) / window.length;
  return {
    week_start: weekStart,
    verified_incidents: rows.length,
    confirmed_deaths: rows.reduce((sum, i) => sum + i.confirmed_deaths, 0),
    ma4: Number(ma4.toFixed(2)),
  };
});

const months = [...new Set(incidents.map((i) => i.month))].sort();
const categoryMonthRows = [];
for (const month of months) {
  for (const category of Object.keys(categoryQuotas)) {
    const rows = incidents.filter((i) => i.month === month && i.category === category);
    if (rows.length) {
      categoryMonthRows.push({
        month,
        category_group: groupOfCategory[category],
        category,
        verified_incidents: rows.length,
        confirmed_deaths: rows.reduce((sum, i) => sum + i.confirmed_deaths, 0),
      });
    }
  }
}

const zoneCategoryRows = [];
for (const zone of zones) {
  for (const group of ["Violence", "Intimidation", "Misconduct", "Information", "Other"]) {
    zoneCategoryRows.push({
      zone,
      category_group: group,
      verified_incidents: incidents.filter((i) => i.zone === zone && i.category_group === group).length,
    });
  }
}

const riskHistory = [];
for (const state of stateNames) {
  if (priorRisk[state] && priorRisk[state] !== "Not assessed") {
    riskHistory.push({ state, risk_level: priorRisk[state], approved_date: addDays(riskApproval[state], -randInt(20, 45)) });
  }
  if (riskByState[state]) {
    riskHistory.push({ state, risk_level: riskByState[state], approved_date: riskApproval[state] });
  }
}

const bulletins = [
  {
    bulletin_id: "PB-2026DEC18",
    date: "2026-12-18",
    title: "Rally attacks concentrated in the South-South",
    summary: "Verified incidents rose in Delta and Rivers; most involved armed disruption of campaign rallies.",
    status: "Published",
    withdrawn_reason: "",
  },
  {
    bulletin_id: "PB-2026DEC12",
    date: "2026-12-12",
    title: "North-Central killings: electoral link not established",
    summary: "EGRI found no verified electoral connection in the Benue and Plateau attacks reviewed this week.",
    status: "Published",
    withdrawn_reason: "",
  },
  {
    bulletin_id: "PB-2026DEC05",
    date: "2026-12-05",
    title: "Disinformation is the fastest-rising media theme",
    summary: "Mentions of deepfakes and fake news increased across monitored outlets.",
    status: "Published",
    withdrawn_reason: "",
  },
  {
    bulletin_id: "PB-2026NOV30",
    date: "2026-11-30",
    title: "Delta rally attack casualty figures",
    summary: "Initial bulletin on the 7 November Asaba attack.",
    status: "Withdrawn",
    withdrawn_reason: "Casualty figures revised by police; corrected in the data.",
  },
];

const themes = ["Violence", "INEC", "Vote buying", "Disinformation", "Security"];
const refTerms = {
  Violence: [
    "attack",
    "gunmen",
    "thugs",
    "violence",
    "convoy attack",
    "kidnapped",
    "cult clash",
    "protest",
    "ballot snatching",
    "political violence",
  ],
  INEC: [
    "INEC",
    "PVC collection",
    "BVAS",
    "IReV",
    "polling units",
    "collation",
    "registration",
    "voter card",
    "INEC office",
    "election timetable",
  ],
  "Vote buying": ["vote buying", "cash inducement", "vote selling", "bribery", "inducement", "ballot buying"],
  Disinformation: ["fake news", "deepfake", "misinformation", "disinformation", "false claim", "rumour", "AI video"],
  Security: [
    "police",
    "security",
    "curfew",
    "observers",
    "tribunal",
    "court",
    "arrest",
    "deployment",
    "stakeholders",
    "peace accord",
  ],
};
const refThemeRows = Object.entries(refTerms).flatMap(([theme, terms]) => terms.map((term) => ({ theme, term })));

const outlets = [
  { name: "Premium Times", weight: 0.35, domain: "premiumtimesng.com" },
  { name: "Daily Trust", weight: 0.25, domain: "dailytrust.com" },
  { name: "ThisDay", weight: 0.25, domain: "thisdaylive.com" },
  { name: "CLEEN Foundation", weight: 0.15, domain: "cleen.org" },
];
function pickOutlet() {
  const roll = rand();
  let acc = 0;
  for (const outlet of outlets) {
    acc += outlet.weight;
    if (roll <= acc) return outlet;
  }
  return outlets[0];
}

const headlineTemplates = {
  Violence: [
    "Gunmen attack campaign rally in {state}",
    "Thugs disrupt opposition rally in {state}",
    "Convoy attack leaves supporters injured in {state}",
    "Political violence flares as campaigns enter final stretch in {state}",
    "Cult clash near polling units raises security concerns in {state}",
    "Protest over results turns violent in {state}",
    "Police arrest suspects after ballot snatching in {state}",
    "Kidnapped campaign aide released in {state}",
    "Party supporters clash at campaign office in {state}",
    "Election violence leaves community on edge in {state}",
  ],
  INEC: [
    "INEC begins PVC collection in {state}",
    "INEC office opens new registration centre in {state}",
    "BVAS test run held ahead of elections in {state}",
    "INEC promises transparent collation in {state}",
    "Voter card distribution resumes in {state}",
    "INEC publishes election timetable for {state}",
    "IReV portal to be used for results upload, INEC says",
    "Polling units in {state} get extra registration kits",
    "INEC warns against double registration in {state}",
    "INEC office in {state} expands PVC collection hours",
  ],
  "Vote buying": [
    "Vote buying allegations surface in {state}",
    "Cash inducement reported at campaign event in {state}",
    "Groups accuse parties of vote selling in {state}",
    "Bribery claims mar local campaign in {state}",
    "Inducement of voters worries observers in {state}",
    "Ballot buying investigation opened in {state}",
    "Vote buying threatens credibility of polls, analysts warn",
    "Party agents accused of cash inducement in {state}",
  ],
  Disinformation: [
    "Groups warn of deepfakes targeting candidates in {state}",
    "Fake news spreads ahead of campaign rally in {state}",
    "Misinformation about results circulates in {state}",
    "Disinformation network traced to social media accounts",
    "False claim about INEC deadline spreads online",
    "Rumour of candidate withdrawal dismissed in {state}",
    "AI video of party leader sparks concern in {state}",
    "Fact-checkers debunk election misinformation in {state}",
  ],
  Security: [
    "Police deploy extra officers for campaign in {state}",
    "Security agencies announce election deployment plan",
    "Curfew imposed after violence in {state}",
    "Observers call for peaceful conduct in {state}",
    "Tribunal hears election petition in {state}",
    "Court orders police protection for candidates in {state}",
    "Stakeholders sign peace accord ahead of polls in {state}",
    "Arrests made over campaign disturbances in {state}",
    "Security meeting held with party leaders in {state}",
    "Police warn against thuggery during campaigns in {state}",
  ],
};

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);
}

function makeHeadline(date, theme, outlet) {
  const state = rand() < 0.72 ? pick(stateNames) : "";
  const template = pick(headlineTemplates[theme]);
  const title = template.replace("{state}", state || "Nigeria");
  const published = date;
  return {
    published_date: published,
    outlet: outlet.name,
    title,
    url: `https://www.${outlet.domain}/sample/${slugify(title)}-${randInt(1000, 9999)}`,
    state,
    theme,
    data_version: DATA_VERSION,
  };
}

const headlines = [];
const themeWeights = [
  ["Violence", 0.36],
  ["INEC", 0.2],
  ["Vote buying", 0.14],
  ["Disinformation", 0.15],
  ["Security", 0.15],
];
function pickTheme() {
  const roll = rand();
  let acc = 0;
  for (const [theme, weight] of themeWeights) {
    acc += weight;
    if (roll <= acc) return theme;
  }
  return "Violence";
}

for (let d = addDays(AS_OF, -89); d <= AS_OF; d = addDays(d, 1)) {
  const count = randInt(5, 8);
  for (let i = 0; i < count; i += 1) {
    headlines.push(makeHeadline(d, pickTheme(), pickOutlet()));
  }
}

const targeted = [
  ["deepfake", "Disinformation", "Groups warn of deepfakes targeting candidates in {state}"],
  ["fake news", "Disinformation", "Fake news spreads ahead of campaign rally in {state}"],
  ["vote buying", "Vote buying", "Vote buying allegations surface in {state}"],
  ["thugs", "Violence", "Thugs disrupt campaign rally in {state}"],
  ["curfew", "Security", "Curfew imposed after violence in {state}"],
  ["campaign rally", "Violence", "Campaign rally ends in chaos in {state}"],
];
for (let i = 0; i < 60; i += 1) {
  const [term, theme, template] = targeted[i % targeted.length];
  const date = addDays(AS_OF, -randInt(0, 27));
  const outlet = pickOutlet();
  const state = rand() < 0.8 ? pick(stateNames) : "";
  const title = `${template.replace("{state}", state || "Nigeria")}${term === "deepfake" ? " as checks widen" : ""}`;
  headlines.push({
    published_date: date,
    outlet: outlet.name,
    title,
    url: `https://www.${outlet.domain}/sample/${slugify(title)}-${randInt(1000, 9999)}`,
    state,
    theme,
    data_version: DATA_VERSION,
  });
}
headlines.sort((a, b) => (a.published_date < b.published_date ? 1 : a.published_date > b.published_date ? -1 : 0));
const seenUrls = new Set();
for (const headline of headlines) {
  let url = headline.url;
  let suffix = 1;
  while (seenUrls.has(url)) {
    suffix += 1;
    url = `${headline.url}-${suffix}`;
  }
  headline.url = url;
  seenUrls.add(url);
}

const currentStart = addDays(AS_OF, -27);
const priorStart = addDays(AS_OF, -55);
const priorEnd = addDays(AS_OF, -28);
function countTerm(rows, term) {
  const needle = term.toLowerCase();
  return rows.reduce((sum, row) => sum + (row.title.toLowerCase().split(needle).length - 1), 0);
}
const termRows = refThemeRows
  .map(({ theme, term }) => {
    const mentions = countTerm(
      headlines.filter((h) => h.published_date >= currentStart && h.published_date <= AS_OF),
      term,
    );
    const prior = countTerm(
      headlines.filter((h) => h.published_date >= priorStart && h.published_date <= priorEnd),
      term,
    );
    return { term, theme, mentions_28d: mentions, mentions_prior_28d: prior, change: mentions - prior };
  })
  .filter((row) => row.mentions_28d > 0 || row.mentions_prior_28d > 0);

const themeWeeks = [];
const firstHeadlineWeek = mondayOf(addDays(AS_OF, -89));
for (let week = firstHeadlineWeek; week <= AS_OF; week = addDays(week, 7)) {
  for (const theme of themes) {
    themeWeeks.push({
      week_start: week,
      theme,
      headlines: headlines.filter((h) => mondayOf(h.published_date) === week && h.theme === theme).length,
    });
  }
}

const outletThemeRows = [];
for (const outlet of outlets) {
  for (const theme of themes) {
    outletThemeRows.push({
      outlet: outlet.name,
      theme,
      headlines_90d: headlines.filter((h) => h.outlet === outlet.name && h.theme === theme).length,
    });
  }
}

const riskAt = (state, date) => {
  const history = riskHistory
    .filter((row) => row.state === state && row.approved_date <= date)
    .sort((a, b) => (a.approved_date < b.approved_date ? -1 : 1));
  return history.length ? history[history.length - 1].risk_level : "Not assessed";
};

const dates = range(START, AS_OF);
const histKpis = dates.map((date) => {
  const rows = incidents.filter((i) => i.date_lagos === date);
  return {
    date,
    verified_incidents: rows.length,
    confirmed_deaths: rows.reduce((sum, i) => sum + i.confirmed_deaths, 0),
    confirmed_injuries: rows.reduce((sum, i) => sum + i.confirmed_injuries, 0),
    states_affected: new Set(rows.map((i) => i.state)).size,
    high_critical_states: stateRows.filter((s) => ["High", "Critical"].includes(riskAt(s.state, date))).length,
  };
});

const histState = [];
for (const date of dates) {
  for (const state of stateNames) {
    histState.push({
      date,
      state,
      risk_level: riskAt(state, date),
      verified_total: incidents.filter((i) => i.state === state && i.date_lagos <= date).length,
    });
  }
}

const last7 = histKpis.filter((row) => row.date >= addDays(AS_OF, -6));
const prior7 = histKpis.filter((row) => row.date >= addDays(AS_OF, -13) && row.date <= addDays(AS_OF, -7));
const sum = (rows, key) => rows.reduce((acc, row) => acc + row[key], 0);
const distinctStates = (from, to) =>
  new Set(incidents.filter((i) => i.date_lagos >= from && i.date_lagos <= to).map((i) => i.state)).size;

const kpis30 = incidents.filter((i) => inWindow(i.date_lagos, window30));
const kpiRows = [
  {
    metric: "verified_incidents",
    value: kpis30.length,
    change_7d: sum(last7, "verified_incidents") - sum(prior7, "verified_incidents"),
  },
  {
    metric: "confirmed_deaths",
    value: kpis30.reduce((acc, i) => acc + i.confirmed_deaths, 0),
    change_7d: sum(last7, "confirmed_deaths") - sum(prior7, "confirmed_deaths"),
  },
  {
    metric: "confirmed_injuries",
    value: kpis30.reduce((acc, i) => acc + i.confirmed_injuries, 0),
    change_7d: sum(last7, "confirmed_injuries") - sum(prior7, "confirmed_injuries"),
  },
  {
    metric: "states_affected",
    value: new Set(kpis30.map((i) => i.state)).size,
    change_7d: distinctStates(addDays(AS_OF, -6), AS_OF) - distinctStates(addDays(AS_OF, -13), addDays(AS_OF, -7)),
  },
  {
    metric: "high_critical_states",
    value: stateRows.filter((s) => ["High", "Critical"].includes(s.risk_level)).length,
    change_7d: riskHistory.filter(
      (row) => ["High", "Critical"].includes(row.risk_level) && row.approved_date >= addDays(AS_OF, -6),
    ).length,
  },
  {
    metric: "headlines_28d",
    value: headlines.filter((h) => h.published_date >= addDays(AS_OF, -27) && h.published_date <= AS_OF).length,
    change_7d:
      headlines.filter((h) => h.published_date >= addDays(AS_OF, -6) && h.published_date <= AS_OF).length -
      headlines.filter((h) => h.published_date >= addDays(AS_OF, -13) && h.published_date <= addDays(AS_OF, -7)).length,
  },
].map((row) => ({ ...row, as_of: `${AS_OF} 16:32` }));

const headlineWindowStart = addDays(AS_OF, -89);
const metaBase = [
  ["status", "OK"],
  ["run_started_lagos", "2026-12-19 16:31"],
  ["run_finished_lagos", "2026-12-19 16:32"],
  ["data_version", DATA_VERSION],
  ["verified_incidents", String(incidents.length)],
  ["last_news_collected_lagos", "2026-12-19 16:10"],
  ["minutes_since_last_news", "22"],
  ["notes", "Sample data only. Synthetic records for development and demonstration."],
  ["schema_version", "6.0"],
  ["spec_version", "v6"],
  ["last_ok_data_version", DATA_VERSION],
  ["checks_passed", "12 of 12"],
  ["news_feed_stale", "no"],
  ["allow_drop", "no"],
  ["incident_series_start", START],
  ["headline_window_start", headlineWindowStart],
  ["headline_data_start", headlineWindowStart],
  ["history_start", START],
  ["timezone", "Africa/Lagos (UTC+1)"],
  ["source", "EGRI Election Security Monitor"],
];

const dictionaryRows = [];
function dict(tab, column, type, nullable, key, meaning, example = "") {
  dictionaryRows.push({
    tab,
    column,
    meaning,
    type,
    nullable: nullable ? "yes" : "no",
    example,
    key: key ? "yes" : "no",
  });
}
const COUNT_ZERO = "blank counts as 0";

dict("README", "about", "string", false, false, "Short note about this dataset and when it was updated", "Sample data");
dict("pub_meta", "key", "string", false, true, "Metadata key", "status");
dict("pub_meta", "value", "string", false, false, "Metadata value", "OK");
dict("Election Data", "incident_id", "string", false, true, "EGRI incident reference", "EGRI-261107-DEL-T003");
dict("Election Data", "date_lagos", "date", false, false, "Incident date in Lagos time, YYYY-MM-DD", "2026-11-07");
dict("Election Data", "week_start", "date", false, false, "Monday that starts the week, YYYY-MM-DD", "2026-11-02");
dict("Election Data", "month", "month", false, false, "Month, YYYY-MM", "2026-11");
dict("Election Data", "time_known", "enum: yes, no", false, false, "yes if the time of day is known", "yes");
dict("Election Data", "state", "enum: 37 states", true, false, "Nigerian state; blank if not known", "Delta");
dict("Election Data", "zone", "enum: 6 zones", true, false, "Geopolitical zone of the state", "South-South");
dict("Election Data", "lga", "string", true, false, "Local government area; blank until 72 hours after the incident", "Oshimili South");
dict("Election Data", "category", "string", false, false, "EGRI incident category", "Armed attack on campaign or rally");
dict("Election Data", "category_group", "enum: Violence, Intimidation, Misconduct, Information, Other", false, false, "Category group", "Violence");
dict("Election Data", "status", "enum: Corroborated, Confirmed, Resolved", false, false, "Verification status", "Confirmed");
dict("Election Data", "confirmed_deaths", "integer", false, false, `Deaths confirmed by an authoritative source; ${COUNT_ZERO}`, "6");
dict("Election Data", "confirmed_injuries", "integer", false, false, `Injuries confirmed by an authoritative source; ${COUNT_ZERO}`, "5");
dict("Election Data", "data_version", "string", false, false, "Run that produced the row, YYYYMMDD-HHMM Lagos time", DATA_VERSION);
dict("dim_states", "state", "enum: 37 states", false, true, "Nigerian state; blank if not known", "Abia");
dict("dim_states", "zone", "enum: 6 zones", false, false, "Geopolitical zone of the state", "South-East");
dict("agg_kpis", "metric", "string", false, true, "KPI name", "verified_incidents");
dict("agg_kpis", "value", "number", false, false, "Value of the metric", "1");
dict("agg_kpis", "change_7d", "number", true, false, "Value minus the value 7 days before today; blank until that row exists", "0");
dict("agg_kpis", "as_of", "datetime", false, false, "Run time in Lagos time, YYYY-MM-DD HH:MM", `${AS_OF} 16:32`);
dict("agg_state", "state", "enum: 37 states", false, true, "Nigerian state", "Abia");
dict("agg_state", "zone", "enum: 6 zones", false, false, "Geopolitical zone of the state", "South-East");
dict("agg_state", "risk_level", "enum: Not assessed, Low, Medium, Medium-High, High, Critical", false, false, "Analyst-approved risk level", "Not assessed");
dict("agg_state", "risk_approved_date", "date", true, false, "Date a named analyst approved the risk level; blank if none", "2026-12-18");
dict("agg_state", "verified_total", "integer", false, false, "Number of verified incidents", "0");
dict("agg_state", "verified_30d", "integer", false, false, "Verified incidents in the last 30 days", "0");
dict("agg_state", "verified_prior_30d", "integer", false, false, "Verified incidents in the 30 days before that", "0");
dict("agg_state", "confirmed_deaths", "integer", false, false, `Deaths confirmed by an authoritative source; ${COUNT_ZERO}`, "0");
dict("agg_state", "confirmed_injuries", "integer", false, false, `Injuries confirmed by an authoritative source; ${COUNT_ZERO}`, "0");
dict("agg_state", "last_incident_date", "date", true, false, "Date of the latest verified incident", "2026-11-07");
dict("agg_lga", "state", "enum: 37 states", false, true, "Nigerian state", "Delta");
dict("agg_lga", "lga", "string", false, true, "Local government area; Not recorded if no public LGA", "Oshimili South");
dict("agg_lga", "verified_total", "integer", false, false, "Number of verified incidents", "1");
dict("agg_lga", "verified_30d", "integer", false, false, "Verified incidents in the last 30 days", "0");
dict("agg_lga", "confirmed_deaths", "integer", false, false, `Deaths confirmed by an authoritative source; ${COUNT_ZERO}`, "6");
dict("agg_weekly", "week_start", "date", false, true, "Monday that starts the week, YYYY-MM-DD", "2026-06-29");
dict("agg_weekly", "verified_incidents", "integer", false, false, "Number of verified incidents", "0");
dict("agg_weekly", "confirmed_deaths", "integer", false, false, `Deaths confirmed by an authoritative source; ${COUNT_ZERO}`, "0");
dict("agg_weekly", "ma4", "number", false, false, "Average of verified incidents in this week and the 3 weeks before", "0.25");
dict("agg_category_month", "month", "month", false, true, "Month, YYYY-MM", "2026-11");
dict("agg_category_month", "category_group", "enum: Violence, Intimidation, Misconduct, Information, Other", false, true, "Category group", "Violence");
dict("agg_category_month", "category", "string", false, true, "EGRI incident category", "Armed attack on campaign or rally");
dict("agg_category_month", "verified_incidents", "integer", false, false, "Number of verified incidents", "1");
dict("agg_category_month", "confirmed_deaths", "integer", false, false, `Deaths confirmed by an authoritative source; ${COUNT_ZERO}`, "6");
dict("agg_zone_category", "zone", "enum: 6 zones", false, true, "Geopolitical zone of the state", "South-South");
dict("agg_zone_category", "category_group", "enum: Violence, Intimidation, Misconduct, Information, Other", false, true, "Category group", "Violence");
dict("agg_zone_category", "verified_incidents", "integer", false, false, "Number of verified incidents", "1");
dict("pub_state_risk_history", "state", "enum: 37 states", false, true, "Nigerian state", "Delta");
dict("pub_state_risk_history", "risk_level", "enum: Not assessed, Low, Medium, Medium-High, High, Critical", false, false, "Analyst-approved risk level", "High");
dict("pub_state_risk_history", "approved_date", "date", false, true, "Date a named analyst approved the risk level", "2026-12-18");
dict("pub_bulletins", "bulletin_id", "string", false, true, "EGRI bulletin reference", "B-0001");
dict("pub_bulletins", "date", "date", false, false, "Date in Lagos time, YYYY-MM-DD", "2026-12-18");
dict("pub_bulletins", "title", "string", false, false, "Title", "Weekly security update");
dict("pub_bulletins", "summary", "string", true, false, "Short summary of the bulletin", "Short public summary");
dict("pub_bulletins", "status", "enum: Published, Withdrawn", false, false, "Published or Withdrawn", "Published");
dict("pub_bulletins", "withdrawn_reason", "string", true, false, "Reason a published bulletin was withdrawn", "");
dict("txt_headlines", "published_date", "date", false, false, "Headline publication date in Lagos time", "2026-12-19");
dict("txt_headlines", "outlet", "string", false, false, "News outlet", "Vanguard");
dict("txt_headlines", "title", "string", false, false, "Title", "Election security update");
dict("txt_headlines", "url", "url", false, true, "Link to the article", "https://example.org/article");
dict("txt_headlines", "state", "enum: 37 states", true, false, "State named in the source record or headline", "Zamfara");
dict("txt_headlines", "theme", "enum: ref_themes theme or Other", false, false, "First theme in ref_themes with a matching term, else Other", "Other");
dict("txt_headlines", "data_version", "string", false, false, "Run that produced the row, YYYYMMDD-HHMM Lagos time", DATA_VERSION);
dict("txt_terms", "term", "string", false, true, "Search term (whole word or phrase, case ignored)", "attack");
dict("txt_terms", "theme", "enum: ref_themes theme or Other", false, false, "First theme in ref_themes with a matching term, else Other", "Violence");
dict("txt_terms", "mentions_28d", "integer", false, false, "Headlines with the term in the last 28 days", "34");
dict("txt_terms", "mentions_prior_28d", "integer", false, false, "Headlines with the term in the 28 days before that", "0");
dict("txt_terms", "change", "integer", false, false, "mentions_28d minus mentions_prior_28d (a count)", "34");
dict("txt_themes_weekly", "week_start", "date", false, true, "Monday that starts the week, YYYY-MM-DD", "2026-12-07");
dict("txt_themes_weekly", "theme", "enum: ref_themes theme or Other", false, true, "First theme in ref_themes with a matching term, else Other", "INEC");
dict("txt_themes_weekly", "headlines", "integer", false, false, "Number of headlines", "11");
dict("txt_outlet_themes", "outlet", "string", false, true, "News outlet", "AllAfrica");
dict("txt_outlet_themes", "theme", "enum: ref_themes theme or Other", false, true, "First theme in ref_themes with a matching term, else Other", "INEC");
dict("txt_outlet_themes", "headlines_90d", "integer", false, false, "Headlines in the last 90 days", "1");
dict("ref_themes", "theme", "enum: ref_themes theme or Other", false, true, "Theme name", "Violence");
dict("ref_themes", "term", "string", false, true, "Search term (whole word or phrase, case ignored)", "attack");
dict("hist_kpis_daily", "date", "date", false, true, "Date in Lagos time, YYYY-MM-DD", "2026-12-20");
dict("hist_kpis_daily", "verified_incidents", "integer", false, false, "Number of verified incidents", "1");
dict("hist_kpis_daily", "confirmed_deaths", "integer", false, false, `Deaths confirmed by an authoritative source; ${COUNT_ZERO}`, "6");
dict("hist_kpis_daily", "confirmed_injuries", "integer", false, false, `Injuries confirmed by an authoritative source; ${COUNT_ZERO}`, "5");
dict("hist_kpis_daily", "states_affected", "integer", false, false, "States with at least one verified incident", "1");
dict("hist_kpis_daily", "high_critical_states", "integer", false, false, "States rated High or Critical", "0");
dict("hist_state_daily", "date", "date", false, true, "Date in Lagos time, YYYY-MM-DD", "2026-12-20");
dict("hist_state_daily", "state", "enum: 37 states", false, true, "Nigerian state", "Abia");
dict("hist_state_daily", "risk_level", "enum: Not assessed, Low, Medium, Medium-High, High, Critical", false, false, "Analyst-approved risk level", "Not assessed");
dict("hist_state_daily", "verified_total", "integer", false, false, "Number of verified incidents", "0");
dict("DICTIONARY", "tab", "string", false, true, "Tab name in this file", "agg_state");
dict("DICTIONARY", "column", "string", false, true, "Column name in that tab", "verified_30d");
dict("DICTIONARY", "meaning", "string", false, false, "What the column holds", "Verified incidents in the last 30 days");
dict("DICTIONARY", "type", "string", false, false, "Data type", "integer");
dict("DICTIONARY", "nullable", "enum: yes, no", false, false, "yes if the cell can be blank", "no");
dict("DICTIONARY", "example", "string", true, false, "A real value from this run, or a sample value", "1");
dict("DICTIONARY", "key", "enum: yes, no", false, false, "yes if the column is part of the unique key of the tab", "no");

if (dictionaryRows.length !== 96) throw new Error(`dictionary fixture mismatch: ${dictionaryRows.length}`);

const rowCounts = {
  rows_README: 3,
  "rows_Election Data": incidents.length,
  rows_dim_states: states.length,
  rows_agg_kpis: kpiRows.length,
  rows_agg_state: stateRows.length,
  rows_agg_lga: lgaRows.length,
  rows_agg_weekly: weeklyRows.length,
  rows_agg_category_month: categoryMonthRows.length,
  rows_agg_zone_category: zoneCategoryRows.length,
  rows_pub_state_risk_history: riskHistory.length,
  rows_pub_bulletins: bulletins.length,
  rows_txt_headlines: headlines.length,
  rows_txt_terms: termRows.length,
  rows_txt_themes_weekly: themeWeeks.length,
  rows_txt_outlet_themes: outletThemeRows.length,
  rows_ref_themes: refThemeRows.length,
  rows_hist_kpis_daily: histKpis.length,
  rows_hist_state_daily: histState.length,
  rows_DICTIONARY: dictionaryRows.length,
};
if (Object.keys(rowCounts).length !== 19) throw new Error("row count fixture mismatch");
const meta = [...metaBase, ...Object.entries(rowCounts).map(([key, value]) => [key, String(value)])];
if (meta.length !== 39) throw new Error(`pub_meta fixture mismatch: ${meta.length}`);

function csv(rows, columns) {
  const escape = (value) => {
    const text = value === null || value === undefined ? "" : String(value);
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [columns.join(","), ...rows.map((row) => columns.map((col) => escape(row[col])).join(","))].join("\n") + "\n";
}

function write(name, rows, columns) {
  fs.writeFileSync(path.join(OUT, name), csv(rows, columns));
  console.log(`[sample] ${name}: ${rows.length} rows`);
}

fs.mkdirSync(OUT, { recursive: true });
write(
  "readme.csv",
  [
    { about: "Sample data for the EGRI Election Security Monitor dashboard. Synthetic records only." },
    { about: "Generated for development and demonstration; not real incident figures." },
    { about: `Sample as-of date ${AS_OF}; schema version 6.0.` },
  ],
  ["about"],
);
write(
  "pub_meta.csv",
  meta.map(([key, value]) => ({ key, value })),
  ["key", "value"],
);
write("election_data.csv", incidents, [
  "incident_id",
  "date_lagos",
  "week_start",
  "month",
  "time_known",
  "state",
  "zone",
  "lga",
  "category",
  "category_group",
  "status",
  "confirmed_deaths",
  "confirmed_injuries",
  "data_version",
]);
write("dim_states.csv", states.map((s) => ({ state: s.name, zone: s.zone })), ["state", "zone"]);
write("agg_kpis.csv", kpiRows, ["metric", "value", "change_7d", "as_of"]);
write("agg_state.csv", stateRows, [
  "state",
  "zone",
  "risk_level",
  "risk_approved_date",
  "verified_total",
  "verified_30d",
  "verified_prior_30d",
  "confirmed_deaths",
  "confirmed_injuries",
  "last_incident_date",
]);
write("agg_lga.csv", lgaRows, ["state", "lga", "verified_total", "verified_30d", "confirmed_deaths"]);
write("agg_weekly.csv", weeklyRows, ["week_start", "verified_incidents", "confirmed_deaths", "ma4"]);
write("agg_category_month.csv", categoryMonthRows, [
  "month",
  "category_group",
  "category",
  "verified_incidents",
  "confirmed_deaths",
]);
write("agg_zone_category.csv", zoneCategoryRows, ["zone", "category_group", "verified_incidents"]);
write("pub_state_risk_history.csv", riskHistory, ["state", "risk_level", "approved_date"]);
write("pub_bulletins.csv", bulletins, ["bulletin_id", "date", "title", "summary", "status", "withdrawn_reason"]);
write("txt_headlines.csv", headlines, ["published_date", "outlet", "title", "url", "state", "theme", "data_version"]);
write("txt_terms.csv", termRows, ["term", "theme", "mentions_28d", "mentions_prior_28d", "change"]);
write("txt_themes_weekly.csv", themeWeeks, ["week_start", "theme", "headlines"]);
write("txt_outlet_themes.csv", outletThemeRows, ["outlet", "theme", "headlines_90d"]);
write("ref_themes.csv", refThemeRows, ["theme", "term"]);
write("hist_kpis_daily.csv", histKpis, [
  "date",
  "verified_incidents",
  "confirmed_deaths",
  "confirmed_injuries",
  "states_affected",
  "high_critical_states",
]);
write("hist_state_daily.csv", histState, ["date", "state", "risk_level", "verified_total"]);
write("dictionary.csv", dictionaryRows, ["tab", "column", "meaning", "type", "nullable", "example", "key"]);

console.log(
  `[sample] done: ${incidents.length} incidents, ${headlines.length} headlines, ${fmtDay(AS_OF)} as-of.`,
);
console.log(
  `[sample] 30d KPIs: ${kpiRows.map((r) => `${r.metric}=${r.value}(${r.change_7d >= 0 ? "+" : ""}${r.change_7d})`).join(", ")}`,
);
console.log(`[sample] terms: ${termRows.length}; rising: ${termRows.filter((t) => t.change > 0).length}`);
